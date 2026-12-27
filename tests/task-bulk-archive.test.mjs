import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { readManifest } from '../lib/core/workspace.js'
import { setTasksArchived } from '../lib/domain/tasks.js'

test('B-96 批量归档/恢复：一次写清单、逐项回执、幂等、重复 id 去重、缺失项部分失败、空/超限拒绝', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-task-bulk-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-task-bulk', name: 'task-bulk-test', git: { enabled: false },
      tasks: [
        { id: 't-001', title: 'A', createdAt: '2026-01-01T00:00:00.000Z', stages: [] },
        { id: 't-002', title: 'B', createdAt: '2026-01-01T00:00:00.000Z', stages: [], archivedAt: '2026-01-02T00:00:00.000Z', archivedBy: 'old', archivedReason: '旧原因' },
        { id: 't-003', title: 'C', createdAt: '2026-01-01T00:00:00.000Z', stages: [] },
      ],
    }))
    const first = setTasksArchived({ workspaceDir: dir, taskIds: ['t-001', 't-002', 't-404', 't-001'], archived: true, reason: '批量测试', by: 'test' })
    assert.equal(first.requested, 3); assert.equal(first.changed, 1); assert.equal(first.unchanged, 1); assert.equal(first.failed, 1)
    assert.equal(first.results.length, 3)
    assert.equal(first.results.find((item) => item.taskId === 't-404').ok, false)
    assert.match(first.results.find((item) => item.taskId === 't-404').error, /没有这个任务/)
    let manifest = readManifest(dir)
    assert.equal(manifest.revision, 2)
    assert.ok(manifest.tasks.find((task) => task.id === 't-001').archivedAt)
    assert.equal(manifest.tasks.find((task) => task.id === 't-001').archivedReason, '批量测试')
    assert.equal(manifest.tasks.find((task) => task.id === 't-002').archivedReason, '旧原因')
    const second = setTasksArchived({ workspaceDir: dir, taskIds: ['t-001', 't-002'], archived: true })
    assert.equal(second.changed, 0); assert.equal(second.unchanged, 2); assert.equal(second.failed, 0)
    assert.equal(readManifest(dir).revision, 2)
    const restored = setTasksArchived({ workspaceDir: dir, taskIds: ['t-001', 't-002'], archived: false })
    assert.equal(restored.changed, 2); assert.equal(restored.unchanged, 0); assert.equal(restored.revision, 3)
    manifest = readManifest(dir)
    for (const id of ['t-001', 't-002']) {
      const task = manifest.tasks.find((row) => row.id === id)
      assert.equal(task.archivedAt, null); assert.equal(task.archivedBy, ''); assert.equal(task.archivedReason, '')
    }
    assert.equal(manifest.tasks.find((task) => task.id === 't-003').archivedAt, undefined)
    assert.throws(() => setTasksArchived({ workspaceDir: dir, taskIds: [], archived: true }), /不能为空/)
    assert.throws(() => setTasksArchived({ workspaceDir: dir, taskIds: 't-001', archived: true }), /必须是数组/)
    assert.throws(() => setTasksArchived({ workspaceDir: dir, taskIds: Array.from({ length: 101 }, (_, i) => 't-' + i), archived: true }), /最多/)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
