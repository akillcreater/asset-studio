/**
 * 工作区 Job 账本（J1）：创建、查询、取消、恢复、等待。
 * 文件读写走 core/jobs；状态转换和校验走 domain/jobs。不执行、不调度。
 */
import { acquireLock } from '../core/lock.js'
import {
  ensureJobsDir,
  isJobId,
  listJobRecords,
  nextJobId,
  readJobRecord,
  writeJobRecord,
} from '../core/jobs.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import {
  applyJobTransition,
  canRetryJob,
  classifyJobFailure,
  createJobRecord,
  isJobTerminal,
  validateJobRecord,
} from './jobs.js'

function requireWorkspace(workspaceDir) {
  if (!workspaceDir) throw new Error('缺少工作区目录')
}

function checkedRecord(record) {
  const errors = validateJobRecord(record)
  if (errors.length > 0) throw new Error('job 记录不合法：' + errors[0])
  return record
}

/** 新建 queued job；ID 在工作区锁内分配，调用方不需要知道下一个序号。 */
export function createQueuedJob(workspaceDir, input = {}, options = {}) {
  requireWorkspace(workspaceDir)
  const lock = acquireLock(workspaceDir, 'jobs-ledger', { label: 'job 账本', by: String(input.by || 'agent') })
  try {
    ensureJobsDir(workspaceDir)
    const id = nextJobId(workspaceDir)
    const preparedInputs = typeof options.prepare === 'function' ? options.prepare(id) : input.inputs
    const record = createJobRecord({ ...input, id, inputs: preparedInputs, logFile: id + '.log' })
    writeJobRecord(workspaceDir, record)
    return record
  } finally {
    lock.release()
  }
}

export function readJob(workspaceDir, jobId) {
  requireWorkspace(workspaceDir)
  const record = readJobRecord(workspaceDir, jobId)
  if (record === null) return null
  return checkedRecord(record)
}

export function listJobs(workspaceDir, filter = {}) {
  requireWorkspace(workspaceDir)
  const taskId = String(filter.taskId || '')
  const status = String(filter.status || '')
  return listJobRecords(workspaceDir)
    .filter((record) => validateJobRecord(record).length === 0)
    .filter((record) => !taskId || record.taskId === taskId)
    .filter((record) => !status || record.status === status)
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id)))
}

/** 读取当前记录并推进状态；同一 job 的写入用短文件锁串行化。 */
export function transitionStoredJob(workspaceDir, jobId, nextStatus, patch = {}) {
  requireWorkspace(workspaceDir)
  const lock = acquireLock(workspaceDir, 'job-' + jobId, { label: 'job ' + jobId, by: 'job-worker' })
  try {
    const current = readJob(workspaceDir, jobId)
    if (!current) throw new Error('没有这个 job：' + jobId)
    const next = applyJobTransition(current, nextStatus, patch)
    writeJobRecord(workspaceDir, next)
    return next
  } finally {
    lock.release()
  }
}

/** 取消：queued 立即终止；running 只写 cancelRequested；终态幂等返回。 */
export function requestJobCancel(workspaceDir, jobId) {
  requireWorkspace(workspaceDir)
  const lock = acquireLock(workspaceDir, 'job-' + jobId, { label: 'job cancel ' + jobId, by: 'user' })
  try {
    const current = readJob(workspaceDir, jobId)
    if (!current) throw new Error('没有这个 job：' + jobId)
    if (isJobTerminal(current.status)) return { job: current, changed: false }
    if (current.status === 'cancelRequested') return { job: current, changed: false }
    if (current.status === 'queued') {
      const job = applyJobTransition(current, 'cancelled')
      writeJobRecord(workspaceDir, job)
      return { job, changed: true }
    }
    if (current.status === 'running') {
      const job = applyJobTransition(current, 'cancelRequested')
      writeJobRecord(workspaceDir, job)
      return { job, changed: true }
    }
    return { job: current, changed: false }
  } finally {
    lock.release()
  }
}

/** Host 启动时调用：上次进程留下的 running/cancelRequested 标 interrupted。 */
export function recoverInterruptedJobs(workspaceDir) {
  requireWorkspace(workspaceDir)
  const interrupted = []
  for (const record of listJobs(workspaceDir)) {
    if (record.status !== 'running' && record.status !== 'cancelRequested') continue
    try {
      const job = transitionStoredJob(workspaceDir, record.id, 'interrupted', {
        error: {
          code: 'host-exit',
          message: record.status === 'cancelRequested' ? 'Host 进程在取消完成前退出，job 已中断' : 'Host 进程退出，job 已中断',
          retryable: true,
        },
      })
      interrupted.push(job)
    } catch (error) { /* 并发已结束/被改写的记录不阻塞恢复 */ }
  }
  return interrupted
}

function retryInputSpecs(inputs) {
  if (!Array.isArray(inputs) || inputs.length === 0) return []
  return inputs.map((item, index) => {
    const rel = String((item && (item.snapshot || item.path)) || '')
    if (rel === '') throw new Error('job 输入快照缺少路径，无法重试')
    return {
      id: String(item.inputId || item.name || 'input-' + index),
      path: rel,
      assetId: String(item.assetId || ''),
      assetVersion: item.assetVersion === undefined ? null : item.assetVersion,
      sha256: String(item.sha256 || ''),
      role: String(item.role || ''),
      name: String(item.name || ''),
    }
  })
}

/**
 * 手动重试：只创建一个新的 queued job，不修改旧 job、不自动继续重试。
 * 输入快照复制到新 job 的目录，参数/类型/目标沿用旧 job；成功后仍需走确认等原有门禁。
 */
export function retryStoredJob(workspaceDir, jobId, options = {}) {
  requireWorkspace(workspaceDir)
  const id = String(jobId || '')
  if (!isJobId(id)) throw new Error('不合法的 job id：' + id)
  const lock = acquireLock(workspaceDir, 'job-retry-' + id, { label: 'job ' + id + ' 的重试', by: String(options.by || 'user') })
  try {
    const old = readJob(workspaceDir, id)
    if (!old) throw new Error('没有这个 job：' + id)
    if (!canRetryJob(old)) {
      throw new Error(`只有失败、中断或已取消的 job 可以重试（当前：${old.status}）`)
    }
    const pending = listJobs(workspaceDir).find((job) => job.retryOf === old.id && !isJobTerminal(job.status))
    if (pending) throw new Error('这个 job 已有未完成的重试：' + pending.id)
    const specs = retryInputSpecs(old.inputs)
    const job = createQueuedJob(workspaceDir, {
      workspaceId: old.workspaceId,
      taskId: old.taskId,
      kind: old.kind,
      capability: old.capability,
      target: old.target,
      lane: old.lane,
      params: old.params,
      paramsHash: old.paramsHash,
      inputs: specs,
      retryOf: old.id,
      createdBySession: String(options.sessionId || ''),
      by: String(options.by || 'user'),
    }, specs.length > 0
      ? { prepare: (newJobId) => snapshotRoundInputs(workspaceDir, old.taskId, newJobId, specs) }
      : {})
    return { job, from: old.id }
  } finally {
    lock.release()
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))
}

/** 有界等待：只返回当前账本事实，不会执行/重试 job。 */
export async function waitForJobTerminal(workspaceDir, jobId, options = {}) {
  const timeoutMs = Math.max(0, Number(options.timeoutMs === undefined ? 10000 : options.timeoutMs) || 0)
  const pollMs = Math.max(50, Number(options.pollMs || 200) || 200)
  const started = Date.now()
  for (;;) {
    const job = readJob(workspaceDir, jobId)
    if (!job) throw new Error('没有这个 job：' + jobId)
    const waited = Date.now() - started
    if (isJobTerminal(job.status)) return { job, done: true, waitedMs: waited }
    if (waited >= timeoutMs) return { job, done: false, waitedMs: waited }
    await sleep(Math.min(pollMs, timeoutMs - waited))
  }
}

/** 给工具/面板列表用的摘要，不返回完整 inputs 快照和日志内容。 */
/** 未终态 job 摘要（queued/running/cancelRequested），给 context/list/get 与面板只读状态用。 */
export function openJobs(workspaceDir, filter = {}) {
  requireWorkspace(workspaceDir)
  return listJobs(workspaceDir, filter)
    .filter((record) => !isJobTerminal(record.status))
    .map(jobSummary)
}

export function jobSummary(record) {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    taskId: record.taskId,
    kind: record.kind,
    capability: record.capability,
    target: record.target,
    lane: record.lane,
    status: record.status,
    phase: record.phase,
    attempts: record.attempts,
    resultId: record.resultId,
    error: record.error,
    createdAt: record.createdAt,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    logFile: record.logFile,
    retryOf: record.retryOf || '',
    canRetry: canRetryJob(record),
    failure: classifyJobFailure(record),
  }
}

/** 工具/面板共用入口：status/list/cancel/wait，返回给智能体/面板的摘要。 */
export async function jobRequest(workspaceDir, input = {}) {
  requireWorkspace(workspaceDir)
  const action = String(input.action || 'list')
  if (action === 'status') {
    const job = readJob(workspaceDir, String(input.jobId || ''))
    if (!job) throw new Error('没有这个 job：' + String(input.jobId || ''))
    return { job: jobSummary(job) }
  }
  if (action === 'list') {
    return { jobs: listJobs(workspaceDir, { taskId: input.taskId, status: input.status }).map(jobSummary) }
  }
  if (action === 'cancel') {
    const result = requestJobCancel(workspaceDir, String(input.jobId || ''))
    return { job: jobSummary(result.job), changed: result.changed }
  }
  if (action === 'wait') {
    const timeoutMs = Math.min(60000, Math.max(0, Number(input.timeoutMs === undefined ? 10000 : input.timeoutMs) || 0))
    const result = await waitForJobTerminal(workspaceDir, String(input.jobId || ''), { timeoutMs })
    return { job: jobSummary(result.job), done: result.done, waitedMs: result.waitedMs }
  }
  if (action === 'retry') {
    const result = retryStoredJob(workspaceDir, String(input.jobId || ''), { by: String(input.by || 'user'), sessionId: String(input.sessionId || input.session || '') })
    return { job: jobSummary(result.job), retryOf: result.from }
  }
  throw new Error('未知 job action：' + action)
}
