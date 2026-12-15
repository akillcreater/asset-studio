/**
 * 客户端文件规模门禁：超过 800 行必须登记 allowlist，且只减不增。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { checkClientSize, LIMIT } from '../tools/check-client-size.mjs'

test('全部小于上限：通过', () => {
  assert.deepEqual(checkClientSize([{ file: 'a.js', lines: 100 }], { files: [] }), [])
})

test('超过上限且未登记：失败', () => {
  const errors = checkClientSize([{ file: 'big.js', lines: LIMIT + 1 }], { files: [] })
  assert.equal(errors.length, 1)
  assert.match(errors[0], /未登记 allowlist/)
})

test('已登记但长大：失败（只减不增）', () => {
  const errors = checkClientSize(
    [{ file: 'big.js', lines: 1200 }],
    { files: [{ file: 'big.js', maxLines: 1000 }] },
  )
  assert.match(errors[0], /超过登记的 1000/)
})

test('已回落但仍登记：失败（要求移出）', () => {
  const errors = checkClientSize(
    [{ file: 'big.js', lines: 700 }],
    { files: [{ file: 'big.js', maxLines: 1000 }] },
  )
  assert.match(errors[0], /请移出 allowlist/)
})

test('登记了不存在的文件：失败', () => {
  const errors = checkClientSize([{ file: 'a.js', lines: 10 }], { files: [{ file: 'ghost.js', maxLines: 900 }] })
  assert.match(errors[0], /allowlist 里的文件不存在/)
})
