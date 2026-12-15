/**
 * Sprite deliverable adapter（多资产交付第二垂类，5.40.33）。
 *
 * 任务字段：deliverableKind='sprite' + spriteAssetId（资产池里的 sprite）。
 * 确认绑定：task.decisions 里的 sprite decision 记录 assetId/version/digest；
 * 现行 version 变化（导入新版本）→ digest 不匹配 → 确认过期。
 * 导出走现有 sprite-export capability runner，再把结果登记成任务 export 阶段结果；
 * 交付写 tasks/<task>/deliver/<id>/deliver.json（含 confirmation + 文件 sha256）。
 */
import fs from 'node:fs'
import path from 'node:path'

import { getAsset, updateAsset } from '../core/assets.js'
import { sha256File } from '../core/artifacts.js'
import { resolveSpriteFrames, spriteSpecOf } from '../core/sprite-assets.js'
import { addStageResult, commitWorkspace, getTask, hashFile, nextResultId, readManifest, setStageStatus, updateTask } from '../core/workspace.js'
import { runSpriteExportCapability } from './sprite-export-runner.js'
import { nowIso } from '../core/workspace/shared.js'

function digestOfVersion(version) {
  return String((version && version.digest) || (version && version.sha256 ? 'sha256:' + version.sha256 : ''))
}

export function spriteSubject(workspaceDir, spriteAssetId) {
  const id = String(spriteAssetId || '').trim()
  if (id === '') throw new Error('sprite 交付物缺少 spriteAssetId')
  const info = getAsset(workspaceDir, id)
  const asset = info.asset
  if ((asset.assetType || 'image') !== 'sprite') throw new Error('不是精灵资产：' + id)
  const versions = info.versions || asset.versions || []
  const version = versions.find((row) => Number(row.version) === Number(asset.currentVersion)) || versions[versions.length - 1]
  if (!version) throw new Error('精灵资产没有版本：' + id)
  return { asset, version, versions }
}

export function spriteDeliverableState(task, workspaceDir) {
  const { asset, version } = spriteSubject(workspaceDir, task && task.spriteAssetId)
  const digest = digestOfVersion(version)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const latest = decisions.slice().reverse().find((d) => d && d.kind === 'sprite' && d.digest === digest
    && d.sprite && d.sprite.assetId === asset.id && Number(d.sprite.version) === Number(version.version))
  const confirmed = Boolean(latest) && asset.status === 'approved'
  return {
    confirmed, digest, decision: confirmed ? latest : null,
    sprite: {
      assetId: asset.id, version: Number(version.version), digest,
      frames: Array.isArray(version.frames) ? version.frames.length : 0,
      fps: version.fps, loop: version.loop, canvas: version.canvas || asset.canvas || null,
      name: String(asset.name || asset.alias || asset.id), assetStatus: String(asset.status || ''),
    },
  }
}

/** 精灵交付任务页用的只读视图数据（帧 + 当前版本元数据 + 磁盘 sha 事实）。 */
export function spriteTaskView(task, workspaceDir) {
  const { asset, version } = spriteSubject(workspaceDir, task && task.spriteAssetId)
  const frames = resolveSpriteFrames(workspaceDir, version).map((frame) => {
    const actualSha256 = frame.exists ? sha256File(frame.abs) : ''
    return { ...frame, actualSha256, dirty: Boolean(frame.exists && frame.sha256 && actualSha256 !== frame.sha256) }
  })
  const canvas = version.canvas || { w: version.w || 0, h: version.h || 0 }
  return {
    assetId: asset.id, name: String(asset.name || asset.alias || asset.id), alias: String(asset.alias || ''),
    status: String(asset.status || ''), version: Number(version.version), digest: digestOfVersion(version),
    spec: spriteSpecOf(version), derivedFrom: asset.derivedFrom || null,
    frames, frameCount: frames.length, fps: Number(version.fps) || 0, loop: version.loop !== false,
    canvas, anchor: version.anchor || null, createdAt: version.createdAt || '',
  }
}

/**
 * 每一帧的轻量版本历史：把既有 sprite snapshot 序列按 frameIndex 投影。
 * 不写文件、不加轮次；某个帧只有 sha 相对上一版变化时，才给该帧多一条 revision。
 */
export function spriteFrameHistory(task, workspaceDir) {
  const { asset, version: currentVersion } = spriteSubject(workspaceDir, task && task.spriteAssetId)
  const currentNumber = Number(currentVersion.version)
  const versions = (asset.versions || []).filter((row) => Number(row.version) <= currentNumber).slice().sort((a, b) => Number(a.version) - Number(b.version))
  const byIndex = {}
  const currentFrames = resolveSpriteFrames(workspaceDir, currentVersion)
  for (const frame of currentFrames) byIndex[Number(frame.index)] = []
  for (const spriteVersion of versions) {
    for (const frame of resolveSpriteFrames(workspaceDir, spriteVersion)) {
      const index = Number(frame.index)
      const list = byIndex[index] || (byIndex[index] = [])
      const previous = list[list.length - 1]
      if (!previous || previous.sha256 !== frame.sha256) {
        const repeated = list.find((row) => row.sha256 === frame.sha256)
        list.push({
          revision: list.length + 1, index: Number(frame.index), sha256: frame.sha256, assetId: frame.assetId, assetVersion: frame.assetVersion,
          file: frame.file, abs: frame.abs, exists: frame.exists, w: frame.w, h: frame.h,
          introducedInSpriteVersion: Number(spriteVersion.version), lastSeenInSpriteVersion: Number(spriteVersion.version),
          source: spriteVersion.source || null, createdAt: String(spriteVersion.createdAt || ''),
          ...(repeated ? { repeatsRevision: repeated.revision } : {}),
        })
      } else {
        previous.lastSeenInSpriteVersion = Number(spriteVersion.version)
      }
    }
  }
  for (const frame of currentFrames) {
    for (const row of byIndex[Number(frame.index)] || []) {
      row.isCurrent = row.sha256 === frame.sha256 && row.lastSeenInSpriteVersion >= currentNumber
    }
  }
  return byIndex
}

/** 给 task_get / task_context 的轻量摘要；逐帧 revision 明细用 sprite_frame_history。 */
export function spriteFrameHistorySummary(task, workspaceDir) {
  const history = spriteFrameHistory(task, workspaceDir)
  const changedFrames = []
  for (const [index, rows] of Object.entries(history)) {
    if (rows.length <= 1) continue
    const current = rows.find((row) => row.isCurrent) || rows[rows.length - 1] || null
    changedFrames.push({
      frameIndex: Number(index),
      revisionCount: rows.length,
      currentRevision: current ? Number(current.revision) : 0,
      currentSha256: current ? String(current.sha256 || '') : '',
    })
  }
  changedFrames.sort((a, b) => a.frameIndex - b.frameIndex)
  return { totalFrames: Object.keys(history).length, changedFrameCount: changedFrames.length, changedFrames }
}

function spriteDecision(task, asset, version) {
  return {
    id: 'dc-' + String(((Array.isArray(task.decisions) ? task.decisions : []).length) + 1).padStart(4, '0'),
    kind: 'sprite', deliverableKind: 'sprite', digest: digestOfVersion(version),
    sprite: {
      assetId: asset.id, version: Number(version.version), digest: digestOfVersion(version),
      sha256: String(version.sha256 || ''), frames: Array.isArray(version.frames) ? version.frames.length : 0,
      fps: version.fps, loop: version.loop, canvas: version.canvas || null,
    },
    stack: [], snapshot: [],
  }
}

export async function confirmSpriteDeliverable({ workspaceDir, task, note = '', by = 'agent' }) {
  const { asset, version } = spriteSubject(workspaceDir, task.spriteAssetId)
  const record = { ...spriteDecision(task, asset, version), note: String(note || ''), by, at: nowIso() }
  const decisions = (Array.isArray(task.decisions) ? task.decisions : []).slice().concat([record])
  // sprite-export 的既有前置仍要求 asset.status='approved'；把 task_confirm 作为批准入口。
  updateAsset(workspaceDir, asset.id, { status: 'approved' })
  updateTask(workspaceDir, task.id, { decisions })
  const commit = await commitWorkspace(workspaceDir, 'confirm ' + task.id + ' ' + record.id + ' (sprite v' + version.version + ')')
  return { decision: record, confirmed: true, commit: commit.ok ? '已提交' : commit.message, task: getTask(workspaceDir, task.id), assets: [], warnings: [] }
}

async function pickSpriteExportCapability(workspaceDir, requested) {
  const { capabilitySummary } = await import('./context.js')
  const wanted = String(requested || '').trim()
  const available = capabilitySummary(workspaceDir)
    .filter((entry) => entry.kind === 'registered' && entry.capabilityKind === 'sprite-export' && !entry.error)
    .map((entry) => entry.name)
  if (wanted !== '') {
    if (!available.includes(wanted)) throw new Error('不是可用的 sprite-export 能力：' + wanted + '（可用：' + (available.join(' / ') || '无') + '）')
    return wanted
  }
  if (available.length === 1) return available[0]
  throw new Error('sprite 导出需要 capability 参数（已注册：' + (available.join(' / ') || '无') + '）')
}

export async function exportSpriteDeliverable(input) {
  const { workspaceDir, task } = input
  const state = spriteDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('精灵交付物还没有确认（或确认已过期）：先 task_confirm 再导出')
  const capability = await pickSpriteExportCapability(workspaceDir, input.capability || task.spriteExportCapability)
  const { record } = await runSpriteExportCapability({
    workspaceDir, capability, assetId: state.sprite.assetId, version: state.sprite.version,
    params: input.params && typeof input.params === 'object' ? input.params : {}, signal: input.signal || null,
  })
  if (String(record.sourceDigest || '') !== state.digest) throw new Error('sprite-export 记录的 sourceDigest 与确认版本不一致')
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const exportId = nextResultId(manifest)
  const files = (record.files || []).map((file) => ({
    path: record.dir + '/' + file.path, bytes: file.bytes, sha256: file.sha256,
  }))
  addStageResult(workspaceDir, task.id, 'export', {
    id: exportId, createdBy: String(input.by || 'agent'), status: 'done',
    kind: 'sprite-export', op: 'sprite-export', deliverableKind: 'sprite',
    spriteExportId: record.id, assetId: record.assetId, assetVersion: record.assetVersion,
    sourceDigest: record.sourceDigest, deliverableDigest: state.digest, keepsDigest: state.digest,
    capability: record.capability, scriptSha256: record.scriptSha256, params: record.params || {},
    dir: record.dir, files,
  })
  setStageStatus(workspaceDir, task.id, 'export', 'done')
  const commit = await commitWorkspace(workspaceDir, 'sprite export ' + task.id + ' ' + record.id)
  const bytes = files.reduce((sum, file) => sum + Number(file.bytes || 0), 0)
  return {
    kind: 'sprite-export', exportId, dir: record.dir, fileCount: files.length, bytes,
    files, sources: [], spriteExportId: record.id, assetId: record.assetId, assetVersion: record.assetVersion,
    capability: record.capability, commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}

export async function deliverSpriteDeliverable({ workspaceDir, task, note = '', by = 'agent', exportId = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const state = spriteDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('精灵交付物还没有确认（或确认已过期）：先 task_confirm 再交付')
  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const exportResults = exportStage.results || []
  const wanted = String(exportId || '')
  const lastExport = wanted ? exportResults.find((item) => item.id === wanted) || null : (exportResults[exportResults.length - 1] || null)
  if (wanted && !lastExport) throw new Error('没有这次导出：' + wanted)
  if (!lastExport) throw new Error('还没有导出结果：先 task_export')
  if (lastExport.kind !== 'sprite-export') throw new Error('最新导出不是精灵导出：' + lastExport.id)
  const exportedDigest = String(lastExport.deliverableDigest || lastExport.keepsDigest || '')
  if (exportedDigest !== state.digest) throw new Error('导出包已过期：导出之后精灵版本或文件变过，请重新 task_export 再交付')

  const files = []
  for (const file of lastExport.files || []) {
    const abs = path.join(workspaceDir, String(file.path || ''))
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error('导出文件不存在：' + String(file.path || ''))
    const sha256 = hashFile(abs)
    if (file.sha256 && sha256 !== file.sha256) throw new Error('导出文件内容已变化：' + String(file.path || ''))
    files.push({ path: String(file.path), bytes: fs.statSync(abs).size, sha256 })
  }
  if (files.length === 0) throw new Error('导出结果没有文件：' + lastExport.id)
  const id = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'deliver', id)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const decision = state.decision || {}
  const doc = {
    schemaVersion: 1, kind: 'sprite-deliverable',
    deliverableKind: 'sprite',
    task: task.id, title: task.title,
    deliverable: { kind: 'sprite', ...state.sprite },
    exportId: lastExport.id, exportDir: lastExport.dir, spriteExportId: lastExport.spriteExportId || '',
    files,
    confirmation: {
      decisionId: String(decision.id || ''), digest: state.digest, by: String(decision.by || ''), at: String(decision.at || ''),
      note: String(decision.note || ''), sprite: state.sprite,
    },
    note: String(note || ''), deliveredBy: String(by || 'agent'), at: nowIso(),
  }
  fs.writeFileSync(path.join(outDir, 'deliver.json'), JSON.stringify(doc, null, 2) + '\n', 'utf8')
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0)
  addStageResult(workspaceDir, task.id, 'deliver', {
    id, createdBy: String(by || 'agent'), status: 'done', dir: relDir, exportId: lastExport.id,
    kind: 'sprite-deliver', deliverableKind: 'sprite', fileCount: files.length, bytes, note: String(note || ''), spriteAssetId: state.sprite.assetId,
  })
  setStageStatus(workspaceDir, task.id, 'deliver', 'done')
  const commit = await commitWorkspace(workspaceDir, 'sprite deliver ' + task.id + ' ' + id + ' (export ' + lastExport.id + ')')
  return {
    id, dir: relDir, exportId: lastExport.id, fileCount: files.length, bytes,
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}
