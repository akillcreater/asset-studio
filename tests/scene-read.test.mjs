import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { getConfig } from '../lib/core/store.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'
import { applySceneOps, buildSceneSnapshot, clearSceneSnapshotCache, initialScene, sceneSnapshotCacheInfo, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { sceneList, sceneOverview, sceneOverviewText, renderSceneItem } from '../lib/domain/scene-read.js'
import { probeClipMotion, renderProbeReport } from '../lib/domain/scene-probe.js'
import { sceneBranchSummaries } from '../lib/domain/scene-branches.js'
import { chooseSceneDiffBase, diffSceneManifests, readSceneHistory, renderSceneDiff } from '../lib/domain/scene-diff.js'
import { createSceneToolDefs } from '../lib/tools/scene.js'
import { analyzeSceneReview, defaultReviewFrames, renderSceneReviewText, runSceneReview } from '../lib/domain/scene-review.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())

function makePng(w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * (w * 4 + 1) + 1 + x * 4
    raw[i] = 20; raw[i + 1] = 90; raw[i + 2] = 200; raw[i + 3] = 255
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

test('scene_read: overview 固定大小、list 分页、item 聚焦与动作探针事实/断言', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-read-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-read', name: 'scene-read-test', git: { enabled: false }, tasks: [],
    }))
    const imagePath = path.join(dir, 'dot.png')
    fs.writeFileSync(imagePath, makePng(8, 8))
    const image = importAsset(dir, imagePath, { alias: 'dot' })
    const created = createTask(dir, {
      title: 'read probe', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
      scene: initialScene({ fps: 24, durationFrames: 12 }),
    }).task
    let task = getTask(dir, created.id)
    await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 0,
      ops: [{ op: 'add_clip', assetId: image.asset.id, startFrame: 0, durationFrames: 12 }],
    })
    task = getTask(dir, created.id)
    const clipId = sceneTaskView(task, dir).clips[0].clipId
    const code = 'return { x: 0, y: 0, scale: args.localFrame === 0 ? 0 : 1, rotation: 0, opacity: args.localFrame === 11 ? 0 : 1 }'
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'set_clip_motion', clipId, code }] })
    task = getTask(dir, created.id)
    const view = sceneTaskView(task, dir)

    assert.equal(sceneOverview(view).clipPreview.length, 1)
    assert.equal(sceneOverview(view).motionClipCount, 1)
    const overviewText = sceneOverviewText(view, { taskId: task.id, title: task.title, digest: 'sha256:abc', confirmed: false, decisionCount: 1 })
    assert.match(overviewText, /overview/)
    assert.match(overviewText, /动作脚本 1/)
    assert.match(overviewText, /确认已过期/)
    assert.ok(overviewText.length < 1400, 'overview 应是固定小摘要')
    assert.ok(!overviewText.includes('const t ='), 'overview 不应吐动作脚本源码')

    const page = sceneList(view, 'clips', 0, 1)
    assert.equal(page.total, 1); assert.equal(page.items.length, 1); assert.equal(page.nextOffset, null)
    assert.match(page.text, /clip-1/)
    assert.throws(() => sceneList(view, 'clips', 0, 51), /limit/)
    assert.throws(() => sceneList(view, 'nope', 0, 1), /未知 scene 列表类型/)

    const item = renderSceneItem(view, clipId, 6)
    assert.match(item.text, /动作脚本源码/)
    assert.match(item.text, /atFrame f6 有效值/)
    assert.match(item.text, /scale 1/)
    assert.throws(() => renderSceneItem(view, 'clip-missing'), /没有这个 scene item/)

    const lipView = {
      ...view,
      lipTracks: [{ trackId: 'lip-1', audioClipId: 'clip-a', fps: 30, levels: [0.1, 0.3, 0.7], thresholds: [0.2, 0.55], minHoldFrames: 4, problems: [] }],
    }
    assert.match(sceneList(lipView, 'lipTracks', 0, 12).text, /lip-1.*30Hz.*阈值 0\.2\/0\.55 · 保持 4 帧/)
    assert.match(renderSceneItem(lipView, 'lip-1').text, /阈值 0\.2\/0\.55 · 保持 4 帧/)

    const pass = probeClipMotion(view, clipId, {
      expect: { visibleAt: [1, 10], invisibleAt: [0, 11], nonDecreasing: ['scale'], minScale: 0, maxScale: 1, minOpacity: 0, maxOpacity: 1 },
    })
    assert.equal(pass.ok, true)
    assert.equal(pass.summary.firstVisibleFrame, 1)
    assert.equal(pass.summary.lastVisibleFrame, 10)
    assert.equal(pass.summary.visibleFrameCount, 10)
    assert.equal(pass.summary.minScale, 0); assert.equal(pass.summary.maxScale, 1)
    assert.equal(pass.summary.minOpacity, 0); assert.equal(pass.summary.maxOpacity, 1)
    assert.equal(pass.samples[0].state, 'scale0')
    assert.equal(pass.checks.failed.length, 0)
    assert.match(renderProbeReport(pass), /断言 PASS/)

    const fail = probeClipMotion(view, clipId, {
      samples: [0, 1, 11],
      expect: { visibleAt: [0], fullyOutAt: [11], nonDecreasing: ['opacity'] },
    })
    assert.equal(fail.ok, false)
    assert.ok(fail.checks.failed.some((item) => item.check === 'visibleAt 0'))
    assert.ok(fail.checks.failed.some((item) => item.check === 'fullyOutAt 11'))
    assert.ok(fail.checks.failed.some((item) => item.check === 'nonDecreasing opacity'))
    const failedText = renderProbeReport(fail)
    assert.match(failedText, /断言 FAIL/)
    assert.match(failedText, /✗ visibleAt 0/)

    // 没有源码/逐帧的列表不返回脚本，只有被 focus 的 clip 才展开。
    const many = { ...view, clips: Array.from({ length: 200 }, (_, i) => ({ ...view.clips[0], clipId: 'clip-' + (i + 1) })) }
    assert.equal(sceneOverview(many).clipPreview.length, 5)
    assert.equal(sceneList(many, 'clips', 150, 7).items.length, 7)
    assert.equal(sceneList(many, 'clips', 150, 7).nextOffset, 157)
    assert.ok(sceneOverviewText(many, { taskId: 't-big' }).length < 1400)

    // 分支：8 条固定分支摘要，编辑只标变化的分支；snapshot 同输入命中，motion frames 未变 clip 复用。
    clearSceneSnapshotCache()
    assert.equal(view.branchSummaries.length, 9)
    assert.ok(view.branchSummaries.some((branch) => branch.id === 'clips' && branch.detail.motionClipCount === 1))
    const first = buildSceneSnapshot(task, dir)
    assert.strictEqual(buildSceneSnapshot(task, dir), first)
    assert.ok(sceneSnapshotCacheInfo().hits >= 1)
    const beforeBranches = sceneBranchSummaries(first.snapshot)
    const oldFrames = first.snapshot.clips[0].motion.frames
    const applied = await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: 2, ops: [{ op: 'update_clip', clipId, patch: { locked: true } }],
    })
    assert.deepEqual(applied.changedBranches.map((branch) => branch.id), ['clips'])
    assert.match(applied.branchChangeText, /clips/)
    task = getTask(dir, created.id)
    const after = buildSceneSnapshot(task, dir)
    assert.notStrictEqual(after, first)
    assert.strictEqual(after.snapshot.clips[0].motion.frames, oldFrames)
    assert.ok(sceneSnapshotCacheInfo().motionHits >= 1)
    const afterBranches = sceneBranchSummaries(after.snapshot)
    assert.notEqual(afterBranches.find((branch) => branch.id === 'clips').digest, beforeBranches.find((branch) => branch.id === 'clips').digest)
    assert.equal(afterBranches.find((branch) => branch.id === 'audioClips').digest, beforeBranches.find((branch) => branch.id === 'audioClips').digest)
    const beforeGroupSnapshot = buildSceneSnapshot(task, dir)

    // shot/group 数据树：members 引用 + parentId 树 + 分组摘要 + 环/重复归属校验。
    const grouped = await applySceneOps({
      workspaceDir: dir, task, expectedSceneRevision: task.scene.revision,
      ops: [{ op: 'set_group', groupId: 'shot-a', name: '开场', members: [clipId], goal: '主角登场并移动到右侧', status: 'in_progress', acceptance: [{ id: 'ac-start', text: '开头可见主角', state: 'pending' }, { id: 'ac-end', text: '结尾可见主角', state: 'pass' }] }],
    })
    assert.ok(grouped.changedBranches.some((branch) => branch.id === 'groups'))
    assert.match(grouped.changedGroups, /shot-a/)
    task = getTask(dir, created.id)
    const afterGroupSnapshot = buildSceneSnapshot(task, dir)
    assert.notStrictEqual(afterGroupSnapshot, beforeGroupSnapshot)
    assert.strictEqual(afterGroupSnapshot.snapshot.clips[0], beforeGroupSnapshot.snapshot.clips[0])
    assert.ok(sceneSnapshotCacheInfo().clipHits >= 1)
    let groupedView = sceneTaskView(task, dir)
    assert.equal(groupedView.groups.length, 1)
    assert.equal(groupedView.groupSummaries[0].byKind.clips, 1)
    assert.equal(groupedView.groupSummaries[0].name, '开场')
    assert.equal(groupedView.groupSummaries[0].goal, '主角登场并移动到右侧')
    assert.equal(groupedView.groupSummaries[0].status, 'in_progress')
    assert.deepEqual(groupedView.groupSummaries[0].acceptance, { total: 2, passed: 1, pending: 1, failed: 0 })
    assert.match(sceneOverviewText(groupedView, { taskId: task.id }), /分组 1/)
    assert.match(sceneOverviewText(groupedView, { taskId: task.id }), /验收 1\/2/)
    assert.match(sceneList(groupedView, 'groups', 0, 12).text, /shot-a「开场」/)
    assert.match(renderSceneItem(groupedView, 'shot-a').text, /members: clip-1/)
    assert.match(renderSceneItem(groupedView, 'shot-a').text, /\[pending\] ac-start · 开头可见主角/)
    await assert.rejects(
      () => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', status: 'bogus' }] }),
      /group status 只能是/,
    )
    await assert.rejects(
      () => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', acceptance: [{ id: 'x', text: 'bad', state: 'bogus' }] }] }),
      /acceptance state 只能是/,
    )
    await assert.rejects(
      () => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', parentId: 'nope' }] }),
      /没有这个父 group/,
    )
    await assert.rejects(
      () => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-b', members: [clipId] }] }),
      /已属于 group shot-a/,
    )
    assert.equal(getTask(dir, created.id).scene.revision, task.scene.revision)
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-child', parentId: 'shot-a' }] })
    task = getTask(dir, created.id)
    groupedView = sceneTaskView(task, dir)
    assert.deepEqual(groupedView.groupSummaries.find((group) => group.groupId === 'shot-a').childGroupIds, ['shot-child'])
    await assert.rejects(
      () => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'set_group', groupId: 'shot-a', parentId: 'shot-child' }] }),
      /成环/,
    )
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: task.scene.revision, ops: [{ op: 'remove_group', groupId: 'shot-a' }] })
    task = getTask(dir, created.id)
    groupedView = sceneTaskView(task, dir)
    assert.equal(groupedView.groups.length, 1)
    assert.equal(groupedView.groups[0].groupId, 'shot-child')
    assert.equal(groupedView.groups[0].parentId, '')
    assert.equal(groupedView.groupSummaries[0].memberCount, 0)
    assert.ok(sceneSnapshotCacheInfo().actorTraceHits >= 1)

    // 跨 revision：history manifest 只含摘要/节点 digest，不含 frames；diff 只列 changed groups/ids。
    const history = readSceneHistory(dir, task.id)
    assert.ok(history.length >= 2)
    const latest = history[history.length - 1]
    assert.equal(latest.revision, task.scene.revision)
    assert.equal(latest.branches.length, 9)
    assert.ok(latest.groups.some((group) => group.groupId === 'shot-child'))
    assert.ok(!JSON.stringify(latest).includes('motion.frames'))
    const previous = chooseSceneDiffBase(history, task.scene.revision)
    assert.ok(previous && previous.revision < task.scene.revision)
    const diff = diffSceneManifests(previous, latest)
    assert.ok(diff.groups.removed.includes('shot-a'))
    assert.match(renderSceneDiff(diff), /shot-a/)
    const getTool = createSceneToolDefs({
      resolveWorkspace: () => ({ workspaceDir: dir }), sessionOf: () => 'test-session', text: (value) => value, getConfig: () => ({}),
    }).find((tool) => tool.name === 'scene_get')
    const diffResult = await getTool.execute({ taskId: task.id, detail: 'diff' }, {})
    assert.equal(diffResult.diff.toRevision, task.scene.revision)
    assert.ok(diffResult.diff.groups.removed.includes('shot-a'))
    assert.match(diffResult.text, /shot-a/)

    // B-38：全片低成本评审 = contact sheet + 确定性 QA；默认采样 0/25/50/75/末帧。
    assert.deepEqual(defaultReviewFrames(12), [0, 3, 6, 9, 11])
    const reviewQa = analyzeSceneReview(sceneTaskView(task, dir))
    assert.equal(reviewQa.frames, 12)
    assert.equal(reviewQa.coverage.visual.coveredFrames, 10)
    assert.ok(reviewQa.warnings.some((warning) => warning.id === 'partial-coverage'))
    const review = await runSceneReview({ workspaceDir: dir, task, cfg: { python: PYTHON }, force: true })
    assert.equal(review.frames.length, 5)
    assert.ok(fs.existsSync(review.sheetPath))
    assert.ok(fs.statSync(review.sheetPath).size > 100)
    assert.match(renderSceneReviewText(review), /contact sheet/)
    assert.match(renderSceneReviewText(review), /画面覆盖/)
    const cachedReview = await runSceneReview({ workspaceDir: dir, task, cfg: { python: PYTHON } })
    assert.equal(cachedReview.cached, true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
