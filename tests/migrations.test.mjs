/**
 * 单元测试：迁移（前向、幂等、关键字段补齐）。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { SCHEMA_VERSION, migrateManifest } from '../lib/core/migrations.js'

test('schema 已是最新时不做修改', () => {
  const doc = { schemaVersion: SCHEMA_VERSION, tasks: [] }
  const result = migrateManifest(doc)
  assert.equal(result.changed, false)
})

test('v6 → 最新：补 canvas / keeps 默认值 / inputs / 去掉主图', () => {
  const v6 = {
    schemaVersion: 6,
    tasks: [{
      id: 't-1',
      reference: { path: 'refs/t-1@v1.png', sha256: 'abc', addedAt: '2026-01-01T00:00:00.000Z' },
      stages: [],
      keeps: [],
    }],
  }
  const result = migrateManifest(v6)
  assert.equal(result.changed, true)
  assert.equal(result.manifest.schemaVersion, SCHEMA_VERSION)
  const task = result.manifest.tasks[0]
  assert.ok(task.canvas && task.canvas.w > 0, '要有 canvas')
  assert.ok(Array.isArray(task.inputs) && task.inputs.length === 1, 'reference 要变成 inputs[0]')
  assert.equal(task.inputs[0].role, 'ref', '主图语义要归一到 ref')
  assert.ok(result.manifest.tasks[0].keeps.every((item) => item.bbox), '每个 keep 都要有 bbox')
})

test('迁移幂等：连跑两次结果一致', () => {
  const v6 = { schemaVersion: 6, tasks: [{ id: 't-1', reference: { path: 'refs/a.png', sha256: 'x' }, stages: [], keeps: [] }] }
  const once = migrateManifest(JSON.parse(JSON.stringify(v6))).manifest
  const twice = migrateManifest(JSON.parse(JSON.stringify(once))).manifest
  assert.deepEqual(twice, once)
})
