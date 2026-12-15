import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, confirmSceneDeliverable, initialScene } from '../lib/domain/scene-deliverable.js'
import { computeSceneStatus, renderSceneStatus } from '../lib/domain/scene-status.js'
import { computeTaskStatus, renderTaskStatus } from '../lib/domain/task-status.js'

function makePng(w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * (w * 4 + 1) + 1 + x * 4
    raw[i] = 30; raw[i + 1] = 120; raw[i + 2] = 210; raw[i + 3] = 255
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

test('scene_status: 交付闭环 gates 与唯一 nextAction（confirm→export→deliver→done）', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-status-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-status', name: 'scene-status-test', git: { enabled: false }, tasks: [],
    }))
    const file = path.join(dir, 'pixel.png'); fs.writeFileSync(file, makePng(4, 4))
    const imported = importAsset(dir, file, { alias: 'pixel' })
    let task = createTask(dir, {
      title: 'status', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 4 }),
    }).task

    let status = computeSceneStatus(task, dir)
    const unified = computeTaskStatus(task, dir)
    assert.equal(unified.kind, 'scene')
    assert.equal(unified.nextAction.action, 'add-content')
    assert.equal(unified.completion.total, status.completion.total)
    assert.match(renderTaskStatus(unified), /导演台状态/)
    assert.equal(status.completed, false)
    assert.equal(status.nextAction.action, 'add-content')
    assert.equal(status.checks.find((c) => c.id === 'content').ok, false)

    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: imported.asset.id, durationFrames: 4 }] })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.nextAction.action, 'confirm')
    assert.equal(status.checks.find((c) => c.id === 'content').ok, true)
    assert.equal(status.checks.find((c) => c.id === 'confirm').ok, false)

    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: task.scene.revision,
      ops: [{ op: 'set_group', groupId: 'shot-a', name: '开场', members: ['clip-1'], goal: '主角出现在画面中央', status: 'in_progress', acceptance: [{ id: 'ac-main', text: '主角可见', state: 'pending' }] }],
    })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.nextAction.action, 'review-groups')
    assert.equal(status.checks.find((c) => c.id === 'group-acceptance').ok, false)
    assert.equal(status.facts.groupProgress.acceptance.pending, 1)
    assert.match(renderSceneStatus(status), /review-groups|分组验收未全部通过/)
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: task.scene.revision,
      ops: [{ op: 'set_group', groupId: 'shot-a', status: 'review', acceptance: [{ id: 'ac-main', text: '主角可见', state: 'pass' }] }],
    })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.nextAction.action, 'confirm')
    assert.equal(status.checks.find((c) => c.id === 'group-acceptance').ok, true)
    assert.equal(status.facts.groupProgress.acceptance.passed, 1)

    await confirmSceneDeliverable({ workspaceDir: dir, task, note: '第一版', by: 'test' })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.nextAction.action, 'export')
    assert.equal(status.checks.find((c) => c.id === 'confirm').ok, true)
    assert.match(renderSceneStatus(status), /下一步：task_export/)

    const withExport = JSON.parse(JSON.stringify(task))
    const exportStage = withExport.stages.find((s) => s.id === 'export') || (withExport.stages.push({ id: 'export', results: [] }), withExport.stages.at(-1))
    exportStage.results = [{ id: 'sr-0001', deliverableDigest: status.digest }]
    status = computeSceneStatus(withExport, dir)
    assert.equal(status.nextAction.action, 'deliver')
    assert.equal(status.facts.exportCurrent, true)

    const withDeliver = JSON.parse(JSON.stringify(withExport))
    const deliverStage = withDeliver.stages.find((s) => s.id === 'deliver') || (withDeliver.stages.push({ id: 'deliver', results: [] }), withDeliver.stages.at(-1))
    deliverStage.results = [{ id: 'sr-0002', exportId: 'sr-0001' }]
    status = computeSceneStatus(withDeliver, dir)
    assert.equal(status.completed, true)
    assert.equal(status.nextAction.action, 'done')
    assert.equal(status.completion.passed, status.completion.total)
    assert.match(renderSceneStatus(status), /下一步：已完成/)

    // 只改过程性 group 验收/备注：内容 digest 不变，旧确认与导出不能被迫过期
    const digestBeforeGroupEdit = status.digest
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', status: 'in_progress', acceptance: [{ id: 'ac-main', text: '主角可见', state: 'pending' }] }] })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.digest, digestBeforeGroupEdit)
    assert.equal(status.checks.find((c) => c.id === 'confirm').ok, true)
    assert.equal(status.nextAction.action, 'review-groups')
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', status: 'review', acceptance: [{ id: 'ac-main', text: '主角可见', state: 'pass' }] }] })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.digest, digestBeforeGroupEdit)
    assert.equal(status.checks.find((c) => c.id === 'confirm').ok, true)

    // 内容变过但确认未更新 → 依然回 confirm，不能把 stale export 当完成
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'update_clip', clipId: 'clip-1', patch: { opacity: 0.5 } }] })
    task = getTask(dir, task.id)
    status = computeSceneStatus(task, dir)
    assert.equal(status.nextAction.action, 'confirm')
    assert.equal(status.checks.find((c) => c.id === 'confirm').ok, false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
