import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { setRunner } from '../lib/domain/exec.js'
import { readManifest } from '../lib/core/workspace.js'
import { readJob } from '../lib/domain/job-ledger.js'
import { submitSplitJob } from '../lib/domain/split-jobs.js'
import { runSplitJob, runSplitTask } from '../lib/domain/split-run.js'
import { createJobScheduler } from '../lib/domain/job-scheduler.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-split-job-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'input.png'), 'fake-input-bytes')
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  fs.writeFileSync(path.join(dir, '.assetstudio', 'capabilities.json'), JSON.stringify({ schemaVersion: 1, capabilities: { split: { use: 'plugin-default' }, trim: { use: 'plugin-default' } } }, null, 2))
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-split-job', name: 'split-job', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'split job', canvas: { w: 100, h: 100 }, keeps: [], decisions: [],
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

setRunner({
  async run(_bin, argv) {
    if (String(argv[0] || '').endsWith('trim_layer.py')) return { ok: false, error: 'fake-trim', stdout: '', stderr: '', parsed: null }
    const outIndex = argv.indexOf('--out')
    const outDir = argv[outIndex + 1]
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(path.join(outDir, 'layer_00.png'), 'fake-layer')
    return {
      ok: true, stdout: '', stderr: '', error: null,
      parsed: {
        ok: true, layer_stats: [{ file: 'layer_00.png', alpha_min: 0, alpha_max: 255 }],
        layers: 1, steps: 1, render_size: 100, seed: 1, elapsed_s: 0.1,
        reconstruction: { mean_abs_diff: 0 }, engine: 'fake',
      },
    }
  },
  runNode: async () => ({ ok: true, stdout: '', stderr: '', error: null }),
  paths: () => ({}),
})

test('runSplitTask：同步路径走共享 split 实现并写入轮次', async () => {
  const dir = makeWorkspace()
  try {
    const result = await runSplitTask({ workspaceDir: dir, taskId: 't-001', inputId: 'in-1', args: { layers: 1, steps: 1, max_side: 64 } })
    assert.equal(result.taskId, 't-001')
    assert.equal(result.layerCount, 1)
    const manifest = readManifest(dir)
    const task = manifest.tasks.find((item) => item.id === 't-001')
    assert.equal(task.stages.find((stage) => stage.id === 'layers').results.length, 1)
    const round = task.stages.find((stage) => stage.id === 'layers').results[0]
    assert.equal(round.id, result.resultId)
    assert.equal(fs.existsSync(path.join(dir, round.layers[0].path)), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('submitSplitJob → scheduler → runSplitJob：异步完成并回写结果', async () => {
  const dir = makeWorkspace()
  const scheduler = createJobScheduler({
    runner: (job, ctx) => runSplitJob({ workspaceDir: ctx.workspaceDir, job, appendLog: ctx.appendLog }),
    lanes: { split: 1 },
  })
  try {
    const job = submitSplitJob({ workspaceDir: dir, taskId: 't-001', inputId: 'in-1', args: { layers: 1, steps: 1, max_side: 64, seed: 7 } })
    assert.equal(job.status, 'queued')
    assert.equal(job.kind, 'split')
    assert.equal(job.params.seed, 7)
    assert.equal(job.inputs.length, 1)
    assert.equal(fs.existsSync(job.inputs[0].abs), true)
    scheduler.addWorkspace(dir)
    scheduler.tick()
    await scheduler.waitForIdle()
    const done = readJob(dir, job.id)
    assert.equal(done.status, 'succeeded')
    assert.ok(done.resultId)
    const manifest = readManifest(dir)
    const task = manifest.tasks.find((item) => item.id === 't-001')
    const results = task.stages.find((stage) => stage.id === 'layers').results
    assert.equal(results.length, 1)
    assert.equal(results[0].id, done.resultId)
    assert.equal(fs.existsSync(path.join(dir, results[0].layers[0].path)), true)
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
