/**
 * workspace/stages —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import path from 'node:path'
import { getTask, updateTask } from './tasks.js'
import { readManifest, writeManifest } from './manifest.js'
import { git } from './git.js'
import { hashFile } from './inputs.js'
import { STAGES, nowIso } from './shared.js'

/** 标记"采用"哪一轮（generate / layers）；传空串取消。 */
function adoptResult(workspaceDir, taskId, stageId, resultId) {
  const task = getTask(workspaceDir, taskId)
  const adopted = Object.assign({}, task.adopted || {})
  if (!resultId) delete adopted[stageId]
  else adopted[stageId] = String(resultId)
  updateTask(workspaceDir, taskId, { adopted })
  return adopted
}


/** 把某一轮结果从清单里移除（磁盘文件保留，历史仍可在 git 里找回）。 */
function removeStageResult(workspaceDir, taskId, stageId, resultId) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const tasks = (manifest.tasks || []).slice()
  const index = tasks.findIndex((item) => item.id === taskId)
  if (index < 0) throw new Error('没有这个任务：' + taskId)
  const task = tasks[index]
  const stages = (task.stages || []).map((stage) => (stage.id !== stageId ? stage : {
    ...stage,
    results: (stage.results || []).filter((item) => item.id !== resultId),
    status: (stage.results || []).filter((item) => item.id !== resultId).length > 0 ? stage.status : 'pending',
  }))
  const adopted = Object.assign({}, task.adopted || {})
  if (adopted[stageId] === resultId) delete adopted[stageId]
  tasks[index] = { ...task, stages, adopted }
  const written = writeManifest(workspaceDir, { ...manifest, tasks })
  return { task: tasks[index], revision: written.revision }
}



/**
 * 评审之后层文件有没有被改过（外部编辑器原地保存是最常见的原因）。
 * 判定依据是评审时记录的 hashes 快照，跟 git 无关——没提交也能发现。
 */
function reviewStale(workspaceDir, result) {
  const review = result && result.review
  if (!review || !review.hashes) return { stale: false, changed: [] }
  const changed = []
  for (const layer of result.layers || []) {
    const name = path.basename(layer.path)
    const expected = review.hashes[name]
    if (expected && hashFile(path.join(workspaceDir, layer.path)) !== expected) changed.push(name)
  }
  return { stale: changed.length > 0, changed }
}


/** 全清单内递增的结果编号（跨任务唯一，方便日志里对账）。 */
function nextResultId(manifest) {
  let max = 0
  for (const task of manifest.tasks || []) {
    for (const stage of task.stages || []) {
      for (const result of stage.results || []) {
        const n = Number(String(result && result.id || '').replace(/^sr-/, ''))
        if (Number.isFinite(n)) max = Math.max(max, n)
      }
    }
  }
  return `sr-${String(max + 1).padStart(4, '0')}`
}


/** 取某一段的结果；不给 resultId 就取最后一次。 */
function pickStageResult(task, stageId, resultId) {
  const stage = (task.stages || []).find((item) => item.id === stageId)
  if (!stage) throw new Error(`任务 ${task.id} 没有这一段：${stageId}（可用 ${STAGES.join('/')}）`)
  const results = stage.results || []
  if (results.length === 0) throw new Error(`任务 ${task.id} 的 ${stageId} 段还没有结果`)
  const found = resultId ? results.find((item) => item.id === resultId) : results[results.length - 1]
  if (!found) throw new Error(`任务 ${task.id} 的 ${stageId} 段没有这个结果：${resultId}`)
  return found
}


/** 往某一段追加一条结果，并把该段状态推进。 */
function addStageResult(workspaceDir, taskId, stageId, result, expectedRevision) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const taskIndex = tasks.findIndex((item) => item.id === taskId)
  if (taskIndex < 0) throw new Error(`没有这个任务：${taskId}`)
  const task = tasks[taskIndex]
  const stageIndex = (task.stages || []).findIndex((item) => item.id === stageId)
  if (stageIndex < 0) throw new Error(`任务 ${taskId} 没有这一段：${stageId}（可用 ${STAGES.join('/')}）`)
  const full = { id: result.id || nextResultId(manifest), stage: stageId, createdAt: nowIso(), createdBy: result.createdBy || 'agent', ...result }
  const stages = task.stages.slice()
  stages[stageIndex] = {
    ...stages[stageIndex],
    status: result.status || 'done',
    results: [...(stages[stageIndex].results || []), full],
  }
  const nextTasks = tasks.slice()
  nextTasks[taskIndex] = { ...task, stages, status: 'active' }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks }, expectedRevision)
  return { result: full, revision: written.revision }
}


/** 改一条已有结果（例如补上评审结论）。 */
function updateStageResult(workspaceDir, taskId, stageId, resultId, patch, expectedRevision) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const taskIndex = tasks.findIndex((item) => item.id === taskId)
  if (taskIndex < 0) throw new Error(`没有这个任务：${taskId}`)
  const task = tasks[taskIndex]
  const stageIndex = (task.stages || []).findIndex((item) => item.id === stageId)
  if (stageIndex < 0) throw new Error(`任务 ${taskId} 没有这一段：${stageId}`)
  const stage = task.stages[stageIndex]
  const results = (stage.results || []).map((item) => (item.id === resultId ? { ...item, ...patch, updatedAt: nowIso() } : item))
  if (!results.some((item) => item.id === resultId)) throw new Error(`没有这个结果：${resultId}`)
  const stages = task.stages.slice()
  stages[stageIndex] = { ...stage, results }
  const nextTasks = tasks.slice()
  nextTasks[taskIndex] = { ...task, stages }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks }, expectedRevision)
  return { revision: written.revision }
}


/** 只推进某一段的状态（不增删结果）。 */
function setStageStatus(workspaceDir, taskId, stageId, status, extra = {}, expectedRevision) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const taskIndex = tasks.findIndex((item) => item.id === taskId)
  if (taskIndex < 0) throw new Error(`没有这个任务：${taskId}`)
  const task = tasks[taskIndex]
  const stageIndex = (task.stages || []).findIndex((item) => item.id === stageId)
  if (stageIndex < 0) throw new Error(`任务 ${taskId} 没有这一段：${stageId}`)
  const stages = task.stages.slice()
  stages[stageIndex] = { ...stages[stageIndex], status, ...(extra && typeof extra === 'object' ? extra : {}) }
  const nextTasks = tasks.slice()
  nextTasks[taskIndex] = { ...task, stages }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks }, expectedRevision)
  return { revision: written.revision }
}

/* ---------------- 接管已有目录 ---------------- */


export { addStageResult, adoptResult, nextResultId, pickStageResult, removeStageResult, reviewStale, setStageStatus, updateStageResult }
