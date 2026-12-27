import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, buildSceneSnapshot, initialScene, sceneDigestOf, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { addSceneMaterialVersion, confirmSceneMaterial, createSceneMaterialFromTask, deprecateSceneMaterial, insertSceneMaterial } from '../lib/domain/scene-materials.js'
import { computeSceneStatus, renderSceneStatus } from '../lib/domain/scene-status.js'
import { sceneOverview } from '../lib/domain/scene-read.js'

const RECT = 'return [{ type:"rect", x:0, y:0, w:4, h:4, fill:"#ff0000" }]'
const CIRCLE = 'return [{ type:"circle", cx:10, cy:10, r:2, fill:"#00ff00" }]'
const RECT_MOD = 'return [{ type:"rect", x:1, y:1, w:4, h:4, fill:"#00ff00" }]'

async function baseTask(dir, title, withLayers = false) {
  const task = createTask(dir, {
    title, createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene',
    scene: initialScene({ fps: 24, durationFrames: 24 }),
  }).task
  if (!withLayers) return getTask(dir, task.id)
  let current = getTask(dir, task.id)
  await applySceneOps({
    workspaceDir: dir, task: current, expectedSceneRevision: 0,
    ops: [
      { op: 'add_code_layer', code: RECT, startFrame: 0, durationFrames: 20, params: { tone: 'red' } },
      { op: 'add_code_layer', code: CIRCLE, startFrame: 5, durationFrames: 10, params: {} },
    ],
  })
  return getTask(dir, task.id)
}

test('B-83 导演台素材 warnings：越界、画布不符、源码本地修改、层缺失、下架；只读且不改时长/digest', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-material-warnings-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-warnings', name: 'scene-warnings-test', git: { enabled: false }, tasks: [],
    }))
    const source = await baseTask(dir, '素材来源', true)
    const target = await baseTask(dir, '引入目标')
    assert.deepEqual(sceneTaskView(target, dir).warnings, [])

    const draft = createSceneMaterialFromTask({ workspaceDir: dir, taskId: source.id, name: '双图层素材', by: 'test' })
    confirmSceneMaterial({ workspaceDir: dir, materialId: draft.materialId, note: 'warnings test', by: 'test' })

    // 在 f16 引入时长 20 的两层素材（第二层相对 f5）→ 结束 f36，场景只有 24 帧，但 durationFrames 不动
    const inserted = await insertSceneMaterial({ workspaceDir: dir, taskId: target.id, materialId: draft.materialId, atFrame: 16, expectedSceneRevision: 0, by: 'test' })
    assert.equal(inserted.sceneRevision, 1); assert.equal(inserted.overflowFrames, 12); assert.equal(inserted.sceneDurationFrames, 24)
    assert.equal(inserted.warningCount, 1); assert.equal(inserted.warnings[0].code, 'material-out-of-range')
    assert.equal(inserted.warnings[0].target.instanceId, 'mi-0001'); assert.equal(inserted.warnings[0].target.materialId, draft.materialId)
    assert.deepEqual(inserted.warnings[0].details, { endFrame: 36, durationFrames: 24, overflowFrames: 12, requiredDurationFrames: 36, layerIds: inserted.insertedLayerIds.join(',') })

    let task = getTask(dir, target.id)
    assert.equal(task.scene.durationFrames, 24)
    let view = sceneTaskView(task, dir)
    assert.equal(view.warnings.length, 1); assert.equal(view.warnings[0].target.layerIds.length, 2)
    assert.match(view.warnings[0].suggestedFix, /set_scene/); assert.match(view.warnings[0].message, /超出 12 帧/)
    const overview = sceneOverview(view)
    assert.equal(overview.warningCount, 1); assert.equal(overview.warnings[0].code, 'material-out-of-range')
    let status = computeSceneStatus(task, dir)
    assert.equal(status.warningCount, 1); assert.equal(status.warnings[0].code, 'material-out-of-range')
    assert.equal(status.nextAction.action, 'confirm', 'warnings 不阻断确认，nextAction 仍是 confirm')
    assert.match(renderSceneStatus(status), /素材引入警告 1.*不阻断确认/)
    assert.match(renderSceneStatus(status), /material-out-of-range/)
    assert.match(renderSceneStatus(status), /set_scene.*durationFrames:36/)

    // 显式把总时长调到 36 后 warning 消失（warnings 不写盘，必须显式修改）
    const fix = await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'set_scene', durationFrames: 36 }], by: 'test' })
    assert.equal(fix.sceneRevision, 2); assert.equal(fix.warningCount, 0); assert.deepEqual(fix.warnings, [])
    assert.equal(getTask(dir, target.id).scene.durationFrames, 36)
    task = getTask(dir, target.id); view = sceneTaskView(task, dir)
    assert.deepEqual(view.warnings, [])

    // 画布不符：只读副本即可触发，不能悄悄改场景
    const mismatched = sceneTaskView({ ...task, canvas: { w: 32, h: 32 } }, dir)
    const cm = mismatched.warnings.find((w) => w.code === 'material-canvas-mismatch')
    assert.ok(cm); assert.match(cm.message, /64×36.*32×32/); assert.deepEqual(cm.details.expected, { w: 64, h: 36 }); assert.deepEqual(cm.details.actual, { w: 32, h: 32 })
    assert.equal(task.canvas.w, 64)

    // 本地改源码（update_code_layer）后提示 material-code-modified，同实例只报具体那一层
    const layerIds = inserted.insertedLayerIds
    const modified = await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 2, ops: [{ op: 'update_code_layer', layerId: layerIds[0], code: RECT_MOD }], by: 'test' })
    assert.equal(modified.sceneRevision, 3); assert.equal(modified.warningCount > 0, true)
    task = getTask(dir, target.id); view = sceneTaskView(task, dir)
    const drift = view.warnings.filter((w) => w.code === 'material-code-modified')
    assert.equal(drift.length, 1); assert.equal(drift[0].target.layerIds.length, 2)
    assert.equal(drift[0].details.layerId, layerIds[0]); assert.equal(drift[0].details.itemId, 'part-1')

    // 删除第二个素材层 → 实例不完整（缺 part-2）
    const removed = await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 3, ops: [{ op: 'remove_code_layer', layerId: layerIds[1] }], by: 'test' })
    assert.equal(removed.sceneRevision, 4); assert.equal(removed.warningCount > 0, true)
    task = getTask(dir, target.id); view = sceneTaskView(task, dir)
    assert.ok(view.warnings.some((w) => w.code === 'material-instance-incomplete'))
    const incomplete = view.warnings.find((w) => w.code === 'material-instance-incomplete')
    assert.deepEqual(incomplete.details.missingItemIds, ['part-2']); assert.equal(incomplete.target.layerIds.length, 1)

    // 新版 draft 不会使旧的已确认快照突然变成 deprecated/draft；旧版本警告仍按自身状态算
    const v2 = addSceneMaterialVersion({ workspaceDir: dir, materialId: draft.materialId, taskId: source.id, layerIds: ['code-1'], note: '新版本草稿', by: 'test' })
    assert.equal(v2.currentVersion, 2); assert.equal(v2.status, 'draft')
    assert.ok(!sceneTaskView(task, dir).warnings.some((w) => w.code === 'material-version-not-approved'), 'v1 仍是 approved 快照，不因 v2 draft 而报 not approved')

    // 素材库状态变化只影响 warnings，不改 scene digest / duration
    const digestBefore = sceneDigestOf(buildSceneSnapshot(task, dir).snapshot)
    const durationBefore = task.scene.durationFrames
    deprecateSceneMaterial({ workspaceDir: dir, materialId: draft.materialId, note: '测试下架' })
    const afterDeprecate = sceneTaskView(task, dir)
    assert.ok(afterDeprecate.warnings.some((w) => w.code === 'material-deprecated'))
    assert.equal(sceneDigestOf(buildSceneSnapshot(task, dir).snapshot), digestBefore)
    assert.equal(getTask(dir, target.id).scene.durationFrames, durationBefore)

    // 破坏性测试：临时删掉 index 中的版本后读到 material-version-missing（回滚文件，仅证明只读检查覆盖）
    const libFile = path.join(dir, '.assetstudio', 'scene-materials.json')
    const saved = fs.readFileSync(libFile, 'utf8')
    const lib = JSON.parse(saved); lib.materials[0].versions = []; fs.writeFileSync(libFile, JSON.stringify(lib))
    assert.ok(sceneTaskView(task, dir).warnings.some((w) => w.code === 'material-version-missing'))
    fs.writeFileSync(libFile, saved)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
