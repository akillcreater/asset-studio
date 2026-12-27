import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset, updateAsset, archiveAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, initialScene, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import {
  addSceneMaterialVersion, confirmSceneMaterial, createSceneMaterialFromTask, deprecateSceneMaterial,
  getSceneMaterial, insertSceneMaterial, listSceneMaterials,
} from '../lib/domain/scene-materials.js'

function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * (w * 4 + 1) + 1 + x * 4
    raw[i] = rgba[0]; raw[i + 1] = rgba[1]; raw[i + 2] = rgba[2]; raw[i + 3] = rgba[3]
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

function wav(sampleRate = 8000, seconds = 1) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * 2)
  for (let i = 0; i < frames; i += 1) data.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 220 / sampleRate) * 8000), i * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28)
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test('B-110 资产型素材 P1：approved clip 快照 → confirm → 引入；引用中的资产不可弃用，下架素材后放行', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-material-v1-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-material-v1', name: 'scene-material-v1-test', git: { enabled: false }, tasks: [],
    }))
    const imageFile = path.join(dir, 'pixel.png'); fs.writeFileSync(imageFile, png(8, 8, [20, 120, 220, 255]))
    const audioFile = path.join(dir, 'hit.wav'); fs.writeFileSync(audioFile, wav())
    const image = importAsset(dir, imageFile, { alias: 'asset-pixel' }).asset
    const audio = importAsset(dir, audioFile, { alias: 'asset-hit' }).asset
    updateAsset(dir, image.id, { status: 'approved' })
    updateAsset(dir, audio.id, { status: 'approved' })

    const source = createTask(dir, {
      title: '资产素材来源', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 40 }),
    }).task
    let task = getTask(dir, source.id)
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 0,
      ops: [
        { op: 'add_clip', assetId: image.id, assetVersion: 1, startFrame: 5, durationFrames: 12, inFrame: 2, speed: 1, loop: 'once', transform: { x: 5, y: -3, scale: 1.2, rotation: 15 }, opacity: 0.8, visible: true, locked: true },
        { op: 'add_clip', assetId: audio.id, assetVersion: 1, startFrame: 2, durationFrames: 10, inFrame: 1, loop: true, gainDb: -3 },
      ],
    })
    task = getTask(dir, source.id)
    let visual = task.scene.clips[0]
    const voice = task.scene.audioClips[0]
    assert.equal(visual.assetId, image.id); assert.equal(voice.assetId, audio.id)
    const motionCode = 'return { x: (args.localFrame - 4) * 2, y: args.params.dy || 0, scale: 1 + args.localFrame * 0.01, rotation: 0, opacity: 1 }'
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'set_clip_motion', clipId: visual.clipId, code: motionCode, params: { dy: 3 } }] })
    task = getTask(dir, source.id); visual = task.scene.clips[0]

    assert.throws(() => createSceneMaterialFromTask({ workspaceDir: dir, taskId: source.id, layerIds: [], clipIds: [visual.clipId], name: 'both' }), /只能二选一/)
    const draft = createSceneMaterialFromTask({ workspaceDir: dir, taskId: source.id, clipIds: [visual.clipId, voice.clipId], name: '图+音资产素材', note: 'p1', by: 'test' })
    assert.equal(draft.kind, 'asset'); assert.equal(draft.versionStatus, 'draft')
    assert.equal(draft.itemCount, 2); assert.equal(draft.durationFrames, 15)
    assert.deepEqual(draft.requirements.assets, [{ assetId: image.id, assetVersion: 1 }, { assetId: audio.id, assetVersion: 1 }])
    const v1 = draft.versions[0]
    assert.equal(v1.kind, 'asset')
    assert.deepEqual(v1.items.map((item) => [item.itemId, item.track, item.assetId, item.startFrame, item.durationFrames]), [
      ['part-1', 'visual', image.id, 3, 12], ['part-2', 'audio', audio.id, 0, 10],
    ])
    assert.deepEqual(v1.items[0].transform, { x: 5, y: -3, scale: 1.2, rotation: 15 })
    assert.equal(v1.items[0].opacity, 0.8); assert.equal(v1.items[0].visible, true); assert.equal(v1.items[0].locked, true)
    assert.equal(v1.items[0].motion.code, motionCode); assert.deepEqual(v1.items[0].motion.params, { dy: 3 })
    assert.equal(v1.items[1].gainDb, -3); assert.equal(v1.items[1].loop, true)
    assert.equal(getSceneMaterial(dir, draft.materialId).kind, 'asset')
    assert.deepEqual(getSceneMaterial(dir, draft.materialId).assetDependencies.map((row) => [row.assetId, row.assetVersion, row.state]), [
      [image.id, 1, 'ok'], [audio.id, 1, 'ok'],
    ])

    // 任何未下架素材引用它时，deprecated / archive 都被拒绝，错误里给出引用者。
    assert.throws(() => updateAsset(dir, image.id, { status: 'deprecated' }), /正被导演台素材引用.*sm-0001@v1/)
    assert.throws(() => archiveAsset(dir, audio.id), /正被导演台素材引用.*sm-0001@v1/)
    assert.equal(getTask(dir, source.id).scene.clips[0].assetId, image.id)

    // 未 approved 资产不能成为素材。
    const draftImageFile = path.join(dir, 'draft.png'); fs.writeFileSync(draftImageFile, png(4, 4, [30, 30, 30, 255]))
    const draftImage = importAsset(dir, draftImageFile, { alias: 'not-approved' }).asset
    const blocked = createTask(dir, {
      title: '未确认资产', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 24 }),
    }).task
    await applySceneOps({ workspaceDir: dir, task: getTask(dir, blocked.id), expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: draftImage.id, startFrame: 0, durationFrames: 4 }] })
    const blockedClip = getTask(dir, blocked.id).scene.clips[0].clipId
    assert.throws(() => createSceneMaterialFromTask({ workspaceDir: dir, taskId: blocked.id, clipIds: [blockedClip], name: 'draft asset' }), /只能引用 approved 资产/)
    assert.equal(listSceneMaterials(dir).length, 1)

    confirmSceneMaterial({ workspaceDir: dir, materialId: draft.materialId, note: '同画布资产依赖已确认', by: 'test' })
    const target = createTask(dir, {
      title: '资产素材目标', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 24 }),
    }).task
    const inserted = await insertSceneMaterial({ workspaceDir: dir, taskId: target.id, materialId: draft.materialId, atFrame: 4, expectedSceneRevision: 0, by: 'test' })
    assert.equal(inserted.materialKind, 'asset'); assert.equal(inserted.instanceId, 'mi-0001')
    assert.equal(inserted.insertedClipIds.length, 2); assert.deepEqual(inserted.insertedClipIds, ['clip-1', 'clip-2'])
    assert.equal(inserted.sceneDurationFrames, 24); assert.equal(inserted.overflowFrames, 0)
    let targetTask = getTask(dir, target.id)
    assert.equal(targetTask.scene.durationFrames, 24)
    const gotVisual = targetTask.scene.clips[0]; const gotAudio = targetTask.scene.audioClips[0]
    assert.equal(gotVisual.startFrame, 7); assert.equal(gotVisual.durationFrames, 12); assert.equal(gotVisual.inFrame, 2)
    assert.deepEqual(gotVisual.transform, visual.transform); assert.equal(gotVisual.opacity, 0.8); assert.equal(gotVisual.locked, true)
    assert.equal(gotVisual.material.materialId, draft.materialId); assert.equal(gotVisual.material.materialVersion, 1); assert.equal(gotVisual.material.itemId, 'part-1'); assert.equal(gotVisual.material.instanceId, 'mi-0001')
    assert.equal(gotAudio.startFrame, 4); assert.equal(gotAudio.durationFrames, 10); assert.equal(gotAudio.gainDb, -3); assert.equal(gotAudio.loop, true)
    assert.equal(gotAudio.material.itemId, 'part-2'); assert.equal(sceneTaskView(targetTask, dir).clips[0].material.instanceId, 'mi-0001')
    assert.equal(gotVisual.motion.params.dy, 3)
    assert.equal(fs.readFileSync(path.join(dir, gotVisual.motion.file), 'utf8'), motionCode)
    assert.deepEqual(sceneTaskView(targetTask, dir).warnings, [])
    const tooShort = sceneTaskView({ ...targetTask, scene: { ...targetTask.scene, durationFrames: 10 } }, dir)
    const overflowWarning = tooShort.warnings.find((item) => item.code === 'material-out-of-range')
    assert.ok(overflowWarning); assert.deepEqual(overflowWarning.target.clipIds, inserted.insertedClipIds)
    assert.equal(overflowWarning.details.clipIds, 'clip-1,clip-2'); assert.equal(overflowWarning.details.requiredDurationFrames, 19)
    await applySceneOps({ workspaceDir: dir, task: targetTask, expectedSceneRevision: 1, ops: [{ op: 'set_clip_motion', clipId: inserted.insertedClipIds[0], code: 'return { opacity: 0.5 }', params: {} }] })
    const motionWarning = sceneTaskView(getTask(dir, target.id), dir).warnings.find((item) => item.code === 'material-motion-modified')
    assert.ok(motionWarning); assert.equal(motionWarning.target.clipIds[0], inserted.insertedClipIds[0])

    // 发新版仍可从 clips 取快照；材料未下架前依旧锁着资产。
    const v2 = addSceneMaterialVersion({ workspaceDir: dir, materialId: draft.materialId, taskId: source.id, clipIds: [visual.clipId], note: 'v2 只要视觉', by: 'test' })
    assert.equal(v2.currentVersion, 2); assert.equal(v2.versionStatus, 'draft'); assert.equal(v2.kind, 'asset'); assert.equal(v2.itemCount, 1)
    assert.throws(() => updateAsset(dir, audio.id, { status: 'deprecated' }), /正被导演台素材引用.*sm-0001@v1/)

    // 下架素材后引用保护解除；已引入场景的 clip 不动。
    deprecateSceneMaterial({ workspaceDir: dir, materialId: draft.materialId, note: '测试清理', by: 'test' })
    assert.equal(updateAsset(dir, image.id, { status: 'deprecated' }).status, 'deprecated')
    assert.equal(archiveAsset(dir, audio.id).status, 'deprecated')
    targetTask = getTask(dir, target.id)
    assert.equal(targetTask.scene.clips.length, 1); assert.equal(targetTask.scene.clips[0].assetId, image.id)
    const after = sceneTaskView(targetTask, dir).warnings
    assert.ok(after.some((item) => item.code === 'material-deprecated'))
    assert.equal(after.filter((item) => item.code === 'material-dependency-deprecated').length, 2)
    assert.ok(getSceneMaterial(dir, draft.materialId).assetDependencies.some((row) => row.assetId === image.id && row.state === 'deprecated'))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
