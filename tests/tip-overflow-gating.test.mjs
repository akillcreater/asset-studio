import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

const hooks = { states: [], refs: [], effects: [], stateIndex: 0, refIndex: 0 }
setReact({
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
  useState: (init) => {
    const i = hooks.stateIndex++
    if (!(i in hooks.states)) hooks.states[i] = typeof init === 'function' ? init() : init
    return [hooks.states[i], (next) => { hooks.states[i] = typeof next === 'function' ? next(hooks.states[i]) : next }]
  },
  useRef: (init) => { const i = hooks.refIndex++; if (!(i in hooks.refs)) hooks.refs[i] = { current: init }; return hooks.refs[i] },
  useEffect: (fn) => { hooks.effects.push(fn) },
})
globalThis.window = { innerWidth: 1000, addEventListener() {}, removeEventListener() {} }
const { Tip } = await import('../client/src/controls.js')
const S = makeStyles()

function renderTip() {
  hooks.stateIndex = 0; hooks.refIndex = 0; hooks.effects = []
  return Tip({ S, text: '完整的工作区名\n完整路径', overflowOnly: true, children: '可见文字' })
}

function mountAndMeasure(lineWidth, lineClient) {
  hooks.states.length = 0; hooks.refs.length = 0
  const first = renderTip()
  first.props.ref.current = { querySelectorAll: () => [{ scrollWidth: lineWidth, clientWidth: lineClient, scrollHeight: 18, clientHeight: 18 }] }
  hooks.effects.forEach((fn) => fn())
  return renderTip()
}

test('B-104 Tip overflowOnly：只有被截断的行才弹 tooltip；放得下时 hover 不弹', () => {
  const clipped = mountAndMeasure(220, 120)
  assert.equal(clipped.props.children[0].props.tabIndex, 0)
  clipped.props.children[0].props.onMouseEnter({ currentTarget: { getBoundingClientRect: () => ({ left: 100, width: 120, bottom: 100 }) } })
  const withBubble = renderTip()
  assert.equal(withBubble.props.children[1].props.role, 'tooltip')
  assert.equal(withBubble.props.children[1].props.children, '完整的工作区名\n完整路径')

  const fitting = mountAndMeasure(120, 120)
  assert.equal(fitting.props.children[0].props.tabIndex, undefined)
  fitting.props.children[0].props.onMouseEnter({ currentTarget: { getBoundingClientRect: () => ({ left: 100, width: 120, bottom: 100 }) } })
  const noBubble = renderTip()
  assert.equal(noBubble.props.children[1], null)
})
