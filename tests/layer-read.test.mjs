import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { getConfig } from '../lib/core/store.js'
import { getTask, updateTask } from '../lib/core/workspace.js'
import { importImageLayer } from '../lib/domain/import-layer.js'
import { layerRead, renderLayerRead } from '../lib/domain/layer-read.js'
import { runLayerReview, renderLayerReviewText } from '../lib/domain/layer-review.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

function makePng(w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * (w * 4 + 1) + 1 + x * 4
    raw[i] = 30; raw[i + 1] = 120; raw[i + 2] = 210; raw[i + 3] = 255
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

test('layer_get outline / round / item / diff + layer_review', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-layer-read-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-layer-read', name: 'layer-read-test', git: { enabled: false }, stages: ['input', 'layers', 'export', 'deliver'],
      tasks: [{ id: 't-001', title: '图层读面', canvas: { w: 32, h: 24 }, stages: [{ id: 'input', status: 'done', results: [] }, { id: 'layers', status: 'pending', results: [] }, { id: 'export', status: 'pending', results: [] }, { id: 'deliver', status: 'pending', results: [] }], keeps: [], inputs: [] }],
    }))
    const a = path.join(dir, 'a.png'); fs.writeFileSync(a, makePng(4, 4))
    const b = path.join(dir, 'b.png'); fs.writeFileSync(b, makePng(6, 4))
    let task = getTask(dir, 't-001')
    const first = await importImageLayer({ workspaceDir: dir, task, source: { path: a }, name: '第一层' })
    task = getTask(dir, 't-001')
    updateTask(dir, 't-001', { keeps: [{ resultId: first.resultId, index: 0, name: '第一层', bbox: { x: 0, y: 0, w: 4, h: 4 } }] })
    task = getTask(dir, 't-001')
    let r = await importImageLayer({ workspaceDir: dir, task, source: { path: b }, name: '第二层' })
    task = getTask(dir, 't-001')
    const outline = layerRead(task, dir)
    assert.equal(outline.roundCount, 2); assert.equal(outline.keptCount, 1); assert.equal(outline.rounds.length, 2)
    assert.match(renderLayerRead(outline), /图层轮次/)
    assert.equal(outline.rounds[0].id, first.resultId); assert.equal(outline.rounds[1].id, r.resultId)

    const round = layerRead(task, dir, { detail: 'round', resultId: r.resultId })
    assert.equal(round.layers.length, 1); assert.equal(round.layers[0].width, 6); assert.equal(round.layers[0].exists, true)
    const one = layerRead(task, dir, { detail: 'item', resultId: r.resultId, index: 0 })
    assert.equal(one.layer.index, 0); assert.equal(one.layer.width, 6); assert.ok(one.layer.sha256)
    assert.match(renderLayerRead(one), /图层单层/)

    const diff = layerRead(task, dir, { detail: 'diff', from: first.resultId, to: r.resultId })
    assert.equal(diff.diff.added.length, 0); assert.equal(diff.diff.removed.length, 0)
    assert.equal(diff.diff.changed.length, 1); assert.ok(diff.diff.changed[0].changes.includes('sha256'))
    assert.match(renderLayerRead(diff), /diff sr-0001 → sr-0002/)

    const review = await runLayerReview({ workspaceDir: dir, task, cfg: { python: PYTHON }, resultId: r.resultId, cols: 1, tileWidth: 128, force: true })
    assert.ok(fs.existsSync(review.sheetPath)); assert.equal(review.facts.layerCount, 1)
    assert.equal(review.facts.missingLayers.length, 0); assert.ok(review.facts.alphaCoverage.avg > 0)
    assert.match(renderLayerReviewText(review), /图层评审/)
    assert.ok(review.audit && review.audit.level)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
