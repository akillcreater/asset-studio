/**
 * 能力异步提交/执行（J2b）：入队时固定源层快照与参数。
 */
import fs from 'node:fs'

import { getTask, readManifest } from '../core/workspace.js'
import { layerAbsPath, sha256File } from '../core/artifacts.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import { createQueuedJob } from './job-ledger.js'
import { runCapability } from './capability-run.js'

export function resolveCapabilityRequest({ workspaceDir, taskId, capability, resultId, index, params = {} }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const task = getTask(workspaceDir, String(taskId))
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  const round = rounds.find((row) => row.id === String(resultId))
  if (!round) throw new Error('找不到这一轮：' + String(resultId))
  const layer = (round.layers || []).find((row) => row.index === Number(index))
  if (!layer) throw new Error('找不到这一层：' + String(resultId) + '#' + index)
  const srcAbs = layerAbsPath(workspaceDir, round, layer)
  if (!fs.existsSync(srcAbs)) throw new Error('源层文件不存在：' + srcAbs)
  const sourceMeta = {
    sha256: layer.sha256 || '',
    trim: layer.trim || null,
    width: Number(layer.width) > 0 ? Number(layer.width) : (layer.trim && layer.trim.w) || 0,
    height: Number(layer.height) > 0 ? Number(layer.height) : (layer.trim && layer.trim.h) || 0,
  }
  return {
    manifest, task, round, layer, srcAbs, sourceMeta,
    inputSha: sha256File(srcAbs),
    params: {
      capability: String(capability || ''),
      sourceResultId: round.id,
      sourceIndex: Number(index),
      sourceMeta,
      params: params && typeof params === 'object' ? params : {},
    },
  }
}

export function submitCapabilityJob({ workspaceDir, taskId, capability, resultId, index, params = {}, by = 'agent', sessionId = '' }) {
  const resolved = resolveCapabilityRequest({ workspaceDir, taskId, capability, resultId, index, params })
  const { manifest, task, round, layer, srcAbs, params: jobParams } = resolved
  return createQueuedJob(workspaceDir, {
    workspaceId: manifest.workspaceId || '',
    taskId: task.id,
    kind: 'capability',
    capability: String(capability || ''),
    target: 'engine',
    lane: 'engine',
    params: jobParams,
    createdBySession: sessionId,
    by,
  }, {
    prepare: (jobId) => snapshotRoundInputs(workspaceDir, task.id, jobId, [{
      id: round.id + '#' + index,
      path: srcAbs,
      assetId: '',
      assetVersion: null,
      sha256: layer.sha256 || '',
      role: 'source',
      name: round.id + '#' + index,
    }]),
  })
}

export async function runCapabilityJob({ workspaceDir, job, signal = null }) {
  const task = getTask(workspaceDir, job.taskId)
  const p = job.params && typeof job.params === 'object' ? job.params : {}
  const result = await runCapability({
    workspaceDir,
    task,
    capability: String(job.capability || p.capability || ''),
    resultId: String(p.sourceResultId || ''),
    index: Number(p.sourceIndex),
    params: p.params && typeof p.params === 'object' ? p.params : {},
    preparedInputs: job.inputs,
    sourceMeta: p.sourceMeta || null,
    signal,
  })
  return { resultId: result.resultId, phase: 'done' }
}
