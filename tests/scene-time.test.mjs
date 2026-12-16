import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createTask, getTask } from '../lib/core/workspace.js'
import { importAsset } from '../lib/core/assets.js'
import { createSceneToolDefs } from '../lib/tools/scene.js'
import { applySceneOps, initialScene } from '../lib/domain/scene-deliverable.js'
import {
  durationToFrames, expandFrameRange, formatTimecode, normalizeClipTimeFields,
  parseTimeSeconds, rangeToFrames, timeToFrame,
} from '../lib/domain/scene-time.js'

function makeWav(sampleRate = 8000, seconds = 1.5) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test('scene-time：秒/时间码 → 帧，固定四舍五入与半开区间', () => {
  assert.equal(parseTimeSeconds('00:01.500'), 1.5)
  assert.equal(parseTimeSeconds('1:02.5'), 62.5)
  assert.equal(parseTimeSeconds('00:00:01.500'), 1.5)
  assert.equal(timeToFrame('00:00.750', 24), 18)
  assert.equal(timeToFrame('00:01.500', 24), 36)
  assert.equal(timeToFrame('00:00:01.500', 24), 36)
  assert.equal(timeToFrame('0.75s', 24), 18)
  assert.equal(timeToFrame(0.125, 12), 2) // 1.5 → 向上取整到 2
  assert.equal(durationToFrames(0.75, 24), 18)
  assert.throws(() => durationToFrames(0.001, 24), /不足 1 帧/)
  assert.throws(() => timeToFrame('abc', 24), /不是有效时间/)
  assert.throws(() => timeToFrame('00:00:60.000', 24), /不是有效时间/)
  const r = rangeToFrames('00:00.750', '00:01.500', 24)
  assert.deepEqual({ s: r.startFrame, e: r.endFrameExclusive, d: r.durationFrames }, { s: 18, e: 36, d: 18 })
  assert.throws(() => rangeToFrames(1, 1, 24), /必须晚于/)
  assert.deepEqual(expandFrameRange(18, 18), Array.from({ length: 18 }, (_, i) => 18 + i))
  assert.equal(expandFrameRange(0, 2001), null)
  assert.equal(formatTimecode(1.5), '00:00:01.500')
})

test('normalizeClipTimeFields：秒糖、冲突与超界', () => {
  const out = normalizeClipTimeFields({ startSec: 0.75, durationSec: 0.75, inSec: 0.125 }, { fps: 24, sceneDurationFrames: 120 })
  assert.equal(out.startFrame, 18); assert.equal(out.durationFrames, 18); assert.equal(out.inFrame, 3)
  assert.equal(out.startSec, undefined); assert.equal(out.durationSec, undefined); assert.equal(out.inSec, undefined)
  const byEnd = normalizeClipTimeFields({ startSec: '00:00.750', endSec: '00:01.500' }, { fps: 24, sceneDurationFrames: 120 })
  assert.equal(byEnd.startFrame, 18); assert.equal(byEnd.durationFrames, 18)
  assert.throws(() => normalizeClipTimeFields({ startFrame: 0, startSec: 1 }, { fps: 24, sceneDurationFrames: 120 }), /不一致/)
  assert.throws(() => normalizeClipTimeFields({ durationSec: 1, durationFrames: 12 }, { fps: 24, sceneDurationFrames: 120 }), /不一致/)
  assert.throws(() => normalizeClipTimeFields({ startSec: 1.9, durationSec: 0.5 }, { fps: 24, sceneDurationFrames: 48 }), /超出场景时长/)
})

test('scene_apply 秒糖：一次批量 add_clip、update_clip，冲突整批不写；scene_time 可预览', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-time-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-time', name: 'time-test', git: { enabled: false }, tasks: [] }))
    const task = createTask(dir, { title: 'time test', createdBy: 'test', canvas: { w: 64, h: 32 }, deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 48 }) }).task
    const wavPath = path.join(dir, 'hit.wav')
    fs.writeFileSync(wavPath, makeWav())
    const audio = importAsset(dir, wavPath, { alias: 'hit' }).asset

    let taskNow = getTask(dir, task.id)
    let result = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [
        { op: 'add_clip', assetId: audio.id, startSec: 0, durationSec: 1, loop: true, gainDb: -18 },
        { op: 'add_clip', assetId: audio.id, startSec: '00:00.750', endSec: '00:01.500', inSec: 0.125, gainDb: -6 },
      ],
    })
    assert.equal(result.sceneRevision, 1)
    taskNow = getTask(dir, task.id)
    let clips = taskNow.scene.audioClips
    assert.equal(clips.length, 2)
    assert.equal(clips[0].startFrame, 0); assert.equal(clips[0].durationFrames, 24); assert.equal(clips[0].loop, true)
    assert.equal(clips[1].startFrame, 18); assert.equal(clips[1].durationFrames, 18); assert.equal(clips[1].inFrame, 3)

    result = await applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 1, ops: [{ op: 'update_clip', clipId: clips[0].clipId, patch: { startSec: 1.0, durationSec: 0.5 } }] })
    assert.equal(result.sceneRevision, 2)
    taskNow = getTask(dir, task.id)
    clips = taskNow.scene.audioClips
    assert.equal(clips[0].startFrame, 24); assert.equal(clips[0].durationFrames, 12)

    const revBefore = taskNow.scene.revision
    const countBefore = taskNow.scene.audioClips.length
    await assert.rejects(() => applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: revBefore,
      ops: [
        { op: 'add_clip', assetId: audio.id, startSec: 0, durationSec: 0.5 },
        { op: 'add_clip', assetId: audio.id, startFrame: 0, startSec: 1.0 },
      ],
    }), /不一致/)
    taskNow = getTask(dir, task.id)
    assert.equal(taskNow.scene.revision, revBefore)
    assert.equal(taskNow.scene.audioClips.length, countBefore)

    const defs = createSceneToolDefs({ resolveWorkspace: () => ({ workspaceDir: dir }), sessionOf: () => '', text: (s) => ({ text: s }), getConfig: () => ({}) })
    const timeTool = defs.find((def) => def.name === 'scene_time')
    assert.ok(timeTool)
    const report = await timeTool.execute({
      taskId: task.id,
      times: ['0.75s', '1.5s', '00:00:01.500'],
      ranges: [{ id: 'whoosh', start: '00:00.750', end: '00:01.500' }],
      expand: true,
    }, {})
    assert.equal(report.fps, 24)
    assert.deepEqual(report.times.map((x) => x.frame), [18, 36, 36])
    assert.equal(report.ranges[0].startFrame, 18); assert.equal(report.ranges[0].endFrameExclusive, 36)
    assert.equal(report.ranges[0].durationFrames, 18); assert.equal(report.ranges[0].frames[0], 18); assert.equal(report.ranges[0].frames.at(-1), 35)
    assert.equal(report.problems.length, 0)
    const bad = await timeTool.execute({ taskId: task.id, ranges: [{ id: 'too-late', start: 4, end: 5 }], times: ['nope'] }, {})
    assert.ok(bad.problems.some((x) => /不是有效时间/.test(x)))
    assert.ok(bad.problems.some((x) => /超出场景时长/.test(x)))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
