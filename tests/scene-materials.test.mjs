import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, initialScene, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import {
  addSceneMaterialVersion, confirmSceneMaterial, createSceneMaterialFromTask, createSceneMaterialGroup, deleteSceneMaterialGroup,
  deprecateSceneMaterial, evaluateSceneMaterialCompatibility, getSceneMaterial, insertSceneMaterial, listSceneMaterialGroups,
  listSceneMaterials, updateSceneMaterialGroup, updateSceneMaterialMeta,
} from '../lib/domain/scene-materials.js'
import { shouldQueueRoute, shouldQueueToolCall } from '../lib/domain/write-scope.js'
import { createTaskOps } from '../lib/io/routes/task.js'

const RECT = 'return [{ type:"rect", x:0, y:0, w:4, h:4, fill:"#ff0000" }]'
const CIRCLE = 'return [{ type:"circle", cx:10, cy:10, r:2, fill:"#00ff00" }]'

async function sceneTask(dir, title, canvas) {
  const created = createTask(dir, {
    title, createdBy: 'test', canvas, deliverableKind: 'scene',
    scene: initialScene({ fps: 24, durationFrames: 24 }),
  }).task
  let task = getTask(dir, created.id)
  await applySceneOps({
    workspaceDir: dir, task, expectedSceneRevision: 0,
    ops: [
      { op: 'add_code_layer', code: RECT, startFrame: 0, durationFrames: 20, params: { color: 'red', level: 1 } },
      { op: 'add_code_layer', code: CIRCLE, startFrame: 5, durationFrames: 10, params: {} },
    ],
  })
  task = getTask(dir, created.id)
  return task
}

test('导演台素材库 v0：纯代码快照→草稿→确认→同画布引入；版本/群组/标签/条件/不改时长', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-materials-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-materials', name: 'scene-materials-test', git: { enabled: false }, tasks: [],
    }))
    const sourceTask = await sceneTask(dir, '素材来源', { w: 64, h: 36 })
    const targetTask = await sceneTask(dir, '目标同画布', { w: 64, h: 36 })
    const wrongTask = await sceneTask(dir, '目标异画布', { w: 32, h: 32 })
    const sourceView = sceneTaskView(sourceTask, dir)
    assert.equal(sourceView.codeLayers.length, 2)
    const sourceCodeFiles = sourceView.codeLayers.map((layer) => path.join(dir, layer.file))
    const sourceCodeBefore = sourceCodeFiles.map((file) => fs.readFileSync(file, 'utf8'))

    // 素材群组：分类用，不是 scene.groups
    const group = createSceneMaterialGroup({ workspaceDir: dir, name: '标题组件', note: '片头/标题', by: 'test' })
    assert.equal(group.groupId, 'mg-0001')
    assert.throws(() => createSceneMaterialGroup({ workspaceDir: dir, name: '标题组件' }), /已存在/)

    const draft = createSceneMaterialFromTask({
      workspaceDir: dir, taskId: sourceTask.id, layerIds: ['code-1', 'code-2'], name: '按钮光效', note: '两段光效',
      tags: ['标题', '标题', ' 光效 '], groupIds: [group.groupId], by: 'test',
    })
    assert.equal(draft.materialId, 'sm-0001'); assert.equal(draft.status, 'draft'); assert.equal(draft.versionStatus, 'draft')
    assert.equal(draft.currentVersion, 1); assert.equal(draft.itemCount, 2); assert.equal(draft.durationFrames, 20)
    assert.deepEqual(draft.canvas, { w: 64, h: 36 }); assert.deepEqual(draft.requirements.canvas, { w: 64, h: 36 })
    assert.deepEqual(draft.tags, ['标题', '光效']); assert.deepEqual(draft.groupIds, ['mg-0001']); assert.deepEqual(draft.groupNames, ['标题组件'])
    assert.deepEqual(draft.versions[0].items.map((item) => [item.itemId, item.sourceLayerId, item.startFrame, item.durationFrames, item.params]), [
      ['part-1', 'code-1', 0, 20, { color: 'red', level: 1 }],
      ['part-2', 'code-2', 5, 10, {}],
    ])
    assert.equal(draft.versions[0].source.taskId, sourceTask.id)
    assert.equal(draft.versions[0].source.fps, 24)
    assert.equal(draft.versions[0].source.originFrame, 0)

    // draft 不能引入；列默认给 compatibility；approved 筛选为空
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', atFrame: 0 }), /未确认/)
    assert.equal(listSceneMaterials(dir).length, 1)
    assert.equal(listSceneMaterials(dir, { status: 'approved' }).length, 0)
    const listedDraft = listSceneMaterials(dir, { taskId: targetTask.id, groupId: group.groupId, tag: '光效', query: '按钮' })
    assert.equal(listedDraft.length, 1); assert.equal(listedDraft[0].usable, false); assert.equal(listedDraft[0].compatibility.ok, true)

    assert.throws(() => confirmSceneMaterial({ workspaceDir: dir, materialId: 'sm-0001', note: '' }), /需要 note/)
    const approved = confirmSceneMaterial({ workspaceDir: dir, materialId: 'sm-0001', note: '同画布验证通过', by: 'test' })
    assert.equal(approved.status, 'approved'); assert.equal(approved.versionStatus, 'approved'); assert.equal(approved.usable, true)
    assert.equal(approved.versions[0].approveNote, '同画布验证通过')

    const listed = listSceneMaterials(dir, { status: 'approved', taskId: targetTask.id })
    assert.equal(listed.length, 1); assert.equal(listed[0].usable, true); assert.equal(listed[0].compatibility.ok, true)
    const wrong = listSceneMaterials(dir, { status: 'approved', taskId: wrongTask.id })[0]
    assert.equal(wrong.usable, false); assert.equal(wrong.compatibility.ok, false); assert.match(wrong.compatibility.reasons[0].message, /画布不匹配/)
    assert.equal(evaluateSceneMaterialCompatibility({ requirements: { canvas: { w: 64, h: 36 } } }, wrongTask).ok, false)
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: wrongTask.id, materialId: 'sm-0001' }), /使用条件不满足/)

    // 同画布引入：@frame 10，两层偏移为 10/15；原总时长 24 不变，长出 6 帧只报 overflow
    const targetBefore = getTask(dir, targetTask.id)
    const targetDurationBefore = targetBefore.scene.durationFrames
    const inserted = await insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', atFrame: 10, expectedSceneRevision: 1, by: 'test' })
    assert.equal(inserted.sceneRevision, 2); assert.equal(inserted.materialId, 'sm-0001'); assert.equal(inserted.materialVersion, 1)
    assert.equal(inserted.insertedLayerIds.length, 2); assert.equal(inserted.overflowFrames, 6); assert.equal(inserted.sceneDurationFrames, 24)
    assert.equal(inserted.endFrame, 30)
    const targetAfter = getTask(dir, targetTask.id)
    assert.equal(targetAfter.scene.durationFrames, targetDurationBefore)
    assert.equal(targetAfter.scene.codeLayers.length, 4)
    const added = targetAfter.scene.codeLayers.slice(-2)
    assert.deepEqual(added.map((layer) => [layer.startFrame, layer.durationFrames]), [[10, 20], [15, 10]])
    assert.deepEqual(added[0].params, { color: 'red', level: 1 })
    assert.equal(added[0].material.materialId, 'sm-0001'); assert.equal(added[0].material.materialVersion, 1); assert.equal(added[0].material.itemId, 'part-1')
    assert.equal(added[1].material.itemId, 'part-2'); assert.equal(added[0].material.instanceId, added[1].material.instanceId); assert.match(added[0].material.instanceId, /^mi-0001$/)
    assert.equal(added[0].file === targetBefore.scene.codeLayers[0].file || added[0].file.includes('tasks/' + targetTask.id + '/scene/code/'), true)
    const targetView = sceneTaskView(targetAfter, dir)
    assert.equal(targetView.codeLayers.at(-2).code, RECT); assert.equal(targetView.codeLayers.at(-1).code, CIRCLE)
    // 原素材来源、原 code 文件都没被改
    assert.equal(getTask(dir, sourceTask.id).scene.revision, 1)
    assert.deepEqual(sourceCodeFiles.map((file) => fs.readFileSync(file, 'utf8')), sourceCodeBefore)
    assert.equal(fs.readFileSync(path.join(dir, added[0].file), 'utf8'), RECT)

    // 乐观锁：用旧 revision 第 2 次插入必拒绝
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', atFrame: 0, expectedSceneRevision: 1 }), /revision 已变化/)
    // 二次引入 instanceId 递增
    const again = await insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', atFrame: 0, expectedSceneRevision: 2, by: 'test' })
    assert.equal(again.insertedLayerIds.length, 2)
    assert.equal(getTask(dir, targetTask.id).scene.codeLayers.at(-2).material.instanceId, 'mi-0002')

    // 元数据与群组：更新/筛选/删除群组只清成员
    const renamed = updateSceneMaterialGroup({ workspaceDir: dir, group: group.groupId, patch: { name: '片头标题', note: '改名' } })
    assert.equal(renamed.name, '片头标题')
    assert.deepEqual(listSceneMaterialGroups(dir).map((g) => [g.groupId, g.name, g.materialCount]), [['mg-0001', '片头标题', 1]])
    const meta = updateSceneMaterialMeta({ workspaceDir: dir, materialId: 'sm-0001', patch: { tags: ['新标签'], note: '改说明' } })
    assert.deepEqual(meta.tags, ['新标签']); assert.equal(meta.note, '改说明'); assert.deepEqual(meta.groupIds, ['mg-0001'])
    assert.equal(listSceneMaterials(dir, { tag: '新标签' }).length, 1)
    const removedGroup = deleteSceneMaterialGroup({ workspaceDir: dir, group: 'mg-0001' })
    assert.deepEqual(removedGroup.affectedMaterialIds, ['sm-0001']); assert.equal(listSceneMaterialGroups(dir).length, 0)
    assert.deepEqual(getSceneMaterial(dir, 'sm-0001').groupIds, [])
    assert.throws(() => updateSceneMaterialMeta({ workspaceDir: dir, materialId: 'sm-0001', patch: { groupIds: ['mg-9999'] } }), /群组不存在/)

    // 新版本：draft，不自动替代确认；重新确认后才可引入
    const version2 = addSceneMaterialVersion({ workspaceDir: dir, materialId: 'sm-0001', taskId: sourceTask.id, layerIds: ['code-2'], note: '只留圆', by: 'test' })
    assert.equal(version2.currentVersion, 2); assert.equal(version2.status, 'draft'); assert.equal(version2.versionStatus, 'draft')
    assert.equal(version2.versions[0].status, 'approved'); assert.equal(version2.itemCount, 1)
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', version: 2 }), /未确认|已下架/)
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001', version: 1 }), /未确认|已下架/)
    const approved2 = confirmSceneMaterial({ workspaceDir: dir, materialId: 'sm-0001', version: 2, note: 'v2 验证', by: 'test' })
    assert.equal(approved2.status, 'approved'); assert.equal(approved2.currentVersion, 2); assert.equal(approved2.versionCount, 2)
    const getNoCode = getSceneMaterial(dir, 'sm-0001', { includeCode: false })
    assert.equal(getNoCode.versions[1].items[0].code, undefined); assert.ok(getNoCode.versions[1].items[0].codeChars > 0)

    // 下架后不可再引入；状态过滤生效，历史版本仍在
    const deprecated = deprecateSceneMaterial({ workspaceDir: dir, materialId: 'sm-0001', note: '停用', by: 'test' })
    assert.equal(deprecated.status, 'deprecated'); assert.equal(listSceneMaterials(dir, { status: 'approved' }).length, 0)
    await assert.rejects(() => insertSceneMaterial({ workspaceDir: dir, taskId: targetTask.id, materialId: 'sm-0001' }), /已下架|未确认/)

    // 写队列
    assert.equal(shouldQueueToolCall('scene_material', { action: 'list' }), false)
    assert.equal(shouldQueueToolCall('scene_material', { action: 'get' }), false)
    assert.equal(shouldQueueToolCall('scene_material', { action: 'create' }), true)
    assert.equal(shouldQueueToolCall('scene_material_group', { action: 'list' }), false)
    assert.equal(shouldQueueToolCall('scene_material_group', { action: 'create' }), true)
    assert.equal(shouldQueueRoute('scene-materials', 'POST', { action: 'list' }), false)
    assert.equal(shouldQueueRoute('scene-materials', 'POST', { action: 'get' }), false)
    assert.equal(shouldQueueRoute('scene-materials', 'POST', { action: 'insert' }), true)
    assert.equal(shouldQueueRoute('scene-materials', 'POST', { action: 'create' }), true)
    assert.equal(shouldQueueRoute('scene-materials', 'POST', { action: 'group-create' }), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('B-84 素材库管理 API（scene-materials 路由）：创建草稿 / 详情 / 元数据 / 确认 / 新版本 / 下架 / 群组', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-materials-api-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-scene-material-api', name: 'scene-material-api-test', git: { enabled: false }, tasks: [],
    }))
    const source = await sceneTask(dir, 'API 素材源', { w: 64, h: 36 })
    const commits = []
    const ops = createTaskOps({
      sessionOf: () => 's1', readPointer: () => ({ path: dir }),
      json: (body, status = 200) => ({ status, body }),
      commitWorkspace: async (_dir, message) => { commits.push(message); return { ok: true, message: '(git disabled)' } },
    })
    const call = (action, extra = {}) => ops['scene-materials']({
      request: { method: 'POST' }, url: new URL('http://localhost/api?op=scene-materials'), body: { session: 's1', action, ...extra },
    })

    const groupResult = await call('group-create', { name: '片头组件', note: '管理 API' })
    assert.equal(groupResult.status, 200); assert.equal(groupResult.body.group.groupId, 'mg-0001')
    assert.match(commits.at(-1), /group create mg-0001/)
    const duplicate = await call('group-create', { name: '片头组件' })
    assert.equal(duplicate.status, 400); assert.match(duplicate.body.error, /已存在/)

    const created = await call('create', { taskId: source.id, layerIds: ['code-1'], name: '标题条', note: '从 UI 表单创建', tags: ['片头', '标题'], groupIds: ['mg-0001'] })
    assert.equal(created.status, 200); const materialId = created.body.material.materialId
    assert.equal(materialId, 'sm-0001'); assert.equal(created.body.material.status, 'draft')
    assert.deepEqual(created.body.material.tags, ['片头', '标题'])
    let list = await call('list', { taskId: source.id })
    assert.equal(list.body.count, 1); assert.equal(list.body.materials[0].status, 'draft'); assert.equal(list.body.materials[0].compatibility.ok, true)
    assert.equal(list.body.groups.find((group) => group.groupId === 'mg-0001').materialCount, 1)

    const got = await call('get', { materialId, taskId: source.id })
    assert.equal(got.status, 200); assert.equal(got.body.material.items, undefined)
    assert.equal(got.body.material.versions[0].items[0].code, undefined); assert.ok(got.body.material.versions[0].items[0].codeChars > 0)

    const updated = await call('update', { materialId, name: '标题条 v1', tags: ['标题'], groupIds: [] })
    assert.equal(updated.status, 200); assert.equal(updated.body.material.name, '标题条 v1'); assert.deepEqual(updated.body.material.groupIds, [])
    list = await call('list', { taskId: source.id })
    assert.equal(list.body.groups.find((group) => group.groupId === 'mg-0001').materialCount, 0)

    const confirmed = await call('confirm', { materialId, note: 'UI 确认通过' })
    assert.equal(confirmed.status, 200); assert.equal(confirmed.body.material.status, 'approved')
    assert.equal(confirmed.body.material.versions[0].approveNote, 'UI 确认通过')

    const inserted = await call('insert', { taskId: source.id, materialId, atFrame: 20, expectedSceneRevision: 1 })
    assert.equal(inserted.status, 200); assert.equal(inserted.body.materialVersion, 1); assert.equal(inserted.body.warningCount, 1)
    assert.equal(inserted.body.warnings[0].code, 'material-out-of-range')
    assert.equal((await call('get', { materialId, taskId: source.id })).status, 200)

    const newVersion = await call('new-version', { materialId, taskId: source.id, layerIds: ['code-2'], note: '只留圆形层' })
    assert.equal(newVersion.status, 200); assert.equal(newVersion.body.material.currentVersion, 2); assert.equal(newVersion.body.material.status, 'draft')
    const v2Confirmed = await call('confirm', { materialId, note: 'v2 确认' })
    assert.equal(v2Confirmed.status, 200); assert.equal(v2Confirmed.body.material.versions[1].status, 'approved')
    assert.equal((await call('group-update', { groupId: 'mg-0001', name: '片头标题' })).body.group.name, '片头标题')
    const deprecated = await call('deprecate', { materialId, note: '管理 API 下架' })
    assert.equal(deprecated.status, 200); assert.equal(deprecated.body.material.status, 'deprecated')
    const deleted = await call('group-delete', { groupId: 'mg-0001' })
    assert.equal(deleted.status, 200); assert.equal(deleted.body.groupId, 'mg-0001')
    list = await call('list', { taskId: source.id })
    assert.equal(list.body.materials[0].status, 'deprecated'); assert.deepEqual(list.body.groups, [])
    assert.equal(commits.length, 9)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
