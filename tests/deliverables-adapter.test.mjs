import test from 'node:test'
import assert from 'node:assert/strict'

import {
  confirmDeliverable, deliverDeliverable, deliverableKindOf, deliverableState,
  exportDeliverable, getDeliverableAdapter, listDeliverableAdapters, listDeliverableTypes,
  registerDeliverableAdapter, unregisterDeliverableAdapter,
} from '../lib/domain/deliverables.js'
import { isConfirmed } from '../lib/domain/confirm.js'

test('deliverable adapter：默认 layer-stack → 原 isConfirmed 行为不变', () => {
  const task = { title: 'noop', keeps: [], canvas: { w: 4, h: 4 }, decisions: [], stages: [] }
  assert.equal(deliverableKindOf(task), 'layer-stack')
  assert.equal(getDeliverableAdapter(task).kind, 'layer-stack')
  assert.deepEqual(deliverableState(task), isConfirmed(task))
  assert.equal(listDeliverableAdapters().some((item) => item.kind === 'layer-stack'), true)
})

test('deliverable adapter：confirm/export/deliver 都按 task.deliverableKind 分派（stub）', async () => {
  const calls = []
  const stub = {
    label: '测试适配器',
    state: () => ({ confirmed: false, digest: 'x', decision: null }),
    digest: () => 'x',
    snapshot: () => [],
    confirm: async (input) => { calls.push(['confirm', input.note]); return { ok: true } },
    export: async (input) => { calls.push(['export', input.exportId]); return { ok: true } },
    deliver: async (input) => { calls.push(['deliver', input.workflow]); return { ok: true } },
  }
  registerDeliverableAdapter('test-kind', stub)
  try {
    const task = { deliverableKind: 'test-kind', id: 't-001' }
    await confirmDeliverable({ task, note: 'n' })
    await exportDeliverable({ task, exportId: 'e-1' })
    await deliverDeliverable({ task, workflow: 'delivery' })
    assert.deepEqual(calls, [['confirm', 'n'], ['export', 'e-1'], ['deliver', 'delivery']])
  } finally { unregisterDeliverableAdapter('test-kind') }
})

test('deliverable adapter：未注册的 kind 给出明确错误', () => {
  assert.throws(() => getDeliverableAdapter({ deliverableKind: 'missing-kind' }), /没有这个 deliverableKind 的适配器/)
  assert.throws(() => registerDeliverableAdapter('Bad Name', {}), /deliverableKind/)
  assert.throws(() => registerDeliverableAdapter('test-empty', {}), /缺少/)
})

test('deliverable types catalog：UI 可选类型来自 adapter.create，不再写死两套分支', () => {
  const base = listDeliverableTypes()
  assert.deepEqual(base.map((item) => item.kind), ['layer-stack', 'sprite', 'scene', 'audio'])
  assert.equal(base[0].label, '图层素材')
  assert.equal(base[1].label, '精灵动画')
  assert.equal(base[0].form, 'layer-stack')
  assert.equal(base[1].form, 'sprite')
  assert.equal(base[2].label, '导演台 · 场景')
  assert.equal(base[2].form, 'scene')
  assert.equal(base[3].label, '音频任务')
  assert.equal(base[3].form, 'audio')
  const noop = { state: () => ({ confirmed: false }), digest: () => '', snapshot: () => [], confirm: () => ({}), export: () => ({}), deliver: () => ({}) }
  registerDeliverableAdapter('test-newform', { ...noop, label: '测试', create: { group: '未来', label: '测试资产', description: '目录测试', form: 'future' } })
  try {
    const found = listDeliverableTypes().find((item) => item.kind === 'test-newform')
    assert.equal(found.label, '测试资产')
    assert.equal(found.form, 'future')
  } finally { unregisterDeliverableAdapter('test-newform') }
})
