/**
 * 摆放规则（唯一实现）：placement > 继承源层 > (0,0)；宽高恒取真图。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { resolvePlacement } from '../lib/core/placement.js'

test('脚本声明优先于一切', () => {
  assert.deepEqual(
    resolvePlacement({ natural: { w: 200, h: 100 }, declared: { x: 30, y: 40 }, sourceTrim: { x: 9, y: 9, w: 200, h: 100 } }),
    { x: 30, y: 40, w: 200, h: 100 },
  )
})

test('没有声明时继承源层位置，但宽高用真图', () => {
  assert.deepEqual(
    resolvePlacement({ natural: { w: 300, h: 150 }, sourceTrim: { x: 12, y: 34, w: 100, h: 50 } }),
    { x: 12, y: 34, w: 300, h: 150 },
  )
})

test('源层只有尺寸时落在 (0,0)', () => {
  assert.deepEqual(
    resolvePlacement({ natural: { w: 64, h: 64 }, sourceSize: { w: 64, h: 64 } }),
    { x: 0, y: 0, w: 64, h: 64 },
  )
})

test('显式 center 才居中（不是默认策略）', () => {
  assert.deepEqual(
    resolvePlacement({ natural: { w: 100, h: 50 }, canvas: { w: 400, h: 200 }, place: 'center' }),
    { x: 150, y: 75, w: 100, h: 50 },
  )
  assert.deepEqual(
    resolvePlacement({ natural: { w: 100, h: 50 }, canvas: { w: 400, h: 200 } }),
    { x: 0, y: 0, w: 100, h: 50 },
  )
})

test('没有真图尺寸返回 null（调用方必须拒绝）', () => {
  assert.equal(resolvePlacement({ natural: null }), null)
  assert.equal(resolvePlacement({ natural: { w: 0, h: 10 } }), null)
})

test('坐标取整（避免出现小数 bbox）', () => {
  assert.deepEqual(
    resolvePlacement({ natural: { w: 11, h: 7 }, canvas: { w: 100, h: 100 }, place: 'center' }),
    { x: 45, y: 47, w: 11, h: 7 },
  )
})
