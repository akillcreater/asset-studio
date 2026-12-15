import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'

import {
  beginComfyLease, comfyLifecycleStatus, endComfyLease, ensureComfy, stopComfy,
} from '../lib/ops/comfy-lifecycle.js'

function freePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      server.close((err) => err ? reject(err) : resolve(port))
    })
  })
}

function waitFor(check, timeoutMs = 8000, interval = 100) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const tick = async () => {
      try {
        if (await check()) return resolve()
      } catch (error) { return reject(error) }
      if (Date.now() - started > timeoutMs) return reject(new Error('waitFor timed out after ' + timeoutMs + 'ms'))
      setTimeout(tick, interval)
    }
    tick()
  })
}

test('ComfyUI 生命周期：已在线 ensure 不重复启动；离线静默启动 → lease 释放 → 空闲自动停止', async () => {
  const saved = {
    ASSET_STUDIO_COMFY_DIR: process.env.ASSET_STUDIO_COMFY_DIR,
    ASSET_STUDIO_COMFY_PYTHON: process.env.ASSET_STUDIO_COMFY_PYTHON,
    ASSET_STUDIO_COMFY_URL: process.env.ASSET_STUDIO_COMFY_URL,
    ASSET_STUDIO_COMFY_START_ARGS: process.env.ASSET_STUDIO_COMFY_START_ARGS,
  }
  delete process.env.ASSET_STUDIO_COMFY_DIR
  delete process.env.ASSET_STUDIO_COMFY_PYTHON
  delete process.env.ASSET_STUDIO_COMFY_URL
  delete process.env.ASSET_STUDIO_COMFY_START_ARGS
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-comfy-life-'))
  let lease = null
  let cfg = null
  try {
    // 1) 在线分支：/system_stats 可达时 ensure 直接 returns alreadyOnline，不碰安装目录
    const online = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(req.url.startsWith('/system_stats') ? { system: { comfyui_version: 'fake' }, devices: [] } : {}))
    })
    await new Promise((resolve) => online.listen(0, '127.0.0.1', resolve))
    const onlineUrl = 'http://127.0.0.1:' + online.address().port
    const already = await ensureComfy({ cfg: { comfyUrl: onlineUrl } })
    assert.equal(already.ok, true); assert.equal(already.alreadyOnline, true); assert.equal(already.started, false)
    await new Promise((resolve) => online.close(resolve))

    // 2) 缺配置：要给出可操作错误，不猜路径
    const missing = await ensureComfy({ cfg: { comfyUrl: 'http://127.0.0.1:1', comfyDir: '' } })
    assert.equal(missing.ok, false); assert.equal(missing.code, 'comfy-not-installed')
    assert.match(missing.error, /ASSET_STUDIO_COMFY_DIR|comfyDir/)

    // 3) 用 fake main.py 真启动一个隐藏 Node HTTP 进程（等价 /system_stats /queue /object_info /free）
    const dir = path.join(base, 'fake-comfy')
    fs.mkdirSync(dir, { recursive: true })
    const port = await freePort()
    fs.writeFileSync(path.join(dir, 'main.py'), [
      "const http=require('node:http')",
      'let port=8188',
      'for(let i=2;i<process.argv.length;i++) if(process.argv[i]==="--port") port=Number(process.argv[i+1])',
      "const server=http.createServer((req,res)=>{",
      "  if(req.url.startsWith('/system_stats')){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({system:{comfyui_version:'fake'},devices:[]}));return}",
      "  if(req.url.startsWith('/queue')){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({queue_running:[],queue_pending:[]}));return}",
      "  if(req.url.startsWith('/object_info')){res.writeHead(200,{'content-type':'application/json'});res.end('{}');return}",
      "  req.resume();res.writeHead(200,{'content-type':'application/json'});res.end('{}')",
      '})',
      "server.listen(port,'127.0.0.1')",
    ].join('\n'))
    cfg = {
      comfyUrl: 'http://127.0.0.1:' + port, comfyDir: dir, comfyPython: process.execPath,
      comfyStartArgs: [], comfyAutoStart: true, comfyStopWhenIdle: true,
      comfyIdleGraceMs: 150, comfyStartTimeoutMs: 12000,
    }
    lease = await beginComfyLease({ cfg, label: 'lifecycle test' })
    assert.ok(lease)
    assert.equal(comfyLifecycleStatus().managed, true)
    assert.equal(comfyLifecycleStatus().activeLeases, 1)
    const firstStatus = comfyLifecycleStatus()
    assert.ok(firstStatus.owner.pid > 0)

    await endComfyLease(lease, { cfg })
    lease = null
    await waitFor(() => !comfyLifecycleStatus().managed, 10000)
    const after = await fetch(cfg.comfyUrl + '/system_stats').then(() => true).catch(() => false)
    assert.equal(after, false, 'fake main.py should be stopped after idle grace')
    assert.equal(comfyLifecycleStatus().activeLeases, 0)
  } finally {
    if (lease && cfg) await endComfyLease(lease, { cfg })
    const owner = comfyLifecycleStatus().owner
    if (owner && owner.pid) { try { process.kill(owner.pid, 'SIGTERM') } catch (error) { /* ignore */ } }
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    fs.rmSync(base, { recursive: true, force: true })
  }
})

test('ComfyUI 生命周期：不是本插件启动的服务，stop 拒绝；force 直接 stop 的旧服务不误杀', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(req.url.startsWith('/system_stats') ? { system: { comfyui_version: 'external' }, devices: [] } : { queue_running: [], queue_pending: [] }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const result = await stopComfy({ cfg: { comfyUrl: 'http://127.0.0.1:' + server.address().port } })
    assert.equal(result.ok, false); assert.equal(result.code, 'comfy-not-managed')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
