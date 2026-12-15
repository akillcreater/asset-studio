import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { addAssetVersion, getAsset, importAsset, listAssets } from '../lib/core/assets.js'
import { probeVideoFile, VIDEO_EXT } from '../lib/core/video-assets.js'
import { getConfig } from '../lib/core/store.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, confirmSceneDeliverable, exportSceneDeliverable, initialScene, sceneRenderPlan, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { runSceneReview } from '../lib/domain/scene-review.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

test('video asset v0: ffprobe 元数据、asset_import 自动 Type=video、去重、追加版本；video clip 端到端', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-video-assets-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-video-' + Date.now(), name: 'video-test', git: { enabled: false }, tasks: [] }))
    const file = path.join(dir, 'sample.mp4')
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=64x36:rate=12:duration=0.5', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.5', '-shortest', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', file], { timeout: 30000 })
    assert.ok(VIDEO_EXT.has('.mp4'))
    const facts = probeVideoFile(file)
    assert.equal(facts.w, 64); assert.equal(facts.h, 36)
    assert.equal(facts.fps, 12); assert.equal(facts.frameCount, 6)
    assert.ok(facts.durationMs >= 400 && facts.durationMs <= 600)
    assert.equal(facts.hasAudio, true)
    assert.equal(facts.codec, 'h264')
    assert.equal(facts.audioCodec, 'aac')
    assert.equal(facts.mime, 'video/mp4')

    const imported = importAsset(dir, file, { alias: 'sample-video' })
    assert.equal(imported.created, true)
    assert.equal(imported.asset.assetType, 'video')
    assert.equal(imported.version.fps, 12)
    assert.equal(imported.version.frameCount, 6)
    assert.equal(imported.version.hasAudio, true)
    assert.equal(imported.asset.role, 'video')
    assert.equal(listAssets(dir, { assetType: 'video' }).length, 1)
    assert.equal(listAssets(dir, { assetType: 'image' }).length, 0)
    const again = importAsset(dir, file)
    assert.equal(again.created, false)
    assert.equal(again.asset.id, imported.asset.id)
    assert.equal(getAsset(dir, imported.asset.id).versions.length, 1)

    // 追加不同类型版本会被拒绝；不存在 video 被当 image/ audio 的歧义
    const png = path.join(dir, 'not-video.png')
    fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7ZxioAAAAASUVORK5CYII=', 'base64'))
    assert.throws(() => addAssetVersion(dir, imported.asset.id, png), /资产类型不匹配/)

    // B-42：video asset → scene clip；逐帧缓存映射、sourceInMs/speed、review 与导出
    const created = createTask(dir, {
      title: 'video scene', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 12, durationFrames: 8 }),
    }).task
    let task = getTask(dir, created.id)
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 0,
      ops: [{ op: 'add_clip', assetId: imported.asset.id, startFrame: 0, durationFrames: 8, sourceInMs: 0, speed: 1, loop: 'loop' }],
    })
    task = getTask(dir, created.id)
    let view = sceneTaskView(task, dir)
    const clip = view.clips[0]
    assert.equal(clip.asset.assetType, 'video')
    assert.equal(clip.sourceInMs, 0); assert.equal(clip.speed, 1); assert.equal(clip.loop, 'loop')
    assert.equal(clip.videoFrames.length, 8)
    assert.ok(clip.videoFrames.every((file) => file && fs.existsSync(file)))
    assert.ok(new Set(clip.videoFrames).size < 8, 'loop 应按源序列长度回绕')
    const plan = sceneRenderPlan(task, dir)
    assert.equal(plan.clips[0].assetType, 'video')
    assert.deepEqual(plan.clips[0].videoFrames, clip.videoFrames)
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'update_clip', clipId: clip.clipId, patch: { sourceInMs: 100, speed: 2 } }] })
    task = getTask(dir, created.id)
    view = sceneTaskView(task, dir)
    assert.equal(view.clips[0].sourceInMs, 100); assert.equal(view.clips[0].speed, 2)
    assert.ok(view.clips[0].videoFrames.every((file) => !file || fs.existsSync(file)))
    const review = await runSceneReview({ workspaceDir: dir, task, cfg: { python: PYTHON }, force: true })
    assert.ok(fs.existsSync(review.sheetPath))
    await confirmSceneDeliverable({ workspaceDir: dir, task, note: 'video clip', by: 'test' })
    task = getTask(dir, created.id)
    const exported = await exportSceneDeliverable({ workspaceDir: dir, task, by: 'test', cfg: { python: PYTHON } })
    assert.equal(exported.video.frameCount, 8)
    assert.ok(fs.existsSync(path.join(dir, exported.dir, 'final.mp4')))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
