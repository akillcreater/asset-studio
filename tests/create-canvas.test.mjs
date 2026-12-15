/**
 * 新建任务：画布可以手动指定；参考图不会覆盖手动画布。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { createTask, createTaskWithReference, getTask } from '../lib/core/workspace.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-canvas-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'w', name: 'w', git: { enabled: false }, tasks: [],
  }, null, 2))
  return dir
}

const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

test('没有参考图：手动画布直接生效（source=manual）', () => {
  const dir = makeWorkspace()
  const created = createTask(dir, { title: 't', createdBy: 'test', canvas: { w: 1536, h: 1024 } })
  assert.deepEqual(created.task.canvas, { w: 1536, h: 1024, source: 'manual' })
  fs.rmSync(dir, { recursive: true, force: true })
})

test('有参考图：手动画布优先，不被参考图尺寸覆盖', () => {
  const dir = makeWorkspace()
  const img = path.join(dir, 'ref.png')
  fs.writeFileSync(img, PNG_1X1)
  const created = createTaskWithReference(dir, { title: 't', createdBy: 'test', referencePath: img, canvas: { w: 800, h: 600 } })
  assert.deepEqual(getTask(dir, created.taskId).canvas, { w: 800, h: 600, source: 'manual' })
  fs.rmSync(dir, { recursive: true, force: true })
})

test('非法画布（过小/非数字）忽略，回落到默认', () => {
  const dir = makeWorkspace()
  const created = createTask(dir, { title: 't', createdBy: 'test', canvas: { w: 5, h: 5 } })
  assert.equal(created.task.canvas.source, 'default')
  assert.equal(created.task.canvas.w, 512)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('不传画布 + 参考图：沿用参考图尺寸', () => {
  const dir = makeWorkspace()
  const img = path.join(dir, 'ref.png')
  fs.writeFileSync(img, PNG_1X1)
  const created = createTaskWithReference(dir, { title: 't', createdBy: 'test', referencePath: img })
  assert.equal(getTask(dir, created.taskId).canvas.source, 'reference')
  fs.rmSync(dir, { recursive: true, force: true })
})
