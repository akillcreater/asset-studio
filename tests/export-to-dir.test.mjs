import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { getConfig } from '../lib/core/store.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'
import { buildTaskDetail } from '../lib/io/routes.js'
import { createTaskToolDefs } from '../lib/tools/task.js'
import { applySceneOps, confirmSceneDeliverable, exportSceneDeliverable, initialScene } from '../lib/domain/scene-deliverable.js'
import { EXPORT_DIR_GENERATOR, EXPORT_DIR_RECEIPT, exportToExactDirectory, exportToNewSubdirectory } from '../lib/domain/export-dir.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7ZxioAAAAASUVORK5CYII=', 'base64')

async function makeExportedScene(root) {
  const dir = path.join(root, 'ws')
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-export-dir', name: 'export-dir', git: { enabled: false }, tasks: [] }))
  const task = createTask(dir, { title: 'export-dir-test', createdBy: 'test', canvas: { w: 64, h: 32 }, deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 12 }) }).task
  const png = path.join(dir, 'bg.png'); fs.writeFileSync(png, PNG_1X1)
  const image = importAsset(dir, png, { alias: 'bg' }).asset
  await applySceneOps({ workspaceDir: dir, task, ops: [{ op: 'add_clip', assetId: image.id }] })
  let now = getTask(dir, task.id)
  await confirmSceneDeliverable({ workspaceDir: dir, task: now, note: 'export-dir test', by: 'test' })
  now = getTask(dir, task.id)
  const exported = await exportSceneDeliverable({ workspaceDir: dir, task: now, by: 'test', cfg: { python: PYTHON } })
  return { dir, taskId: task.id, exported }
}

test('exportToExactDirectory：无状态 files 导出、回执、幂等复用、非空目录拒绝', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-export-dir-'))
  try {
    const { dir, taskId, exported } = await makeExportedScene(root)
    const target = path.join(root, 'pipeline', 'out', 'shot-013')
    const task = getTask(dir, taskId)
    const result = await exportToExactDirectory({ workspaceDir: dir, task, exportId: exported.exportId, dir: target, by: 'agent' })
    assert.equal(result.reused, false); assert.equal(result.recorded, false)
    assert.equal(result.fileCount, exported.fileCount)
    assert.equal(fs.existsSync(path.join(target, 'final.mp4')), true)
    assert.equal(fs.existsSync(path.join(target, 'audio.wav')), true)
    assert.equal(fs.existsSync(path.join(target, 'scene.json')), true)
    assert.equal(fs.existsSync(path.join(target, 'manifest.json')), true)
    assert.equal(fs.existsSync(path.join(target, EXPORT_DIR_RECEIPT)), true)
    assert.equal(fs.existsSync(path.join(target, '.scene-render-plan.json')), false, '内部渲染计划不应进交付目录')
    const receipt = JSON.parse(fs.readFileSync(path.join(target, EXPORT_DIR_RECEIPT), 'utf8'))
    assert.equal(receipt.generator, EXPORT_DIR_GENERATOR); assert.equal(receipt.task, taskId); assert.equal(receipt.exportId, exported.exportId)
    assert.equal(receipt.files.length, result.fileCount); assert.equal(receipt.deliverableDigest, result.deliverableDigest)
    assert.equal((getTask(dir, taskId).fileExports || []).length, 0, '无状态接口不写 task.fileExports')

    const again = await exportToExactDirectory({ workspaceDir: dir, task: getTask(dir, taskId), exportId: exported.exportId, dir: target })
    assert.equal(again.reused, true); assert.equal(again.fileCount, result.fileCount)
    assert.equal((getTask(dir, taskId).fileExports || []).length, 0)

    const emptyExisting = path.join(root, 'empty-existing'); fs.mkdirSync(emptyExisting)
    const filled = await exportToExactDirectory({ workspaceDir: dir, task: getTask(dir, taskId), exportId: exported.exportId, dir: emptyExisting })
    assert.equal(filled.reused, false); assert.equal(fs.existsSync(path.join(emptyExisting, 'final.mp4')), true)

    const occupied = path.join(root, 'occupied'); fs.mkdirSync(occupied)
    fs.writeFileSync(path.join(occupied, 'keep.txt'), 'keep me')
    await assert.rejects(() => exportToExactDirectory({ workspaceDir: dir, task: getTask(dir, taskId), exportId: exported.exportId, dir: occupied }), /目标目录非空/)
    assert.equal(fs.readFileSync(path.join(occupied, 'keep.txt'), 'utf8'), 'keep me')
    await assert.rejects(() => exportToExactDirectory({ workspaceDir: dir, task: getTask(dir, taskId), exportId: exported.exportId, dir: 'relative-out' }), /必须是绝对路径/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('exportToNewSubdirectory：父目录下新建唯一子目录、fileExports 历史、确认过期拒绝', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-export-dir-ui-'))
  try {
    const { dir, taskId, exported } = await makeExportedScene(root)
    const parent = path.join(root, 'familiar')
    const first = await exportToNewSubdirectory({ workspaceDir: dir, task: getTask(dir, taskId), exportId: exported.exportId, parentDir: parent, name: '', by: 'user' })
    assert.equal(first.recorded, true); assert.equal(first.reused, false); assert.equal(first.recordId, 'ed-0001')
    assert.equal(path.dirname(first.dir), parent); assert.match(path.basename(first.dir), /^t-\d+-sr-\d+$/)
    assert.equal(fs.existsSync(path.join(first.dir, 'final.mp4')), true)
    assert.equal(fs.existsSync(path.join(first.dir, EXPORT_DIR_RECEIPT)), true)
    let task = getTask(dir, taskId)
    assert.equal(task.fileExports.length, 1); assert.equal(task.fileExports[0].dir, first.dir)
    assert.equal(buildTaskDetail(dir, task).fileExports.length, 1)
    assert.equal(fs.existsSync(path.join(dir, task.fileExports[0].record)), true)

    const second = await exportToNewSubdirectory({ workspaceDir: dir, task, exportId: exported.exportId, parentDir: parent, name: '', by: 'user' })
    assert.equal(second.dir, first.dir + '-2'); assert.equal(second.recordId, 'ed-0002')
    task = getTask(dir, taskId)
    assert.equal(task.fileExports.length, 2)
    assert.equal(buildTaskDetail(dir, task).fileExports.length, 2)

    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_scene', background: '#000000' }] })
    const stale = getTask(dir, taskId)
    await assert.rejects(() => exportToExactDirectory({ workspaceDir: dir, task: stale, exportId: exported.exportId, dir: path.join(root, 'stale-out') }), /还没有确认/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('task_export_to_dir：显式 workspaceDir + exportId 的无状态智能体接口', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-export-dir-tool-'))
  try {
    const { dir, taskId, exported } = await makeExportedScene(root)
    const defs = createTaskToolDefs({
      text: (value) => [{ type: 'text', text: String(value) }],
      getTask,
      path,
      fs,
      sessionOf: () => '',
      resolveWorkspace: () => { throw new Error('提供了 workspaceDir 时不应读当前会话') },
      getConfig: () => ({}),
    })
    const tool = defs.find((def) => def.name === 'task_export_to_dir')
    assert.ok(tool)
    const target = path.join(root, 'agent-pipeline', 'out')
    const result = await tool.execute({ workspaceDir: dir, taskId, exportId: exported.exportId, dir: target }, {})
    assert.equal(result.taskId, taskId); assert.equal(result.exportId, exported.exportId)
    assert.equal(result.reused, false); assert.equal(result.recorded, false)
    assert.equal(fs.existsSync(path.join(target, 'final.mp4')), true)
    assert.equal(fs.existsSync(path.join(target, 'deliver.json')), true)
    assert.equal((getTask(dir, taskId).fileExports || []).length, 0, '状态无关接口不应写 task.fileExports')
    const again = await tool.execute({ workspaceDir: dir, taskId, exportId: exported.exportId, dir: target }, {})
    assert.equal(again.reused, true)
    assert.match(tool.output.render({}, result)[0].text, /已导出到目录/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})
