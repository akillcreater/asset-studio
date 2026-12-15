import test from 'node:test'
import assert from 'node:assert/strict'

import { createTaskToolDefs } from '../lib/tools/task.js'

test('B-23：task_get 渲染一行 summary（覆盖过期确认/导出）', () => {
  const tool = createTaskToolDefs({ text: (value) => String(value) }).find((item) => item.name === 'task_get')
  assert.ok(tool)
  const rendered = String(tool.output.render({}, {
    summary: 't-010 | 确认未确认/过期 | 导出sr-0041(过期)',
    task: { id: 't-010', title: '周末手账', status: 'active', stages: [{ id: 'layers', status: 'done', results: [] }] },
    stale: null,
    jobs: [],
  }))
  assert.match(rendered, /t-010 \| 确认未确认\/过期 \| 导出sr-0041\(过期\)/)
  assert.match(rendered, /layers: done/)
})
