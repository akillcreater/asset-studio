/**
 * Sprite I/O capability v0：sprite-export runner（D-026）。
 *
 * 输入是已确认的 sprite 资产版本 → 生成临时只读规范快照 → 调用工作区
 * sprite-export 能力脚本 → 校验输出并落到 sprite-exports/<id>/ → 写导出记录。
 * 插件不认识具体导出格式，格式知识在工作区脚本。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { getAsset } from '../core/assets.js'
import { route } from '../core/capabilities.js'
import { readSpriteBundle, resolveSpriteFrames } from '../core/sprite-assets.js'
import { getConfig } from '../core/store.js'
import { nowIso } from '../core/workspace/shared.js'
import { runBinary, runNodeAsync } from './exec.js'
import { codedError } from './failure.js'
import { SPRITE_IO_CONTRACT_VERSION } from './sprite-import-runner.js'

function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function resolveInside(base, candidate) {
  const root = path.resolve(base)
  const abs = path.resolve(root, String(candidate || ''))
  const rel = path.relative(root, abs)
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('导出文件必须在 --out 目录内：' + String(candidate || ''))
  return abs
}

function parseLastJson(stdout) {
  const lines = String(stdout || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return null
  try { return JSON.parse(lines[lines.length - 1]) } catch { return null }
}

export function resolveSpriteExportCapability(workspaceDir, capability) {
  const id = String(capability || '').trim()
  const resolved = route(getConfig(), workspaceDir, id)
  if (resolved.mode === 'unregistered') throw codedError('route-unregistered', resolved.error || ('工作区没有注册这个能力：' + id))
  const entry = resolved.decl || {}
  if (String(entry.kind || 'layer-op') !== 'sprite-export') {
    throw codedError('route-kind-mismatch', id + ' 不是 sprite-export 能力（kind=' + String(entry.kind || 'layer-op') + '）')
  }
  const version = Number(entry.contractVersion || 1)
  if (version !== SPRITE_IO_CONTRACT_VERSION) throw codedError('route-contract-unsupported', '不支持的 sprite-export 契约版本：' + version)
  const scriptPath = resolved.script
  if (!fs.existsSync(scriptPath)) throw codedError('route-script-missing', '脚本不在：' + scriptPath)
  return { id, entry, scriptPath, contractVersion: version }
}

function ledgerPath(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'sprite-exports.json')
}

export function readSpriteExportLedger(workspaceDir) {
  try {
    const doc = JSON.parse(fs.readFileSync(ledgerPath(workspaceDir), 'utf8'))
    return { schemaVersion: 1, exports: Array.isArray(doc.exports) ? doc.exports : [] }
  } catch {
    return { schemaVersion: 1, exports: [] }
  }
}

function nextExportId(workspaceDir, ledger) {
  let next = 1
  for (const row of ledger.exports || []) {
    const n = Number(String(row.id || '').replace(/^spex-/, ''))
    if (Number.isFinite(n)) next = Math.max(next, n + 1)
  }
  while (fs.existsSync(path.join(workspaceDir, 'sprite-exports', 'spex-' + String(next).padStart(4, '0')))) next += 1
  return 'spex-' + String(next).padStart(4, '0')
}

function writeSnapshot(workspaceDir, asset, version, snapshotDir) {
  const frames = resolveSpriteFrames(workspaceDir, version)
  if (frames.length === 0) throw codedError('input-sprite-no-frames', '精灵版本没有帧：' + asset.id + ' v' + version.version)
  fs.mkdirSync(path.join(snapshotDir, 'frames'), { recursive: true })
  const docs = []
  for (const frame of frames) {
    if (!frame.exists || !frame.abs) throw codedError('input-sprite-frame-missing', '精灵帧文件不存在：' + String(frame.assetId || '') + ' @v' + String(frame.assetVersion || ''))
    const rel = 'frames/frame_' + String(frame.index).padStart(3, '0') + '.png'
    fs.copyFileSync(frame.abs, path.join(snapshotDir, rel))
    docs.push({ index: frame.index, file: rel })
  }
  const manifest = {
    schemaVersion: 1, name: asset.name, sourceKey: version.sourceKey || '',
    canvas: version.canvas || { w: version.w, h: version.h },
    fps: version.fps, loop: version.loop, anchor: version.anchor,
    frames: docs,
  }
  fs.writeFileSync(path.join(snapshotDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  const again = readSpriteBundle(snapshotDir)
  if (again.digest !== version.digest) throw codedError('input-sprite-digest-mismatch', '精灵文件与版本 digest 不一致：' + asset.id + ' v' + version.version)
  return again
}

/**
 * 调用工作区已注册的 sprite-export 能力。调用方负责 commitWorkspace。
 * 输入快照是临时规范精灵包（只复制，不改原资产）；
 * 脚本 ABI：--in <快照目录> --out <暂无持久化的 staging> --params <json>
 * 末行 JSON：{ ok:true, files:[ "sheet.png", { "path": "atlas.json" } ] }
 */
export async function runSpriteExportCapability({ workspaceDir, capability, assetId, version = null, params = {}, signal = null }) {
  const resolved = resolveSpriteExportCapability(workspaceDir, capability)
  const info = getAsset(workspaceDir, String(assetId || ''))
  const asset = info.asset
  if ((asset.assetType || 'image') !== 'sprite') throw codedError('input-not-sprite', '不是精灵资产：' + asset.id)
  if (asset.status !== 'approved') throw codedError('input-sprite-unconfirmed', '精灵资产尚未确认（status=' + String(asset.status || 'draft') + '）：' + asset.id)
  const wantedVersion = version === null || version === undefined || version === '' ? Number(asset.currentVersion) : Number(version)
  const ver = (info.versions || []).find((row) => Number(row.version) === wantedVersion)
  if (!ver) throw codedError('input-sprite-version-missing', '找不到精灵版本：' + asset.id + ' v' + wantedVersion)

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-export-'))
  const snapshotDir = path.join(tmp, 'snapshot')
  const outDir = path.join(tmp, 'out')
  fs.mkdirSync(snapshotDir, { recursive: true })
  fs.mkdirSync(outDir, { recursive: true })
  try {
    writeSnapshot(workspaceDir, asset, ver, snapshotDir)
    const cfg = getConfig()
    const args = ['--in', snapshotDir, '--out', outDir, '--params', JSON.stringify(params || {})]
    const timeoutMs = 15 * 60 * 1000
    const res = /\.py$/i.test(resolved.scriptPath)
      ? await runBinary(cfg.python, [resolved.scriptPath, ...args], { timeoutMs, ...(signal ? { signal } : {}) })
      : await runNodeAsync([resolved.scriptPath, ...args], { timeoutMs, ...(signal ? { signal } : {}) })
    const parsed = res.parsed || parseLastJson(res.stdout)
    if (!res.ok || !parsed || parsed.ok !== true) {
      const detail = (parsed && parsed.error) || res.stderr || res.error || '无输出'
      const timedOut = res.errorCode === 'ETIMEDOUT' || /timed out|timeout/i.test(String(res.error || ''))
      throw codedError(timedOut ? 'timeout-sprite-export' : 'engine-sprite-export-failed', 'sprite-export 能力执行失败（' + resolved.id + '）：' + String(detail).slice(0, 500), { retryable: true })
    }
    const rawFiles = Array.isArray(parsed.files) ? parsed.files : (Array.isArray(parsed.outputs) ? parsed.outputs : [])
    if (rawFiles.length === 0) throw codedError('engine-sprite-export-no-output', 'sprite-export 能力没有产出任何文件：' + resolved.id)
    const seen = new Set()
    const files = rawFiles.map((raw, index) => {
      const candidate = typeof raw === 'string' ? raw : (raw && (raw.path || raw.file)) || ''
      if (!String(candidate).trim()) throw codedError('engine-sprite-export-invalid', '导出文件输出无效（files[' + index + ']）')
      let abs
      try { abs = resolveInside(outDir, candidate) } catch (failure) { throw codedError('engine-sprite-export-invalid', String((failure && failure.message) || failure)) }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw codedError('engine-sprite-export-missing', '导出文件不存在：' + String(candidate))
      const rel = path.relative(outDir, abs).split(path.sep).join('/')
      if (seen.has(rel)) throw codedError('engine-sprite-export-duplicate', '导出文件重复：' + rel)
      seen.add(rel)
      const bytes = fs.readFileSync(abs)
      return { abs, rel, sha256: sha256File(abs), bytes: bytes.length }
    })

    const ledger = readSpriteExportLedger(workspaceDir)
    const id = nextExportId(workspaceDir, ledger)
    const relDir = 'sprite-exports/' + id
    const finalDir = path.join(workspaceDir, 'sprite-exports', id)
    fs.mkdirSync(finalDir, { recursive: true })
    for (const file of files) {
      const dest = path.join(finalDir, ...file.rel.split('/'))
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(file.abs, dest)
    }
    const record = {
      id, createdAt: nowIso(),
      assetId: asset.id, assetVersion: Number(ver.version), assetName: asset.name,
      sourceDigest: ver.digest, sourceKey: ver.sourceKey || '',
      capability: resolved.id, contractVersion: resolved.contractVersion,
      script: resolved.entry.script, scriptSha256: sha256File(resolved.scriptPath),
      params: params || {}, dir: relDir,
      files: files.map((file) => ({ path: file.rel, sha256: file.sha256, bytes: file.bytes })),
    }
    fs.writeFileSync(path.join(finalDir, 'export.json'), JSON.stringify(record, null, 2) + '\n', 'utf8')
    ledger.exports = ledger.exports.concat([record])
    const file = ledgerPath(workspaceDir)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temp = file + '.tmp'
    fs.writeFileSync(temp, JSON.stringify(ledger, null, 2) + '\n', 'utf8')
    fs.renameSync(temp, file)
    return { record, exportDir: finalDir }
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { /* 临时目录清理失败不覆盖主错误 */ }
  }
}
