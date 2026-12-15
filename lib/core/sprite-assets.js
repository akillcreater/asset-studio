/**
 * 精灵资产池 v0（D-024）：只接收规范精灵包（manifest.json + 同画布 RGBA PNG）。
 * 帧是图片资产（assetType:'frame'），精灵是引用有序帧版本的序列资产（assetType:'sprite'）。
 * 外部 GIF/Aseprite/spritesheet 的转换属于智能体，不在插件里。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { importAsset, readAssetIndex, writeAssetIndex } from './assets.js'
import { nowIso } from './workspace/shared.js'

export const SPRITE_SCHEMA_VERSION = 1

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function readRgbaPng(abs) {
  let buf
  try { buf = fs.readFileSync(abs) } catch { return null }
  if (buf.length < 26) return null
  if (!buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return null
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null
  const w = buf.readUInt32BE(16)
  const h = buf.readUInt32BE(20)
  const bitDepth = buf[24]
  const colorType = buf[25]
  if (bitDepth !== 8 || colorType !== 6) return null
  return { w, h, bytes: buf, sha256: sha256(buf) }
}

function inDir(base, target) {
  const root = path.resolve(base)
  const abs = path.resolve(target)
  return abs === root || abs.startsWith(root + path.sep)
}

/** 读并校验规范精灵包；不写任何文件。 */
export function readSpriteBundle(bundleDir) {
  const dir = path.resolve(String(bundleDir || ''))
  const manifestPath = path.join(dir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) throw new Error('规范精灵包缺少 manifest.json：' + manifestPath)
  let manifest
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) } catch (failure) {
    throw new Error('manifest.json 不是合法 JSON：' + String((failure && failure.message) || failure))
  }
  const errors = []
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('manifest 必须是 JSON 对象')
  if (Number(manifest.schemaVersion) !== SPRITE_SCHEMA_VERSION) errors.push('schemaVersion 必须是 ' + SPRITE_SCHEMA_VERSION)
  const canvas = manifest.canvas || {}
  const cw = Number(canvas.w)
  const ch = Number(canvas.h)
  if (!Number.isInteger(cw) || !Number.isInteger(ch) || cw <= 0 || ch <= 0) errors.push('canvas 必须是正整数宽高')
  const fps = Number(manifest.fps)
  if (!Number.isFinite(fps) || fps <= 0 || fps > 120) errors.push('fps 必须在 0–120 之间')
  if (typeof manifest.loop !== 'boolean') errors.push('loop 必须是 true/false')
  const anchor = manifest.anchor || {}
  const ax = Number(anchor.x)
  const ay = Number(anchor.y)
  if (!Number.isInteger(ax) || !Number.isInteger(ay) || ax < 0 || ay < 0 || (cw > 0 && ax > cw) || (ch > 0 && ay > ch)) errors.push('anchor 必须在 canvas 坐标范围内（整数）')
  if (!Array.isArray(manifest.frames) || manifest.frames.length === 0) errors.push('frames 必须是非空数组')
  const frames = []
  for (const [i, entry] of (Array.isArray(manifest.frames) ? manifest.frames : []).entries()) {
    if (!entry || typeof entry !== 'object') { errors.push('frames[' + i + '] 不是对象'); continue }
    if (Number(entry.index) !== i) errors.push('frames[' + i + '].index 必须是 ' + i)
    const rel = String(entry.file || '')
    if (rel === '' || path.isAbsolute(rel) || !inDir(dir, path.join(dir, rel))) {
      errors.push('frames[' + i + '].file 必须是包内相对路径')
      continue
    }
    const abs = path.join(dir, rel)
    if (!fs.existsSync(abs)) { errors.push('frames[' + i + '] 文件不存在：' + rel); continue }
    const info = readRgbaPng(abs)
    if (!info) { errors.push('frames[' + i + '] 必须是 8-bit RGBA PNG'); continue }
    if (info.w !== cw || info.h !== ch) { errors.push('frames[' + i + '] 尺寸 ' + info.w + '×' + info.h + ' 不等于 canvas ' + cw + '×' + ch); continue }
    frames.push({ index: i, file: rel, abs, sha256: info.sha256, w: info.w, h: info.h })
  }
  if (errors.length) throw new Error('规范精灵包无效：' + errors.slice(0, 8).join('；') + (errors.length > 8 ? '；…' : ''))

  const digestHex = sha256(Buffer.from(JSON.stringify({
    schemaVersion: SPRITE_SCHEMA_VERSION,
    canvas: { w: cw, h: ch },
    fps,
    loop: manifest.loop === true,
    anchor: { x: ax, y: ay },
    frames: frames.map((frame) => ({ index: frame.index, sha256: frame.sha256 })),
  })))
  return {
    dir,
    manifest: {
      schemaVersion: SPRITE_SCHEMA_VERSION,
      name: String(manifest.name || ''),
      sourceKey: String(manifest.sourceKey || ''),
      canvas: { w: cw, h: ch },
      fps,
      loop: manifest.loop === true,
      anchor: { x: ax, y: ay },
    },
    frames,
    digest: 'sha256:' + digestHex,
    sha256: digestHex,
  }
}

function nextAssetId(index) {
  let max = Number(index.nextId) || 1
  for (const asset of index.assets || []) {
    const n = Number(String(asset.id || '').replace(/^as-/, ''))
    if (Number.isFinite(n)) max = Math.max(max, n + 1)
  }
  return 'as-' + String(max).padStart(4, '0')
}

function uniqueAlias(base, assets) {
  const used = new Set((assets || []).map((asset) => String(asset.alias || '')).filter(Boolean))
  const clean = String(base || '').trim() || 'sprite'
  if (!used.has(clean)) return clean
  let n = 2
  while (used.has(clean + '-' + n)) n += 1
  return clean + '-' + n
}

function spriteAssetById(index, id) {
  return (index.assets || []).find((asset) => asset.id === id && (asset.assetType || 'image') === 'sprite')
}

function sameVersionDigest(version, digest) {
  return Boolean(version) && (version.digest === digest || version.sha256 === digest.replace(/^sha256:/, ''))
}

/** 精灵交付规格契约：内容版本可改，但这些字段变了就是另一个变体资产。 */
export function spriteSpecOf(version) {
  if (!version) return null
  const canvas = version.canvas || {}
  const anchor = version.anchor || {}
  return {
    canvas: { w: Number(canvas.w === undefined ? version.w : canvas.w) || 0, h: Number(canvas.h === undefined ? version.h : canvas.h) || 0 },
    fps: Number(version.fps) || 0,
    frameCount: Array.isArray(version.frames) ? version.frames.length : 0,
    loop: version.loop === true,
    anchor: { x: Number(anchor.x) || 0, y: Number(anchor.y) || 0 },
  }
}

export function sameSpriteSpec(left, right) {
  return JSON.stringify(spriteSpecOf(left)) === JSON.stringify(spriteSpecOf(right))
}

/**
 * 导入规范精灵包。调用方负责 commitWorkspace。
 * 同 sourceKey + 同 spec + 新 digest → 给同一 sprite 资产追加版本；同 digest → 复用。
 * 同 sourceKey 但 spec 不同 → 新建变体资产（记录 derivedFrom），绝不混进原资产的版本序列。
 */
export function importSpriteBundle(workspaceDir, bundleDir, options = {}) {
  const bundle = readSpriteBundle(bundleDir)
  const { manifest, digest, sha256: digestHex } = bundle
  const sourceKey = String(options.sourceKey || manifest.sourceKey || '')
  const name = String(options.name === undefined ? (manifest.name || path.basename(bundle.dir)) : options.name)
  let index = readAssetIndex(workspaceDir)

  const sprites = (index.assets || []).filter((asset) => (asset.assetType || 'image') === 'sprite')
  const byDigest = sprites.find((asset) => (asset.versions || []).some((version) => sameVersionDigest(version, digest)))
  if (byDigest) {
    const version = (byDigest.versions || []).find((row) => sameVersionDigest(row, digest))
    if (version) return { asset: byDigest, version, created: false, versionCreated: false, digest }
  }
  const bySource = sourceKey
    ? sprites.filter((asset) => asset.sourceKey === sourceKey || (asset.versions || []).some((version) => version.sourceKey === sourceKey))
    : []
  const incomingSpec = spriteSpecOf({ ...manifest, frames: bundle.frames })
  const existing = bySource.find((asset) => {
    const version = (asset.versions || []).find((row) => Number(row.version) === Number(asset.currentVersion)) || (asset.versions || [])[(asset.versions || []).length - 1]
    return Boolean(version && JSON.stringify(spriteSpecOf(version)) === JSON.stringify(incomingSpec))
  }) || null
  const variantBase = !existing && bySource.length ? bySource.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))[0] : null

  const frameRefs = []
  for (const frame of bundle.frames) {
    const imported = importAsset(workspaceDir, frame.abs, {
      assetType: 'frame', alias: '', name: '', role: 'sprite-frame',
      source: { kind: 'sprite-frame', sourceKey, index: frame.index },
    })
    frameRefs.push({
      index: frame.index,
      assetId: imported.asset.id,
      assetVersion: Number(imported.version.version),
      sha256: String(imported.version.sha256 || frame.sha256),
    })
  }

  index = readAssetIndex(workspaceDir)
  const now = nowIso()
  let derivedFrom = null
  if (variantBase) {
    const parent = spriteAssetById(index, variantBase.id)
    const parentVersion = parent && ((parent.versions || []).find((row) => Number(row.version) === Number(parent.currentVersion)) || (parent.versions || [])[(parent.versions || []).length - 1])
    if (parentVersion) derivedFrom = { assetId: parent.id, version: Number(parentVersion.version), digest: String(parentVersion.digest || ''), spec: spriteSpecOf(parentVersion) }
  }
  const source = { kind: 'sprite-import', sourceKey, bundle: path.basename(bundle.dir) }
  const baseVersion = {
    frames: frameRefs,
    w: manifest.canvas.w, h: manifest.canvas.h,
    canvas: manifest.canvas,
    fps: manifest.fps, loop: manifest.loop, anchor: manifest.anchor,
    digest, sha256: digestHex,
    sourceKey,
    createdAt: now, source,
    ...(options.provenance && typeof options.provenance === 'object' ? { provenance: options.provenance } : {}),
  }
  let asset = existing ? spriteAssetById(index, existing.id) : null
  if (asset) {
    const nextVersion = (asset.versions || []).reduce((max, row) => Math.max(max, Number(row.version) || 0), 0) + 1
    const version = { version: nextVersion, ...baseVersion }
    asset.versions = (asset.versions || []).concat([version])
    asset.currentVersion = nextVersion
    asset.sourceKey = sourceKey
    asset.updatedAt = now
    if (options.notes !== undefined) asset.notes = String(options.notes || '')
    writeAssetIndex(workspaceDir, index)
    fs.writeFileSync(path.join(workspaceDir, 'assets', asset.id, 'asset.json'), JSON.stringify(asset, null, 2) + '\n', 'utf8')
    return { asset, version, created: false, versionCreated: true, digest }
  }

  const id = nextAssetId(index)
  const baseAlias = options.alias === undefined ? (manifest.name || path.basename(bundle.dir)) : options.alias
  const alias = uniqueAlias(derivedFrom ? baseAlias + ' · ' + manifest.canvas.w + '×' + manifest.canvas.h + ' · ' + manifest.fps + 'fps · ' + bundle.frames.length + '帧' : baseAlias, index.assets || [])
  const version = { version: 1, ...baseVersion }
  asset = {
    id, assetType: 'sprite', alias, name,
    role: String(options.role || 'sprite'),
    tags: Array.isArray(options.tags) ? options.tags.map((tag) => String(tag || '').trim()).filter(Boolean) : [],
    status: String(options.status || 'draft'),
    currentVersion: 1,
    sourceKey,
    source,
    versions: [version],
    notes: String(options.notes || ''),
    ...(derivedFrom ? { derivedFrom } : {}),
    createdAt: now, updatedAt: now,
  }
  index.assets = (index.assets || []).concat([asset])
  index.nextId = Number(id.replace(/^as-/, '')) + 1
  writeAssetIndex(workspaceDir, index)
  fs.mkdirSync(path.join(workspaceDir, 'assets', id), { recursive: true })
  fs.writeFileSync(path.join(workspaceDir, 'assets', id, 'asset.json'), JSON.stringify(asset, null, 2) + '\n', 'utf8')
  return { asset, version, created: true, versionCreated: true, digest, ...(derivedFrom ? { derivedFrom } : {}) }
}

/**
 * 用编辑后的单帧生成下一个 sprite 版本；旧版本与旧帧文件保持不可变。
 * 工作副本由调用方准备（通常在 workbench），这里只校验并写入正式资产池。
 */
export function reviseSpriteFrame(workspaceDir, { assetId, baseVersion, frameIndex, frameAbs, taskId = '', by = 'user', sourceKind = 'sprite-frame-edit', restoredFrom = null } = {}) {
  const index = readAssetIndex(workspaceDir)
  const asset = spriteAssetById(index, String(assetId || ''))
  if (!asset) throw new Error('没有这个精灵资产：' + String(assetId || ''))
  const current = Number(asset.currentVersion)
  if (Number(baseVersion) !== current) {
    throw new Error('工作副本基于 v' + String(baseVersion) + '，当前精灵已是 v' + current + '：请重新打开当前帧再编辑')
  }
  const base = (asset.versions || []).find((row) => Number(row.version) === current)
  if (!base) throw new Error('精灵资产没有当前版本：' + String(assetId || ''))
  const idx = Number(frameIndex)
  if (!Number.isInteger(idx) || idx < 0) throw new Error('帧 index 必须是非负整数')
  const oldFrame = (base.frames || []).find((row) => Number(row.index) === idx)
  if (!oldFrame) throw new Error('当前版本没有第 ' + idx + ' 帧')
  const info = readRgbaPng(String(frameAbs || ''))
  if (!info) throw new Error('编辑后的帧必须是 8-bit RGBA PNG')
  const canvas = base.canvas || { w: Number(base.w), h: Number(base.h) }
  if (info.w !== Number(canvas.w) || info.h !== Number(canvas.h)) {
    throw new Error('编辑后的帧尺寸 ' + info.w + '×' + info.h + ' 不等于画布 ' + Number(canvas.w) + '×' + Number(canvas.h))
  }
  if (info.sha256 === String(oldFrame.sha256 || '')) throw new Error('这一帧没有变化：请先用外部编辑器修改并保存')

  const imported = importAsset(workspaceDir, String(frameAbs), {
    assetType: 'frame', alias: '', name: '', role: 'sprite-frame',
    source: { kind: 'sprite-frame-edit', taskId: String(taskId || ''), index: idx, baseVersion: current },
  })
  const fresh = readAssetIndex(workspaceDir)
  const target = spriteAssetById(fresh, asset.id)
  if (!target) throw new Error('写入帧资产后找不到精灵：' + asset.id)
  const frames = (base.frames || []).map((row) => (Number(row.index) === idx
    ? { index: idx, assetId: imported.asset.id, assetVersion: Number(imported.version.version), sha256: info.sha256 }
    : { ...row }))
  const digestHex = sha256(Buffer.from(JSON.stringify({
    schemaVersion: SPRITE_SCHEMA_VERSION,
    canvas: { w: Number(canvas.w), h: Number(canvas.h) },
    fps: Number(base.fps),
    loop: base.loop === true,
    anchor: { x: Number((base.anchor || {}).x), y: Number((base.anchor || {}).y) },
    frames: frames.map((row) => ({ index: Number(row.index), sha256: String(row.sha256 || '') })),
  })))
  const nextVersion = (target.versions || []).reduce((max, row) => Math.max(max, Number(row.version) || 0), 0) + 1
  const now = nowIso()
  const version = {
    ...base,
    version: nextVersion,
    frames,
    digest: 'sha256:' + digestHex,
    sha256: digestHex,
    createdAt: now,
    source: {
      kind: String(sourceKind || 'sprite-frame-edit'), taskId: String(taskId || ''), frameIndex: idx,
      baseVersion: current, baseDigest: String(base.digest || ''), by: String(by || 'user'),
      ...(restoredFrom ? {
        restoredFromRevision: Number(restoredFrom.revision),
        restoredFromSpriteVersion: Number(restoredFrom.introducedInSpriteVersion),
        restoredFromSha256: String(restoredFrom.sha256 || ''),
      } : {}),
    },
  }
  target.versions = (target.versions || []).concat([version])
  target.currentVersion = nextVersion
  target.updatedAt = now
  // 新版本尚待确认；task_confirm 会再次把它置 approved。
  target.status = 'draft'
  writeAssetIndex(workspaceDir, fresh)
  fs.writeFileSync(path.join(workspaceDir, 'assets', target.id, 'asset.json'), JSON.stringify(target, null, 2) + '\n', 'utf8')
  return { asset: target, version, previousVersion: current, frameIndex: idx, frameAssetId: imported.asset.id, frameAssetVersion: Number(imported.version.version) }
}

/** 解析一个 sprite version 的帧 → 文件 abs/元数据，供 UI 播放与路由返回。 */
export function resolveSpriteFrames(workspaceDir, version) {
  if (!version || !Array.isArray(version.frames)) return []
  const index = readAssetIndex(workspaceDir)
  const byId = new Map((index.assets || []).map((asset) => [asset.id, asset]))
  return version.frames.map((ref) => {
    const asset = byId.get(ref.assetId)
    const frameVersion = asset && (asset.versions || []).find((row) => Number(row.version) === Number(ref.assetVersion))
    const rel = frameVersion && frameVersion.file ? String(frameVersion.file) : ''
    return {
      index: Number(ref.index), assetId: ref.assetId, assetVersion: Number(ref.assetVersion),
      sha256: String(ref.sha256 || ''), file: rel, abs: rel ? path.join(workspaceDir, rel) : '',
      w: frameVersion ? frameVersion.w : null, h: frameVersion ? frameVersion.h : null,
      exists: rel !== '' && fs.existsSync(path.join(workspaceDir, rel)),
    }
  })
}

/** 资产列表缩略图：sprite 用首帧图片文件。 */
export function spriteThumbFile(workspaceDir, asset) {
  if (!asset || (asset.assetType || 'image') !== 'sprite') return ''
  const version = (asset.versions || []).find((row) => Number(row.version) === Number(asset.currentVersion)) || (asset.versions || [])[0]
  const frame = resolveSpriteFrames(workspaceDir, version)[0]
  return frame && frame.exists ? frame.file : ''
}
