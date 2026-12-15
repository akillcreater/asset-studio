/**
 * Host 进程内 Job 调度器（J1）。
 *
 * 边界：
 * - job 账本归工作区；
 * - lane 归执行目标/资源（由调用方传 laneOf / lanes）；
 * - 同任务串行，不同任务/工作区按 lane 并发；
 * - 只做调度，不执行能力；runner 由 J2 注入真实实现，J1 用测试 fake runner。
 */
import path from 'node:path'
import { appendJobLog } from '../core/jobs.js'
import { listJobs, recoverInterruptedJobs, transitionStoredJob } from './job-ledger.js'

function jobError(failure) {
  if (failure && typeof failure === 'object') {
    return {
      code: String(failure.code || 'job-failed'),
      message: String(failure.message || failure || 'job failed'),
      retryable: failure.retryable === true,
    }
  }
  return { code: 'job-failed', message: String(failure || 'job failed'), retryable: false }
}

/**
 * @param {object} options
 * @param {(job:object, ctx:{workspaceDir:string,lane:string,appendLog:(text:string)=>void,signal:AbortSignal})=>Promise<{resultId?:string,phase?:string}|void>} options.runner
 * @param {Record<string, number>} [options.lanes] lane → 并发上限；未配置 lane 使用 defaultConcurrency 1
 * @param {(job:object)=>string} [options.laneOf]
 */
export function createJobScheduler(options = {}) {
  if (typeof options.runner !== 'function') throw new Error('createJobScheduler 需要 runner 函数')
  const runner = options.runner
  const workspaces = new Set()
  const active = new Map()
  const controllers = new Map()
  const lanes = options.lanes || {}
  const defaultConcurrency = options.defaultConcurrency === undefined ? 1 : Math.max(1, Number(options.defaultConcurrency) || 1)
  const laneOf = typeof options.laneOf === 'function' ? options.laneOf : (job) => String(job.lane || job.target || 'default')
  const concurrencyFor = (lane) => {
    if (typeof options.concurrency === 'function') return Math.max(1, Number(options.concurrency(lane)) || 1)
    const configured = Object.prototype.hasOwnProperty.call(lanes, lane) ? lanes[lane] : defaultConcurrency
    return Math.max(1, Number(configured) || 1)
  }
  const intervalMs = Math.max(100, Number(options.intervalMs || 1000) || 1000)
  const recoverOnAdd = options.recoverOnAdd !== false
  let timer = null
  let stopped = false

  const report = (failure) => {
    try { if (typeof options.onError === 'function') options.onError(failure) } catch (error) { /* 错误回调失败不影响调度 */ }
  }

  const addWorkspace = (workspaceDir) => {
    const dir = path.resolve(String(workspaceDir || ''))
    if (workspaces.has(dir)) return false
    workspaces.add(dir)
    if (recoverOnAdd) recoverInterruptedJobs(dir)
    return true
  }

  const removeWorkspace = (workspaceDir) => workspaces.delete(path.resolve(String(workspaceDir || '')))

  const launch = (workspaceDir, job, lane) => {
    const key = workspaceDir + '\0' + job.id
    const controller = new AbortController()
    controllers.set(key, controller)
    const appendLog = (text) => appendJobLog(workspaceDir, job.id, text)
    let started
    try { started = Promise.resolve(runner(job, { workspaceDir, lane, appendLog, signal: controller.signal })) }
    catch (failure) { started = Promise.reject(failure) }
    const promise = started
      .then((result) => {
        const patch = {}
        if (result && typeof result === 'object') {
          if (result.resultId) patch.resultId = String(result.resultId)
          if (result.phase) patch.phase = String(result.phase)
        }
        transitionStoredJob(workspaceDir, job.id, 'succeeded', patch)
      })
      .catch((failure) => {
        try {
          // cancelRequested 时由取消请求接管：子进程因 signal 退出，终态必须是 cancelled 而不是 failed。
          if (controller.signal.aborted) transitionStoredJob(workspaceDir, job.id, 'cancelled')
          else transitionStoredJob(workspaceDir, job.id, 'failed', { error: jobError(failure) })
        }
        catch (writeFailure) { report(writeFailure) }
      })
      .finally(() => {
        controllers.delete(key)
        active.delete(key)
        if (!stopped) tick()
      })
    active.set(key, promise)
  }

  /** 扫描一轮：找可运行的 queued job 并启动。runner 不阻塞 tick。 */
  function tick() {
    if (stopped) return
    const all = []
    for (const workspaceDir of workspaces) {
      try { for (const job of listJobs(workspaceDir)) all.push({ workspaceDir, job }) }
      catch (failure) { report(failure) }
    }
    if (all.length === 0) return
    for (const item of all) {
      if (item.job.status !== 'cancelRequested') continue
      const controller = controllers.get(item.workspaceDir + '\0' + item.job.id)
      if (controller && !controller.signal.aborted) controller.abort()
    }
    const laneCounts = new Map()
    const taskBusy = new Set()
    for (const item of all) {
      if (item.job.status !== 'running' && item.job.status !== 'cancelRequested') continue
      const lane = laneOf(item.job)
      laneCounts.set(lane, (laneCounts.get(lane) || 0) + 1)
      taskBusy.add(item.workspaceDir + '\0' + item.job.taskId)
    }
    const queued = all
      .filter((item) => item.job.status === 'queued')
      .sort((a, b) => String(a.job.createdAt || '').localeCompare(String(b.job.createdAt || '')) || String(a.job.id).localeCompare(String(b.job.id)))
    for (const item of queued) {
      const lane = laneOf(item.job)
      if ((laneCounts.get(lane) || 0) >= concurrencyFor(lane)) continue
      const taskKey = item.workspaceDir + '\0' + item.job.taskId
      if (taskBusy.has(taskKey)) continue
      let running
      try { running = transitionStoredJob(item.workspaceDir, item.job.id, 'running', {}) }
      catch (failure) { continue }
      laneCounts.set(lane, (laneCounts.get(lane) || 0) + 1)
      taskBusy.add(taskKey)
      launch(item.workspaceDir, running, lane)
    }
  }

  async function waitForIdle() {
    while (active.size > 0) {
      await Promise.all(Array.from(active.values()))
    }
  }

  return {
    addWorkspace,
    removeWorkspace,
    tick,
    start() {
      if (timer) return
      stopped = false
      tick()
      timer = setInterval(() => { try { tick() } catch (failure) { report(failure) } }, intervalMs)
      if (timer && typeof timer.unref === 'function') timer.unref()
    },
    stop() {
      stopped = true
      if (timer) { clearInterval(timer); timer = null }
    },
    waitForIdle,
    activeCount() { return active.size },
    workspaceDirs() { return Array.from(workspaces) },
  }
}
