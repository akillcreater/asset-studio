import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'

const fakeReact = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
}
setReact(fakeReact)
const { TabStrip, RadioGroup, DisclosureButton, EntryLink } = await import('../client/src/controls.js')

test('B-91 控件角色约束：tablist/tab、radiogroup/radio、disclosure aria-expanded、entry link 语义', () => {
  let tab = 'active'
  const tabs = TabStrip({ S: {}, label: '任务状态', options: [{ value: 'all', label: '全部', probe: 'filter-all' }, { value: 'active', label: '进行中', probe: 'filter-active' }], value: tab, onChange: (next) => { tab = next } })
  assert.equal(tabs.props.role, 'tablist')
  assert.equal(tabs.props.children[1].props.role, 'tab')
  assert.equal(tabs.props.children[1].props['aria-selected'], 'true')
  assert.equal(tabs.props.children[1].props['data-probe'], 'filter-active')
  let prevented = false
  tabs.props.children[1].props.onKeyDown({ key: 'ArrowRight', preventDefault() { prevented = true }, currentTarget: { parentElement: { querySelectorAll: () => [] } } })
  assert.equal(tab, 'all'); assert.equal(prevented, true)

  let kind = 'scene'
  const radios = RadioGroup({ S: { type: { label: { fontSize: 12, color: 'muted' } } }, label: '类型', ariaLabel: '任务类型', options: [{ value: 'all', label: '全部' }, { value: 'scene', label: '场景' }, { value: 'audio', label: '音频' }], value: kind, onChange: (next) => { kind = next }, probePrefix: 'kind' })
  assert.equal(radios.props.role, 'radiogroup'); assert.equal(radios.props['aria-label'], '任务类型')
  const radioButtons = radios.props.children.filter((item) => item && item.props && item.props.role === 'radio')
  assert.equal(radioButtons.length, 3)
  assert.equal(radioButtons.find((item) => item.props['data-probe'] === 'kind-scene').props['aria-checked'], 'true')
  assert.equal(radioButtons.find((item) => item.props['data-probe'] === 'kind-audio').props.tabIndex, -1)
  radioButtons.find((item) => item.props['data-probe'] === 'kind-scene').props.onKeyDown({ key: 'ArrowRight', preventDefault() {}, currentTarget: { parentElement: { querySelectorAll: () => [] } } })
  assert.equal(kind, 'audio')

  const disclosure = DisclosureButton({ S: {}, open: true }, '检索')
  assert.equal(disclosure.type, 'button'); assert.equal(disclosure.props['aria-expanded'], 'true')
  assert.equal(EntryLink({ S: {}, 'aria-haspopup': 'dialog' }, '资产库').props['aria-haspopup'], 'dialog')
})
