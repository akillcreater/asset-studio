/**
 * 发布（publish）：把某次「导出」打成 zip 写到指定目录。
 *
 * 与 deliver 的分工：
 *   - export  = 工作区里的规范产物（可复查、可复现）
 *   - deliver = 签收记录（轻量，含确认 digest）
 *   - publish = 投递动作（外部 zip + 工作区记账）
 *
 * 工作区里留下 publish/<id>/publish.json：zip 路径、zip sha256、每个文件 sha256、
 * 引用哪次导出、确认 digest、谁/何时。这样"发出去的是哪一版"可追溯，但不复制素材。
 */
import fs from 'node:fs'
import path from 'node:path'

import { deliverableExportDigest, deliverableKindOf, deliverableState } from './deliverables.js'
import { hashFile, commitWorkspace, nextResultId, readManifest, updateTask } from '../core/workspace.js'
import { createZipBuffer, listZipEntries } from '../core/zip.js'

const PREVIEW_FILES = /(^|\/)(preview\.png|preview_checker\.png|cover_checker\.png)$/i

/** 递归收集导出目录里的文件（可排除预览）。 */
function collectFiles(dirAbs, { includePreview }) {
  const out = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(abs); continue }
      const rel = path.relative(dirAbs, abs).split(path.sep).join('/')
      if (!includePreview && PREVIEW_FILES.test(rel)) continue
      out.push({ abs, rel })
    }
  }
  walk(dirAbs)
  return out.sort((a, b) => a.rel.localeCompare(b.rel))
}

/**
 * @returns {Promise<{id:string, zip:string, sha256:string, bytes:number, files:number, exportId:string}>}
 */
export async function runPublish({
  workspaceDir,
  task,
  exportId = '',
  dir,
  name = '',
  includePreview = false,
  overwrite = false,
  by = 'agent',
}) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)

  const target = String(dir || '').trim()
  if (target === '') throw new Error('缺少目标目录：publish 必须显式给 dir')

  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const results = exportStage.results || []
  const wanted = String(exportId || '')
  const picked = wanted ? results.find((item) => item.id === wanted) || null : (results.length ? results[results.length - 1] : null)
  if (wanted && !picked) throw new Error('没有这次导出：' + wanted)
  if (!picked) throw new Error('还没有导出结果：先 task_export')

  // 与 deliver 相同的前置：确认未过期 + 导出未过期
  const confirmState = deliverableState(task, workspaceDir)
  if (!confirmState.confirmed) throw new Error('当前交付物还没有确认（或确认已过期）：先 task_confirm 再发布')
  const exportedDigest = deliverableExportDigest(picked)
  if (exportedDigest !== '' && exportedDigest !== confirmState.digest) {
    throw new Error('导出包已过期：导出之后层栈或层文件变过，请重新 task_export 再发布')
  }

  const exportDirAbs = path.join(workspaceDir, picked.dir)
  if (!fs.existsSync(exportDirAbs)) throw new Error('导出目录不在了：' + picked.dir)

  const files = collectFiles(exportDirAbs, { includePreview })
  if (files.length === 0) throw new Error('导出包里没有可发布的文件')

  const safeName = String(name || '').trim() || (task.id + '-' + picked.id)
  const baseName = safeName.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80)
  try { fs.mkdirSync(target, { recursive: true }) } catch (error) { throw friendlyFsError(error, target) }
  if (fs.existsSync(target) && !fs.statSync(target).isDirectory()) throw new Error('目标不是目录：' + target)
  const zipPath = resolveTargetPath(target, baseName, overwrite)
  if (zipPath === '') throw new Error('目标文件已存在，且 overwrite=false：' + path.join(target, baseName + '.zip'))

  const entries = files.map((file) => ({ name: baseName + '/' + file.rel, data: fs.readFileSync(file.abs), mtime: fs.statSync(file.abs).mtime }))
  // 交付单随包一份：下游拿到 zip 就能核对"这包是什么、谁签的"
  const receipt = {
    schemaVersion: 1,
    deliverableKind: deliverableKindOf(task),
    deliverableDigest: confirmState.digest,
    task: task.id,
    title: task.title,
    exportId: picked.id,
    keepsDigest: confirmState.digest,
    files: files.map((file) => ({ path: file.rel, bytes: fs.statSync(file.abs).size, sha256: hashFile(file.abs) })),
    includePreview,
    publishedBy: String(by || 'agent'),
    at: new Date().toISOString(),
  }
  entries.push({ name: baseName + '/deliver.json', data: Buffer.from(JSON.stringify(receipt, null, 2), 'utf8') })

  const zipBuffer = createZipBuffer(entries)
  try { fs.writeFileSync(zipPath, zipBuffer) } catch (error) { throw friendlyFsError(error, zipPath) }
  const zipSha = hashFile(zipPath)

  const relDir = path.posix.join('tasks', task.id, 'publish', nextResultId(manifest))
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const record = {
    id: path.posix.basename(relDir),
    deliverableKind: deliverableKindOf(task),
    deliverableDigest: confirmState.digest,
    task: task.id,
    exportId: picked.id,
    keepsDigest: confirmState.digest,
    zip: zipPath,
    zipSha256: zipSha,
    zipBytes: zipBuffer.length,
    files: files.length,
    includePreview,
    entries: listZipEntries(zipBuffer),
    publishedBy: String(by || 'agent'),
    at: new Date().toISOString(),
  }
  fs.writeFileSync(path.join(outDir, 'publish.json'), JSON.stringify(record, null, 2), 'utf8')

  // 记录进任务模型（面板/审计不再扫目录拼历史）
  const summary = {
    id: record.id, zip: zipPath, zipSha256: zipSha, bytes: zipBuffer.length,
    files: files.length, exportId: picked.id, at: record.at, by: String(by || 'agent'),
  }
  updateTask(workspaceDir, task.id, { publishes: [...((task.publishes) || []), summary] })

  const commit = await commitWorkspace(workspaceDir, 'publish ' + task.id + ' ' + record.id + ' (' + picked.id + ' → ' + path.basename(zipPath) + ')')

  return {
    id: record.id,
    zip: zipPath,
    sha256: zipSha,
    bytes: zipBuffer.length,
    files: files.length,
    exportId: picked.id,
    dir: relDir,
    commit,
  }
}

/** 把 ENOENT/EACCES/ENOSPC 翻成人话（面板直接把 message 显示给人）。 */
function friendlyFsError(error, target) {
  const code = String((error && error.code) || '')
  if (code === 'ENOENT') return new Error('目标目录不存在或路径不合法：' + target + '（先建好目录，或换一个已存在的绝对路径）')
  if (code === 'EACCES' || code === 'EPERM') return new Error('没有写权限：' + target + '（换一个有权限的目录，或用管理员方式授权）')
  if (code === 'ENOSPC') return new Error('磁盘空间不足：' + target)
  if (code === 'EEXIST') return new Error('目标文件已存在：' + target)
  return error
}

/** 目标路径：默认不覆盖，重名加 -2/-3… */
function resolveTargetPath(dir, baseName, overwrite) {
  const first = path.join(dir, baseName + '.zip')
  if (overwrite) return first
  if (!fs.existsSync(first)) return first
  for (let i = 2; i < 1000; i += 1) {
    const next = path.join(dir, baseName + '-' + i + '.zip')
    if (!fs.existsSync(next)) return next
  }
  return ''
}
