import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, buildSceneSnapshot, initialScene, sceneDigestOf, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { createSceneCheckpoint, listSceneCheckpoints, restoreSceneCheckpoint } from '../lib/domain/scene-checkpoint.js'
import { shouldQueueToolCall } from '../lib/domain/write-scope.js'

function makePng(w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * (w * 4 + 1) + 1 + x * 4
    raw[i] = 40; raw[i + 1] = 130; raw[i + 2] = 210; raw[i + 3] = 255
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

test('scene checkpoint/restore: 保存 scene + motion/code 源文件，restore append-only 生成新 revision 并恢复 digest', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-checkpoint-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-checkpoint', name: 'checkpoint-test', git: { enabled: false }, tasks: [],
    }))
    const imageFile = path.join(dir, 'pixel.png'); fs.writeFileSync(imageFile, makePng(4, 4))
    const imported = importAsset(dir, imageFile, { alias: 'pixel' })
    const created = createTask(dir, {
      title: 'checkpoint', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 12 }),
    }).task
    let task = getTask(dir, created.id)
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: imported.asset.id, durationFrames: 12 }] })
    task = getTask(dir, created.id)
    const clipId = 'clip-1'
    const codeA = 'return { x: args.localFrame * 2, y: 0, scale: 1, rotation: 0, opacity: 1 }'
    const codeB = 'return { x: 99, y: 0, scale: 0, rotation: 0, opacity: 1 }'
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'set_clip_motion', clipId, code: codeA }] })
    task = getTask(dir, created.id)
    const digestA = sceneDigestOf(buildSceneSnapshot(task, dir).snapshot)
    const cp = createSceneCheckpoint({ workspaceDir: dir, task, name: '开场基线', note: 'before editing', by: 'test' })
    assert.equal(cp.checkpointId, 'cp-0001')
    assert.equal(cp.revision, 2)
    assert.equal(cp.digest, digestA)
    assert.equal(cp.fileCount, 1)
    assert.equal(listSceneCheckpoints(dir, task.id).length, 1)
    assert.equal(shouldQueueToolCall('scene_checkpoint', { action: 'list' }), false)
    assert.equal(shouldQueueToolCall('scene_checkpoint', { action: 'create' }), true)
    assert.equal(shouldQueueToolCall('scene_restore', {}), true)

    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 2, ops: [{ op: 'set_clip_motion', clipId, code: codeB }] })
    task = getTask(dir, created.id)
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 3, ops: [{ op: 'set_group', groupId: 'shot-a', members: [clipId] }] })
    task = getTask(dir, created.id)
    const digestBeforeRestore = sceneDigestOf(buildSceneSnapshot(task, dir).snapshot)
    assert.notEqual(digestBeforeRestore, digestA)

    let result = await restoreSceneCheckpoint({ workspaceDir: dir, task, checkpointId: 'cp-0001', by: 'test' })
    assert.equal(result.sceneRevision, 5)
    assert.equal(result.restoredDigest, digestA)
    assert.equal(result.safetyCheckpointId, 'cp-0002')
    task = getTask(dir, created.id)
    let view = sceneTaskView(task, dir)
    assert.equal(sceneDigestOf(buildSceneSnapshot(task, dir).snapshot), digestA)
    assert.equal(view.clips[0].motion.code.trim(), codeA)
    assert.equal(view.clips[0].motion.frames[3].x, 6)
    assert.equal(view.groups.length, 0)
    assert.equal(task.scene.revision, 5)
    const listed = listSceneCheckpoints(dir, task.id)
    assert.equal(listed.length, 2)
    assert.equal(listed[1].name, 'pre-restore r4')
    assert.equal(listed[1].digest, digestBeforeRestore)
    await assert.rejects(() => restoreSceneCheckpoint({ workspaceDir: dir, task, checkpointId: 'cp-9999' }), /没有这个 checkpoint/)

    // 从安全点可以回到 restore 前的状态（仍旧追加新 revision）
    result = await restoreSceneCheckpoint({ workspaceDir: dir, task, checkpointId: 'cp-0002', by: 'test' })
    assert.equal(result.sceneRevision, 6)
    task = getTask(dir, created.id)
    assert.equal(sceneDigestOf(buildSceneSnapshot(task, dir).snapshot), digestBeforeRestore)
    // 检查点源文件文本校验失败时不能开始写入
    const cpFile = path.join(dir, 'tasks', task.id, 'scene', 'checkpoints', 'cp-0001.json')
    const raw = JSON.parse(fs.readFileSync(cpFile, 'utf8'))
    raw.files[0].text += '\n// tampered'
    fs.writeFileSync(cpFile, JSON.stringify(raw), 'utf8')
    await assert.rejects(() => restoreSceneCheckpoint({ workspaceDir: dir, task, checkpointId: 'cp-0001' }), /内容校验失败/)
    assert.equal(getTask(dir, created.id).scene.revision, 6)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
