/**
 * 导入图层：按图片**原始尺寸**摆放（不放大、不缩小、居中），超出画布的部分导出时裁切。
 *
 * 之前的 bug：导入层没有 trim/尺寸 → keep 回落到整画布 bbox → export 把图 resize 到画布尺寸（比例被拉坏）。
 * 这里直接拿真图尺寸算 trim，并用真实 PNG 字节验证（不是 mock 尺寸）。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'

import { importImageLayer } from '../lib/domain/import-layer.js'
import { getTask, readManifest } from '../lib/core/workspace.js'

/** 生成一张纯色 PNG（任意尺寸），用来验证"按原始尺寸导入"。 */
function makePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x += 1) {
      const i = y * (w * 3 + 1) + 1 + x * 3
      raw[i] = 200; raw[i + 1] = 120; raw[i + 2] = 60
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

function makeWorkspace(canvas) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-import-size-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-size', name: 'size', git: { enabled: false },
    tasks: [{ id: 't-001', title: 't', canvas, stages: [{ id: 'layers', status: 'pending', results: [] }], keeps: [] }],
  }, null, 2))
  return dir
}

test('小图：默认 (0,0)，原始尺寸不放大', async () => {
  const dir = makeWorkspace({ w: 1536, h: 1024 })
  const img = path.join(dir, 'small.png')
  fs.writeFileSync(img, makePng(512, 512))
  const task = getTask(dir, 't-001')
  const out = await importImageLayer({ workspaceDir: dir, task, source: { path: img } })
  assert.deepEqual(out.layer.trim, { x: 0, y: 0, w: 512, h: 512 })
  assert.equal(out.layer.width, 512)
  assert.equal(out.layer.height, 512)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('宽图：默认 (0,0)，超出画布的部分留待导出裁切', async () => {
  const dir = makeWorkspace({ w: 1536, h: 1024 })
  const img = path.join(dir, 'wide.png')
  fs.writeFileSync(img, makePng(2048, 1024))
  const task = getTask(dir, 't-001')
  const out = await importImageLayer({ workspaceDir: dir, task, source: { path: img } })
  assert.deepEqual(out.layer.trim, { x: 0, y: 0, w: 2048, h: 1024 })
  fs.rmSync(dir, { recursive: true, force: true })
})

test('导入层的层路径是工作区相对（面板 dirty/导出都靠它）', async () => {
  const dir = makeWorkspace({ w: 100, h: 100 })
  const img = path.join(dir, 'a.png')
  fs.writeFileSync(img, makePng(20, 10))
  const task = getTask(dir, 't-001')
  const out = await importImageLayer({ workspaceDir: dir, task, source: { path: img } })
  const manifest = readManifest(dir)
  const layersStage = manifest.tasks[0].stages.find((stage) => stage.id === 'layers')
  const lay = layersStage.results[0].layers[0]
  assert.equal(lay.path, out.file)
  assert.equal(lay.trim.x, 0)
  assert.equal(lay.trim.y, 0)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('显式 place=center 才居中（接口，不是隐式策略）', async () => {
  const dir = makeWorkspace({ w: 1536, h: 1024 })
  const img = path.join(dir, 'small.png')
  fs.writeFileSync(img, makePng(512, 512))
  const task = getTask(dir, 't-001')
  const out = await importImageLayer({ workspaceDir: dir, task, source: { path: img }, place: 'center' })
  assert.deepEqual(out.layer.trim, { x: 512, y: 256, w: 512, h: 512 })
  fs.rmSync(dir, { recursive: true, force: true })
})
