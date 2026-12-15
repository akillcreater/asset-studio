import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importSpriteBundle, readSpriteBundle, resolveSpriteFrames, sameSpriteSpec, spriteSpecOf } from '../lib/core/sprite-assets.js'
import { getAsset, listAssets, readAssetIndex } from '../lib/core/assets.js'
import { createAssetToolDefs } from '../lib/tools/assets.js'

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
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

function makeBundle(root, name, options = {}) {
  const dir = path.join(root, name)
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true })
  const frames = options.frames || [makePng(2, 2), makePng(2, 2, [20, 120, 200, 255])]
  frames.forEach((bytes, index) => fs.writeFileSync(path.join(dir, 'frames', 'frame_' + index + '.png'), bytes))
  const manifest = {
    schemaVersion: 1,
    name: options.name || 'test sprite',
    sourceKey: options.sourceKey === undefined ? 'test-source' : options.sourceKey,
    canvas: options.canvas || { w: 2, h: 2 },
    fps: options.fps === undefined ? 12 : options.fps,
    loop: options.loop === undefined ? true : options.loop,
    anchor: options.anchor || { x: 1, y: 1 },
    frames: frames.map((_, index) => ({ index, file: 'frames/frame_' + index + '.png' })),
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))
  return dir
}

test('精灵规范包校验：同画布 RGBA、顺序、路径和 digest 稳定', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-read-'))
  try {
    const dir = makeBundle(root, 'bundle')
    const bundle = readSpriteBundle(dir)
    assert.equal(bundle.manifest.canvas.w, 2)
    assert.equal(bundle.frames.length, 2)
    assert.match(bundle.digest, /^sha256:[0-9a-f]{64}$/)
    assert.equal(readSpriteBundle(dir).digest, bundle.digest)
    const bad = makeBundle(root, 'bad', { canvas: { w: 3, h: 3 } })
    assert.throws(() => readSpriteBundle(bad), /规范精灵包无效/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('精灵资产导入：帧成 frame 资产，sprite 引用帧版本；同 sourceKey 追版本', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-import-'))
  try {
    const workspace = path.join(root, 'ws')
    fs.mkdirSync(path.join(workspace, '.assetstudio'), { recursive: true })
    const first = importSpriteBundle(workspace, makeBundle(root, 'first'))
    assert.equal(first.created, true)
    assert.equal(first.versionCreated, true)
    assert.equal(first.version.frames.length, 2)
    assert.equal(first.asset.assetType, 'sprite')
    assert.equal(first.version.frames[0].assetId.slice(0, 3), 'as-')

    const index = readAssetIndex(workspace)
    assert.equal(index.assets.filter((asset) => asset.assetType === 'frame').length, 2)
    assert.equal(listAssets(workspace).length, 1)
    assert.equal(listAssets(workspace, { assetType: 'frame' }).length, 2)
    assert.equal(resolveSpriteFrames(workspace, first.version).every((frame) => frame.exists), true)
    assert.equal(getAsset(workspace, first.asset.id).versions.length, 1)

    const again = importSpriteBundle(workspace, path.join(root, 'first'))
    assert.equal(again.versionCreated, false)
    assert.equal(readAssetIndex(workspace).assets.filter((asset) => asset.assetType === 'sprite').length, 1)

    const changed = importSpriteBundle(workspace, makeBundle(root, 'second', { frames: [makePng(2, 2, [1, 2, 3, 255]), makePng(2, 2, [4, 5, 6, 255])] }))
    assert.equal(changed.created, false)
    assert.equal(changed.versionCreated, true)
    assert.equal(changed.asset.id, first.asset.id)
    assert.equal(changed.asset.currentVersion, 2)
    assert.equal(changed.asset.versions.length, 2)
    assert.equal(changed.asset.versions[0].digest, first.version.digest)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('精灵规格契约：同 spec 才追版本，fps/画布/帧数变化另建变体并记 derivedFrom', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-contract-'))
  try {
    const workspace = path.join(root, 'ws')
    fs.mkdirSync(path.join(workspace, '.assetstudio'), { recursive: true })
    const first = importSpriteBundle(workspace, makeBundle(root, 'first'))
    const spec = spriteSpecOf(first.version)
    assert.deepEqual(spec, { canvas: { w: 2, h: 2 }, fps: 12, frameCount: 2, loop: true, anchor: { x: 1, y: 1 } })
    assert.equal(sameSpriteSpec(first.version, { ...first.version, fps: 24 }), false)

    const contentV2 = importSpriteBundle(workspace, makeBundle(root, 'second', { frames: [makePng(2, 2, [1, 2, 3, 255]), makePng(2, 2, [4, 5, 6, 255])] }))
    assert.equal(contentV2.asset.id, first.asset.id)
    assert.equal(contentV2.version.version, 2)
    assert.equal(contentV2.created, false)

    const fpsVariant = importSpriteBundle(workspace, makeBundle(root, 'fps24', { fps: 24 }))
    assert.equal(fpsVariant.created, true)
    assert.equal(fpsVariant.version.version, 1)
    assert.notEqual(fpsVariant.asset.id, first.asset.id)
    assert.equal(fpsVariant.derivedFrom.assetId, first.asset.id)
    assert.equal(fpsVariant.derivedFrom.version, 2)
    assert.equal(fpsVariant.derivedFrom.spec.fps, 12)
    assert.equal(fpsVariant.asset.derivedFrom.spec.fps, 12)
    assert.equal(fpsVariant.version.fps, 24)
    assert.match(fpsVariant.asset.alias, /24fps/)
    assert.equal(getAsset(workspace, first.asset.id).versions.length, 2)
    assert.equal(getAsset(workspace, first.asset.id).asset.currentVersion, 2)

    const fpsSameV2 = importSpriteBundle(workspace, makeBundle(root, 'fps24b', { fps: 24, frames: [makePng(2, 2, [7, 7, 7, 255]), makePng(2, 2, [8, 8, 8, 255])] }))
    assert.equal(fpsSameV2.created, false)
    assert.equal(fpsSameV2.asset.id, fpsVariant.asset.id)
    assert.equal(fpsSameV2.version.version, 2)

    const frameCountVariant = importSpriteBundle(workspace, makeBundle(root, 'three', { frames: [makePng(2, 2), makePng(2, 2, [1, 2, 3, 255]), makePng(2, 2, [3, 2, 1, 255])] }))
    assert.equal(frameCountVariant.created, true)
    assert.notEqual(frameCountVariant.asset.id, first.asset.id)
    assert.notEqual(frameCountVariant.asset.id, fpsVariant.asset.id)
    assert.equal(frameCountVariant.version.frames.length, 3)
    assert.notEqual(frameCountVariant.asset.derivedFrom.assetId, frameCountVariant.asset.id)
    assert.equal(frameCountVariant.asset.derivedFrom.spec.frameCount === 3, false)
    assert.match(frameCountVariant.asset.alias, /3帧/)

    const canvasVariant = importSpriteBundle(workspace, makeBundle(root, 'big', { canvas: { w: 4, h: 4 }, anchor: { x: 2, y: 2 }, frames: [makePng(4, 4), makePng(4, 4, [4, 4, 4, 255])] }))
    assert.equal(canvasVariant.created, true)
    assert.notEqual(canvasVariant.asset.id, first.asset.id)
    assert.equal(canvasVariant.version.canvas.w, 4)
    assert.equal(canvasVariant.derivedFrom.spec.canvas.w, 2)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('asset_list 对 sprite 返回的摘要没有 undefined 字段（lossless JSON）', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-list-'))
  try {
    const workspace = path.join(root, 'ws')
    fs.mkdirSync(path.join(workspace, '.assetstudio'), { recursive: true })
    importSpriteBundle(workspace, makeBundle(root, 'bundle'))
    const tool = createAssetToolDefs({
      commitWorkspace: async () => ({ ok: true }), resolveWorkspace: () => ({ workspaceDir: workspace }),
      sessionOf: () => 's', text: (value) => value,
    }).find((item) => item.name === 'asset_list')
    const out = await tool.execute({ assetType: 'sprite' }, {})
    assert.equal(out.count, 1)
    assert.equal(out.assets[0].file, '')
    assert.equal(Object.values(out.assets[0]).some((value) => value === undefined), false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
