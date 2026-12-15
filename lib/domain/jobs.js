/**
 * Job 领域模型（J0）：记录、状态机、校验。
 * 这里只做纯数据/状态转换，不调度、不执行、不读写文件。
 */
import { isJobId } from '../core/jobs.js'
import { FAILURE_CATEGORIES } from './failure.js'

export const JOB_SCHEMA_VERSION = 1

export const JOB_STATUSES = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelRequested',
  'cancelled',
  'interrupted',
]

export const JOB_TERMINAL_STATUSES = ['succeeded', 'failed', 'cancelled', 'interrupted']

/** 允许的状态转换；running→cancelRequested 由调度器向支持 signal 的 runner 发 AbortSignal。 */
export const JOB_TRANSITIONS = {
  queued: ['running', 'cancelled'],
  running: ['succeeded', 'failed', 'cancelRequested', 'interrupted'],
  cancelRequested: ['cancelled', 'succeeded', 'failed', 'interrupted'],
  succeeded: [],
  failed: [],
  cancelled: [],
  interrupted: [],
}

export function isJobTerminal(status) {
  return JOB_TERMINAL_STATUSES.includes(status)
}

export function canTransitionJob(from, to) {
  return (JOB_TRANSITIONS[from] || []).includes(to)
}

function isoNow(now) {
  return String(now || new Date().toISOString())
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : ''
}

const FAILURE_META = {
  route: { label: '能力/脚本路线', hint: '检查工作区能力路线或脚本路径后再重试。', retryable: false },
  input: { label: '输入/源层', hint: '输入图、源层或快照已变化/缺失，修正后再重试。', retryable: false },
  conflict: { label: '任务冲突', hint: '同任务正在运行或资源被锁定，稍后可手动重试。', retryable: true },
  timeout: { label: '执行超时', hint: '检查引擎状态或缩短任务后再重试。', retryable: true },
  engine: { label: '引擎执行', hint: '检查引擎、模型或配置后手动重试。', retryable: true },
}

function byCategory(category) {
  return { category, ...FAILURE_META[category] }
}

/** 失败分类：给队列面板/工具看的稳定标签；不触发任何自动重试。 */
export function classifyJobFailure(record) {
  if (!record || typeof record !== 'object') return null
  if (record.status === 'interrupted') {
    return { category: 'interrupted', label: 'Host 中断', hint: 'Host 进程退出导致中断；确认现场后可手动重试。', retryable: true }
  }
  if (record.status !== 'failed') return null
  const error = record.error && typeof record.error === 'object' ? record.error : {}
  const code = String(error.code || '').toLowerCase()
  const prefix = code.split(/[-_:]/)[0]
  if (FAILURE_CATEGORIES.includes(prefix)) return byCategory(prefix)
  // 旧 job 记录没有稳定 error.code；message 兜底只为历史数据，新 runner 必须写 code。
  const raw = `${code} ${String(error.message || '')}`.toLowerCase()
  if (/路线|没有注册这个能力|没有登记|脚本不在|脚本不存在|capabilities\.json|unregistered/.test(raw)) {
    return byCategory('route')
  }
  if (/输入池里没有|没有可用的输入图|输入文件|源层文件不存在|源层快照|输入快照|找不到这一轮|找不到这一层/.test(raw)) {
    return byCategory('input')
  }
  if (/锁定|占用|正在运行|资源忙|resource busy|ebusy|lock/.test(raw)) {
    return byCategory('conflict')
  }
  if (/超时|timed out|etimedout|timeout/.test(raw)) {
    return byCategory('timeout')
  }
  if (/拆层失败|能力执行失败|脚本阶段失败|执行器|comfyui|spawn|econnrefused|python/.test(raw)) {
    return byCategory('engine')
  }
  return { category: 'unknown', label: '未知失败', hint: '查看错误信息与 job 日志后决定是否重试。', retryable: error.retryable === true }
}

/** 是否提供手动重试入口（不表示会自动重试）。 */
export function canRetryJob(record) {
  return Boolean(record) && ['failed', 'interrupted', 'cancelled'].includes(record.status)
}

function isIsoLike(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(Date.parse(value))
}

/** 校验 job 记录；返回错误文本数组（空数组 = 合法）。 */
export function validateJobRecord(record) {
  const errors = []
  if (!record || typeof record !== 'object') return ['job 记录必须是对象']
  if (record.schema !== JOB_SCHEMA_VERSION) errors.push('schema 必须为 ' + JOB_SCHEMA_VERSION)
  if (!isJobId(record.id)) errors.push('id 不合法')
  if (!cleanString(record.kind)) errors.push('kind 不能为空')
  if (!cleanString(record.taskId)) errors.push('taskId 不能为空')
  if (!JOB_STATUSES.includes(record.status)) errors.push('status 不合法：' + String(record.status || ''))
  if (!Number.isInteger(record.attempts) || record.attempts < 0) errors.push('attempts 必须是非负整数')
  for (const key of ['createdAt', 'updatedAt']) {
    if (!isIsoLike(record[key])) errors.push(key + ' 必须是 ISO 时间')
  }
  for (const key of ['startedAt', 'finishedAt']) {
    if (record[key] !== null && record[key] !== undefined && !isIsoLike(record[key])) errors.push(key + ' 必须是 ISO 时间或 null')
  }
  if (isJobTerminal(record.status) && !isIsoLike(record.finishedAt)) errors.push('已完成状态必须有 finishedAt')
  if (record.status === 'running' && !isIsoLike(record.startedAt)) errors.push('running 状态必须有 startedAt')
  if (record.error !== null && record.error !== undefined) {
    if (typeof record.error !== 'object') errors.push('error 必须是对象或 null')
    else if (typeof record.error.message !== 'string' || record.error.message === '') errors.push('error.message 不能为空')
  }
if (record.inputs !== undefined && !Array.isArray(record.inputs)) errors.push('inputs 必须是数组')
if (record.params !== undefined && (record.params === null || typeof record.params !== 'object' || Array.isArray(record.params))) errors.push('params 必须是对象')
if (record.logFile !== undefined && typeof record.logFile !== 'string') errors.push('logFile 必须是字符串')
if (record.retryOf !== undefined && typeof record.retryOf !== 'string') errors.push('retryOf 必须是字符串')
return errors
}

/** 新建一个 queued job。id 由调用方/账本分配；这里不生成序号。 */
export function createJobRecord(input = {}) {
  const id = String(input.id || '')
  const now = isoNow(input.now)
  const record = {
    schema: JOB_SCHEMA_VERSION,
    id,
    workspaceId: cleanString(input.workspaceId),
    taskId: cleanString(input.taskId),
    kind: cleanString(input.kind),
    capability: cleanString(input.capability),
    target: cleanString(input.target),
    lane: cleanString(input.lane),
    status: 'queued',
    phase: 'queued',
    attempts: 0,
    paramsHash: cleanString(input.paramsHash),
    params: input.params && typeof input.params === 'object' && !Array.isArray(input.params) ? { ...input.params } : {},
    inputs: Array.isArray(input.inputs) ? input.inputs.slice() : [],
    createdAt: now,
    startedAt: null,
    finishedAt: null,
    updatedAt: now,
    resultId: null,
    error: null,
  logFile: cleanString(input.logFile) || (isJobId(id) ? id + '.log' : ''),
  createdBySession: cleanString(input.createdBySession),
  by: cleanString(input.by) || 'agent',
  retryOf: cleanString(input.retryOf),
}
  const errors = validateJobRecord(record)
  if (errors.length > 0) throw new Error('job 记录不合法：' + errors[0])
  return record
}

const TRANSITION_PATCH_KEYS = ['phase', 'error', 'resultId', 'attempts']

/**
 * 执行一次状态转换（不可变返回）。patch 只接受 phase/error/resultId/attempts。
 * - 第一次进入 running 自动 attempts + 1、记录 startedAt；
 * - 进入终态记录 finishedAt；
 * - 取消请求本身不是终态。
 */
export function applyJobTransition(record, nextStatus, patch = {}, now = new Date().toISOString()) {
  const currentErrors = validateJobRecord(record)
  if (currentErrors.length > 0) throw new Error('当前 job 记录不合法：' + currentErrors[0])
  if (!JOB_STATUSES.includes(nextStatus)) throw new Error('未知的 job 状态：' + String(nextStatus || ''))
  if (!canTransitionJob(record.status, nextStatus)) {
    throw new Error('不允许的 job 状态转换：' + record.status + ' → ' + nextStatus)
  }
  const cleanPatch = {}
  for (const key of TRANSITION_PATCH_KEYS) {
    if (patch && Object.prototype.hasOwnProperty.call(patch, key)) cleanPatch[key] = patch[key]
  }
  const next = { ...record, ...cleanPatch, status: nextStatus, updatedAt: now }
  if (!patch || !Object.prototype.hasOwnProperty.call(patch, 'phase')) next.phase = nextStatus
  if (nextStatus === 'running') {
    if (!next.startedAt) next.startedAt = now
    if (cleanPatch.attempts === undefined) next.attempts = record.attempts + 1
  }
  if (isJobTerminal(nextStatus)) {
    next.finishedAt = now
    if (nextStatus === 'succeeded' || nextStatus === 'cancelled') next.error = null
  }
  const errors = validateJobRecord(next)
  if (errors.length > 0) throw new Error('job 记录不合法：' + errors[0])
  return next
}
