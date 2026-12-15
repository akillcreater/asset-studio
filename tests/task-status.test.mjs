import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createTask } from '../lib/core/workspace.js'
import { computeTaskStatus, renderTaskStatus } from '../lib/domain/task-status.js'

test('task_status: 未输入的 layer-stack 任务返回统一决策卡与 nextAction', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-task-status-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-task-status', name: 'task-status-test', git: { enabled: false }, tasks: [] }))
    const task = createTask(dir, { title: '统一决策卡', createdBy: 'test' }).task
    const status = computeTaskStatus(task, dir)
    assert.equal(status.kind, 'layer-stack')
    assert.equal(status.completed, false)
    assert.equal(status.checks.length, 5)
    assert.equal(status.checks.find((check) => check.id === 'input').ok, false)
    assert.equal(status.nextAction.action, 'add-input')
    assert.equal(status.nextAction.tool, 'task_input')
    assert.equal(status.completion.passed, 0)
    assert.match(renderTaskStatus(status), /图层交付闭环/)
    assert.match(renderTaskStatus(status), /下一步：task_input/)
    task.brief = '目标很长。'.repeat(100)
    const longStatus = computeTaskStatus(task, dir)
    const statusText = renderTaskStatus(longStatus)
    assert.match(statusText, /目标摘要：/)
    assert.ok(!statusText.includes(task.brief))
    assert.ok(statusText.length < 900)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
