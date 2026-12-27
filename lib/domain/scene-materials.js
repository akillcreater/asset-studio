/**
 * 导演台素材库（B-82 / v0：纯代码素材）。
 *
 * workspace 文件：.assetstudio/scene-materials.json
 * - material：唯一 materialId / 版本快照 / draft|approved|deprecated / groupIds / tags
 * - 素材库分类组：命名群组（多对多），与 scene.groups 无关
 * - v0 只收 codeLayers（代码快照 + 相对 startFrame / durationFrames / params），不引用资产
 * - 使用条件：requirements.canvas 精确匹配；引入 = 在场景复制代码到新 layer 文件（pin materialId@version）
 *
 * 引入不改变 scene.durationFrames，也不裁剪素材；超界只报 overflowFrames，留给后续状态检查提示。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { getTask } from '../core/workspace.js'
import { getAsset, readAssetIndex } from '../core/assets.js'
import { nowIso } from '../core/workspace/shared.js'
import { applySceneOps, normalizeScene, sceneTaskView } from './scene-deliverable.js'
import { evaluateClipMotionFrames } from './scene-motion.js'

export const SCENE_MATERIAL_STATUSES = ['draft', 'approved', 'deprecated']

export function sceneMaterialsFile(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'scene-materials.json')
}

function emptyDoc() {
  return { schemaVersion: 1, nextMaterial: 1, nextGroup: 1, updatedAt: '', materials: [], groups: [] }
}

function readDoc(workspaceDir) {
  const file = sceneMaterialsFile(workspaceDir)
  if (!fs.existsSync(file)) return emptyDoc()
  let raw
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (failure) { throw new Error('scene-materials.json 不是有效 JSON：' + String((failure && failure.message) || failure)) }
  const doc = emptyDoc()
  doc.materials = Array.isArray(raw.materials) ? raw.materials.filter((item) => item && typeof item === 'object' && item.materialId) : []
  doc.groups = Array.isArray(raw.groups) ? raw.groups.filter((item) => item && typeof item === 'object' && item.groupId) : []
  let maxMaterial = 0
  for (const item of doc.materials) {
    const m = /^sm-(\d+)$/.exec(String(item.materialId || ''))
    if (m) maxMaterial = Math.max(maxMaterial, Number(m[1]))
  }
  let maxGroup = 0
  for (const item of doc.groups) {
    const m = /^mg-(\d+)$/.exec(String(item.groupId || ''))
    if (m) maxGroup = Math.max(maxGroup, Number(m[1]))
  }
  doc.nextMaterial = Math.max(Number(raw.nextMaterial) || 1, maxMaterial + 1)
  doc.nextGroup = Math.max(Number(raw.nextGroup) || 1, maxGroup + 1)
  doc.updatedAt = String(raw.updatedAt || '')
  return doc
}

function writeDoc(workspaceDir, doc) {
  const file = sceneMaterialsFile(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n', 'utf8')
}

function clone(value) { return JSON.parse(JSON.stringify(value)) }
function clean(value, max = 500) { return String(value === undefined || value === null ? '' : value).trim().slice(0, max) }
function sha256(text) { return createHash('sha256').update(String(text), 'utf8').digest('hex') }

function validName(value) {
  const name = clean(value, 120)
  if (!name) throw new Error('素材 name 不能为空')
  return name
}

function normalizeTags(value) {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('tags 必须是字符串数组')
  const out = []
  for (const raw of value) {
    const tag = clean(raw, 40)
    if (!tag) continue
    if (!out.some((item) => item.toLowerCase() === tag.toLowerCase())) out.push(tag)
  }
  if (out.length > 24) throw new Error('tags 最多 24 个')
  return out
}

function normalizeGroupIds(doc, value) {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('groupIds 必须是 groupId 数组')
  const out = []
  for (const raw of value) {
    const id = String(raw || '').trim()
    if (!id) continue
    if (!doc.groups.some((group) => group.groupId === id)) throw new Error('素材群组不存在：' + id + '（先 scene_material_group list/create）')
    if (!out.includes(id)) out.push(id)
  }
  if (out.length > 32) throw new Error('groupIds 最多 32 个')
  return out
}

function findMaterial(doc, materialId) {
  const id = String(materialId || '').trim()
  if (!id) throw new Error('需要 materialId（如 sm-0001）')
  let found = doc.materials.find((item) => String(item.materialId) === id)
  if (!found) found = doc.materials.find((item) => String(item.name) === id)
  if (!found) throw new Error('导演台素材不存在：' + id)
  return found
}

function findGroup(doc, ref) {
  const key = String(ref || '').trim()
  if (!key) throw new Error('需要 groupId（如 mg-0001）或群组名')
  let found = doc.groups.find((item) => String(item.groupId) === key)
  if (!found) found = doc.groups.find((item) => String(item.name) === key)
  if (!found) found = doc.groups.find((item) => String(item.name || '').toLowerCase() === key.toLowerCase())
  if (!found) throw new Error('素材群组不存在：' + key)
  return found
}

function findVersion(material, requested) {
  const version = requested === undefined || requested === null || requested === '' ? Number(material.currentVersion) : Number(requested)
  if (!Number.isInteger(version) || version < 1) throw new Error('version 必须是正整数')
  const found = (material.versions || []).find((item) => Number(item.version) === version)
  if (!found) throw new Error('素材版本不存在：' + material.materialId + '@v' + version)
  return found
}

function groupNamesOf(doc, groupIds) {
  const ids = new Set(groupIds || [])
  return doc.groups.filter((group) => ids.has(group.groupId)).map((group) => group.name)
}

export function evaluateSceneMaterialCompatibility(version, task) {
  const reasons = []
  const requirement = version && version.requirements && version.requirements.canvas
  if (requirement) {
    const taskCanvas = task && task.canvas ? task.canvas : {}
    const w = Number(taskCanvas.w) || 0
    const h = Number(taskCanvas.h) || 0
    if (Number(requirement.w) !== w || Number(requirement.h) !== h) {
      reasons.push({
        code: 'material-canvas-mismatch',
        message: '画布不匹配：素材要求 ' + String(requirement.w) + '×' + String(requirement.h) + '，当前场景 ' + w + '×' + h,
        expected: { w: Number(requirement.w), h: Number(requirement.h) }, actual: { w, h },
      })
    }
  }
  return { ok: reasons.length === 0, reasons }
}

function materialBrief(doc, material, task) {
  const version = (material.versions || []).find((item) => Number(item.version) === Number(material.currentVersion)) || null
  const compatibility = task && version ? evaluateSceneMaterialCompatibility(version, task) : null
  return {
    materialId: material.materialId, name: material.name, note: material.note || '',
    tags: material.tags || [], groupIds: material.groupIds || [], groupNames: groupNamesOf(doc, material.groupIds || []),
    kind: version ? (version.kind === 'asset' ? 'asset' : 'code') : 'code', status: material.status, currentVersion: material.currentVersion, versionCount: (material.versions || []).length,
    versionStatus: version ? version.status : '', canvas: version ? version.canvas : null, requirements: version ? version.requirements : null,
    durationFrames: version ? version.durationFrames : 0, itemCount: version && Array.isArray(version.items) ? version.items.length : 0,
    createdAt: material.createdAt || '', updatedAt: material.updatedAt || '',
    compatibility, usable: material.status === 'approved' && Boolean(version && version.status === 'approved') && (!compatibility || compatibility.ok),
  }
}

function dependencyStates(workspaceDir, version) {
  const deps = version && version.requirements && Array.isArray(version.requirements.assets) ? version.requirements.assets : []
  if (!deps.length) return []
  const assets = readAssetIndex(workspaceDir).assets || []
  return deps.map((dep) => {
    const asset = assets.find((item) => String(item.id) === String(dep.assetId)) || null
    const hasVersion = Boolean(asset && (asset.versions || []).some((item) => Number(item.version) === Number(dep.assetVersion)))
    const assetStatus = asset ? String(asset.status || 'draft') : 'missing'
    const state = !asset ? 'missing' : assetStatus === 'deprecated' ? 'deprecated' : assetStatus !== 'approved' ? 'not-approved' : !hasVersion ? 'version-missing' : 'ok'
    return {
      assetId: String(dep.assetId), assetVersion: Number(dep.assetVersion), state, assetStatus,
      name: asset ? String(asset.alias || asset.name || asset.id || '') : '', versionExists: hasVersion,
    }
  })
}

function materialDetail(workspaceDir, doc, material, task, includeCode = true) {
  const brief = materialBrief(doc, material, task)
  const detail = clone(material)
  const current = (material.versions || []).find((item) => Number(item.version) === Number(material.currentVersion)) || null
  if (!includeCode) {
    detail.versions = (detail.versions || []).map((version) => ({
      ...version, items: (version.items || []).map(({ code, ...item }) => ({ ...item, codeChars: String(code || '').length })),
    }))
  }
  return { ...detail, ...brief, ...(current ? { assetDependencies: dependencyStates(workspaceDir, current) } : {}) }
}

export function listSceneMaterials(workspaceDir, filters = {}) {
  const doc = readDoc(workspaceDir)
  const task = filters.taskId ? getTask(workspaceDir, String(filters.taskId)) : null
  if (task && task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
  let groupId = ''
  if (filters.groupId) groupId = findGroup(doc, filters.groupId).groupId
  const query = clean(filters.query, 200).toLowerCase()
  const tag = clean(filters.tag, 80).toLowerCase()
  const status = clean(filters.status, 20)
  const rows = []
  for (const material of doc.materials) {
    if (status && material.status !== status) continue
    if (groupId && !(material.groupIds || []).includes(groupId)) continue
    if (tag && !(material.tags || []).some((item) => String(item).toLowerCase() === tag)) continue
    if (query) {
      const hay = [material.materialId, material.name, material.note || '', ...(material.tags || []), ...groupNamesOf(doc, material.groupIds || [])].join('\n').toLowerCase()
      if (!hay.includes(query)) continue
    }
    rows.push(materialBrief(doc, material, task))
  }
  rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || String(a.materialId).localeCompare(String(b.materialId)))
  return rows
}

export function getSceneMaterial(workspaceDir, ref, opts = {}) {
  const doc = readDoc(workspaceDir)
  const task = opts.taskId ? getTask(workspaceDir, String(opts.taskId)) : null
  if (task && task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
  const material = findMaterial(doc, ref)
  return materialDetail(workspaceDir, doc, material, task, opts.includeCode !== false)
}

function snapshotFromTask(workspaceDir, taskId, layerIds) {
  const task = getTask(workspaceDir, String(taskId || ''))
  if (!task || task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + String(taskId || ''))
  const view = sceneTaskView(task, workspaceDir)
  const all = Array.isArray(view.codeLayers) ? view.codeLayers : []
  let chosen
  if (layerIds === undefined || layerIds === null) chosen = all.slice()
  else {
    if (!Array.isArray(layerIds) || layerIds.length === 0) throw new Error('layerIds 必须是非空数组（省略 = 该场景全部代码层）')
    if (new Set(layerIds.map(String)).size !== layerIds.length) throw new Error('layerIds 不能重复')
    chosen = layerIds.map((id) => {
      const found = all.find((layer) => String(layer.layerId) === String(id))
      if (!found) throw new Error('代码层不存在：' + String(id))
      return found
    })
  }
  if (chosen.length === 0) throw new Error('该场景没有代码层，不能创建纯代码素材')
  if (chosen.length > 32) throw new Error('单个纯代码素材最多 32 个代码层')
  let bytes = 0
  for (const layer of chosen) {
    const problems = Array.isArray(layer.problems) ? layer.problems : []
    if (problems.length) throw new Error('代码层 ' + layer.layerId + ' 有 problems，不能存为素材：' + problems.join('；'))
    if (!String(layer.code || '').trim()) throw new Error('代码层 ' + layer.layerId + ' 源码为空')
    bytes += Buffer.byteLength(String(layer.code), 'utf8')
  }
  if (bytes > 512 * 1024) throw new Error('单个纯代码素材源码合计不能超过 512 KB')
  const canvas = { w: Number(task.canvas && task.canvas.w) || Number(view.canvas && view.canvas.w) || 0, h: Number(task.canvas && task.canvas.h) || Number(view.canvas && view.canvas.h) || 0 }
  if (!(canvas.w > 0 && canvas.h > 0)) throw new Error('源场景缺少有效画布尺寸，不能创建素材')
  const originFrame = Math.min(...chosen.map((layer) => Math.max(0, Number(layer.startFrame) || 0)))
  const items = chosen.map((layer, index) => ({
    itemId: 'part-' + (index + 1),
    sourceLayerId: String(layer.layerId),
    startFrame: Math.max(0, (Number(layer.startFrame) || 0) - originFrame),
    durationFrames: Math.max(1, Number(layer.durationFrames) || 1),
    params: clone(layer.params && typeof layer.params === 'object' ? layer.params : {}),
    code: String(layer.code),
  }))
  const durationFrames = Math.max(...items.map((item) => item.startFrame + item.durationFrames))
  return {
    kind: 'code',
    canvas,
    requirements: { canvas: { w: canvas.w, h: canvas.h } },
    durationFrames, items,
    source: { taskId: task.id, sceneRevision: Number(task.scene && task.scene.revision) || 0, fps: Number(view.fps) || Number(task.scene && task.scene.fps) || 24, originFrame },
  }
}

function snapshotAssetFromTask(workspaceDir, taskId, clipIds) {
  const task = getTask(workspaceDir, String(taskId || ''))
  if (!task || task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + String(taskId || ''))
  if (!Array.isArray(clipIds) || clipIds.length === 0) throw new Error('clipIds 必须是非空数组（要存为素材的场景 clip）')
  if (new Set(clipIds.map(String)).size !== clipIds.length) throw new Error('clipIds 不能重复')
  if (clipIds.length > 32) throw new Error('单个素材最多 32 个 clip')
  const scene = normalizeScene(task)
  const all = [
    ...scene.clips.map((clip) => ({ clip, track: 'visual' })),
    ...scene.audioClips.map((clip) => ({ clip, track: 'audio' })),
  ]
  const chosen = clipIds.map((id) => {
    const found = all.find((entry) => String(entry.clip.clipId) === String(id))
    if (!found) throw new Error('场景 clip 不存在：' + String(id))
    return found
  })
  const canvas = { w: Number(task.canvas && task.canvas.w) || 0, h: Number(task.canvas && task.canvas.h) || 0 }
  if (!(canvas.w > 0 && canvas.h > 0)) throw new Error('源场景缺少有效画布尺寸，不能创建素材')
  const originFrame = Math.min(...chosen.map(({ clip }) => Math.max(0, Number(clip.startFrame) || 0)))
  const deps = new Map()
  const items = chosen.map(({ clip, track }, index) => {
    const assetId = String(clip.assetId || '').trim()
    if (!assetId) throw new Error('clip ' + clip.clipId + ' 没有 assetId，不能存为资产型素材')
    const facts = getAsset(workspaceDir, assetId)
    const asset = facts.asset
    const assetVersion = Number(clip.assetVersion) || 0
    if (String(asset.status || 'draft') !== 'approved') throw new Error('只能引用 approved 资产：' + assetId + ' 当前状态 ' + String(asset.status || 'draft') + '（clip ' + clip.clipId + '）')
    if (!(facts.versions || []).some((version) => Number(version.version) === assetVersion)) throw new Error('资产版本不存在：' + assetId + '@v' + assetVersion + '（clip ' + clip.clipId + '）')
    let motion = null
    if (track === 'visual' && clip.motion) {
      const root = path.resolve(workspaceDir)
      const abs = path.resolve(root, String(clip.motion.file || ''))
      if (abs === root || !abs.startsWith(root + path.sep)) throw new Error('clip ' + clip.clipId + ' 的动作脚本文件不在当前工作区内')
      let motionCode = ''
      try { motionCode = fs.readFileSync(abs, 'utf8') } catch (failure) { throw new Error('clip ' + clip.clipId + ' 的动作脚本文件不存在：' + String((failure && failure.message) || failure)) }
      if (!motionCode.trim()) throw new Error('clip ' + clip.clipId + ' 的动作脚本为空')
      if (Buffer.byteLength(motionCode, 'utf8') > 64 * 1024) throw new Error('clip ' + clip.clipId + ' 的动作脚本超过 64 KB')
      try {
        evaluateClipMotionFrames(clip, motionCode, { width: canvas.w, height: canvas.h, fps: Number(task.scene && task.scene.fps) || 24, sceneDurationFrames: Number(task.scene && task.scene.durationFrames) || 0 })
      } catch (failure) { throw new Error('clip ' + clip.clipId + ' 的动作脚本不能存入素材：' + String((failure && failure.message) || failure)) }
      motion = { code: motionCode, params: clone(clip.motion.params || {}) }
    }
    deps.set(assetId + '@' + assetVersion, { assetId, assetVersion })
    const item = {
      itemId: 'part-' + (index + 1), track, sourceClipId: String(clip.clipId),
      assetId, assetVersion, assetType: String(asset.assetType || 'image'),
      startFrame: Math.max(0, (Number(clip.startFrame) || 0) - originFrame),
      durationFrames: Math.max(1, Number(clip.durationFrames) || 1),
      inFrame: Math.max(0, Number(clip.inFrame) || 0),
    }
    if (track === 'audio') {
      item.loop = clip.loop === true
      item.gainDb = Number(clip.gainDb) || 0
    } else {
      item.speed = Number(clip.speed) || 1
      item.loop = clip.loop || 'inherit'
      item.transform = clone(clip.transform || {})
      item.opacity = clip.opacity === undefined ? 1 : Number(clip.opacity)
      item.visible = clip.visible !== false
      item.locked = clip.locked === true
      if (clip.sourceInMs !== undefined) item.sourceInMs = Math.max(0, Number(clip.sourceInMs) || 0)
      if (motion) item.motion = motion
    }
    return item
  })
  const durationFrames = Math.max(...items.map((item) => item.startFrame + item.durationFrames))
  return {
    kind: 'asset', canvas, requirements: { canvas: { w: canvas.w, h: canvas.h }, assets: [...deps.values()] },
    durationFrames, items,
    source: {
      taskId: task.id, sceneRevision: Number(task.scene && task.scene.revision) || 0,
      fps: Number(task.scene && task.scene.fps) || 24, originFrame,
    },
  }
}

function nextVersionNumber(material) {
  return Math.max(0, ...(material.versions || []).map((item) => Number(item.version) || 0)) + 1
}

export function createSceneMaterialFromTask({ workspaceDir, taskId, layerIds, clipIds, name, note, tags, groupIds, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const materialName = validName(name)
  if (clipIds !== undefined && layerIds !== undefined) throw new Error('layerIds 与 clipIds 只能二选一')
  const snapshot = clipIds !== undefined ? snapshotAssetFromTask(workspaceDir, taskId, clipIds) : snapshotFromTask(workspaceDir, taskId, layerIds)
  const now = nowIso()
  const cleanGroupIds = normalizeGroupIds(doc, groupIds)
  const material = {
    materialId: 'sm-' + String(doc.nextMaterial++).padStart(4, '0'), name: materialName,
    note: clean(note, 500), tags: normalizeTags(tags), groupIds: cleanGroupIds,
    status: 'draft', currentVersion: 1, versions: [{
      version: 1, status: 'draft', ...snapshot, createdAt: now, createdBy: clean(by, 80) || 'agent',
      approvedAt: '', approvedBy: '', approveNote: '',
    }],
    createdAt: now, createdBy: clean(by, 80) || 'agent', updatedAt: now, updatedBy: clean(by, 80) || 'agent',
  }
  doc.materials.push(material)
  doc.updatedAt = now
  writeDoc(workspaceDir, doc)
  return materialDetail(workspaceDir, doc, material, null, true)
}

export function updateSceneMaterialMeta({ workspaceDir, materialId, patch = {}, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const material = findMaterial(doc, materialId)
  if (patch.name !== undefined) material.name = validName(patch.name)
  if (patch.note !== undefined) material.note = clean(patch.note, 500)
  if (patch.tags !== undefined) material.tags = normalizeTags(patch.tags)
  if (patch.groupIds !== undefined) material.groupIds = normalizeGroupIds(doc, patch.groupIds)
  material.updatedAt = nowIso(); material.updatedBy = clean(by, 80) || 'agent'; doc.updatedAt = material.updatedAt
  writeDoc(workspaceDir, doc)
  return materialDetail(workspaceDir, doc, material, null, true)
}

export function confirmSceneMaterial({ workspaceDir, materialId, version, note, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const material = findMaterial(doc, materialId)
  if (material.status === 'deprecated') throw new Error('素材已下架，不能确认：' + material.materialId)
  const target = findVersion(material, version)
  if (Number(target.version) !== Number(material.currentVersion)) throw new Error('只能确认当前版本：' + material.materialId + '@v' + material.currentVersion + '（收到 v' + target.version + '）')
  const basis = clean(note, 500)
  if (!basis) throw new Error('confirm 需要 note（确认依据）')
  target.status = 'approved'; target.approvedAt = nowIso(); target.approvedBy = clean(by, 80) || 'agent'; target.approveNote = basis
  material.status = 'approved'; material.updatedAt = target.approvedAt; material.updatedBy = target.approvedBy; doc.updatedAt = target.approvedAt
  writeDoc(workspaceDir, doc)
  return materialDetail(workspaceDir, doc, material, null, true)
}

export function addSceneMaterialVersion({ workspaceDir, materialId, taskId, layerIds, clipIds, note, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const material = findMaterial(doc, materialId)
  if (material.status === 'deprecated') throw new Error('素材已下架，不能发新版本：' + material.materialId)
  const versionNumber = nextVersionNumber(material)
  if (clipIds !== undefined && layerIds !== undefined) throw new Error('layerIds 与 clipIds 只能二选一')
  const snapshot = clipIds !== undefined ? snapshotAssetFromTask(workspaceDir, taskId, clipIds) : snapshotFromTask(workspaceDir, taskId, layerIds)
  const now = nowIso()
  material.versions.push({
    version: versionNumber, status: 'draft', ...snapshot, createdAt: now, createdBy: clean(by, 80) || 'agent',
    approvedAt: '', approvedBy: '', approveNote: '', note: clean(note, 500),
  })
  material.currentVersion = versionNumber; material.status = 'draft'
  material.updatedAt = now; material.updatedBy = clean(by, 80) || 'agent'; doc.updatedAt = now
  writeDoc(workspaceDir, doc)
  return materialDetail(workspaceDir, doc, material, null, true)
}

export function deprecateSceneMaterial({ workspaceDir, materialId, note, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const material = findMaterial(doc, materialId)
  const now = nowIso()
  material.status = 'deprecated'; material.deprecatedAt = now; material.deprecatedBy = clean(by, 80) || 'agent'; material.deprecateNote = clean(note, 500)
  material.updatedAt = now; material.updatedBy = material.deprecatedBy; doc.updatedAt = now
  writeDoc(workspaceDir, doc)
  return materialDetail(workspaceDir, doc, material, null, true)
}

/* ------------------------------- 素材群组（分类） ------------------------------- */

export function listSceneMaterialGroups(workspaceDir) {
  const doc = readDoc(workspaceDir)
  return doc.groups.map((group) => ({
    groupId: group.groupId, name: group.name, note: group.note || '', createdAt: group.createdAt || '', updatedAt: group.updatedAt || '',
    materialCount: doc.materials.filter((material) => (material.groupIds || []).includes(group.groupId)).length,
  })).sort((a, b) => String(a.groupId).localeCompare(String(b.groupId)))
}

export function createSceneMaterialGroup({ workspaceDir, name, note, by = 'agent' }) {
  const doc = readDoc(workspaceDir)
  const cleanName = clean(name, 80)
  if (!cleanName) throw new Error('素材群组 name 不能为空')
  if (doc.groups.some((group) => String(group.name).toLowerCase() === cleanName.toLowerCase())) throw new Error('素材群组名已存在：' + cleanName)
  const now = nowIso()
  const group = { groupId: 'mg-' + String(doc.nextGroup++).padStart(4, '0'), name: cleanName, note: clean(note, 300), createdAt: now, updatedAt: now, createdBy: clean(by, 80) || 'agent' }
  doc.groups.push(group); doc.updatedAt = now
  writeDoc(workspaceDir, doc)
  return group
}

export function updateSceneMaterialGroup({ workspaceDir, group, patch = {} }) {
  const doc = readDoc(workspaceDir)
  const target = findGroup(doc, group)
  if (patch.name !== undefined) {
    const cleanName = clean(patch.name, 80)
    if (!cleanName) throw new Error('素材群组 name 不能为空')
    if (doc.groups.some((item) => item.groupId !== target.groupId && String(item.name).toLowerCase() === cleanName.toLowerCase())) throw new Error('素材群组名已存在：' + cleanName)
    target.name = cleanName
  }
  if (patch.note !== undefined) target.note = clean(patch.note, 300)
  target.updatedAt = nowIso(); doc.updatedAt = target.updatedAt
  writeDoc(workspaceDir, doc)
  return { ...target, materialCount: doc.materials.filter((material) => (material.groupIds || []).includes(target.groupId)).length }
}

export function deleteSceneMaterialGroup({ workspaceDir, group }) {
  const doc = readDoc(workspaceDir)
  const target = findGroup(doc, group)
  doc.groups = doc.groups.filter((item) => item.groupId !== target.groupId)
  const affected = []
  for (const material of doc.materials) {
    if (!(material.groupIds || []).includes(target.groupId)) continue
    material.groupIds = material.groupIds.filter((id) => id !== target.groupId)
    material.updatedAt = nowIso()
    affected.push(material.materialId)
  }
  doc.updatedAt = nowIso()
  writeDoc(workspaceDir, doc)
  return { groupId: target.groupId, name: target.name, affectedMaterialIds: affected }
}

/* --------------------------------- 引入场景 --------------------------------- */

function nextInstanceId(scene) {
  let max = 0
  for (const entry of [...(scene.codeLayers || []), ...(scene.clips || []), ...(scene.audioClips || [])]) {
    const m = /^mi-(\d+)$/.exec(String(entry.material && entry.material.instanceId || ''))
    if (m) max = Math.max(max, Number(m[1]))
  }
  return 'mi-' + String(max + 1).padStart(4, '0')
}

export function findSceneMaterialInsertTarget(workspaceDir, taskId, materialId, version) {
  const task = getTask(workspaceDir, String(taskId || ''))
  if (!task || task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + String(taskId || ''))
  const doc = readDoc(workspaceDir)
  const material = findMaterial(doc, materialId)
  if (material.status !== 'approved') throw new Error('素材未确认或已下架（status=' + material.status + '）：' + material.materialId + '；先 confirm / 看 scene_material list')
  const snapshot = findVersion(material, version)
  if (snapshot.status !== 'approved') throw new Error('素材版本未确认：' + material.materialId + '@v' + snapshot.version)
  const compatibility = evaluateSceneMaterialCompatibility(snapshot, task)
  if (!compatibility.ok) throw new Error('素材使用条件不满足：' + compatibility.reasons.map((item) => item.message).join('；'))
  return { task, doc, material, snapshot }
}

export async function insertSceneMaterial({ workspaceDir, taskId, materialId, version, atFrame = 0, expectedSceneRevision, by = 'agent' }) {
  const { task, material, snapshot } = findSceneMaterialInsertTarget(workspaceDir, taskId, materialId, version)
  const at = Number(atFrame === undefined || atFrame === null ? 0 : atFrame)
  if (!Number.isInteger(at) || at < 0) throw new Error('atFrame 必须是非负整数')
  const scene = normalizeScene(task)
  const instanceId = nextInstanceId(scene)
  const materialRef = { materialId: material.materialId, materialVersion: snapshot.version, instanceId }
  if (snapshot.kind === 'asset') {
    const ops = snapshot.items.map((item) => {
      const op = { op: 'add_clip', assetId: item.assetId, assetVersion: item.assetVersion, startFrame: at + item.startFrame, durationFrames: item.durationFrames, material: { ...materialRef, itemId: item.itemId } }
      if (item.track === 'audio') {
        op.inFrame = item.inFrame; op.loop = item.loop === true; op.gainDb = item.gainDb
      } else {
        op.inFrame = item.inFrame; op.speed = item.speed; op.loop = item.loop
        op.transform = clone(item.transform || {}); op.opacity = item.opacity
        op.visible = item.visible; op.locked = item.locked === true
        if (item.sourceInMs !== undefined) op.sourceInMs = item.sourceInMs
        if (item.motion && item.motion.code) op.motion = { code: item.motion.code, params: clone(item.motion.params || {}) }
      }
      return op
    })
    const result = await applySceneOps({ workspaceDir, task, ops, expectedSceneRevision, by })
    const insertedClipIds = (result.changed || []).filter((line) => line.startsWith('add_clip ')).map((line) => line.slice('add_clip '.length).trim())
    const endFrame = at + Number(snapshot.durationFrames || 0)
    return { ...result, materialId: material.materialId, materialVersion: snapshot.version, materialKind: 'asset', instanceId, atFrame: at, endFrame, insertedClipIds, overflowFrames: Math.max(0, endFrame - Number(scene.durationFrames || 0)), sceneDurationFrames: Number(scene.durationFrames || 0) }
  }
  const ops = snapshot.items.map((item) => ({
    op: 'add_code_layer', code: item.code,
    startFrame: at + item.startFrame, durationFrames: item.durationFrames,
    params: clone(item.params || {}),
    material: { ...materialRef, itemId: item.itemId, codeSha256: sha256(item.code) },
  }))
  const result = await applySceneOps({ workspaceDir, task, ops, expectedSceneRevision, by })
  const insertedLayerIds = (result.changed || []).filter((line) => line.startsWith('add_code_layer ')).map((line) => line.slice('add_code_layer '.length).trim())
  const endFrame = at + Number(snapshot.durationFrames || 0)
  return { ...result, materialId: material.materialId, materialVersion: snapshot.version, instanceId, atFrame: at, endFrame, insertedLayerIds, overflowFrames: Math.max(0, endFrame - Number(scene.durationFrames || 0)), sceneDurationFrames: Number(scene.durationFrames || 0) }
}
