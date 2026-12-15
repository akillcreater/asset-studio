/**
 * ComfyUI 发现与采纳（D-020）。
 *
 * 分工：**插件负责确定性探测，智能体负责确认与采纳**。
 *  - discover：探测配置里的地址 + 常见端口 + 常见安装目录，返回候选（带证据）
 *  - adopt：把一个已验证的候选写进配置（comfyUrl / comfyDir）
 *  - status：当前配置 + 实时探测
 *
 * 不自动改配置：发现是"给证据"，采纳是"人的/智能体的决定"。
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DEFAULT_PORTS = [8188, 8189, 8888, 8000]

/** 有效 ComfyUI 地址：环境变量（临时覆盖）> 配置 > 默认。 */
export function comfyUrlOf(cfg = {}) {
  return String(process.env.ASSET_STUDIO_COMFY_URL || (cfg && cfg.comfyUrl) || 'http://127.0.0.1:8188').trim().replace(/\/$/, '')
}

/** 常见安装目录（只做提示，不递归扫盘）。 */
function candidateDirs(cfg) {
  const dirs = []
  const push = (value) => {
    const text = String(value || '').trim()
    if (text && !dirs.includes(text)) dirs.push(text)
  }
  push(process.env.ASSET_STUDIO_COMFY_DIR)
  push(cfg && cfg.comfyDir)
  // 额外扫描目录只来自配置（不猜盘符）：comfyScanDirs: ["<盘>:\\ComfyUI", ...]
  for (const dir of (cfg && Array.isArray(cfg.comfyScanDirs) ? cfg.comfyScanDirs : [])) push(dir)
  return dirs
}

function hasMainPy(dir) {
  try { return Boolean(dir) && fs.existsSync(path.join(dir, 'main.py')) } catch (error) { return false }
}

function comfyPythonOf(cfg, dir) {
  const env = String(process.env.ASSET_STUDIO_COMFY_PYTHON || '').trim()
  if (env) return { path: env, source: 'env' }
  const configured = String(cfg && cfg.comfyPython || '').trim()
  if (configured) return { path: configured, source: 'config' }
  for (const candidate of [
    path.join(dir, 'python_embeded', 'python.exe'),
    path.join(path.dirname(dir), 'python_embeded', 'python.exe'),
    path.join(dir, 'python_embeded', 'pythonw.exe'),
  ]) {
    try { if (fs.existsSync(candidate)) return { path: candidate, source: 'portable' } } catch (error) { /* ignore */ }
  }
  const fallback = String((cfg && cfg.python) || process.env.ASSET_STUDIO_PYTHON || '').trim()
  return fallback ? { path: fallback, source: 'python-config' } : null
}

/**
 * 只做文件系统事实判定：有没有可启动的 ComfyUI 安装。
 * 未启动≠缺失；这个结果用于 doctor 的黄色「已安装未启动」态和后续 ensure。
 */
export function comfyInstallEvidence(cfg = {}) {
  const envDir = String(process.env.ASSET_STUDIO_COMFY_DIR || '').trim()
  const cfgDir = String(cfg && cfg.comfyDir || '').trim()
  const scanDirs = Array.isArray(cfg && cfg.comfyScanDirs) ? cfg.comfyScanDirs.map(String) : []
  for (const [dir, source] of [[envDir, 'env'], [cfgDir, 'config'], ...scanDirs.map((value) => [value, 'scan'])]) {
    if (!dir || !hasMainPy(dir)) continue
    const python = comfyPythonOf(cfg, path.resolve(dir))
    return { installed: true, startable: Boolean(python), dir: path.resolve(dir), python: python && python.path, pythonSource: python && python.source, source }
  }
  return { installed: false, startable: false, dir: '', python: '', pythonSource: '', source: '' }
}

/** 目录像不像一个 ComfyUI 安装。 */
function inspectDir(dir) {
  try {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null
    const hasMain = fs.existsSync(path.join(dir, 'main.py'))
    const hasNodes = fs.existsSync(path.join(dir, 'custom_nodes'))
    const hasModels = fs.existsSync(path.join(dir, 'models'))
    if (!hasMain && !hasNodes) return null
    const detail = []
    if (hasMain) detail.push('main.py')
    if (hasNodes) detail.push('custom_nodes')
    if (hasModels) detail.push('models')
    return { dir, detail: detail.join(' + ') }
  } catch (error) {
    return null
  }
}

async function probeUrl(url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url.replace(/\/$/, '') + '/system_stats', { signal: controller.signal })
    if (!response.ok) return { reachable: false, error: 'HTTP ' + response.status }
    const body = await response.json()
    const system = (body && body.system) || {}
    const devices = (body && body.devices) || []
    const device = devices[0] || {}
    let hasGguf = null
    try {
      const info = await fetch(url.replace(/\/$/, '') + '/object_info', { signal: controller.signal })
      if (info.ok) {
        const nodes = await info.json()
        hasGguf = Boolean(nodes && nodes.UnetLoaderGGUF)
      }
    } catch (error) { hasGguf = null }
    return {
      reachable: true,
      kind: 'comfyui',
      version: String(system.comfyui_version || '').trim(),
      device: device.name ? String(device.name) : '',
      vram: device.vram_total ? Math.round(Number(device.vram_total) / 1024 / 1024 / 1024) : 0,
      hasGguf,
    }
  } catch (error) {
    return { reachable: false, error: String((error && error.message) || error) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 发现候选 ComfyUI：配置地址 + 常见端口 + 常见目录。
 * @returns {Promise<{configured:string, candidates:object[], dirs:object[], note:string}>}
 */
export async function discoverComfy({ cfg = {}, timeoutMs = 1200 } = {}) {
  const configured = comfyUrlOf(cfg)
  const urls = []
  const pushUrl = (value) => {
    const text = String(value || '').trim()
    if (text && !urls.includes(text)) urls.push(text)
  }
  pushUrl(configured)
  for (const port of DEFAULT_PORTS) pushUrl('http://127.0.0.1:' + port)

  const candidates = []
  for (const url of urls) {
    const probe = await probeUrl(url, timeoutMs)
    if (!probe.reachable) continue
    const source = url === configured ? 'config' : 'port-scan'
    candidates.push({ url, source, ...probe })
  }

  const dirs = []
  for (const dir of candidateDirs(cfg)) {
    const hit = inspectDir(dir)
    if (hit) dirs.push({ ...hit, source: dir === String(cfg.comfyDir || '') ? 'config' : 'scan' })
  }

  const note = candidates.length
    ? '找到 ' + candidates.length + ' 个 ComfyUI 候选；用 assets_comfy adopt 把某个写进配置'
    : '没有探测到可用的 ComfyUI（先启动它，或直接用 comfyUrl 指定地址）'
  return { configured, candidates, dirs, note }
}

/** 采纳：校验后写配置。 */
export async function adoptComfy({ cfg = {}, url = '', dir = '', timeoutMs = 1500 } = {}) {
  const target = String(url || '').trim().replace(/\/$/, '')
  if (target === '') return { ok: false, error: '缺少 url' }
  const probe = await probeUrl(target, timeoutMs)
  if (!probe.reachable) return { ok: false, error: '连不上或不像 ComfyUI：' + (probe.error || '') }
  if (!probe.kind) return { ok: false, error: 'system_stats 没有返回 ComfyUI 特征' }
  const patch = { comfyUrl: target }
  const dirText = String(dir || '').trim()
  if (dirText) {
    const hit = inspectDir(dirText)
    if (!hit) return { ok: false, error: '目录不像 ComfyUI 安装：' + dirText }
    patch.comfyDir = hit.dir
  }
  return {
    ok: true,
    patch,
    previous: { comfyUrl: String(cfg.comfyUrl || ''), comfyDir: String(cfg.comfyDir || '') },
    probed: probe,
  }
}

/** 判定安装环境：GPU / 驱动 / 磁盘 / 网络（给智能体开工前的清单，不改任何东西）。 */
export async function preflight({ cfg = {}, installRoot = '' } = {}) {
  const result = { ok: true, gpu: null, disk: [], network: [], notes: [] }

  // GPU / 驱动（nvidia-smi 不在 PATH 就是没有/未装驱动）
  const smi = await runCmd('nvidia-smi', ['--query-gpu=name,driver_version,memory.total', '--format=csv,noheader'])
  if (smi.ok && smi.stdout) {
    result.gpu = smi.stdout.split(/\r?\n/).filter(Boolean).map((line) => {
      const [name, driver, memory] = line.split(',').map((part) => part.trim())
      return { name, driver, memory }
    })
  } else {
    result.notes.push('nvidia-smi 不可用：没有 NVIDIA 驱动/GPU，或不在 PATH——Portable 版仍可跑 CPU（很慢）')
  }

  // 磁盘：只查"显式给的安装目录"与"配置里的路径"——不猜 home 目录
  const roots = []
  const push = (dir) => { const text = String(dir || '').trim(); if (text && !roots.includes(text)) roots.push(text) }
  push(installRoot)
  push(cfg.workspaceRoot)
  push(cfg.dataDir)
  if (!String(installRoot || '').trim()) {
    result.needInstallRoot = true
    result.notes.push('未指定安装目录：给 installRoot 才能判断目标盘空间（插件不替你选路径）')
  }
  for (const dir of roots) {
    try {
      const stat = fs.statfsSync(path.parse(path.resolve(dir)).root)
      result.disk.push({ dir, freeGB: Math.round((stat.bavail * stat.bsize) / 1024 ** 3) })
    } catch (error) { /* 忽略不存在 */ }
  }

  // 网络：模型源与 ComfyUI 源是否可达（HEAD，3 秒）
  for (const url of ['https://www.modelscope.cn', 'https://github.com']) {
    result.network.push({ url, ok: await headOk(url, 3000) })
  }
  if (!result.network.every((item) => item.ok)) result.notes.push('有站点不可达：下载会失败，先解决网络/代理')

  // 体积提示（与 setup.js 的清单对齐）
  result.sizes = [
    { what: 'ComfyUI Portable', gb: 1.5 },
    { what: 'unet qwen-image-layered Q4', gb: 11.96 },
    { what: 'clip qwen_2.5_vl_7b fp8', gb: 8.74 },
    { what: 'vae qwen_image_layered', gb: 0.24 },
  ]
  const needed = result.sizes.reduce((sum, item) => sum + item.gb, 0)
  result.requiredGB = Math.ceil(needed)
  const worst = result.disk.reduce((min, item) => (min === null || item.freeGB < min ? item.freeGB : min), null)
  if (worst !== null && worst < result.requiredGB) {
    result.ok = false
    result.notes.push('磁盘不足：需要约 ' + result.requiredGB + ' GB，目标盘只有 ' + worst + ' GB')
  }
  return result
}

function runCmd(bin, args, timeoutMs = 8000) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
      resolve({ ok: !error, stdout: String(stdout || '').trim() })
    })
  })
}

async function headOk(url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { method: 'HEAD', signal: controller.signal })
    return response.ok || response.status === 405
  } catch (error) {
    return false
  } finally {
    clearTimeout(timer)
  }
}
