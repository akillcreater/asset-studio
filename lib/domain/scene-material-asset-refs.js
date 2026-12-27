/**
 * 导演台素材库 v1：资产依赖反查（B-110 / P1）。
 *
 * 只读 .assetstudio/scene-materials.json，被 asset lifecycle 用来拒绝
 * “仍有未下架素材引用这个资产”的 deprecated 转换。不依赖 scene 模块，避免循环依赖。
 */
import fs from 'node:fs'
import path from 'node:path'

export function sceneMaterialsFileForRefs(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'scene-materials.json')
}

export function readSceneMaterialAssetRefs(workspaceDir) {
  const file = sceneMaterialsFileForRefs(workspaceDir)
  if (!fs.existsSync(file)) return []
  let raw
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (failure) {
    throw new Error('导演台素材索引无法读取，不能判断资产是否被素材引用：' + String((failure && failure.message) || failure))
  }
  const out = []
  for (const material of Array.isArray(raw.materials) ? raw.materials : []) {
    if (!material || material.status === 'deprecated') continue
    for (const version of Array.isArray(material.versions) ? material.versions : []) {
      if (!version || version.status === 'deprecated') continue
      for (const item of Array.isArray(version.items) ? version.items : []) {
        const assetId = String(item && item.assetId || '').trim()
        if (!assetId) continue
        out.push({
          materialId: String(material.materialId || ''), materialName: String(material.name || ''),
          materialVersion: Number(version.version) || 0, itemId: String(item.itemId || ''),
          assetId, assetVersion: Number(item.assetVersion) || 0,
        })
      }
    }
  }
  return out
}

export function sceneMaterialAssetUsers(workspaceDir, assetId) {
  const id = String(assetId || '').trim()
  return readSceneMaterialAssetRefs(workspaceDir).filter((ref) => ref.assetId === id)
}
