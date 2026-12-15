import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { describeWorkbenchPath } from '../lib/core/workspace/workbench.js'
import { registerCapability, publishGlobalCapability } from '../lib/core/capabilities.js'
import { importImageLayer } from '../lib/domain/import-layer.js'
import { getTask, readManifest } from '../lib/core/workspace.js'
import { importAsset } from '../lib/core/assets.js'

const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-workbench-promotion-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-wb-promotion', name: 'wb promotion',
    git: { enabled: false, reason: 'test' }, stages: ['input', 'layers', 'export', 'deliver'],
    tasks: [{ id: 't-001', title: 't', canvas: { w: 1, h: 1 }, stages: [{ id: 'layers', status: 'pending', results: [] }], keeps: [] }],
  }, null, 2))
  return dir
}

test('describeWorkbenchPath：区分 session / pipeline / 普通过程文件 / 外部路径', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-workbench-desc-'))
  try {
    assert.deepEqual(describeWorkbenchPath(dir, path.join(dir, 'workbench', 'sessions', 'sid-1', 'scripts', 'x.py')),
      { kind: 'session', sessionKey: 'sid-1', relative: 'workbench/sessions/sid-1/scripts/x.py' })
    assert.deepEqual(describeWorkbenchPath(dir, path.join(dir, 'workbench', 'pipelines', 'video-01', 'pipeline.json')),
      { kind: 'pipeline', pipelineId: 'video-01', relative: 'workbench/pipelines/video-01/pipeline.json' })
    assert.equal(describeWorkbenchPath(dir, path.join(dir, 'workbench', 'notes.md')).kind, 'workbench')
    assert.equal(describeWorkbenchPath(dir, path.join(dir, 'scripts', 'x.py')), null)
    assert.equal(describeWorkbenchPath(dir, path.join(dir, 'workbench', '..', 'outside.png')), null)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('出口边界：workbench 下的脚本不能直接 register / publishGlobal；提升到 scripts/ 后可以', () => {
  const dir = makeWorkspace()
  try {
    const wbScript = path.join(dir, 'workbench', 'sessions', 'sid-1', 'scripts', 'op.mjs')
    fs.mkdirSync(path.dirname(wbScript), { recursive: true })
    fs.writeFileSync(wbScript, 'console.log(JSON.stringify({ok:true, outputs:[]}))\n', 'utf8')
    assert.throws(() => registerCapability(dir, 'wb-op', { script: 'workbench/sessions/sid-1/scripts/op.mjs' }), /工作台过程层/)
    assert.throws(() => publishGlobalCapability(dir, 'wb-op', { script: 'workbench/sessions/sid-1/scripts/op.mjs' }), /工作台过程层/)

    const promoted = path.join(dir, 'scripts', 'op.mjs')
    fs.mkdirSync(path.dirname(promoted), { recursive: true })
    fs.copyFileSync(wbScript, promoted)
    assert.doesNotThrow(() => registerCapability(dir, 'wb-op', { script: 'scripts/op.mjs' }))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('task_import 从 workbench 导入：manifest result / result.json / 返回值 都有结构化 workbenchOrigin', async () => {
  const dir = makeWorkspace()
  try {
    const src = path.join(dir, 'workbench', 'pipelines', 'video-01', 'frames', 'frame.png')
    fs.mkdirSync(path.dirname(src), { recursive: true })
    fs.writeFileSync(src, PNG_1X1)
    const task = getTask(dir, 't-001')
    const imported = await importImageLayer({ workspaceDir: dir, task, source: { path: src }, by: 'agent' })
    const expected = { kind: 'pipeline', pipelineId: 'video-01', relative: 'workbench/pipelines/video-01/frames/frame.png' }
    assert.deepEqual(imported.workbenchOrigin, expected)
    const result = readManifest(dir).tasks[0].stages.find((stage) => stage.id === 'layers').results[0]
    assert.deepEqual(result.workbenchOrigin, expected)
    assert.deepEqual(result.params.workbenchOrigin, undefined)
    const disk = JSON.parse(fs.readFileSync(path.join(dir, imported.dir, 'result.json'), 'utf8'))
    assert.deepEqual(disk.workbenchOrigin, expected)
    fs.rmSync(src)
    assert.equal(fs.existsSync(path.join(dir, imported.file)), true)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('asset_import 从 workbench 导入：asset/version.source.workbench 记录结构化来源', () => {
  const dir = makeWorkspace()
  try {
    const src = path.join(dir, 'workbench', 'sessions', 'sid-1', 'scratch', 'frame.png')
    fs.mkdirSync(path.dirname(src), { recursive: true })
    fs.writeFileSync(src, PNG_1X1)
    const imported = importAsset(dir, src, { name: 'frame', source: { kind: 'import' } })
    assert.equal(imported.created, true)
    const expected = { kind: 'session', sessionKey: 'sid-1', relative: 'workbench/sessions/sid-1/scratch/frame.png' }
    assert.deepEqual(imported.asset.source.workbench, expected)
    assert.deepEqual(imported.version.source.workbench, expected)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
