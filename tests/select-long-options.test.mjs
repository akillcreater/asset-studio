import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

let cursor = 0
let refCursor = 0
const states = []
const refs = []
setReact({
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
  useState: (init) => {
    const i = cursor++
    if (!(i in states)) states[i] = typeof init === 'function' ? init() : init
    return [states[i], (next) => { states[i] = typeof next === 'function' ? next(states[i]) : next }]
  },
  useRef: (init) => { const i = refCursor++; if (!(i in refs)) refs[i] = { current: init }; return refs[i] },
  useEffect: () => {},
})
const { Select } = await import('../client/src/controls.js')
const S = makeStyles()
const render = (props) => { cursor = 0; refCursor = 0; return Select(props) }

test('B-103 Select 长选项：两行名称+路径、themed tooltip、弹层单独宽度；短下拉保持紧凑', () => {
  states.length = 0; refs.length = 0
  const path = 'D:\\item\\dsh-whale-chan\\video\\看片也做片\\资产'
  const options = [
    { value: '', label: '最近工作区…' },
    { value: 'ws-a', label: 'audio-2b-verify', description: path },
    { value: 'ws-b', label: '大肥鱼 EP01', description: 'D:\\item\\workspace-b' },
  ]
  const props = { S, options, value: '', placeholder: '最近工作区…', popupMinWidth: 360, popupMaxWidth: 520, onChange() {} }
  const closed = render(props)
  assert.equal(closed.props.children[1], null)
  closed.props.children[0].props.onClick()
  const opened = render(props)
  const popup = opened.props.children[1]
  assert.equal(popup.props.role, 'listbox')
  assert.equal(popup.props.style.minWidth, 360)
  assert.equal(popup.props.style.maxWidth, 520)
  assert.equal(popup.props.style.right, 'auto')
  assert.equal(popup.props.style.width, 'max-content')
  assert.equal(popup.props.style.maxHeight, 360)
  const rows = popup.props.children
  const described = rows.find((row) => row.props.role === 'option' && row.props['aria-selected'] === 'false' && row.props.children[0].props.text.includes(path))
  assert.ok(described)
  const tip = described.props.children[0]
  assert.equal(tip.type.name, 'Tip')
  assert.equal(tip.props.text, 'audio-2b-verify\n' + path)
  assert.equal(tip.props.focusable, false)
  assert.equal(tip.props.overflowOnly, true)
  const lines = tip.props.children.props.children
  assert.equal(lines[0].props.children, 'audio-2b-verify')
  assert.equal(lines[1].props.children, path)
  assert.equal(lines[1].props.style.textOverflow, 'ellipsis')
  // A short enum Select should keep its original compact popup sizing.
  states.length = 0; refs.length = 0
  const short = { S, options: [{ value: 'a', label: '全部' }, { value: 'b', label: '已交付' }], value: 'a' }
  const shortClosed = render(short)
  shortClosed.props.children[0].props.onClick()
  const shortOpen = render(short)
  const shortPopup = shortOpen.props.children[1]
  assert.equal(shortPopup.props.style.right, 0)
  assert.equal(shortPopup.props.style.minWidth, undefined)
  assert.equal(shortPopup.props.style.width, undefined)
  assert.equal(shortPopup.props.style.maxHeight, 240)
})
