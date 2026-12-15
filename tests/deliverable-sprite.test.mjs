import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'

import { registerCapability } from '../lib/core/capabilities.js'
import { getAsset, updateAsset } from '../lib/core/assets.js'
import { importSpriteBundle } from '../lib/core/sprite-assets.js'
import { getTask, readManifest } from '../lib/core/workspace.js'
import { createTaskWithReference } from '../lib/core/workspace.js'
import { confirmDeliverable, deliverDeliverable, deliverableState, exportDeliverable } from '../lib/domain/deliverables.js'
import { deliverableSnapshot, isDeliverableExportCurrent } from '../lib/domain/deliverables.js'
import { spriteDeliverableState, spriteFrameHistory, spriteTaskView } from '../lib/domain/sprite-deliverable.js'
import { applySpriteFrameEdit, beginSpriteFrameEdit, discardSpriteFrameEdit, restoreSpriteFrameRevision, spriteEditPulse, spritePendingEdits } from '../lib/domain/sprite-frame-edit.js'
import { taskProgress } from '../lib/domain/progress.js'
import { computeTaskStatus, renderTaskStatus } from '../lib/domain/task-status.js'
import { spriteRead, renderSpriteRead } from '../lib/domain/sprite-read.js'
import { runSpriteReview, renderSpriteReviewText } from '../lib/domain/sprite-review.js'
import { auditTask } from '../lib/domain/audit.js'
import { handoffPreview } from '../lib/domain/handoff.js'
import { runPublish } from '../lib/domain/publish.js'
import { readSpriteExportLedger } from '../lib/domain/sprite-export-runner.js'
import { buildTaskDetail } from '../lib/io/routes.js'
import { buildTaskContext } from '../lib/domain/context.js'
import { createAssetToolDefs } from '../lib/tools/assets.js'
import { createTaskToolDefs } from '../lib/tools/task.js'
import '../lib/io/engine.js'
import { getConfig } from '../lib/core/store.js'
import { resolvePython } from '../lib/io/engine.js'

const PYTHON = resolvePython(getConfig())

function makePng(w, h, color = [255, 70, 40, 255]) {
  const row = Buffer.alloc(w * 4 + 1)
  row[0] = 0
  for (let x = 0; x < w; x += 1) for (let c = 0; c < 4; c += 1) row[1 + x * 4 + c] = color[c]
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

function makeWorkspace(root) {
  const ws = path.join(root, 'ws')
  fs.mkdirSync(path.join(ws, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true })
  fs.writeFileSync(path.join(ws, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-sprite-deliverable', name: 'sprite deliverable',
    stages: ['input', 'layers', 'export', 'deliver'], git: { enabled: false, reason: 'test' }, tasks: [],
  }, null, 2))
  const bundle = path.join(root, 'bundle')
  fs.mkdirSync(path.join(bundle, 'frames'), { recursive: true })
  fs.writeFileSync(path.join(bundle, 'frames/f0.png'), makePng(2, 2))
  fs.writeFileSync(path.join(bundle, 'frames/f1.png'), makePng(2, 2, [20, 120, 200, 255]))
  fs.writeFileSync(path.join(bundle, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, name: '交付测试', sourceKey: 'test:sprite-deliverable', canvas: { w: 2, h: 2 }, fps: 12, loop: true, anchor: { x: 1, y: 1 },
    frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
  }))
  fs.writeFileSync(path.join(ws, 'scripts/fake-export.mjs'), [
    "import fs from 'node:fs'",
    "import path from 'node:path'",
    "const argv = process.argv.slice(2)",
    "const at = (name) => argv[argv.indexOf(name) + 1]",
    "const input = at('--in'); const out = at('--out'); const params = JSON.parse(at('--params') || '{}')",
    "const manifest = JSON.parse(fs.readFileSync(path.join(input, 'manifest.json'), 'utf8'))",
    "fs.copyFileSync(path.join(input, 'frames/frame_000.png'), path.join(out, 'sheet.png'))",
    "fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ name: manifest.name, count: manifest.frames.length, fps: manifest.fps, tag: params.tag || '' }))",
    "console.log(JSON.stringify({ ok: true, files: ['sheet.png', { path: 'meta.json' }] }))",
  ].join('\n'))
  registerCapability(ws, 'fake-sprite-export', { kind: 'sprite-export', script: './scripts/fake-export.mjs', label: '假精灵导出' })
  return { ws, bundle }
}

test('sprite 第二个 adapter：task_confirm→export→deliver 全链，版本变化使确认过期', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-deliverable-sprite-'))
  try {
    const { ws, bundle } = makeWorkspace(root)
    const imported = importSpriteBundle(ws, bundle)
    const created = createTaskWithReference(ws, { title: '精灵交付', deliverableKind: 'sprite', spriteAssetId: imported.asset.id, createdBy: 'agent' })
    assert.equal(created.deliverableKind, 'sprite')
    assert.equal(created.spriteAssetId, imported.asset.id)
    let task = getTask(ws, created.taskId)
    let detail = buildTaskDetail(ws, task)
    assert.equal(detail.deliverableKind, 'sprite')
    assert.equal(detail.spriteTask.frameCount, 2)
    assert.equal(detail.spriteTask.frames[0].exists, true)
    assert.equal(detail.spriteTask.fps, 12)
    assert.equal(detail.spriteTask.loop, true)
    assert.deepEqual(detail.spriteTask.spec, { canvas: { w: 2, h: 2 }, fps: 12, frameCount: 2, loop: true, anchor: { x: 1, y: 1 } })
    const initialContext = buildTaskContext({ workspaceDir: ws, task, includeCapabilities: false })
    assert.deepEqual(initialContext.deliverable.spec, detail.spriteTask.spec)
    assert.equal(initialContext.deliverable.versionRule, 'same-spec-content-only')
    assert.equal(initialContext.deliverable.spriteVersion, 1)
    assert.equal(initialContext.deliverable.pendingCount, 0)
    assert.deepEqual(initialContext.deliverable.frameHistory, { totalFrames: 2, changedFrameCount: 0, changedFrames: [] })
    assert.equal(detail.progress.next.id, 'confirm')
    assert.equal(spriteTaskView(task, ws).frames.length, 2)
    assert.equal(spriteTaskView(task, ws).frames[0].dirty, false)
    assert.equal(detail.spriteFrameHistory['0'].length, 1)
    assert.equal(detail.spriteFrameHistory['0'][0].revision, 1)
    assert.equal(detail.spriteFrameHistory['0'][0].isCurrent, true)
    assert.equal(detail.spriteFrameHistory['0'][0].source.kind, 'sprite-import')
    assert.equal(spriteFrameHistory(task, ws)['1'][0].introducedInSpriteVersion, 1)
    let state = deliverableState(task, ws)
    assert.equal(state.confirmed, false)
    assert.equal(state.digest, imported.version.digest)
    assert.equal(taskProgress(task, state).next.id, 'confirm')
    const unified = computeTaskStatus(task, ws)
    assert.equal(unified.kind, 'sprite'); assert.equal(unified.nextAction.action, 'confirm')
    assert.match(renderTaskStatus(unified), /精灵交付闭环/)
    const overview = spriteRead(task, ws)
    assert.equal(overview.frameCount, 2); assert.equal(overview.pendingCount, 0); assert.equal(overview.changedFrameCount, 0)
    assert.match(renderSpriteRead(overview), /精灵概览/)
    const framePage = spriteRead(task, ws, { detail: 'list', kind: 'frames', offset: 0, limit: 1 })
    assert.equal(framePage.rows.length, 1); assert.equal(framePage.nextOffset, 1)
    const frame0 = spriteRead(task, ws, { detail: 'item', frameIndex: 0 })
    assert.equal(frame0.frame.index, 0); assert.equal(frame0.frame.exists, true); assert.equal(frame0.frame.revisionCount, 1)
    const review = await runSpriteReview({ workspaceDir: ws, task, cfg: { python: PYTHON }, frames: [0, 1], cols: 2, tileWidth: 16, force: true })
    assert.ok(fs.existsSync(review.sheetPath)); assert.equal(review.facts.frameCount, 2)
    assert.ok(review.facts.alphaCoverage && review.facts.alphaCoverage.avgCoverage > 0)
    assert.ok(review.facts.loopSeam && Number.isFinite(review.facts.loopSeam.meanAbsDiff))
    assert.match(renderSpriteReviewText(review), /精灵评审/)

    await assert.rejects(() => exportDeliverable({ workspaceDir: ws, task, capability: 'fake-sprite-export' }), /还没有确认/)
    const confirmed = await confirmDeliverable({ workspaceDir: ws, task, note: '两帧动作一致', by: 'agent' })
    assert.equal(confirmed.decision.kind, 'sprite')
    assert.equal(confirmed.decision.deliverableKind, 'sprite')
    assert.equal(confirmed.decision.sprite.version, 1)
    assert.equal(getAsset(ws, imported.asset.id).asset.status, 'approved')
    task = getTask(ws, created.taskId)
    state = deliverableState(task, ws)
    assert.equal(state.confirmed, true)
    assert.equal(deliverableSnapshot(getTask(ws, created.taskId), ws)[0].assetId, imported.asset.id)
    assert.equal(auditTask({ workspaceDir: ws, task: getTask(ws, created.taskId) }).level, 'ok')
    const preview = handoffPreview({ workspaceDir: ws, task: getTask(ws, created.taskId), revision: 2 })
    assert.equal(preview.subjectKind, 'sprite')
    assert.match(preview.subjectLine, /精灵资产/)
    assert.equal(preview.confirmed, true)
    assert.match(preview.changeSummary, /一致/)
    assert.equal(taskProgress(task, state).next.id, 'export')

    const exported = await exportDeliverable({ workspaceDir: ws, task, capability: 'fake-sprite-export', params: { tag: 'x' } })
    assert.equal(exported.kind, 'sprite-export')
    assert.equal(exported.fileCount, 2)
    assert.equal(exported.capability, 'fake-sprite-export')
    assert.equal(readSpriteExportLedger(ws).exports.length, 1)
    task = getTask(ws, created.taskId)
    assert.equal(task.stages.find((stage) => stage.id === 'export').results.at(-1).kind, 'sprite-export')
    assert.equal(task.stages.find((stage) => stage.id === 'export').results.at(-1).deliverableKind, 'sprite')
    assert.equal(readManifest(ws).tasks[0].stages.find((stage) => stage.id === 'export').results.at(-1).deliverableDigest, state.digest)
    assert.equal(isDeliverableExportCurrent(task, task.stages.find((stage) => stage.id === 'export').results.at(-1), ws), true)
    const target = path.join(root, 'published')
    fs.mkdirSync(target, { recursive: true })
    const published = await runPublish({ workspaceDir: ws, task, dir: target, by: 'agent' })
    assert.equal(fs.existsSync(published.zip), true)
    assert.equal(taskProgress(task, state).next.id, 'deliver')

    const delivered = await deliverDeliverable({ workspaceDir: ws, task, note: '发给下游', by: 'agent' })
    assert.equal(delivered.fileCount, 2)
    const deliverDoc = JSON.parse(fs.readFileSync(path.join(ws, delivered.dir, 'deliver.json'), 'utf8'))
    assert.equal(deliverDoc.kind, 'sprite-deliverable')
    assert.equal(deliverDoc.deliverableKind, 'sprite')
    assert.equal(deliverDoc.confirmation.digest, state.digest)
    assert.equal(deliverDoc.deliverable.assetId, imported.asset.id)
    assert.equal(deliverDoc.files.length, 2)
    task = getTask(ws, created.taskId)
    assert.equal(taskProgress(task, state).next, null)
    assert.equal(taskProgress(task, state).doneCount, 5)

    // 新版本进入同一精灵资产：旧确认失效，旧导出不能直接交付
    const bundle2 = path.join(root, 'bundle2')
    fs.mkdirSync(path.join(bundle2, 'frames'), { recursive: true })
    fs.writeFileSync(path.join(bundle2, 'frames/f0.png'), makePng(2, 2, [1, 2, 3, 255]))
    fs.writeFileSync(path.join(bundle2, 'frames/f1.png'), makePng(2, 2, [4, 5, 6, 255]))
    fs.writeFileSync(path.join(bundle2, 'manifest.json'), JSON.stringify({
      schemaVersion: 1, name: '交付测试', sourceKey: 'test:sprite-deliverable', canvas: { w: 2, h: 2 }, fps: 12, loop: true, anchor: { x: 1, y: 1 },
      frames: [{ index: 0, file: 'frames/f0.png' }, { index: 1, file: 'frames/f1.png' }],
    }))
    importSpriteBundle(ws, bundle2)
    assert.equal(getAsset(ws, imported.asset.id).asset.currentVersion, 2)
    task = getTask(ws, created.taskId)
    state = spriteDeliverableState(task, ws)
    assert.equal(state.confirmed, false)
    assert.equal(isDeliverableExportCurrent(task, task.stages.find((stage) => stage.id === 'export').results.at(-1), ws), false)
    assert.equal(auditTask({ workspaceDir: ws, task }).level, 'warn')
    assert.equal(handoffPreview({ workspaceDir: ws, task, revision: 3 }).confirmed, false)
    await assert.rejects(() => exportDeliverable({ workspaceDir: ws, task, capability: 'fake-sprite-export' }), /还没有确认/)
    await assert.rejects(() => deliverDeliverable({ workspaceDir: ws, task, by: 'agent' }), /还没有确认/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('sprite 帧外部编辑：workbench 工作副本 → 校验 → 新版本，旧版帧不动、确认过期', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-frame-edit-'))
  try {
    const { ws, bundle } = makeWorkspace(root)
    const imported = importSpriteBundle(ws, bundle)
    const created = createTaskWithReference(ws, { title: '精灵帧编辑', deliverableKind: 'sprite', spriteAssetId: imported.asset.id, createdBy: 'agent' })
    const before = getAsset(ws, imported.asset.id)
    const oldV1 = before.versions.find((row) => Number(row.version) === 1)
    const originalSha = oldV1.frames[0].sha256
    const oldFrameAbs = spriteTaskView(getTask(ws, created.taskId), ws).frames[0].abs
    await confirmDeliverable({ workspaceDir: ws, task: getTask(ws, created.taskId), by: 'agent' })
    assert.equal(deliverableState(getTask(ws, created.taskId), ws).confirmed, true)

    const edit = beginSpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 0 })
    assert.equal(edit.reused, false)
    assert.match(edit.relative.replace(/\\/g, '/'), /^workbench\/sessions\/.+sprite-edits/)
    assert.equal(fs.existsSync(edit.absPath), true)
    assert.notEqual(path.resolve(edit.absPath), path.resolve(oldFrameAbs))
    assert.equal(fs.readFileSync(edit.absPath).equals(fs.readFileSync(oldFrameAbs)), true)
    let pending = spritePendingEdits(ws, getTask(ws, created.taskId))
    assert.equal(pending.length, 1)
    assert.equal(pending[0].state, 'opened')
    assert.equal(pending[0].workSha256, originalSha)
    const pulseAfterOpen = spriteEditPulse(ws)
    assert.equal(Boolean(pulseAfterOpen), true)

    // 未改文件直接保存应拒绝；改工作副本后保存 → v2
    await assert.rejects(() => applySpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 0 }), /没有变化/)
    fs.writeFileSync(edit.absPath, makePng(2, 2, [9, 8, 7, 255]))
    pending = spritePendingEdits(ws, getTask(ws, created.taskId))
    assert.equal(pending[0].state, 'modified')
    assert.notEqual(pending[0].workSha256, originalSha)
    assert.notEqual(spriteEditPulse(ws), pulseAfterOpen)
    assert.equal(buildTaskDetail(ws, getTask(ws, created.taskId)).spritePendingEdits[0].state, 'modified')
    const applied = await applySpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 0 })
    assert.equal(applied.previousVersion, 1)
    assert.equal(applied.version, 2)
    const after = getAsset(ws, imported.asset.id)
    assert.equal(after.asset.currentVersion, 2)
    assert.equal(after.asset.status, 'draft')
    assert.equal(after.versions.length, 2)
    const newV2 = after.versions.find((row) => Number(row.version) === 2)
    assert.notEqual(newV2.digest, oldV1.digest)
    assert.equal(newV2.frames[0].sha256 === originalSha, false)
    assert.equal(newV2.frames[1].sha256, oldV1.frames[1].sha256)
    // 旧版本及其正式帧文件保持不变
    const oldV1Again = after.versions.find((row) => Number(row.version) === 1)
    assert.equal(oldV1Again.frames[0].sha256, originalSha)
    assert.equal(fs.readFileSync(oldFrameAbs).equals(fs.readFileSync(path.join(ws, 'assets', oldV1.frames[0].assetId, 'v' + oldV1.frames[0].assetVersion + '.png'))), true)
    const task = getTask(ws, created.taskId)
    const state = deliverableState(task, ws)
    assert.equal(state.version, undefined)
    assert.equal(state.digest, newV2.digest)
    assert.equal(state.confirmed, false)
    assert.equal(taskProgress(task, state).next.id, 'confirm')
    const detail = buildTaskDetail(ws, task)
    assert.equal(detail.spriteTask.version, 2)
    assert.equal(detail.spriteTask.frames[0].sha256, newV2.frames[0].sha256)
    assert.equal(detail.spriteFrameHistory['0'].length, 2)
    assert.equal(detail.spriteFrameHistory['0'][0].revision, 1)
    assert.equal(detail.spriteFrameHistory['0'][0].isCurrent, false)
    assert.equal(detail.spriteFrameHistory['0'][0].lastSeenInSpriteVersion, 1)
    assert.equal(detail.spriteFrameHistory['0'][1].revision, 2)
    assert.equal(detail.spriteFrameHistory['0'][1].isCurrent, true)
    assert.equal(detail.spriteFrameHistory['0'][1].introducedInSpriteVersion, 2)
    assert.equal(detail.spriteFrameHistory['0'][1].source.kind, 'sprite-frame-edit')
    assert.equal(detail.spriteFrameHistory['0'][1].sha256, newV2.frames[0].sha256)
    assert.equal(detail.spriteFrameHistory['1'].length, 1)
    assert.equal(detail.spriteFrameHistory['1'][0].isCurrent, true)
    assert.equal(detail.spritePendingEdits.length, 0)
    assert.equal(spriteEditPulse(ws), '')
    const taskGetTool = createTaskToolDefs({
      text: (value) => String(value), sessionOf: () => 'session-sprite-edit',
      resolveWorkspace: () => ({ workspaceDir: ws }), getTask, openJobs: () => [],
      isConfirmed: deliverableState, reviewStale: () => ({ stale: false, changed: [] }),
    }).find((item) => item.name === 'task_get')
    const card = await taskGetTool.execute({ taskId: created.taskId }, {})
    assert.equal(card.mode, 'card')
    assert.equal(card.task.id, created.taskId)
    assert.equal(card.task.stages, undefined)
    assert.equal(card.next.id, 'confirm')
    assert.equal(card.deliverable.spriteVersion, 2)
    assert.equal(card.deliverable.pendingCount, 0)
    assert.equal(card.deliverable.frameHistory.changedFrameCount, 1)
    assert.equal(card.deliverable.frameHistory.changedFrames[0].frameIndex, 0)
    const cardText = String(taskGetTool.output.render({}, card))
    assert.match(cardText, new RegExp(card.task.id))
    assert.match(cardText, /下一步：确认这版/)
    const changedOverview = spriteRead(task, ws)
    assert.equal(changedOverview.changedFrameCount, 1)
    assert.equal(changedOverview.changedRangeCount, 1)
    const changedRanges = spriteRead(task, ws, { detail: 'list', kind: 'ranges' })
    assert.equal(changedRanges.rows[0].from, 0); assert.equal(changedRanges.rows[0].to, 0)
    const workDetail = await taskGetTool.execute({ taskId: created.taskId, detail: 'work' }, {})
    assert.ok(Array.isArray(workDetail.task.stages))
    assert.ok(Array.isArray(workDetail.task.stages[0].results))
    assert.equal(workDetail.deliverable.spriteVersion, 2)
    const fullDetail = await taskGetTool.execute({ taskId: created.taskId, detail: 'full' }, {})
    assert.ok(Array.isArray(fullDetail.task.stages))
    const editAgain = beginSpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 0 })
    fs.writeFileSync(editAgain.absPath, makePng(2, 2, [77, 66, 55, 255]))
    assert.equal(spritePendingEdits(ws, task)[0].state, 'modified')
    const pendingContext = buildTaskContext({ workspaceDir: ws, task, includeCapabilities: false })
    assert.equal(pendingContext.deliverable.pendingEdits.length, 1)
    assert.equal(pendingContext.deliverable.pendingEdits[0].state, 'modified')
    assert.equal(pendingContext.deliverable.pendingCount, 1)
    assert.equal(pendingContext.deliverable.spriteVersion, 2)
    assert.equal(pendingContext.deliverable.frameHistory.changedFrameCount, 1)
    assert.equal(pendingContext.deliverable.frameHistory.changedFrames[0].frameIndex, 0)
    assert.equal(pendingContext.deliverable.frameHistory.changedFrames[0].revisionCount, 2)
    await assert.rejects(() => restoreSpriteFrameRevision({ workspaceDir: ws, taskId: created.taskId, frameIndex: 0, revision: 1 }), /待保存/)
    beginSpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 1 })
    await assert.rejects(() => applySpriteFrameEdit({ workspaceDir: ws, sessionId: 'session-sprite-edit', taskId: created.taskId, frameIndex: 0 }), /其它帧的待保存/)
    assert.equal(discardSpriteFrameEdit({ workspaceDir: ws, taskId: created.taskId, frameIndex: 1 }).discarded, true)
    const discarded = discardSpriteFrameEdit({ workspaceDir: ws, taskId: created.taskId, frameIndex: 0 })
    assert.equal(discarded.discarded, true)
    assert.equal(spritePendingEdits(ws, task).length, 0)
    assert.equal(getAsset(ws, imported.asset.id).asset.currentVersion, 2)

    const restored = await restoreSpriteFrameRevision({ workspaceDir: ws, taskId: created.taskId, frameIndex: 0, revision: 1 })
    assert.equal(restored.previousVersion, 2)
    assert.equal(restored.version, 3)
    assert.equal(restored.digest, oldV1.digest)
    const restoredAsset = getAsset(ws, imported.asset.id).asset
    assert.equal(restoredAsset.currentVersion, 3)
    assert.equal(restoredAsset.status, 'draft')
    const restoredV3 = restoredAsset.versions.find((row) => Number(row.version) === 3)
    assert.equal(restoredV3.source.kind, 'sprite-frame-restore')
    assert.equal(restoredV3.source.baseVersion, 2)
    assert.equal(restoredV3.source.restoredFromRevision, 1)
    assert.equal(restoredV3.source.restoredFromSpriteVersion, 1)
    assert.equal(restoredV3.source.restoredFromSha256, originalSha)
    assert.equal(restoredV3.frames[0].assetId, oldV1.frames[0].assetId)
    assert.equal(restoredV3.frames[0].sha256, originalSha)
    const restoredDetail = buildTaskDetail(ws, getTask(ws, created.taskId))
    assert.equal(restoredDetail.spriteTask.version, 3)
    assert.equal(restoredDetail.spriteFrameHistory['0'].length, 3)
    assert.equal(restoredDetail.spriteFrameHistory['0'][2].revision, 3)
    assert.equal(restoredDetail.spriteFrameHistory['0'][2].repeatsRevision, 1)
    assert.equal(restoredDetail.spriteFrameHistory['0'][2].isCurrent, true)
    assert.equal(restoredDetail.spriteFrameHistory['0'][2].source.kind, 'sprite-frame-restore')
    assert.equal(deliverableState(getTask(ws, created.taskId), ws).confirmed, false)
    const restoredContext = buildTaskContext({ workspaceDir: ws, task: getTask(ws, created.taskId), includeCapabilities: false })
    assert.equal(restoredContext.deliverable.pendingEdits.length, 0)
    assert.equal(restoredContext.deliverable.pendingCount, 0)
    assert.equal(restoredContext.deliverable.spriteVersion, 3)
    assert.equal(restoredContext.deliverable.frameHistory.changedFrameCount, 1)
    assert.equal(restoredContext.deliverable.frameHistory.changedFrames[0].revisionCount, 3)
    assert.equal(restoredContext.deliverable.frameHistory.changedFrames[0].currentRevision, 3)
    assert.equal(restoredContext.deliverable.frameHistory.totalFrames, 2)
    await assert.rejects(() => restoreSpriteFrameRevision({ workspaceDir: ws, taskId: created.taskId, frameIndex: 0, revision: 1 }), /内容相同/)
    const frameTools = createAssetToolDefs({ commitWorkspace: async () => ({ ok: true }), resolveWorkspace: () => ({ workspaceDir: ws }), sessionOf: () => 'session-sprite-edit', text: (value) => value })
    const historyTool = frameTools.find((item) => item.name === 'sprite_frame_history')
    const restoreTool = frameTools.find((item) => item.name === 'sprite_frame_restore')
    assert.ok(historyTool && restoreTool)
    const overview = await historyTool.execute({ taskId: created.taskId }, {})
    assert.equal(overview.spriteVersion, 3)
    assert.equal(overview.frameHistory.changedFrameCount, 1)
    assert.equal(overview.frameHistory.changedFrames[0].revisionCount, 3)
    const frameHistoryOut = await historyTool.execute({ taskId: created.taskId, frameIndex: 0 }, {})
    assert.equal(frameHistoryOut.revisions.length, 3)
    assert.equal(frameHistoryOut.revisions[2].frameRevision, 3)
    assert.equal(frameHistoryOut.revisions[2].frameIndex, 0)
    assert.equal(frameHistoryOut.revisions[2].source.kind, 'sprite-frame-restore')
    await assert.rejects(() => restoreTool.execute({ taskId: created.taskId, frameIndex: 0, frameRevision: 2, expectedSpriteVersion: 2 }, {}), /版本已变化/)
    const restoredAgain = await restoreTool.execute({ taskId: created.taskId, frameIndex: 0, frameRevision: 2, expectedSpriteVersion: 3 }, {})
    assert.equal(restoredAgain.version, 4)
    assert.equal(restoredAgain.spriteVersion, 4)
    assert.equal(restoredAgain.frameRevision, 2)
    assert.equal(restoredAgain.digest, newV2.digest)
    assert.equal(getAsset(ws, imported.asset.id).asset.currentVersion, 4)
    assert.equal(getAsset(ws, imported.asset.id).asset.versions.find((row) => Number(row.version) === 4).source.restoredFromRevision, 2)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})
