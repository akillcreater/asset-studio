/**
 * 批量计划 / 入队（J3）。
 *
 * 只做三件事：
 *   1. 校验并规范化一批 split / capability / stage 请求；
 *   2. 对同一批和当前 open job 做重复识别（相同任务、输入内容、参数）；
 *   3. 显式 enqueue 时按计划顺序创建 job，计划输出与实际入队使用同一份判定。
 *
 * 不改确认/导出门禁，不做自动重试；入队仍遵守任务串行与 engine lane。
 */
import crypto from 'node:crypto'

import { getConfig } from '../core/store.js'
import { sha256File } from '../core/artifacts.js'
import { withWorkspaceWrite } from '../core/workspace/write-queue.js'
import { listJobs, jobSummary } from './job-ledger.js'
import { isJobTerminal } from './jobs.js'
import { resolveSplitRequest, submitSplitJob } from './split-jobs.js'
import { resolveCapabilityRequest, submitCapabilityJob } from './capability-jobs.js'
import { resolveScriptStageRequest, submitScriptStageJob } from './stage-jobs.js'

export const BATCH_MAX_ITEMS = 20

function canonical(value) {
  if (value === undefined) return null
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(canonical)
  const out = {}
  for (const key of Object.keys(value).sort()) {
    if (value[key] !== undefined) out[key] = canonical(value[key])
  }
  return out
}

function stableStringify(value) {
  return JSON.stringify(canonical(value))
}

function shortKey(signature) {
  return crypto.createHash('sha256').update(stableStringify(signature)).digest('hex').slice(0, 12)
}

function splitSignature({ taskId, inputSha, params, cfg }) {
  return {
    taskId: String(taskId),
    op: 'split',
    inputSha: String(inputSha || ''),
    layers: Number(params.layers ?? cfg.layers),
    steps: Number(params.steps ?? cfg.steps),
    max_side: Number(params.max_side ?? cfg.maxSide),
    seed: params.seed === undefined || params.seed === null ? null : Number(params.seed),
    prompt: String(params.prompt || ''),
  }
}

function capabilitySignature({ taskId, capability, inputSha, params }) {
  return {
    taskId: String(taskId),
    op: 'capability',
    capability: String(capability || ''),
    inputSha: String(inputSha || ''),
    params: params && typeof params === 'object' ? params : {},
  }
}

function stageSignature({ taskId, stageId, preparedStage }) {
  const stage = preparedStage || {}
  return {
    taskId: String(taskId),
    op: 'stage',
    stageId: String(stageId || stage.id || ''),
    script: String(stage.script || ''),
    params: stage.params && typeof stage.params === 'object' ? stage.params : {},
    blocking: stage.blocking === true,
  }
}

function signatureOfJob(job, cfg) {
  const params = job.params && typeof job.params === 'object' ? job.params : {}
  if (job.kind === 'split') {
    const inputSha = job.inputs && job.inputs[0] ? job.inputs[0].sha256 || '' : ''
    return splitSignature({ taskId: job.taskId, inputSha, params, cfg })
  }
  if (job.kind === 'capability') {
    const inputSha = job.inputs && job.inputs[0] ? job.inputs[0].sha256 || '' : ''
    return capabilitySignature({
      taskId: job.taskId,
      capability: job.capability || params.capability || '',
      inputSha,
      params: params.params || {},
    })
  }
  if (job.kind === 'script') {
    return stageSignature({ taskId: job.taskId, stageId: params.stageId || (params.stage && params.stage.id) || '', preparedStage: params.stage || {} })
  }
  return null
}

function summarize(op, context) {
  if (op === 'split') {
    return `拆层 ${context.taskId} · 输入 ${context.inputLabel || '—'} · ${context.sig.layers}层 / ${context.sig.steps}步 / ${context.sig.max_side}px` + (context.sig.seed === null ? '' : ` / seed ${context.sig.seed}`)
  }
  if (op === 'capability') {
    return `能力 ${context.taskId} · ${context.sig.capability} · 来源 ${context.sourceLabel}`
  }
  return `脚本段 ${context.taskId} · ${context.sig.stageId}`
}

/** 只读批量计划；不创建 job、不改任务。 */
export function planBatch(workspaceDir, items) {
  if (!Array.isArray(items)) throw new Error('items 必须是数组')
  if (items.length === 0) throw new Error('批量至少需要 1 项')
  if (items.length > BATCH_MAX_ITEMS) throw new Error(`一次最多 ${BATCH_MAX_ITEMS} 项（收到 ${items.length} 项）`)
  const cfg = getConfig()
  const existingOpen = new Map()
  for (const job of listJobs(workspaceDir)) {
    if (isJobTerminal(job.status)) continue
    const sig = signatureOfJob(job, cfg)
    if (sig) existingOpen.set(stableStringify(sig), job)
  }
  const seen = new Map()
  const results = []
  for (const [index, item] of items.entries()) {
    const op = String((item && (item.op || item.kind)) || '').toLowerCase()
    const taskId = String((item && item.taskId) || '')
    try {
      if (!item || typeof item !== 'object') throw new Error('item 必须是对象')
      if (!taskId) throw new Error('缺少 taskId')
      if (op === 'split') {
        const resolved = resolveSplitRequest({ workspaceDir, taskId, inputId: String(item.inputId || ''), args: item })
        const inputSha = sha256File(resolved.inputAbs)
        const sig = splitSignature({ taskId: resolved.task.id, inputSha, params: resolved.params, cfg })
        const key = shortKey(sig)
        const base = {
          index, op, taskId: resolved.task.id, status: 'ready', key,
          summary: summarize(op, { taskId: resolved.task.id, inputLabel: resolved.picked.inputId, sig }),
        }
        const existing = existingOpen.get(stableStringify(sig))
        if (existing) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'job', jobId: existing.id } })
          continue
        }
        if (seen.has(stableStringify(sig))) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'batch', index: seen.get(stableStringify(sig)) } })
          continue
        }
        seen.set(stableStringify(sig), index)
        results.push(base)
        continue
      }
      if (op === 'capability') {
        const resolved = resolveCapabilityRequest({
          workspaceDir, taskId,
          capability: String(item.capability || ''),
          resultId: String(item.resultId || ''),
          index: Number(item.index),
          params: item.params && typeof item.params === 'object' ? item.params : {},
        })
        const sig = capabilitySignature({
          taskId: resolved.task.id,
          capability: resolved.params.capability,
          inputSha: resolved.inputSha,
          params: resolved.params.params,
        })
        const key = shortKey(sig)
        const sourceLabel = resolved.round.id + '#' + resolved.params.sourceIndex
        const base = {
          index, op, taskId: resolved.task.id, status: 'ready', key,
          summary: summarize(op, { taskId: resolved.task.id, sourceLabel, sig }),
        }
        const existing = existingOpen.get(stableStringify(sig))
        if (existing) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'job', jobId: existing.id } })
          continue
        }
        if (seen.has(stableStringify(sig))) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'batch', index: seen.get(stableStringify(sig)) } })
          continue
        }
        seen.set(stableStringify(sig), index)
        results.push(base)
        continue
      }
      if (op === 'stage') {
        const resolved = resolveScriptStageRequest({ workspaceDir, taskId, stageId: String(item.stageId || '') })
        const sig = stageSignature({ taskId: resolved.task.id, stageId: resolved.stage.id, preparedStage: resolved.preparedStage })
        const key = shortKey(sig)
        const base = {
          index, op, taskId: resolved.task.id, status: 'ready', key,
          summary: summarize(op, { taskId: resolved.task.id, sig }),
        }
        const existing = existingOpen.get(stableStringify(sig))
        if (existing) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'job', jobId: existing.id } })
          continue
        }
        if (seen.has(stableStringify(sig))) {
          results.push({ ...base, status: 'duplicate', duplicateOf: { kind: 'batch', index: seen.get(stableStringify(sig)) } })
          continue
        }
        seen.set(stableStringify(sig), index)
        results.push(base)
        continue
      }
      throw new Error('op 只支持 split / capability / stage')
    } catch (error) {
      results.push({ index, op, taskId, status: 'invalid', error: String((error && error.message) || error) })
    }
  }
  const counts = {
    ready: results.filter((item) => item.status === 'ready').length,
    duplicate: results.filter((item) => item.status === 'duplicate').length,
    invalid: results.filter((item) => item.status === 'invalid').length,
  }
  return {
    dryRun: true,
    limit: BATCH_MAX_ITEMS,
    total: items.length,
    canEnqueue: counts.invalid === 0,
    counts,
    items: results,
  }
}

/** 按同一份计划入队；重复项跳过，任何无效项会让整批不入队。 */
export function enqueueBatch(workspaceDir, items, options = {}) {
  const plan = planBatch(workspaceDir, items)
  const by = String(options.by || 'agent')
  const sessionId = String(options.sessionId || '')
  if (plan.counts.invalid > 0) {
    return { ...plan, dryRun: false, ok: false, error: '批量计划有无效项，未入队', jobs: [], createdCount: 0 }
  }
  const jobs = []
  let failedIndex = -1
  let failure = ''
  for (const item of plan.items) {
    if (item.status !== 'ready') continue
    const request = items[item.index]
    try {
      if (item.op === 'split') {
        jobs.push(jobSummary(submitSplitJob({
          workspaceDir, taskId: String(request.taskId), inputId: String(request.inputId || ''),
          args: request, by, sessionId,
        })))
      } else if (item.op === 'capability') {
        jobs.push(jobSummary(submitCapabilityJob({
          workspaceDir, taskId: String(request.taskId), capability: String(request.capability || ''),
          resultId: String(request.resultId || ''), index: Number(request.index),
          params: request.params && typeof request.params === 'object' ? request.params : {},
          by, sessionId,
        })))
      } else if (item.op === 'stage') {
        jobs.push(jobSummary(submitScriptStageJob({
          workspaceDir, taskId: String(request.taskId), stageId: String(request.stageId || ''),
          by, sessionId,
        })))
      }
    } catch (error) {
      failedIndex = item.index
      failure = String((error && error.message) || error)
      break
    }
  }
  const result = { ...plan, dryRun: false, ok: failedIndex < 0, jobs, createdCount: jobs.length }
  if (failedIndex >= 0) {
    result.error = `第 ${failedIndex} 项入队失败：${failure}`
    result.failedIndex = failedIndex
  }
  return result
}

/**
 * B-20：原子去重入口。plan（查现行 open job 与同批重复）和全部 submit 在同一个
 * 工作区写队列 turn 内完成；另一个并发请求只能在前一个完整入队后重新 plan。
 * 面板 route 与 task_batch 工具都走这里；tool 外层已有同 key 重入锁，不会自锁。
 */
export async function enqueueBatchAtomic(workspaceDir, items, options = {}) {
  return withWorkspaceWrite(workspaceDir, () => enqueueBatch(workspaceDir, items, options), { label: 'batch enqueue' })
}
