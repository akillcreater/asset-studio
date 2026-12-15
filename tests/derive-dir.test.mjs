/**
 * 能力轮次目录兜底（5.1）：早期 capability-run 没写 dir，导致面板拼不出层文件路径 → 404。
 *
 * 这些用例保证：
 *   1. 读清单时给缺 dir 的轮次补上 tasks/<task>/<stage>/<result>
 *   2. layerAbsPath 能据此解析到真实文件
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { readManifest } from '../lib/core/workspace.js'
import { layerAbsPath } from '../lib/core/artifacts.js'

function makeWorkspace({ withDir }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-derive-'))
  const roundDir = path.join(dir, 'tasks', 't-001', 'layers', 'sr-0001')
  fs.mkdirSync(roundDir, { recursive: true })
  fs.writeFileSync(path.join(roundDir, 'clean.png'), 'not-a-real-png')
  const result = { id: 'sr-0001', kind: 'derive', op: 'shadow-pair', layers: [{ index: 0, path: 'clean.png' }] }
  if (withDir) result.dir = 'tasks/t-001/layers/sr-0001'
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9,
    revision: 1,
    workspaceId: 'ws-test',
    name: 'test',
    tasks: [{ id: 't-001', title: 't', stages: [{ id: 'layers', status: 'done', results: [result] }], keeps: [] }],
  }, null, 2))
  return { dir, roundDir }
}

test('缺 dir 的轮次：读清单时补成 tasks/<task>/<stage>/<result>', () => {
  const { dir } = makeWorkspace({ withDir: false })
  const manifest = readManifest(dir)
  const result = manifest.tasks[0].stages[0].results[0]
  assert.equal(result.dir, 'tasks/t-001/layers/sr-0001')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('补出来的 dir 能解析到真实层文件（不再 404）', () => {
  const { dir, roundDir } = makeWorkspace({ withDir: false })
  const manifest = readManifest(dir)
  const result = manifest.tasks[0].stages[0].results[0]
  const abs = layerAbsPath(dir, result, result.layers[0])
  assert.equal(path.resolve(abs), path.resolve(path.join(roundDir, 'clean.png')))
  assert.equal(fs.existsSync(abs), true)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('已有 dir 的轮次不被改写（merge 等正常结果）', () => {
  const { dir } = makeWorkspace({ withDir: true })
  const manifest = readManifest(dir)
  assert.equal(manifest.tasks[0].stages[0].results[0].dir, 'tasks/t-001/layers/sr-0001')
  fs.rmSync(dir, { recursive: true, force: true })
})
