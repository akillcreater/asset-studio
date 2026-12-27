/**
 * 读取面：按当前 manifest 查某个字体资产被哪些 scene code layer 的源码引用。
 * 只做源码文本里的 asset:as-NNNN@vN 直查，不执行 code，不改任何文件。
 */
import fs from 'node:fs'
import path from 'node:path'

export function findFontAssetUsage(workspaceDir, manifest, assetId) {
  const id = String(assetId || '').trim()
  if (!id) return []
  const needle = 'asset:' + id + '@v'
  const out = []
  for (const task of (manifest && manifest.tasks) || []) {
    if (!task || task.deliverableKind !== 'scene') continue
    for (const layer of (task.scene && task.scene.codeLayers) || []) {
      const file = String(layer && layer.file || '')
      if (!file) continue
      let code = ''
      try { code = fs.readFileSync(path.join(workspaceDir, file), 'utf8') } catch (failure) { continue }
      const versions = new Set()
      let from = 0
      while (from < code.length) {
        const at = code.indexOf(needle, from)
        if (at < 0) break
        let end = at + needle.length
        while (end < code.length && code[end] >= '0' && code[end] <= '9') end += 1
        if (end > at + needle.length) versions.add(Number(code.slice(at + needle.length, end)))
        from = at + needle.length
      }
      if (versions.size) out.push({
        taskId: String(task.id || ''), taskTitle: String(task.title || ''),
        layerId: String(layer.layerId || ''), startFrame: Number(layer.startFrame) || 0,
        durationFrames: Number(layer.durationFrames) || 0, assetVersions: [...versions].sort((a, b) => a - b),
      })
    }
  }
  return out
}
