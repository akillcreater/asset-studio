/**
 * 导出：按「保留清单」跨轮导出（没有保留清单时退回某一轮已通过的选中层）。
 * 面板路由与 task_export 工具共用这一份，避免两套逻辑打架。
 */
import fs from 'node:fs'
import path from 'node:path'

import { blockingStagesOf } from './stage-runner.js'
import { assertKeeps } from '../core/governance.js'
import { imageSizeFile } from '../core/artifacts.js'
import { digestOfStack, isConfirmed } from './confirm.js'
import { enginePath, runBinary } from './exec.js'
import {
  addStageResult,
  commitWorkspace,
  getTask,
  nextResultId,
  pickStageResult,
  readManifest,
  setStageStatus,
} from '../core/workspace.js'

/**
 * @returns {Promise<{exportId:string, dir:string, files:Array, sources:Array, keeps:Array, commit:string}>}
 */
export async function runExport({ workspaceDir, task, cfg, formats = '', name = '', resultId = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const exportId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'export', exportId)

  // 前置：必须已确认当前层栈（D-015；层栈一变，旧确认自动过期）
  const confirmState = isConfirmed(task, workspaceDir)
  if (!confirmState.confirmed) {
    throw new Error('这一版层栈还没有确认：先 task_confirm（或面板「确认这版」）再导出' + (confirmState.digest ? '（当前 digest ' + confirmState.digest.slice(0, 18) + '…）' : ''))
  }

  assertKeeps(task)
  const gate = blockingStagesOf(task)
  if (gate.failed.length > 0) {
    const first = gate.failed[0]
    throw new Error('阻塞型阶段未通过：' + first.id + '（' + first.reason + '）；先修好或重跑该段再导出')
  }

  // 保留清单优先（可跨轮，按 keeps 顺序自底向上叠）；没有就退回"某一轮评审选中的层"
  const keeps = (task.keeps || []).slice()
  const entries = []
  const usedResults = []
  const pushEntry = (result, index, bbox) => {
    const layer = (result.layers || []).find((item) => item.index === index)
    if (!layer) throw new Error('找不到层：' + result.id + '#' + index)
    // 不兼容旧导入层：没有 trim 的导入层会回落到整画布 bbox，导出必然拉伸
    if (String(result.op || '') === 'import' && !(layer.trim && layer.trim.w && layer.trim.h)) {
      throw new Error('旧版导入层不支持导出（缺原始尺寸/trim）：' + result.id + '#' + index + '；请重新 task_import 一次')
    }
    // layer.path 可能已是工作区相对路径（tasks/…），也可能只是层文件名
    const rel = String(layer.path || '')
    const srcAbs = path.isAbsolute(rel)
      ? rel
      : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, result.dir, rel))
    const derived = result.kind === 'derive'
    entries.push({
      src: srcAbs,
      index,
      resultId: result.id,
      name: 'layer_' + String(entries.length).padStart(2, '0'),
      // 编排位置：导出侧要按它合成，manifest 也要记下来
      bbox: (() => {
      const base = bbox || (typeof item !== 'undefined' && item.bbox) || { x: 0, y: 0, w: 0, h: 0 }
      const natural = imageSizeFile(srcAbs)
      return natural ? { x: Number(base.x) || 0, y: Number(base.y) || 0, w: natural.w, h: natural.h } : base
    })(),
      // G4：派生层把血缘带进导出包（普通拆层不加字段）
      ...(derived ? { op: result.op || '', sources: result.sources || [], method: (result.params && result.params.method) || '' } : {}),
    })
  }
  if (keeps.length > 0) {
    for (const item of keeps) {
      const result = pickStageResult(task, 'layers', item.resultId)
      if (!usedResults.some((r) => r.resultId === result.id)) {
        usedResults.push({ resultId: result.id, indices: [], dir: result.dir })
      }
      const row = usedResults.find((r) => r.resultId === result.id)
      row.indices.push(item.index)
      pushEntry(result, Number(item.index), item.bbox)
    }
  } else {
    const fallback = pickStageResult(task, 'layers', resultId)
    const review = fallback.review || {}
    if (review.status !== 'accepted' || !(review.selected || []).length) {
      throw new Error('没有任何保留层，且这一轮（' + fallback.id + '）未通过评审')
    }
    usedResults.push({ resultId: fallback.id, indices: review.selected.slice(), dir: fallback.dir })
    for (const index of review.selected.slice().sort((a, b) => a - b)) pushEntry(fallback, index)
  }

  const files = []
  const stackPath = path.join(workspaceDir, relDir + '.stack.json')
  fs.mkdirSync(path.dirname(stackPath), { recursive: true })
  fs.writeFileSync(stackPath, JSON.stringify({ entries, canvas: task.canvas || null }, null, 2), 'utf8')
  try {
    const argv = [
      enginePath(cfg.engineDir).exporter,
      '--stack', stackPath,
      '--library', path.join(workspaceDir, relDir),
      '--name', String(name || 'export'),
      '--formats', String(formats || cfg.formats),
      '--note', String((task.brief || '')),
    ]
    const res = await runBinary(cfg.python, argv, { timeoutMs: 10 * 60 * 1000 })
    if (!res.ok || !res.parsed) {
      const detail = (res.parsed && res.parsed.error) || res.stderr || res.error || '无输出'
      throw new Error('导出失败：' + String(detail).slice(0, 400))
    }
    const pkgDir = String(res.parsed.packageDir || '')
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(abs)
        else files.push({ path: path.relative(workspaceDir, abs).split(path.sep).join('/'), bytes: fs.statSync(abs).size })
      }
    }
    if (pkgDir && fs.existsSync(pkgDir)) walk(pkgDir)
  } finally {
    try { fs.unlinkSync(stackPath) } catch (cleanupError) { /* 临时文件，删不掉也无妨 */ }
  }

  addStageResult(workspaceDir, task.id, 'export', {
    id: exportId,
    deliverableKind: 'layer-stack',
    deliverableDigest: confirmState.digest,
    createdBy: 'user',
    status: 'done',
    dir: relDir,
    stack: entries.map((entry, order) => ({ order, resultId: entry.resultId, index: entry.index })),
    sourceResultId: usedResults.length === 1 ? usedResults[0].resultId : '',
    sources: usedResults,
    formats: String(formats || cfg.formats),
    keeps: keeps.slice(),
    keepsDigest: digestOfStack(task, workspaceDir),
  canvas: task.canvas ? { w: task.canvas.w, h: task.canvas.h } : null,
  canvasChangedAt: task.canvasChangedAt || '',
    files,
  })
  setStageStatus(workspaceDir, task.id, 'export', 'done')
  const commit = await commitWorkspace(workspaceDir, 'export ' + task.id + ' ' + exportId + (keeps.length ? ' (keeps ' + keeps.length + ')' : ''))
  return {
    exportId,
    dir: relDir,
    fileCount: files.length,
    files,
    sources: usedResults,
    keeps: keeps.slice(),
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}
