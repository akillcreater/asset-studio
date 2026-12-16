import test from 'node:test'
import assert from 'node:assert/strict'

import { ADMIN_TOOL_NAMES, buildToolSurface } from '../lib/tools/aliases.js'
import { shouldQueueToolCall } from '../lib/domain/write-scope.js'
import { createWorkspaceToolDefs } from '../lib/tools/workspace.js'
import { createTaskToolDefs } from '../lib/tools/task.js'
import { createOpsToolDefs } from '../lib/tools/ops.js'
import { createAssetToolDefs } from '../lib/tools/assets.js'
import { createSceneToolDefs } from '../lib/tools/scene.js'

test('5.40.50：低频工具收进 assetstudio_admin + assetstudio_help，主入口保持精简', async () => {
  const text = (value) => [{ type: 'text', text: String(value) }]
  const fake = [
    { name: 'task_get', description: '读任务卡片', parameters: { type: 'object', properties: {} }, output: { render: () => text('task-get-render') }, async execute() { return { from: 'task_get' } } },
    { name: 'assets_doctor', description: '环境自检', parameters: { type: 'object', properties: {} }, output: { render: (_a, v) => text('doctor-render:' + v.ok) }, async execute() { return { ok: true } } },
    { name: 'task_batch', description: '批量计划入队', parameters: { type: 'object', properties: {} }, output: { render: (_a, v) => text('batch-render:' + v.plan) }, async execute(args) { return { plan: args.action || '' } } },
  ]
  const surface = buildToolSurface(fake, text)
  assert.deepEqual(surface.map((def) => def.name), ['task_get', 'assetstudio_admin', 'assetstudio_help'])
  const admin = surface.find((def) => def.name === 'assetstudio_admin')
  const help = surface.find((def) => def.name === 'assetstudio_help')
  assert.deepEqual(admin.parameters.properties.action.enum, ['assets_doctor', 'task_batch'])
  assert.deepEqual(await admin.execute({ action: 'assets_doctor' }, {}), { ok: true })
  assert.deepEqual(await admin.execute({ action: 'task_batch', params: { action: 'plan' } }, {}), { plan: 'plan' })
  assert.match(admin.output.render({ action: 'assets_doctor' }, { ok: true })[0].text, /doctor-render:true/)
  await assert.rejects(() => admin.execute({ action: 'task_get' }, {}), /没有这个 action/)
  assert.match(String((await help.execute({}, {})).text), /常用主入口/)
  const adminHelp = await help.execute({ topic: 'admin' }, {})
  assert.ok(adminHelp.actions.includes('assets_doctor'))
  assert.match(adminHelp.text, /assets_doctor/)
  const doctorHelp = await help.execute({ topic: 'assets_doctor' }, {})
  assert.equal(doctorHelp.name, 'assets_doctor')
  assert.match(doctorHelp.description, /环境自检/)

  const real = buildToolSurface([
    ...createWorkspaceToolDefs({}), ...createTaskToolDefs({}), ...createSceneToolDefs({}), ...createOpsToolDefs({}), ...createAssetToolDefs({}),
  ], text)
  const names = real.map((def) => def.name)
  assert.equal(names.length, 46)
  assert.ok(names.includes('task_status'))
  assert.ok(names.includes('sprite_get'))
  assert.ok(names.includes('sprite_review'))
  assert.ok(names.includes('layer_get'))
  assert.ok(names.includes('layer_review'))
  assert.ok(names.includes('scene_motion_probe'))
  assert.ok(names.includes('scene_status'))
  assert.ok(names.includes('scene_review'))
  assert.ok(names.includes('scene_checkpoint'))
  assert.ok(names.includes('scene_restore'))
  assert.ok(names.includes('scene_time'))
  assert.ok(names.includes('asset_import_many'))
  assert.ok(names.includes('task_export_to_dir'))
  assert.equal(ADMIN_TOOL_NAMES.length, 18)
  for (const hidden of ADMIN_TOOL_NAMES) assert.equal(names.includes(hidden), false, hidden + ' 不应单列')
  for (const retired of ['task_split', 'capability_route', 'capability_run']) assert.equal(names.includes(retired), false)
  assert.equal(shouldQueueToolCall('sprite_frame_restore', { taskId: 't-1', frameIndex: 0, frameRevision: 1, expectedSpriteVersion: 1 }), true)
})
