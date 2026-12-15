/**
 * Sprite I/O capability v0：sprite-import runner（D-026）。
 *
 * 外部格式知识留在工作区脚本；插件只调用已注册的 sprite-import 能力、
 * 校验它产出的规范精灵包并导入资产池。资产池层，不依赖 task / round / layer。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { route } from '../core/capabilities.js'
import { importSpriteBundle, readSpriteBundle } from '../core/sprite-assets.js'
import { getConfig } from '../core/store.js'
import { nowIso } from '../core/workspace/shared.js'
import { runBinary, runNodeAsync } from './exec.js'
import { codedError } from './failure.js'

export const SPRITE_IO_CONTRACT_VERSION = 1

function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function inputDigest(target) {
  if (fs.statSync(target).isFile()) return 'sha256:' + sha256File(target)
  const hash = createHash('sha256')
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(abs)
      else if (entry.isFile()) {
        hash.update(path.relative(target, abs).split(path.sep).join('/'))
        hash.update('\0')
        hash.update(fs.readFileSync(abs))
        hash.update('\0')
      }
    }
  }
  walk(target)
  return 'sha256:' + hash.digest('hex')
}

function resolveInside(base, candidate) {
  const root = path.resolve(base)
  const abs = path.resolve(root, String(candidate || ''))
  const rel = path.relative(root, abs)
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('输出路径必须在 staging 目录内：' + String(candidate || ''))
  return abs
}

function parseLastJson(stdout) {
  const lines = String(stdout || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return null
  try { return JSON.parse(lines[lines.length - 1]) } catch { return null }
}

export function resolveSpriteImportCapability(workspaceDir, capability) {
  const id = String(capability || '').trim()
  const resolved = route(getConfig(), workspaceDir, id)
  if (resolved.mode === 'unregistered') throw codedError('route-unregistered', resolved.error || ('工作区没有注册这个能力：' + id))
  const entry = resolved.decl || {}
  if (String(entry.kind || 'layer-op') !== 'sprite-import') {
    throw codedError('route-kind-mismatch', id + ' 不是 sprite-import 能力（kind=' + String(entry.kind || 'layer-op') + '）')
  }
  const version = Number(entry.contractVersion || 1)
  if (version !== SPRITE_IO_CONTRACT_VERSION) throw codedError('route-contract-unsupported', '不支持的 sprite-import 契约版本：' + version)
  const scriptPath = resolved.script
  if (!fs.existsSync(scriptPath)) throw codedError('route-script-missing', '脚本不在：' + scriptPath)
  return { id, entry, scriptPath, contractVersion: version }
}

function ledgerPath(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'sprite-imports.json')
}

export function readSpriteImportLedger(workspaceDir) {
  try {
    const doc = JSON.parse(fs.readFileSync(ledgerPath(workspaceDir), 'utf8'))
    return { schemaVersion: 1, imports: Array.isArray(doc.imports) ? doc.imports : [] }
  } catch {
    return { schemaVersion: 1, imports: [] }
  }
}

function appendSpriteImportRecord(workspaceDir, record) {
  const doc = readSpriteImportLedger(workspaceDir)
  doc.imports = doc.imports.concat([record])
  const file = ledgerPath(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n', 'utf8')
  fs.renameSync(tmp, file)
  return record
}

/**
 * 调用工作区注册的 sprite-import 能力。调用方负责 commitWorkspace。
 * 脚本 ABI：--in <外部路径> --out <staging 目录> --params <json>
 * 末行 JSON：{ ok:true, outputs:[{ bundleDir, name?, sourceKey?, tags?, notes? }] }
 */
export async function runSpriteImportCapability({ workspaceDir, capability, input, params = {}, signal = null }) {
  const resolved = resolveSpriteImportCapability(workspaceDir, capability)
  const inputAbs = path.resolve(String(input || ''))
  if (!String(input || '').trim() || !fs.existsSync(inputAbs)) throw codedError('input-source-missing', '外部精灵包不存在：' + String(input || ''))
  const cfg = getConfig()
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-import-'))
  try {
    const args = ['--in', inputAbs, '--out', staging, '--params', JSON.stringify(params || {})]
    const timeoutMs = 15 * 60 * 1000
    const res = /\.py$/i.test(resolved.scriptPath)
      ? await runBinary(cfg.python, [resolved.scriptPath, ...args], { timeoutMs, ...(signal ? { signal } : {}) })
      : await runNodeAsync([resolved.scriptPath, ...args], { timeoutMs, ...(signal ? { signal } : {}) })
    const parsed = res.parsed || parseLastJson(res.stdout)
    if (!res.ok || !parsed || parsed.ok !== true) {
      const detail = (parsed && parsed.error) || res.stderr || res.error || '无输出'
      const timedOut = res.errorCode === 'ETIMEDOUT' || /timed out|timeout/i.test(String(res.error || ''))
      throw codedError(timedOut ? 'timeout-sprite-import' : 'engine-sprite-import-failed', 'sprite-import 能力执行失败（' + resolved.id + '）：' + String(detail).slice(0, 500), { retryable: true })
    }
    const rawOutputs = Array.isArray(parsed.outputs) ? parsed.outputs : []
    if (rawOutputs.length === 0) throw codedError('engine-sprite-import-no-output', 'sprite-import 能力没有任何输出：' + resolved.id)

    // 先把全部输出校验完，再导入；任何一个无效都不写入资产。
    const validated = rawOutputs.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new Error('outputs[' + index + '] 不是对象')
      const rawDir = String(raw.bundleDir || raw.bundle || raw.path || '')
      if (rawDir === '') throw new Error('outputs[' + index + '].bundleDir 缺失')
      let bundleDir
      let bundle
      try {
        bundleDir = resolveInside(staging, rawDir)
        bundle = readSpriteBundle(bundleDir)
      } catch (failure) {
        throw codedError('engine-sprite-import-invalid', 'sprite-import 输出无效（outputs[' + index + ']）：' + String((failure && failure.message) || failure))
      }
      return { bundleDir, bundle, name: raw.name, sourceKey: raw.sourceKey, alias: raw.alias, tags: raw.tags, notes: raw.notes }
    })

    const scriptSha256 = sha256File(resolved.scriptPath)
    const provenance = {
      capability: resolved.id, contractVersion: resolved.contractVersion,
      script: resolved.entry.script, scriptSha256,
      inputPath: inputAbs, inputDigest: inputDigest(inputAbs), params: params || {},
    }
    const results = validated.map((item) => importSpriteBundle(workspaceDir, item.bundleDir, {
      name: item.name, alias: item.alias, sourceKey: item.sourceKey, tags: item.tags, notes: item.notes, provenance,
    }))
    const doc = readSpriteImportLedger(workspaceDir)
    let next = 1
    for (const row of doc.imports) {
      const n = Number(String(row.id || '').replace(/^spimp-/, ''))
      if (Number.isFinite(n)) next = Math.max(next, n + 1)
    }
    const record = {
      id: 'spimp-' + String(next).padStart(4, '0'),
      createdAt: nowIso(),
      capability: resolved.id,
      contractVersion: resolved.contractVersion,
      script: resolved.entry.script, scriptSha256,
      inputPath: inputAbs, inputDigest: provenance.inputDigest,
      params: params || {},
      outputs: results.map((result) => ({
        assetId: result.asset.id, version: result.version.version,
        created: result.created, versionCreated: result.versionCreated,
        digest: result.version.digest, frameCount: (result.version.frames || []).length,
        name: result.asset.name, sourceKey: result.version.sourceKey || '',
      })),
    }
    appendSpriteImportRecord(workspaceDir, record)
    return { record, results }
  } finally {
    try { fs.rmSync(staging, { recursive: true, force: true }) } catch { /* 临时目录清理失败不覆盖主错误 */ }
  }
}
