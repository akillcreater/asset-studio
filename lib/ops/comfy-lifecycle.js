/**
 * ComfyUI 生命周期 v0：按需静默启动 → 健康等待 → 租约 → 空闲回收。
 *
 * 路径/解释器/启动参数全部来自 env 或本机配置；不猜盘符、不写死任何本机路径。
 * 只停止本进程（或当前 ensure 调用）拉起的 ComfyUI；外部已在运行的服务不杀。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

import { DATA_DIR } from '../core/store.js'
import { readEngineManifest } from '../core/capabilities.js'
import { enginePaths } from '../io/engine.js'
import { comfyInstallEvidence, comfyUrlOf } from './comfy.js'

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])
let owned = null
let startingPromise = null
let stopTimer = null
let stopRetries = 0
let seq = 0
const leases = new Map()

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))
}

function nonNegative(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

export function comfyLifecycleSettings(cfg = {}) {
  return {
    autoStart: cfg.comfyAutoStart !== false,
    stopWhenIdle: cfg.comfyStopWhenIdle !== false,
    idleGraceMs: nonNegative(cfg.comfyIdleGraceMs, 15000),
    startTimeoutMs: nonNegative(cfg.comfyStartTimeoutMs, 240000),
  }
}

function splitArgString(text) {
  const out = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let match
  while ((match = re.exec(String(text || '')))) out.push(match[1] ?? match[2] ?? match[3])
  return out
}

function startArgsOf(cfg) {
  const env = process.env.ASSET_STUDIO_COMFY_START_ARGS
  if (env !== undefined) {
    if (String(env).trim() === '') return []
    try {
      const parsed = JSON.parse(env)
      if (Array.isArray(parsed)) return parsed.map(String)
    } catch (error) { /* 不是 JSON：按空白拆分 */ }
    return splitArgString(env)
  }
  if (Array.isArray(cfg.comfyStartArgs)) return cfg.comfyStartArgs.map(String)
  if (typeof cfg.comfyStartArgs === 'string' && cfg.comfyStartArgs.trim()) return splitArgString(cfg.comfyStartArgs)
  return ['--lowvram']
}

function isLoopbackUrl(text) {
  try { return LOOPBACK.has(new URL(text).hostname) } catch (error) { return false }
}

function logTail(file, lines = 10) {
  try {
    const text = fs.readFileSync(file, 'utf8')
    return text.split(/\r?\n/).filter(Boolean).slice(-lines).join('\n').slice(-2000)
  } catch (error) { return '' }
}

export async function probeComfyHealth(url, timeoutMs = 2500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(String(url).replace(/\/$/, '') + '/system_stats', { signal: controller.signal })
    if (!response.ok) return { online: false, error: 'HTTP ' + response.status }
    const body = await response.json()
    return {
      online: true,
      version: String((body && body.system && body.system.comfyui_version) || '').trim(),
      device: ((body && body.devices) || [])[0] || null,
    }
  } catch (error) {
    return { online: false, error: String((error && error.message) || error) }
  } finally {
    clearTimeout(timer)
  }
}

export async function comfyQueueState(url, timeoutMs = 3000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(String(url).replace(/\/$/, '') + '/queue', { signal: controller.signal })
    if (!response.ok) return { ok: false, error: 'HTTP ' + response.status }
    const body = await response.json()
    const running = Array.isArray(body.queue_running) ? body.queue_running.length : Number(body.queue_running || 0)
    const pending = Array.isArray(body.queue_pending) ? body.queue_pending.length : Number(body.queue_pending || 0)
    return { ok: true, running, pending, idle: running === 0 && pending === 0 }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  } finally {
    clearTimeout(timer)
  }
}

async function freeComfyMemory(url, timeoutMs = 3000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(String(url).replace(/\/$/, '') + '/free', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ unload_models: true, free_memory: true }), signal: controller.signal,
    })
    return response.ok
  } catch (error) {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export function comfyLifecycleStatus() {
  return {
    managed: Boolean(owned),
    owner: owned ? { ...owned } : null,
    activeLeases: leases.size,
    stopScheduled: Boolean(stopTimer),
  }
}

/**
 * 确保 ComfyUI 在线；离线时按配置静默拉起并等 /system_stats 就绪。
 * 这是显式 ensure 或自动 lease 的共用入口；不会自动在无任务时启动。
 */
export async function ensureComfy({ cfg = {}, timeoutMs, pollMs = 1000, manual = false, logFile = '' } = {}) {
  if (startingPromise) {
    const result = await startingPromise
    if (result.ok && manual && owned && owned.url === result.url) {
      owned.manual = true
      return { ...result, manual: true }
    }
    return result
  }

  const task = (async () => {
    const url = comfyUrlOf(cfg)
    const settings = comfyLifecycleSettings(cfg)
    const initial = await probeComfyHealth(url, 2200)
    if (initial.online) {
      if (manual && owned && owned.url === url) owned.manual = true
      return { ok: true, alreadyOnline: true, started: false, url, owned: Boolean(owned && owned.url === url), ...(owned ? { manual: Boolean(owned.manual), pid: owned.pid } : {}) }
    }

    const evidence = comfyInstallEvidence(cfg)
    if (!evidence.installed) {
      return {
        ok: false, code: 'comfy-not-installed', url, installEvidence: evidence,
        error: '未找到可启动的 ComfyUI 安装：先 assets_comfy adopt / 设置 ASSET_STUDIO_COMFY_DIR 或 comfyDir（不能自动猜路径）',
      }
    }
    if (!evidence.startable) {
      return {
        ok: false, code: 'comfy-no-python', url, installEvidence: evidence,
        error: '找到 ComfyUI 目录 ' + evidence.dir + '，但没有可用 Python：设置 ASSET_STUDIO_COMFY_PYTHON 或 comfyPython',
      }
    }
    if (!isLoopbackUrl(url)) {
      return { ok: false, code: 'comfy-not-local', url, error: 'comfyUrl 不是本机地址（localhost/127.0.0.1），不能自动启动：' + url }
    }

    const main = path.join(evidence.dir, 'main.py')
    const args = [main, ...startArgsOf(cfg)]
    try {
      const parsed = new URL(url)
      if (parsed.port && !args.some((item) => item === '--port' || item.startsWith('--port='))) args.push('--port', parsed.port)
    } catch (error) { /* 已在 isLoopbackUrl 校验过 */ }
    const file = logFile || path.join(DATA_DIR, 'logs', 'comfyui-lifecycle.log')
    let fd = null
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fd = fs.openSync(file, 'a')
    } catch (error) {
      return { ok: false, code: 'comfy-log-open-failed', url, error: '打不开 ComfyUI 启动日志：' + String((error && error.message) || error), logFile: file }
    }

    let child = null
    let spawnError = null
    try {
      child = spawn(evidence.python, args, {
        cwd: evidence.dir, detached: true, windowsHide: true,
        stdio: ['ignore', fd, fd],
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      })
      await new Promise((resolve) => {
        child.once('spawn', resolve)
        child.once('error', (error) => { spawnError = error; resolve() })
      })
    } catch (error) {
      spawnError = error
    } finally {
      try { if (fd !== null) fs.closeSync(fd) } catch (error) { /* ignore */ }
    }
    if (spawnError || !child) {
      return { ok: false, code: 'comfy-spawn-failed', url, logFile: file, error: 'ComfyUI 启动失败：' + String((spawnError && spawnError.message) || spawnError || 'spawn failed') }
    }

    child.unref()
    owned = {
      pid: child.pid, url, dir: evidence.dir, startedAt: new Date().toISOString(),
      logFile: file, manual: Boolean(manual),
    }
    const t0 = Date.now()
    const budget = nonNegative(timeoutMs, settings.startTimeoutMs)
    let exited = false
    child.once('exit', () => { exited = true })
    while (Date.now() - t0 < budget) {
      await sleep(Math.min(Math.max(50, Number(pollMs) || 1000), Math.max(1, budget - (Date.now() - t0))))
      const probe = await probeComfyHealth(url, 2000)
      if (probe.online) {
        return { ok: true, alreadyOnline: false, started: true, url, pid: child.pid, logFile: file, waitedMs: Date.now() - t0, owned: true, manual: Boolean(manual) }
      }
      if (exited) break
    }

    try { if (child.pid) process.kill(child.pid, 'SIGTERM') } catch (error) { /* ignore */ }
    owned = null
    const exitedNow = exited
    return {
      ok: false, code: exitedNow ? 'comfy-start-exited' : 'comfy-start-timeout', url, logFile: file,
      error: (exitedNow ? 'ComfyUI 启动后提前退出' : 'ComfyUI 启动超时') + '（' + Math.round(budget / 1000) + 's）；看日志 ' + file,
      logTail: logTail(file),
    }
  })()

  startingPromise = task
  try { return await task } finally { if (startingPromise === task) startingPromise = null }
}

/** 停止本插件拉起的 ComfyUI；queue 非空默认拒绝，force 才跳过队列检查。 */
export async function stopComfy({ cfg = {}, auto = false, force = false } = {}) {
  if (auto) {
    if (!owned) return { ok: true, skipped: true, reason: 'not-owned' }
    if (owned.manual) return { ok: true, skipped: true, reason: 'manual-hold' }
  }
  if (!owned) {
    return { ok: false, code: 'comfy-not-managed', error: 'ComfyUI 不是由 asset-studio 拉起的；不自动停止（请在原启动器/面板里关闭）' }
  }
  const target = { ...owned }
  const health = await probeComfyHealth(target.url, 2200)
  if (!health.online) {
    owned = null
    return { ok: true, alreadyStopped: true, url: target.url }
  }
  if (!force) {
    const q = await comfyQueueState(target.url)
    if (!q.ok) return { ok: false, code: 'queue-unknown', refused: true, error: '读不到 ComfyUI 队列，不能确认空闲：' + q.error }
    if (!q.idle) return { ok: false, code: 'queue-busy', refused: true, running: q.running, pending: q.pending, error: 'ComfyUI 队列还有任务：running=' + q.running + ' pending=' + q.pending }
  }
  await freeComfyMemory(target.url)
  await sleep(600)
  let killError = null
  try { process.kill(target.pid, 'SIGTERM') } catch (error) { if (error.code !== 'ESRCH') killError = error }
  if (killError) return { ok: false, code: 'kill-failed', error: '结束 ComfyUI 进程失败：' + String(killError.message || killError), pid: target.pid }
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    await sleep(300)
    const probe = await probeComfyHealth(target.url, 1000)
    if (!probe.online) {
      if (owned && owned.pid === target.pid) owned = null
      return { ok: true, stopped: true, url: target.url, pid: target.pid }
    }
  }
  return { ok: false, code: 'stop-timeout', error: '已发停止信号，但端口仍在响应：' + target.url, pid: target.pid }
}

/**
 * 一次能力执行用的租约：自动 ensure；释放后若全局无 lease → 等 grace → 自动 stop。
 * 只有 cfg.comfyAutoStart === false 时返回 null（保持旧行为，不管理服务）。
 */
export async function beginComfyLease({ cfg = {}, label = '' } = {}) {
  const settings = comfyLifecycleSettings(cfg)
  if (!settings.autoStart) return null
  const result = await ensureComfy({ cfg, manual: false })
  if (!result.ok) {
    const error = new Error(result.error || 'ComfyUI 启动失败')
    error.code = result.code || 'comfy-start-failed'
    error.detail = result
    throw error
  }
  if (stopTimer) { clearTimeout(stopTimer); stopTimer = null }
  stopRetries = 0
  const id = 'comfy-lease-' + (++seq)
  leases.set(id, { label: String(label || ''), at: Date.now() })
  return id
}

function scheduleIdleStop(cfg, delayOverride = null) {
  const settings = comfyLifecycleSettings(cfg)
  if (!settings.stopWhenIdle || !owned || owned.manual) return
  if (stopTimer) clearTimeout(stopTimer)
  const delay = delayOverride === null ? settings.idleGraceMs : delayOverride
  stopTimer = setTimeout(async () => {
    stopTimer = null
    if (leases.size > 0) return
    if (!owned || owned.manual) return
    try {
      const result = await stopComfy({ cfg, auto: true })
      if (result && result.refused && stopRetries < 12) {
        stopRetries += 1
        scheduleIdleStop(cfg, Math.max(1000, Math.min(settings.idleGraceMs || 5000, 30000)))
      } else if (result && (result.ok || result.skipped)) {
        stopRetries = 0
      }
    } catch (error) { /* 定时回收失败不崩宿主；owner 保留，下次 ensure/status 可见 */ }
  }, delay)
  if (stopTimer && typeof stopTimer.unref === 'function') stopTimer.unref()
}

export async function endComfyLease(leaseId, { cfg = {} } = {}) {
  if (!leaseId || !leases.has(leaseId)) return false
  leases.delete(leaseId)
  if (leases.size === 0) scheduleIdleStop(cfg)
  return true
}

/** 能力/路线是否需要 ComfyUI：声明的 service 或引擎 manifest 里该能力的 service。 */
export function capabilityNeedsComfy({ cfg = {}, capability = '', mode = '', decl = null } = {}) {
  if (decl && decl.service) return true
  if (mode && mode !== 'plugin-default') return false
  const manifest = readEngineManifest(enginePaths(cfg && cfg.engineDir).dir)
  const def = manifest.ok && manifest.manifest && manifest.manifest.capabilities
    ? manifest.manifest.capabilities[capability] : null
  return Boolean(def && def.service)
}
