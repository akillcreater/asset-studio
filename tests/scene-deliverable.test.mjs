import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { addAssetVersion, importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { getConfig } from '../lib/core/store.js'
import { auditTask } from '../lib/domain/audit.js'
import { taskProgress } from '../lib/domain/progress.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'
import {
  applySceneOps, confirmSceneDeliverable, deliverSceneDeliverable, exportSceneDeliverable,
  initialScene, sceneDeliverableState, sceneRenderPlan, sceneTaskView,
} from '../lib/domain/scene-deliverable.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7ZxioAAAAASUVORK5CYII=', 'base64')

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

test('scene 导演台 v0：pin 资产剪辑 → 确认 → 更新过期 → 再确认 → 导出 scene.json → 交付', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene', name: 'scene-test', git: { enabled: false }, tasks: [],
    }, null, 2))
    const task = createTask(dir, { title: '导演台测试', createdBy: 'test', canvas: { w: 64, h: 32 }, deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 48 }) }).task

    const imgPath = path.join(dir, 'bg.png')
    fs.writeFileSync(imgPath, PNG_1X1)
    const image = importAsset(dir, imgPath, { alias: 'bg' }).asset
    const wavPath = path.join(dir, 'hit.wav')
    fs.writeFileSync(wavPath, makeWav())
    const audio = importAsset(dir, wavPath, { alias: 'hit' }).asset

    let taskNow = getTask(dir, task.id)
    let state = sceneDeliverableState(taskNow, dir)
    assert.equal(state.confirmed, false)
    assert.equal(taskProgress(taskNow, state).next.label, '添加 clip')

    const first = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 0,
      ops: [{ op: 'add_clip', assetId: image.id }, { op: 'add_clip', assetId: audio.id, startFrame: 6 }],
    })
    assert.equal(first.sceneRevision, 1)
    taskNow = getTask(dir, task.id)
    assert.equal(taskNow.scene.clips.length, 1)
    assert.equal(taskNow.scene.audioClips.length, 1)
    const visual = taskNow.scene.clips[0]
    const sound = taskNow.scene.audioClips[0]
    assert.equal(visual.assetId, image.id); assert.equal(visual.assetVersion, 1); assert.equal(visual.durationFrames, 48)
    assert.equal(sound.assetId, audio.id); assert.equal(sound.assetVersion, 1); assert.equal(sound.startFrame, 6); assert.equal(sound.durationFrames, 12)
    assert.ok(visual.clipId !== sound.clipId)

    await assert.rejects(() => applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 0, ops: [{ op: 'set_scene', durationFrames: 60 }] }), /revision 已变化/)
    state = sceneDeliverableState(taskNow, dir)
    assert.equal(state.confirmed, false)
    assert.ok(state.digest.startsWith('sha256:'))
    assert.equal(taskProgress(taskNow, state).next.label, '确认这版')

    // pin 住 assetVersion 后，资产追加新版本不改当前场景 digest。
    const img2 = path.join(dir, 'bg2.png')
    fs.writeFileSync(img2, Buffer.concat([PNG_1X1, Buffer.from([0])]))
    addAssetVersion(dir, image.id, img2)
    assert.equal(sceneDeliverableState(getTask(dir, task.id), dir).digest, state.digest)

    await confirmSceneDeliverable({ workspaceDir: dir, task: getTask(dir, task.id), note: '测试确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    state = sceneDeliverableState(taskNow, dir)
    assert.equal(state.confirmed, true)
    assert.equal(state.decision.kind, 'scene')
    assert.equal(taskProgress(taskNow, state).next.label, '导出')
    assert.equal(auditTask({ workspaceDir: dir, task: taskNow }).ok, true)

    // 改 clip → digest 变、旧确认过期。
    const second = await applySceneOps({
      workspaceDir: dir, task: taskNow, expectedSceneRevision: 1,
      ops: [{ op: 'update_clip', clipId: visual.clipId, patch: { startFrame: 2, transform: { x: 12, scale: 1.5 } } }],
    })
    assert.equal(second.sceneRevision, 2)
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, false)
    await assert.rejects(() => exportSceneDeliverable({ workspaceDir: dir, task: taskNow, cfg: { python: PYTHON } }), /场景还没有确认/)

    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '重新确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    const exported = await exportSceneDeliverable({ workspaceDir: dir, task: taskNow, by: 'test', cfg: { python: PYTHON } })
    assert.equal(exported.kind, 'scene-export')
    assert.equal(exported.fileCount, 4)
    assert.equal(exported.video.codec, 'h264')
    assert.equal(exported.video.width, 64)
    assert.equal(exported.video.height, 32)
    assert.equal(exported.video.frameCount, 48)
    assert.equal(exported.video.durationMs, 2000)
    assert.equal(exported.audio.sampleRate, 48000)
    assert.equal(exported.audio.channels, 2)
    assert.equal(exported.audio.sampleCount, 96000)
    assert.ok(fs.statSync(path.join(dir, exported.dir, 'final.mp4')).size > 1000)
    assert.ok(fs.statSync(path.join(dir, exported.dir, 'audio.wav')).size > 1000)
    const sceneDoc = JSON.parse(fs.readFileSync(path.join(dir, exported.dir, 'scene.json'), 'utf8'))
    assert.equal(sceneDoc.kind, 'scene')
    assert.equal(sceneDoc.scene.clips[0].startFrame, 2)
    assert.equal(sceneDoc.scene.clips[0].transform.scale, 1.5)
    assert.equal(sceneDoc.scene.audioClips[0].assetId, audio.id)

    taskNow = getTask(dir, task.id)
    state = sceneDeliverableState(taskNow, dir)
    assert.equal(taskProgress(taskNow, state).next.label, '交付')
    const delivered = await deliverSceneDeliverable({ workspaceDir: dir, task: taskNow, note: 'ok', by: 'test', exportId: exported.exportId })
    const deliverDoc = JSON.parse(fs.readFileSync(path.join(dir, delivered.dir, 'deliver.json'), 'utf8'))
    assert.equal(deliverDoc.deliverableKind, 'scene')
    assert.equal(deliverDoc.files.length, 4)
    assert.equal(deliverDoc.confirmation.digest, state.digest)
    taskNow = getTask(dir, task.id)
    assert.equal(taskProgress(taskNow, state).stateLabel, '已交付')

    const view = sceneTaskView(taskNow, dir)
    assert.equal(view.clips.length, 1)
    assert.equal(view.clips[0].transform.scale, 1.5)
    assert.ok(view.availableAssets.some((asset) => asset.id === audio.id && asset.assetType === 'audio'))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('scene 空场景/缺引用不能确认，改场景会推进 revision 并让确认过期', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-missing-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'w2', name: 'w2', git: { enabled: false }, tasks: [] }))
    const task = createTask(dir, { title: '缺引用', createdBy: 'test', canvas: { w: 16, h: 16 }, deliverableKind: 'scene', scene: initialScene() }).task
    assert.equal(sceneTaskView(task, dir).clips.length, 0)
    await assert.rejects(() => confirmSceneDeliverable({ workspaceDir: dir, task, note: '', by: 'test' }), /场景为空/)

    const img = path.join(dir, 'tiny.png')
    fs.writeFileSync(img, PNG_1X1)
    const imported = importAsset(dir, img, { alias: 'tiny' }).asset
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: imported.id }] })
    let taskNow = getTask(dir, task.id)
    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '初次确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, true)

    await applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 1, ops: [{ op: 'set_scene', durationFrames: 90 }] })
    taskNow = getTask(dir, task.id)
    assert.equal(sceneDeliverableState(taskNow, dir).confirmed, false)
    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '再确认', by: 'test' })
    taskNow = getTask(dir, task.id)

    // 资产文件被外部删除：确认立即失效，不能再次确认。
    const assetFile = imported.versions[0].file
    fs.rmSync(path.join(dir, assetFile), { force: true })
    taskNow = getTask(dir, task.id)
    const missingState = sceneDeliverableState(taskNow, dir)
    assert.equal(missingState.confirmed, false)
    assert.ok(missingState.scene.missingReferenceCount >= 1)
    await assert.rejects(() => confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '', by: 'test' }), /缺失\/无效引用/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('scene 代码层：写入/更新即改 digest；draw ops 进入渲染计划并成功导出 MP4', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-code-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'w3', name: 'w3', git: { enabled: false }, tasks: [] }))
    const task = createTask(dir, { title: '代码层', createdBy: 'test', canvas: { w: 32, h: 24 }, deliverableKind: 'scene', scene: initialScene({ fps: 8, durationFrames: 4 }) }).task
    const code = [
      'const x = args.frame * 4',
      'return [',
      '  { type: "rect", x, y: 2, w: 4, h: 8, fill: "#ff0000" },',
      '  { type: "text", x: 2, y: 2, text: "hi", size: 10, color: "#ffffff" }',
      ']',
    ].join('\n')
    const added = await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_code_layer', code, startFrame: 0, durationFrames: 4, params: { step: 4 } }] })
    assert.match(added.changed[0], /^add_code_layer code-\d+$/)
    let taskNow = getTask(dir, task.id)
    assert.equal(taskNow.scene.codeLayers.length, 1)
    assert.equal(taskNow.scene.codeLayers[0].file, 'tasks/t-001/scene/code/code-1.js')
    assert.ok(fs.existsSync(path.join(dir, taskNow.scene.codeLayers[0].file)))
    assert.equal(sceneDeliverableState(taskNow, dir).scene.codeLayerCount, 1)

    const view = sceneTaskView(taskNow, dir)
    assert.match(view.codeLayers[0].code, /args\.frame \* 4/)
    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '代码层确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    const before = sceneDeliverableState(taskNow, dir)
    assert.equal(before.confirmed, true)
    const plan = sceneRenderPlan(taskNow, dir)
    assert.equal(plan.codeDraws.length, 4)
    assert.equal(plan.codeDraws[0][0].type, 'rect')
    assert.equal(plan.codeDraws[3][0].x, 12)

    await applySceneOps({ workspaceDir: dir, task: taskNow, expectedSceneRevision: 1, ops: [{ op: 'update_code_layer', layerId: 'code-1', code: code.replace('#ff0000', '#00ff00') }] })
    taskNow = getTask(dir, task.id)
    const after = sceneDeliverableState(taskNow, dir)
    assert.equal(after.confirmed, false)
    assert.notEqual(after.digest, before.digest)
    await confirmSceneDeliverable({ workspaceDir: dir, task: taskNow, note: '代码更新后确认', by: 'test' })
    taskNow = getTask(dir, task.id)
    const exported = await exportSceneDeliverable({ workspaceDir: dir, task: taskNow, by: 'test', cfg: { python: PYTHON } })
    assert.equal(exported.fileCount, 4)
    assert.equal(exported.video.frameCount, 4)
    assert.equal(exported.video.width, 32)
    assert.equal(exported.audio.sampleCount, 24000)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
