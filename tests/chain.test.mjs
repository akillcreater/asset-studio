/**
 * Golden path（临时工作区，跳过引擎）：
 *   导入 → 保留 → 确认 → 模拟一次导出 → 签收 → 发布
 *
 * 这不是"再测一遍函数"，而是把这一轮踩过的坑钉成回归：
 *   - 导入层必须有真实尺寸/trim（否则导出拉伸）
 *   - deliver 前置必须认确认态
 *   - publish 要写进任务模型（task.publishes），面板不再扫目录
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'

import { importImageLayer } from '../lib/domain/import-layer.js'
import { setKeep, setTaskCanvas } from '../lib/domain/tasks.js'
import { confirmStack, digestOfStack, isConfirmed } from '../lib/domain/confirm.js'
import { runDeliver } from '../lib/domain/deliver.js'
import { runPublish } from '../lib/domain/publish.js'
import { addStageResult, getTask, hashFile, readManifest, updateTask } from '../lib/core/workspace.js'
import { listZipEntries } from '../lib/core/zip.js'
import { readAssetIndex } from '../lib/core/assets.js'

function makePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x += 1) {
      const i = y * (w * 3 + 1) + 1 + x * 3
      raw[i] = 180; raw[i + 1] = 90; raw[i + 2] = 60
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

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-chain-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-chain', name: 'chain', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'chain', canvas: { w: 100, h: 100 }, keeps: [], inputs: [], decisions: [],
      stages: [
        { id: 'layers', status: 'pending', results: [] },
        { id: 'export', status: 'pending', results: [] },
        { id: 'deliver', status: 'pending', results: [] },
      ],
    }],
  }, null, 2))
  const img = path.join(dir, 'source.png')
  fs.writeFileSync(img, makePng(40, 20))
  return { dir, img }
}

test('golden path：导入 → 保留 → 确认 → 导出 → 签收 → 发布', async () => {
  const { dir, img } = makeWorkspace()
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-chain-out-'))

  // 1) 导入：真实尺寸 + 默认 (0,0)
  let task = getTask(dir, 't-001')
  const imported = await importImageLayer({ workspaceDir: dir, task, source: { path: img }, name: '猫' })
  const importedLayer = readManifest(dir).tasks[0].stages.find((s) => s.id === 'layers').results[0].layers[0]
  assert.deepEqual(importedLayer.trim, { x: 0, y: 0, w: 40, h: 20 })

  // 2) 保留：单层默认居中（尺寸来自文件，不拉伸）
  task = getTask(dir, 't-001')
  setKeep({ workspaceDir: dir, task, resultId: imported.resultId, index: 0, on: true, by: 'test' })
  task = getTask(dir, 't-001')
  assert.deepEqual(task.keeps[0].bbox, { x: 30, y: 40, w: 40, h: 20 })

  // 3) 确认
  const confirmed = await confirmStack({ workspaceDir: dir, task, note: 'golden path', by: 'test' })
  task = getTask(dir, 't-001')
  assert.equal(confirmed.decision.digest, digestOfStack(task, dir))
  const autoAssets = readAssetIndex(dir)
  assert.equal(autoAssets.assets.length, 1)
  assert.equal(autoAssets.assets[0].status, 'draft')
  assert.equal(autoAssets.assets[0].alias, '')

  // 4) 模拟一次导出（引擎已由 engine-probe 覆盖，这里只验证模型与后续链路）
  const exportRel = 'tasks/t-001/export/sr-0002'
  const exportAbs = path.join(dir, exportRel)
  fs.mkdirSync(path.join(exportAbs, 'export', 'layers'), { recursive: true })
  const layerFile = path.join(exportAbs, 'export', 'layers', 'layer_00.png')
  fs.writeFileSync(layerFile, makePng(40, 20))
  fs.writeFileSync(path.join(exportAbs, 'export', 'manifest.json'), '{"app":"asset-studio"}')
  addStageResult(dir, 't-001', 'export', {
    id: 'sr-0002', createdBy: 'test', status: 'done', dir: exportRel,
    files: [{ path: exportRel + '/export/layers/layer_00.png' }],
    keepsDigest: digestOfStack(getTask(dir, 't-001'), dir),
    formats: 'png',
  })

  // 5) 签收
  task = getTask(dir, 't-001')
  const delivered = await runDeliver({ workspaceDir: dir, task, note: 'ok', by: 'test' })
  const deliverDoc = JSON.parse(fs.readFileSync(path.join(dir, delivered.dir, 'deliver.json'), 'utf8'))
  assert.equal(deliverDoc.exportId, 'sr-0002')
  assert.equal(deliverDoc.files.length, 2)
  assert.equal(Object.prototype.hasOwnProperty.call(deliverDoc, 'review'), false)
  assert.equal(deliverDoc.confirmation.decisionId, confirmed.decision.id)
  assert.equal(deliverDoc.confirmation.digest, confirmed.decision.digest)
  assert.equal(deliverDoc.confirmation.by, 'test')
  assert.equal(deliverDoc.confirmation.note, 'golden path')

  // 6) 发布：zip 内含导出与交付单，并写进任务模型
  task = getTask(dir, 't-001')
  const published = await runPublish({ workspaceDir: dir, task, dir: out, name: 'chain' })
  assert.equal(fs.existsSync(published.zip), true)
  const entries = listZipEntries(fs.readFileSync(published.zip))
  assert.ok(entries.includes('chain/export/layers/layer_00.png'))
  assert.ok(entries.includes('chain/deliver.json'))

  const finalTask = getTask(dir, 't-001')
  assert.equal((finalTask.publishes || []).length, 1)
  assert.equal(finalTask.publishes[0].zipSha256, hashFile(published.zip))
  assert.equal(fs.existsSync(path.join(dir, published.dir, 'publish.json')), true)

  // 发布不改层栈：确认仍然有效
  const manifest = readManifest(dir)
  assert.equal(manifest.tasks[0].keeps.length, 1)

  fs.rmSync(dir, { recursive: true, force: true })
  fs.rmSync(out, { recursive: true, force: true })
})

test('调整画布：旧确认失效，运行中禁止', async () => {
  const { dir, img } = makeWorkspace()
  try {
    const imported = await importImageLayer({ workspaceDir: dir, task: getTask(dir, 't-001'), source: { path: img }, name: '画布测试' })
    let task = getTask(dir, 't-001')
    setKeep({ workspaceDir: dir, task, resultId: imported.resultId, index: 0, on: true, by: 'test' })
    task = getTask(dir, 't-001')
    await confirmStack({ workspaceDir: dir, task, note: 'canvas test', by: 'test' })
    task = getTask(dir, 't-001')
    assert.equal(isConfirmed(task, dir).confirmed, true)
    const changed = setTaskCanvas({ workspaceDir: dir, task, canvas: { w: 200, h: 120 } })
    assert.equal(changed.changed, true)
    task = getTask(dir, 't-001')
    assert.equal(isConfirmed(task, dir).confirmed, false)
    updateTask(dir, 't-001', { stages: task.stages.map((stage, index) => index === 0 ? { ...stage, status: 'running' } : stage) })
    task = getTask(dir, 't-001')
    assert.throws(() => setTaskCanvas({ workspaceDir: dir, task, canvas: { w: 100, h: 100 } }), /运行中/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
