/**
 * 导入：把一张图片复制成一个**轮次**（和拆层/合并/能力产物同一套语义）。
 *
 * 为什么是轮次而不是"伪层"：层栈、确认 digest、导出、审计、溯源全都只认轮次；
 * 走同一条路，外部素材和迭代素材才能真正混用，且不需要改任何下游逻辑。
 *
 * 来源：输入池里的某张（inputId）/ 任务参考图 / 允许范围内的任意图片（绝对路径）。
 * 产物：tasks/<task>/layers/<resultId>/import.<ext> + 一层 layer{index:0}
 */
import fs from 'node:fs'
import path from 'node:path'

import { buildResultDoc, imageSizeFile, snapshotOriginal, writeResultJson } from '../core/artifacts.js'
import { resolvePlacement } from '../core/placement.js'
import { addStageResult, commitWorkspace, getTask, nextResultId, readManifest } from '../core/workspace.js'
import { sha256File } from '../core/artifacts.js'
import { describeWorkbenchPath } from '../core/workspace/workbench.js'

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp'])

/** 读图片真实像素尺寸；支持 PNG/JPEG/BMP/WebP(VP8X/VP8L)。读不出返回 null。 */


/** 从输入池 / 参考图 / 绝对路径解析出要导入的源文件。 */
export function resolveImportSource(task, source) {
  if (source && source.inputId) {
    const inputs = (task && task.inputs) || []
    const hit = inputs.find((item) => item.id === String(source.inputId) && !item.removedAt)
    if (!hit) throw new Error('输入池里没有这个输入：' + source.inputId)
    return { abs: String(hit.path || ''), label: hit.name || String(hit.path || ''), origin: 'input:' + hit.id }
  }
  if (source && source.path) {
    return { abs: String(source.path), label: path.basename(String(source.path)), origin: 'file' }
  }
  if (task && task.reference && task.reference.path) {
    return { abs: String(task.reference.path), label: path.basename(String(task.reference.path)), origin: 'reference' }
  }
  throw new Error('没有可导入的图片：给 path 或 inputId')
}

/**
 * 导入一层。
 * @returns {Promise<{resultId:string, dir:string, layer:object}>}
 */
export async function importImageLayer({ workspaceDir, task, source, name = '', group = '', by = 'user', place = 'origin' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)

  const resolved = resolveImportSource(task, source || {})
  // 输入池/参考图里存的是工作区相对路径；绝对路径直接用
  const srcAbs = path.isAbsolute(resolved.abs) ? resolved.abs : path.join(workspaceDir, resolved.abs)
  if (!fs.existsSync(srcAbs)) throw new Error('源图片不存在：' + srcAbs)
  const workbenchOrigin = describeWorkbenchPath(workspaceDir, srcAbs)
  const ext = path.extname(srcAbs).toLowerCase()
  if (!IMAGE_EXT.has(ext)) throw new Error('只支持图片：' + ext)

  const resultId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'layers', resultId)
  const dirAbs = path.join(workspaceDir, relDir)
  fs.mkdirSync(dirAbs, { recursive: true })

  const fileName = 'import' + ext
  const outAbs = path.join(dirAbs, fileName)
  fs.copyFileSync(srcAbs, outAbs)

  const relWs = path.posix.join(relDir, fileName)
  const bytes = fs.statSync(outAbs).size
  const sha = sha256File(outAbs)
  const natural = imageSizeFile(outAbs)
  if (!natural || !natural.w || !natural.h) {
    throw new Error('读不出这张图的尺寸（只支持 png/jpg/webp/bmp）：' + path.basename(srcAbs) + '；请先转成 PNG')
  }
  // 摆放：默认 (0,0)；place='center' 是显式策略；规则统一在 core/placement
  const canvas = (task && task.canvas) || { w: natural.w, h: natural.h }
  const trim = resolvePlacement({ natural, canvas, place: place === 'center' ? 'center' : 'origin' })
  if (!trim) throw new Error('算不出摆放矩形：' + srcAbs)

  const display = {
    title: '导入 1 层（原图作为图层）',
    rows: [
      { label: '来源', value: resolved.label + '（' + resolved.origin + '）' },
      { label: '文件', value: relWs },
      { label: 'sha256', value: sha.slice(0, 16) + '…' },
      ...(workbenchOrigin ? [{ label: '工作台来源', value: workbenchOrigin.relative }] : []),
    ],
  }

  const doc = buildResultDoc({
    stage: 'layers',
    resultId,
    kind: 'derive',
    op: 'import',
    status: 'done',
    inputs: [{ path: relWs, sha256: sha, role: 'layer' }],
    outputs: [{ path: relWs, sha256: sha, role: 'layer' }],
    params: { source: resolved.origin, sourcePath: srcAbs, by },
    display,
  })
  if (workbenchOrigin) doc.workbenchOrigin = workbenchOrigin
  writeResultJson(dirAbs, doc)

  addStageResult(workspaceDir, task.id, 'layers', {
    id: resultId,
    createdBy: by,
    status: 'done',
    kind: 'derive',
    op: 'import',
    dir: relDir,
    sources: [{ resultId: '', index: 0, file: srcAbs, sha256: sha }],
    layers: [{
      index: 0, path: relWs, bytes, sha256: sha,
      width: natural.w, height: natural.h,
      trim,
      name: name || '', group: group || '',
    }],
    params: { source: resolved.origin, sourcePath: srcAbs, name: name || '', group: group || '' },
    ...(workbenchOrigin ? { workbenchOrigin } : {}),
    display,
  })

  // 原始快照：外部改了导入层之后，面板能显示「更新/原始」
  try { snapshotOriginal(dirAbs, outAbs) } catch (error) { /* 快照失败不阻塞导入 */ }

  const commit = await commitWorkspace(workspaceDir, 'import ' + task.id + ' ' + resultId + ' (' + resolved.origin + ')')
  return {
    resultId, dir: relDir, file: relWs,
    layer: { index: 0, path: relWs, bytes, sha256: sha, width: natural.w, height: natural.h, trim },
    ...(workbenchOrigin ? { workbenchOrigin } : {}),
    commit,
  }
}

/** 便捷入口：按 taskId 拿任务后导入（供工具/路由共用）。 */
export async function importForTask({ workspaceDir, taskId, source, name, group, by, place }) {
  const task = getTask(workspaceDir, String(taskId))
  if (!task) throw new Error('找不到任务：' + taskId)
  return importImageLayer({ workspaceDir, task, source, name, group, by, place })
}
