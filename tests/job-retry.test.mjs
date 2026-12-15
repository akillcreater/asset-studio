import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { acquireLock } from '../lib/core/lock.js'
import { classifyJobFailure } from '../lib/domain/jobs.js'
import {
  createQueuedJob,
  jobRequest,
  jobSummary,
  readJob,
  retryStoredJob,
  transitionStoredJob,
} from '../lib/domain/job-ledger.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-job-retry-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'tasks', 't-001', 'inputs', 'job-0001'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'tasks', 't-001', 'inputs', 'job-0001', 'in.png'), 'retry-source')
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  return dir
}

test('失败分类：路线、输入、冲突、超时、引擎、未知', () => {
  assert.equal(classifyJobFailure({ status: 'failed', error: { message: '工作区没有登记 split 路线' } }).category, 'route')
  assert.equal(classifyJobFailure({ status: 'failed', error: { message: '源层文件不存在：x' } }).category, 'input')
  assert.equal(classifyJobFailure({ status: 'failed', error: { message: '这个任务的拆层正在运行，资源被占用' } }).category, 'conflict')
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'timeout', message: '请求超时' } }).category, 'timeout')
  assert.equal(classifyJobFailure({ status: 'failed', error: { message: '拆层失败：ComfyUI 返回 500' } }).category, 'engine')
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'weird', message: 'something odd' } }).category, 'unknown')
  assert.equal(classifyJobFailure({ status: 'interrupted', error: { message: 'Host 进程退出' } }).category, 'interrupted')
  assert.equal(classifyJobFailure({ status: 'succeeded', error: null }), null)
  assert.equal(classifyJobFailure({ status: 'failed', error: { message: '路线未登记' } }).retryable, false)
  // 新 runner 的稳定 code 优先于 message（即使 message 看起来像别的分类）
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'engine-busy', message: '输入文件不存在' } }).category, 'engine')
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'route-unregistered', message: 'engine' } }).category, 'route')
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'timeout-split', message: 'x' } }).category, 'timeout')
  assert.equal(classifyJobFailure({ status: 'failed', error: { code: 'conflict-locked', message: 'x' } }).category, 'conflict')
})

test('手动重试：新 queued job + 独立输入快照；不自动继续重试', async () => {
  const dir = makeWorkspace()
  try {
    const old = createQueuedJob(dir, {
      workspaceId: 'ws-retry', taskId: 't-001', kind: 'split', capability: 'split', target: 'engine', lane: 'engine',
      params: { layers: 2, prompt: 'x' },
      inputs: [{ inputId: 'in-1', snapshot: 'tasks/t-001/inputs/job-0001/in.png', sha256: 'abc', name: 'in.png' }],
    })
    transitionStoredJob(dir, old.id, 'running', {})
    transitionStoredJob(dir, old.id, 'failed', { error: { code: 'engine-error', message: '拆层失败：boom', retryable: true } })
    const failed = jobSummary(readJob(dir, old.id))
    assert.equal(failed.canRetry, true)
    assert.equal(failed.failure.category, 'engine')

    const retried = retryStoredJob(dir, old.id, { by: 'agent', sessionId: 's-1' })
    const next = retried.job
    assert.equal(next.id, 'job-0002')
    assert.equal(next.status, 'queued')
    assert.equal(next.retryOf, old.id)
    assert.equal(next.attempts, 0)
    assert.deepEqual(next.params, { layers: 2, prompt: 'x' })
    assert.equal(next.createdBySession, 's-1')
    assert.equal(next.by, 'agent')
    assert.ok(next.inputs[0].snapshot.includes('job-0002'))
    assert.equal(fs.readFileSync(next.inputs[0].abs, 'utf8'), 'retry-source')
    assert.equal(readJob(dir, old.id).status, 'failed')
    assert.equal(readJob(dir, old.id).inputs[0].snapshot.includes('job-0001'), true)

    assert.throws(() => retryStoredJob(dir, old.id), /已有未完成的重试/)
    const listing = await jobRequest(dir, { action: 'list', taskId: 't-001' })
    const listedNext = listing.jobs.find((job) => job.id === next.id)
    assert.equal(listedNext.retryOf, old.id)
    assert.equal(listedNext.canRetry, false)

    transitionStoredJob(dir, next.id, 'running', {})
    transitionStoredJob(dir, next.id, 'succeeded', { resultId: 'sr-0001' })
    assert.equal(jobSummary(readJob(dir, next.id)).canRetry, false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('手动重试：运行中/成功 job 拒绝；已取消 job 允许', () => {
  const dir = makeWorkspace()
  try {
    const running = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    transitionStoredJob(dir, running.id, 'running', {})
    assert.throws(() => retryStoredJob(dir, running.id), /只有失败、中断或已取消/)
    const cancelled = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    transitionStoredJob(dir, cancelled.id, 'cancelled', {})
    assert.equal(retryStoredJob(dir, cancelled.id).job.status, 'queued')
    const succeeded = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    transitionStoredJob(dir, succeeded.id, 'running', {})
    transitionStoredJob(dir, succeeded.id, 'succeeded', { resultId: 'sr-0001' })
    assert.throws(() => retryStoredJob(dir, succeeded.id), /只有失败、中断或已取消/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('手动重试：同一 job 的检查与创建带工作区锁', () => {
  const dir = makeWorkspace()
  try {
    const old = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
    transitionStoredJob(dir, old.id, 'running', {})
    transitionStoredJob(dir, old.id, 'failed', { error: { message: '拆层失败：locked test' } })
    const held = acquireLock(dir, 'job-retry-' + old.id, { label: 'test retry' })
    try { assert.throws(() => retryStoredJob(dir, old.id), /还在进行中/) } finally { held.release() }
    const result = retryStoredJob(dir, old.id)
    assert.equal(result.job.retryOf, old.id)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
