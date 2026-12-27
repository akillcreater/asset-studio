/**
 * 工作区资产池：资产是长期记忆，轮次是生产过程。
 *
 * 存储：
 *   .assetstudio/assets.json   台账
 *   assets/<id>/vN.<ext>       文件（只追加）
 *   assets/<id>/asset.json     单资产文档
 *
 * 规则：
 *   - 资产 = 单层 PNG + 元数据；宽高恒为文件真实像素
 *   - 去重键 = sha256（文件字节）
 *   - 版本只追加；弃用不删文件
 *   - 不复制 bbox/trim/层序/确认状态
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { imageSizeFile } from './artifacts.js'
import { AUDIO_EXT, probeAudioFile } from './audio-assets.js'
import { VIDEO_EXT, probeVideoFile } from './video-assets.js'
import { FONT_EXT, fontBytesValid } from './font-assets.js'
import { readManifest } from './workspace/manifest.js'
import { nowIso } from './workspace/shared.js'
import { describeWorkbenchPath } from './workspace/workbench.js'
import { sceneMaterialAssetUsers } from '../domain/scene-material-asset-refs.js'

const ASSET_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp'])
export const ASSET_STATUS = ['draft', 'approved', 'deprecated']
// 生命周期：质量门（draft→approved）和回收站（draft/approved→deprecated）互不嵌套；
// 草稿可以直接弃用，但已确认不能直接退回草稿；回收站只能先恢复为草稿。
export const ASSET_STATUS_TRANSITIONS = {
  draft: ['approved', 'deprecated'],
  approved: ['deprecated'],
  deprecated: ['draft'],
}

function indexPath(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'assets.json')
}

function assetDir(workspaceDir, id) {
  return path.join(workspaceDir, 'assets', id)
}

export function readAssetIndex(workspaceDir) {
  try {
    const doc = JSON.parse(fs.readFileSync(indexPath(workspaceDir), 'utf8'))
    return {
      schemaVersion: Number(doc.schemaVersion) || 1,
      nextId: Number(doc.nextId) || 1,
      assets: Array.isArray(doc.assets) ? doc.assets : [],
    }
  } catch (error) {
    return { schemaVersion: 1, nextId: 1, assets: [] }
  }
}

export function writeAssetIndex(workspaceDir, index) {
  const doc = { schemaVersion: 1, nextId: Number(index.nextId) || 1, assets: index.assets || [] }
  const file = indexPath(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = file + '.tmp'
  fs.writeFileSync(temp, JSON.stringify(doc, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, file)
  return doc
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
  const clean = String(base || '').trim() || 'asset'
  if (!used.has(clean)) return clean
  let n = 2
  while (used.has(clean + '-' + n)) n += 1
  return clean + '-' + n
}

function findVersionBySha(index, sha) {
  for (const asset of index.assets || []) {
    for (const version of asset.versions || []) {
      if (version.sha256 === sha) return { asset, version: Number(version.version) || 1 }
    }
  }
  return null
}

function readBytes(abs) {
  if (!fs.existsSync(abs)) throw new Error('找不到文件：' + abs)
  return fs.readFileSync(abs)
}

function validateStatus(status) {
  const value = String(status || '').trim()
  if (value === '') return ''
  if (!ASSET_STATUS.includes(value)) throw new Error('无效资产状态：' + value + '（可用 draft/approved/deprecated）')
  return value
}

function normalizeTags(tags) {
  if (tags === undefined) return undefined
  if (!Array.isArray(tags)) throw new Error('tags 必须是数组')
  return tags.map((tag) => String(tag || '').trim()).filter(Boolean)
}

/**
 * 把文件导入资产池（sha256 去重；已有同内容直接复用）。
 * @returns {{asset:object, version:object, created:boolean}}
 */
export function importAsset(workspaceDir, srcPath, opts = {}) {
  const abs = path.resolve(String(srcPath || ''))
  const ext = (path.extname(abs) || '.png').toLowerCase()
  const audio = AUDIO_EXT.has(ext)
  const video = VIDEO_EXT.has(ext)
  const font = FONT_EXT.has(ext)
  if (!ASSET_EXT.has(ext) && !audio && !video && !font) throw new Error('不支持的资产格式：' + ext)
  const bytes = readBytes(abs)
  if (font && !fontBytesValid(bytes)) throw new Error('字体文件不是有效的 TTF/OTF：' + path.basename(abs))
  const sha = createHash('sha256').update(bytes).digest('hex')
  const index = readAssetIndex(workspaceDir)
  const hit = findVersionBySha(index, sha)
  if (hit && opts.forceNew !== true) {
    return { asset: hit.asset, version: (hit.asset.versions || []).find((v) => Number(v.version) === hit.version), created: false }
  }
  const id = opts.id || nextAssetId(index)
  const versionNumber = 1
  const fileRel = 'assets/' + id + '/v' + versionNumber + ext
  const facts = audio ? probeAudioFile(abs) : video ? probeVideoFile(abs) : null
  const size = audio || video || font ? null : imageSizeFile(abs)
  const name = opts.name === undefined ? path.basename(abs) : String(opts.name || '')
  const alias = opts.alias === null || opts.alias === '' ? '' : uniqueAlias(opts.alias || (name || path.basename(abs)).replace(/\.[^.]+$/, ''), index.assets)
  const now = nowIso()
  const baseSource = opts.source && typeof opts.source === 'object' ? opts.source : { kind: 'import' }
  const workbench = describeWorkbenchPath(workspaceDir, abs)
  const source = workbench ? { ...baseSource, workbench } : baseSource
  const version = {
    version: versionNumber,
    file: fileRel,
    sha256: sha,
    w: video ? facts.w : size ? size.w : null,
    h: video ? facts.h : size ? size.h : null,
    ...(facts || {}),
    createdAt: now,
    source,
  }
  const asset = {
    id,
    assetType: audio ? 'audio' : video ? 'video' : font ? 'font' : String(opts.assetType || 'image'),
    alias,
    name,
    role: String(opts.role || (audio ? 'audio' : video ? 'video' : font ? 'font' : 'ref')),
    tags: normalizeTags(opts.tags) || [],
    status: validateStatus(opts.status) || 'draft',
    currentVersion: versionNumber,
    source,
    versions: [version],
    notes: String(opts.notes || ''),
    createdAt: now,
    updatedAt: now,
  }
  const target = path.join(workspaceDir, fileRel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, bytes)
  fs.writeFileSync(path.join(assetDir(workspaceDir, id), 'asset.json'), JSON.stringify(asset, null, 2) + '\n', 'utf8')
  index.assets = (index.assets || []).concat([asset])
  index.nextId = Number(id.replace(/^as-/, '')) + 1
  writeAssetIndex(workspaceDir, index)
  return { asset, version, created: true }
}

/** 把某任务的某一层登记为资产（只复制图片字节，不带 bbox/trim）。 */
export function registerAssetFromLayer(workspaceDir, taskId, resultId, indexNumber, opts = {}) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const task = (manifest.tasks || []).find((item) => item.id === taskId)
  if (!task) throw new Error('没有这个任务：' + taskId)
  const stage = (task.stages || []).find((item) => item.id === 'layers')
  const result = stage && (stage.results || []).find((item) => item.id === resultId)
  if (!result) throw new Error('任务里没有这一轮：' + resultId)
  const index = Number(indexNumber)
  const layer = (result.layers || []).find((item) => Number(item.index) === index)
  if (!layer) throw new Error('轮次里没有这一层：' + resultId + '#' + indexNumber)
  const rel = String(layer.path || '')
  const abs = path.isAbsolute(rel)
    ? rel
    : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, result.dir || '', rel))
  const name = opts.name === undefined ? String(layer.name || resultId + '#' + indexNumber) : String(opts.name || '')
  const source = { taskId, resultId, index, kind: 'layer' }
  // B-25：同一来源被本地编辑后重新确认 → 追加版本，不新建重复资产。
  // 旧版本（sha/文件）原样保留；只有显式 forceNew 或找不到同 source 才走新建。
  if (opts.forceNew !== true) {
    const indexDoc = readAssetIndex(workspaceDir)
    const sameSource = (indexDoc.assets || []).find((asset) => (asset.versions || []).some((version) => {
      const src = version && version.source
      return src && src.taskId === taskId && src.resultId === resultId && Number(src.index) === index
    }))
    if (sameSource) {
      try {
        return addAssetVersion(workspaceDir, sameSource.id, abs, {
          source,
          ...(opts.notes === undefined ? {} : { notes: opts.notes }),
        })
      } catch (failure) {
        // 新内容若已是别处的资产，沿用原来的全局 sha 去重含义，不把同一文件复制成第二份。
        if (!/该文件已是资产/.test(String((failure && failure.message) || failure))) throw failure
        return importAsset(workspaceDir, abs, { name, source })
      }
    }
  }
  return importAsset(workspaceDir, abs, {
    alias: opts.alias,
    name,
    role: opts.role || layer.group || 'ref',
    tags: opts.tags,
    status: opts.status,
    notes: opts.notes,
    forceNew: opts.forceNew,
    source,
  })
}

/** 给已有资产追加一个版本（旧版本文件保留）。 */
export function addAssetVersion(workspaceDir, assetId, srcPath, opts = {}) {
  const index = readAssetIndex(workspaceDir)
  const asset = (index.assets || []).find((item) => item.id === assetId)
  if (!asset) throw new Error('没有这个资产：' + assetId)
  if ((asset.assetType || 'image') === 'sprite') throw new Error('精灵资产版本不能追加单张图片；请导入规范精灵包')
  const abs = path.resolve(String(srcPath || ''))
  const ext = (path.extname(abs) || '.png').toLowerCase()
  const audio = AUDIO_EXT.has(ext)
  const video = VIDEO_EXT.has(ext)
  const font = FONT_EXT.has(ext)
  if (!ASSET_EXT.has(ext) && !audio && !video && !font) throw new Error('不支持的资产格式：' + ext)
  const kind = String(asset.assetType || 'image')
  if (audio !== (kind === 'audio') || video !== (kind === 'video') || font !== (kind === 'font')) throw new Error('资产类型不匹配：' + assetId + ' 是 ' + kind + '，不能追加 ' + (audio ? '音频' : video ? '视频' : font ? '字体' : '图片'))
  const bytes = readBytes(abs)
  if (font && !fontBytesValid(bytes)) throw new Error('字体文件不是有效的 TTF/OTF：' + path.basename(abs))
  const sha = createHash('sha256').update(bytes).digest('hex')
  const existing = (asset.versions || []).find((version) => version.sha256 === sha)
  if (existing) return { asset, version: existing, created: false }
  const other = findVersionBySha(index, sha)
  if (other && other.asset.id !== assetId) throw new Error('该文件已是资产 ' + other.asset.id + '（sha256 相同）')
  const versionNumber = (asset.versions || []).reduce((max, version) => Math.max(max, Number(version.version) || 0), 0) + 1
  const fileRel = 'assets/' + asset.id + '/v' + versionNumber + ext
  const facts = audio ? probeAudioFile(abs) : video ? probeVideoFile(abs) : null
  const size = audio || video || font ? null : imageSizeFile(abs)
  const version = {
    version: versionNumber,
    file: fileRel,
    sha256: sha,
    w: video ? facts.w : size ? size.w : null,
    h: video ? facts.h : size ? size.h : null,
    ...(facts || {}),
    createdAt: nowIso(),
    source: opts.source && typeof opts.source === 'object' ? opts.source : { kind: 'version' },
  }
  const target = path.join(workspaceDir, fileRel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, bytes)
  asset.versions = (asset.versions || []).concat([version])
  asset.currentVersion = versionNumber
  asset.updatedAt = nowIso()
  if (opts.notes !== undefined) asset.notes = String(opts.notes || '')
  fs.writeFileSync(path.join(assetDir(workspaceDir, asset.id), 'asset.json'), JSON.stringify(asset, null, 2) + '\n', 'utf8')
  index.assets = index.assets.map((item) => (item.id === asset.id ? asset : item))
  writeAssetIndex(workspaceDir, index)
  return { asset, version, created: true }
}

function compactAsset(asset) {
  const current = (asset.versions || []).find((version) => Number(version.version) === Number(asset.currentVersion)) || (asset.versions || [])[asset.versions.length - 1] || {}
  const assetType = asset.assetType || 'image'
  return {
    id: asset.id,
    assetType,
    alias: asset.alias,
    name: asset.name,
    role: asset.role,
    status: asset.status,
    tags: asset.tags || [],
    currentVersion: asset.currentVersion,
    version: current.version,
    w: current.w,
    h: current.h,
    sha256: current.sha256 || current.digest || '',
    file: current.file || '',
    ...(assetType === 'sprite' ? {
      frameCount: Array.isArray(current.frames) ? current.frames.length : 0,
      fps: current.fps,
      loop: current.loop,
      digest: current.digest || '',
    } : {}),
    ...(assetType === 'audio' ? {
      durationMs: current.durationMs, sampleRate: current.sampleRate, channels: current.channels,
      codec: current.codec || '', container: current.container || '', bitRate: current.bitRate || null, mime: current.mime || '',
    } : {}),
    ...(assetType === 'video' ? {
      durationMs: current.durationMs, fps: current.fps, fpsRational: current.fpsRational || '', frameCount: current.frameCount,
      rotation: current.rotation || 0, codec: current.codec || '', audioCodec: current.audioCodec || '', hasAudio: Boolean(current.hasAudio),
      container: current.container || '', bitRate: current.bitRate || null, mime: current.mime || '',
    } : {}),
    source: asset.source || null,
    updatedAt: asset.updatedAt,
  }
}

export function listAssets(workspaceDir, filter = {}) {
  const index = readAssetIndex(workspaceDir)
  const query = String(filter.query || '').trim().toLowerCase()
  const status = String(filter.status || '').trim()
  // 默认只回在用资产；弃用资产是「回收站」，必须显式 status='deprecated'（或内部 includeDeprecated）。
  const includeDeprecated = filter.includeDeprecated === true || status === 'deprecated'
  const role = String(filter.role || '').trim()
  const tag = String(filter.tag || '').trim()
  const assetType = String(filter.assetType || '').trim()
  const assets = (index.assets || []).filter((asset) => {
    const type = asset.assetType || 'image'
    if (assetType && type !== assetType) return false
    if (!filter.includeFrames && !assetType && type === 'frame') return false
    if (!includeDeprecated && asset.status === 'deprecated') return false
    if (status && asset.status !== status) return false
    if (role && asset.role !== role) return false
    if (tag && !(asset.tags || []).includes(tag)) return false
    if (query !== '') {
      const hay = [asset.id, asset.alias, asset.name, asset.role, ...(asset.tags || [])].join(' ').toLowerCase()
      if (!hay.includes(query)) return false
    }
    return true
  }).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  return assets
}

export function getAsset(workspaceDir, assetId) {
  const index = readAssetIndex(workspaceDir)
  const asset = (index.assets || []).find((item) => item.id === assetId)
  if (!asset) throw new Error('没有这个资产：' + assetId)
  const manifest = readManifest(workspaceDir)
  const usedBy = []
  for (const task of (manifest && manifest.tasks) || []) {
    for (const input of task.inputs || []) {
      if (input.assetId === assetId && !input.removedAt) usedBy.push({ taskId: task.id, inputId: input.id, version: input.assetVersion })
    }
  }
  return { asset, usedBy, versions: asset.versions || [] }
}

export function updateAsset(workspaceDir, assetId, patch = {}) {
  const index = readAssetIndex(workspaceDir)
  const asset = (index.assets || []).find((item) => item.id === assetId)
  if (!asset) throw new Error('没有这个资产：' + assetId)
  const next = { ...asset }
  if (patch.alias !== undefined) {
    const alias = String(patch.alias || '').trim()
    if (alias !== '' && (index.assets || []).some((item) => item.id !== assetId && item.alias === alias)) throw new Error('alias 已存在：' + alias)
    next.alias = alias
  }
  if (patch.name !== undefined) next.name = String(patch.name || '')
  if (patch.role !== undefined) next.role = String(patch.role || 'ref')
  if (patch.tags !== undefined) next.tags = normalizeTags(patch.tags)
  if (patch.status !== undefined) {
    const currentStatus = next.status || 'draft'
    const nextStatus = validateStatus(patch.status) || currentStatus
    if (nextStatus !== currentStatus && !(ASSET_STATUS_TRANSITIONS[currentStatus] || []).includes(nextStatus)) {
      throw new Error('资产状态不能从 ' + currentStatus + ' 改为 ' + nextStatus + '；可用转换：' + ((ASSET_STATUS_TRANSITIONS[currentStatus] || []).join(' / ') || '无'))
    }
    if (nextStatus === 'deprecated' && currentStatus !== 'deprecated') {
      const refs = sceneMaterialAssetUsers(workspaceDir, assetId)
      if (refs.length) {
        const users = [...new Set(refs.map((ref) => ref.materialId + '@v' + ref.materialVersion + '（' + ref.materialName + '）'))].join('、')
        throw new Error('资产 ' + assetId + ' 正被导演台素材引用，不能移入回收站或弃用：' + users + '。先 scene_material deprecate 相关素材，再弃用资产')
      }
    }
    next.status = nextStatus
  }
  if (patch.notes !== undefined) next.notes = String(patch.notes || '')
  next.updatedAt = nowIso()
  index.assets = (index.assets || []).map((item) => (item.id === assetId ? next : item))
  writeAssetIndex(workspaceDir, index)
  fs.writeFileSync(path.join(assetDir(workspaceDir, assetId), 'asset.json'), JSON.stringify(next, null, 2) + '\n', 'utf8')
  return next
}

export function archiveAsset(workspaceDir, assetId) {
  return updateAsset(workspaceDir, assetId, { status: 'deprecated' })
}

export function compactAssetForList(asset) {
  return compactAsset(asset)
}
