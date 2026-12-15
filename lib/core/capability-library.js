/**
 * 全局能力库：本机 DSH 数据侧的跨工作区能力仓库（不在 workspace 内）。
 * 工作区通过 routing entry `use: "global:<id>@<version>"` 显式 pin 到版本。
 * 第一版只存脚本副本 + index.json；不自动联网、不自动挂到工作区。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { DATA_DIR } from './store.js'

export const GLOBAL_CAPABILITY_LIBRARY_DIR = 'capability-library'

export function capabilityLibraryDir(dataDir = DATA_DIR) {
  return path.join(String(dataDir), GLOBAL_CAPABILITY_LIBRARY_DIR)
}

export function parseGlobalCapabilityUse(use) {
  const m = /^global:([a-z][a-z0-9-]{1,31})(?:@(\d+))?$/.exec(String(use || '').trim())
  if (!m) return null
  return { id: m[1], version: m[2] === undefined ? null : Number(m[2]) }
}

function indexPath(dataDir) {
  return path.join(capabilityLibraryDir(dataDir), 'index.json')
}

function readIndex(dataDir) {
  try {
    const doc = JSON.parse(fs.readFileSync(indexPath(dataDir), 'utf8'))
    return { schemaVersion: 1, entries: Array.isArray(doc && doc.entries) ? doc.entries : [] }
  } catch (error) {
    return { schemaVersion: 1, entries: [] }
  }
}

function writeIndex(dataDir, doc) {
  fs.mkdirSync(capabilityLibraryDir(dataDir), { recursive: true })
  fs.writeFileSync(indexPath(dataDir), JSON.stringify({ schemaVersion: 1, entries: doc.entries || [] }, null, 2) + '\n', 'utf8')
}

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

export function listGlobalCapabilities(dataDir = DATA_DIR) {
  return readIndex(dataDir).entries.map((entry) => ({
    ...entry,
    ref: 'global:' + entry.id + '@' + entry.version,
  }))
}

/**
 * 解析 `global:id@version`。版本省略时取该 id 的最大版本。
 * 脚本实际 sha 必须与发布时记录一致，防止全局库文件被静默改掉。
 */
export function resolveGlobalCapabilityUse(use, dataDir = DATA_DIR) {
  const parsed = parseGlobalCapabilityUse(use)
  if (!parsed) return { ok: false, error: '不是合法的全局能力引用（用 global:<id>@<version>）：' + String(use || '') }
  const entries = readIndex(dataDir).entries.filter((entry) => entry.id === parsed.id)
  let entry = null
  if (parsed.version !== null) entry = entries.find((item) => Number(item.version) === parsed.version) || null
  else entry = entries.slice().sort((a, b) => Number(b.version) - Number(a.version))[0] || null
  if (!entry) return { ok: false, error: '全局能力库里没有 ' + String(use || '') }

  const root = path.resolve(capabilityLibraryDir(dataDir))
  const scriptPath = path.resolve(root, String(entry.script || ''))
  const rel = path.relative(root, scriptPath)
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return { ok: false, error: '全局能力脚本路径越界：' + String(entry.script || '') }
  if (!fs.existsSync(scriptPath) || !fs.statSync(scriptPath).isFile()) return { ok: false, error: '全局能力脚本不在：' + scriptPath }
  const actualSha = sha256File(scriptPath)
  if (entry.scriptSha256 && actualSha !== entry.scriptSha256) return { ok: false, error: '全局能力脚本 sha 不一致（可能被手动改动）：' + entry.id + '@' + entry.version }
  return {
    ok: true, id: String(entry.id), version: Number(entry.version),
    ref: 'global:' + entry.id + '@' + entry.version, entry: { ...entry }, scriptPath, scriptSha256: actualSha,
  }
}

/** 只接受已经规范化过的声明与源脚本；复制为不可变版本目录。 */
export function publishGlobalCapability(id, decl, scriptSource, options = {}) {
  const dataDir = options.dataDir || DATA_DIR
  const name = String(id || '').trim()
  const source = path.resolve(String(scriptSource || ''))
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) throw new Error('找不到能力脚本：' + source)
  const entries = readIndex(dataDir).entries
  const sameId = entries.filter((entry) => entry.id === name)
  const version = sameId.reduce((max, entry) => Math.max(max, Number(entry.version) || 0), 0) + 1
  const lib = capabilityLibraryDir(dataDir)
  const dir = path.join(lib, name, String(version))
  fs.mkdirSync(dir, { recursive: true })
  const fileName = path.basename(source)
  const target = path.join(dir, fileName)
  fs.copyFileSync(source, target)
  const relScript = path.relative(lib, target).split(path.sep).join('/')
  const entry = {
    id: name, version,
    kind: String(decl.kind || 'layer-op'),
    ...(decl.kind === 'layer-op' || !decl.kind ? { input: String(decl.input || 'layer'), outputType: String(decl.outputType || 'layers') } : { contractVersion: Number(decl.contractVersion) || 1 }),
    label: String(decl.label || name),
    ...(decl.paramsHint ? { paramsHint: decl.paramsHint } : {}),
    ...(decl.deps ? { deps: decl.deps } : {}),
    script: relScript,
    scriptSha256: sha256File(target),
    publishedAt: new Date().toISOString(),
    ...(options.sourceWorkspace ? { publishedFrom: path.basename(String(options.sourceWorkspace)) } : {}),
  }
  entries.push(entry)
  writeIndex(dataDir, { entries })
  return { ...entry, ref: 'global:' + entry.id + '@' + entry.version }
}

export function removeGlobalCapability(id, version, options = {}) {
  const dataDir = options.dataDir || DATA_DIR
  const name = String(id || '').trim()
  const entries = readIndex(dataDir).entries
  const at = entries.findIndex((entry) => entry.id === name && (version === undefined || version === null || Number(entry.version) === Number(version)))
  if (at < 0) throw new Error('全局能力库里没有这个能力：' + name + (version === null || version === undefined ? '' : '@' + version))
  const [removed] = entries.splice(at, 1)
  writeIndex(dataDir, { entries })
  try {
    const root = path.resolve(capabilityLibraryDir(dataDir))
    const target = path.resolve(root, path.dirname(String(removed.script || '')))
    if (target.startsWith(root + path.sep)) fs.rmSync(target, { recursive: true, force: true })
  } catch (error) { /* 索引已摘除；残留文件不阻塞 */ }
  return { removed: removed.id + '@' + removed.version }
}
