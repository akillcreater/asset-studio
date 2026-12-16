import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { addAssetVersion, archiveAsset, getAsset, importAsset, listAssets, registerAssetFromLayer, updateAsset } from '../lib/core/assets.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-assets-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'tasks/t-001/layers/sr-0001'), { recursive: true })
  const layer = path.join(dir, 'tasks/t-001/layers/sr-0001/layer_00.png')
  fs.writeFileSync(layer, Buffer.concat([PNG, Buffer.from('layer')]))
  fs.writeFileSync(path.join(dir, 'source.png'), PNG)
  fs.writeFileSync(path.join(dir, '.assetstudio/workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-assets', name: 'assets', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'one', canvas: { w: 1, h: 1 }, keeps: [], reference: null,
      inputs: [{ id: 'in-1', assetId: 'as-0001', assetVersion: 1, mode: 'reference', path: 'assets/as-0001/v1.png', sha256: '', removedAt: null }],
      decisions: [], stages: [{ id: 'layers', results: [{ id: 'sr-0001', dir: 'tasks/t-001/layers/sr-0001', layers: [{ index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png' }] }] }],
    }],
  }, null, 2))
  return dir
}

test('资产池：导入去重、层登记、版本、更新、列表、使用方', () => {
  const dir = makeWorkspace()
  try {
    const first = importAsset(dir, path.join(dir, 'source.png'), { alias: '角色-正面', role: 'character', tags: ['角色'] })
    assert.equal(first.created, true)
    assert.equal(first.asset.id, 'as-0001')
    assert.equal(first.asset.versions[0].sha256.length, 64)
    assert.equal(fs.existsSync(path.join(dir, first.asset.versions[0].file)), true)

    const again = importAsset(dir, path.join(dir, 'source.png'))
    assert.equal(again.created, false)
    assert.equal(again.asset.id, 'as-0001')

    const layer = registerAssetFromLayer(dir, 't-001', 'sr-0001', 0, { alias: '角色-层', tags: ['层'] })
    assert.equal(layer.created, true)
    assert.equal(layer.asset.id, 'as-0002')
    assert.equal(Object.prototype.hasOwnProperty.call(layer.asset.versions[0], 'bbox'), false)

    const secondFile = path.join(dir, 'second.png')
    fs.writeFileSync(secondFile, Buffer.concat([PNG, Buffer.from('v2')]))
    const v2 = addAssetVersion(dir, 'as-0001', secondFile)
    assert.equal(v2.created, true)
    assert.equal(v2.asset.currentVersion, 2)

    const updated = updateAsset(dir, 'as-0002', { status: 'approved', tags: ['角色', '已确认'], notes: '正面' })
    assert.equal(updated.status, 'approved')
    assert.deepEqual(updated.tags, ['角色', '已确认'])

    assert.equal(listAssets(dir, { status: 'approved' }).length, 1)
    assert.equal(listAssets(dir, { tag: '角色' }).length, 2)
    assert.equal(listAssets(dir, { tag: '已确认' }).length, 1)
    assert.equal(listAssets(dir, { query: 'as-0001' }).length, 1)
  assert.equal(updateAsset(dir, 'as-0001', { alias: '' }).alias, '')

    const info = getAsset(dir, 'as-0001')
    assert.equal(info.usedBy[0].taskId, 't-001')
    assert.equal(info.versions.length, 2)

    assert.equal(archiveAsset(dir, 'as-0002').status, 'deprecated')
    // 弃用资产默认从「全部」消失，只在回收站（显式 status deprecated / includeDeprecated）能看见
    assert.equal(listAssets(dir).length, 1)
    assert.equal(listAssets(dir, { status: 'deprecated' }).length, 1)
    assert.equal(listAssets(dir, { includeDeprecated: true }).length, 2)
    // 生命周期：回收站只能先回草稿；草稿可直接弃用，不要求先 approved
    assert.throws(() => updateAsset(dir, 'as-0002', { status: 'approved' }), /资产状态不能/)
    assert.equal(updateAsset(dir, 'as-0002', { status: 'draft' }).status, 'draft')
    assert.equal(updateAsset(dir, 'as-0002', { status: 'deprecated' }).status, 'deprecated')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('B-25：本地覆盖后同 source 重确认追加版本，不新建重复资产', () => {
  const dir = makeWorkspace()
  try {
    const layerPath = path.join(dir, 'tasks/t-001/layers/sr-0001/layer_00.png')
    const first = registerAssetFromLayer(dir, 't-001', 'sr-0001', 0)
    assert.equal(first.created, true)
    assert.equal(first.version.version, 1)
    const assetId = first.asset.id
    const oldSha = first.version.sha256

    fs.writeFileSync(layerPath, Buffer.concat([PNG, Buffer.from('layer-edited')]))
    const second = registerAssetFromLayer(dir, 't-001', 'sr-0001', 0)
    assert.equal(second.created, true)
    assert.equal(second.asset.id, assetId)
    assert.equal(second.version.version, 2)
    assert.equal(second.asset.currentVersion, 2)
    assert.equal(second.asset.versions.length, 2)
    assert.equal(second.asset.versions[0].sha256, oldSha)
    assert.notEqual(second.version.sha256, oldSha)
    assert.equal(listAssets(dir).length, 1)
    assert.equal(fs.existsSync(path.join(dir, first.version.file)), true)
    assert.equal(fs.existsSync(path.join(dir, second.version.file)), true)

    const third = registerAssetFromLayer(dir, 't-001', 'sr-0001', 0)
    assert.equal(third.created, false)
    assert.equal(third.version.version, 2)
    assert.equal(getAsset(dir, assetId).versions.length, 2)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
