import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import {
  applySceneOps, confirmSceneDeliverable, initialScene, sceneDeliverableState, sceneRenderPlan, sceneTaskView,
} from '../lib/domain/scene-deliverable.js'

function makePng(w, h, rgba) {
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

test('clip 动作脚本：逐帧求值 transform/opacity、renderPlan 共用、确认与非法返回值', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-motion-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-motion', name: 'motion-test', git: { enabled: false }, tasks: [],
    }))
    const imagePath = path.join(dir, 'motion.png')
    fs.writeFileSync(imagePath, makePng(4, 4, [40, 160, 220, 255]))
    const image = importAsset(dir, imagePath, { alias: 'motion-image' })
    const task = createTask(dir, {
      title: '动作脚本', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 12 }),
    }).task
    let taskNow = getTask(dir, task.id)
    const added = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [{ op: 'add_clip', assetId: image.asset.id, startFrame: 0, durationFrames: 12 }],
    })
    taskNow = getTask(dir, task.id)
    const clipId = sceneTaskView(taskNow, dir).clips[0].clipId
    const code = [
      'const t = args.localFrame / (args.durationFrames - 1)',
      'return { x: -10 + 20 * t, y: 2, scale: 3 * t, rotation: 30 * t, opacity: 1 - 0.5 * t }',
    ].join('\n')
    const applied = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 1,
      ops: [{ op: 'set_clip_motion', clipId, code, params: { seed: 7 } }],
    })
    assert.equal(applied.sceneRevision, 2)
    assert.match(applied.changed.join(' '), /set_clip_motion clip-1/)
    taskNow = getTask(dir, task.id)
    let view = sceneTaskView(taskNow, dir)
    assert.equal(view.clipCount, 1)
    assert.equal(view.clips[0].motion.file, 'tasks/t-001/scene/motion/clip-1.js')
    assert.equal(view.clips[0].motion.frames.length, 12)
    assert.deepEqual(view.clips[0].motion.frames[0], { x: -10, y: 2, scale: 0, rotation: 0, opacity: 1 })
    assert.equal(view.clips[0].motion.frames[11].x, 10)
    assert.equal(view.clips[0].motion.frames[11].scale, 3)
    assert.equal(view.clips[0].motion.frames[11].rotation, 30)
    assert.equal(view.clips[0].motion.frames[11].opacity, 0.5)
    assert.ok(Math.abs(view.clips[0].motion.frames[6].scale - 3 * 6 / 11) < 1e-12)
    assert.equal(view.problems.length, 0)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, false)

    const plan = sceneRenderPlan(taskNow, dir)
    assert.equal(plan.clips[0].motionFrames.length, 12)
    assert.deepEqual(plan.clips[0].motionFrames[11], view.clips[0].motion.frames[11])
    assert.equal(plan.clips[0].motionFrames[0].scale, 0)

    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '动作脚本确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, true)

    // 返回值里的未知字段应拒绝，且不推进 revision。
    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: 2,
        ops: [{ op: 'set_clip_motion', clipId, code: 'return { scale: 1, foo: 1 }' }],
      }),
      /不支持返回字段/,
    )
    assert.equal(getTask(dir, task.id).scene.revision, 2)

    await assert.rejects(
      () => applySceneOps({
        workspaceDir: dir, task: taskNow, expectedSceneRevision: 2,
        ops: [{ op: 'set_clip_motion', clipId, code: 'return { scale: 21 }' }],
      }),
      /scale 要在 0–20/,
    )
    assert.equal(getTask(dir, task.id).scene.revision, 2)

    // 改脚本文件 → sha/求值变化 → 旧确认过期。
    const scriptAbs = path.join(dir, view.clips[0].motion.file)
    fs.writeFileSync(scriptAbs, 'return { x: 1, y: 2, scale: 1, rotation: 0, opacity: 1 }', 'utf8')
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.clips[0].motion.frames[0].x, 1)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, false)

    // 运行错误会被记录到 problems 并阻止确认。
    fs.writeFileSync(scriptAbs, 'throw new Error("boom")', 'utf8')
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.match(JSON.stringify(view.problems), /boom/)
    await assert.rejects(() => confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: 'bad', by: 'test' }), /动作脚本运行错误/)
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 2,
      ops: [{ op: 'remove_clip_motion', clipId }],
    })
    taskNow = getTask(dir, task.id)
    view = sceneTaskView(taskNow, dir)
    assert.equal(view.clips[0].motion, undefined)
    assert.equal(view.problems.length, 0)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

function lossyPath(value, where = 'value', ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return ''
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0) ? '' : where + ' = ' + String(value)
  if (typeof value !== 'object') return where + ' = ' + typeof value
  if (ancestors.has(value)) return where + ' = circular'
  const proto = Object.getPrototypeOf(value)
  if (!(proto === Object.prototype || proto === null || (Array.isArray(value) && proto === Array.prototype))) return where + ' non-plain prototype'
  ancestors.add(value)
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) return where + '[' + index + '] missing'
      const issue = lossyPath(value[index], where + '[' + index + ']', ancestors)
      if (issue) { ancestors.delete(value); return issue }
    }
  } else {
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string') { ancestors.delete(value); return where + ' non-string key' }
      if (Object.getOwnPropertyDescriptor(value, key)?.enumerable !== true) { ancestors.delete(value); return where + '.' + key + ' non-enumerable' }
      const issue = lossyPath(value[key], where + '.' + key, ancestors)
      if (issue) { ancestors.delete(value); return issue }
    }
  }
  ancestors.delete(value)
  return ''
}

test('动作脚本结果 -0 归一：task_confirm 回执可被 lossless JSON 校验（不因 -0 报 invalid output）', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-motion-negative-zero-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-motion-negzero', name: 'motion-negzero-test', git: { enabled: false }, tasks: [],
    }))
    const imagePath = path.join(dir, 'negzero.png')
    fs.writeFileSync(imagePath, makePng(4, 4, [40, 160, 220, 255]))
    const image = importAsset(dir, imagePath, { alias: 'negzero-image' })
    const task = createTask(dir, {
      title: '动作脚本 -0', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 12 }),
    }).task
    let taskNow = getTask(dir, task.id)
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [{ op: 'add_clip', assetId: image.asset.id, startFrame: 0, durationFrames: 12 }],
    })
    taskNow = getTask(dir, task.id)
    const clipId = sceneTaskView(taskNow, dir).clips[0].clipId
    // 真实 t-014 的 clip-1 写法：e=0 时 -8*e / -4*e 得到 -0；旧版回执在这里被 DSH 拒绝。
    await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 1,
      ops: [{ op: 'set_clip_motion', clipId, code: 'const e = 0; return { x: -8 * e, y: -4 * e, scale: 1 };' }],
    })
    taskNow = getTask(dir, task.id)
    const view = sceneTaskView(taskNow, dir)
    assert.equal(Object.is(view.clips[0].motion.frames[0].x, 0), true)
    assert.equal(Object.is(view.clips[0].motion.frames[0].y, 0), true)
    const outcome = await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '负零回归', by: 'test' })
    const toolOutput = { taskId: task.id, decision: outcome.decision, commit: outcome.commit, assets: outcome.assets || [], warnings: outcome.warnings || [] }
    assert.equal(lossyPath(toolOutput), '', 'task_confirm 输出必须是 lossless JSON')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
