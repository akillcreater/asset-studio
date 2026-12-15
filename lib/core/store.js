/**
 * asset-studio 的共享状态：配置 + 每次运行 + 选层结论。
 *
 * 人和智能体读写的都是这一份文件，所以它必须是唯一真源：
 *   <dataDir>/state.json  { config, runs }
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * 数据根：只从环境变量或用户目录推导，**不写死任何本机路径**。
 *   ASSET_STUDIO_DIR     直接指定数据目录（最高优先）
 *   DSH_ASSETS_DIR       资产根（默认 <home>/.dsh/assets）
 */
const HOME = os.homedir()
// DSH_HOME 由 Harness 注入（如 <home>/.dsh）；没有就按用户目录推导
const DSH_HOME = process.env.DSH_HOME || path.join(HOME, '.dsh')
const ASSETS_ROOT = process.env.DSH_ASSETS_DIR || path.join(DSH_HOME, 'assets')

/**
 * 数据目录：ASSET_STUDIO_DIR > 默认 <dsh>/.assets。
 * 兼容：老版本用 <dsh>/.layers；新目录不存在而旧目录存在时**复制**过去（旧目录保留做备份）。
 */
function migrateLegacyDataDir(legacyDir) {
  try {
    if (fs.existsSync(legacyDir) === false) return
    fs.mkdirSync(DATA_DIR, { recursive: true })
    for (const entry of fs.readdirSync(legacyDir)) {
      const from = path.join(legacyDir, entry)
      const to = path.join(DATA_DIR, entry)
      if (fs.existsSync(to)) continue
      fs.cpSync(from, to, { recursive: true })
    }
    console.log('[asset-studio] 已把旧数据目录 ' + legacyDir + ' 复制到 ' + DATA_DIR + '（旧目录保留）')
  } catch (error) {
    console.log('[asset-studio] 旧数据目录迁移失败（继续用新目录）：' + String((error && error.message) || error))
  }
}

export const DATA_DIR = process.env.ASSET_STUDIO_DIR
  || process.env.LAYER_STUDIO_DIR
  || path.join(DSH_HOME, '.assets')
if (!process.env.ASSET_STUDIO_DIR && !process.env.LAYER_STUDIO_DIR) migrateLegacyDataDir(path.join(DSH_HOME, '.layers'))
const STATE_FILE = path.join(DATA_DIR, 'state.json')

function envFlag(name, fallback) {
  const raw = process.env[name]
  if (raw === undefined) return fallback
  return !/^(0|false|no|off)$/i.test(String(raw).trim())
}

export const DEFAULTS = {
  libraryDir: path.join(ASSETS_ROOT, 'layers'),
  workspaceRoot: path.join(ASSETS_ROOT, 'workspaces'),
  engineDir: '',
  // 外部图像编辑器（面板里可改）：exe 绝对路径 + 参数模板，{file} 会被替换成文件路径
  // 生成段的工作区脚本（插件只负责调它，不绑定任何模型）
  editorPath: '',
  editorArgs: '{file}',
  // ComfyUI 的 models 目录：留空则由体检/comfy 发现去认，默认不猜
  comfyModelsDir: '',
  formats: 'both',
  // Python 解释器：默认用 PATH 里的 python，可用配置或 ASSET_STUDIO_PYTHON 覆盖
  python: process.env.ASSET_STUDIO_PYTHON || 'python',
  layers: 4,
  steps: 16,
  maxSide: 1024,
  comfyUrl: process.env.ASSET_STUDIO_COMFY_URL || 'http://127.0.0.1:8188',
  comfyDir: '',
  // ComfyUI 启动 Python / 启动参数只来自本机配置或环境变量；不写死任何安装路径
  comfyPython: '',
  comfyStartArgs: ['--lowvram'],
  // B-54 生命周期：按需 ensure → 任务 lease → 空闲回收；不需要自动管理就设 false
  comfyAutoStart: envFlag('ASSET_STUDIO_COMFY_AUTO_START', true),
  comfyStopWhenIdle: envFlag('ASSET_STUDIO_COMFY_STOP_WHEN_IDLE', true),
  comfyIdleGraceMs: Number(process.env.ASSET_STUDIO_COMFY_IDLE_GRACE_MS || 15000),
  comfyStartTimeoutMs: Number(process.env.ASSET_STUDIO_COMFY_START_TIMEOUT_MS || 240000),
  // 额外要扫描的 ComfyUI 目录（默认不猜盘符）；示例：["<盘>:\\ComfyUI"]
  comfyScanDirs: [],
  // 外部编辑器候选（留空则按 PATH 命令名 + SystemRoot 推导）
  editors: [],
  // 模型名可覆盖：换模型/换文件名时改这里，不必改脚本
  modelUnet: 'qwen-image-layered-Q4_K_M.gguf',
  modelClip: 'HunyuanVideo_1.5_repackaged/qwen_2.5_vl_7b_fp8_scaled.safetensors',
  modelVae: 'qwen_image_layered_vae.safetensors',
  // 脚本覆盖：能力 → 脚本绝对路径（留空则用插件自带 engines/ 里的参考实现）
  scriptOverrides: {},
}

export function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))
    return { config: s.config || {}, runs: s.runs || {} }
  } catch {
    return { config: {}, runs: {} }
  }
}

export function writeState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true })
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8')
}

export function getConfig() {
  return { ...DEFAULTS, ...readState().config }
}

export function setConfig(patch) {
  const state = readState()
  state.config = { ...(state.config || {}), ...patch }
  writeState(state)
  return getConfig()
}

/** 写入评审结论。层号越界抛错，避免把错号带进导出。 */
/** 改一层的显示名；空名等于恢复默认（layer_XX）。导出文件名用的就是它。 */
/** 只允许读这两个根下的文件，避免把任意路径暴露给页面。 */
export function isAllowedPath(candidate) {
  const resolved = path.resolve(String(candidate))
  const roots = [DATA_DIR, getConfig().libraryDir].map((r) => path.resolve(r).toLowerCase())
  const low = resolved.toLowerCase()
  return roots.some((root) => low === root || low.startsWith(root + path.sep))
}
