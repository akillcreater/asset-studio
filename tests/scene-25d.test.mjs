import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { getConfig } from '../lib/core/store.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { importAsset } from '../lib/core/assets.js'
import { applySceneOps, confirmSceneDeliverable, exportSceneDeliverable, initialScene, sceneRenderPlan, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { probeClipMotion } from '../lib/domain/scene-probe.js'
import { projectClipQuad, projectClipPoint, validateDepthTransform } from '../lib/domain/scene-25d.js'
import { runSceneReview } from '../lib/domain/scene-review.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

test('2.5D 透视层：projection、motion 字段/probe、review/export', async () => {
  // 纯投影：rotY 正角让左侧更近更高，canvas 中心不变
  const t = { x: 0, y: 0, scale: 1, rotation: 0, rotationY: 35, perspective: 700, z: 20 }
  const quad = projectClipQuad({ width: 100, height: 60, transform: t, canvasWidth: 200, canvasHeight: 120 })
  assert.equal(quad.length, 4)
  assert.ok(quad.flat().every(Number.isFinite))
  assert.ok(Math.hypot(quad[0][0] - quad[3][0], quad[0][1] - quad[3][1]) > Math.hypot(quad[1][0] - quad[2][0], quad[1][1] - quad[2][1]))
  const center = projectClipPoint(0, 0, { x: 8, y: -4 }, 200, 120)
  assert.ok(Math.abs(center[0] - 108) < 1e-9 && Math.abs(center[1] - 56) < 1e-9)
  assert.throws(() => validateDepthTransform({ z: 700, perspective: 700 }), /必须大于 z \+ 1/)

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-25d-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-25d-' + Date.now(), name: '25d-test', git: { enabled: false }, tasks: [] }))
    const png = path.join(dir, 'source.png')
    execFileSync(PYTHON, ['-c', 'from PIL import Image; Image.new("RGBA",(80,60),(220,90,40,255)).save(r"' + png.replace(/\\/g, '\\\\') + '")'], { timeout: 30000 })
    const asset = importAsset(dir, png, { alias: '25d-card' })
    const created = createTask(dir, { title: '25d scene', createdBy: 'test', canvas: { w: 200, h: 120 }, deliverableKind: 'scene', scene: initialScene({ fps: 12, durationFrames: 4 }) }).task
    let task = getTask(dir, created.id)
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: asset.asset.id, startFrame: 0, durationFrames: 4, transform: { x: 4, y: -3, scale: 1.1, rotation: 12, rotationY: 35, rotationX: -8, z: 20, perspective: 700 } }] })
    task = getTask(dir, created.id)
    let view = sceneTaskView(task, dir)
    const clip = view.clips[0]
    assert.equal(clip.transform.rotationY, 35); assert.equal(clip.transform.rotationX, -8); assert.equal(clip.transform.z, 20); assert.equal(clip.transform.perspective, 700)
    assert.equal(sceneRenderPlan(task, dir).clips[0].transform.rotationY, 35)

    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'set_clip_motion', clipId: clip.clipId, code: 'const i = Number(args.localFrame); return { rotationY: 35 + i * 8, rotationX: -8 + i * 3, z: 20 + i * 10 }' }] })
    task = getTask(dir, created.id)
    view = sceneTaskView(task, dir)
    const frames = view.clips[0].motion.frames
    assert.equal(frames.length, 4)
    assert.equal(frames[3].rotationY, 59); assert.equal(frames[3].z, 50)
    const report = probeClipMotion(view, clip.clipId, { samples: [0, 3], expect: { nonDecreasing: ['rotationY', 'z'] } })
    assert.equal(report.ok, true); assert.equal(report.samples[0].rotationY, 35)
    assert.ok(Number.isFinite(report.samples[0].bbox[0]))
    const review = await runSceneReview({ workspaceDir: dir, task, cfg: { python: PYTHON }, force: true })
    assert.ok(fs.existsSync(review.sheetPath))
    await confirmSceneDeliverable({ workspaceDir: dir, task, note: '2.5d', by: 'test' })
    task = getTask(dir, created.id)
    const exported = await exportSceneDeliverable({ workspaceDir: dir, task, by: 'test', cfg: { python: PYTHON } })
    assert.equal(exported.video.frameCount, 4)
    assert.ok(fs.existsSync(path.join(dir, exported.dir, 'final.mp4')))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
