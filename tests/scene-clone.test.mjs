import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { importSpriteBundle } from '../lib/core/sprite-assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, buildSceneSnapshot, initialScene, sceneDeliverableState, sceneDigestOf, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { cloneSceneTask } from '../lib/domain/scene-clone.js'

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

function spriteBundle(ws) {
  const bundle = path.join(ws, '.tmp-clone-body')
  fs.mkdirSync(path.join(bundle, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(bundle, 'frames/f0.png'), png(2, 2, [220, 120, 50, 255]))
  fs.writeFileSync(path.join(bundle, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name: 'clone-body', sourceKey: 'test:scene-clone:body', canvas: { w: 2, h: 2 }, fps: 12, loop: true,
    anchor: { x: 1, y: 1 }, frames: [{ index: 0, file: 'frames/f0.png' }],
  }))
  return importSpriteBundle(ws, bundle)
}

test('scene_clone：整场景克隆到新 task；复制 code/motion 文件；源不变；新 task 从 r0 无确认', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-clone-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-clone', name: 'scene-clone-test', git: { enabled: false }, tasks: [],
    }))
    const imageFile = path.join(dir, 'pixel.png'); fs.writeFileSync(imageFile, png(4, 4, [40, 130, 210, 255]))
    const image = importAsset(dir, imageFile, { alias: 'clone-pixel' })
    const audioFile = path.join(dir, 'voice.wav'); fs.writeFileSync(audioFile, wav())
    const audio = importAsset(dir, audioFile, { alias: 'clone-voice' })
    const body = spriteBundle(dir)
    const source = createTask(dir, {
      title: '原场景', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 24 }),
    }).task
    let task = getTask(dir, source.id)
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 0,
      ops: [
        { op: 'add_clip', assetId: image.asset.id, startFrame: 0, durationFrames: 24 },
        { op: 'add_clip', assetId: audio.asset.id, startFrame: 0, durationFrames: 24 },
        { op: 'add_code_layer', code: 'return [{ type:"rect", x:0, y:0, w:4, h:4, fill:"#ff0000" }]', startFrame: 0, durationFrames: 24, params: { n: 1 } },
        { op: 'set_actor', actorId: 'ace', initialState: 'idle', states: { idle: { assetId: body.asset.id } }, transitions: [], mouth: { slot: { x: 1, y: 1 }, default: 'closed', shapes: { closed: { assetId: image.asset.id }, open: { assetId: image.asset.id } } } },
        { op: 'add_actor_clip', actorId: 'ace', startFrame: 0, durationFrames: 24, transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
      ],
    })
    task = getTask(dir, source.id)
    let view = sceneTaskView(task, dir)
    const clipId = view.clips[0].clipId
    const audioClipId = view.audioClips[0].clipId
    const actorClipId = view.actorClips[0].actorClipId
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 1,
      ops: [
        { op: 'set_clip_motion', clipId, code: 'return { x: args.localFrame, y: 0, scale: 1, rotation: 0, opacity: 1 }', params: { step: 2 } },
        { op: 'set_lip_track', trackId: 'lip-clone', audioClipId, fps: 24, labels: ['closed', 'open'] },
        { op: 'update_actor_clip', actorClipId, patch: { lipTrackId: 'lip-clone' } },
        { op: 'set_group', groupId: 'shot-a', name: 'shot-a', members: [clipId] },
      ],
    })
    task = getTask(dir, source.id)
    view = sceneTaskView(task, dir)
    assert.equal(view.codeLayers.length, 1)
    assert.equal(view.lipTracks.length, 1)
    assert.equal(view.groups.length, 1)
    const sourceDigest = sceneDigestOf(buildSceneSnapshot(task, dir).snapshot)
    const sourceRev = task.scene.revision
    const srcMotionFile = task.scene.clips[0].motion.file
    const srcCodeFile = task.scene.codeLayers[0].file
    assert.ok(fs.existsSync(path.join(dir, srcMotionFile)))
    assert.ok(fs.existsSync(path.join(dir, srcCodeFile)))
    const srcCode = fs.readFileSync(path.join(dir, srcCodeFile), 'utf8')

    const cloned = await cloneSceneTask({
      workspaceDir: dir, fromTaskId: source.id, title: '克隆场景', durationFrames: 30, fps: 24, background: '#112233', by: 'test',
    })
    assert.ok(cloned.taskId && cloned.taskId !== source.id)
    assert.equal(cloned.sceneRevision, 0); assert.equal(cloned.fromSceneRevision, sourceRev)
    assert.equal(cloned.copiedFiles.length, 2)
    assert.equal(cloned.counts.clips, view.clips.length); assert.equal(cloned.counts.audioClips, view.audioClips.length)
    assert.equal(cloned.counts.codeLayers, view.codeLayers.length); assert.equal(cloned.counts.actors, view.actors.length)
    assert.equal(cloned.counts.actorClips, view.actorClips.length); assert.equal(cloned.counts.lipTracks, view.lipTracks.length)
    assert.equal(cloned.counts.groups, view.groups.length)

    const newTask = getTask(dir, cloned.taskId)
    assert.equal(newTask.deliverableKind, 'scene'); assert.equal(newTask.title, '克隆场景')
    assert.equal(newTask.scene.revision, 0); assert.equal(newTask.scene.durationFrames, 30); assert.equal(newTask.scene.background, '#112233')
    assert.equal(newTask.canvas.w, 64); assert.equal(newTask.canvas.h, 36)
    const newView = sceneTaskView(newTask, dir)
    assert.equal(newView.problems.length, 0)
    assert.equal(newView.clips.length, view.clips.length); assert.equal(newView.clips[0].motion.code, view.clips[0].motion.code)
    assert.equal(newView.codeLayers[0].code, view.codeLayers[0].code); assert.equal(newView.codeLayers[0].sha256, view.codeLayers[0].sha256)
    assert.equal(newView.clips[0].motion.file, 'tasks/' + cloned.taskId + '/scene/motion/' + path.basename(srcMotionFile))
    assert.equal(newView.codeLayers[0].file, 'tasks/' + cloned.taskId + '/scene/code/' + path.basename(srcCodeFile))
    assert.equal(fs.readFileSync(path.join(dir, newView.codeLayers[0].file), 'utf8'), srcCode)
    assert.ok(fs.existsSync(path.join(dir, newView.clips[0].motion.file)))
    assert.equal(newView.actorClips[0].lipTrackId, 'lip-clone'); assert.deepEqual(newView.lipTracks[0].labels, ['closed', 'open'])
    assert.equal(newView.groups[0].groupId, 'shot-a')
    assert.equal(sceneDeliverableState(newTask, dir).confirmed, false)
    assert.equal(sceneDigestOf(buildSceneSnapshot(getTask(dir, source.id), dir).snapshot), sourceDigest)

    // 修改新场景不影响源 task / 源文件
    await applySceneOps({ workspaceDir: dir, task: newTask, expectedSceneRevision: 0, ops: [{ op: 'update_clip', clipId: newView.clips[0].clipId, patch: { opacity: 0.5 } }] })
    const sourceAfter = sceneTaskView(getTask(dir, source.id), dir)
    assert.equal(sourceAfter.clips[0].opacity, 1)
    assert.equal(sceneDigestOf(buildSceneSnapshot(getTask(dir, source.id), dir).snapshot), sourceDigest)
    assert.equal(sourceAfter.codeLayers[0].code, srcCode)

    const layerTask = createTask(dir, { title: 'not scene', createdBy: 'test' }).task
    await assert.rejects(() => cloneSceneTask({ workspaceDir: dir, fromTaskId: layerTask.id }), /只能克隆导演台 scene 任务/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
