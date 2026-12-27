import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

setReact({ createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }) })
const { Btn } = await import('../client/src/controls.js')

test('B-97 Btn tone/size：quiet sm=24 无框默认，primary 实心类，legacy mini 兼容不变', () => {
  const S = makeStyles()
  const quiet = Btn({ S, tone: 'quiet', size: 'sm', selected: true, children: '体检' })
  assert.match(quiet.props.className, /dshas-btn--quiet/)
  assert.equal(quiet.props.style.height, S.controlHSm)
  assert.equal(quiet.props.style.fontSize, S.fontXs)
  assert.equal(quiet.props['aria-pressed'], 'true')
  assert.equal(quiet.props.tone, undefined); assert.equal(quiet.props.size, undefined)
  const primary = Btn({ S, tone: 'primary', size: 'md', children: '新建任务…' })
  assert.match(primary.props.className, /dshas-btn--primary/)
  assert.equal(primary.props.style.height, S.controlH)
  assert.equal(primary.props.style.fontSize, S.fontMd)
  const danger = Btn({ S, tone: 'danger', size: 'sm', children: '删除' })
  assert.match(danger.props.className, /dshas-btn--danger/)
  const legacy = Btn({ S, variant: 'mini', children: '旧样式' })
  assert.match(legacy.props.className, /dshas-btn--mini/)
  assert.equal(legacy.props.style.height, S.controlHMini)
  assert.equal(S.controlHSm, '24px')
})
