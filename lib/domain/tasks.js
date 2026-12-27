/**
 * 任务级领域动作：工具（index.js）与面板路由（lib/routes.js）共用这一份。
 * 规则：同一动作只能有一处实现，两端只做参数校验与回执组装。
 */
import path from 'node:path'

import { DEFAULT_CANVAS, imageSizeFile } from '../core/artifacts.js'
import { getTask, pickStageResult, updateTask, readManifest, writeManifest } from '../core/workspace.js'
import { normalizeCanvas } from '../core/workspace/shared.js'

/** 默认叠放序：轮次先后 → 轮内层号升序（底板在下、上层在上）。 */
function naturalRank(task, item) {
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  const round = rounds.findIndex((row) => row.id === item.resultId)
  return [round < 0 ? 999 : round, item.index]
}

export function sortKeepsNaturally(task, keeps) {
  return keeps.slice().sort((a, b) => {
    const [ra, ia] = naturalRank(task, a)
    const [rb, ib] = naturalRank(task, b)
    return ra === rb ? ia - ib : ra - rb
  })
}

/**
 * 增删一层保留。返回 { resultId, index, on, keeps }。
 * 新增后按自然叠放序重排；用户可用 reorderKeeps 再手动调整。
 */
/** 默认 bbox：取层的裁剪偏移与尺寸（P3 之后层=实际尺寸）；没有 trim 则整画布。 */
export function bboxOfLayer(task, layer, natural = null) {
  const canvas = (task && task.canvas) || { w: DEFAULT_CANVAS.w, h: DEFAULT_CANVAS.h }
  const trim = layer && layer.trim
  const x = Number((trim && trim.x) || 0)
  const y = Number((trim && trim.y) || 0)
  // 契约：宽高恒等于层文件真实像素；trim 只提供摆放位置（x/y）
  if (natural && Number(natural.w) > 0 && Number(natural.h) > 0) {
    return { x, y, w: Math.round(Number(natural.w)), h: Math.round(Number(natural.h)) }
  }
  if (trim && trim.w && trim.h) {
    return { x, y, w: Number(trim.w), h: Number(trim.h) }
  }
  return bboxOf(task)
}

function layerAbs(workspaceDir, result, layer) {
  const rel = String((layer && layer.path) || '')
  if (rel === '') return ''
  if (path.isAbsolute(rel)) return rel
  return rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, (result && result.dir) || '', rel)
}

/** 默认 bbox：整块画布（层是全画布尺寸）。 */
export function bboxOf(task) {
  const canvas = (task && task.canvas) || { w: DEFAULT_CANVAS.w, h: DEFAULT_CANVAS.h }
  return { x: 0, y: 0, w: Number(canvas.w) || DEFAULT_CANVAS.w, h: Number(canvas.h) || DEFAULT_CANVAS.h }
}

export function setKeep({ workspaceDir, task, resultId, index, on, by = 'agent', name = '', group = '' }) {
  const result = pickStageResult(task, 'layers', resultId)
  const row = Number(index)
  const max = (result.layers || []).length - 1
  if (!Number.isInteger(row) || row < 0 || row > max) {
    throw new Error('层号越界：' + index + '（可用 0..' + max + '）')
  }
  const current = Array.isArray(task.keeps) ? task.keeps : []
  const exists = current.some((item) => item.resultId === result.id && item.index === row)
  const want = on === undefined ? !exists : on === true
  let next = current.filter((item) => !(item.resultId === result.id && item.index === row))
  const layerRow = (result.layers || []).find((item) => item.index === row)
  const meta = {}
  if (String(name || '').trim() !== '') meta.name = String(name).trim()
  if (String(group || '').trim() !== '') meta.group = String(group).trim()
  const natural = imageSizeFile(layerAbs(workspaceDir, result, layerRow))
  let bbox = bboxOfLayer(task, layerRow, natural)
  // 只有独立导入/生成图默认居中；拆层/合并/clean 保留 trim（否则构图会散）
  const standalone = ['import', 'qwen-gen'].includes(String(result.op || ''))
  if (standalone && (result.layers || []).length === 1) {
    const canvas = task.canvas || { w: DEFAULT_CANVAS.w, h: DEFAULT_CANVAS.h }
    bbox = { ...bbox, x: Math.max(0, Math.round((Number(canvas.w) - bbox.w) / 2)), y: Math.max(0, Math.round((Number(canvas.h) - bbox.h) / 2)) }
  }
  if (want) next = next.concat([{ resultId: result.id, index: row, bbox, ...meta, addedBy: by, at: new Date().toISOString() }])
  next = sortKeepsNaturally(task, next)
  updateTask(workspaceDir, task.id, { keeps: next })
  return { resultId: result.id, index: row, on: want, keeps: next }
}

/** 按给定 keys（resultId#index 顺序，自底向上）重写保留清单顺序。 */
export function reorderKeeps({ workspaceDir, task, keys }) {
  const list = Array.isArray(keys) ? keys.map(String) : []
  const byKey = new Map((task.keeps || []).map((item) => [item.resultId + '#' + item.index, item]))
  if (list.length !== byKey.size) throw new Error('顺序必须覆盖全部保留层')
  const next = list.map((key) => {
    const item = byKey.get(key)
    if (!item) throw new Error('未知层：' + key)
    return item
  })
  updateTask(workspaceDir, task.id, { keeps: next })
  return { keeps: next }
}

export { getTask }


/** 调整任务画布：只改画布，不动层/位置/资产；使旧确认失效（由 canvasChangedAt 判定）。 */
export function setTaskCanvas({ workspaceDir, task, canvas }) {
  const next = normalizeCanvas(canvas)
  if (!next) throw new Error('画布尺寸不合法：宽高需为 16–8192 的整数')
  const running = (task.stages || []).find((stage) => stage.status === 'running')
  if (running) throw new Error('当前阶段运行中，不能改画布：' + running.id)
  const previous = task.canvas || null
  if (previous && Number(previous.w) === next.w && Number(previous.h) === next.h) {
    return { changed: false, canvas: previous, canvasChangedAt: task.canvasChangedAt || null, previous }
  }
  const canvasChangedAt = new Date().toISOString()
  const written = updateTask(workspaceDir, task.id, { canvas: { ...next, source: 'manual' }, canvasChangedAt })
  return { changed: true, canvas: written.task.canvas, canvasChangedAt, previous, revision: written.revision }
}

/**
 * B-96 任务列表批量归档/恢复：一次读清单、一次写清单，逐项回执；
 * 缺失/无效任务不改其它有效项；已处于目标状态的项幂等跳过。
 */
export function setTasksArchived({ workspaceDir, taskIds, archived = true, reason = '', by = 'user' }) {
  if (!Array.isArray(taskIds)) throw new Error('taskIds 必须是数组')
  const ids = []
  const seen = new Set()
  for (const raw of taskIds) {
    const id = String(raw === undefined || raw === null ? '' : raw).trim()
    if (id === '' || seen.has(id)) continue
    seen.add(id); ids.push(id)
  }
  if (!ids.length) throw new Error('taskIds 不能为空')
  if (ids.length > 100) throw new Error('一次最多批量操作 100 个任务')
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const nextTasks = tasks.slice()
  const at = new Date().toISOString()
  const want = archived === true
  const results = []
  let changed = 0, unchanged = 0, failed = 0
  for (const taskId of ids) {
    const index = tasks.findIndex((task) => task.id === taskId)
    if (index < 0) { failed += 1; results.push({ taskId, ok: false, error: '没有这个任务：' + taskId }); continue }
    const task = tasks[index]
    if (Boolean(task.archivedAt) === want) {
      unchanged += 1; results.push({ taskId, ok: true, unchanged: true, archived: want }); continue
    }
    nextTasks[index] = { ...task, archivedAt: want ? at : null, archivedBy: want ? (by || 'user') : '', archivedReason: want ? String(reason || '') : '', updatedAt: at }
    changed += 1; results.push({ taskId, ok: true, unchanged: false, archived: want })
  }
  let revision = Number(manifest.revision) || 0
  if (changed > 0) revision = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks }).revision
  return { requested: ids.length, changed, unchanged, failed, results, archived: want, revision }
}
