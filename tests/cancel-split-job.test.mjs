import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { setRunner } from '../lib/domain/exec.js'
import { getTask, readManifest } from '../lib/core/workspace.js'
import { createJobScheduler } from '../lib/domain/job-scheduler.js'
import { readJob, requestJobCancel } from '../lib/domain/job-ledger.js'
import { submitSplitJob } from '../lib/domain/split-jobs.js'
import { runSplitJob } from '../lib/domain/split-run.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-cancel-split-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'input.png'), 'fake-input-bytes')
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  fs.writeFileSync(path.join(dir, '.assetstudio', 'capabilities.json'), JSON.stringify({
    schemaVersion: 1, capabilities: { split: { use: 'plugin-default' }, trim: { use: 'plugin-default' } },
  }, null, 2))
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-cancel-split', name: 'cancel-split', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'cancel split', canvas: { w: 100, h: 100 }, keeps: [], decisions: [],
      inputs: [{ id: 'in-1', path: 'input.png', removedAt: null, role: 'ref', name: 'input.png' }],
      stages: [
        { id: 'input', status: 'pending', results: [] },
        { id: 'layers', status: 'pending', results: [] },
        { id: 'export', status: 'pending', results: [] },
        { id: 'deliver', status: 'pending', results: [] },
      ],
    }],
  }, null, 2))
  return dir
}

async function waitUntil(check, timeoutMs = 2000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error('waitUntil timeout')
}

test('B-18：取消 split 运行中 job 会中止脚本并回退 layers 阶段状态', async () => {
  const dir = makeWorkspace()
  let signal = null
  const scheduler = createJobScheduler({
    runner: (job, ctx) => runSplitJob({ workspaceDir: ctx.workspaceDir, job, appendLog: ctx.appendLog, signal: ctx.signal }),
    lanes: { engine: 1 },
  })
  setRunner({
    async run(_bin, _argv, options = {}) {
      signal = options.signal
      return new Promise((resolve) => {
        options.signal.addEventListener('abort', () => resolve({
          ok: false, parsed: null, stdout: '', stderr: '', error: 'aborted', errorCode: 'ABORT_ERR',
        }), { once: true })
      })
    },
    runNode: async () => ({ ok: true, stdout: '', stderr: '', error: null }),
    paths: () => ({}),
  })
  try {
    const job = submitSplitJob({ workspaceDir: dir, taskId: 't-001', inputId: 'in-1', args: { layers: 1, steps: 1, max_side: 64 } })
    scheduler.addWorkspace(dir)
    scheduler.tick()
    await waitUntil(() => signal !== null)
    assert.equal(readJob(dir, job.id).status, 'running')
    assert.equal(getTask(dir, 't-001').stages.find((stage) => stage.id === 'layers').status, 'running')

    requestJobCancel(dir, job.id)
    scheduler.tick()
    assert.equal(signal.aborted, true)
    await scheduler.waitForIdle()

    const cancelled = readJob(dir, job.id)
    assert.equal(cancelled.status, 'cancelled')
    assert.equal(cancelled.error, null)
    const task = readManifest(dir).tasks.find((item) => item.id === 't-001')
    assert.equal(task.stages.find((stage) => stage.id === 'layers').status, 'pending')
    assert.equal((task.stages.find((stage) => stage.id === 'layers').results || []).length, 0)
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
