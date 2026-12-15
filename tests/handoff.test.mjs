import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { digestOfStack, stackSnapshot } from '../lib/domain/confirm.js'
import { handoffPreview, handoffPrompt } from '../lib/domain/handoff.js'

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-handoff-'))
  const relDir = 'tasks/t-1/layers/sr-1'
  fs.mkdirSync(path.join(dir, relDir), { recursive: true })
  fs.writeFileSync(path.join(dir, relDir, 'layer0.png'), 'layer-zero')
  fs.writeFileSync(path.join(dir, relDir, 'layer1.png'), 'layer-one')
  const task = {
    id: 't-1', title: '测试任务', canvas: { w: 64, h: 64 },
    keeps: [
      { resultId: 'sr-1', index: 0, bbox: { x: 0, y: 0, w: 64, h: 64 } },
      { resultId: 'sr-1', index: 1, bbox: { x: 4, y: 4, w: 32, h: 32 } },
    ],
    decisions: [],
    stages: [{ id: 'layers', results: [{ id: 'sr-1', dir: relDir, layers: [
      { index: 0, path: relDir + '/layer0.png' }, { index: 1, path: relDir + '/layer1.png' },
    ] }] }],
  }
  task.decisions = [{ id: 'dc-0001', digest: digestOfStack(task, dir), at: '2026-12-15T00:00:00.000Z', note: '初版', snapshot: stackSnapshot(task, dir) }]
  return { dir, task }
}

test('C3 handoff preview：确认态、状态指纹、最近确认后的位置变化', () => {
  const { dir, task } = fixture()
  try {
    const base = handoffPreview({ workspaceDir: dir, task, revision: 2, jobs: [] })
    assert.equal(base.confirmed, true)
    assert.equal(base.keepCount, 2)
    assert.equal(base.changes.changed, false)
    const originalToken = base.stateToken
    task.keeps[0].bbox.x = 8
    const moved = handoffPreview({ workspaceDir: dir, task, revision: 2, jobs: [] })
    assert.equal(moved.confirmed, false)
    assert.equal(moved.changes.changed, true)
    assert.deepEqual(moved.changes.moved, ['sr-1#0'])
    assert.notEqual(moved.stateToken, originalToken)
    assert.ok(moved.warnings.some((line) => line.includes('未确认')))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('C3 handoff prompt：必须带用户意图、状态摘要和先核对约束', () => {
  const { dir, task } = fixture()
  try {
    task.keeps[0].bbox.x = 8
    const preview = handoffPreview({ workspaceDir: dir, task, revision: 3, jobs: [] })
    const prompt = handoffPrompt({ preview, intent: '按我现在的位置继续', sourceSessionId: 's-old', workspaceDir: dir })
    assert.match(prompt, /按我现在的位置继续/)
    assert.match(prompt, /位置变化/)
    assert.match(prompt, /先调用 task_get \/ task_context/)
    assert.match(prompt, /不要静默沿用旧计划/)
    assert.match(prompt, new RegExp(preview.stateToken))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
