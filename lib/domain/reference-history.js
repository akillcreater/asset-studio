/**
 * B-8：参考图版本历史（只读）。权威内容一直是 refs/<task>@vN.<ext>；不复制、不改文件。
 */
import fs from 'node:fs'
import path from 'node:path'

import { sha256File } from '../core/artifacts.js'

const REF_EXT = /\.(png|jpe?g|webp|bmp)$/i

export function listReferenceHistory(workspaceDir, task) {
  if (!task) return []
  const refsDir = path.join(workspaceDir, 'refs')
  if (!fs.existsSync(refsDir)) return []
  const prefix = task.id + '@v'
  const inputs = Array.isArray(task.inputs) ? task.inputs : []
  const current = task.reference && task.reference.path ? task.reference : null
  const rows = []
  for (const name of fs.readdirSync(refsDir)) {
    if (!name.startsWith(prefix) || !REF_EXT.test(name)) continue
    const m = name.slice(prefix.length).match(/^(\d+)\.([a-z0-9]+)$/i)
    if (!m) continue
    const rel = 'refs/' + name
    const abs = path.join(workspaceDir, rel)
    let stat
    try { stat = fs.statSync(abs) } catch { continue }
    if (!stat.isFile()) continue
    let sha = ''
    try { sha = sha256File(abs) } catch { sha = '' }
    const input = inputs.find((item) => item.path === rel) || {}
    rows.push({
      revision: Number(m[1]), path: rel, abs, sha256: sha, bytes: stat.size,
      addedAt: input.addedAt || stat.mtime.toISOString(),
      addedBy: input.addedBy || '',
      name: input.name || path.basename(rel),
      sourcePath: current && current.path === rel ? String(current.sourcePath || '') : '',
      current: Boolean(current && current.path === rel),
    })
  }
  if (current && !rows.some((row) => row.path === current.path)) {
    const abs = path.join(workspaceDir, current.path)
    if (fs.existsSync(abs)) {
      let stat = null; try { stat = fs.statSync(abs) } catch { /* ignore */ }
      rows.push({
        revision: Number(current.revision) || 1, path: current.path, abs, sha256: current.sha256 || sha256File(abs),
        bytes: Number(current.bytes) || (stat ? stat.size : 0), addedAt: current.addedAt || '', addedBy: current.addedBy || '',
        name: path.basename(current.path), sourcePath: String(current.sourcePath || ''), current: true,
      })
    }
  }
  return rows.sort((a, b) => b.revision - a.revision)
}
