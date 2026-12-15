/**
 * 轮次输入快照：执行时把输入文件复制进 tasks/<task>/inputs/<resultId>/。
 *
 * 输入池可以引用资产版本；轮次本身必须能在资产更新/弃用后复现。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

function resolveInputAbs(workspaceDir, input) {
  const rel = String((input && input.path) || '')
  if (rel === '') throw new Error('输入条目没有 path：' + String(input && input.id))
  return path.isAbsolute(rel) ? rel : path.join(workspaceDir, rel)
}

export function snapshotRoundInputs(workspaceDir, taskId, resultId, inputs) {
  const list = Array.isArray(inputs) ? inputs : []
  if (list.length === 0) return []
  const dir = path.join(workspaceDir, 'tasks', taskId, 'inputs', resultId)
  fs.mkdirSync(dir, { recursive: true })
  const out = []
  const used = new Set()
  for (const input of list) {
    const abs = resolveInputAbs(workspaceDir, input)
    if (!fs.existsSync(abs)) throw new Error('输入文件不在工作区：' + String(input.path))
    const bytes = fs.readFileSync(abs)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const ext = (path.extname(abs) || '.png').toLowerCase()
    const base = String(input.assetId || input.id || 'input').replace(/[^a-zA-Z0-9._-]+/g, '_') + (input.assetVersion ? '-v' + input.assetVersion : '') + ext
    let name = base
    let n = 2
    while (used.has(name)) { name = base.replace(/(\.[^.]+)$/, '-' + n + '$1'); n += 1 }
    used.add(name)
    const rel = path.posix.join('tasks', taskId, 'inputs', resultId, name)
    fs.writeFileSync(path.join(workspaceDir, rel), bytes)
    out.push({
      inputId: input.id || '',
      assetId: input.assetId || '',
      assetVersion: input.assetVersion === undefined ? null : input.assetVersion,
      sha256,
      snapshot: rel,
      abs: path.join(workspaceDir, rel),
      role: input.role || '',
      name: input.name || '',
    })
  }
  return out
}
