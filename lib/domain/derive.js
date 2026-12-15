/**
 * 层派生：把"对层的操作"做成新轮次（kind:derive），复用轮次/保留/评审/导出。
 * 见 pm/plans/derive-rounds.md（D-011）。
 */
import fs from 'node:fs'
import path from 'node:path'

import { resolvePlacement } from '../core/placement.js'
import { buildResultDoc, imageSizeFile, layerAbsPath, pngSize, resolveArtifactPath, sha256File, snapshotOriginal, writeResultJson } from '../core/artifacts.js'
import { trimLayerFile } from './trim.js'
import { runBinary, runNode } from './exec.js'
import { route } from '../core/capabilities.js'
import {
  addStageResult,
  commitWorkspace,
  nextResultId,
  pickStageResult,
  readManifest,
  setStageStatus,
} from '../core/workspace.js'

/** 合并若干层为一个新轮次（自底向上顺序）。 */
export async function mergeLayers({ workspaceDir, task, layers, name = '', group = '', flatten = false, cfg }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const list = Array.isArray(layers) ? layers : []
  if (list.length < 2) throw new Error('合并至少需要两层')

  const resultId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'layers', resultId)
  const sources = []
  const files = []
  for (const item of list) {
    const result = pickStageResult(task, 'layers', item.resultId)
    const index = Number(item.index)
    const layer = (result.layers || []).find((row) => row.index === index)
    if (!layer) throw new Error('找不到层：' + item.resultId + '#' + index)
    sources.push({ resultId: result.id, index, file: String(layer.path || '') })
    const abs = layerAbsPath(workspaceDir, result, layer)
    const natural = imageSizeFile(abs)
    const keep = (task.keeps || []).find((row) => row.resultId === result.id && Number(row.index) === index)
    const box = (keep && keep.bbox) || {}
    files.push({
      path: abs,
      x: Number.isFinite(Number(box.x)) ? Number(box.x) : (Number(layer.trim && layer.trim.x) || 0),
      y: Number.isFinite(Number(box.y)) ? Number(box.y) : (Number(layer.trim && layer.trim.y) || 0),
      w: Number(natural && natural.w) || Number(layer.trim && layer.trim.w) || 0,
      h: Number(natural && natural.h) || Number(layer.trim && layer.trim.h) || 0,
    })
  }

  const outFile = path.join(workspaceDir, relDir, 'merged.png')
  const mergeScript = route(cfg, workspaceDir, 'merge', { file: 'merge_layers.py' })
  if (mergeScript.mode === 'unregistered') throw new Error('工作区没有登记 merge 路线：' + String(mergeScript.error || ''))
  const script = mergeScript.script
  const argv = [script, '--layers', JSON.stringify(files), '--out', outFile, '--canvas', JSON.stringify(task.canvas || { w: 512, h: 512 })]
  if (flatten) argv.push('--flatten')
  const res = await runBinary(cfg.python, argv, { timeoutMs: 120000 })
  if (!res.ok || !res.parsed) {
    const detail = (res.parsed && res.parsed.error) || res.stderr || res.error || '无输出'
    throw new Error('合并失败：' + String(detail).slice(0, 300))
  }

  // 先裁剪成实际尺寸，再写记录与 sha（否则记录里是整画布尺寸）
  const mergedTrim = await trimLayerFile({ cfg, workspaceDir, absPath: path.join(workspaceDir, relDir, 'merged.png'), pad: 1 })
  const label = String(name || 'merge-' + list.length + '层')
  // 展示摘要由生产方给出（面板只渲染，不解释参数）
  const display = {
    title: '合并 ' + list.length + ' 层',
    rows: [
      { label: '来源', value: sources.map((row) => row.resultId + '#' + row.index).join(' + ') },
      { label: '模式', value: flatten ? '拍平白底' : '保留 alpha' },
      { label: '尺寸', value: String(res.parsed.w) + ' × ' + String(res.parsed.h) },
    ],
  }
  addStageResult(workspaceDir, task.id, 'layers', {
    id: resultId,
    createdBy: 'user',
    status: 'done',
    kind: 'derive',
    op: 'merge',
    sources,
    dir: relDir,
    params: { flatten, label, script: path.basename(script) },
    display,
    layers: [{
      index: 0,
      path: 'merged.png',
      ...(String(name || '') ? { name: String(name) } : {}),
      ...(String(group || '') ? { group: String(group) } : {}),
      ...(mergedTrim.ok ? { trim: mergedTrim.trim, width: mergedTrim.size.w, height: mergedTrim.size.h } : {}),
      bytes: fs.statSync(outFile).size,
      sha256: String(res.parsed.sha256 || ''),
      width: res.parsed.w,
      height: res.parsed.h,
      label,
    }],
    files: [{ path: path.relative(workspaceDir, outFile).split(path.sep).join('/'), bytes: fs.statSync(outFile).size }],
  })
  setStageStatus(workspaceDir, task.id, 'layers', 'done')
  writeResultJson(path.join(workspaceDir, relDir), buildResultDoc({
    stage: 'layers', resultId, kind: 'derive', op: 'merge', status: 'ok',
    inputs: sources.map((row) => ({
      path: row.file,
      sha256: sha256File(resolveArtifactPath(workspaceDir, row.file)),
      source: { resultId: row.resultId, index: row.index },
    })),
    outputs: [{
      path: path.posix.join(relDir, 'merged.png'),
      sha256: sha256File(path.join(workspaceDir, relDir, 'merged.png')),
      role: 'layer',
    }],
    params: { flatten, label },
    metrics: { width: res.parsed.w, height: res.parsed.h },
    display,
  }))
  snapshotOriginal(path.join(workspaceDir, relDir), path.join(workspaceDir, relDir, 'merged.png'))
  const commit = await commitWorkspace(workspaceDir, 'derive ' + task.id + ' ' + resultId + ' (merge ' + list.length + ')')
  return { resultId, kind: 'derive', op: 'merge', sources, dir: relDir, label, display, commit: commit.ok ? '已提交' : commit.message }
}

/** 对单层做 clean（挖掉主体，生成干净底）。脚本由工作区提供，插件只做管道。 */
export async function cleanLayer({ workspaceDir, task, resultId, index, prompt = '', seed, script = '', cfg, name = '', group = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const result = pickStageResult(task, 'layers', resultId)
  const row = Number(index)
  const layer = (result.layers || []).find((item) => item.index === row)
  if (!layer) throw new Error('找不到层：' + result.id + '#' + row)

  const srcAbs = layerAbsPath(workspaceDir, result, layer)
  const newId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'layers', newId)
  const outFile = path.join(workspaceDir, relDir, 'clean.png')
  // 解析优先级：调用方 script > 任务级 task.layerOpScript > 工作区 cfg.layerOpScript > 内置 stub
  const cleanRoute = route(cfg, workspaceDir, 'clean', { file: 'layer-op.stub.mjs' })
  const scriptPath = String(script || task.layerOpScript || (cleanRoute.mode === 'unregistered' ? '' : cleanRoute.script) || '')

  let ok = false
  let parsed = null
  if (/.py$/i.test(scriptPath)) {
    const argv = [scriptPath, '--op', 'clean', '--in', srcAbs, '--mask', srcAbs, '--prompt', prompt, '--out', outFile]
    if (seed !== undefined && seed !== '') argv.push('--seed', String(seed))
    const res = await runBinary(cfg.python, argv, { timeoutMs: 10 * 60 * 1000 })
    ok = Boolean(res.ok && res.parsed)
    parsed = res.parsed
    if (!ok) throw new Error('clean 失败：' + String((res.parsed && res.parsed.error) || res.stderr || res.error || '无输出').slice(0, 300))
  } else {
    const run = runNode([scriptPath, '--op', 'clean', '--in', srcAbs, '--mask', srcAbs, '--prompt', prompt, '--seed', String(seed === undefined ? '' : seed), '--out', outFile], { timeoutMs: 120000 })
    const line = String(run.stdout || '').trim().split(/\r?\n/).pop() || ''
    try { parsed = JSON.parse(line) } catch (error) { parsed = null }
    ok = Boolean(run.status === 0 && parsed && parsed.ok && fs.existsSync(outFile))
    if (!ok) throw new Error('clean 失败：' + String((parsed && parsed.error) || run.stderr || line || '无输出').slice(0, 300))
  }

  // P3：先裁剪成实际尺寸，再算 sha（否则哈希与文件不符）
  const cleanTrim = await trimLayerFile({ cfg, absPath: outFile, pad: 1 })
  const sha = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(outFile)).digest('hex')
  const method = (parsed && parsed.method) ? String(parsed.method) : (parsed && parsed.stub ? 'stub' : 'unknown')
  const display = {
    title: '清理 1 层（' + method + '）',
    rows: [
      { label: '来源', value: result.id + '#' + row },
      { label: '模式', value: 'clean（自身 alpha 作 mask）' },
      { label: '提示', value: prompt || '（空）' },
      { label: 'seed', value: String(seed === undefined ? '—' : seed) },
      { label: '方法', value: method },
    ],
  }
  addStageResult(workspaceDir, task.id, 'layers', {
    id: newId, createdBy: 'user', status: 'done', kind: 'derive', op: 'clean',
    sources: [{ resultId: result.id, index: row, file: String(layer.path || '') }],
    dir: relDir,
    params: { prompt, seed: seed === undefined ? null : seed, method },
    display,
    layers: [{ index: 0, path: 'clean.png', bytes: fs.statSync(outFile).size, sha256: sha,
      ...(() => {
        const cleanSize = imageSizeFile(outFile)
        const srcTrim = layer && layer.trim && layer.trim.w && layer.trim.h ? layer.trim : null
        const trim = cleanSize ? resolvePlacement({ natural: cleanSize, sourceTrim: srcTrim }) : null
        return cleanSize ? { width: cleanSize.w, height: cleanSize.h, ...(trim ? { trim } : {}) } : {}
      })(),
      ...(String(name || layer.name || '') ? { name: String(name || layer.name) } : {}),
      ...(String(group || layer.group || '') ? { group: String(group || layer.group) } : {}),
    }],
    files: [{ path: path.relative(workspaceDir, outFile).split(path.sep).join('/'), bytes: fs.statSync(outFile).size }],
  })
  setStageStatus(workspaceDir, task.id, 'layers', 'done')
  writeResultJson(path.join(workspaceDir, relDir), buildResultDoc({
    stage: 'layers', resultId: newId, kind: 'derive', op: 'clean', status: 'ok',
    inputs: [{
      path: String(layer.path || ''),
      sha256: sha256File(resolveArtifactPath(workspaceDir, String(layer.path || ''))),
      source: { resultId: result.id, index: row },
    }],
    outputs: [{
      path: path.posix.join(relDir, 'clean.png'),
      sha256: sha,
      role: 'layer',
    }],
    params: { prompt, seed: seed === undefined ? null : seed, method, script: path.basename(scriptPath) },
    display,
  }))
  snapshotOriginal(path.join(workspaceDir, relDir), path.join(workspaceDir, relDir, 'clean.png'))

  const commit = await commitWorkspace(workspaceDir, 'derive ' + task.id + ' ' + newId + ' (clean ' + result.id + '#' + row + ')')
  return { resultId: newId, kind: 'derive', op: 'clean', sources: [{ resultId: result.id, index: row }], dir: relDir, display, method, commit: commit.ok ? '已提交' : commit.message }
}
