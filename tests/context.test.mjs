/**
 * 交接上下文：ref → 定位事实（路径/sha/尺寸/trim/来源）+ 能力清单。
 *
 * 这是"用户指定某一层，智能体接着执行"的入口；不写死动作，只给事实。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'

import { buildTaskContext } from '../lib/domain/context.js'
import { importImageLayer } from '../lib/domain/import-layer.js'
import { getTask } from '../lib/core/workspace.js'
import { hashFile } from '../lib/core/workspace.js'
import { createQueuedJob, transitionStoredJob } from '../lib/domain/job-ledger.js'

function makePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x += 1) {
      const i = y * (w * 3 + 1) + 1 + x * 3
      raw[i] = 120; raw[i + 1] = 80; raw[i + 2] = 40
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-ctx-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-ctx', name: 'ctx', git: { enabled: false },
    tasks: [{ id: 't-001', title: 'ctx', canvas: { w: 100, h: 80 }, keeps: [], inputs: [], decisions: [], stages: [{ id: 'layers', status: 'pending', results: [] }] }],
  }, null, 2))
  fs.writeFileSync(path.join(dir, '.assetstudio', 'capabilities.json'), JSON.stringify({
    version: 1,
    capabilities: { 'shadow-pair': { script: 'scripts/shadow-pair.py', label: '影子分离', input: 'layer', paramsHint: { dilate: 72 } } },
  }, null, 2))
  const img = path.join(dir, 'src.png')
  fs.writeFileSync(img, makePng(40, 20))
  return { dir, img }
}

test('ref=sr-0001#0：返回路径、sha、尺寸、trim、来源与能力清单', async () => {
  const { dir, img } = makeWorkspace()
  const task = getTask(dir, 't-001')
  await importImageLayer({ workspaceDir: dir, task, source: { path: img }, name: '猫', group: 'prop' })

  const ctx = buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001'), refs: ['sr-0001#0'], capabilityDetails: true })
  assert.equal(ctx.kind, 'asset-studio/handoff')
  assert.equal(ctx.workspace, dir)
  assert.equal(ctx.task.id, 't-001')
  assert.equal(ctx.targets.length, 1)
  const target = ctx.targets[0]
  assert.equal(target.ref, 't-001/sr-0001#0')
  assert.equal(target.kind, 'layer')
  assert.equal(target.op, 'import')
  assert.equal(target.exists, true)
  assert.deepEqual(target.size, { w: 40, h: 20 })
  assert.deepEqual(target.trim, { x: 0, y: 0, w: 40, h: 20 })
  assert.equal(target.sha256, hashFile(path.join(dir, target.path)))
  // 内置在前、注册在后；注册的带参数名与脚本名
  assert.deepEqual(ctx.capabilities.slice(0, 5).map((c) => c.name), ['split', 'merge', 'export', 'trim', 'clean'])
  const shadow = ctx.capabilities.find((c) => c.name === 'shadow-pair')
  assert.ok(shadow && shadow.kind === 'registered')
  assert.deepEqual(shadow.params, ['dilate'])
  assert.equal(shadow.scriptName, 'shadow-pair.py')
  const compact = buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001'), refs: ['sr-0001#0'] })
  const compactShadow = compact.capabilities.find((entry) => entry.name === 'shadow-pair')
  assert.equal(compactShadow.kind, 'registered')
  assert.equal(compactShadow.params, undefined)
  assert.equal(compactShadow.paramsHint, undefined)
  assert.equal(compactShadow.script, undefined)
  assert.equal(compactShadow.capabilityKind, undefined)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('多选 ref 与输入池 ref', () => {
  const { dir, img } = makeWorkspace()
  fs.copyFileSync(img, path.join(dir, 'in.png'))
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, '.assetstudio/workspace.json'), 'utf8'))
  manifest.tasks[0].inputs = [{ id: 'in-1', path: 'in.png', name: '输入图' }]
  fs.writeFileSync(path.join(dir, '.assetstudio/workspace.json'), JSON.stringify(manifest, null, 2))

  const ctx = buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001'), refs: ['in-1'] })
  assert.equal(ctx.targets[0].ref, 't-001/in-1')
  assert.equal(ctx.targets[0].kind, 'input')
  assert.deepEqual(ctx.targets[0].size, { w: 40, h: 20 })
  assert.equal(ctx.inputs.length, 1)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('非法 ref 明确报错', () => {
  const { dir } = makeWorkspace()
  assert.throws(
    () => buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001'), refs: ['nope'] }),
    /ref 格式不对/,
  )
  fs.rmSync(dir, { recursive: true, force: true })
})

test('open jobs 随上下文返回，终态和其他任务的 job 不返回', () => {
  const { dir } = makeWorkspace()
  const running = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
  transitionStoredJob(dir, running.id, 'running', {})
  const done = createQueuedJob(dir, { taskId: 't-001', kind: 'split' })
  transitionStoredJob(dir, done.id, 'running', {})
  transitionStoredJob(dir, done.id, 'succeeded', { resultId: 'sr-0001' })
  createQueuedJob(dir, { taskId: 't-002', kind: 'split' })
  const ctx = buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001') })
  assert.equal(ctx.jobs.length, 1)
  assert.equal(ctx.jobs[0].id, running.id)
  assert.equal(ctx.jobs[0].status, 'running')
  assert.equal(ctx.jobs.some((job) => job.id === done.id), false)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('B-24：split 层缺 name/sha 时从 keeps 补名并带上一次签收 sha', async () => {
  const { dir, img } = makeWorkspace()
  try {
    await importImageLayer({ workspaceDir: dir, task: getTask(dir, 't-001'), source: { path: img }, name: '拍立得', group: 'prop' })
    const manifestPath = path.join(dir, '.assetstudio', 'workspace.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    const task = manifest.tasks.find((item) => item.id === 't-001')
    const result = task.stages.find((stage) => stage.id === 'layers').results[0]
    const layer = result.layers[0]
    delete layer.name
    delete layer.group
    delete layer.sha256
    task.keeps = [{ resultId: result.id, index: layer.index, name: '秋日长椅拍立得相片', group: 'prop', bbox: { x: 0, y: 0, w: 40, h: 20 } }]
    task.decisions = [{ id: 'dc-0001', digest: 'sha256:old', snapshot: [{ resultId: result.id, index: layer.index, sha256: 'old-sha', bbox: { x: 0, y: 0, w: 40, h: 20 } }] }]
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))

    const ctx = buildTaskContext({ workspaceDir: dir, task: getTask(dir, 't-001') })
    const target = ctx.targets[0]
    assert.equal(target.name, '秋日长椅拍立得相片')
    assert.equal(target.group, 'prop')
    assert.equal(target.layerSha256, '')
    assert.equal(target.signedSha256, 'old-sha')
    assert.equal(target.signedDecisionId, 'dc-0001')
    assert.equal(target.signedMatchesDisk, false)
    assert.equal(target.sha256, hashFile(path.join(dir, target.path)))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
