import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const css = fs.readFileSync(new URL('../client/src/styles/parts/20-components.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const block = (needle) => {
  const at = css.indexOf(needle)
  if (at < 0) return ''
  const a = css.indexOf('{', at)
  const b = css.indexOf('}', a)
  return css.slice(a + 1, b)
}

test('B-106 TabStrip 下划线不占布局：底线 box-shadow，选中线 ::after 绝对定位，item padding 回 0 8', () => {
  const strip = block('.dshas-tabstrip {')
  assert.match(strip, /box-shadow:\s*inset 0 -1px 0/)
  assert.doesNotMatch(strip, /border-bottom/)
  const item = block('.dshas-tabstrip__item {')
  assert.match(item, /position:\s*relative/)
  assert.match(item, /padding:\s*0 8px/)
  assert.doesNotMatch(item, /border-bottom/)
  const underline = block('.dshas-tabstrip__item[aria-selected="true"]::after {')
  assert.match(underline, /position:\s*absolute/)
  assert.match(underline, /height:\s*2px/)
  assert.match(underline, /bottom:\s*0/)
  assert.match(underline, /background:/)
})
