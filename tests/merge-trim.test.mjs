import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { setRunner } from '../lib/domain/exec.js'
import { mergeLayers } from '../lib/domain/derive.js'
import { getTask } from '../lib/core/workspace.js'

function makePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-merge-trim-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  fs.writeFileSync(path.join(dir, '.assetstudio', 'capabilities.json'), JSON.stringify({
    schemaVersion: 1, capabilities: { merge: { use: 'plugin-default' }, trim: { use: 'plugin-default' } },
  }, null, 2))
  const roundDir = path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001')
  fs.mkdirSync(roundDir, { recursive: true })
  fs.writeFileSync(path.join(roundDir, 'layer_00.png'), makePng(40, 20))
  fs.writeFileSync(path.join(roundDir, 'layer_01.png'), makePng(40, 20))
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-merge-trim', name: 'merge-trim', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'merge trim', canvas: { w: 100, h: 80 }, keeps: [], decisions: [], inputs: [],
      stages: [
        { id: 'input', status: 'pending', results: [] },
        { id: 'layers', status: 'pending', results: [{
          id: 'sr-0001', status: 'done', createdBy: 'agent', dir: 'tasks/t-001/layers/sr-0001',
          layers: [
            { index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png' },
            { index: 1, path: 'tasks/t-001/layers/sr-0001/layer_01.png' },
          ],
        }] },
        { id: 'export', status: 'pending', results: [] },
        { id: 'deliver', status: 'pending', results: [] },
      ],
    }],
  }, null, 2))
  return dir
}

test('B-26：mergeLayers 传 workspaceDir 给 trimLayerFile，产物带 trim', async () => {
  const dir = makeWorkspace()
  const calls = []
  setRunner({
    async run(_bin, argv) {
      calls.push(String(argv[0] || ''))
      if (String(argv[0] || '').endsWith('merge_layers.py')) {
        const out = argv[argv.indexOf('--out') + 1]
        fs.mkdirSync(path.dirname(out), { recursive: true })
        fs.writeFileSync(out, 'merged-bytes')
        return { ok: true, stdout: '', stderr: '', error: null, parsed: { ok: true, w: 100, h: 80, sha256: 'merged-sha' } }
      }
      if (String(argv[0] || '').endsWith('trim_layer.py')) {
        return { ok: true, stdout: '', stderr: '', error: null, parsed: { ok: true, bbox: { x: 1, y: 2, w: 50, h: 60 }, size: { w: 50, h: 60 } } }
      }
      return { ok: false, stdout: '', stderr: '', error: 'unexpected script', parsed: null }
    },
    runNode: async () => ({ ok: true, stdout: '', stderr: '', error: null }),
    paths: () => ({}),
  })
  try {
    const result = await mergeLayers({
      workspaceDir: dir, task: getTask(dir, 't-001'),
      layers: [{ resultId: 'sr-0001', index: 0 }, { resultId: 'sr-0001', index: 1 }],
      name: 'trim check', cfg: { python: 'fake-python' },
    })
    assert.ok(calls.some((file) => file.endsWith('trim_layer.py')))
    const task = getTask(dir, 't-001')
    const round = task.stages.find((stage) => stage.id === 'layers').results.find((item) => item.id === result.resultId)
    assert.deepEqual(round.layers[0].trim, { x: 1, y: 2, w: 50, h: 60 })
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
