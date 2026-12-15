/**
 * CSS 分层契约：app.css 只能当清单，顺序与 import 必须可校验。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { checkAppCss, LAYER_ORDER } from '../tools/check-css-layers.mjs'

const MANIFEST = `/* 注释里写 @layer 与 @import 不该被当成契约 */
@layer ${LAYER_ORDER.join(', ')};

@import url("./parts/a.css") layer(base);
@import url("./parts/b.css") layer(components);
`

test('合法清单：顺序正确、片段都存在', () => {
  const errors = checkAppCss(MANIFEST, { files: ['parts/a.css', 'parts/b.css'] })
  assert.deepEqual(errors, [])
})

test('app.css 里写规则会被抓', () => {
  const errors = checkAppCss(MANIFEST + '\n.btn { color: red; }\n', { files: ['parts/a.css', 'parts/b.css'] })
  assert.ok(errors.some((line) => line.includes('写了规则')))
})

test('层顺序错会被抓', () => {
  const bad = MANIFEST.replace('tokens, base', 'base, tokens')
  const errors = checkAppCss(bad, { files: ['parts/a.css', 'parts/b.css'] })
  assert.ok(errors.some((line) => line.includes('层顺序不符')))
})

test('重复 import / 未 import 的片段会被抓', () => {
  const dup = MANIFEST + '@import url("./parts/a.css") layer(base);\n'
  assert.ok(checkAppCss(dup, { files: ['parts/a.css', 'parts/b.css'] }).some((line) => line.includes('重复 import')))
  assert.ok(checkAppCss(MANIFEST, { files: ['parts/a.css', 'parts/b.css', 'parts/c.css'] }).some((line) => line.includes('没有被 import')))
})

test('未知层会被抓', () => {
  const bad = MANIFEST.replace('layer(base)', 'layer(unknown)')
  assert.ok(checkAppCss(bad, { files: ['parts/a.css', 'parts/b.css'] }).some((line) => line.includes('未知层')))
})
