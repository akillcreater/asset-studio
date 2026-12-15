import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { withWorkspaceWrite, isInsideWorkspaceWrite } from '../lib/core/workspace/write-queue.js'
import { createTask, listTasks, readManifest } from '../lib/core/workspace.js'
import { shouldQueueToolCall, shouldQueueRoute } from '../lib/domain/write-scope.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-write-queue-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-queue', name: 'queue',
    stages: ['input', 'layers', 'review', 'export', 'deliver'], git: { enabled: false }, tasks: [],
  }))
  return dir
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('B-5：同工作区写队列 FIFO 串行；不同工作区可并行；异常不卡后续', async () => {
  const a = path.join(os.tmpdir(), 'ls-write-queue-A-' + Date.now())
  const b = path.join(os.tmpdir(), 'ls-write-queue-B-' + Date.now())
  try {
    const events = []
    const p1 = withWorkspaceWrite(a, async () => { events.push('1-start'); await sleep(30); events.push('1-end'); return 1 })
    const p2 = withWorkspaceWrite(a, async () => { events.push('2-start'); await sleep(5); events.push('2-end'); return 2 })
    assert.deepEqual((await Promise.all([p1, p2])).sort(), [1, 2])
    assert.deepEqual(events, ['1-start', '1-end', '2-start', '2-end'])
    await assert.rejects(() => withWorkspaceWrite(a, async () => { throw new Error('故意失败') }), /故意失败/)
    assert.equal(await withWorkspaceWrite(a, async () => '继续'), '继续')
    let aDuring = false; let bDuring = null
    await Promise.all([
      withWorkspaceWrite(a, async () => { await sleep(25); aDuring = isInsideWorkspaceWrite(a) }),
      withWorkspaceWrite(b, async () => { bDuring = isInsideWorkspaceWrite(b) }),
    ])
    assert.equal(aDuring, true); assert.equal(bDuring, true)
  } finally {
    fs.rmSync(a, { recursive: true, force: true }); fs.rmSync(b, { recursive: true, force: true })
  }
})

test('B-5：两个排队写都先等待再读最新 revision → 都成功，不丢任务', async () => {
  const dir = makeWorkspace()
  try {
    async function queuedCreate(title) {
      return withWorkspaceWrite(dir, async () => {
        const before = readManifest(dir).revision
        await sleep(20) // 模拟拿到 revision 后等外部工作；如果没有队列，第二个会读到旧 revision
        return createTask(dir, { title, createdBy: 'user', expectedRevision: before })
      })
    }
    await Promise.all([queuedCreate('任务 A'), queuedCreate('任务 B')])
    const listed = listTasks(dir)
    assert.deepEqual(listed.tasks.map((task) => task.title).sort(), ['任务 A', '任务 B'])
    const manifest = readManifest(dir)
    assert.equal(manifest.revision, 3) // 初始 1 → 2 次建任务
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('B-5：读工具/只读 route 不进写队列，写工具与写 POST 要排队', () => {
  for (const name of ['task_get', 'task_context', 'asset_list', 'workspace_current', 'task_job', 'task_audit']) {
    assert.equal(shouldQueueToolCall(name, { action: 'status' }), false, name)
  }
  for (const name of ['task_confirm', 'task_create', 'task_keep', 'asset_update', 'task_export', 'sprite_import', 'task_run']) {
    assert.equal(shouldQueueToolCall(name, {}), true, name)
  }
  assert.equal(shouldQueueToolCall('task_job', { action: 'cancel' }), true)
  assert.equal(shouldQueueToolCall('task_job', { action: 'wait' }), false)
  assert.equal(shouldQueueToolCall('task_batch', { action: 'plan' }), false)
  assert.equal(shouldQueueToolCall('task_batch', { action: 'enqueue' }), true)
  assert.equal(shouldQueueRoute('confirm'), true)
  assert.equal(shouldQueueRoute('assets'), false)
  assert.equal(shouldQueueRoute('confirm', 'GET'), false)
  assert.equal(shouldQueueRoute('job', 'POST', { action: 'list' }), false)
  assert.equal(shouldQueueRoute('job', 'POST', { action: 'cancel' }), true)
  assert.equal(shouldQueueRoute('batch', 'POST', { action: 'plan' }), false)
  assert.equal(shouldQueueRoute('batch', 'POST', { action: 'enqueue' }), true)
})
