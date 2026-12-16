/**
 * 交付 → 导出到目录（files 模式）。
 *
 * 与 task_publish 的分工：
 *   - task_publish（zip）：打包一个 zip 到目标目录，记入 task.publishes
 *   - exportToExactDirectory（files）：把选中的导出文件按相对路径直接落到指定目录；
 *     只读工作区，不写 task / publish 状态，给管线/无状态 agent 调用
 *   - exportToNewSubdirectory（files）：UI 用；在父目录下新建唯一子目录，并记入 task.fileExports
 *
 * 前置与 publish 相同：当前交付物已确认 + 导出仍是当前 digest。
 * 目标目录必须是绝对路径，不存在或为空；同一导出重复落到同一目录时按 deliver.json 复用。
 */
import fs from 'node:fs'
import path from 'node:path'

import { commitWorkspace, getTask, hashFile, readManifest, updateTask } from '../core/workspace.js'
import { deliverableExportDigest, deliverableKindOf, deliverableState } from './deliverables.js'

export const EXPORT_DIR_RECEIPT = 'deliver.json'
export const EXPORT_DIR_GENERATOR = 'asset-studio-export-to-dir'

function toPosix(value) {
  return String(value).split(path.sep).join('/')
}

function friendlyError(error, label) {
  const code = String((error && error.code) || '')
  if (code === 'ENOENT') return new Error(label + ' 不存在或路径不合法：' + String((error && error.path) || ''))
  if (code === 'EACCES' || code === 'EPERM') return new Error('没有写权限：' + String((error && error.path) || label))
  if (code === 'ENOSPC') return new Error('磁盘空间不足：' + label)
  return error
}

function walkAllFiles(root) {
  const out = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(abs)
      else if (entry.isFile()) out.push(abs)
    }
  }
  walk(root)
  return out
}

function collectExportFiles(workspaceDir, picked, exportDirAbs) {
  const seen = new Set()
  const entries = []
  const push = (abs) => {
    const normalized = path.resolve(abs)
    const relative = path.relative(exportDirAbs, normalized)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error('导出记录里的文件不在导出目录内：' + abs)
    }
    const rel = toPosix(relative)
    if (seen.has(rel)) return
    let stat
    try { stat = fs.statSync(normalized) } catch (error) { throw new Error('导出文件不存在：' + rel) }
    if (!stat.isFile()) throw new Error('导出文件不是普通文件：' + rel)
    seen.add(rel)
    entries.push({ path: rel, abs: normalized, bytes: stat.size, sha256: hashFile(normalized) })
  }
  for (const item of Array.isArray(picked.files) ? picked.files : []) {
    const raw = typeof item === 'string' ? item : (item && item.path)
    if (!raw) continue
    let abs = path.resolve(workspaceDir, String(raw))
    let relative = path.relative(exportDirAbs, abs)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      abs = path.resolve(exportDirAbs, String(raw))
      relative = path.relative(exportDirAbs, abs)
    }
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('导出记录里的文件不在导出目录内：' + raw)
    push(abs)
  }
  if (entries.length === 0) {
    for (const abs of walkAllFiles(exportDirAbs)) push(abs)
  }
  entries.sort((a, b) => a.path.localeCompare(b.path))
  if (entries.length === 0) throw new Error('导出包里没有可导出的文件')
  if (entries.some((entry) => entry.path === EXPORT_DIR_RECEIPT)) throw new Error('导出包里已经包含 ' + EXPORT_DIR_RECEIPT + '，无法再写交付回执')
  return entries
}

function resolveExportContext({ workspaceDir, task, exportId = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const results = exportStage.results || []
  const wanted = String(exportId || '').trim()
  const picked = wanted ? results.find((item) => item.id === wanted) || null : (results.length ? results[results.length - 1] : null)
  if (wanted && !picked) throw new Error('没有这次导出：' + wanted)
  if (!picked) throw new Error('还没有导出结果：先 task_export 再导出到目录')
  const state = deliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('当前交付物还没有确认（或确认已过期）：先 task_confirm 再导出到目录')
  const exportedDigest = deliverableExportDigest(picked)
  if (exportedDigest !== '' && exportedDigest !== state.digest) {
    throw new Error('导出包已过期：导出之后交付物变过，请重新 task_export 再导出到目录')
  }
  const exportDirAbs = path.resolve(workspaceDir, String(picked.dir || ''))
  if (!fs.existsSync(exportDirAbs) || !fs.statSync(exportDirAbs).isDirectory()) throw new Error('导出目录不在了：' + String(picked.dir || ''))
  return {
    picked, state, digest: String(state.digest || ''), kind: deliverableKindOf(task),
    exportDirAbs, entries: collectExportFiles(workspaceDir, picked, exportDirAbs),
  }
}

function makeReceipt(task, ctx, by, at) {
  const files = ctx.entries.map((entry) => ({ path: entry.path, bytes: entry.bytes, sha256: entry.sha256 }))
  const bytes = files.reduce((sum, file) => sum + Number(file.bytes || 0), 0)
  return {
    schemaVersion: 1, generator: EXPORT_DIR_GENERATOR, layout: 'files',
    deliverableKind: ctx.kind, deliverableDigest: ctx.digest, keepsDigest: ctx.digest,
    task: task.id, title: String(task.title || ''), exportId: ctx.picked.id,
    files, fileCount: files.length, bytes,
    exportedBy: String(by || 'agent'), at,
  }
}

function directoryFiles(dir) {
  return walkAllFiles(dir).map((abs) => toPosix(path.relative(dir, abs))).sort()
}

function inspectExistingTarget(targetDir, task, ctx, receipt) {
  if (!fs.existsSync(targetDir)) return { exists: false, empty: true, reusable: false }
  const stat = fs.statSync(targetDir)
  if (!stat.isDirectory()) throw new Error('目标路径不是目录：' + targetDir)
  if (fs.readdirSync(targetDir).length === 0) return { exists: true, empty: true, reusable: false }
  let saved = null
  try { saved = JSON.parse(fs.readFileSync(path.join(targetDir, EXPORT_DIR_RECEIPT), 'utf8')) } catch (error) { saved = null }
  if (!saved || saved.generator !== EXPORT_DIR_GENERATOR || saved.task !== task.id || saved.exportId !== ctx.picked.id || saved.deliverableDigest !== ctx.digest) {
    throw new Error('目标目录非空：' + targetDir + '（请换一个空目录；UI 会自动新建子目录）')
  }
  const savedFiles = Array.isArray(saved.files) ? saved.files : []
  const expected = new Map(receipt.files.map((file) => [file.path, file.sha256]))
  if (savedFiles.length !== expected.size) throw new Error('目标目录已存在不同的导出内容：' + targetDir)
  for (const item of savedFiles) {
    if (!item || !expected.has(String(item.path)) || item.sha256 !== expected.get(String(item.path))) {
      throw new Error('目标目录已存在不同的导出内容：' + targetDir)
    }
  }
  const actual = directoryFiles(targetDir)
  const expectedPaths = Array.from(expected.keys()).concat(EXPORT_DIR_RECEIPT).sort()
  if (actual.length !== expectedPaths.length || actual.some((value, index) => value !== expectedPaths[index])) {
    throw new Error('目标目录已存在额外文件或缺少文件，不能复用：' + targetDir)
  }
  for (const file of receipt.files) {
    if (hashFile(path.join(targetDir, file.path)) !== file.sha256) throw new Error('目标目录中的已有导出文件与本次导出不一致：' + targetDir)
  }
  return { exists: true, empty: false, reusable: true, saved }
}

function writeTree(targetDir, ctx, receipt) {
  const parent = path.dirname(targetDir)
  try { fs.mkdirSync(parent, { recursive: true }) } catch (error) { throw friendlyError(error, parent) }
  if (fs.existsSync(parent) && !fs.statSync(parent).isDirectory()) throw new Error('父路径不是目录：' + parent)
  const staging = fs.mkdtempSync(path.join(parent, '.assetstudio-export-'))
  try {
    for (const entry of ctx.entries) {
      const out = path.join(staging, ...entry.path.split('/'))
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.copyFileSync(entry.abs, out)
    }
    fs.writeFileSync(path.join(staging, EXPORT_DIR_RECEIPT), JSON.stringify(receipt, null, 2) + '\n', 'utf8')
    if (fs.existsSync(targetDir)) fs.rmdirSync(targetDir)
    fs.renameSync(staging, targetDir)
  } catch (error) {
    try { fs.rmSync(staging, { recursive: true, force: true }) } catch (cleanupError) { /* 保留原错误 */ }
    throw error
  }
}

function resultOf(task, ctx, targetDir, receipt, extra = {}) {
  return {
    taskId: task.id, exportId: ctx.picked.id, deliverableKind: ctx.kind,
    deliverableDigest: ctx.digest, dir: targetDir,
    fileCount: receipt.files.length, bytes: receipt.bytes,
    files: receipt.files, receipt: EXPORT_DIR_RECEIPT, at: receipt.at, ...extra,
  }
}

function safeFolderName(name, fallback) {
  let value = String(name || '').trim() || String(fallback || '').trim() || 'export'
  value = value.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').replace(/[. ]+$/g, '').slice(0, 80).trim()
  if (!value || value === '.' || value === '..') value = 'export'
  return value
}

function pickNewDirectory(parentDir, baseName) {
  let candidate = baseName
  let n = 2
  while (fs.existsSync(path.join(parentDir, candidate))) {
    candidate = baseName + '-' + n
    n += 1
    if (n > 1000) throw new Error('父目录下同名文件夹太多了：' + baseName)
  }
  return path.join(parentDir, candidate)
}

function nextFileExportId(workspaceDir, task) {
  let max = 0
  for (const item of task.fileExports || []) {
    const n = Number(String(item && item.id || '').replace(/^ed-/, ''))
    if (Number.isFinite(n)) max = Math.max(max, n)
  }
  let n = max + 1
  while (fs.existsSync(path.join(workspaceDir, 'tasks', task.id, 'export-dir', 'ed-' + String(n).padStart(4, '0') + '.json'))) n += 1
  return 'ed-' + String(n).padStart(4, '0')
}

/**
 * 无状态导出：把选中导出的文件按相对路径直接写入精确目标目录（files 模式）。
 * 不修改工作区 / task 状态；目标目录必须为空或不存在；同一导出重试到同一目录可幂等复用。
 */
export async function exportToExactDirectory({ workspaceDir, task, exportId = '', dir = '', by = 'agent' }) {
  const rawDir = String(dir || '').trim()
  if (rawDir === '') throw new Error('缺少目标目录：导出到目录必须显式给 dir')
  if (!path.isAbsolute(rawDir)) throw new Error('目标目录必须是绝对路径：' + rawDir)
  const targetDir = path.resolve(rawDir)
  const ctx = resolveExportContext({ workspaceDir, task, exportId })
  const at = new Date().toISOString()
  const receipt = makeReceipt(task, ctx, by, at)
  const existing = inspectExistingTarget(targetDir, task, ctx, receipt)
  if (existing.reusable) {
    return resultOf(task, ctx, targetDir, receipt, { reused: true, recorded: false, at: existing.saved.at || at })
  }
  writeTree(targetDir, ctx, receipt)
  return resultOf(task, ctx, targetDir, receipt, { reused: false, recorded: false })
}

function recordFileExport({ workspaceDir, task, ctx, targetDir, receipt }) {
  const fresh = getTask(workspaceDir, task.id)
  const id = nextFileExportId(workspaceDir, fresh)
  const relDir = path.posix.join('tasks', task.id, 'export-dir')
  const recordAbs = path.join(workspaceDir, ...relDir.split('/'), id + '.json')
  fs.mkdirSync(path.dirname(recordAbs), { recursive: true })
  const record = {
    id, taskId: task.id, exportId: ctx.picked.id, deliverableKind: ctx.kind,
    deliverableDigest: ctx.digest, dir: targetDir, receipt: EXPORT_DIR_RECEIPT,
    files: receipt.files, fileCount: receipt.fileCount, bytes: receipt.bytes,
    at: receipt.at, by: receipt.exportedBy,
  }
  fs.writeFileSync(recordAbs, JSON.stringify(record, null, 2) + '\n', 'utf8')
  const summary = {
    id, dir: targetDir, exportId: ctx.picked.id, deliverableKind: ctx.kind,
    deliverableDigest: ctx.digest, fileCount: receipt.fileCount, bytes: receipt.bytes,
    at: receipt.at, by: receipt.exportedBy, record: relDir + '/' + id + '.json',
  }
  updateTask(workspaceDir, task.id, { fileExports: [...(fresh.fileExports || []), summary] })
  return { id, record: summary.record, summary }
}

/**
 * UI 用：在 parentDir 下新建一个唯一子目录（默认 <taskId>-<exportId>，同名自动 -2/-3），
 * 写入 files + deliver.json，并把这次导出记入 task.fileExports（供面板历史）。
 */
export async function exportToNewSubdirectory({ workspaceDir, task, exportId = '', parentDir = '', name = '', by = 'user' }) {
  const rawParent = String(parentDir || '').trim()
  if (rawParent === '') throw new Error('缺少父目录：先填写要导出到的目录')
  if (!path.isAbsolute(rawParent)) throw new Error('父目录必须是绝对路径：' + rawParent)
  const parent = path.resolve(rawParent)
  try { fs.mkdirSync(parent, { recursive: true }) } catch (error) { throw friendlyError(error, parent) }
  if (!fs.statSync(parent).isDirectory()) throw new Error('父路径不是目录：' + parent)
  const ctx = resolveExportContext({ workspaceDir, task, exportId })
  const baseName = safeFolderName(name, task.id + '-' + ctx.picked.id)
  const targetDir = pickNewDirectory(parent, baseName)
  const at = new Date().toISOString()
  const receipt = makeReceipt(task, ctx, by, at)
  writeTree(targetDir, ctx, receipt)
  const recorded = recordFileExport({ workspaceDir, task, ctx, targetDir, receipt })
  const commit = await commitWorkspace(workspaceDir, 'export-to-dir ' + task.id + ' ' + recorded.id + ' (' + ctx.picked.id + ' → ' + path.basename(targetDir) + ')')
  return resultOf(task, ctx, targetDir, receipt, {
    reused: false, recorded: true, recordId: recorded.id, commit: commit.ok ? (commit.message || '已提交') : String(commit.message || ''),
  })
}
