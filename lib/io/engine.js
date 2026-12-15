/**
 * 引擎调用：脚本内聚在插件仓库里（engines/），配置可覆盖目录。
 *
 * 契约（见 spec/60-engines.md）：脚本接收源图/输出目录/通用参数，stdout 最后一行输出 JSON，
 * 产物只写给定目录，可被进程取消。
 */
import { execFile, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { setRunner } from '../domain/exec.js'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
/** 默认引擎目录：<插件>/engines/qwen-comfyui；可用配置 engineDir 或环境变量覆盖。 */
export const DEFAULT_ENGINE_DIR = process.env.ASSET_STUDIO_ENGINE_DIR || path.join(HERE, '..', '..', 'engines', 'qwen-comfyui')

export function enginePaths(engineDir) {
  const dir = engineDir || DEFAULT_ENGINE_DIR
  return {
    dir,
    runner: path.join(dir, 'qwen_layers.py'),
    exporter: path.join(dir, 'export.py'),
    merger: path.join(dir, 'merge_layers.py'),
    trimmer: path.join(dir, 'trim_layer.py'),
  }
}

/** 已解析过的解释器（进程内缓存，避免每次 spawn 探测）。 */
let cachedPython = ''

/**
 * 解析可用的 Python：配置值（非空且非占位）> 环境变量 > PATH 里的 python > py。
 * 返回空串表示没找到——调用方会得到明确的"没装 Python"错误。
 */
/**
 * 解析可用的 Python，返回 { path, source, version }。
 *
 * 解析顺序（工作区优先，便于同一台机器不同项目用不同解释器）：
 *   1. 工作区 .assetstudio/local.json 的 python
 *   2. 全局配置 python
 *   3. 环境变量 ASSET_STUDIO_PYTHON
 *   4. PATH 里的 python / py / python3（含 .bat shim，经 shell）
 *   5. 常见托管位置（ComfyUI 自带 python_embeded、pyenv、uv）——只探测存在的
 *
 * 插件不安装解释器，只负责"找到并说清是哪一种、哪个版本"。
 */
export function resolvePythonInfo(cfg = {}, { workspaceDir = '' } = {}) {
  const candidates = []
  const push = (value, source) => {
    const text = String(value || '').trim()
    if (text !== '' && !candidates.some((item) => item.value === text)) candidates.push({ value: text, source })
  }
  if (workspaceDir) {
    try {
      const file = path.join(workspaceDir, '.assetstudio', 'local.json')
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      push(parsed.python, 'workspace')
    } catch (error) { /* 没有本地配置 */ }
  }
  push(cfg && cfg.python, 'config')
  push(process.env.ASSET_STUDIO_PYTHON, 'env')
  push('python', 'PATH')
  push('py', 'PATH')
  push('python3', 'PATH')
  // 托管位置：ComfyUI 自带、pyenv、uv（路径都由配置/环境推导，不写死盘符）
  const home = process.env.USERPROFILE || process.env.HOME || ''
  const comfyDirs = [cfg && cfg.comfyDir, workspaceDir ? readLocal(workspaceDir, 'comfyDir') : ''].filter(Boolean)
  for (const dir of comfyDirs) push(path.join(String(dir), 'python_embeded', 'python.exe'), 'comfy-embedded')
  if (home) {
    push(path.join(home, '.pyenv', 'pyenv-win', 'shims', 'python.bat'), 'pyenv')
    push(path.join(home, '.local', 'bin', 'python.exe'), 'uv')
  }
  for (const candidate of candidates) {
    const version = probePythonVersion(candidate.value)
    if (version) return { path: candidate.value, source: candidate.source, version }
  }
  return { path: '', source: '', version: '' }
}

/** 兼容旧调用：只返回路径。 */
export function resolvePython(cfg = {}, options = {}) {
  const info = resolvePythonInfo(cfg, options)
  return info.path
}

function readLocal(workspaceDir, key) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(workspaceDir, '.assetstudio', 'local.json'), 'utf8'))
    return String(parsed[key] || '')
  } catch (error) { return '' }
}

/** 跑一次 `-c print(sys.version)` 确认可用；.bat shim 走 shell。返回版本号或空串。 */
function probePythonVersion(bin) {
  const direct = spawnSync(bin, ['-c', 'import sys;print(sys.version.split()[0])'], { encoding: 'utf8', timeout: 8000, windowsHide: true })
  if (direct.status === 0) {
    const text = String(direct.stdout || '').trim().split(/\r?\n/).pop()
    if (text) return text
  }
  if (process.platform === 'win32') {
    const viaShell = spawnSync(`"${bin}" -c "import sys;print(sys.version.split()[0])"`, { encoding: 'utf8', timeout: 8000, windowsHide: true, shell: true })
    if (viaShell.status === 0) {
      const text = String(viaShell.stdout || '').trim().split(/\r?\n/).pop()
      if (text) return text
    }
  }
  return ''
}

/**
 * 跑一次 Python 脚本，取它 stdout 最后一行 JSON。
 * @returns {Promise<{ok:boolean, parsed:any, stdout:string, stderr:string, error:string|null}>}
 */
export function python(pythonPath, args, { timeoutMs = 60_000, signal } = {}) {
  const bin = String(pythonPath || '').trim() || resolvePython({}) || 'python'
  return new Promise((resolve) => {
    execFile(bin, args, {
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
      signal,
    }, (err, stdout, stderr) => {
      const text = String(stdout || '')
      const line = text.split(/\r?\n/).filter((l) => l.trim().startsWith('{')).pop()
      let parsed = null
      if (line) {
        try {
          parsed = JSON.parse(line)
        } catch {
          parsed = null
        }
      }
      resolve({
        ok: Boolean(parsed && parsed.ok),
        parsed,
        stdout: text,
        stderr: String(stderr || ''),
        error: err ? String(err.message || err) : null,
        errorCode: err && err.code ? String(err.code) : '',
      })
    })
  })
}

/** 兼容旧引用：默认目录下的三个脚本路径。 */


/**
 * 把"跑进程"的能力装进域层（P4）：域层只认 domain/exec.js 的窄接口。
 * 模块加载即安装——凡是 import 了 engine 的入口（index / routes / probes），
 * 域层的 runBinary 就可用；单元测试不加载 engine，因此必须自己 setRunner。
 */
export function installEngineRunner() {
  setRunner({
    run: (bin, argv, options) => python(bin, argv, options),
    runBinarySync: (bin, argv, options = {}) => {
      const result = spawnSync(bin, argv, {
        encoding: 'utf8',
        timeout: options.timeoutMs || 120000,
        maxBuffer: Number(options.maxBuffer) || 4 * 1024 * 1024,
        windowsHide: true,
      })
      return {
        ok: result.status === 0,
        status: result.status,
        stdout: String(result.stdout || ''),
        stderr: String(result.stderr || ''),
        error: result.error ? String(result.error.message || result.error) : null,
      }
    },
    runNode: (argv, options = {}) => {
      const result = spawnSync(process.execPath, argv, {
        encoding: 'utf8',
        timeout: options.timeoutMs || 120000,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
      })
      return {
        ok: result.status === 0,
        status: result.status,
        stdout: String(result.stdout || ''),
        stderr: String(result.stderr || ''),
        error: result.error ? String(result.error.message || result.error) : null,
      }
    },
    runNodeAsync: (argv, options = {}) => new Promise((resolve) => {
      execFile(process.execPath, argv, {
        encoding: 'utf8',
        timeout: options.timeoutMs || 120000,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
        env: options.env || process.env,
        signal: options.signal,
      }, (err, stdout, stderr) => {
        resolve({
          ok: !err,
          status: err ? (Number.isInteger(err.code) ? err.code : 1) : 0,
          stdout: String(stdout || ''),
          stderr: String(stderr || ''),
          error: err ? String(err.message || err) : null,
          errorCode: err && err.code ? String(err.code) : '',
        })
      })
    }),
    paths: (engineDir) => enginePaths(engineDir),
  })
}

installEngineRunner()
