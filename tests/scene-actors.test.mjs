import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importSpriteBundle, resolveSpriteFrames } from '../lib/core/sprite-assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import {
  applySceneOps, confirmSceneDeliverable, initialScene, sceneDeliverableState, sceneRenderPlan, sceneTaskView,
} from '../lib/domain/scene-deliverable.js'

function makePng(w, h, rgb = [120, 80, 40]) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 4 + 1)] = 0
    for (let x = 0; x < w; x += 1) {
      const i = y * (w * 4 + 1) + 1 + x * 4
      raw[i] = rgb[0]; raw[i + 1] = rgb[1]; raw[i + 2] = rgb[2]; raw[i + 3] = 255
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

function spriteBundle(ws, name, loop, rgb) {
  const bundle = path.join(ws, '.tmp-' + name)
  fs.mkdirSync(path.join(bundle, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(bundle, 'frames/f0.png'), makePng(2, 2, rgb))
  fs.writeFileSync(path.join(bundle, 'frames/f1.png'), makePng(2, 2, rgb.map((v) => 255 - v)))
  fs.writeFileSync(path.join(bundle, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name, sourceKey: 'test:actor:' + name, canvas: { w: 2, h: 2 }, fps: 12, loop,
    anchor: { x: 1, y: 1 }, frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
  }))
  return importSpriteBundle(ws, bundle)
}

test('actor 状态机：idle loop → CLICK → wave once → ANIM_END → idle；actor clip 产出逐帧合成', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-actor-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-actor', name: 'actor-test', git: { enabled: false }, tasks: [],
    }))
    const idleImport = spriteBundle(dir, 'idle', true, [220, 120, 50])
    const idle = idleImport.asset
    const wave = spriteBundle(dir, 'wave', false, [40, 120, 220]).asset
    const task = createTask(dir, { title: '演员', createdBy: 'test', canvas: { w: 16, h: 16 }, deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 12 }) }).task

    const applied = await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 0,
      ops: [
        {
          op: 'set_actor', actorId: 'ace', name: '阿策', initialState: 'idle',
          states: { idle: { assetId: idle.id, loop: 'inherit' }, wave: { assetId: wave.id, loop: 'once' } },
          transitions: [
            { from: 'idle', event: 'CLICK', to: 'wave', guard: 'ctx.stateFrame >= 1' },
            { from: 'wave', event: 'ANIM_END', to: 'idle' },
          ],
        },
        { op: 'add_actor_clip', actorId: 'ace', startFrame: 0, durationFrames: 12 },
        { op: 'add_event', actorId: 'ace', event: 'CLICK', atFrame: 2 },
      ],
    })
    assert.equal(applied.sceneRevision, 1)
    let taskNow = getTask(dir, task.id)
    const view = sceneTaskView(taskNow, dir)
    assert.equal(view.actorCount, 1)
    assert.equal(view.actorClipCount, 1)
    assert.equal(view.actorClips.length, 1)
    assert.equal(view.actorClips[0].trace.length, 12)
    assert.equal(view.actorClips[0].trace[0].state, 'idle')
    assert.equal(view.actorClips[0].trace[2].state, 'wave')
    assert.equal(view.actorClips[0].trace[2].stateFrame, 0)
    assert.equal(view.actorClips[0].trace[5].state, 'wave')
    assert.equal(view.actorClips[0].trace[5].stateFrame, 3)
    assert.equal(view.actorClips[0].trace[6].state, 'idle')
    assert.equal(view.actorClips[0].trace[6].stateFrame, 0)
    assert.equal(view.actorClips[0].traceTransitions[0].event, 'CLICK')
    assert.equal(view.actorClips[0].traceTransitions[1].event, 'ANIM_END')

    // Guard 失败：同样的事件帧在状态第一帧不满足 ctx.stateFrame >= 1
    const unguarded = await applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 1, ops: [{ op: 'remove_event', eventId: 'ev-1' }, { op: 'add_event', actorId: 'ace', event: 'CLICK', atFrame: 0 }] })
    assert.equal(unguarded.sceneRevision, 2)
    taskNow = getTask(dir, task.id)
    assert.equal(sceneTaskView(taskNow, dir).actorClips[0].trace[0].state, 'idle')

    const plan = sceneRenderPlan(taskNow, dir)
    assert.equal(plan.clips.length, 12)
    assert.ok(plan.clips.every((clip) => clip.clipId.startsWith('actor:actorclip-1:')))
    const idleFrames = resolveSpriteFrames(dir, idleImport.version)
    assert.equal(plan.clips[0].file, idleFrames[0].abs)
    assert.equal(plan.clips[2].file, idleFrames[1].abs)
    assert.equal(plan.actorClips, undefined)

    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '状态机确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, true)
    await applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 2, ops: [{ op: 'set_actor', actorId: 'ace', name: '阿策改' }] })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, false)

  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
