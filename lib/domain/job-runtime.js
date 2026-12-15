/**
 * Host 进程内 job runtime（J2）：启动调度器、扫描最近工作区、注册 async 提交的工作区。
 * 真实执行器是 J2a 的 split runner；后续能力/脚本 runner 在这里按 kind 分发。
 */
import fs from 'node:fs'
import path from 'node:path'

import { readRegistry } from '../core/workspace.js'
import { createJobScheduler } from './job-scheduler.js'
import { runSplitJob } from './split-run.js'
import { runCapabilityJob } from './capability-jobs.js'
import { runScriptStageJob } from './stage-jobs.js'

let shared = null

function jobRunner(job, ctx) {
  if (job.kind === 'split') return runSplitJob({ workspaceDir: ctx.workspaceDir, job, appendLog: ctx.appendLog, signal: ctx.signal })
  if (job.kind === 'capability') return runCapabilityJob({ workspaceDir: ctx.workspaceDir, job, signal: ctx.signal })
  if (job.kind === 'script') return runScriptStageJob({ workspaceDir: ctx.workspaceDir, job, signal: ctx.signal })
  const error = new Error('暂未接入异步 job kind：' + String(job.kind || ''))
  error.code = 'job-kind-unsupported'
  error.retryable = false
  throw error
}

export function startJobRuntime() {
  if (shared) return shared
  const scheduler = createJobScheduler({
    runner: jobRunner,
    laneOf: (job) => ['split', 'capability', 'script'].includes(job.kind) ? 'engine' : (job.lane || job.target || 'default'),
    lanes: { engine: 1 },
    defaultConcurrency: 1,
    intervalMs: 500,
  })
  try {
    for (const item of readRegistry().recent || []) {
      const dir = String((item && item.path) || '')
      if (dir && fs.existsSync(path.join(dir, '.assetstudio', 'workspace.json'))) scheduler.addWorkspace(dir)
    }
  } catch (error) { /* 最近工作区读不到不影响本轮启动 */ }
  scheduler.start()
  shared = scheduler
  return shared
}

/** 提交/查询到某工作区时确保 runtime 知道它；queued job 会立即获得一次调度机会。 */
export function ensureJobWorkspace(workspaceDir) {
  const scheduler = startJobRuntime()
  if (workspaceDir) {
    scheduler.addWorkspace(workspaceDir)
    scheduler.tick()
  }
  return scheduler
}

export function stopJobRuntime() {
  if (shared) {
    shared.stop()
    shared = null
  }
}

export function getJobRuntime() {
  return shared
}
