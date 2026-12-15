/**
 * 导演台 checkpoint / append-only restore（5.40.70）。
 * checkpoint 存的是「可重建的来源」：规范化 scene + 动作脚本/代码层源文件文本，
 * 不存 motionFrames/编译产物。restore 永远写一个新 revision，不重写历史。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { commitWorkspace, updateTask } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import {
  buildSceneSnapshot, normalizeScene, sceneDigestOf, sceneLegacyDigestOf,
} from './scene-deliverable.js'
import { describeBranchChanges, diffSceneBranches, sceneBranchSummaries } from './scene-branches.js'
import { describeGroupChanges, sceneGroupSummaries } from './scene-groups.js'
import { buildSceneManifest, mergeSceneHistory, readSceneHistory, writeSceneHistory } from './scene-diff.js'

export function checkpointsDir(workspaceDir, taskId) {
  return path.join(workspaceDir, 'tasks', String(taskId), 'scene', 'checkpoints')
}

function checkpointFile(workspaceDir, taskId, checkpointId) {
  if (!/^cp-\d+$/.test(String(checkpointId || ''))) throw new Error('checkpointId 格式应为 cp-0001：' + String(checkpointId || ''))
  return path.join(checkpointsDir(workspaceDir, taskId), checkpointId + '.json')
}

function summaryOf(record) {
  return {
    checkpointId: record.checkpointId, name: record.name || '', note: record.note || '',
    revision: record.revision, digest: record.digest, createdAt: record.createdAt, createdBy: record.createdBy || '',
    fileCount: Array.isArray(record.files) ? record.files.length : 0,
  }
}

export function listSceneCheckpoints(workspaceDir, taskId) {
  const dir = checkpointsDir(workspaceDir, taskId)
  let names = []
  try { names = fs.readdirSync(dir).filter((name) => /^cp-\d+\.json$/.test(name)).sort() } catch (failure) { names = [] }
  const out = []
  for (const name of names) {
    try {
      const record = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
      if (record && record.checkpointId && record.digest) out.push(summaryOf(record))
    } catch (failure) { /* ignore broken checkpoint */ }
  }
  return out
}

function sourceFilesOf(task, workspaceDir) {
  const scene = normalizeScene(task)
  const files = []
  const seen = new Set()
  const add = (kind, relative) => {
    const rel = String(relative || '').replace(/\\/g, '/')
    if (!rel || seen.has(rel)) return
    seen.add(rel)
    const abs = path.resolve(workspaceDir, rel)
    const root = path.resolve(workspaceDir)
    if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('checkpoint 源文件必须位于工作区内：' + rel)
    let text = null
    try { text = fs.readFileSync(abs, 'utf8') } catch (failure) { text = null }
    files.push({ kind, path: rel, sha256: text === null ? '' : createHash('sha256').update(text).digest('hex'), text })
  }
  for (const clip of scene.clips) if (clip.motion && clip.motion.file) add('motion', clip.motion.file)
  for (const layer of scene.codeLayers) if (layer.file) add('code', layer.file)
  return files
}

function nextCheckpointId(workspaceDir, taskId) {
  let max = 0
  for (const item of listSceneCheckpoints(workspaceDir, taskId)) {
    const match = /^cp-(\d+)$/.exec(item.checkpointId)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return 'cp-' + String(max + 1).padStart(4, '0')
}

export function createSceneCheckpoint({ workspaceDir, task, name = '', note = '', by = 'agent' }) {
  const scene = normalizeScene(task)
  const built = buildSceneSnapshot(task, workspaceDir)
  const digest = sceneDigestOf(built.snapshot)
  const record = {
    schemaVersion: 1, kind: 'scene-checkpoint',
    checkpointId: nextCheckpointId(workspaceDir, task.id),
    name: String(name || '').trim().slice(0, 120), note: String(note || '').trim().slice(0, 500),
    revision: scene.revision, digest, createdAt: nowIso(), createdBy: String(by || 'agent'),
    scene, files: sourceFilesOf(task, workspaceDir),
    problems: (built.problems || []).slice(0, 20).length,
  }
  const dir = checkpointsDir(workspaceDir, task.id)
  fs.mkdirSync(dir, { recursive: true })
  const file = checkpointFile(workspaceDir, task.id, record.checkpointId)
  fs.writeFileSync(file, JSON.stringify(record) + '\n', 'utf8')
  return { ...summaryOf(record), problems: record.problems }
}

export async function restoreSceneCheckpoint({ workspaceDir, task, checkpointId, by = 'agent' }) {
  const file = checkpointFile(workspaceDir, task.id, checkpointId)
  if (!fs.existsSync(file)) throw new Error('没有这个 checkpoint：' + checkpointId)
  const record = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!record || record.kind !== 'scene-checkpoint' || record.taskId !== undefined && record.taskId !== task.id) throw new Error('checkpoint 内容无效：' + checkpointId)
  const beforeScene = normalizeScene(task)
  const beforeBuilt = buildSceneSnapshot(task, workspaceDir)
  const beforeDigest = sceneDigestOf(beforeBuilt.snapshot)
  const beforeBranches = sceneBranchSummaries(beforeBuilt.snapshot)
  const beforeGroups = sceneGroupSummaries(beforeBuilt.snapshot)
  const currentArtifacts = new Map()
  for (const entry of record.files || []) {
    const abs = path.resolve(workspaceDir, entry.path)
    const root = path.resolve(workspaceDir)
    if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('checkpoint 源文件必须位于工作区内：' + entry.path)
    if (entry.sha256 && createHash('sha256').update(String(entry.text || '')).digest('hex') !== entry.sha256) throw new Error('checkpoint 源文件内容校验失败：' + entry.path)
    currentArtifacts.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null)
  }
  // 先为当前状态留一个安全点，restore 失败也还能回去。
  const safety = createSceneCheckpoint({ workspaceDir, task, name: 'pre-restore r' + beforeScene.revision, note: 'auto before restore ' + checkpointId, by })
  let changedFiles = false
  try {
    for (const entry of record.files || []) {
      const abs = path.resolve(workspaceDir, entry.path)
      if (entry.text === null) throw new Error('checkpoint 记录了缺失的源文件：' + entry.path)
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      fs.writeFileSync(abs, String(entry.text), 'utf8')
      changedFiles = true
    }
    const restored = normalizeScene({ scene: record.scene })
    restored.revision = beforeScene.revision + 1
    const afterTask = { ...task, scene: restored }
    const built = buildSceneSnapshot(afterTask, workspaceDir)
    const afterDigest = sceneDigestOf(built.snapshot)
    if (afterDigest !== record.digest && sceneLegacyDigestOf(built.snapshot) !== record.digest) throw new Error('restore 后 digest 与 checkpoint 不一致：期望 ' + record.digest + '，实际 ' + afterDigest)
    const afterBranches = sceneBranchSummaries(built.snapshot)
    const afterGroups = sceneGroupSummaries(built.snapshot)
    let historyWarning = ''
    try {
      let history = readSceneHistory(workspaceDir, task.id)
      history = mergeSceneHistory(history, buildSceneManifest(beforeBuilt.snapshot, { revision: beforeScene.revision, digest: beforeDigest, at: nowIso() }))
      history = mergeSceneHistory(history, buildSceneManifest(built.snapshot, { revision: restored.revision, digest: afterDigest, at: nowIso() }))
      writeSceneHistory(workspaceDir, task.id, history)
    } catch (failure) { historyWarning = '场景 revision 历史未写入：' + String((failure && failure.message) || failure) }
    updateTask(workspaceDir, task.id, { scene: restored })
    const commit = await commitWorkspace(workspaceDir, 'scene restore ' + task.id + ' r' + restored.revision + ' <- ' + checkpointId)
    return {
      taskId: task.id, sceneRevision: restored.revision, checkpointId,
      safetyCheckpointId: safety.checkpointId,
      restoredFromRevision: record.revision, restoredDigest: record.digest,
      commit: commit.ok ? '已提交' : commit.message,
      changedBranches: diffSceneBranches(beforeBranches, afterBranches),
      branchChangeText: describeBranchChanges(beforeBranches, afterBranches),
      changedGroups: describeGroupChanges(beforeGroups, afterGroups),
      problemCount: built.problems.length, problems: built.problems.slice(0, 5),
      ...(historyWarning ? { historyWarning } : {}),
    }
  } catch (failure) {
    for (const [abs, bytes] of currentArtifacts) {
      try { if (bytes === null) fs.rmSync(abs, { force: true }); else fs.writeFileSync(abs, bytes) } catch (restoreFailure) { /* best effort rollback */ }
    }
    throw failure
  }
}

export function renderCheckpointText(item) {
  return item.checkpointId + (item.name ? '「' + item.name + '」' : '') + ' · r' + item.revision + ' · ' + String(item.digest || '').slice(0, 23) + '… · ' + item.createdAt
    + (item.fileCount ? ' · ' + item.fileCount + ' 源文件' : '') + (item.note ? ' · ' + item.note : '')
}
