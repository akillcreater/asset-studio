/**
 * 脚本阶段异步提交/执行（J2b）。
 * 入队时固定阶段配置（script/params/blocking）；脚本仍按现有 ABI 读取工作区当前输入目录。
 */
import { getTask, readManifest } from '../core/workspace.js'
import { getConfig } from '../core/store.js'
import { createQueuedJob } from './job-ledger.js'
import { runScriptStage } from './stage-runner.js'

export function resolveScriptStageRequest({ workspaceDir, taskId, stageId }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const task = getTask(workspaceDir, String(taskId))
  const stage = (task.stages || []).find((item) => item.id === String(stageId))
  if (!stage) throw new Error('任务里没有这个阶段：' + String(stageId))
  if ((stage.kind || '') !== 'script') throw new Error('阶段 ' + String(stageId) + ' 不是 script 类型（kind=' + (stage.kind || '?') + '）')
  const preparedStage = {
    id: stage.id,
    kind: 'script',
    script: String(stage.script || ''),
    params: stage.params && typeof stage.params === 'object' ? { ...stage.params } : {},
    blocking: stage.blocking === true,
  }
  return { manifest, task, stage, preparedStage, jobParams: { stageId: stage.id, stage: preparedStage } }
}

export function submitScriptStageJob({ workspaceDir, taskId, stageId, by = 'agent', sessionId = '' }) {
  const { manifest, task, jobParams } = resolveScriptStageRequest({ workspaceDir, taskId, stageId })
  return createQueuedJob(workspaceDir, {
    workspaceId: manifest.workspaceId || '',
    taskId: task.id,
    kind: 'script',
    capability: 'script',
    target: 'engine',
    lane: 'engine',
    params: jobParams,
    createdBySession: sessionId,
    by,
  })
}

export async function runScriptStageJob({ workspaceDir, job, signal = null }) {
  const task = getTask(workspaceDir, job.taskId)
  const p = job.params && typeof job.params === 'object' ? job.params : {}
  const result = await runScriptStage({
    workspaceDir,
    task,
    stageId: String(p.stageId || (p.stage && p.stage.id) || ''),
    cfg: getConfig(),
    preparedStage: p.stage || null,
    signal,
  })
  return { resultId: result.resultId, phase: result.blocked ? 'blocked' : 'done' }
}
