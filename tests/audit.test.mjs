/**
 * 单元测试：偏移检查（audit）的事实聚合。
 *
 * 只测纯判定路径（不产生真实文件）：未确认 / 顺序变了 / 数量变了 / 旧决策无 snapshot。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { auditTask } from '../lib/domain/audit.js'

function makeTask({ keeps, decisions = [], rounds }) {
  return {
    id: 't-1',
    canvas: { w: 512, h: 512 },
    keeps,
    decisions,
    stages: [
      { id: 'layers', status: 'done', results: rounds },
      { id: 'export', status: 'done', results: [] },
    ],
  }
}

const round = {
  id: 'sr-1', kind: 'layers', dir: 'tasks/t-1/layers/sr-1',
  layers: [
    { index: 0, path: 'a.png', sha256: 'aaa' },
    { index: 1, path: 'b.png', sha256: 'bbb' },
  ],
}

test('没有确认时报告 confirm 项', () => {
  const task = makeTask({ keeps: [{ resultId: 'sr-1', index: 0 }], rounds: [round] })
  const report = auditTask({ workspaceDir: '', task })
  assert.equal(report.ok, false)
  assert.ok(report.items.some((item) => item.type === 'confirm' && item.level === 'warn'))
})

test('旧决策没有 snapshot 时降级说明，而不是误报内容偏移', () => {
  const task = makeTask({
    keeps: [{ resultId: 'sr-1', index: 0 }],
    rounds: [round],
    decisions: [{ id: 'dc-1', digest: 'sha256:old', stack: [{ resultId: 'sr-1', index: 0 }] }],
  })
  const report = auditTask({ workspaceDir: '', task })
  assert.ok(report.items.some((item) => item.type === 'confirm' && /旧确认/.test(item.actual)))
})

test('数量与顺序变化都能分别报出来', () => {
  const task = makeTask({
    keeps: [{ resultId: 'sr-1', index: 1 }, { resultId: 'sr-1', index: 0 }],
    rounds: [round],
    decisions: [{
      id: 'dc-2', digest: 'sha256:x',
      stack: [{ resultId: 'sr-1', index: 0 }],
      snapshot: [{ resultId: 'sr-1', index: 0, sha256: 'aaa', bbox: { x: 0, y: 0, w: 512, h: 512 } }],
    }],
  })
  const report = auditTask({ workspaceDir: '', task })
  const types = report.items.map((item) => item.type)
  assert.ok(types.includes('count'))
  assert.ok(types.includes('order'))
})

test('位置与内容变化（有 snapshot 时逐项比对）', () => {
  const task = makeTask({
    keeps: [{ resultId: 'sr-1', index: 0, bbox: { x: 9, y: 0, w: 512, h: 512 } }],
    rounds: [{ ...round, layers: [{ index: 0, path: 'a.png', sha256: 'changed' }] }],
    decisions: [{
      id: 'dc-3', digest: 'sha256:y',
      stack: [{ resultId: 'sr-1', index: 0 }],
      snapshot: [{ resultId: 'sr-1', index: 0, sha256: 'aaa', bbox: { x: 0, y: 0, w: 512, h: 512 } }],
    }],
  })
  // workspaceDir 为空时不能用磁盘哈希 → 内容项不出现；位置项应出现
  const report = auditTask({ workspaceDir: '', task })
  assert.ok(report.items.some((item) => item.type === 'position'))
})
