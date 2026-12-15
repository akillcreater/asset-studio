/**
 * 导入图层（5.2）：把一张图片复制成一个轮次。
 *
 * 语义要求（和拆层/合并/能力产物一致）：
 *   - 出现在 layers 段的 results 里，有 dir 与一层 layer{index:0}
 *   - 文件真实落盘、sha256 记录、层路径是工作区相对（面板 dirty/导出都靠它）
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { importImageLayer } from '../lib/domain/import-layer.js'
import { readManifest, getTask } from '../lib/core/workspace.js'

// 1×1 PNG（透明）
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-import-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9,
    revision: 1,
    workspaceId: 'ws-import-test',
    name: 'import test',
    git: { enabled: false, reason: 'test' },
    stages: ['input', 'layers', 'export', 'deliver'],
    tasks: [{ id: 't-001', title: 't', canvas: { w: 1, h: 1 }, stages: [{ id: 'layers', status: 'pending', results: [] }], keeps: [] }],
  }, null, 2))
  const img = path.join(dir, 'source.png')
  fs.writeFileSync(img, PNG_1X1)
  return { dir, img }
}

test('导入生成一个新轮次：一层、文件落盘、路径为工作区相对', async () => {
  const { dir, img } = makeWorkspace()
  const task = getTask(dir, 't-001')
  const imported = await importImageLayer({ workspaceDir: dir, task, source: { path: img }, name: '外部猫图', group: 'prop', by: 'user' })

  assert.equal(imported.resultId, 'sr-0001')
  assert.equal(imported.dir, 'tasks/t-001/layers/sr-0001')
  assert.equal(imported.file, 'tasks/t-001/layers/sr-0001/import.png')
  assert.equal(fs.existsSync(path.join(dir, imported.file)), true)

  const manifest = readManifest(dir)
  const layersStage = manifest.tasks[0].stages.find((stage) => stage.id === 'layers')
  const result = layersStage.results[0]
  assert.equal(result.kind, 'derive')
  assert.equal(result.op, 'import')
  assert.equal(result.dir, 'tasks/t-001/layers/sr-0001')
  assert.equal(result.layers.length, 1)
  assert.equal(result.layers[0].path, 'tasks/t-001/layers/sr-0001/import.png')
  assert.equal(result.layers[0].sha256, imported.layer.sha256)
  assert.equal(result.layers[0].name, '外部猫图')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('导入不自动进保留清单（要人/智能体自己勾）', async () => {
  const { dir, img } = makeWorkspace()
  const task = getTask(dir, 't-001')
  await importImageLayer({ workspaceDir: dir, task, source: { path: img } })
  assert.deepEqual(readManifest(dir).tasks[0].keeps, [])
  fs.rmSync(dir, { recursive: true, force: true })
})

test('从输入池导入：按 inputId 取来源', async () => {
  const { dir, img } = makeWorkspace()
  const manifest = readManifest(dir)
  manifest.tasks[0].inputs = [{ id: 'in-1', path: 'source.png', name: '池里的图', role: 'ref' }]
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify(manifest, null, 2))

  const task = getTask(dir, 't-001')
  const imported = await importImageLayer({ workspaceDir: dir, task, source: { inputId: 'in-1' } })
  assert.equal(fs.existsSync(path.join(dir, imported.file)), true)
  assert.equal(imported.resultId, 'sr-0001')
  fs.rmSync(dir, { recursive: true, force: true })
})
