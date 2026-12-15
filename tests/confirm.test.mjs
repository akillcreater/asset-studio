/**
 * 单元测试：确认 digest / 层栈快照（纯逻辑，不碰磁盘）。
 *
 * 这一层以前没有任何单元测试，只能靠端到端探针；digest 一改就可能悄悄失效。
 * 运行：node --test tests/
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { digestOfStack, isConfirmed, stackSnapshot } from '../lib/domain/confirm.js'

function taskWith({ keeps, layers, canvas = { w: 512, h: 512 } }) {
  return {
    id: 't-1',
    canvas,
    keeps,
    decisions: [],
    stages: [{ id: 'layers', status: 'done', results: [{ id: 'sr-1', kind: 'layers', dir: 'tasks/t-1/layers/sr-1', layers }] }],
  }
}

const layer0 = { index: 0, path: 'layer_00.png', sha256: 'aaa' }
const layer1 = { index: 1, path: 'layer_01.png', sha256: 'bbb' }

test('stackSnapshot 按 keeps 顺序取层，并带上 bbox', () => {
  const task = taskWith({
    keeps: [
      { resultId: 'sr-1', index: 0, bbox: { x: 0, y: 0, w: 512, h: 512 } },
      { resultId: 'sr-1', index: 1, bbox: { x: 10, y: 20, w: 100, h: 200 } },
    ],
    layers: [layer0, layer1],
  })
  const snapshot = stackSnapshot(task)
  assert.deepEqual(snapshot.map((row) => row.index), [0, 1])
  assert.deepEqual(snapshot[1].bbox, { x: 10, y: 20, w: 100, h: 200 })
  assert.equal(snapshot[0].sha256, 'aaa')
})

test('缺 bbox 时按整块画布算（旧数据兼容）', () => {
  const task = taskWith({ keeps: [{ resultId: 'sr-1', index: 0 }], layers: [layer0] })
  assert.deepEqual(stackSnapshot(task)[0].bbox, { x: 0, y: 0, w: 512, h: 512 })
})

test('digest 随顺序变化', () => {
  const a = taskWith({ keeps: [{ resultId: 'sr-1', index: 0 }, { resultId: 'sr-1', index: 1 }], layers: [layer0, layer1] })
  const b = taskWith({ keeps: [{ resultId: 'sr-1', index: 1 }, { resultId: 'sr-1', index: 0 }], layers: [layer0, layer1] })
  assert.notEqual(digestOfStack(a), digestOfStack(b))
})

test('digest 随位置变化（挪位置必须让确认失效）', () => {
  const a = taskWith({ keeps: [{ resultId: 'sr-1', index: 0, bbox: { x: 0, y: 0, w: 512, h: 512 } }], layers: [layer0] })
  const b = taskWith({ keeps: [{ resultId: 'sr-1', index: 0, bbox: { x: 5, y: 0, w: 512, h: 512 } }], layers: [layer0] })
  assert.notEqual(digestOfStack(a), digestOfStack(b))
})

test('digest 随层文件 sha 变化（内容被改过）', () => {
  const a = taskWith({ keeps: [{ resultId: 'sr-1', index: 0 }], layers: [layer0] })
  const b = taskWith({ keeps: [{ resultId: 'sr-1', index: 0 }], layers: [{ ...layer0, sha256: 'changed' }] })
  assert.notEqual(digestOfStack(a), digestOfStack(b))
})

test('同样的层栈 digest 稳定；isConfirmed 只认 digest 相同的决策', () => {
  const task = taskWith({ keeps: [{ resultId: 'sr-1', index: 0 }], layers: [layer0] })
  const digest = digestOfStack(task)
  assert.equal(digest, digestOfStack(task))
  assert.equal(isConfirmed(task).confirmed, false)
  task.decisions = [{ id: 'dc-1', digest }]
  const state = isConfirmed(task)
  assert.equal(state.confirmed, true)
  assert.equal(state.decision.id, 'dc-1')
})

test('digest 不受名字/分组影响（改名不该让确认失效）', () => {
  const a = taskWith({ keeps: [{ resultId: 'sr-1', index: 0, name: '猫', group: 'prop' }], layers: [layer0] })
  const b = taskWith({ keeps: [{ resultId: 'sr-1', index: 0, name: '背景' }], layers: [layer0] })
  assert.equal(digestOfStack(a), digestOfStack(b))
})
