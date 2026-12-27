/**
 * 导演台素材引入的常驻只读状态检查（B-83 / 5.41.27）。
 *
 * 派生 warnings，不写 scene、不进入 digest、不阻断确认；用于告诉智能体/人：
 * 哪些引入已经无效或需要调整（素材缺失/下架、画布条件不匹配、实例层缺失、本地改过源码、超出场景结尾）。
 * 每个实例按 codeLayers[].material.instanceId 或 clips/audioClips[].material.instanceId 聚合；
 * 同实例的多个成员只报一组目标。v1 asset 素材还检查 requirements.assets 的资产状态。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { readAssetIndex } from '../core/assets.js'

function materialsFile(workspaceDir) { return path.join(workspaceDir, '.assetstudio', 'scene-materials.json') }

function readMaterialLibrary(workspaceDir) {
  const file = materialsFile(workspaceDir)
  if (!fs.existsSync(file)) return { ok: true, materials: [], groups: [] }
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    return { ok: true, materials: Array.isArray(raw.materials) ? raw.materials : [], groups: Array.isArray(raw.groups) ? raw.groups : [] }
  } catch (failure) {
    return { ok: false, materials: [], groups: [], error: String((failure && failure.message) || failure) }
  }
}

function codeHash(text) { return createHash('sha256').update(String(text), 'utf8').digest('hex') }

export function computeMaterialWarnings(view, workspaceDir) {
  const layers = Array.isArray(view && view.codeLayers) ? view.codeLayers : []
  const instances = new Map()
  for (const layer of layers) {
    const ref = layer && layer.material
    if (!ref || !ref.instanceId) continue
    let instance = instances.get(ref.instanceId)
    if (!instance) {
      instance = { instanceId: ref.instanceId, materialId: String(ref.materialId || ''), materialVersion: Number(ref.materialVersion) || 0, layers: [] }
      instances.set(ref.instanceId, instance)
    }
    instance.layers.push(layer)
  }
  const assetInstances = new Map()
  for (const [track, list] of [['visual', Array.isArray(view && view.clips) ? view.clips : []], ['audio', Array.isArray(view && view.audioClips) ? view.audioClips : []]]) {
    for (const clip of list) {
      const ref = clip && clip.material
      if (!ref || !ref.instanceId) continue
      let instance = assetInstances.get(ref.instanceId)
      if (!instance) {
        instance = { instanceId: ref.instanceId, materialId: String(ref.materialId || ''), materialVersion: Number(ref.materialVersion) || 0, clips: [] }
        assetInstances.set(ref.instanceId, instance)
      }
      instance.clips.push({ clip, track })
    }
  }
  if (instances.size === 0 && assetInstances.size === 0) return []
  const library = readMaterialLibrary(workspaceDir)
  const warnings = []
  const duration = Number(view && view.durationFrames) || 0
  const canvas = view && view.canvas ? view.canvas : {}
  const byId = new Map(library.materials.map((item) => [String(item.materialId), item]))

  for (const instance of instances.values()) {
    const target = {
      kind: 'materialInstance', instanceId: instance.instanceId, materialId: instance.materialId, materialVersion: instance.materialVersion,
      layerIds: instance.layers.map((layer) => String(layer.layerId)),
    }
    const push = (code, message, suggestedFix, details) => warnings.push({
      code, severity: 'warning', target, message, suggestedFix, ...(details ? { details } : {}),
    })
    const material = byId.get(instance.materialId) || null
    const version = material ? (material.versions || []).find((item) => Number(item.version) === instance.materialVersion) || null : null

    if (!library.ok) push('material-library-unreadable', '素材库索引无法读取：' + library.error, '修复 .assetstudio/scene-materials.json 的 JSON 后可重新读取。')
    else if (!material) push('material-missing', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 在导演台素材库中不存在。', '重新确认素材库文件是否还在；若素材被移走，请换用可用素材或显式移除这些代码层。')
    else if (!version) push('material-version-missing', '引入的素材版本 ' + instance.materialId + '@v' + instance.materialVersion + ' 不存在。', '查看 scene_material get 的版本列表；换用已确认版本，或显式移除这些代码层。')
    else {
      if (material.status === 'deprecated') push('material-deprecated', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 已下架（deprecated）。', '该源码快照仍保留；请换用其他已确认素材，或显式移除这些代码层。')
      else if (version.status !== 'approved') push('material-version-not-approved', '引入的素材版本 ' + instance.materialId + '@v' + instance.materialVersion + ' 当前状态是 ' + String(version.status || '未知') + '（不是 approved）。', '在素材库确认该版本，或换用已确认版本/显式移除这些代码层。')

      const requirement = version.requirements && version.requirements.canvas
      if (requirement) {
        const w = Number(canvas.w) || 0
        const h = Number(canvas.h) || 0
        if (Number(requirement.w) !== w || Number(requirement.h) !== h) {
          push('material-canvas-mismatch', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 要求画布 ' + String(requirement.w) + '×' + String(requirement.h) + '，当前场景画布是 ' + w + '×' + h + '。', '换用匹配当前画布的素材，或显式调整场景画布（task_canvas）后重新确认；不要默认素材仍适用。', { expected: { w: Number(requirement.w), h: Number(requirement.h) }, actual: { w, h } })
        }
      }

      const expectedItems = Array.isArray(version.items) ? version.items : []
      const presentItemIds = new Set(instance.layers.map((layer) => String(layer.material && layer.material.itemId || '')))
      const missingItems = expectedItems.filter((item) => !presentItemIds.has(String(item.itemId))).map((item) => item.itemId)
      if (missingItems.length) push('material-instance-incomplete', '素材实例 ' + instance.instanceId + '（' + instance.materialId + '@v' + instance.materialVersion + '）缺少代码层：' + missingItems.join('、') + '（原来应有 ' + expectedItems.length + ' 个，现在 ' + instance.layers.length + ' 个）。', '重新引入完整素材，或显式移除这个实例其余代码层，避免留下不完整的组合。', { expectedItemIds: expectedItems.map((item) => item.itemId), missingItemIds: missingItems })

      for (const layer of instance.layers) {
        const ref = layer.material || {}
        const item = expectedItems.find((entry) => String(entry.itemId) === String(ref.itemId))
        if (!item) {
          push('material-item-unknown', '代码层 ' + layer.layerId + ' 关联的素材项 ' + String(ref.itemId || '?') + ' 不在 ' + instance.materialId + '@v' + instance.materialVersion + ' 快照中。', '检查 material provenance；重新引入该素材或显式移除该代码层。')
          continue
        }
        const expectedSha = String(ref.codeSha256 || codeHash(item.code))
        if (layer.sha256 && expectedSha !== String(layer.sha256)) {
          push('material-code-modified', '代码层 ' + layer.layerId + '（素材项 ' + String(ref.itemId) + '）的源码已被本地修改，不再是 ' + instance.materialId + '@v' + instance.materialVersion + ' 的原始快照。', '要恢复素材原样可重新 scene_material insert 该版本并替换/移除已修改层；若是有意修改，可保留但需重新确认场景。', { layerId: String(layer.layerId), itemId: String(ref.itemId), expectedSha256: expectedSha, actualSha256: String(layer.sha256) })
        }
      }
    }

    // 越界检查用实际引入的层（而不是素材总时长），因此改过层时长/删除层后也能给出准确事实。
    const endFrame = Math.max(...instance.layers.map((layer) => (Number(layer.startFrame) || 0) + (Number(layer.durationFrames) || 1)))
    if (Number.isFinite(endFrame) && duration > 0 && endFrame > duration) {
      const overflow = endFrame - duration
      const layerIds = instance.layers.map((layer) => layer.layerId).join(',')
      push('material-out-of-range', '素材实例 ' + instance.instanceId + ' 结束于第 ' + (endFrame - 1) + ' 帧（排他 end=' + endFrame + '），场景总长 ' + duration + ' 帧，超出 ' + overflow + ' 帧；当前时长内不会渲染/导出超出部分（场景时长未自动修改、素材未裁剪）。', '明确要让全部显示时，用 scene_apply({taskId, ops:[{op:"set_scene", durationFrames:' + endFrame + '}], expectedSceneRevision:<当前>}) 主动把总时长调到至少 ' + endFrame + ' 帧。', { endFrame, durationFrames: duration, overflowFrames: overflow, requiredDurationFrames: endFrame, layerIds })
    }
  }
  if (assetInstances.size) {
    const assetIndex = readAssetIndex(workspaceDir).assets || []
    for (const instance of assetInstances.values()) {
      const clipList = instance.clips.map((entry) => entry.clip)
      const target = {
        kind: 'materialInstance', instanceId: instance.instanceId, materialId: instance.materialId, materialVersion: instance.materialVersion,
        layerIds: [], clipIds: clipList.map((clip) => String(clip.clipId)),
      }
      const push = (code, message, suggestedFix, details) => warnings.push({
        code, severity: 'warning', target, message, suggestedFix, ...(details ? { details } : {}),
      })
      const material = byId.get(instance.materialId) || null
      const version = material ? (material.versions || []).find((item) => Number(item.version) === instance.materialVersion) || null : null
      if (!library.ok) push('material-library-unreadable', '素材库索引无法读取：' + library.error, '修复 .assetstudio/scene-materials.json 的 JSON 后可重新读取。')
      else if (!material) push('material-missing', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 在导演台素材库中不存在。', '重新确认素材库文件是否还在；若素材被移走，请换用可用素材或显式移除这些 clip。')
      else if (!version) push('material-version-missing', '引入的素材版本 ' + instance.materialId + '@v' + instance.materialVersion + ' 不存在。', '查看 scene_material get 的版本列表；换用已确认版本，或显式移除这些 clip。')
      else {
        if (material.status === 'deprecated') push('material-deprecated', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 已下架（deprecated）。', '该快照仍保留；请换用其他已确认素材，或显式移除这些 clip。')
        else if (version.status !== 'approved') push('material-version-not-approved', '引入的素材版本 ' + instance.materialId + '@v' + instance.materialVersion + ' 当前状态是 ' + String(version.status || '未知') + '（不是 approved）。', '在素材库确认该版本，或换用已确认版本/显式移除这些 clip。')
        const requirement = version.requirements && version.requirements.canvas
        if (requirement) {
          const w = Number(canvas.w) || 0
          const h = Number(canvas.h) || 0
          if (Number(requirement.w) !== w || Number(requirement.h) !== h) {
            push('material-canvas-mismatch', '引入的素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 要求画布 ' + String(requirement.w) + '×' + String(requirement.h) + '，当前场景画布是 ' + w + '×' + h + '。', '换用匹配当前画布的素材，或显式调整场景画布（task_canvas）后重新确认。', { expected: { w: Number(requirement.w), h: Number(requirement.h) }, actual: { w, h } })
          }
        }
        for (const dep of (version.requirements && Array.isArray(version.requirements.assets)) ? version.requirements.assets : []) {
          const asset = assetIndex.find((item) => String(item.id) === String(dep.assetId)) || null
          const depLabel = String(dep.assetId) + '@v' + String(dep.assetVersion)
          if (!asset) push('material-dependency-missing', '素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 依赖的资产 ' + depLabel + ' 不存在。', '恢复该资产，或换用依赖齐全的素材版本；不要假设素材仍可完整复用。', { assetId: String(dep.assetId), assetVersion: Number(dep.assetVersion) })
          else {
            if (asset.status === 'deprecated') push('material-dependency-deprecated', '素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 依赖的资产 ' + depLabel + ' 已弃用。', '恢复资产，或换用依赖有效的素材版本/显式替换这些 clip。', { assetId: String(dep.assetId), assetVersion: Number(dep.assetVersion) })
            else if (asset.status !== 'approved') push('material-dependency-not-approved', '素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 依赖的资产 ' + depLabel + ' 当前是 ' + String(asset.status || 'draft') + '（不是 approved）。', '先确认该资产，或换用依赖有效的素材版本。', { assetId: String(dep.assetId), assetVersion: Number(dep.assetVersion) })
            if (!(asset.versions || []).some((item) => Number(item.version) === Number(dep.assetVersion))) {
              push('material-dependency-version-missing', '素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 依赖的资产版本 ' + depLabel + ' 不存在。', '恢复该资产版本，或换用依赖有效的素材版本。', { assetId: String(dep.assetId), assetVersion: Number(dep.assetVersion) })
            }
          }
        }
        const expectedItems = Array.isArray(version.items) ? version.items : []
        const presentItemIds = new Set(clipList.map((clip) => String(clip.material && clip.material.itemId || '')))
        const missingItems = expectedItems.filter((item) => !presentItemIds.has(String(item.itemId))).map((item) => item.itemId)
        if (missingItems.length) push('material-instance-incomplete', '素材实例 ' + instance.instanceId + '（' + instance.materialId + '@v' + instance.materialVersion + '）缺少 clip：' + missingItems.join('、') + '（原来应有 ' + expectedItems.length + ' 个，现在 ' + clipList.length + ' 个）。', '重新引入完整素材，或显式移除这个实例其余 clip，避免留下不完整的组合。', { expectedItemIds: expectedItems.map((item) => item.itemId), missingItemIds: missingItems })
        for (const { clip, track } of instance.clips) {
          const ref = clip.material || {}
          const item = expectedItems.find((entry) => String(entry.itemId) === String(ref.itemId))
          if (!item) {
            push('material-item-unknown', (track === 'audio' ? '音频 clip ' : '视觉 clip ') + clip.clipId + ' 关联的素材项 ' + String(ref.itemId || '?') + ' 不在 ' + instance.materialId + '@v' + instance.materialVersion + ' 快照中。', '检查 material provenance；重新引入该素材或显式移除该 clip。')
          } else if (String(clip.assetId) !== String(item.assetId) || Number(clip.assetVersion) !== Number(item.assetVersion)) {
            push('material-asset-instance-modified', 'clip ' + clip.clipId + '（素材项 ' + String(ref.itemId) + '）的资产引用已被本地修改：期望 ' + String(item.assetId) + '@v' + String(item.assetVersion) + '，当前 ' + String(clip.assetId) + '@v' + String(clip.assetVersion) + '。', '恢复素材原始 assetId@version，或重新引入该素材；若是有意修改，可保留但需重新确认场景。', { clipId: String(clip.clipId), itemId: String(ref.itemId), expectedAssetId: String(item.assetId), expectedAssetVersion: Number(item.assetVersion), actualAssetId: String(clip.assetId), actualAssetVersion: Number(clip.assetVersion) })
          } else {
            const expectedMotionSha = item.motion && item.motion.code ? codeHash(item.motion.code) : ''
            const actualMotionSha = clip.motion && clip.motion.sha256 ? String(clip.motion.sha256) : ''
            if (expectedMotionSha !== actualMotionSha) {
              push('material-motion-modified', 'clip ' + clip.clipId + '（素材项 ' + String(ref.itemId) + '）的动作脚本与素材 ' + instance.materialId + '@v' + instance.materialVersion + ' 的原始快照不一致' + (actualMotionSha ? '' : '（当前没有动作脚本）') + '。', '重新引入该素材的 motion 快照，或不要修改引用的动作脚本。', { clipId: String(clip.clipId), itemId: String(ref.itemId), expectedSha256: expectedMotionSha, actualSha256: actualMotionSha })
            }
          }
        }
      }
      const endFrame = Math.max(...clipList.map((clip) => (Number(clip.startFrame) || 0) + (Number(clip.durationFrames) || 1)))
      if (Number.isFinite(endFrame) && duration > 0 && endFrame > duration) {
        const overflow = endFrame - duration
        push('material-out-of-range', '素材实例 ' + instance.instanceId + ' 结束于第 ' + (endFrame - 1) + ' 帧（排他 end=' + endFrame + '），场景总长 ' + duration + ' 帧，超出 ' + overflow + ' 帧；当前时长内不会渲染/导出超出部分（场景时长未自动修改、素材未裁剪）。', '明确要让全部显示时，用 scene_apply({taskId, ops:[{op:"set_scene", durationFrames:' + endFrame + '}], expectedSceneRevision:<当前>}) 主动把总时长调到至少 ' + endFrame + ' 帧。', { endFrame, durationFrames: duration, overflowFrames: overflow, requiredDurationFrames: endFrame, clipIds: clipList.map((clip) => String(clip.clipId)).join(',') })
      }
    }
  }
  warnings.sort((a, b) => String(a.target.instanceId).localeCompare(String(b.target.instanceId)) || String(a.code).localeCompare(String(b.code)))
  return warnings
}

export function renderMaterialWarnings(warnings, limit = 8) {
  const list = Array.isArray(warnings) ? warnings : []
  if (!list.length) return ''
  const lines = ['⚠ 素材引入警告 ' + list.length + ' 条（仅警告，不阻断确认）：']
  for (const warning of list.slice(0, limit)) lines.push('  · ' + warning.code + ' · ' + warning.message + (warning.suggestedFix ? ' → ' + warning.suggestedFix : ''))
  if (list.length > limit) lines.push('  … 还有 ' + (list.length - limit) + ' 条；scene_get / scene_status 的 warnings 可看全部')
  return lines.join('\n')
}
