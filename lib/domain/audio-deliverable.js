/**
 * Audio deliverable adapter（B-72 / 2A，5.41.5）。
 *
 * 通用「轮次 + 多音频」任务：
 *  - 轮次存 task.stages[id="layers"].results（沿用通用五段 stage id，读面叫「轮次」）
 *  - 每轮 round.audios[]，一条音频项 = 一个可 keep 的对象
 *  - task.keeps 复用同一个数组；digest = kept 音频的 sha256 + 顺序（未 keep 候选不参与）
 *  - 导出把 kept 音频复制成 bundle + manifest.json，并把每个导出文件登记为 audio asset；
 *    交付写 tasks/<task>/deliver/<id>/deliver.json，结构与其它垂类一致。
 *
 * 这里刻意不出现 line / take / gap / sentence：那些是智能体注册的“配音线”约定。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { importAsset } from '../core/assets.js'
import { sha256File } from '../core/artifacts.js'
import { addStageResult, commitWorkspace, getTask, nextResultId, readManifest, setStageStatus, updateTask } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import { audioAbsPath, audioRoundsOf } from './audio-rounds.js'

function isAudioTask(task) {
  return task && task.deliverableKind === 'audio'
}

function assertAudioTask(task) {
  if (!isAudioTask(task)) throw new Error('不是音频交付任务：' + String(task && task.id || ''))
}

function stripAbs(item) {
  const { abs, ...rest } = item
  return rest
}

/** 当前 keeps 指向的音频项（含实际 sha / 存在性；有效但不存在的项也保留出来给人看）。 */
export function audioKeptDetails(task, workspaceDir) {
  const rounds = audioRoundsOf(task)
  const keeps = Array.isArray(task.keeps) ? task.keeps : []
  return keeps.map((keep) => {
    const resultId = String(keep.resultId || '')
    const index = Number(keep.index)
    const round = rounds.find((row) => String(row.id) === resultId) || null
    const item = round ? (round.audios || []).find((row) => Number(row.index) === index) || null : null
    if (!round || !item) {
      return { resultId, index, path: '', exists: false, missing: true, actualSha256: '', recordedSha256: '', name: '', label: '', group: '' }
    }
    const abs = audioAbsPath(workspaceDir, round, item)
    let actualSha256 = ''
    try { actualSha256 = abs && fs.existsSync(abs) ? sha256File(abs) : '' } catch (error) { actualSha256 = '' }
    const exists = Boolean(actualSha256)
    return {
      resultId, index,
      path: String(item.path || ''),
      abs,
      exists, missing: !exists,
      name: String(item.name || ''),
      label: String(item.label || ''),
      group: String(item.group || ''),
      ...(item.durationMs !== undefined ? { durationMs: Number(item.durationMs) || 0 } : {}),
      ...(item.sampleRate !== undefined ? { sampleRate: Number(item.sampleRate) || null } : {}),
      ...(item.channels !== undefined ? { channels: Number(item.channels) || null } : {}),
      ...(item.bytes !== undefined ? { bytes: Number(item.bytes) || 0 } : {}),
      recordedSha256: String(item.sha256 || ''),
      actualSha256,
      sha256: actualSha256 || String(item.sha256 || ''),
      ...(Array.isArray(item.warnings) && item.warnings.length ? { warnings: item.warnings.slice() } : {}),
    }
  })
}

/** 只由 kept 音频的内容、顺序、存在性决定。 */
export function audioDigestOf(task, workspaceDir) {
  const details = audioKeptDetails(task, workspaceDir)
  if (details.length === 0) return ''
  const payload = details.map((item) => ({
    resultId: item.resultId, index: item.index,
    sha256: item.actualSha256 || item.recordedSha256 || '', exists: item.exists === true,
  }))
  return 'audio-v1:' + crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}

export function audioDeliverableState(task, workspaceDir) {
  assertAudioTask(task)
  const details = audioKeptDetails(task, workspaceDir)
  const digest = audioDigestOf(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const latest = digest === '' ? null : decisions.slice().reverse().find((item) => item && item.kind === 'audio' && item.deliverableKind === 'audio' && String(item.digest || '') === digest) || null
  const rounds = audioRoundsOf(task)
  const audioCount = rounds.reduce((sum, round) => sum + (round.audios || []).length, 0)
  const totalKeptDurationMs = details.reduce((sum, item) => sum + (Number(item.durationMs) || 0), 0)
  const audio = {
    roundCount: rounds.length,
    audioCount,
    keptCount: details.length,
    totalKeptDurationMs,
    keeps: details.map(stripAbs),
  }
  return { confirmed: Boolean(latest), digest, decision: latest || null, audio }
}

/** 音频任务选择的 keep：复用 task.keeps，自然顺序 = 轮次先后、轮内 index 升序。 */
export function setAudioKeep({ workspaceDir, task, resultId, index, on, by = 'agent' }) {
  assertAudioTask(task)
  const rounds = audioRoundsOf(task)
  const round = rounds.find((row) => String(row.id) === String(resultId))
  if (!round) throw new Error('没有这个音频轮次：' + String(resultId))
  const row = Number(index)
  const item = (round.audios || []).find((entry) => Number(entry.index) === row)
  if (!item) throw new Error('轮次 ' + round.id + ' 没有音频项 #' + index)
  const current = Array.isArray(task.keeps) ? task.keeps : []
  const exists = current.some((keep) => String(keep.resultId) === String(resultId) && Number(keep.index) === row)
  const want = on === undefined ? !exists : on === true
  let next = current.filter((keep) => !(String(keep.resultId) === String(resultId) && Number(keep.index) === row))
  if (want) next.push({ resultId: round.id, index: row, addedBy: by, at: nowIso() })
  next = next.slice().sort((a, b) => {
    const ai = rounds.findIndex((r) => r.id === a.resultId)
    const bi = rounds.findIndex((r) => r.id === b.resultId)
    return ai === bi ? Number(a.index) - Number(b.index) : ai - bi
  })
  updateTask(workspaceDir, task.id, { keeps: next })
  const saved = next.find((keep) => String(keep.resultId) === String(resultId) && Number(keep.index) === row) || null
  return { resultId: round.id, index: row, on: want, keeps: next, keep: saved, item }
}

function nextDecisionId(task) {
  return 'dc-' + String(((Array.isArray(task.decisions) ? task.decisions : []).length) + 1).padStart(4, '0')
}

export async function confirmAudioDeliverable({ workspaceDir, task, note = '', by = 'agent' }) {
  assertAudioTask(task)
  const state = audioDeliverableState(task, workspaceDir)
  if (state.audio.keptCount === 0) throw new Error('还没有保留任何音频：先 task_keep 选择要交付的音频（audio_get 可看轮次）')
  const missing = state.audio.keeps.filter((item) => !item.exists)
  if (missing.length) throw new Error('保留的音频文件缺失：' + missing.map((item) => item.resultId + '#' + item.index).join('、'))
  if (!state.digest) throw new Error('音频 deliverable digest 为空：先选择音频')
  const record = {
    id: nextDecisionId(task),
    kind: 'audio', deliverableKind: 'audio', digest: state.digest,
    audio: {
      keptCount: state.audio.keptCount, totalKeptDurationMs: state.audio.totalKeptDurationMs,
      keeps: state.audio.keeps.map((item) => ({
        resultId: item.resultId, index: item.index, name: item.name, label: item.label, group: item.group,
        path: item.path, sha256: item.actualSha256 || item.sha256 || '', durationMs: item.durationMs || 0,
        sampleRate: item.sampleRate || null, channels: item.channels || null,
      })),
    },
    stack: [], snapshot: [],
    note: String(note || ''), by, at: nowIso(),
  }
  const decisions = (Array.isArray(task.decisions) ? task.decisions : []).slice().concat([record])
  updateTask(workspaceDir, task.id, { decisions })
  const commit = await commitWorkspace(workspaceDir, 'confirm ' + task.id + ' ' + record.id + ' (audio ' + state.audio.keptCount + ')')
  return { decision: record, confirmed: true, commit: commit.ok ? '已提交' : commit.message, task: getTask(workspaceDir, task.id), assets: [], warnings: [] }
}

function safeFileName(raw, fallback = 'audio') {
  let name = String(raw || '').trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '')
  if (name === '' || name === '.' || name === '..') name = fallback
  return name
}

function uniqueName(wanted, used) {
  let name = wanted
  let n = 2
  while (used.has(name.toLowerCase())) {
    const ext = path.extname(wanted)
    name = wanted.slice(0, wanted.length - ext.length) + '-' + n + ext
    n += 1
  }
  used.add(name.toLowerCase())
  return name
}

export async function exportAudioDeliverable(input) {
  const { workspaceDir, task, by = 'agent' } = input || {}
  assertAudioTask(task)
  const state = audioDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('音频交付物还没有确认（或确认已过期）：先 task_confirm 再导出')
  const missing = state.audio.keeps.filter((item) => !item.exists)
  if (missing.length) throw new Error('保留的音频文件缺失：' + missing.map((item) => item.resultId + '#' + item.index).join('、'))
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const exportId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'export', exportId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const used = new Set()
  const files = []
  const audioAssets = []
  const items = []
  for (let i = 0; i < state.audio.keeps.length; i += 1) {
    const item = state.audio.keeps[i]
    const srcAbs = item.path ? (path.isAbsolute(item.path) ? item.path : path.join(workspaceDir, item.path)) : ''
    if (!srcAbs || !fs.existsSync(srcAbs) || !fs.statSync(srcAbs).isFile()) throw new Error('源音频文件不存在：' + String(item.path || ''))
    const ext = path.extname(srcAbs) || '.wav'
    const base = safeFileName(item.name || path.basename(srcAbs, ext), 'audio-' + String(i + 1).padStart(2, '0'))
    const fileName = uniqueName(path.extname(base) ? base : base + ext, used)
    const dstAbs = path.join(outDir, fileName)
    fs.copyFileSync(srcAbs, dstAbs)
    const sha256 = sha256File(dstAbs)
    const bytes = fs.statSync(dstAbs).size
    const relPath = path.posix.join(relDir, fileName)
    files.push({
      path: relPath, file: fileName, sha256, bytes, order: i + 1,
      resultId: item.resultId, index: item.index, name: item.name || '', durationMs: item.durationMs || 0,
      sampleRate: item.sampleRate || null, channels: item.channels || null,
    })
    items.push({
      order: i + 1, file: fileName, resultId: item.resultId, index: item.index,
      name: item.name || '', label: item.label || '', group: item.group || '',
      sha256, bytes, durationMs: item.durationMs || 0, sampleRate: item.sampleRate || null, channels: item.channels || null,
      path: relPath,
    })
    // 导出物成为导演台可直接选用的 audio asset（sha 去重；有同内容就复用）。
    const imported = importAsset(workspaceDir, dstAbs, {
      name: item.name || fileName,
      alias: item.name || (task.id + '-' + exportId + '-' + String(i + 1).padStart(2, '0')),
      role: 'audio', status: 'draft', tags: ['audio-export', task.id],
      notes: '音频任务 ' + task.id + ' · 导出 ' + exportId,
      source: { kind: 'audio-export', taskId: task.id, exportId, resultId: item.resultId, index: item.index },
    })
    audioAssets.push({
      assetId: imported.asset.id, version: Number(imported.version.version), created: Boolean(imported.created),
      file: fileName, sha256, bytes, resultId: item.resultId, index: item.index, name: item.name || '',
    })
  }
  const manifestRel = path.posix.join(relDir, 'manifest.json')
  const manifestDoc = {
    schemaVersion: 1, kind: 'audio-export', deliverableKind: 'audio', taskId: task.id, title: task.title || '', exportId,
    createdAt: nowIso(), deliverableDigest: state.digest,
    items, audioAssets,
  }
  fs.writeFileSync(path.join(workspaceDir, manifestRel), JSON.stringify(manifestDoc, null, 2) + '\n', 'utf8')
  const totalDurationMs = items.reduce((sum, item) => sum + (Number(item.durationMs) || 0), 0)
  const bytes = files.reduce((sum, file) => sum + Number(file.bytes || 0), 0)
  addStageResult(workspaceDir, task.id, 'export', {
    id: exportId, createdBy: String(by || 'agent'), status: 'done',
    kind: 'audio-export', op: 'audio-export', deliverableKind: 'audio',
    dir: relDir, files: files.map(({ path: filePath, bytes: fileBytes, sha256, file, name, durationMs }) => ({ path: filePath, bytes: fileBytes, sha256, file, name, durationMs })),
    manifest: manifestRel, audioCount: files.length, totalDurationMs, audioAssets,
    deliverableDigest: state.digest, keepsDigest: state.digest,
  })
  setStageStatus(workspaceDir, task.id, 'export', 'done')
  const commit = await commitWorkspace(workspaceDir, 'audio export ' + task.id + ' ' + exportId)
  return {
    kind: 'audio-export', exportId, dir: relDir, fileCount: files.length, bytes, files,
    manifest: manifestRel, audioCount: files.length, totalDurationMs, audioAssets, deliverableDigest: state.digest,
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}

export async function deliverAudioDeliverable({ workspaceDir, task, note = '', by = 'agent', exportId = '' }) {
  assertAudioTask(task)
  const state = audioDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('音频交付物还没有确认（或确认已过期）：先 task_confirm 再交付')
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const exportResults = exportStage.results || []
  const wanted = String(exportId || '')
  const lastExport = wanted ? exportResults.find((item) => item.id === wanted) || null : (exportResults[exportResults.length - 1] || null)
  if (wanted && !lastExport) throw new Error('没有这次导出：' + wanted)
  if (!lastExport) throw new Error('还没有导出结果：先 task_export')
  if (lastExport.kind !== 'audio-export') throw new Error('最新导出不是音频导出：' + String(lastExport.id || ''))
  const exportedDigest = String(lastExport.deliverableDigest || lastExport.keepsDigest || '')
  if (exportedDigest !== state.digest) throw new Error('导出包已过期：导出之后 kept 音频或文件变过，请重新 task_export 再交付')
  const files = []
  for (const file of lastExport.files || []) {
    const abs = path.join(workspaceDir, String(file.path || ''))
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error('导出文件不存在：' + String(file.path || ''))
    const sha256 = sha256File(abs)
    if (file.sha256 && sha256 !== file.sha256) throw new Error('导出文件内容已变化：' + String(file.path || ''))
    files.push({ path: String(file.path), bytes: fs.statSync(abs).size, sha256, name: String(file.name || '') })
  }
  if (files.length === 0) throw new Error('导出结果没有文件：' + String(lastExport.id || ''))
  const id = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'deliver', id)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const decision = state.decision || {}
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0)
  const doc = {
    schemaVersion: 1, kind: 'audio-deliverable', deliverableKind: 'audio',
    task: task.id, title: task.title || '', deliverable: { kind: 'audio', ...state.audio },
    exportId: lastExport.id, exportDir: lastExport.dir || '', exportManifest: lastExport.manifest || '',
    audioAssets: lastExport.audioAssets || [], files,
    confirmation: {
      decisionId: String(decision.id || ''), digest: state.digest, by: String(decision.by || ''),
      at: String(decision.at || ''), note: String(decision.note || ''), audio: decision.audio || null,
    },
    note: String(note || ''), deliveredBy: String(by || 'agent'), at: nowIso(),
  }
  fs.writeFileSync(path.join(outDir, 'deliver.json'), JSON.stringify(doc, null, 2) + '\n', 'utf8')
  addStageResult(workspaceDir, task.id, 'deliver', {
    id, createdBy: String(by || 'agent'), status: 'done', dir: relDir, exportId: lastExport.id,
    kind: 'audio-deliver', deliverableKind: 'audio', fileCount: files.length, bytes, note: String(note || ''),
    audioAssets: lastExport.audioAssets || [],
  })
  setStageStatus(workspaceDir, task.id, 'deliver', 'done')
  const commit = await commitWorkspace(workspaceDir, 'audio deliver ' + task.id + ' ' + id + ' (export ' + lastExport.id + ')')
  return {
    id, dir: relDir, exportId: lastExport.id, fileCount: files.length, bytes,
    audioAssets: lastExport.audioAssets || [],
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}

export { isAudioTask }
