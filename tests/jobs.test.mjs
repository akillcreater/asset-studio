import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'

import {
  applyJobTransition,
  canTransitionJob,
  createJobRecord,
  isJobTerminal,
  validateJobRecord,
} from '../lib/domain/jobs.js'
import { jobLogPath, jobRecordPath, jobRecordRel, jobsDir } from '../lib/core/jobs.js'

function newJob() {
  return createJobRecord({
    id: 'job-0001',
    workspaceId: 'ws-test',
    taskId: 't-001',
    kind: 'split',
    capability: 'split',
    target: 'comfy:local:8188',
    inputs: [{ inputId: 'in-1', sha256: 'abc' }],
    now: '2026-12-14T00:00:00.000Z',
  })
}

test('job 记录：默认字段与校验', () => {
  const job = newJob()
  assert.equal(job.schema, 1)
  assert.equal(job.status, 'queued')
  assert.equal(job.phase, 'queued')
  assert.equal(job.attempts, 0)
  assert.equal(job.logFile, 'job-0001.log')
  assert.equal(job.startedAt, null)
  assert.deepEqual(validateJobRecord(job), [])
  assert.equal(isJobTerminal('queued'), false)
  assert.equal(isJobTerminal('succeeded'), true)
  assert.throws(() => createJobRecord({ id: 'bad', kind: 'split', taskId: 't-001' }), /id 不合法/)
  assert.throws(() => createJobRecord({ id: 'job-0001', kind: '', taskId: 't-001' }), /kind 不能为空/)
  assert.throws(() => createJobRecord({ id: 'job-0001', kind: 'split', taskId: '' }), /taskId 不能为空/)
})

test('job 状态机：允许的转换与终态', () => {
  let job = newJob()
  assert.equal(canTransitionJob('queued', 'running'), true)
  assert.equal(canTransitionJob('queued', 'succeeded'), false)
  assert.equal(canTransitionJob('running', 'cancelRequested'), true)
  assert.equal(canTransitionJob('cancelRequested', 'succeeded'), true)
  assert.equal(canTransitionJob('failed', 'running'), false)

  job = applyJobTransition(job, 'running', {}, '2026-12-14T00:01:00.000Z')
  assert.equal(job.status, 'running')
  assert.equal(job.attempts, 1)
  assert.equal(job.startedAt, '2026-12-14T00:01:00.000Z')
  assert.equal(job.finishedAt, null)

  job = applyJobTransition(job, 'succeeded', { resultId: 'sr-0001', phase: 'done' }, '2026-12-14T00:02:00.000Z')
  assert.equal(job.status, 'succeeded')
  assert.equal(job.resultId, 'sr-0001')
  assert.equal(job.phase, 'done')
  assert.equal(job.finishedAt, '2026-12-14T00:02:00.000Z')
  assert.equal(isJobTerminal(job.status), true)
  assert.throws(() => applyJobTransition(job, 'running'), /不允许的 job 状态转换/)
})

test('job 状态机：取消、失败与中断', () => {
  let running = applyJobTransition(newJob(), 'running', {}, '2026-12-14T00:01:00.000Z')
  const cancelRequested = applyJobTransition(running, 'cancelRequested', {}, '2026-12-14T00:02:00.000Z')
  assert.equal(cancelRequested.status, 'cancelRequested')
  assert.equal(cancelRequested.finishedAt, null)
  assert.equal(isJobTerminal(cancelRequested.status), false)
  const cancelled = applyJobTransition(cancelRequested, 'cancelled', {}, '2026-12-14T00:03:00.000Z')
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.finishedAt, '2026-12-14T00:03:00.000Z')

  const failed = applyJobTransition(running, 'failed', { error: { code: 'engine-error', message: 'OOM', retryable: true } }, '2026-12-14T00:04:00.000Z')
  assert.equal(failed.status, 'failed')
  assert.equal(failed.error.code, 'engine-error')
  assert.equal(failed.finishedAt, '2026-12-14T00:04:00.000Z')
  assert.throws(() => applyJobTransition(failed, 'succeeded'), /不允许的 job 状态转换/)

  const interrupted = applyJobTransition(running, 'interrupted', { error: { message: 'host exited', retryable: true } }, '2026-12-14T00:05:00.000Z')
  assert.equal(interrupted.status, 'interrupted')
  assert.equal(interrupted.finishedAt, '2026-12-14T00:05:00.000Z')
  assert.equal(isJobTerminal('interrupted'), true)

  assert.throws(() => applyJobTransition(newJob(), 'succeeded'), /不允许的 job 状态转换/)
  assert.throws(() => applyJobTransition(running, 'unknown'), /未知的 job 状态/)
})

test('job 存储约定：工作区运行时目录', () => {
  const dir = path.join('C:', 'workspace')
  assert.equal(jobsDir(dir), path.join(dir, '.assetstudio', 'jobs'))
  assert.equal(jobRecordPath(dir, 'job-0001'), path.join(dir, '.assetstudio', 'jobs', 'job-0001.json'))
  assert.equal(jobLogPath(dir, 'job-0001'), path.join(dir, '.assetstudio', 'jobs', 'job-0001.log'))
  assert.equal(jobRecordRel('job-0001'), '.assetstudio/jobs/job-0001.json')
  assert.throws(() => jobRecordPath(dir, '../x'), /不合法的 job id/)
  assert.throws(() => jobRecordPath(dir, 'job-1'), /不合法的 job id/)
})
