/**
 * 能力路线（D-021）：**路线属于工作区，声明属于引擎，插件只负责解析与校验**。
 *
 * 三层：
 *   1. 引擎声明   <engine>/capability.json —— 这个实现需要什么（脚本/运行时/服务/节点/模型）
 *   2. 工作区路线  <workspace>/.assetstudio/capabilities.json
 *                   { "split": { "use": "plugin-default" | "./scripts/x.py" }, ... }
 *   3. 插件解析    route(capability) → { mode, engine, script, source }
 *
 * 没有隐式兜底：工作区没登记就不猜，返回 unregistered，由调用方决定（建工作区时会写入 plugin-default）。
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  resolveGlobalCapabilityUse,
  publishGlobalCapability as publishGlobalCapabilityEntry,
} from './capability-library.js'
import { describeWorkbenchPath } from './workspace/workbench.js'

export const BUILTIN_CAPABILITIES = ['split', 'merge', 'export', 'trim', 'clean']
/** v1 只支持产物为图层的执行器；其它产物线见 pm/plans/product-lines.md */
export const OUTPUT_TYPES = ['layers']
export const INPUT_TYPES = ['layer', 'image']
/**
 * layer-op 沿用旧字段；sprite-import / sprite-export 是资产池层的 I/O 适配器（D-026）；
 * audio-pipeline 是工作区音频管线清单（script 指向 manifest/入口），仅做发现与说明；
 * audio-op 是可执行音频算子（audio_run 调用，产出 audio 轮次 + 多音频）。
 * 二者都不走 task_capability 的 layer 契约（5.41.4 / B-71，5.41.5 / B-72 2A）。
 */
export const CAPABILITY_KINDS = ['layer-op', 'sprite-import', 'sprite-export', 'audio-pipeline', 'audio-op']

/** 工作区里注册的能力（带 script 的条目） */
export function registeredCapabilities(workspaceDir) {
  const { routing } = readRouting(workspaceDir)
  const out = {}
  for (const [id, entry] of Object.entries(routing)) {
    if (entry && typeof entry.script === 'string' && entry.script.trim() !== '') out[id] = entry
  }
  return out
}

/** 校验并规范化声明（workspace / global 共用）。 */
function normalizeCapabilityDeclaration(id, decl) {
  const name = String(id || '').trim()
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(name)) throw new Error('能力名要小写字母开头（a-z0-9-，2–32 位）：' + name)
  if (BUILTIN_CAPABILITIES.includes(name)) throw new Error('内置能力不能覆盖；想换实现请用 use：' + name)
  const kind = String((decl && decl.kind) || 'layer-op')
  if (!CAPABILITY_KINDS.includes(kind)) throw new Error('不认识的能力 kind：' + kind + '（可用 ' + CAPABILITY_KINDS.join(' / ') + '）')
  let outputType = ''
  let input = ''
  if (kind === 'layer-op') {
    outputType = String((decl && decl.outputType) || 'layers')
    if (!OUTPUT_TYPES.includes(outputType)) throw new Error('当前只支持 outputType=' + OUTPUT_TYPES.join('/') + '（产物线见 pm/plans/product-lines.md）')
    input = String((decl && decl.input) || 'layer')
    if (!INPUT_TYPES.includes(input)) throw new Error('input 只支持 ' + INPUT_TYPES.join(' / ') + '：' + input)
  }
  const script = String((decl && decl.script) || '').trim()
  if (script === '') throw new Error('缺少 script')
  return {
    kind,
    ...(kind === 'layer-op' ? { input, outputType } : { contractVersion: 1 }),
    script,
    label: String((decl && decl.label) || name),
    ...(decl && decl.deps ? { deps: decl.deps } : {}),
    ...(decl && decl.paramsHint ? { paramsHint: decl.paramsHint } : {}),
  }
}

function assertNotWorkbenchScript(workspaceDir, script) {
  const abs = path.isAbsolute(script) ? script : path.resolve(workspaceDir, script)
  const origin = describeWorkbenchPath(workspaceDir, abs)
  if (origin) {
    throw new Error('脚本还在工作台过程层（' + origin.relative + '，不进工作区 git）：请先把它复制到 scripts/ 提升为正式脚本，再用 assets_capability register（或发布全局能力）')
  }
}

/** 注册一个能力（覆盖同名）。校验产物类型与输入类型。 */
export function registerCapability(workspaceDir, id, decl) {
  const normalized = normalizeCapabilityDeclaration(id, decl)
  assertNotWorkbenchScript(workspaceDir, normalized.script)
  const name = String(id).trim()
  const { routing } = readRouting(workspaceDir)
  const next = {
    ...routing,
    [name]: {
      ...normalized,
      registeredAt: new Date().toISOString(),
    },
  }
  writeRouting(workspaceDir, next)
  return next[name]
}

/** 发布到插件侧全局能力库（先验证同工作区 register 相同的声明）。 */
export function publishGlobalCapability(workspaceDir, id, decl, options = {}) {
  const normalized = normalizeCapabilityDeclaration(id, decl)
  if (normalized.kind === 'audio-pipeline') {
    throw new Error('audio-pipeline 是工作区多文件音频管线清单，v1 只支持工作区注册（不能发到全局能力库）')
  }
  assertNotWorkbenchScript(workspaceDir, normalized.script)
  const source = path.isAbsolute(normalized.script) ? normalized.script : path.resolve(workspaceDir, normalized.script)
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) throw new Error('找不到能力脚本：' + source)
  const { script: _script, ...base } = normalized
  const entry = publishGlobalCapabilityEntry(String(id).trim(), base, source, {
    dataDir: options.dataDir,
    sourceWorkspace: workspaceDir,
  })
  return { ...entry, scope: 'global' }
}

/** 工作区显式 pin 一个全局能力版本；绑定后 route 走 global 模式。 */
export function bindGlobalCapability(workspaceDir, capability, use, options = {}) {
  const name = String(capability || '').trim()
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(name)) throw new Error('能力名要小写字母开头（a-z0-9-，2–32 位）：' + name)
  if (BUILTIN_CAPABILITIES.includes(name)) throw new Error('内置能力不能绑定全局能力；想换实现请用 use：' + name)
  const resolved = resolveGlobalCapabilityUse(use, options.dataDir)
  if (!resolved.ok) throw new Error(resolved.error)
  const { routing } = readRouting(workspaceDir)
  const next = {
    ...routing,
    [name]: {
      use: resolved.ref,
      pinnedSha256: resolved.scriptSha256,
      boundAt: new Date().toISOString(),
    },
  }
  writeRouting(workspaceDir, next)
  return { capability: next[name], global: { id: resolved.id, version: resolved.version, ref: resolved.ref, sha256: resolved.scriptSha256 } }
}

export function removeCapability(workspaceDir, id) {
  const name = String(id || '').trim()
  if (BUILTIN_CAPABILITIES.includes(name)) throw new Error('内置能力不能删除：' + name)
  const { routing } = readRouting(workspaceDir)
  if (!routing[name]) throw new Error('没有注册这个能力：' + name)
  const next = { ...routing }
  delete next[name]
  writeRouting(workspaceDir, next)
  return { removed: name }
}


export const DEFAULT_ENGINE = 'qwen-comfyui'
export const PLUGIN_DEFAULT = 'plugin-default'

export function capabilitiesPath(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'capabilities.json')
}

/** 读工作区路线表；没有文件时返回 { routing: {}, exists: false }。 */
export function readRouting(workspaceDir) {
  try {
    const parsed = JSON.parse(fs.readFileSync(capabilitiesPath(workspaceDir), 'utf8'))
    return { routing: (parsed && parsed.capabilities) || {}, exists: true, raw: parsed }
  } catch (error) {
    return { routing: {}, exists: false, raw: null }
  }
}

/** 写路线表（整体替换 capabilities 段）。 */
export function writeRouting(workspaceDir, routing) {
  const file = capabilitiesPath(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const doc = { schemaVersion: 1, capabilities: routing }
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n')
  return doc
}

/** 给某个能力设置路线（use: plugin-default | 相对工作区的脚本路径 | 绝对路径）。 */
export function setRoute(workspaceDir, capability, use) {
  if (!BUILTIN_CAPABILITIES.includes(capability)) throw new Error('不认识的能力：' + capability)
  const { routing } = readRouting(workspaceDir)
  const next = { ...routing, [capability]: { use: String(use || PLUGIN_DEFAULT) } }
  writeRouting(workspaceDir, next)
  return next
}

/**
 * 解析某能力该跑哪个脚本。
 * @returns {{mode:'plugin-default'|'workspace'|'unregistered', capability:string, script:string, engineDir:string, error?:string}}
 */
export function route(cfg, workspaceDir, capability, fallbacks = {}, options = {}) {
  const engineDir = String((cfg && cfg.engineDir) || '') || path.join(rootDir(), 'engines', DEFAULT_ENGINE)
  const { routing, exists } = readRouting(workspaceDir)
  const entry = routing[capability]
  // 注册能力：条目里带 script，不再看 use
  if (entry && String(entry.script || '').trim() !== '') {
    const abs = path.isAbsolute(String(entry.script)) ? String(entry.script) : path.join(workspaceDir, String(entry.script))
    return { mode: 'workspace', capability, script: abs, engineDir, decl: entry }
  }
  if (entry && String(entry.use || '').startsWith('global:')) {
    const resolved = resolveGlobalCapabilityUse(entry.use, options.dataDir)
    if (!resolved.ok) {
      return { mode: 'unregistered', capability, script: '', engineDir, error: '全局能力不可用：' + resolved.error }
    }
    return {
      mode: 'global', capability, script: resolved.scriptPath, engineDir,
      decl: { ...resolved.entry, script: resolved.scriptPath },
      global: { id: resolved.id, version: resolved.version, ref: resolved.ref, sha256: resolved.scriptSha256 },
    }
  }
  if (!entry || !entry.use) {
    return {
      mode: 'unregistered', capability, script: '', engineDir,
      error: exists ? '工作区没有登记这个能力的路线' : '工作区还没有 .assetstudio/capabilities.json',
    }
  }
  const use = String(entry.use)
  if (use === PLUGIN_DEFAULT) {
    const file = fallbacks.file || ''
    if (!file) return { mode: 'unregistered', capability, script: '', engineDir, error: '该能力没有内置默认脚本' }
    return { mode: 'plugin-default', capability, script: path.join(engineDir, file), engineDir }
  }
  const abs = path.isAbsolute(use) ? use : path.join(workspaceDir, use)
  return { mode: 'workspace', capability, script: abs, engineDir }
}

/** 读引擎声明（<engineDir>/capability.json）。 */
export function readEngineManifest(engineDir) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(engineDir, 'capability.json'), 'utf8'))
    return { ok: true, manifest: parsed, error: '' }
  } catch (error) {
    return { ok: false, manifest: null, error: '读不到引擎声明：' + path.join(engineDir, 'capability.json') }
  }
}

/** 插件根目录（用于默认引擎路径）。 */
export function rootDir() {
  return path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..')
}
