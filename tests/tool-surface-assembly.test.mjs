import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SURFACE_BUNDLES, SURFACE_SELECTABLE, SURFACE_ACTIONS, SURFACE_TOOL_NAME,
  createSurfaceRuntime, createSurfaceToolDef, renderSurfaceSnapshot,
} from '../lib/tools/surface.js'

const ALL = Object.values(SURFACE_BUNDLES).flat()

function fakeAgent(id = 'a') {
  const agent = {
    id, calls: [], disposed: 0,
    ctx: {
      tools: {
        restrict(filter) {
          agent.calls.push(filter)
          return () => { agent.disposed += 1 }
        },
      },
    },
  }
  return agent
}

test('B-113 surface bundles：恰好覆盖 59 个已注册工具，无重复、无遗漏', () => {
  assert.equal(ALL.length, 59)
  assert.equal(new Set(ALL).size, 59)
  assert.deepEqual(Object.fromEntries(Object.entries(SURFACE_BUNDLES).map(([key, names]) => [key, names.length])), {
    core: 13, task: 14, assets: 6, scene: 11, sprite: 7, audio: 4, layer: 2, flow: 2,
  })
  assert.deepEqual(SURFACE_ACTIONS, ['status', 'set', 'add', 'remove', 'reset'])
  assert.equal(SURFACE_TOOL_NAME, 'assetstudio_surface')
  assert.ok(SURFACE_BUNDLES.core.includes('assetstudio_surface'))
  assert.ok(!SURFACE_SELECTABLE.includes('core'))
})

test('B-113 surface runtime：set/add/remove/status/reset 只影响当前 agent 并管理 disposer', () => {
  const runtime = createSurfaceRuntime({ allToolNames: ALL })
  const a = fakeAgent('agent-a')
  const b = fakeAgent('agent-b')
  const full = runtime.snapshot(a)
  assert.equal(full.mode, 'full'); assert.equal(full.visibleCount, 59); assert.equal(full.hiddenCount, 0)
  assert.equal(full.activeBundles.length, 8)

  const set = runtime.apply(a, 'set', ['scene', 'assets'])
  assert.equal(set.mode, 'custom'); assert.equal(set.visibleCount, 30); assert.equal(set.hiddenCount, 29)
  assert.deepEqual(set.activeBundles, ['core', 'assets', 'scene'])
  assert.ok(set.visibleTools.includes('scene_apply')); assert.ok(set.visibleTools.includes('asset_import'))
  assert.ok(!set.visibleTools.includes('audio_run')); assert.ok(!set.visibleTools.includes('flow_get'))
  assert.ok(SURFACE_BUNDLES.core.every((name) => set.visibleTools.includes(name)))
  assert.equal(a.calls.length, 1)
  assert.ok(a.calls[0].deny.includes('audio_run')); assert.ok(!a.calls[0].deny.includes('scene_apply'))
  assert.equal(runtime.snapshot(b).mode, 'full', '别的 agent 不受影响')
  assert.equal(a.disposed, 0)

  const added = runtime.apply(a, 'add', ['sprite'])
  assert.equal(added.visibleCount, 37); assert.deepEqual(added.activeBundles, ['core', 'assets', 'scene', 'sprite'])
  assert.equal(a.calls.length, 2); assert.equal(a.disposed, 1, '换 mask 时旧 mask dispose 一次')
  assert.equal(runtime.snapshot(b).visibleCount, 59)

  const removed = runtime.apply(a, 'remove', ['assets'])
  assert.equal(removed.visibleCount, 31); assert.deepEqual(removed.activeBundles, ['core', 'scene', 'sprite'])
  assert.equal(a.disposed, 2)

  assert.throws(() => runtime.apply(a, 'set', ['not-a-pack']), /未知能力包/)
  assert.throws(() => runtime.apply(a, 'set', ['core']), /core 是永远保留的基础包/)
  assert.throws(() => runtime.apply(a, 'add', []), /至少一个 bundles/)
  assert.throws(() => runtime.apply(a, 'wat', []), /未知 action/)
  assert.equal(runtime.snapshot(a).visibleCount, 31, '校验失败不改已有 mask')
  assert.equal(a.disposed, 2)

  const reset = runtime.apply(a, 'reset')
  assert.equal(reset.mode, 'full'); assert.equal(reset.visibleCount, 59); assert.equal(a.disposed, 3)
  assert.equal(runtime.snapshot(a).mode, 'full')
  assert.equal(runtime.apply(a, 'reset').visibleCount, 59)
  assert.equal(a.disposed, 3)

  const fromFull = runtime.apply(a, 'remove', ['flow', 'layer'])
  assert.equal(fromFull.mode, 'custom'); assert.equal(fromFull.hiddenCount, 4); assert.equal(fromFull.visibleCount, 55)
  assert.deepEqual(fromFull.activeBundles.filter((name) => name === 'flow' || name === 'layer'), [])
  assert.equal(runtime.apply(a, 'add', ['flow']).visibleCount, 57)
  assert.equal(runtime.apply(a, 'set', SURFACE_SELECTABLE).mode, 'full', '选满等价 full')
  assert.equal(runtime.snapshot(a).mode, 'full')
})

test('B-113 surface runtime：disposeAgent/disposeAll 幂等；prefix 用于 dev 变体', () => {
  const runtime = createSurfaceRuntime({ allToolNames: ALL })
  const a = fakeAgent('a')
  runtime.apply(a, 'set', ['scene'])
  assert.equal(runtime.disposeAgent(a), true)
  assert.equal(runtime.disposeAgent(a), false)
  assert.equal(a.disposed, 1)
  runtime.apply(a, 'set', ['audio'])
  const b = fakeAgent('b')
  runtime.apply(b, 'set', ['layer'])
  runtime.disposeAll()
  assert.equal(a.disposed, 2); assert.equal(b.disposed, 1)
  assert.equal(runtime.snapshot(a).mode, 'full')

  const dev = createSurfaceRuntime({ allToolNames: ALL, toolPrefix: 'dev_' })
  const d = fakeAgent('dev-agent')
  const result = dev.apply(d, 'set', ['scene', 'assets'])
  assert.ok(result.visibleTools.every((name) => name.startsWith('dev_')))
  assert.ok(d.calls[0].deny.every((name) => name.startsWith('dev_')))
  assert.ok(d.calls[0].deny.includes('dev_audio_run'))
})

test('B-113 surface tool def：execute 走当前 exec.agent 并 render 文本', async () => {
  const runtime = createSurfaceRuntime({ allToolNames: ALL })
  const tool = createSurfaceToolDef({ getRuntime: () => runtime })
  assert.equal(tool.name, 'assetstudio_surface')
  assert.deepEqual(tool.parameters.properties.action.enum, SURFACE_ACTIONS.slice())
  const agent = fakeAgent('calling-agent')
  const result = await tool.execute({ action: 'set', bundles: ['scene', 'assets'] }, { agent })
  assert.equal(result.mode, 'custom'); assert.equal(result.visibleCount, 30)
  assert.match(result.text, /工具面 custom · core \+ assets \+ scene · 可见 30\/59/)
  assert.match(result.text, /下一张模型工具表|下一轮模型侧/)
  assert.match(renderSurfaceSnapshot(runtime.snapshot(agent)), /当前可见工具：/)
  await assert.rejects(() => tool.execute({ action: 'status' }, {}), /只能在有 agent scope/)
  await assert.rejects(() => createSurfaceToolDef().execute({}, { agent }), /尚未就绪/)
})
