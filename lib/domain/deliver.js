/**
 * 交付：把"导出包"变成一份可追溯的交付凭据。
 *
 * 产出 tasks/<任务>/deliver/<id>/deliver.json：
 *   - 引用的导出结果与目录
 *   - 保留清单（跨轮）
 *   - 确认依据（decision id / digest / 谁/何时/备注）
 *   - 每个文件的 sha256 与大小
 *   - 交付人、时间、备注
 *
 * 不复制素材本体（素材已在 export/ 里、已被 git 管）；只在需要时复制一张预览图。
 */
import fs from 'node:fs'
import path from 'node:path'

import { canvasStaleForExport, digestOfStack, isConfirmed } from './confirm.js'

import {
  addStageResult,
  commitWorkspace,
  hashFile,
  nextResultId,
  readManifest,
  setStageStatus,
} from '../core/workspace.js'

function confirmationRecord(state) {
  const decision = (state && state.decision) || {}
  return {
    decisionId: String(decision.id || ''),
    digest: String((state && state.digest) || ''),
    by: String(decision.by || ''),
    at: String(decision.at || ''),
    note: String(decision.note || ''),
    stack: Array.isArray(decision.stack) ? decision.stack.map((item) => ({ resultId: String(item.resultId || ''), index: Number(item.index) })) : [],
    snapshot: Array.isArray(decision.snapshot) ? decision.snapshot : [],
  }
}

/**
 * @returns {Promise<{id:string,dir:string,fileCount:number,bytes:number,commit:string,exportId:string}>}
 */
export async function runDeliver({ workspaceDir, task, note = '', by = 'agent', exportId = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)

  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const exportResults = exportStage.results || []
  const wanted = String(exportId || '')
  const lastExport = wanted
    ? exportResults.find((item) => item.id === wanted) || null
    : (exportResults.length ? exportResults[exportResults.length - 1] : null)
  if (wanted && !lastExport) throw new Error('没有这次导出：' + wanted)
  if (!lastExport) throw new Error('还没有导出结果：先 task_export')

  // A1：交付前复核 —— 导出必须出自「当前已确认的层栈」
  const confirmState = isConfirmed(task, workspaceDir)
  if (!confirmState.confirmed) throw new Error('当前层栈还没有确认（或确认已过期）：先 task_confirm 再交付')
  const exportedDigest = String(lastExport.keepsDigest || '')
  if (exportedDigest !== '' && exportedDigest !== confirmState.digest) {
    throw new Error('导出包已过期：导出之后层栈或层文件变过，请重新 task_export 再交付')
  }

  const id = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'deliver', id)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })

  const keeps = (task.keeps || []).slice()
  const files = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(abs)
      else {
        files.push({
          path: path.relative(workspaceDir, abs).split(path.sep).join('/'),
          bytes: fs.statSync(abs).size,
          sha256: hashFile(abs),
        })
      }
    }
  }
  const exportAbs = path.join(workspaceDir, lastExport.dir)
  if (fs.existsSync(exportAbs)) walk(exportAbs)

  /**
   * 交付封面：优先用**透明合成**（export 的 preview.png），棋盘版另存 cover_checker.png。
   * 以前复制的是棋盘封面，用户打开交付目录只看到一张棋盘图，会以为素材丢了透明通道。
   */
  let preview = ''
  let cover = ''
  const alphaCandidate = files.find((item) => /(^|\/)preview\.png$/i.test(item.path))
  if (alphaCandidate) {
    const from = path.join(workspaceDir, alphaCandidate.path)
    const to = path.join(outDir, 'preview.png')
    fs.copyFileSync(from, to)
    preview = path.relative(workspaceDir, to).split(path.sep).join('/')
  }
  const checkerCandidate = files.find((item) => /(^|\/)preview_checker\.png$/i.test(item.path))
  if (checkerCandidate) {
    const from = path.join(workspaceDir, checkerCandidate.path)
    const to = path.join(outDir, 'cover_checker.png')
    fs.copyFileSync(from, to)
    cover = path.relative(workspaceDir, to).split(path.sep).join('/')
  }

  // 旧导出包只有棋盘 preview.png：把它当封面，避免"交付目录没有可用图"
  if (preview === '' && checkerCandidate) {
    const from = path.join(workspaceDir, checkerCandidate.path)
    fs.copyFileSync(from, path.join(outDir, 'preview.png'))
    preview = path.relative(workspaceDir, path.join(outDir, 'preview.png')).split(path.sep).join('/')
  }

  const doc = {
    schemaVersion: 1,
    deliverableKind: 'layer-stack',
    task: task.id,
    title: task.title,
    exportId: lastExport.id,
    exportDir: lastExport.dir,
    keeps,
    confirmation: confirmationRecord(confirmState),
    files,
    preview,
    cover,
    note: String(note || ''),
    deliveredBy: String(by || 'agent'),
    at: new Date().toISOString(),
  }
  const docPath = path.join(outDir, 'deliver.json')
  fs.writeFileSync(docPath, JSON.stringify(doc, null, 2), 'utf8')

  const bytes = files.reduce((sum, item) => sum + (item.bytes || 0), 0)
  addStageResult(workspaceDir, task.id, 'deliver', {
    id,
    deliverableKind: 'layer-stack',
    createdBy: String(by || 'agent'),
    status: 'done',
    dir: relDir,
    exportId: lastExport.id,
    fileCount: files.length,
    bytes,
    preview,
    note: String(note || ''),
  })
  setStageStatus(workspaceDir, task.id, 'deliver', 'done')
  const commit = await commitWorkspace(workspaceDir, 'deliver ' + task.id + ' ' + id + ' (export ' + lastExport.id + ')')
  return {
    id,
    dir: relDir,
    exportId: lastExport.id,
    fileCount: files.length,
    bytes,
    preview,
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}
