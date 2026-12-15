/**
 * 精灵单帧外部编辑：只在 workbench 工作副本上改，保存时校验并生成新的 sprite version。
 * 正式帧文件绝不被外部编辑器直接覆盖。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { sha256File } from '../core/artifacts.js'
import { ensureWorkbench } from '../core/workspace/workbench.js'
import { commitWorkspace, getTask } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import { resolveSpriteFrames, reviseSpriteFrame } from '../core/sprite-assets.js'
import { spriteFrameHistory, spriteSubject } from './sprite-deliverable.js'

function frameIndex(value) {
  const index = Number(value)
  if (!Number.isInteger(index) || index < 0) throw new Error('帧 index 必须是非负整数')
  return index
}

function editRelativePath(wb, taskId, version, index) {
  return path.posix.join(wb.sessionRelative, 'sprite-edits', String(taskId), 'v' + Number(version), 'frame-' + String(index).padStart(3, '0') + '.png')
}

function editMetaRelative(relative) {
  return String(relative || '').replace(/\.png$/i, '.json')
}

function walkFiles(dir, out) {
  if (!fs.existsSync(dir)) return
  let entries = []
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch (error) { return }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(abs, out)
    else if (entry.isFile()) out.push(abs)
  }
}

function spriteEditRoots(workspaceDir) {
  const sessionsDir = path.join(workspaceDir, 'workbench', 'sessions')
  let sessions = []
  try { sessions = fs.readdirSync(sessionsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()) } catch (error) { return [] }
  return sessions.map((entry) => path.join(sessionsDir, entry.name, 'sprite-edits')).filter((dir) => fs.existsSync(dir))
}

export function beginSpriteFrameEdit({ workspaceDir, sessionId, taskId, frameIndex: rawIndex }) {
  const index = frameIndex(rawIndex)
  const task = getTask(workspaceDir, String(taskId || ''))
  if (task.deliverableKind !== 'sprite') throw new Error('这个任务不是精灵交付任务：' + task.id)
  const { asset, version } = spriteSubject(workspaceDir, task.spriteAssetId)
  const frame = resolveSpriteFrames(workspaceDir, version).find((row) => Number(row.index) === index)
  if (!frame) throw new Error('当前版本没有第 ' + index + ' 帧')
  if (!frame.exists || !frame.abs) throw new Error('帧文件不存在，不能打开编辑：' + String(frame.assetId || ''))
  const wb = ensureWorkbench(workspaceDir, sessionId)
  const relative = editRelativePath(wb, task.id, version.version, index)
  const absPath = path.join(workspaceDir, relative)
  fs.mkdirSync(path.dirname(absPath), { recursive: true })
  const reused = fs.existsSync(absPath)
  if (!reused) fs.copyFileSync(frame.abs, absPath)
  const metaAbs = path.join(workspaceDir, editMetaRelative(relative))
  let oldMeta = null
  try { oldMeta = JSON.parse(fs.readFileSync(metaAbs, 'utf8')) } catch (error) { oldMeta = null }
  const openedAt = oldMeta && oldMeta.openedAt ? String(oldMeta.openedAt) : nowIso()
  const meta = {
    schemaVersion: 1, taskId: task.id, assetId: asset.id, baseVersion: Number(version.version), frameIndex: index,
    sourceSha256: String(frame.sha256 || ''), relative, sessionId: String(sessionId || ''),
    openedAt, lastOpenedAt: nowIso(),
  }
  fs.writeFileSync(metaAbs, JSON.stringify(meta, null, 2) + '\n', 'utf8')
  const workSha256 = sha256File(absPath)
  return {
    ok: true, taskId: task.id, assetId: asset.id, assetVersion: Number(version.version),
    frameIndex: index, relative, absPath, reused, sourceSha256: String(frame.sha256 || ''), workSha256,
    state: workSha256 === String(frame.sha256 || '') ? 'opened' : 'modified',
  }
}

/**
 * 读取当前 sprite 任务的工作副本状态（跨所有 session 的 workbench/sprite-edits）。
 * 状态来自真实 sha；mtime/stat 只给工作区心跳做轻量变更提示。
 */
export function spritePendingEdits(workspaceDir, task) {
  if (!task || task.deliverableKind !== 'sprite') return []
  const { version } = spriteSubject(workspaceDir, task.spriteAssetId)
  const currentVersion = Number(version.version)
  const byIndex = new Map(resolveSpriteFrames(workspaceDir, version).map((frame) => [Number(frame.index), frame]))
  const found = []
  for (const root of spriteEditRoots(workspaceDir)) {
    const taskRoot = path.join(root, task.id)
    if (!fs.existsSync(taskRoot)) continue
    const files = []
    walkFiles(taskRoot, files)
    for (const file of files.filter((item) => item.toLowerCase().endsWith('.json'))) {
      let meta = null
      try { meta = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (error) { continue }
      if (!meta || String(meta.taskId || '') !== task.id || String(meta.assetId || '') !== task.spriteAssetId) continue
      const relative = String(meta.relative || '').replace(/\\/g, '/')
      if (!relative.startsWith('workbench/') || !relative.includes('/sprite-edits/')) continue
      const abs = path.resolve(workspaceDir, relative)
      if (!abs.startsWith(path.resolve(workspaceDir, 'workbench') + path.sep)) continue
      const exists = fs.existsSync(abs)
      const index = Number(meta.frameIndex)
      const baseVersion = Number(meta.baseVersion)
      const sourceSha256 = String(meta.sourceSha256 || (byIndex.get(index) || {}).sha256 || '')
      const workSha256 = exists ? sha256File(abs) : ''
      let state = 'modified'
      if (!exists) state = 'missing'
      else if (baseVersion !== currentVersion) state = 'stale'
      else if (workSha256 === sourceSha256) state = 'opened'
      found.push({
        taskId: task.id, assetId: task.spriteAssetId, frameIndex: index, baseVersion,
        sourceSha256, workSha256, relative, state, openedAt: String(meta.openedAt || ''),
        lastOpenedAt: String(meta.lastOpenedAt || meta.openedAt || ''),
      })
    }
  }
  // 同一帧可能在不同会话各有副本：以最近打开的副本为准；过期 base 不参与当前任务状态。
  const latestByFrame = new Map()
  for (const row of found.filter((item) => item.baseVersion === currentVersion).sort((a, b) => String(b.lastOpenedAt).localeCompare(String(a.lastOpenedAt)))) {
    if (!latestByFrame.has(row.frameIndex)) latestByFrame.set(row.frameIndex, row)
  }
  return Array.from(latestByFrame.values()).sort((a, b) => a.frameIndex - b.frameIndex)
}

/** 1500ms 工作区心跳用的轻量文件指纹（只 stat，不读大图；内容真假仍由详情里的 sha 判断）。 */
export function spriteEditPulse(workspaceDir) {
  const files = []
  for (const root of spriteEditRoots(workspaceDir)) walkFiles(root, files)
  if (files.length === 0) return ''
  const parts = files.map((file) => {
    try {
      const stat = fs.statSync(file)
      return path.relative(workspaceDir, file).split(path.sep).join('/') + '|' + stat.size + '|' + Math.round(stat.mtimeMs)
    } catch (error) { return '' }
  }).filter(Boolean).sort()
  if (parts.length === 0) return ''
  return createHash('sha1').update(parts.join('\n')).digest('hex')
}

export function discardSpriteFrameEdit({ workspaceDir, taskId, frameIndex: rawIndex }) {
  const index = frameIndex(rawIndex)
  const task = getTask(workspaceDir, String(taskId || ''))
  const edit = spritePendingEdits(workspaceDir, task).find((row) => row.frameIndex === index)
  if (!edit) return { ok: true, discarded: false, taskId: task.id, frameIndex: index }
  fs.rmSync(path.join(workspaceDir, edit.relative), { force: true })
  fs.rmSync(path.join(workspaceDir, editMetaRelative(edit.relative)), { force: true })
  return { ok: true, discarded: true, taskId: task.id, frameIndex: index }
}

export async function applySpriteFrameEdit({ workspaceDir, sessionId, taskId, frameIndex: rawIndex }) {
  const index = frameIndex(rawIndex)
  const task = getTask(workspaceDir, String(taskId || ''))
  if (task.deliverableKind !== 'sprite') throw new Error('这个任务不是精灵交付任务：' + task.id)
  const { asset, version } = spriteSubject(workspaceDir, task.spriteAssetId)
  const wb = ensureWorkbench(workspaceDir, sessionId)
  const relative = editRelativePath(wb, task.id, version.version, index)
  const absPath = path.join(workspaceDir, relative)
  if (!fs.existsSync(absPath)) throw new Error('还没有这一帧的工作副本：先点「用编辑器打开」')
  const otherPending = spritePendingEdits(workspaceDir, task).filter((row) => row.frameIndex !== index)
  if (otherPending.length) {
    throw new Error('还有其它帧的待保存工作副本（index ' + otherPending.map((row) => row.frameIndex).join('、') + '）：先保存或丢弃，再保存这一帧')
  }
  const result = reviseSpriteFrame(workspaceDir, {
    assetId: asset.id, baseVersion: version.version, frameIndex: index, frameAbs: absPath,
    taskId: task.id, by: 'user',
  })
  const commit = await commitWorkspace(workspaceDir, 'sprite frame edit ' + asset.id + ' v' + result.version.version + ' f' + index + ' (' + task.id + ')')
  // 已被消费为正式新版本的副本不留在待保存区。
  fs.rmSync(absPath, { force: true })
  fs.rmSync(path.join(workspaceDir, editMetaRelative(relative)), { force: true })
  return {
    ok: true, taskId: task.id, assetId: asset.id, previousVersion: version.version,
    version: result.version.version, digest: result.version.digest, frameIndex: index,
    relative, commit: commit.ok ? '已提交' : String(commit.message || ''),
  }
}

/**
 * 用历史帧的内容在当前 sprite version 之上生成新版本。
 * 旧版本与旧帧文件不动；来源记为 sprite-frame-restore，需要重新确认。
 */
export async function restoreSpriteFrameRevision({ workspaceDir, taskId, frameIndex: rawIndex, revision, expectedSpriteVersion = null, by = 'user' }) {
  const index = frameIndex(rawIndex)
  const rev = Number(revision)
  if (!Number.isInteger(rev) || rev < 1) throw new Error('帧历史版本 revision 必须是正整数')
  const task = getTask(workspaceDir, String(taskId || ''))
  if (task.deliverableKind !== 'sprite') throw new Error('这个任务不是精灵交付任务：' + task.id)
  const pending = spritePendingEdits(workspaceDir, task)
  if (pending.length) {
    throw new Error('还有待保存的工作副本（index ' + pending.map((row) => row.frameIndex).join('、') + '）：先保存或丢弃，再从历史生成新版本')
  }
  const { asset, version } = spriteSubject(workspaceDir, task.spriteAssetId)
  if (expectedSpriteVersion !== null && expectedSpriteVersion !== undefined) {
    const expected = Number(expectedSpriteVersion)
    if (!Number.isInteger(expected) || expected < 1) throw new Error('expectedSpriteVersion 必须是正整数')
    if (expected !== Number(version.version)) throw new Error('精灵版本已变化：期望 v' + expected + '，当前已是 v' + version.version + '：请重新 task_get / sprite_frame_history 后再操作')
  }
  const history = spriteFrameHistory(task, workspaceDir)[index] || []
  const target = history.find((row) => Number(row.revision) === rev)
  if (!target) throw new Error('第 ' + index + ' 帧没有历史版本 R' + rev)
  const currentFrame = resolveSpriteFrames(workspaceDir, version).find((row) => Number(row.index) === index)
  if (currentFrame && currentFrame.sha256 === target.sha256) throw new Error('R' + rev + ' 与当前帧内容相同，不需要恢复')
  if (!target.exists || !target.abs || !fs.existsSync(target.abs)) throw new Error('历史帧文件不存在：R' + rev + ' · ' + String(target.assetId || ''))
  const result = reviseSpriteFrame(workspaceDir, {
    assetId: asset.id, baseVersion: version.version, frameIndex: index, frameAbs: target.abs, taskId: task.id, by,
    sourceKind: 'sprite-frame-restore', restoredFrom: target,
  })
  const commit = await commitWorkspace(workspaceDir, 'sprite frame restore ' + asset.id + ' v' + result.version.version + ' f' + index + ' from R' + rev + ' (' + task.id + ')')
  return {
    ok: true, taskId: task.id, assetId: asset.id, previousVersion: version.version,
    previousSpriteVersion: version.version, version: result.version.version, spriteVersion: result.version.version,
    digest: result.version.digest, frameIndex: index, revision: rev, frameRevision: rev,
    restoredFromSpriteVersion: Number(target.introducedInSpriteVersion), restoredSha256: target.sha256,
    commit: commit.ok ? '已提交' : String(commit.message || ''),
  }
}
