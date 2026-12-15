import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  createQueuedJob,
  listJobs,
  readJob,
  recoverInterruptedJobs,
  requestJobCancel,
  transitionStoredJob,
  waitForJobTerminal,
} from '../lib/domain/job-ledger.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-jobs-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  return dir
}

test('job 账本：创建、查询、顺序 ID、gitignore', () => {
  const dir = makeWorkspace()
  try {
    const first = createQueuedJob(dir, { taskId: 't-001', kind: 'split', capability: 'split', target: 'comfy:local' })
    const second = createQueuedJob(dir, { taskId: 't-002', kind: 'capability', target: 'local:python' })
    assert.equal(first.id, 'job-0001')
    assert.equal(second.id, 'job-0002')
    assert.equal(readJob(dir, first.id).status, 'queued')
    assert.equal(listJobs(dir).length, 2)
    assert.equal(listJobs(dir, { taskId: 't-002' }).length, 1)
    assert.equal(listJobs(dir, { status: 'running' }).length, 0)
    const ignore = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')
    assert.ok(ignore.includes('.assetstudio/jobs/'))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('job 账本：取消状态与终态幂等', () => {
  const dir = makeWorkspace()
  try {
    const queued = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    const firstCancel = requestJobCancel(dir, queued.id)
    assert.equal(firstCancel.changed, true)
    assert.equal(firstCancel.job.status, 'cancelled')
    const again = requestJobCancel(dir, queued.id)
    assert.equal(again.changed, false)
    assert.equal(again.job.status, 'cancelled')

    const running = createQueuedJob(dir, { taskId: 't-001', kind: 'capability' })
    transitionStoredJob(dir, running.id, 'running', {})
    const cancelRunning = requestJobCancel(dir, running.id)
    assert.equal(cancelRunning.job.status, 'cancelRequested')
    assert.equal(cancelRunning.job.finishedAt, null)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('job 账本：Host 恢复把 running/cancelRequested 标 interrupted', () => {
  const dir = makeWorkspace()
  try {
    const running = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    transitionStoredJob(dir, running.id, 'running', {})
    const requested = createQueuedJob(dir, { taskId: 't-001', kind: 'capability' })
    transitionStoredJob(dir, requested.id, 'running', {})
    requestJobCancel(dir, requested.id)
    const queued = createQueuedJob(dir, { taskId: 't-002', kind: 'split' })
    const interrupted = recoverInterruptedJobs(dir)
    assert.equal(interrupted.length, 2)
    assert.equal(readJob(dir, running.id).status, 'interrupted')
    assert.equal(readJob(dir, requested.id).status, 'interrupted')
    assert.equal(readJob(dir, queued.id).status, 'queued')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('job 账本：wait 有界返回当前事实', async () => {
  const dir = makeWorkspace()
  try {
    const queued = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    const waiting = await waitForJobTerminal(dir, queued.id, { timeoutMs: 30, pollMs: 50 })
    assert.equal(waiting.done, false)
    assert.equal(waiting.job.status, 'queued')
    requestJobCancel(dir, queued.id)
    const done = await waitForJobTerminal(dir, queued.id, { timeoutMs: 30, pollMs: 50 })
    assert.equal(done.done, true)
    assert.equal(done.job.status, 'cancelled')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
