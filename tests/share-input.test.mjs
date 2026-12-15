import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { addInputFromLayer, readManifest } from '../lib/core/workspace.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-share-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  const layerDir = path.join(dir, 'tasks/t-001/layers/sr-0001')
  fs.mkdirSync(layerDir, { recursive: true })
  fs.writeFileSync(path.join(layerDir, 'layer_00.png'), PNG)
  fs.writeFileSync(path.join(dir, 'tasks/t-001/layers/sr-0001/result.json'), '{}')
  fs.writeFileSync(path.join(dir, '.assetstudio/workspace.json'), JSON.stringify({
    schemaVersion: 9,
    revision: 1,
    workspaceId: 'ws-share',
    name: 'share',
    git: { enabled: false },
    tasks: [
      {
        id: 't-001', title: 'source', canvas: { w: 10, h: 10 }, keeps: [], inputs: [], decisions: [],
        stages: [{ id: 'layers', status: 'done', results: [{ id: 'sr-0001', dir: 'tasks/t-001/layers/sr-0001', layers: [{ index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png', trim: { x: 1, y: 2, w: 1, h: 1 } }] }] }],
      },
      {
        id: 't-002', title: 'target', canvas: { w: 20, h: 20 }, keeps: [], inputs: [], decisions: [],
        stages: [{ id: 'layers', status: 'pending', results: [] }],
      },
    ],
  }, null, 2))
  return dir
}

test('跨任务层复制只带文件与来源，不带 bbox；同 sha 复用', () => {
  const dir = makeWorkspace()
  try {
    const first = addInputFromLayer(dir, 't-002', { taskId: 't-001', resultId: 'sr-0001', index: 0 })
    assert.equal(first.created, true)
    assert.equal(first.input.id, 'in-1')
    assert.equal(first.input.path, 'assets/as-0001/v1.png')
    assert.equal(first.input.assetId, 'as-0001')
    assert.equal(first.input.source.taskId, 't-001')
    assert.equal(first.input.source.resultId, 'sr-0001')
    assert.equal(first.input.source.index, 0)
    assert.equal(first.input.source.sha256, first.input.sha256)
    assert.equal(Object.prototype.hasOwnProperty.call(first.input, 'bbox'), false)

    const second = addInputFromLayer(dir, 't-002', { taskId: 't-001', resultId: 'sr-0001', index: 0 })
    assert.equal(second.created, false)
    assert.equal(second.input.id, 'in-1')

    const manifest = readManifest(dir)
    assert.equal(manifest.tasks.find((task) => task.id === 't-002').inputs.length, 1)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
