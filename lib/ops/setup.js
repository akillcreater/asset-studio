/**
 * 依赖安装：plan 只打印，apply 才动手；每步幂等、可重跑，结果写进 provision.json。
 *
 * 原则（见 spec/60-engines.md）：插件给配方，智能体执行；大文件下载默认只 plan，
 * 必须显式 confirm 且 allowDownload 才真正下载。
 */
import { runCommand } from '../io/proc.js'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, getConfig } from '../core/store.js'
import { enginePaths } from '../io/engine.js'
import { readEngineManifest } from '../core/capabilities.js'
import { doctor } from './doctor.js'

const PROVISION_FILE = path.join(DATA_DIR, 'provision.json')

/** 模型来源与体积来自引擎声明（capability.json），插件不再写死文件清单。 */
function modelSources() {
  const cfg = getConfig()
  const manifest = readEngineManifest(enginePaths(cfg.engineDir).dir)
  if (!manifest.ok) return []
  const split = manifest.manifest.capabilities.split || {}
  return (split.models || []).filter((item) => item.url).map((item) => ({
    file: item.file,
    subdir: item.dir || 'unet',
    bytes: item.bytes || 0,
    url: item.url,
  }))
}

function readProvision() {
  try { return JSON.parse(fs.readFileSync(PROVISION_FILE, 'utf8')) } catch { return { steps: [] } }
}

function recordStep(step) {
  const doc = readProvision()
  doc.steps = [...(doc.steps || []), { at: new Date().toISOString(), ...step }].slice(-200)
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.writeFileSync(PROVISION_FILE, JSON.stringify(doc, null, 2))
}

/**
 * 根据 doctor 结果生成动作清单（不执行）。
 */
export async function plan() {
  const report = await doctor()
  const cfg = getConfig()
  const actions = []
  const byId = Object.fromEntries(report.checks.map((item) => [item.id, item]))

  if (byId.python && byId.python.level === 'fail') {
    actions.push({ id: 'pip-pillow', kind: 'safe', title: '安装 Pillow', cmd: `"${cfg.python}" -m pip install Pillow`, detail: byId.python.detail })
  }
  if (byId.engine && byId.engine.level === 'fail') {
    actions.push({ id: 'reinstall-plugin', kind: 'manual', title: '重装插件', detail: byId.engine.detail })
  }
  if (byId.workspaceRoot && byId.workspaceRoot.level === 'fail') {
    actions.push({ id: 'mkdir-workspace-root', kind: 'safe', title: '创建工作区根目录', detail: cfg.workspaceRoot })
  }
  if (byId.comfy && byId.comfy.level === 'fail') {
    actions.push({
      id: 'start-comfy', kind: 'manual', title: '启动 ComfyUI',
      detail: '启动 ComfyUI 后用 assets_comfy adopt 采纳；或用 assets_comfy preflight 检查安装条件',
    })
  }
  if (byId.models && byId.models.level === 'fail') {
    const items = modelSources().map((item) => ({
      file: item.file,
      target: path.join(cfg.comfyModelsDir, item.subdir, item.file),
      url: item.url,
      gb: Number((item.bytes / 1024 ** 3).toFixed(2)),
    }))
    actions.push({
      id: 'download-models', kind: 'confirm-download', title: '下载模型权重',
      detail: `共 ${items.reduce((sum, item) => sum + item.gb, 0).toFixed(2)} GB → ${cfg.comfyModelsDir}`,
      items,
    })
  }
  if (byId.git && byId.git.level === 'warn') {
    actions.push({ id: 'git-longpaths', kind: 'confirm-global', title: 'git 开长路径支持', detail: 'git config --global core.longpaths true' })
  }
  return { level: report.level, summary: report.summary, checks: report.checks, actions }
}

/**
 * 执行动作。safe 直接做；confirm-* 只有 confirm=true 才做；下载还要 allowDownload=true。
 */
export async function apply({ confirm = false, allowDownload = false } = {}) {
  const cfg = getConfig()
  const engine = enginePaths(cfg.engineDir)
  const { actions } = await plan()
  const results = []

  for (const action of actions) {
    if (action.kind === 'manual') {
      results.push({ id: action.id, status: 'manual', detail: action.detail })
      continue
    }
    if (action.kind === 'confirm-download') {
      if (!(confirm && allowDownload)) {
        results.push({ id: action.id, status: 'skipped', detail: '需要 confirm + allowDownload 才会下载' })
        continue
      }
      for (const item of action.items) {
        if (fs.existsSync(item.target)) {
          results.push({ id: action.id, status: 'exists', detail: item.file })
          continue
        }
        const dl = path.join(engine.dir, 'dl.py')
        const result = await runCommand(cfg.python, [dl, '--url', item.url, '--out', item.target, '--threads', '6', '--chunk-mb', '48'], 60 * 60 * 1000)
        results.push({ id: action.id, status: result.ok ? 'done' : 'failed', detail: `${item.file}${result.ok ? '' : '：' + (result.stderr || result.error || '').slice(0, 200)}` })
        recordStep({ step: action.id, item: item.file, ok: result.ok })
      }
      continue
    }
    if (action.kind === 'confirm-global' && !confirm) {
      results.push({ id: action.id, status: 'skipped', detail: '需要 confirm=true' })
      continue
    }
    if (action.id === 'pip-pillow') {
      const result = await runCommand(cfg.python, ['-m', 'pip', 'install', '-q', 'Pillow', '-i', 'https://pypi.tuna.tsinghua.edu.cn/simple'], 10 * 60 * 1000)
      results.push({ id: action.id, status: result.ok ? 'done' : 'failed', detail: (result.stderr || result.stdout || '').slice(0, 200) })
      recordStep({ step: action.id, ok: result.ok })
      continue
    }
    if (action.id === 'mkdir-workspace-root') {
      try {
        fs.mkdirSync(cfg.workspaceRoot, { recursive: true })
        results.push({ id: action.id, status: 'done', detail: cfg.workspaceRoot })
      } catch (error) {
        results.push({ id: action.id, status: 'failed', detail: String((error && error.message) || error) })
      }
      continue
    }
    if (action.id === 'git-longpaths') {
      const result = await runCommand('git', ['config', '--global', 'core.longpaths', 'true'])
      results.push({ id: action.id, status: result.ok ? 'done' : 'failed', detail: result.stderr || '' })
      recordStep({ step: action.id, ok: result.ok })
      continue
    }
    results.push({ id: action.id, status: 'unknown', detail: action.title })
  }

  const after = await doctor()
  return { before: { level: (await plan()).level }, results, after: { level: after.level, summary: after.summary } }
}
