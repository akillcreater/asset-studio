import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { planBatch, enqueueBatch, enqueueBatchAtomic } from '../lib/domain/batch-jobs.js'
import { listJobs } from '../lib/domain/job-ledger.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-batch-jobs-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'input.png'), 'fake-input')
  fs.writeFileSync(path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001', 'layer_00.png'), 'fake-source')
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-batch', name: 'batch', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'batch', canvas: { w: 100, h: 100 }, keeps: [], decisions: [],
      inputs: [{ id: 'in-1', path: 'input.png', removedAt: null, role: 'ref', name: 'input.png' }],
      stages: [
        { id: 'layers', kind: 'layers', status: 'done', results: [{
          id: 'sr-0001', dir: 'tasks/t-001/layers/sr-0001', layers: [{ index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png', width: 100, height: 100 }],
        }] },
        { id: 'qa', kind: 'script', script: 'scripts/qa.py', params: { threshold: 1 }, blocking: false, status: 'pending', results: [] },
      ],
    }],
  }, null, 2))
  return dir
}

test('plan：dry-run 不创建 job，同批重复项只留第一项', () => {
  const dir = makeWorkspace()
  try {
    const items = [
      { op: 'split', taskId: 't-001', inputId: 'in-1', layers: 2, steps: 4, max_side: 512, seed: 7 },
      { op: 'split', taskId: 't-001', inputId: 'in-1', layers: 2, steps: 4, max_side: 512, seed: 7 },
    ]
    const plan = planBatch(dir, items)
    assert.equal(plan.dryRun, true)
    assert.equal(plan.counts.ready, 1)
    assert.equal(plan.counts.duplicate, 1)
    assert.equal(plan.items[1].status, 'duplicate')
    assert.equal(plan.items[1].duplicateOf.kind, 'batch')
    assert.equal(plan.items[1].duplicateOf.index, 0)
    assert.equal(listJobs(dir).length, 0)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('enqueue：重复项跳过，随后 plan 识别到 open job', () => {
  const dir = makeWorkspace()
  try {
    const item = { op: 'split', taskId: 't-001', inputId: 'in-1', layers: 2, steps: 4, max_side: 512, seed: 7 }
    const result = enqueueBatch(dir, [item, item])
    assert.equal(result.ok, true)
    assert.equal(result.createdCount, 1)
    assert.equal(result.jobs.length, 1)
    const jobs = listJobs(dir)
    assert.equal(jobs.length, 1)
    const again = planBatch(dir, [item])
    assert.equal(again.counts.duplicate, 1)
    assert.equal(again.items[0].duplicateOf.kind, 'job')
    assert.equal(again.items[0].duplicateOf.jobId, jobs[0].id)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('plan：capability 与 stage 也纳入批量并复用请求校验', () => {
  const dir = makeWorkspace()
  try {
    const plan = planBatch(dir, [
      { op: 'capability', taskId: 't-001', capability: 'testcap', resultId: 'sr-0001', index: 0, params: { prompt: 'x' } },
      { op: 'stage', taskId: 't-001', stageId: 'qa' },
    ])
    assert.equal(plan.counts.ready, 2)
    assert.equal(plan.items[0].status, 'ready')
    assert.match(plan.items[0].summary, /能力/)
    assert.equal(plan.items[1].status, 'ready')
    assert.match(plan.items[1].summary, /脚本段/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('enqueue：capability 与 stage 的 open job 也能去重', () => {
  const dir = makeWorkspace()
  try {
    const items = [
      { op: 'capability', taskId: 't-001', capability: 'testcap', resultId: 'sr-0001', index: 0, params: { prompt: 'x' } },
      { op: 'stage', taskId: 't-001', stageId: 'qa' },
    ]
    const result = enqueueBatch(dir, items)
    assert.equal(result.ok, true)
    assert.equal(result.createdCount, 2)
    const again = planBatch(dir, items)
    assert.equal(again.counts.duplicate, 2)
    assert.equal(again.items.every((item) => item.duplicateOf.kind === 'job'), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('batch：上限校验，无效项阻止整批入队', () => {
  const dir = makeWorkspace()
  try {
    const item = { op: 'split', taskId: 't-001', inputId: 'in-1' }
    assert.throws(() => planBatch(dir, Array.from({ length: 21 }, () => item)), /一次最多 20 项/)
    const plan = planBatch(dir, [{ op: 'split', taskId: 't-missing' }])
    assert.equal(plan.counts.invalid, 1)
    assert.equal(plan.canEnqueue, false)
    const enqueued = enqueueBatch(dir, [{ op: 'split', taskId: 't-missing' }])
    assert.equal(enqueued.ok, false)
    assert.equal(enqueued.createdCount, 0)
    assert.equal(listJobs(dir).length, 0)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('B-20：并发 enqueueBatchAtomic 同一签名只创建 1 个 job，其余变 duplicate', async () => {
  const dir = makeWorkspace()
  try {
    const item = { op: 'split', taskId: 't-001', inputId: 'in-1', layers: 2, steps: 4, max_side: 512, seed: 9 }
    const results = await Promise.all(Array.from({ length: 4 }, () => enqueueBatchAtomic(dir, [item], { by: 'user' })))
    const created = results.reduce((sum, result) => sum + Number(result.createdCount || 0), 0)
    assert.equal(created, 1)
    assert.equal(listJobs(dir).length, 1)
    assert.equal(results.filter((result) => result.counts.ready === 1).length, 1)
    assert.equal(results.filter((result) => result.counts.duplicate === 1).length, 3)
    for (let index = 0; index < results.length; index++) assert.equal(results[index].items.length, 1)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
