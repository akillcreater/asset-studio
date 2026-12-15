import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createQueuedJob, readJob, requestJobCancel, transitionStoredJob } from '../lib/domain/job-ledger.js'
import { createJobScheduler } from '../lib/domain/job-scheduler.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-job-scheduler-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  return dir
}

function deferredRunner() {
  const waiting = new Map()
  const runner = (job) => new Promise((resolve, reject) => { waiting.set(job.id, { resolve, reject }) })
  return {
    runner,
    release(id, result = {}) {
      const item = waiting.get(id)
      if (!item) throw new Error('job not running: ' + id)
      waiting.delete(id)
      item.resolve(result)
    },
    fail(id, error) {
      const item = waiting.get(id)
      if (!item) throw new Error('job not running: ' + id)
      waiting.delete(id)
      item.reject(error)
    },
  }
}

async function waitUntil(check, timeoutMs = 2000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error('waitUntil timeout')
}

test('scheduler：同任务串行，任务内第二个 job 等前一个完成', async () => {
  const dir = makeWorkspace()
  const fake = deferredRunner()
  const scheduler = createJobScheduler({ runner: fake.runner, lanes: { a: 1, b: 1 } })
  try {
    const first = createQueuedJob(dir, { taskId: 't-001', kind: 'split', lane: 'a' })
    const second = createQueuedJob(dir, { taskId: 't-001', kind: 'capability', lane: 'b' })
    scheduler.addWorkspace(dir)
    scheduler.tick()
    assert.equal(readJob(dir, first.id).status, 'running')
    assert.equal(readJob(dir, second.id).status, 'queued')

    fake.release(first.id, { resultId: 'sr-0001' })
    await waitUntil(() => readJob(dir, second.id).status === 'running')
    fake.release(second.id, { resultId: 'sr-0002' })
    await scheduler.waitForIdle()
    assert.equal(readJob(dir, first.id).status, 'succeeded')
    assert.equal(readJob(dir, first.id).resultId, 'sr-0001')
    assert.equal(readJob(dir, second.id).status, 'succeeded')
    assert.equal(readJob(dir, second.id).resultId, 'sr-0002')
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('scheduler：不同任务/工作区按 lane 并发，同 lane 严格限流', async () => {
  const dirA = makeWorkspace()
  const dirB = makeWorkspace()
  const fake = deferredRunner()
  const scheduler = createJobScheduler({ runner: fake.runner, lanes: { comfy: 1, other: 1 } })
  try {
    const a = createQueuedJob(dirA, { taskId: 't-001', kind: 'split', lane: 'comfy' })
    const b = createQueuedJob(dirB, { taskId: 't-002', kind: 'split', lane: 'comfy' })
    const c = createQueuedJob(dirA, { taskId: 't-003', kind: 'split', lane: 'other' })
    scheduler.addWorkspace(dirA)
    scheduler.addWorkspace(dirB)
    scheduler.tick()
    assert.equal(readJob(dirA, a.id).status, 'running')
    assert.equal(readJob(dirB, b.id).status, 'queued')
    assert.equal(readJob(dirA, c.id).status, 'running')

    fake.release(a.id)
    await waitUntil(() => readJob(dirB, b.id).status === 'running')
    fake.release(b.id)
    fake.release(c.id)
    await scheduler.waitForIdle()
    assert.equal(readJob(dirB, b.id).status, 'succeeded')
    assert.equal(readJob(dirA, c.id).status, 'succeeded')
  } finally {
    scheduler.stop()
    fs.rmSync(dirA, { recursive: true, force: true })
    fs.rmSync(dirB, { recursive: true, force: true })
  }
})

test('scheduler：启动恢复把上次 running 标 interrupted，然后可继续跑 queued', async () => {
  const dir = makeWorkspace()
  const old = createQueuedJob(dir, { taskId: 't-001', kind: 'split', lane: 'a' })
  transitionStoredJob(dir, old.id, 'running', {})
  const queued = createQueuedJob(dir, { taskId: 't-002', kind: 'split', lane: 'a' })
  const fake = deferredRunner()
  const scheduler = createJobScheduler({ runner: fake.runner, lanes: { a: 1 } })
  try {
    scheduler.addWorkspace(dir)
    assert.equal(readJob(dir, old.id).status, 'interrupted')
    scheduler.tick()
    assert.equal(readJob(dir, queued.id).status, 'running')
    fake.release(queued.id)
    await scheduler.waitForIdle()
    assert.equal(readJob(dir, queued.id).status, 'succeeded')
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('scheduler：runner 失败写成 failed，错误可重试标记保留', async () => {
  const dir = makeWorkspace()
  const fake = deferredRunner()
  const scheduler = createJobScheduler({ runner: fake.runner, lanes: { a: 1 } })
  try {
    const job = createQueuedJob(dir, { taskId: 't-001', kind: 'split', lane: 'a' })
    scheduler.addWorkspace(dir)
    scheduler.tick()
    fake.fail(job.id, Object.assign(new Error('GPU 忙'), { code: 'engine-busy', retryable: true }))
    await waitUntil(() => readJob(dir, job.id).status === 'failed')
    const failed = readJob(dir, job.id)
    assert.equal(failed.error.code, 'engine-busy')
    assert.equal(failed.error.retryable, true)
    assert.ok(failed.finishedAt)
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('scheduler：cancelRequested 通过 AbortSignal 中止 runner，终态写成 cancelled', async () => {
  const dir = makeWorkspace()
  let signal = null
  let started = false
  const scheduler = createJobScheduler({
    runner: (_job, ctx) => {
      signal = ctx.signal
      started = true
      return new Promise((resolve, reject) => {
        ctx.signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.code = 'ABORT_ERR'
          reject(error)
        }, { once: true })
      })
    },
    lanes: { a: 1 },
  })
  try {
    const job = createQueuedJob(dir, { taskId: 't-001', kind: 'split', lane: 'a' })
    scheduler.addWorkspace(dir)
    scheduler.tick()
    await waitUntil(() => started === true)
    assert.equal(readJob(dir, job.id).status, 'running')
    assert.equal(signal.aborted, false)

    const request = requestJobCancel(dir, job.id)
    assert.equal(request.job.status, 'cancelRequested')
    scheduler.tick()
    assert.equal(signal.aborted, true)
    await scheduler.waitForIdle()

    const cancelled = readJob(dir, job.id)
    assert.equal(cancelled.status, 'cancelled')
    assert.ok(cancelled.finishedAt)
    assert.equal(cancelled.error, null)
    assert.equal(cancelled.resultId, null)
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
