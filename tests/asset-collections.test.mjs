import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { addAssetVersion, importAsset, readAssetIndex } from '../lib/core/assets.js'
import { createAssetToolDefs } from '../lib/tools/assets.js'
import { shouldQueueToolCall } from '../lib/domain/write-scope.js'

function makeWav(sampleRate = 8000, seconds = 0.5) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * 2)
  for (let i = 0; i < frames; i += 1) data.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 220 / sampleRate) * 5000), i * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test('asset_collection：collection 建/改/成员 pin 版本/多组共享/缺失校验 + asset_list 过滤 + 写队列', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-asset-collections-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-col', name: 'col-test', git: { enabled: false }, tasks: [] }))
    const aPath = path.join(dir, 'a.wav'); fs.writeFileSync(aPath, makeWav(8000, 0.5))
    const bPath = path.join(dir, 'b.wav'); fs.writeFileSync(bPath, makeWav(8000, 0.75))
    const a = importAsset(dir, aPath, { alias: 'a-body' }).asset
    const b = importAsset(dir, bPath, { alias: 'b-tail' }).asset
    let commits = 0
    const defs = createAssetToolDefs({
      commitWorkspace: async () => { commits += 1; return { ok: true, message: 'fake commit' } },
      resolveWorkspace: () => ({ workspaceDir: dir }), sessionOf: () => '', text: (s) => ({ text: s }),
    })
    const cx = defs.find((d) => d.name === 'asset_collection')
    const al = defs.find((d) => d.name === 'asset_list')
    assert.ok(cx && al)
    assert.equal(cx.parameters.required[0], 'action')

    const created = await cx.execute({ action: 'create', name: 'EP02 · 说话场基准包', note: '说话场底包', items: [{ assetId: a.id, assetVersion: 1, note: '底图' }, b.id] }, {})
    assert.equal(created.collection.collectionId, 'col-0001'); assert.equal(created.collection.itemCount, 2)
    assert.equal(created.collection.items[0].note, '底图'); assert.equal(created.collection.items[1].assetVersion, 1)
    assert.equal(commits, 1)
    assert.ok(fs.existsSync(path.join(dir, '.assetstudio', 'collections.json')))
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, '.assetstudio', 'collections.json'), 'utf8')).collections[0].items.map((x) => [x.assetId, x.assetVersion]), [[a.id, 1], [b.id, 1]])

    const listed = await cx.execute({ action: 'list' }, {})
    assert.equal(listed.count, 1); assert.equal(listed.collections[0].name, 'EP02 · 说话场基准包')
    const got = await cx.execute({ action: 'get', collection: 'EP02 · 说话场基准包' }, {})
    assert.equal(got.collection.collectionId, 'col-0001')
    assert.match(cx.output.render({}, got).text, /col-0001.*2 项/)

    const filtered = await al.execute({ collection: 'col-0001' }, {})
    assert.equal(filtered.count, 2); assert.equal(filtered.assets.find((x) => x.id === a.id).collectionVersion, 1)
    assert.equal(filtered.collection.name, 'EP02 · 说话场基准包')
    assert.equal(filtered.assets[0].collectionVersionOutdated, false)

    // 同 asset 更新版本后，collection 仍 pin 旧版并提示 outdated；再用 add_items 更新 pin
    const cPath = path.join(dir, 'a-v2.wav'); fs.writeFileSync(cPath, makeWav(8000, 1.0))
    const addedVersion = addAssetVersion(dir, a.id, cPath, { notes: 'v2' })
    assert.equal(addedVersion.asset.currentVersion, 2)
    const listedOld = await cx.execute({ action: 'get', collection: 'col-0001' }, {})
    assert.equal(listedOld.collection.items.find((x) => x.assetId === a.id).assetVersion, 1)
    assert.equal(listedOld.collection.items.find((x) => x.assetId === a.id).versionOutdated, true)
    const filteredOld = await al.execute({ collection: 'col-0001' }, {})
    assert.equal(filteredOld.assets.find((x) => x.id === a.id).collectionVersionOutdated, true)
    const added = await cx.execute({ action: 'add_items', collection: 'col-0001', items: [{ assetId: a.id, assetVersion: 2, note: '当前版' }] }, {})
    assert.equal(added.collection.items.find((x) => x.assetId === a.id).assetVersion, 2)
    assert.equal(added.collection.itemCount, 2); assert.equal(commits, 2)

    // 同一 asset 可进多个 collection；同名/重复 id/无效版本/未知资产拒绝
    const second = await cx.execute({ action: 'create', collectionId: 'ep02-current', name: 'EP02 · 当前成片用', status: 'reference', items: [a.id] }, {})
    assert.equal(second.collection.collectionId, 'ep02-current'); assert.equal(second.collection.itemCount, 1)
    assert.equal(second.collection.status, 'reference')
    await assert.rejects(() => cx.execute({ action: 'create', name: 'EP02 · 当前成片用' }, {}), /name 已存在/)
    await assert.rejects(() => cx.execute({ action: 'create', name: 'x', collectionId: 'ep02-current' }, {}), /collectionId 已存在/)
    await assert.rejects(() => cx.execute({ action: 'create', name: 'bad', items: [{ assetId: a.id, assetVersion: 99 }] }, {}), /版本不存在/)
    await assert.rejects(() => cx.execute({ action: 'create', name: 'bad2', items: [{ assetId: 'as-9999' }] }, {}), /资产不存在/)

    const renamed = await cx.execute({ action: 'update', collection: 'ep02-current', note: '当前只留一条' }, {})
    assert.equal(renamed.collection.note, '当前只留一条')
    const removed = await cx.execute({ action: 'remove_items', collection: 'ep02-current', assetIds: [a.id] }, {})
    assert.equal(removed.collection.itemCount, 0)

    const deleted = await cx.execute({ action: 'delete', collection: 'ep02-current' }, {})
    assert.equal(deleted.deleted, true)
    assert.equal((await cx.execute({ action: 'list' }, {})).count, 1)
    assert.equal((await al.execute({ collection: 'col-0001' }, {})).count, 2)
    const allNow = await al.execute({}, {})
    assert.equal(allNow.count, 2)

    assert.equal(shouldQueueToolCall('asset_collection', { action: 'list' }), false)
    assert.equal(shouldQueueToolCall('asset_collection', { action: 'get' }), false)
    assert.equal(shouldQueueToolCall('asset_collection', { action: 'create' }), true)
    assert.equal(shouldQueueToolCall('scene_clone', {}), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
