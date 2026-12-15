import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { updateAsset } from '../lib/core/assets.js'
import { registerCapability } from '../lib/core/capabilities.js'
import { importSpriteBundle } from '../lib/core/sprite-assets.js'
import { runSpriteExportCapability, readSpriteExportLedger } from '../lib/domain/sprite-export-runner.js'
import '../lib/io/engine.js'

function makePng(w, h, color = [255, 70, 40, 255]) {
  const row = Buffer.alloc(w * 4 + 1)
  row[0] = 0
  for (let x = 0; x < w; x += 1) for (let c = 0; c < 4; c += 1) row[1 + x * 4 + c] = color[c]
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

function makeWorkspaceWithSprite(root) {
  const ws = path.join(root, 'ws')
  fs.mkdirSync(path.join(ws, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true })
  const bundle = path.join(root, 'bundle')
  fs.mkdirSync(path.join(bundle, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(bundle, 'frames/f0.png'), makePng(2, 2))
  fs.writeFileSync(path.join(bundle, 'frames/f1.png'), makePng(2, 2, [20, 120, 200, 255]))
  fs.writeFileSync(path.join(bundle, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name: '导出测试', sourceKey: 'test:export-source', canvas: { w: 2, h: 2 }, fps: 12, loop: true, anchor: { x: 1, y: 1 },
    frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
  }))
  const imported = importSpriteBundle(ws, bundle)
  fs.writeFileSync(path.join(ws, 'scripts/fake-export.mjs'), [
    "import fs from 'node:fs'",
    "import path from 'node:path'",
    "const argv = process.argv.slice(2)",
    "const at = (name) => argv[argv.indexOf(name) + 1]",
    "const input = at('--in')",
    "const out = at('--out')",
    "const params = JSON.parse(at('--params') || '{}')",
    "const manifest = JSON.parse(fs.readFileSync(path.join(input, 'manifest.json'), 'utf8'))",
    "fs.copyFileSync(path.join(input, 'frames/frame_000.png'), path.join(out, 'sheet.png'))",
    "fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ name: manifest.name, count: manifest.frames.length, fps: manifest.fps, tag: params.tag || '' }))",
    "console.log(JSON.stringify({ ok: true, files: ['sheet.png', { path: 'meta.json' }] }))",
  ].join('\n'))
  registerCapability(ws, 'fake-sprite-export', { kind: 'sprite-export', script: './scripts/fake-export.mjs', label: '假精灵导出' })
  return { ws, imported }
}

test('sprite-export 能力：只读快照 → 脚本输出 → sprite-exports 落盘 + 导出记录', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-export-'))
  try {
    const { ws, imported } = makeWorkspaceWithSprite(root)
    updateAsset(ws, imported.asset.id, { status: 'approved' })
    const { record, exportDir } = await runSpriteExportCapability({
      workspaceDir: ws, capability: 'fake-sprite-export', assetId: imported.asset.id, params: { tag: 'x' },
    })
    assert.equal(record.assetId, imported.asset.id)
    assert.equal(record.assetVersion, 1)
    assert.equal(record.sourceDigest, imported.version.digest)
    assert.equal(record.files.length, 2)
    assert.equal(fs.existsSync(path.join(exportDir, 'sheet.png')), true)
    assert.equal(JSON.parse(fs.readFileSync(path.join(exportDir, 'meta.json'), 'utf8')).count, 2)
    assert.equal(JSON.parse(fs.readFileSync(path.join(exportDir, 'meta.json'), 'utf8')).tag, 'x')
    assert.equal(readSpriteExportLedger(ws).exports.length, 1)
    assert.equal(readSpriteExportLedger(ws).exports[0].id, 'spex-0001')
    assert.match(record.scriptSha256, /^[0-9a-f]{64}$/)
    assert.equal(fs.existsSync(path.join(exportDir, 'export.json')), true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('sprite-export：未确认精灵拒绝导出；越界输出拒绝', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-export-bad-'))
  try {
    const { ws, imported } = makeWorkspaceWithSprite(root)
    await assert.rejects(() => runSpriteExportCapability({ workspaceDir: ws, capability: 'fake-sprite-export', assetId: imported.asset.id }), /尚未确认/)
    updateAsset(ws, imported.asset.id, { status: 'approved' })
    fs.writeFileSync(path.join(ws, 'scripts/bad-export.mjs'), "console.log(JSON.stringify({ok:true,files:['../outside.txt']}))")
    registerCapability(ws, 'bad-sprite-export', { kind: 'sprite-export', script: './scripts/bad-export.mjs' })
    await assert.rejects(() => runSpriteExportCapability({ workspaceDir: ws, capability: 'bad-sprite-export', assetId: imported.asset.id }), /必须在 --out 目录内/)
    assert.equal(readSpriteExportLedger(ws).exports.length, 0)
    assert.equal(fs.existsSync(path.join(ws, 'sprite-exports')), false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
