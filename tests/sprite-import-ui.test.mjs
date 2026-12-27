import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { registerCapability } from '../lib/core/capabilities.js'
import { listAssets } from '../lib/core/assets.js'
import { createAssetOps } from '../lib/io/routes/assets.js'
import '../lib/io/engine.js'

const read = (rel) => fs.readFileSync(path.resolve('client/src', rel), 'utf8')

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
  fs.writeFileSync(path.join(ws, '.assetstudio/workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-b36', name: 'b36', git: { enabled: false }, tasks: [] }))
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
    "console.log(JSON.stringify({ ok: true, outputs: [{ bundleDir: 'out-one', name: '能力导入 ' + params.tag, sourceKey: 'test:via-b36' }] }))",
  ].join('\n'))
  registerCapability(ws, 'fake-sprite-import', {
    kind: 'sprite-import', label: '假精灵导入', script: './scripts/fake-import.mjs',
    paramsHint: { tag: '测试标签', quality: '可选' },
  })
  registerCapability(ws, 'not-a-sprite-import', { kind: 'layer-op', label: '不该列出', script: './scripts/fake-import.mjs' })
  return ws
}

function makeOps(ws) {
  const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } })
  return createAssetOps({ sessionOf: () => 's-b36', readPointer: () => ({ path: ws }), json, commitWorkspace: async () => ({ ok: true, message: 'stub-commit' }) })
}

test('B-36 asset list 暴露已注册 sprite-import 能力 + paramsHint，过滤其它 kind', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-b36-list-'))
  try {
    const ws = makeWorkspace(root)
    const ops = makeOps(ws)
    assert.equal(typeof ops.asset, 'function')
    const res = await ops.assets({ request: new Request('http://local/assets'), url: new URL('http://local/assets'), body: { session: 's-b36', assetType: 'sprite' } })
    const body = await res.json()
    assert.equal(res.status, 200, JSON.stringify(body))
    assert.deepEqual(body.spriteImportCapabilities, [{
      name: 'fake-sprite-import', label: '假精灵导入', scope: 'workspace',
      paramsHint: { tag: '测试标签', quality: '可选' }, scriptName: 'fake-import.mjs',
    }])
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('B-36 spriteimportcap route：能力脚本跑通 → 记录 → 导入 asset，params 必须对象', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-b36-run-'))
  try {
    const ws = makeWorkspace(root)
    const bundle = makeCanonicalBundle(root)
    const ops = makeOps(ws)
    const req = new Request('http://local/asset', { method: 'POST' })
    const bad = await ops.asset({ request: req, url: new URL('http://local/asset'), body: { session: 's-b36', action: 'spriteimportcap', capability: 'fake-sprite-import', input: bundle, params: [] } })
    assert.equal(bad.status, 400)
    assert.match((await bad.json()).error, /params 必须是 JSON 对象/)
    const res = await ops.asset({
      request: req, url: new URL('http://local/asset'),
      body: { session: 's-b36', action: 'spriteimportcap', capability: 'fake-sprite-import', input: bundle, params: { tag: 'B36' } },
    })
    const body = await res.json()
    assert.equal(res.status, 200, JSON.stringify(body))
    assert.equal(body.ok, true)
    assert.equal(body.record.capability, 'fake-sprite-import')
    assert.equal(body.record.params.tag, 'B36')
    assert.equal(body.record.outputs.length, 1)
    assert.equal(body.record.outputs[0].versionCreated, true)
    assert.equal(body.record.outputs[0].frameCount, 2)
    assert.equal(listAssets(ws, { assetType: 'sprite' }).length, 1)
    assert.ok(body.record.outputs[0].assetId)
    assert.equal(body.commit, 'stub-commit')
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('B-36 UI 接线：共享弹窗 + NewTask/AssetLibrary 入口 + Panel 加载/选中', () => {
  const dialog = read('views/SpriteImportCapabilityDialog.js')
  assert.match(dialog, /export function SpriteImportCapabilityDialog/)
  assert.match(dialog, /'data-probe': 'sprite-import-capability-dialog'/)
  assert.match(dialog, /'data-probe': 'sprite-import-capability-run'/)
  assert.match(dialog, /spriteimportcap/)
  assert.match(dialog, /JSON\.parse\(paramsText\)/)
  assert.match(dialog, /paramsHint/)
  const newTask = read('views/NewTaskDialog.js')
  assert.match(newTask, /'data-probe': 'new-task-sprite-import-capability'/)
  assert.match(newTask, /spriteImportCapabilities/)
  assert.match(newTask, /SpriteImportCapabilityDialog/)
  assert.match(newTask, /return \[h\(Modal,/)
  assert.match(newTask, /\]\),\s*h\(SpriteImportCapabilityDialog/, '子弹窗必须是父 Modal 的兄弟节点；嵌在 children 里会被 modalStack 的 display:none 一起隐藏')
  assert.match(newTask, /afterSpriteCapabilityImport/)
  assert.match(newTask, /props\.api\.post\('assets', \{ session: props\.session, assetType: 'sprite' \}\)/)
  const panel = read('containers/Panel.js')
  assert.match(panel, /api, session, spriteAssets, spriteAssetId: spriteAssetId, deliverableKind: newKind/)
  assert.match(panel, /onSpriteCapabilityImported: async \(\) => \{ await loadSpriteAssets\(\) \}/)
  const lib = read('views/AssetLibrary.js')
  assert.match(lib, /'data-probe': 'asset-import-sprite-capability'/)
  assert.match(lib, /SpriteImportCapabilityDialog/)
})
