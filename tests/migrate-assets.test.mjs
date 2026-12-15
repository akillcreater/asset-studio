import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const script = path.join(here, '..', 'tools', 'migrate-assets.mjs')
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function run(args) {
  return execFileSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
}

test('资产池迁移：dry-run 不写盘、apply 幂等、输入改成资产引用', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-migrate-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.mkdirSync(path.join(dir, 'refs'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'refs/t-001@v1.png'), PNG)
    fs.writeFileSync(path.join(dir, '.assetstudio/workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-migrate', name: 'migrate', git: { enabled: false },
      tasks: [{
        id: 't-001', title: 'one', canvas: { w: 1, h: 1 }, keeps: [], decisions: [],
        inputs: [{ id: 'in-1', path: 'refs/t-001@v1.png', sha256: '', role: 'ref', name: 'a', removedAt: null }],
        reference: { path: 'refs/t-001@v1.png', sha256: '', revision: 1 },
        stages: [],
      }],
    }, null, 2))

    const dry = run([dir])
    assert.match(dry, /将新建资产：1/)
    assert.equal(fs.existsSync(path.join(dir, '.assetstudio/assets.json')), false)
    assert.equal(fs.existsSync(path.join(dir, 'assets')), false)

    const first = run([dir, '--apply'])
    assert.match(first, /已写入/)
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, '.assetstudio/workspace.json'), 'utf8'))
    const task = manifest.tasks[0]
    assert.equal(task.inputs[0].assetId, 'as-0001')
    assert.equal(task.inputs[0].assetVersion, 1)
    assert.equal(task.inputs[0].mode, 'reference')
    assert.equal(task.referenceAssetId, 'as-0001')
    assert.equal(task.inputs.length, 1)
    assert.equal(fs.existsSync(path.join(dir, 'assets/as-0001/v1.png')), true)

    const second = run([dir])
    assert.match(second, /将新建资产：0/)
    assert.match(second, /将改输入条目：0/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
