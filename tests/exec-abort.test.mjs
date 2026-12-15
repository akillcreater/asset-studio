import test from 'node:test'
import assert from 'node:assert/strict'

import { runBinary } from '../lib/domain/exec.js'
import '../lib/io/engine.js'

test('B-18：execFile 真子进程收到 AbortSignal 后立即结束', async () => {
  const controller = new AbortController()
  const started = Date.now()
  const timer = setTimeout(() => controller.abort(), 80)
  try {
    const res = await runBinary(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {
      timeoutMs: 8000,
      signal: controller.signal,
    })
    const elapsed = Date.now() - started
    assert.equal(res.ok, false)
    assert.ok(elapsed < 3000, '期望 AbortSignal 很快结束子进程，实际 ' + elapsed + 'ms')
    assert.equal(controller.signal.aborted, true)
    assert.ok(res.errorCode === 'ABORT_ERR' || /abort/i.test(String(res.error || '')))
  } finally {
    clearTimeout(timer)
  }
})
