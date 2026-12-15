import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { archiveAsset, importAsset, addAssetVersion } from '../lib/core/assets.js'
import { addAssetInput, addInput, readManifest } from '../lib/core/workspace.js'
import { snapshotRoundInputs } from '../lib/core/round-inputs.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-input-refs-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'refs'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'external.png'), PNG)
  fs.writeFileSync(path.join(dir, '.assetstudio/workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-input-refs', name: 'input-refs', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'one', canvas: { w: 1, h: 1 }, keeps: [], inputs: [], reference: null,
      decisions: [], stages: [{ id: 'layers', results: [] }],
    }],
  }, null, 2))
  return dir
}

test('输入池引用资产并 pin 版本；轮次快照复制文件', () => {
  const dir = makeWorkspace()
  try {
    const imported = importAsset(dir, path.join(dir, 'external.png'), { alias: '角色', role: 'character' })
    const added = addAssetInput(dir, 't-001', imported.asset.id, { version: imported.version.version, role: 'ref' })
    assert.equal(added.created, true)
    assert.equal(added.input.assetId, imported.asset.id)
    assert.equal(added.input.assetVersion, 1)
    assert.equal(added.input.mode, 'reference')
    assert.equal(added.input.path, imported.version.file)

    const again = addAssetInput(dir, 't-001', imported.asset.id, { version: 1 })
    assert.equal(again.created, false)
    assert.equal(again.input.id, added.input.id)

    const v2File = path.join(dir, 'v2.png')
    fs.writeFileSync(v2File, Buffer.concat([PNG, Buffer.from('v2')]))
    const v2 = addAssetVersion(dir, imported.asset.id, v2File)
    const pinned = addAssetInput(dir, 't-001', imported.asset.id, { version: 1 })
    assert.equal(pinned.created, false)
    const latest = addAssetInput(dir, 't-001', imported.asset.id, { version: v2.version.version })
    assert.equal(latest.created, true)
    assert.equal(latest.input.assetVersion, 2)

    const snapshot = snapshotRoundInputs(dir, 't-001', 'sr-0001', [latest.input])
    assert.equal(snapshot.length, 1)
    assert.equal(snapshot[0].assetId, imported.asset.id)
    assert.equal(snapshot[0].assetVersion, 2)
    assert.equal(fs.existsSync(path.join(dir, snapshot[0].snapshot)), true)
    assert.equal(fs.readFileSync(path.join(dir, snapshot[0].snapshot)).equals(fs.readFileSync(v2File)), true)

    // 兼容路径：外部文件先入资产池，再变成输入引用
    const legacy = addInput(dir, 't-001', path.join(dir, 'external.png'), { name: '兼容图' })
    assert.equal(legacy.created, false)
    assert.equal(legacy.input.assetId, imported.asset.id)

    const manifest = readManifest(dir)
    assert.equal(manifest.tasks[0].inputs.every((input) => Boolean(input.assetId && input.assetVersion)), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('弃用资产不能新增输入引用', () => {
  const dir = makeWorkspace()
  try {
    const imported = importAsset(dir, path.join(dir, 'external.png'), { alias: '弃用测试' })
    archiveAsset(dir, imported.asset.id)
    assert.throws(() => addAssetInput(dir, 't-001', imported.asset.id, { version: 1 }), /已弃用/)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
