import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { registerCapability } from '../lib/core/capabilities.js'
import { listAssets } from '../lib/core/assets.js'
import { runSpriteImportCapability, readSpriteImportLedger } from '../lib/domain/sprite-import-runner.js'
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

function makeCanonicalBundle(root) {
  const dir = path.join(root, 'bundle')
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'frames/f0.png'), makePng(2, 2))
  fs.writeFileSync(path.join(dir, 'frames/f1.png'), makePng(2, 2, [20, 120, 200, 255]))
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name: '原始', sourceKey: 'test:source', canvas: { w: 2, h: 2 }, fps: 12, loop: true, anchor: { x: 1, y: 1 },
    frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
  }))
  return dir
}

function makeWorkspace(root) {
  const ws = path.join(root, 'ws')
  fs.mkdirSync(path.join(ws, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true })
  fs.writeFileSync(path.join(ws, 'scripts/fake-import.mjs'), [
    "import fs from 'node:fs'",
    "import path from 'node:path'",
    "const argv = process.argv.slice(2)",
    "const at = (name) => argv[argv.indexOf(name) + 1]",
    "const input = at('--in')",
    "const out = at('--out')",
    "const params = JSON.parse(at('--params') || '{}')",
    "const bundleDir = path.join(out, 'out-one')",
    "fs.cpSync(input, bundleDir, { recursive: true })",
    "console.log(JSON.stringify({ ok: true, outputs: [{ bundleDir: 'out-one', name: '通过能力 ' + params.tag, sourceKey: 'test:via-capability' }] }))",
  ].join('\n'))
  registerCapability(ws, 'fake-sprite-import', { kind: 'sprite-import', label: '假精灵导入', script: './scripts/fake-import.mjs' })
  return ws
}

test('sprite-import 能力：脚本产出规范包 → 校验 → 导入 → 写导入记录', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-cap-'))
  try {
    const ws = makeWorkspace(root)
    const bundle = makeCanonicalBundle(root)
    const { record } = await runSpriteImportCapability({ workspaceDir: ws, capability: 'fake-sprite-import', input: bundle, params: { tag: '测试' } })
    assert.equal(record.capability, 'fake-sprite-import')
    assert.match(record.scriptSha256, /^[0-9a-f]{64}$/)
    assert.match(record.inputDigest, /^sha256:[0-9a-f]{64}$/)
    assert.equal(record.params.tag, '测试')
    assert.equal(record.outputs.length, 1)
    assert.equal(record.outputs[0].name, '通过能力 测试')
    assert.equal(record.outputs[0].frameCount, 2)
    assert.equal(listAssets(ws, { assetType: 'sprite' }).length, 1)
    assert.equal(readSpriteImportLedger(ws).imports.length, 1)
    const asset = listAssets(ws, { assetType: 'sprite' })[0]
    assert.equal(asset.sourceKey, 'test:via-capability')
    assert.equal(asset.versions[0].provenance.capability, 'fake-sprite-import')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('sprite-import 能力：kind 不对或输出无效时不写资产', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-cap-bad-'))
  try {
    const ws = makeWorkspace(root)
    const bundle = makeCanonicalBundle(root)
    registerCapability(ws, 'fake-layer', { script: './scripts/fake-import.mjs' })
    await assert.rejects(() => runSpriteImportCapability({ workspaceDir: ws, capability: 'fake-layer', input: bundle }), /kind-mismatch|不是 sprite-import/)
    assert.equal(listAssets(ws, { assetType: 'sprite' }).length, 0)

    fs.writeFileSync(path.join(ws, 'scripts/bad-import.mjs'), "console.log(JSON.stringify({ok:true,outputs:[{bundleDir:'../outside'}]}))")
    registerCapability(ws, 'bad-sprite-import', { kind: 'sprite-import', script: './scripts/bad-import.mjs' })
    await assert.rejects(() => runSpriteImportCapability({ workspaceDir: ws, capability: 'bad-sprite-import', input: bundle }), /输出无效/)
    assert.equal(listAssets(ws, { assetType: 'sprite' }).length, 0)
    assert.equal(readSpriteImportLedger(ws).imports.length, 0)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
