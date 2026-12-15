import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { importSpriteBundle, resolveSpriteFrames } from '../lib/core/sprite-assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { getConfig } from '../lib/core/store.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'
import {
  applySceneOps, confirmSceneDeliverable, initialScene, sceneDeliverableState, sceneRenderPlan, sceneTaskView,
} from '../lib/domain/scene-deliverable.js'
import { lipLabelsOf, mouthAnchorAt } from '../lib/domain/scene-mouth.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * (w * 4 + 1) + 1 + x * 4
      raw[i] = rgba[0]; raw[i + 1] = rgba[1]; raw[i + 2] = rgba[2]; raw[i + 3] = rgba[3] === undefined ? 255 : rgba[3]
    }
  }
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

function makeWav(sampleRate = 8000, seconds = 2.0) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * 2)
  for (let i = 0; i < frames; i += 1) {
    const t = i / sampleRate
    let amp = 0
    if (t >= 0.4 && t < 1.0) amp = 5000
    if (t >= 1.0 && t < 1.6) amp = 20000
    data.writeInt16LE(Math.round(Math.sin(t * Math.PI * 2 * 220) * amp), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28)
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

function spriteBundle(ws) {
  const bundle = path.join(ws, '.tmp-actor-body')
  fs.mkdirSync(path.join(bundle, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(bundle, 'frames/f0.png'), png(2, 2, [220, 120, 50, 255]))
  fs.writeFileSync(path.join(bundle, 'frames/f1.png'), png(2, 2, [20, 120, 200, 255]))
  fs.writeFileSync(path.join(bundle, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name: 'mouth-body', sourceKey: 'test:mouth:body', canvas: { w: 2, h: 2 }, fps: 12, loop: true,
    anchor: { x: 1, y: 1 }, frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
  }))
  return importSpriteBundle(ws, bundle)
}

test('口型通道：analyze_lips 音量包络 → mouthKeys；手动 labels；mouth patch 进入 renderPlan 并随 slot/transform 定位', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-mouth-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-mouth', name: 'mouth-test', git: { enabled: false }, tasks: [],
    }))
    const body = spriteBundle(dir)
    const audioPath = path.join(dir, 'voice.wav')
    fs.writeFileSync(audioPath, makeWav())
    const audio = importAsset(dir, audioPath, { alias: 'voice-test' })
    const shapes = {}
    for (const [name, color] of [['closed', [40, 40, 40, 255]], ['half', [220, 80, 80, 255]], ['open', [240, 200, 40, 255]]]) {
      const file = path.join(dir, name + '.png')
      fs.writeFileSync(file, png(4, 2, color))
      shapes[name] = { assetId: importAsset(dir, file, { alias: 'mouth-' + name }).asset.id }
    }
    const task = createTask(dir, {
      title: '口型', createdBy: 'test', canvas: { w: 16, h: 16 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 48 }),
    }).task

    let taskNow = getTask(dir, task.id)
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [
        { op: 'add_clip', assetId: audio.asset.id, startFrame: 0, durationFrames: 48 },
        {
          op: 'set_actor', actorId: 'ace', name: '阿策', initialState: 'idle',
          states: { idle: { assetId: body.asset.id } }, transitions: [],
          mouth: { slot: { x: 1, y: 2 }, default: 'closed', shapes, anchors: { idle: [[1, 2], [3, 4]] } },
        },
        { op: 'add_actor_clip', actorId: 'ace', startFrame: 0, durationFrames: 48, transform: { x: 5, y: -3, scale: 2, rotation: 0 } },
      ],
    })
    taskNow = getTask(dir, task.id)
    let view = sceneTaskView(taskNow, dir)
    assert.equal(view.audioClips.length, 1)
    const audioClipId = view.audioClips[0].clipId
    assert.ok(view.actors[0].mouth)
    assert.deepEqual(Object.keys(view.actors[0].mouth.shapes).sort(), ['closed', 'half', 'open'])
    assert.deepEqual(view.actors[0].mouth.anchors.idle, [{ x: 1, y: 2 }, { x: 3, y: 4 }])
    assert.deepEqual(mouthAnchorAt({ mouth: { slot: { x: 1, y: 2 }, anchors: { idle: [{ x: 3, y: 4 }, { x: 5, y: 6 }] } } }, 'idle', 1), { x: 5, y: 6 })
    assert.deepEqual(mouthAnchorAt({ mouth: { slot: { x: 1, y: 2 }, anchors: { idle: [{ x: 3, y: 4 }, { x: 5, y: 6 }] } } }, 'other', 0), { x: 1, y: 2 })

    const analyzed = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 1,
      ops: [{ op: 'analyze_lips', audioClipId }], cfg: { python: PYTHON },
    })
    assert.match(analyzed.changed.join(' '), /analyze_lips lip-1/)
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.lipTracks.length, 1)
    const track = view.lipTracks[0]
    assert.equal(track.fps, 60)
    assert.ok(track.levels.length > 100)
    const labels = lipLabelsOf(track)
    assert.ok(labels.slice(0, 10).every((label) => label === 'closed'))
    assert.ok(labels.slice(30, 55).includes('half'))
    assert.ok(labels.slice(65, 95).includes('open'))
    assert.ok(labels.slice(-8).every((label) => label === 'closed'))
    assert.ok(view.actorClips[0].mouthKeys.every((label) => label === 'closed'))

    const bound = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 2,
      ops: [{ op: 'update_actor_clip', actorClipId: view.actorClips[0].actorClipId, patch: { lipTrackId: track.trackId } }],
    })
    assert.equal(bound.sceneRevision, 3)
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.actorClips[0].lipTrackId, 'lip-1')
    assert.equal(view.actorClips[0].mouthKeys[0], 'closed')
    assert.equal(view.actorClips[0].mouthKeys[30], 'open')
    assert.equal(view.actorClips[0].mouthKeys[43], 'closed')
    assert.deepEqual(view.actorClips[0].mouthAnchors[30], { x: 3, y: 4 })

    const beforeManual = sceneDeliverableState(taskNow, dir).digest
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 3,
      ops: [
        { op: 'set_lip_track', trackId: 'lip-manual', audioClipId, fps: 24, labels: ['closed', 'open'] },
        { op: 'update_actor_clip', actorClipId: view.actorClips[0].actorClipId, patch: { lipTrackId: 'lip-manual' } },
      ],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.actorClips[0].mouthKeys[0], 'closed')
    assert.equal(view.actorClips[0].mouthKeys[1], 'open')
    assert.equal(view.actorClips[0].mouthKeys[2], 'closed')
    assert.notEqual(sceneDeliverableState(taskNow, dir).digest, beforeManual)

    // 用包络轨的 lip-1 生成导出计划；mouth patch 单独一帧合成在 body 后。
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 4,
      ops: [{ op: 'update_actor_clip', actorClipId: view.actorClips[0].actorClipId, patch: { lipTrackId: 'lip-1' } }],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.problems.length, 0)
    const plan = sceneRenderPlan(taskNow, dir)
    const mouthClip = plan.clips.find((clip) => clip.clipId.startsWith('actor-mouth:actorclip-1:30'))
    const bodyClip = plan.clips.find((clip) => clip.clipId === 'actor:actorclip-1:30')
    assert.ok(mouthClip, 'frame30 mouth patch clip missing')
    assert.ok(bodyClip, 'frame30 body clip missing')
    assert.equal(mouthClip.transform.x, 11)
    assert.equal(mouthClip.transform.y, 5)
    assert.equal(mouthClip.transform.scale, 2)
    assert.equal(mouthClip.startFrame, 30)
    assert.equal(mouthClip.durationFrames, 1)
    assert.match(mouthClip.file, /\.png$/)
    assert.ok(plan.clips.indexOf(bodyClip) < plan.clips.indexOf(mouthClip))
    const bodyFrames = resolveSpriteFrames(dir, body.version)
    assert.equal(bodyClip.file, bodyFrames[Math.floor(30 * 12 / 24) % 2].abs)

    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: 5,
        ops: [{ op: 'set_actor', actorId: 'ace', mouth: { slot: { x: 1, y: 2 }, default: 'closed', shapes, anchors: { idle: [[1, 2]] } } }],
      }),
      /mouth anchor 帧数不匹配/,
    )
    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '口型确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
