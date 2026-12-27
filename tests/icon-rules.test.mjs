import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'

setReact({ createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }) })
const { Icon } = await import('../client/src/controls.js')
const { makeStyles } = await import('../client/src/tokens.js')

test('B-93 图标原语：16 格 SVG、currentColor、尺寸档与自动 stroke、规范箭头名', () => {
  const S = makeStyles()
  const base = Icon({ S, name: 'chevron-down', size: S.icon.sm })
  assert.equal(base.type, 'svg'); assert.equal(base.props.viewBox, '0 0 16 16')
  assert.equal(base.props.width, 14); assert.equal(base.props.height, 14)
  assert.equal(base.props.stroke, 'currentColor'); assert.equal(base.props.strokeWidth, 1.8)
  assert.equal(base.props['aria-hidden'], 'true'); assert.equal(base.props.fill, 'none')
  assert.equal(Icon({ S, name: 'chevron-down', size: S.icon.xs }).props.strokeWidth, 2)
  assert.equal(Icon({ S, name: 'chevron-right', size: S.icon.md }).props.strokeWidth, 1.7)
  assert.equal(Icon({ S, name: 'warning', size: S.icon.lg }).props.strokeWidth, 1.5)
  assert.equal(Icon({ S, name: 'warning', size: S.icon.sm, color: S.warn }).props.stroke, S.warn)
  for (const name of ['chevron-down', 'chevron-right', 'chevron-up', 'chevron-left', 'arrow-left', 'search', 'warning', 'info', 'more', 'check-square']) {
    const child = Icon({ S, name, size: S.icon.sm }).props.children
    const path = Array.isArray(child) ? child[0] : child
    assert.ok(path.props.d, name)
  }
})
