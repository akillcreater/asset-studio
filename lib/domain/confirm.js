/**
 * 确认（D-015）：层栈即答案。评审降级为一条 decision 记录。
 *
 * 规则：
 *  - digest 由「层栈顺序 + 各层文件 sha256」决定；任一变化 → 旧确认自动过期（读侧判定）。
 *  - 不写"不通过"：不勾进层栈就是答案。
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'

import { layerAbsPath } from '../core/artifacts.js'
import { assertKeeps } from '../core/governance.js'
import { commitWorkspace, getTask, pickStageResult, updateTask } from '../core/workspace.js'
import { registerAssetFromLayer } from '../core/assets.js'

/** 磁盘 sha256（带 mtime 缓存）；读不到返回空串。 */
const DISK_HASH = new Map()
function diskSha256(abs) {
  try {
    const stat = fs.statSync(abs)
    const key = abs + '|' + stat.mtimeMs + '|' + stat.size
    const hit = DISK_HASH.get(key)
    if (hit) return hit
    const hash = createHash('sha256').update(fs.readFileSync(abs)).digest('hex')
    DISK_HASH.set(key, hash)
    if (DISK_HASH.size > 512) DISK_HASH.clear()
    return hash
  } catch (error) {
    return ''
  }
}

/**
 * 层栈快照：按 keeps 顺序（自底向上）取 {resultId,index,sha256}。
 *
 * sha256 取**磁盘实际内容**（workspaceDir 给出时）；这样在外部编辑器改过 png 后，
 * digest 会变 → 旧确认自动过期。缺 workspaceDir 时回落到清单记录值（兼容旧调用）。
 */
export function stackSnapshot(task, workspaceDir = '') {
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  return (task.keeps || []).map((item) => {
    const result = rounds.find((row) => row.id === item.resultId)
    const layer = (result && (result.layers || []).find((row) => row.index === item.index)) || {}
    const onDisk = workspaceDir && result ? diskSha256(layerAbsPath(workspaceDir, result, layer)) : ''
    // bbox 属于「编排」：挪位置必须让确认失效；旧数据没有 bbox 时按全画布算
    const canvas = task.canvas || { w: 0, h: 0 }
    const bbox = item.bbox || { x: 0, y: 0, w: canvas.w, h: canvas.h }
    return {
      resultId: item.resultId, index: item.index,
      sha256: onDisk || String(layer.sha256 || layer.path || ''),
      bbox: { x: Number(bbox.x) || 0, y: Number(bbox.y) || 0, w: Number(bbox.w) || 0, h: Number(bbox.h) || 0 },
    }
  })
}

/** 层栈 digest（含文件 sha256，外部编辑也会让确认过期）。 */
export function digestOfStack(task, workspaceDir = '') {
  const snapshot = stackSnapshot(task, workspaceDir)
  const text = snapshot.map((row) => row.resultId + '#' + row.index + ':' + row.sha256 + '@' + row.bbox.x + ',' + row.bbox.y + ',' + row.bbox.w + ',' + row.bbox.h).join('|')
  return 'sha256:' + createHash('sha256').update(text).digest('hex').slice(0, 32)
}

/** 读侧判定：是否存在与当前层栈一致的确认。 */
export function isConfirmed(task, workspaceDir = '') {
  const digest = digestOfStack(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const latest = decisions.slice().reverse().find((item) => item.digest === digest && (!task.canvasChangedAt || String(item.at || '') >= String(task.canvasChangedAt)))
  return { confirmed: Boolean(latest), digest, decision: latest || null }
}

/** 写一条确认（人或智能体）。 */
export async function confirmStack({ workspaceDir, task, note = '', by = 'agent' }) {
  if (!Array.isArray(task.keeps) || task.keeps.length === 0) throw new Error('层栈为空：先保留至少一层')
  assertKeeps(task)
  const digest = digestOfStack(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions.slice() : []
  const record = {
    id: 'dc-' + String(decisions.length + 1).padStart(4, '0'),
    deliverableKind: 'layer-stack',
    digest,
    stack: stackSnapshot(task, workspaceDir).map((row) => ({ resultId: row.resultId, index: row.index })),
    // 签收时的逐项事实：日后用来回答"到底哪一层偏移了"
    snapshot: stackSnapshot(task, workspaceDir).map((row) => ({
      resultId: row.resultId, index: row.index, sha256: row.sha256, bbox: row.bbox,
    })),
    note: String(note || ''),
    canvas: task.canvas ? { w: task.canvas.w, h: task.canvas.h } : null,
    by,
    at: new Date().toISOString(),
  }
  decisions.push(record)
  updateTask(workspaceDir, task.id, { decisions })
  // confirm 后自动把保留层登记为资产（ID-only，不生成 alias/name；失败不阻塞确认）
  const assets = []
  const warnings = []
  for (const item of task.keeps || []) {
    try {
      const result = registerAssetFromLayer(workspaceDir, task.id, item.resultId, item.index, { alias: null, name: '', role: 'ref', status: 'draft' })
      assets.push(result.asset)
    } catch (error) { warnings.push({ resultId: item.resultId, index: item.index, error: String((error && error.message) || error) }) }
  }
  const commit = await commitWorkspace(workspaceDir, 'confirm ' + task.id + ' ' + record.id)
  return { decision: record, confirmed: true, commit: commit.ok ? '已提交' : commit.message, task: getTask(workspaceDir, task.id), assets, warnings }
}

/** 导出包与当前画布是否不一致（旧导出没有 canvasChangedAt 时，只在画布改过之后才判过期）。 */
export function canvasStaleForExport(task, result) {
  const current = String(task.canvasChangedAt || '')
  const exported = String((result && result.canvasChangedAt) || '')
  if (current !== '' && exported !== current) return true
  const canvas = result && result.canvas
  if (canvas && task.canvas && (Number(canvas.w) !== Number(task.canvas.w) || Number(canvas.h) !== Number(task.canvas.h))) return true
  return false
}
