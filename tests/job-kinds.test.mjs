import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { setRunner } from '../lib/domain/exec.js'
import { readManifest } from '../lib/core/workspace.js'
import { readJob } from '../lib/domain/job-ledger.js'
import { submitCapabilityJob, runCapabilityJob } from '../lib/domain/capability-jobs.js'
import { submitScriptStageJob, runScriptStageJob } from '../lib/domain/stage-jobs.js'
import { createJobScheduler } from '../lib/domain/job-scheduler.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-job-kinds-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'input.png'), 'fake-input')
  fs.writeFileSync(path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001', 'layer_00.png'), 'fake-source')
  fs.writeFileSync(path.join(dir, 'scripts', 'testcap.py'), '# fake capability\n')
  fs.writeFileSync(path.join(dir, 'scripts', 'qa.py'), '# fake qa\n')
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  fs.writeFileSync(path.join(dir, '.assetstudio', 'capabilities.json'), JSON.stringify({
    schemaVersion: 1,
    capabilities: { testcap: { script: 'scripts/testcap.py', label: 'TestCap', input: 'layer', outputType: 'layers' } },
  }, null, 2))
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-job-kinds', name: 'job-kinds', git: { enabled: false },
    tasks: [{
      id: 't-001', title: 'job kinds', canvas: { w: 100, h: 100 }, keeps: [], decisions: [],
      inputs: [{ id: 'in-1', path: 'input.png', removedAt: null, role: 'ref', name: 'input.png' }],
      stages: [
        { id: 'input', kind: 'input', status: 'pending', results: [] },
        {
          id: 'layers', kind: 'layers', status: 'pending',
          results: [{
            id: 'sr-0001', dir: 'tasks/t-001/layers/sr-0001', createdBy: 'agent', status: 'done',
            layers: [{
              index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png', sha256: 'source-sha',
              trim: { x: 0, y: 0, w: 100, h: 100 }, width: 100, height: 100,
            }],
          }],
        },
        { id: 'qa', kind: 'script', script: 'scripts/qa.py', params: { threshold: 1 }, blocking: false, status: 'pending', results: [] },
        { id: 'export', kind: 'export', status: 'pending', results: [] },
        { id: 'deliver', kind: 'deliver', status: 'pending', results: [] },
      ],
    }],
  }, null, 2))
  return dir
}

setRunner({
  async run(_bin, argv) {
    const outIndex = argv.indexOf('--out')
    const outDir = argv[outIndex + 1]
    fs.mkdirSync(outDir, { recursive: true })
    if (String(argv[0] || '').endsWith('qa.py')) {
      fs.writeFileSync(path.join(outDir, 'qa.txt'), 'ok')
      return { ok: true, stdout: '', stderr: '', error: null, parsed: { ok: true, outputs: [{ path: 'qa.txt', role: 'report' }] } }
    }
    fs.writeFileSync(path.join(outDir, 'out.png'), 'fake-output')
    return { ok: true, stdout: '', stderr: '', error: null, parsed: { ok: true, outputs: [{ path: 'out.png' }] } }
  },
  runNode: async () => ({ ok: true, stdout: '{"ok":true,"outputs":[]}', stderr: '', error: null, status: 0 }),
  paths: () => ({}),
})

test('capability 异步：入队固定源层快照，runner 完成后写回轮次', async () => {
  const dir = makeWorkspace()
  const scheduler = createJobScheduler({
    runner: (job, ctx) => runCapabilityJob({ workspaceDir: ctx.workspaceDir, job }),
    lanes: { engine: 1 },
  })
  try {
    const job = submitCapabilityJob({ workspaceDir: dir, taskId: 't-001', capability: 'testcap', resultId: 'sr-0001', index: 0, params: { prompt: 'x' } })
    assert.equal(job.status, 'queued')
    assert.equal(job.kind, 'capability')
    assert.equal(job.inputs.length, 1)
    assert.equal(fs.existsSync(job.inputs[0].abs), true)
    scheduler.addWorkspace(dir)
    scheduler.tick()
    await scheduler.waitForIdle()
    const done = readJob(dir, job.id)
    assert.equal(done.status, 'succeeded')
    assert.ok(done.resultId)
    const task = readManifest(dir).tasks.find((item) => item.id === 't-001')
    const results = task.stages.find((stage) => stage.id === 'layers').results
    assert.equal(results.length, 2)
    assert.equal(results[1].id, done.resultId)
    assert.equal(results[1].op, 'testcap')
    assert.equal(fs.existsSync(path.join(dir, results[1].layers[0].path)), true)
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('script stage 异步：固定 stage 配置后 runner 写回结果', async () => {
  const dir = makeWorkspace()
  const scheduler = createJobScheduler({
    runner: (job, ctx) => runScriptStageJob({ workspaceDir: ctx.workspaceDir, job }),
    lanes: { engine: 1 },
  })
  try {
    const job = submitScriptStageJob({ workspaceDir: dir, taskId: 't-001', stageId: 'qa' })
    assert.equal(job.status, 'queued')
    assert.equal(job.kind, 'script')
    assert.equal(job.params.stage.params.threshold, 1)
    scheduler.addWorkspace(dir)
    scheduler.tick()
    await scheduler.waitForIdle()
    const done = readJob(dir, job.id)
    assert.equal(done.status, 'succeeded')
    assert.equal(done.phase, 'done')
    const task = readManifest(dir).tasks.find((item) => item.id === 't-001')
    const stage = task.stages.find((item) => item.id === 'qa')
    assert.equal(stage.results.length, 1)
    assert.equal(stage.results[0].id, done.resultId)
    assert.equal(stage.status, 'done')
  } finally {
    scheduler.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
