/**
 * 发布（publish）：把一次导出打成 zip 写到指定目录，工作区只记 publish.json。
 *
 * 关键不变量：
 *   1. zip 里包含导出包文件 + deliver.json（签收凭据）
 *   2. 默认不打包预览图
 *   3. 工作区记录 zip 的绝对路径与 sha256，且与磁盘一致
 *   4. 同名不覆盖（自动加序号）
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { digestOfStack } from '../lib/domain/confirm.js'
import { runPublish } from '../lib/domain/publish.js'
import { hashFile, readManifest } from '../lib/core/workspace.js'
import { listZipEntries } from '../lib/core/zip.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-publish-'))
  const roundDir = path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001')
  const exportDir = path.join(dir, 'tasks', 't-001', 'export', 'sr-0002', 'export')
  fs.mkdirSync(roundDir, { recursive: true })
  fs.mkdirSync(path.join(exportDir, 'layers'), { recursive: true })
  fs.writeFileSync(path.join(roundDir, 'layer_00.png'), Buffer.from('png-layer'))
  fs.writeFileSync(path.join(exportDir, 'layers', 'layer_00.png'), Buffer.from('exported-layer'))
  fs.writeFileSync(path.join(exportDir, 'manifest.json'), '{"app":"asset-studio"}')
  fs.writeFileSync(path.join(exportDir, 'preview.png'), Buffer.from('preview'))

  const layerAbs = path.join(roundDir, 'layer_00.png')
  const task = {
    id: 't-001',
    title: 'publish test',
    canvas: { w: 8, h: 8 },
    keeps: [{ resultId: 'sr-0001', index: 0, bbox: { x: 0, y: 0, w: 8, h: 8 } }],
    decisions: [],
    stages: [
      { id: 'layers', status: 'done', results: [{ id: 'sr-0001', dir: 'tasks/t-001/layers/sr-0001', layers: [{ index: 0, path: 'layer_00.png', sha256: hashFile(layerAbs) }] }] },
      { id: 'export', status: 'done', results: [{ id: 'sr-0002', dir: 'tasks/t-001/export/sr-0002', files: [{ path: 'export/layers/layer_00.png' }] }] },
    ],
  }
  // 让导出包"未过期"：记录当前层栈 digest
  task.stages[1].results[0].keepsDigest = digestOfStack(task, dir)
  task.decisions = [{ id: 'dc-0001', digest: digestOfStack(task, dir) }]

  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-pub', name: 'pub', git: { enabled: false },
    tasks: [task],
  }, null, 2))
  return { dir, task, out: fs.mkdtempSync(path.join(os.tmpdir(), 'ls-out-')) }
}

test('发布生成 zip：含导出文件与 deliver.json，默认不含预览', async () => {
  const { dir, task, out } = makeWorkspace()
  const result = await runPublish({ workspaceDir: dir, task, dir: out, name: '猫-起居室' })

  assert.equal(fs.existsSync(result.zip), true)
  assert.equal(hashFile(result.zip), result.sha256)
  const entries = listZipEntries(fs.readFileSync(result.zip))
  assert.ok(entries.includes('猫-起居室/export/layers/layer_00.png'), '包含图层')
  assert.ok(entries.includes('猫-起居室/export/manifest.json'), '包含 manifest')
  assert.ok(entries.includes('猫-起居室/deliver.json'), '包含签收凭据')
  assert.ok(!entries.some((name) => /preview/i.test(name)), '默认不含预览')

  const recordPath = path.join(dir, result.dir, 'publish.json')
  const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'))
  assert.equal(record.zip, result.zip)
  assert.equal(record.zipSha256, result.sha256)
  assert.equal(record.exportId, 'sr-0002')

  // 发布记录不污染 deliver 阶段
  const manifest = readManifest(dir)
  const deliverStage = manifest.tasks[0].stages.find((stage) => stage.id === 'deliver') || { results: [] }
  assert.equal((deliverStage.results || []).length, 0, '发布不应写进 deliver 阶段')
  assert.equal((manifest.tasks[0].publishes || []).length, 1, '发布要写进任务模型')

  fs.rmSync(dir, { recursive: true, force: true })
  fs.rmSync(out, { recursive: true, force: true })
})

test('同名不覆盖：第二次自动加 -2', async () => {
  const { dir, task, out } = makeWorkspace()
  const first = await runPublish({ workspaceDir: dir, task, dir: out, name: 'same' })
  const second = await runPublish({ workspaceDir: dir, task, dir: out, name: 'same' })
  assert.equal(first.zip, path.join(out, 'same.zip'))
  assert.equal(second.zip, path.join(out, 'same-2.zip'))
  fs.rmSync(dir, { recursive: true, force: true })
  fs.rmSync(out, { recursive: true, force: true })
})
