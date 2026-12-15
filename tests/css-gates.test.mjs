/**
 * 步骤③的三条门禁：CSS token / 视图原生控件 / 构建产物标记。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { stripVars, checkCssTokens } from '../tools/check-css-tokens.mjs'
import { checkPrimitiveImports, checkViewNeeds, checkViewRaw } from '../tools/check-view-raw.mjs'
import { checkArtifact } from '../tools/check-client-artifact.mjs'

test('stripVars 去掉 var()（含 fallback 里的颜色）', () => {
  assert.equal(stripVars('color: var(--x, rgba(0,0,0,.1));'), 'color: ;')
  assert.equal(stripVars('color: var(--a) var(--b, #fff);'), 'color:  ;')
})

test('CSS token：裸色值被抓，var fallback 放行，tokens 片段跳过', () => {
  const files = [
    { file: 'parts/20-components.css', text: '.a { color: #ff0000; }\n.b { color: var(--x, #ff0000); }' },
    { file: 'parts/00-tokens.css', text: ':root { --brand: #2f6fe0; }' },
  ]
  const errors = checkCssTokens(files)
  assert.equal(errors.length, 1)
  assert.match(errors[0], /20-components\.css:1/)
})

test('视图原生控件：直接写 button 被抓，allow-raw 放行', () => {
  const errors = checkViewRaw([
    { file: 'app.js', text: "h('button', { onClick }, 'x')\nh('div', {})" },
    { file: 'views/x.js', text: "h('button', {}) // allow-raw: 原生 range 样式特殊" },
  ])
  assert.equal(errors.length, 1)
  assert.match(errors[0], /app\.js:1/)
})

test('构建产物：标记齐全通过，缺标记/旧内联被抓', () => {
  const good = 'dshas-btn-- dshas-seg__item dshas-modal__body @layer tokens, base, components, views, responsive, theme;\ntag.textContent = PANEL_CSS'
  assert.deepEqual(checkArtifact(good), [])
  assert.ok(checkArtifact('dshas-btn--').some((line) => line.includes('缺少')))
  assert.ok(checkArtifact(good + "\ntag.textContent = '[data-ls-root] ...").some((line) => line.includes('旧的内联 CSS')))
})

test('视图 primitive：用了 Field 但没 import 会被抓，import 了放行', () => {
  const bad = [{ file: 'views/X.js', text: "import { Btn } from '../controls.js'\nh(Field, {})" }]
  assert.equal(checkPrimitiveImports(bad).length, 1)
  const ok = [{ file: 'views/Y.js', text: "import { Btn, Field } from '../controls.js'\nh(Field, {})" }]
  assert.deepEqual(checkPrimitiveImports(ok), [])
})

test('app.js 的 ./controls.js import 也能识别', () => {
  const files = [{ file: 'app.js', text: "import { Btn, Field } from './controls.js'\nh(Field, {})" }]
  assert.deepEqual(checkPrimitiveImports(files), [])
})

test('视图 NEED 声明的 prop 没传会被抓', () => {
  const views = [{ name: 'X', needs: ['Thumb', 'api'] }]
  assert.equal(checkViewNeeds(views, 'h(X, { S, Thumb })').length, 1)
  assert.deepEqual(checkViewNeeds(views, 'h(X, { S, Thumb, api })'), [])
})
