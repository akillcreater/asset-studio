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
import { analyzeSceneReview } from '../lib/domain/scene-review.js'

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

test('口型轨调参：thresholds 映射、minHoldFrames 合并短抖动，手动 labels 不受影响', () => {
  assert.deepEqual(
    lipLabelsOf({ levels: [0.05, 0.15, 0.7], thresholds: [0.1, 0.5] }),
    ['closed', 'half', 'open'],
  )
  const levels = [0.10, 0.10, 0.10, 0.80, 0.80, 0.30, 0.30, 0.30, 0.10, 0.10, 0.10, 0.10, 0.05]
  const base = { levels, thresholds: [0.2, 0.6] }
  assert.deepEqual(lipLabelsOf(base), [
    'closed', 'closed', 'closed', 'open', 'open', 'half', 'half', 'half', 'closed', 'closed', 'closed', 'closed', 'closed',
  ])
  assert.deepEqual(lipLabelsOf({ ...base, minHoldFrames: 3 }), [
    'closed', 'closed', 'closed', 'closed', 'closed', 'half', 'half', 'half', 'closed', 'closed', 'closed', 'closed', 'closed',
  ])
  assert.deepEqual(lipLabelsOf({ ...base, minHoldFrames: 4 }), Array(13).fill('closed'))
  assert.deepEqual(lipLabelsOf({ labels: ['closed', 'open', 'half'], minHoldFrames: 20 }), ['closed', 'open', 'half'])
  assert.deepEqual(
    lipLabelsOf({ levels: [0.05, 0.15, 0.7], thresholds: [0.1, 0.5], labelMap: { low: 'c', mid: 's', high: 'o' } }),
    ['c', 's', 'o'],
  )
})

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

    // 5.41.1：可调频（fps）/幅（thresholds）/最短保持（minHoldFrames）；不重跑音频也可 update。
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: taskNow.scene.revision,
      ops: [{ op: 'analyze_lips', audioClipId, trackId: 'lip-1', fps: 30, thresholds: [0.2, 0.55], minHoldFrames: 4 }],
      cfg: { python: PYTHON },
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    let tuned = view.lipTracks.find((item) => item.trackId === 'lip-1')
    assert.equal(tuned.fps, 30)
    assert.deepEqual(tuned.thresholds, [0.2, 0.55])
    assert.equal(tuned.minHoldFrames, 4)
    assert.ok(tuned.levels.length >= 55 && tuned.levels.length <= 65, 'fps=30 时 2s 音频应约 60 格')

    const beforeTune = sceneDeliverableState(taskNow, dir).digest
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: taskNow.scene.revision,
      ops: [{ op: 'update_lip_track', trackId: 'lip-1', thresholds: [0.15, 0.5], minHoldFrames: 3 }],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    tuned = view.lipTracks.find((item) => item.trackId === 'lip-1')
    assert.deepEqual(tuned.thresholds, [0.15, 0.5])
    assert.equal(tuned.minHoldFrames, 3)
    assert.notEqual(sceneDeliverableState(taskNow, dir).digest, beforeTune)

    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: taskNow.scene.revision,
        ops: [{ op: 'update_lip_track', trackId: 'lip-1', thresholds: [0.7, 0.2] }],
      }),
      /low < high/,
    )
    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: taskNow.scene.revision,
        ops: [{ op: 'update_lip_track', trackId: 'lip-manual', thresholds: [0.1, 0.4] }],
      }),
      /只能调自动 levels/,
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('analyze_lips labelMap：c/s/m/o 自定义嘴形可驱动；无交集不再静默成功；levels 源长给提示', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-mouth-map-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-mouth-map', name: 'mouth-map-test', git: { enabled: false }, tasks: [],
    }))
    const body = spriteBundle(dir)
    const audioPath = path.join(dir, 'voice.wav')
    fs.writeFileSync(audioPath, makeWav())
    const audio = importAsset(dir, audioPath, { alias: 'voice-map' })
    const shapes = {}
    for (const name of ['c', 's', 'm', 'o']) {
      const file = path.join(dir, 'mouth-' + name + '.png')
      fs.writeFileSync(file, png(4, 2, [80, 80, 80, 255]))
      shapes[name] = { assetId: importAsset(dir, file, { alias: 'mouth-map-' + name }).asset.id }
    }
    const task = createTask(dir, {
      title: '口型 labelMap', createdBy: 'test', canvas: { w: 16, h: 16 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 48 }),
    }).task
    let taskNow = getTask(dir, task.id)
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [
        { op: 'add_clip', assetId: audio.asset.id, startFrame: 0, durationFrames: 30 },
        { op: 'set_actor', actorId: 'ace', initialState: 'idle', states: { idle: { assetId: body.asset.id } }, transitions: [], mouth: { slot: { x: 1, y: 2 }, default: 'c', shapes } },
        { op: 'add_actor_clip', actorId: 'ace', startFrame: 0, durationFrames: 30 },
      ],
    })
    taskNow = getTask(dir, task.id)
    let view = sceneTaskView(taskNow, dir)
    const audioClipId = view.audioClips[0].clipId
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 1,
      ops: [{ op: 'analyze_lips', audioClipId }], cfg: { python: PYTHON },
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    const auto = view.lipTracks[0]
    assert.ok(lipLabelsOf(auto).includes('closed'))
    assert.match(view.lipTracks[0].levelsNotice, /当前 clip 可听窗口约 0–75 格/)
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 2,
      ops: [{ op: 'update_actor_clip', actorClipId: view.actorClips[0].actorClipId, patch: { lipTrackId: auto.trackId } }],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    // 默认 closed/half/open 与 c/s/m/o 无交集：必须报 problem，且嘴巴此刻全回退 c。
    assert.ok(view.problems.some((p) => p.clipId === auto.trackId && /无交集/.test(p.message)))
    assert.ok(view.actorClips[0].mouthKeys.every((key) => key === 'c'))
    assert.match(analyzeSceneReview(view).warnings.find((w) => w.id === 'problems')?.message || '', /无交集/)

    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 3,
      ops: [{ op: 'analyze_lips', audioClipId, trackId: auto.trackId, labelMap: { low: 'c', mid: 's', high: 'o' } }],
      cfg: { python: PYTHON },
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    const mapped = view.lipTracks.find((track) => track.trackId === auto.trackId)
    assert.deepEqual(mapped.labelMap, { low: 'c', mid: 's', high: 'o' })
    assert.deepEqual(Array.from(new Set(lipLabelsOf(mapped))), ['c', 's', 'o'])
    assert.ok(!view.problems.some((p) => /无交集/.test(p.message)))
    assert.ok(view.actorClips[0].mouthKeys.includes('s'))
    assert.ok(view.actorClips[0].mouthKeys.includes('o'))
    assert.ok(analyzeSceneReview(view).warnings.some((w) => w.id === 'lip-levels:' + auto.trackId))

    // thresholds 调参后仍保留 labelMap
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 4,
      ops: [{ op: 'update_lip_track', trackId: auto.trackId, thresholds: [0.2, 0.5] }],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.deepEqual(view.lipTracks.find((track) => track.trackId === auto.trackId).labelMap, { low: 'c', mid: 's', high: 'o' })
    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: 5,
        ops: [{ op: 'analyze_lips', audioClipId, trackId: auto.trackId, labelMap: { low: 'c', mid: 's' } }], cfg: { python: PYTHON },
      }),
      /labelMap\.high/,
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
