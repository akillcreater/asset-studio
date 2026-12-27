import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

setReact({
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: (fn) => fn(),
})
const { TaskSearchPanel } = await import('../client/src/views/TaskSearchPanel.js')
const { TaskBulkBar } = await import('../client/src/views/TaskBulkBar.js')

test('B-102 检索面板 footer 槽接收 TaskBulkBar；embedded bar 不再套第二个蓝框并有批量处理标题/notice', () => {
  const S = makeStyles()
  const footer = { type: 'div', key: 'fake-bulk', props: { children: 'bulk' } }
  const panel = TaskSearchPanel({
    S, open: true, query: '', kind: 'all', progress: 'all', count: 29, total: 39,
    onQuery() {}, onKind() {}, onProgress() {}, onClear() {}, onClose() {}, footer,
  })
  const slot = panel.props.children.find((child) => child && child.props.key === 'bulk-footer')
  assert.ok(slot)
  assert.equal(slot.props.children, footer)
  const noFooter = TaskSearchPanel({ S, open: true, query: '', kind: 'all', progress: 'all', count: 29, total: 39, onQuery() {}, onKind() {}, onProgress() {}, onClear() {}, onClose() {} })
  assert.equal(noFooter.props.children.some((child) => child && child.props.key === 'bulk-footer'), false)
  const props = { S, visibleCount: 29, selectedCount: 0, allSelected: false, indeterminate: false, archiveEligible: 0, restoreEligible: 0, onToggleAll() {}, onApply: async () => ({ text: '' }), onCancel() {} }
  const embedded = TaskBulkBar({ ...props, embedded: true, notice: '筛选条件已变化，已清空之前已选的 3 项' })
  assert.equal(embedded.props.style.border, undefined)
  assert.equal(embedded.props.style.background, undefined)
  assert.ok(embedded.props.children.some((child) => child && child.props && child.props.children === '批量处理'))
  assert.ok(embedded.props.children.some((child) => child && child.props.key === 'notice'))
  const standalone = TaskBulkBar(props)
  assert.ok(standalone.props.style.border)
  assert.ok(standalone.props.style.background)
  assert.equal(standalone.props.children.some((child) => child && child.props && child.props.children === '批量处理'), false)
})
