import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

setReact({
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: (fn) => { const cleanup = fn(); return cleanup },
})
const { Checkbox } = await import('../client/src/controls.js')

test('B-96 Checkbox 支持 indeterminate（aria-checked=mixed / 横杠）与 aria-label', () => {
  const S = makeStyles()
  let changed
  const tree = Checkbox({ S, checked: false, indeterminate: true, 'aria-label': '全选当前结果', onChange: (next) => { changed = next } })
  assert.equal(tree.props.role, 'checkbox')
  assert.equal(tree.props['aria-checked'], 'mixed')
  assert.equal(tree.props['aria-label'], '全选当前结果')
  const box = tree.props.children[0]
  assert.equal(box.props.style.background, S.accent)
  tree.props.onClick()
  assert.equal(changed, true)
  const all = Checkbox({ S, checked: true, indeterminate: true, onChange() {} })
  assert.equal(all.props['aria-checked'], 'true')
  const none = Checkbox({ S, checked: false, onChange() {} })
  assert.equal(none.props['aria-checked'], 'false')
})
