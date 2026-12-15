/**
 * split 异步提交（J2）：入队时固定输入快照与参数，不执行引擎。
 */
import path from 'node:path'

import { readManifest, getTask } from '../core/workspace.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import { createQueuedJob } from './job-ledger.js'
import { pickSplitInput } from './split-run.js'

export function resolveSplitRequest({ workspaceDir, taskId, inputId = '', args = {} }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const task = getTask(workspaceDir, String(taskId))
  const picked = pickSplitInput(workspaceDir, task, inputId)
  const params = { input: picked.inputRel, inputId: picked.inputId }
  for (const key of ['layers', 'steps', 'max_side', 'seed', 'prompt']) {
    if (args[key] !== undefined) params[key] = args[key]
  }
  return { manifest, task, picked, params, inputAbs: path.join(workspaceDir, picked.inputRel) }
}

export function submitSplitJob({ workspaceDir, taskId, inputId = '', args = {}, by = 'agent', sessionId = '' }) {
  const { manifest, task, picked, params } = resolveSplitRequest({ workspaceDir, taskId, inputId, args })
  return createQueuedJob(workspaceDir, {
    workspaceId: manifest.workspaceId || '',
    taskId: task.id,
    kind: 'split',
    capability: 'split',
    target: 'engine',
    lane: 'engine',
    params,
    createdBySession: sessionId,
    by,
  }, {
    prepare: (jobId) => snapshotRoundInputs(workspaceDir, task.id, jobId, [picked.input]),
  })
}
