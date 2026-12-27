/**
 * 资产 Collection（组）—— B-78 / 5.41.20
 *
 * Workspace 级、显式命名的资产包；成员 pin 到 assetId@assetVersion。
 * 同一资产可以进多个 Collection（比如「说话场基准包」「当前成片用」）。
 * Collection 不改资产本身；「当前用」只由它明确的成员关系表达，不靠 approved/draft 猜。
 * 数据存 .assetstudio/collections.json（git 管理）。
 */
import fs from 'node:fs'
import path from 'node:path'

import { readAssetIndex } from '../core/assets.js'
import { nowIso } from '../core/workspace/shared.js'

export const ASSET_COLLECTION_STATUSES = ['active', 'reference', 'deprecated']

function collectionsFile(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'collections.json')
}

function readDoc(workspaceDir) {
  const file = collectionsFile(workspaceDir)
  if (!fs.existsSync(file)) return { schemaVersion: 1, nextId: 1, collections: [] }
  let parsed
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (failure) { throw new Error('collections.json 内容不是有效 JSON：' + String((failure && failure.message) || failure)) }
  return {
    schemaVersion: Number(parsed && parsed.schemaVersion) || 1,
    nextId: Math.max(1, Number(parsed && parsed.nextId) || 1),
    collections: Array.isArray(parsed && parsed.collections) ? parsed.collections : [],
  }
}

function writeDoc(workspaceDir, doc) {
  const file = collectionsFile(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ schemaVersion: 1, ...doc, collections: doc.collections || [] }, null, 2) + '\n', 'utf8')
}

function cleanName(value, max = 160) {
  return String(value === undefined || value === null ? '' : value).trim().slice(0, max)
}

function cleanNote(value, max = 1000) {
  return String(value === undefined || value === null ? '' : value).trim().slice(0, max)
}

function checkStatus(value, fallback = 'active') {
  const status = String(value || fallback).trim()
  if (!ASSET_COLLECTION_STATUSES.includes(status)) throw new Error('Collection status 只能是 ' + ASSET_COLLECTION_STATUSES.join(' / ') + '：' + status)
  return status
}

function checkId(value) {
  const id = String(value || '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(id)) throw new Error('collectionId 只能是 1–80 位字母数字或 _ . -，且字母数字开头：' + id)
  return id
}

function nextCollectionId(doc) {
  let n = Number(doc.nextId) || 1
  const used = new Set((doc.collections || []).map((row) => String(row.collectionId)))
  let id = 'col-' + String(n).padStart(4, '0')
  while (used.has(id)) { n += 1; id = 'col-' + String(n).padStart(4, '0') }
  return { id, nextId: n + 1 }
}

function indexOfRef(doc, ref) {
  const needle = String(ref || '').trim()
  if (needle === '') throw new Error('需要 collection（collectionId 或 name）')
  let index = doc.collections.findIndex((row) => String(row.collectionId) === needle)
  if (index < 0) index = doc.collections.findIndex((row) => String(row.name || '').trim() === needle)
  if (index < 0) index = doc.collections.findIndex((row) => String(row.name || '').trim().toLowerCase() === needle.toLowerCase())
  if (index < 0) throw new Error('没有这个 Collection：' + needle + '（先用 asset_collection action:"list" 看）')
  return index
}

function resolveOneAsset(index, assetId, assetVersion) {
  const id = String(assetId || '').trim()
  if (!id) throw new Error('Collection item 需要 assetId')
  const asset = (index.assets || []).find((row) => String(row.id) === id)
  if (!asset) throw new Error('Collection 引用的资产不存在：' + id)
  const wanted = assetVersion === undefined || assetVersion === null || assetVersion === '' ? Number(asset.currentVersion) : Number(assetVersion)
  const version = (asset.versions || []).find((row) => Number(row.version) === wanted)
  if (!Number.isFinite(wanted) || !version) throw new Error('Collection 引用的资产版本不存在：' + id + '@v' + String(assetVersion))
  return { asset, version: wanted }
}

function normalizeItems(workspaceDir, items) {
  if (items === undefined || items === null) return []
  if (!Array.isArray(items)) throw new Error('Collection items 必须是数组（字符串 assetId 或 {assetId,assetVersion?,note?}）')
  const index = readAssetIndex(workspaceDir)
  const out = []
  const seen = new Set()
  for (const raw of items) {
    const input = typeof raw === 'string' ? { assetId: raw } : (raw && typeof raw === 'object' ? raw : {})
    const ref = String(input.assetId || '').trim()
    const match = /^(as-\d+)@v(\d+)$/.exec(ref)
    const assetId = match ? match[1] : ref
    const specifiedVersion = input.assetVersion !== undefined ? input.assetVersion : (match ? Number(match[2]) : undefined)
    const resolved = resolveOneAsset(index, assetId, specifiedVersion)
    if (seen.has(resolved.asset.id)) throw new Error('Collection items 中同一 assetId 重复：' + resolved.asset.id)
    seen.add(resolved.asset.id)
    out.push({ assetId: resolved.asset.id, assetVersion: resolved.version, ...(cleanNote(input.note, 300) ? { note: cleanNote(input.note, 300) } : {}) })
  }
  return out
}

function viewOf(workspaceDir, row) {
  const index = readAssetIndex(workspaceDir)
  const items = (row.items || []).map((item) => {
    const asset = (index.assets || []).find((entry) => String(entry.id) === String(item.assetId)) || null
    const version = asset && (asset.versions || []).find((entry) => Number(entry.version) === Number(item.assetVersion))
    return {
      ...item,
      assetType: asset ? asset.assetType || 'image' : '',
      alias: asset ? String(asset.alias || '') : '',
      name: asset ? String(asset.name || '') : '',
      exists: Boolean(asset), versionExists: Boolean(version),
      currentVersion: asset ? Number(asset.currentVersion) || 0 : 0,
      versionOutdated: Boolean(asset && Number(asset.currentVersion) !== Number(item.assetVersion)),
      ...(version ? { w: version.w || null, h: version.h || null, sha256: version.sha256 || '', file: version.file || '' } : {}),
    }
  })
  const warnings = []
  for (const item of items) {
    if (!item.exists) warnings.push('资产不存在：' + item.assetId)
    else if (!item.versionExists) warnings.push('资产版本不存在：' + item.assetId + '@v' + item.assetVersion)
  }
  return { ...row, items, itemCount: items.length, warnings }
}

/** 读全部 collection（含成员 existence 标记/warnings）；可按 status/query 过滤。 */
export function listAssetCollections(workspaceDir, filter = {}) {
  const doc = readDoc(workspaceDir)
  let rows = doc.collections
  const status = String(filter.status || '').trim()
  if (status) rows = rows.filter((row) => String(row.status || 'active') === status)
  const query = String(filter.query || '').trim().toLowerCase()
  if (query) rows = rows.filter((row) => [row.collectionId, row.name, row.note].join(' ').toLowerCase().includes(query))
  return rows.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).map((row) => viewOf(workspaceDir, row))
}

export function getAssetCollection(workspaceDir, ref) {
  const doc = readDoc(workspaceDir)
  return viewOf(workspaceDir, doc.collections[indexOfRef(doc, ref)])
}

export function createAssetCollection({ workspaceDir, collectionId, name, note, status, items, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const finalName = cleanName(name, 160)
  if (finalName === '') throw new Error('asset_collection create 需要非空 name')
  const duplicate = doc.collections.find((row) => String(row.name || '').trim().toLowerCase() === finalName.toLowerCase())
  if (duplicate) throw new Error('Collection name 已存在：' + finalName + '（' + duplicate.collectionId + '）')
  let id
  if (collectionId !== undefined && collectionId !== null && String(collectionId).trim() !== '') {
    id = checkId(collectionId)
    if (doc.collections.some((row) => String(row.collectionId) === id)) throw new Error('collectionId 已存在：' + id)
  } else {
    const next = nextCollectionId(doc); id = next.id; doc.nextId = next.nextId
  }
  const at = nowIso()
  const row = {
    collectionId: id, name: finalName, note: cleanNote(note), status: checkStatus(status),
    items: normalizeItems(workspaceDir, items), createdAt: at, createdBy: String(by || 'agent'), updatedAt: at,
  }
  doc.collections.push(row)
  writeDoc(workspaceDir, doc)
  return viewOf(workspaceDir, row)
}

export function updateAssetCollection({ workspaceDir, collection, patch = {} }) {
  const doc = readDoc(workspaceDir)
  const index = indexOfRef(doc, collection)
  const row = { ...doc.collections[index] }
  if (patch.name !== undefined) {
    const name = cleanName(patch.name, 160)
    if (name === '') throw new Error('Collection name 不能为空')
    if (doc.collections.some((other, i) => i !== index && String(other.name || '').trim().toLowerCase() === name.toLowerCase())) throw new Error('Collection name 已存在：' + name)
    row.name = name
  }
  if (patch.note !== undefined) row.note = cleanNote(patch.note)
  if (patch.status !== undefined) row.status = checkStatus(patch.status, row.status)
  row.updatedAt = nowIso()
  doc.collections[index] = row
  writeDoc(workspaceDir, doc)
  return viewOf(workspaceDir, row)
}

export function addAssetCollectionItems({ workspaceDir, collection, items }) {
  const doc = readDoc(workspaceDir)
  const index = indexOfRef(doc, collection)
  const additions = normalizeItems(workspaceDir, items)
  const row = { ...doc.collections[index], items: (doc.collections[index].items || []).slice() }
  for (const addition of additions) {
    const at = row.items.findIndex((item) => String(item.assetId) === addition.assetId)
    if (at >= 0) row.items[at] = { ...row.items[at], ...addition }
    else row.items.push(addition)
  }
  row.updatedAt = nowIso()
  doc.collections[index] = row
  writeDoc(workspaceDir, doc)
  return viewOf(workspaceDir, row)
}

export function removeAssetCollectionItems({ workspaceDir, collection, assetIds }) {
  const doc = readDoc(workspaceDir)
  const index = indexOfRef(doc, collection)
  const remove = new Set((Array.isArray(assetIds) ? assetIds : []).map((id) => {
    const text = String(id || '').trim()
    const match = /^(as-\d+)@v\d+$/.exec(text)
    return match ? match[1] : text
  }).filter(Boolean))
  if (remove.size === 0) throw new Error('asset_collection remove_items 需要 assetIds: string[]')
  const row = { ...doc.collections[index], items: (doc.collections[index].items || []).filter((item) => !remove.has(String(item.assetId))) }
  row.updatedAt = nowIso()
  doc.collections[index] = row
  writeDoc(workspaceDir, doc)
  return viewOf(workspaceDir, row)
}

export function deleteAssetCollection({ workspaceDir, collection }) {
  const doc = readDoc(workspaceDir)
  const index = indexOfRef(doc, collection)
  const removed = doc.collections[index]
  doc.collections.splice(index, 1)
  writeDoc(workspaceDir, doc)
  return { deleted: true, collectionId: removed.collectionId, name: removed.name }
}
