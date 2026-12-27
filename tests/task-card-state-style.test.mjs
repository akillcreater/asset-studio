import test from 'node:test'
import assert from 'node:assert/strict'

import { setReact } from '../client/src/react.js'
import { makeStyles } from '../client/src/tokens.js'

setReact({
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
})
const { TaskCard } = await import('../client/src/views/TaskCard.js')

test('B-101 TaskCard 选中态归整行：row 背景/边框，内部主打开 Btn 不再 selected 双层容器', () => {
  const S = makeStyles()
  const task = { id: 't-003', title: 'ep02', archived: false, progress: { doneCount: 5, total: 5, stateLabel: '已交付', steps: [] } }
  const render = (extra) => {
    const root = TaskCard({ S, task, dotColor: () => S.ok, ...extra })
    const row = root.props.children[0]
    const main = row.props.children.find((child) => child && child.props && child.props.className === 'dshas-task-open')
    return { root, main }
  }
  const normal = render({ selectMode: false, bulkSelected: false })
  assert.equal(normal.root.props.style.borderColor, S.line2)
  assert.equal(normal.root.props.style.background, S.surface.card.background)
  assert.equal(normal.main.props.style.padding, S.taskHead.padding)
  assert.equal(normal.main.props.tone, 'quiet')
  assert.equal(normal.main.props.size, 'md')
  assert.equal(normal.main.props.selected, undefined)
  const selected = render({ selectMode: true, bulkSelected: true })
  assert.equal(selected.root.props.style.borderColor, S.state.selectedBorder)
  assert.equal(selected.root.props.style.background, S.state.selected)
  assert.equal(selected.main.props.style.padding, '12px 14px 12px 4px')
  assert.equal(selected.main.props.selected, undefined)
  assert.match(selected.main.props.className, /dshas-task-open/)
  const bulkEmpty = render({ selectMode: true, bulkSelected: false })
  assert.equal(bulkEmpty.root.props.style.borderColor, S.line2)
  assert.equal(bulkEmpty.root.props.style.background, S.surface.card.background)
  assert.equal(bulkEmpty.main.props.style.padding, '12px 14px 12px 4px')
  const after = render({ selectMode: false, bulkSelected: false })
  assert.equal(after.root.props.style.borderColor, S.line2)
  assert.equal(after.root.props.style.background, S.surface.card.background)
  assert.equal(after.main.props.style.padding, S.taskHead.padding)
})
