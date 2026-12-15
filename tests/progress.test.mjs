import test from 'node:test'
import assert from 'node:assert/strict'
import { digestOfStack, isConfirmed } from '../lib/domain/confirm.js'
import { taskProgress } from '../lib/domain/progress.js'

function makeTask() {
  return {
    id: 't-001',
    canvas: { w: 100, h: 100 },
    inputs: [],
    keeps: [],
    decisions: [],
    stages: [
      { id: 'input', status: 'pending', results: [] },
      { id: 'layers', status: 'pending', results: [] },
      { id: 'export', status: 'pending', results: [] },
      { id: 'deliver', status: 'pending', results: [] },
    ],
  }
}

function progressOf(task) {
  return taskProgress(task, isConfirmed(task, ''))
}

test('5 步进度：输入→产出→确认→导出→交付', () => {
  let task = makeTask()
  let progress = progressOf(task)
  assert.equal(progress.doneCount, 0)
  assert.equal(progress.total, 5)
  assert.equal(progress.stateLabel, '待输入')
  assert.equal(progress.next.label, '添加输入')

  task.inputs = [{ id: 'in-1', path: 'input.png' }]
  progress = progressOf(task)
  assert.equal(progress.doneCount, 1)
  assert.equal(progress.stateLabel, '待产出')
  assert.equal(progress.next.label, '开始产出')

  task.stages.find((stage) => stage.id === 'layers').results = [{ id: 'sr-0001', layers: [{ index: 0, path: 'layer.png', sha256: 'layer-sha' }] }]
  progress = progressOf(task)
  assert.equal(progress.stateLabel, '待选层')
  assert.equal(progress.next.label, '去层栈选层')

  task.keeps = [{ resultId: 'sr-0001', index: 0, bbox: { x: 0, y: 0, w: 100, h: 100 } }]
  progress = progressOf(task)
  assert.equal(progress.doneCount, 2)
  assert.equal(progress.stateLabel, '待确认')
  assert.equal(progress.next.label, '确认这版')

  task.decisions = [{ id: 'dc-0001', digest: digestOfStack(task, ''), at: '2026-01-01T00:00:00.000Z' }]
  progress = progressOf(task)
  assert.equal(progress.doneCount, 3)
  assert.equal(progress.stateLabel, '待导出')
  assert.equal(progress.next.label, '导出')

  task.stages.find((stage) => stage.id === 'export').results = [{ id: 'sr-0002', keepsDigest: digestOfStack(task, '') }]
  progress = progressOf(task)
  assert.equal(progress.doneCount, 4)
  assert.equal(progress.stateLabel, '待交付')
  assert.equal(progress.next.label, '交付')

  task.stages.find((stage) => stage.id === 'deliver').results = [{ id: 'sr-0003', exportId: 'sr-0002' }]
  progress = progressOf(task)
  assert.equal(progress.doneCount, 5)
  assert.equal(progress.stateLabel, '已交付')
  assert.equal(progress.next, null)
})

test('画布变更后：确认/导出/交付回退，旧交付不计当前进度', () => {
  let task = makeTask()
  task.inputs = [{ id: 'in-1', path: 'input.png' }]
  task.stages.find((stage) => stage.id === 'layers').results = [{ id: 'sr-0001', layers: [{ index: 0, path: 'layer.png', sha256: 'layer-sha' }] }]
  task.keeps = [{ resultId: 'sr-0001', index: 0, bbox: { x: 0, y: 0, w: 100, h: 100 } }]
  task.decisions = [{ id: 'dc-0001', digest: digestOfStack(task, ''), at: '2026-01-01T00:00:00.000Z' }]
  const digest = digestOfStack(task, '')
  task.stages.find((stage) => stage.id === 'export').results = [{ id: 'sr-0002', keepsDigest: digest }]
  task.stages.find((stage) => stage.id === 'deliver').results = [{ id: 'sr-0003', exportId: 'sr-0002' }]
  assert.equal(progressOf(task).doneCount, 5)

  task.canvasChangedAt = '2026-02-01T00:00:00.000Z'
  const progress = progressOf(task)
  assert.equal(progress.doneCount, 2)
  assert.equal(progress.stateLabel, '待确认')
  assert.equal(progress.next.label, '确认这版')
  assert.deepEqual(progress.steps.map((step) => step.status), ['done', 'done', 'expired', 'expired', 'expired'])
})
