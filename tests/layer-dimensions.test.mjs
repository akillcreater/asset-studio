import test from 'node:test'
import assert from 'node:assert/strict'

import { bboxOfLayer } from '../lib/domain/tasks.js'

test('bboxOfLayer 以文件真实尺寸为准，只继承 trim 的 x/y', () => {
  const task = { canvas: { w: 100, h: 100 } }
  const layer = { trim: { x: 5, y: 6, w: 50, h: 60 } }
  assert.deepEqual(bboxOfLayer(task, layer, { w: 12, h: 34 }), { x: 5, y: 6, w: 12, h: 34 })
  // 没有实际尺寸时才回落到 trim（旧数据/读不到文件）
  assert.deepEqual(bboxOfLayer(task, layer), { x: 5, y: 6, w: 50, h: 60 })
})
