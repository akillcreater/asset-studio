import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { readAssetIndex } from '../lib/core/assets.js'
import { createAssetToolDefs } from '../lib/tools/assets.js'

function makeWav(sampleRate = 8000, seconds = 0.5) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test('asset_import_many：批量导入、逐项元数据、一次提交、复用与部分失败', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-import-many-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-import-many', name: 'import-many', git: { enabled: false }, tasks: [] }))
    const wav1 = path.join(dir, 'bgm.wav'); fs.writeFileSync(wav1, makeWav(8000, 0.5))
    const wav2 = path.join(dir, 'whoosh.wav'); fs.writeFileSync(wav2, makeWav(8000, 0.75))
    let commits = 0
    const defs = createAssetToolDefs({
      commitWorkspace: async () => { commits += 1; return { ok: true, message: 'fake commit' } },
      resolveWorkspace: () => ({ workspaceDir: dir }), sessionOf: () => '', text: (s) => ({ text: s }),
    })
    const tool = defs.find((def) => def.name === 'asset_import_many')
    assert.ok(tool)

    const first = await tool.execute({
      items: [{ path: wav1, alias: 'bgm', role: 'bgm', tags: ['ep01'] }, wav2],
      role: 'sfx', tags: ['batch'],
    }, {})
    assert.equal(first.requested, 2); assert.equal(first.created, 2); assert.equal(first.reused, 0); assert.equal(first.failed, 0)
    assert.equal(commits, 1)
    assert.equal(first.items.length, 2)
    assert.ok(first.items[0].assetId && first.items[0].assetType === 'audio'); assert.ok(first.items[0].durationMs > 0)
    assert.equal(first.items[0].alias, 'bgm')
    const assets = readAssetIndex(dir).assets
    assert.equal(assets.length, 2)
    assert.equal(assets.find((a) => a.id === first.items[0].assetId).role, 'bgm')
    assert.equal(assets.find((a) => a.id === first.items[1].assetId).role, 'sfx')
    assert.deepEqual(assets.find((a) => a.id === first.items[0].assetId).tags, ['ep01'])
    assert.deepEqual(assets.find((a) => a.id === first.items[1].assetId).tags, ['batch'])

    const missing = path.join(dir, 'not-there.wav')
    const second = await tool.execute({ paths: [wav1, wav2, missing], role: 'sfx' }, {})
    assert.equal(second.requested, 3); assert.equal(second.created, 0); assert.equal(second.reused, 2); assert.equal(second.failed, 1)
    assert.equal(second.items[0].assetId, first.items[0].assetId)
    assert.equal(second.items[1].assetId, first.items[1].assetId)
    assert.equal(second.items[2].ok, false); assert.match(second.items[2].error, /找不到文件/)
    assert.equal(readAssetIndex(dir).assets.length, 2)
    assert.equal(commits, 1)
    assert.match(tool.output.render({}, first).text, /批量导入 2：新建 2/)

    await assert.rejects(() => tool.execute({ items: [wav1], paths: [wav2] }, {}), /只能给一个/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
