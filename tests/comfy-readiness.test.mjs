import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'

import { comfyInstallEvidence } from '../lib/ops/comfy.js'
import { collectServiceChecks } from '../lib/ops/doctor/service.js'
import { collectCapabilities } from '../lib/ops/doctor/capabilities.js'

function closedPort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      server.close((err) => err ? reject(err) : resolve(port))
    })
  })
}

function restoreEnv(snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

test('ComfyUI 三态：已安装未启动是 warn，不是 missing；服务在线才是 ready', async () => {
  const saved = {
    ASSET_STUDIO_COMFY_DIR: process.env.ASSET_STUDIO_COMFY_DIR,
    ASSET_STUDIO_COMFY_PYTHON: process.env.ASSET_STUDIO_COMFY_PYTHON,
    ASSET_STUDIO_PYTHON: process.env.ASSET_STUDIO_PYTHON,
  }
  delete process.env.ASSET_STUDIO_COMFY_DIR
  delete process.env.ASSET_STUDIO_COMFY_PYTHON
  delete process.env.ASSET_STUDIO_PYTHON
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-comfy-state-'))
  let server = null
  try {
    fs.writeFileSync(path.join(dir, 'main.py'), '# fake comfy for doctor classification\n')
    const installed = comfyInstallEvidence({ comfyDir: dir, comfyPython: process.execPath })
    assert.equal(installed.installed, true); assert.equal(installed.startable, true); assert.equal(installed.source, 'config')
    assert.equal(comfyInstallEvidence({ comfyDir: path.join(dir, 'nope'), python: '' }).installed, false)

    const manifest = { capabilities: { split: { label: '拆层', scripts: [{ file: 'qwen_layers.py' }], service: { kind: 'comfyui' } } } }
    const wsDir = path.join(dir, 'ws')
    fs.mkdirSync(path.join(wsDir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(wsDir, '.assetstudio', 'capabilities.json'), JSON.stringify({ schemaVersion: 1, capabilities: { split: { use: 'plugin-default' } } }))
    const base = { cfg: { python: process.execPath }, workspaceDir: wsDir, manifest, declaredCaps: ['split'] }
    const port = await closedPort()
    const offlineUrl = 'http://127.0.0.1:' + port
    const stopped = await collectServiceChecks({ ...base, cfg: { ...base.cfg, comfyDir: dir, comfyPython: process.execPath }, comfyUrl: offlineUrl })
    assert.equal(stopped.comfyOk, false); assert.equal(stopped.comfyState, 'stopped')
    assert.equal(stopped.checks.find((row) => row.id === 'comfy').level, 'warn')
    const caps = collectCapabilities({ ...base, pythonOk: true, comfyOk: false, comfyState: 'stopped', objectInfo: null, comfyUrl: offlineUrl })
    assert.equal(caps[0].status, 'warn'); assert.match(caps[0].pending[0], /已安装，未启动/)

    const missing = await collectServiceChecks({ ...base, cfg: { python: process.execPath }, comfyUrl: offlineUrl })
    assert.equal(missing.comfyState, 'missing')
    assert.equal(missing.checks.find((row) => row.id === 'comfy').level, 'fail')

    server = http.createServer((req, res) => {
      const body = req.url.startsWith('/system_stats')
        ? { system: { comfyui_version: 'test' }, devices: [] }
        : req.url.startsWith('/object_info') ? {} : {}
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body))
    })
    await new Promise((resolve, reject) => { server.on('error', reject); server.listen(0, '127.0.0.1', resolve) })
    const readyUrl = 'http://127.0.0.1:' + server.address().port
    const ready = await collectServiceChecks({ ...base, cfg: { python: process.execPath }, comfyUrl: readyUrl })
    assert.equal(ready.comfyState, 'ready'); assert.equal(ready.comfyOk, true)
    assert.equal(ready.checks.find((row) => row.id === 'comfy').level, 'ok')
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve))
    restoreEnv(saved)
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
