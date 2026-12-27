import test from 'node:test'
import assert from 'node:assert/strict'

import { clearPerf, perfSnapshot, recordPerf, renderPerfSnapshot } from '../lib/core/perf.js'
import { createPerfToolDefs } from '../lib/tools/perf.js'
import { shouldQueueToolCall } from '../lib/domain/write-scope.js'

test('B-88 性能观测：内存环按 source/kind/op 聚合 p50/p95/max、bytes、最慢请求与 workspace 分段；perf_snapshot 只读可清样', async () => {
  clearPerf()
  for (const ms of [10, 20, 30, 40, 50]) recordPerf({ source: 'server', kind: 'request', op: 'workspace', ms, bytes: 100, ok: true, status: 200, method: 'GET', at: Date.now() })
  for (const ms of [5, 15, 25]) recordPerf({ source: 'client', kind: 'fetch', op: 'workspace', ms, bytes: 100, ok: true, at: Date.now() })
  recordPerf({ source: 'server', kind: 'detail', op: 'workspace', ms: 45, bytes: 100, ok: true, at: Date.now(), detail: { readManifestMs: 2, tasksMs: 20, boardMs: 1, taskCount: 39, taskBytes: 8000 } })
  recordPerf({ source: 'server', kind: 'request', op: 'task', ms: 70, bytes: 50, ok: false, status: 500, at: Date.now() })
  const snap = perfSnapshot({ windowMinutes: 15 })
  assert.equal(snap.samplesTotal, 10); assert.equal(snap.samplesInWindow, 10)
  const server = snap.byOp.find((row) => row.source === 'server' && row.kind === 'request' && row.op === 'workspace')
  assert.equal(server.count, 5); assert.equal(server.p50, 30); assert.equal(server.p95, 50); assert.equal(server.max, 50); assert.equal(server.avgBytes, 100)
  const client = snap.byOp.find((row) => row.source === 'client' && row.kind === 'fetch')
  assert.equal(client.count, 3); assert.equal(client.p95, 25)
  assert.equal(snap.byOp.find((row) => row.op === 'task').errors, 1)
  assert.equal(snap.slowest[0].op, 'task'); assert.equal(snap.slowest[0].ms, 70); assert.equal(snap.slowest[0].ok, false)
  assert.equal(snap.details.length, 1); assert.equal(snap.details[0].detail.taskCount, 39)
  assert.match(renderPerfSnapshot(snap), /server request workspace/) 
  const def = createPerfToolDefs({ text: (value) => [{ type: 'text', text: String(value) }] })[0]
  const output = await def.execute({ windowMinutes: 15 })
  assert.match(output.text, /性能观测/); assert.match(output.text, /workspace 分段/)
  assert.equal(shouldQueueToolCall('perf_snapshot', {}), false)
  const cleared = await def.execute({ clear: true })
  assert.equal(cleared.samplesInWindow, 0); assert.match(cleared.text, /还没有样本/)
  clearPerf()
})
