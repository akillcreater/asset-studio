/**
 * 图层流低成本评审（5.40.77）：选一个轮次，生成 layer contact sheet + 结构事实。
 * 只读，不改 keeps/确认/版本；事实不代替审美或偏移审计。
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { runBinary } from './exec.js'
import { auditTask } from './audit.js'
import { layerRead } from './layer-read.js'

const LAYER_REVIEWER = fileURLToPath(new URL('../../engines/scene-render/layer_review.py', import.meta.url))

export async function runLayerReview({ workspaceDir, task, cfg = {}, resultId, indexes, cols, tileWidth, force = false }) {
  if (!task || String(task.deliverableKind || 'layer-stack') !== 'layer-stack') throw new Error('不是图层交付任务：' + (task && task.id))
  const round = layerRead(task, workspaceDir, { detail: 'round', resultId })
  const all = round.layers
  if (!all.length) throw new Error('轮次没有层，无法评审：' + round.round.id)
  let chosen
  if (indexes === undefined) {
    if (all.length > 24) throw new Error('这个轮次有 ' + all.length + ' 层（>24），请用 indexes 指定要评审的层号（最多24个）')
    chosen = all
  } else {
    if (!Array.isArray(indexes) || indexes.length < 1 || indexes.length > 24) throw new Error('layer_review indexes 必须是 1–24 个层号')
    const ordered = Array.from(new Set(indexes.map(Number))).sort((a, b) => a - b)
    chosen = ordered.map((index) => all.find((layer) => Number(layer.index) === index)).filter(Boolean)
    if (chosen.length !== ordered.length) throw new Error('layer_review indexes 含不存在的层号')
  }
  const columns = cols === undefined ? Math.min(3, chosen.length) : Number(cols)
  if (!Number.isInteger(columns) || columns < 1 || columns > 6) throw new Error('layer_review cols 必须是 1–6 的整数')
  const tile = tileWidth === undefined ? 240 : Number(tileWidth)
  if (!Number.isInteger(tile) || tile < 64 || tile > 960) throw new Error('layer_review tileWidth 必须是 64–960 的整数')
  const dir = path.join(workspaceDir, 'tasks', task.id, 'layers', 'review')
  const sig = createHash('sha1').update([
    round.digest, round.round.id, chosen.map((layer) => layer.index + ':' + (layer.sha256 || '') + ':' + (layer.kept ? 1 : 0)).join(','),
    columns, tile,
  ].join('|')).digest('hex').slice(0, 12)
  const fileName = 'sheet-' + sig + '.png'
  const abs = path.join(dir, fileName)
  const recordPath = path.join(dir, 'sheet-' + sig + '.json')
  let cached = false
  let facts = null
  if (!force && fs.existsSync(abs) && fs.existsSync(recordPath)) {
    try { facts = JSON.parse(fs.readFileSync(recordPath, 'utf8')).facts || null; cached = Boolean(facts) } catch (failure) { facts = null }
  }
  if (!cached) {
    fs.mkdirSync(dir, { recursive: true })
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-layer-review-'))
    const planPath = path.join(tempDir, 'plan.json')
    const plan = {
      taskId: task.id, title: task.title || '', resultId: round.round.id,
      cols: columns, tileWidth: tile,
      layers: chosen.map((layer) => ({
        index: layer.index, file: layer.abs || '', name: layer.name || '', kept: layer.kept === true, bytes: layer.bytes || 0,
      })),
    }
    fs.writeFileSync(planPath, JSON.stringify(plan), 'utf8')
    try {
      const rendered = await runBinary(String(cfg && cfg.python || '').trim() || 'python', [
        LAYER_REVIEWER, '--plan', planPath, '--out', abs,
      ], { timeoutMs: 120000 })
      if (!rendered || !rendered.ok || !rendered.parsed || !rendered.parsed.ok) {
        const detail = rendered && (rendered.parsed && rendered.parsed.error || rendered.error || rendered.stderr || '')
        throw new Error('图层评审图渲染失败：' + String(detail || '未知错误').trim().slice(0, 1600))
      }
      facts = rendered.parsed.facts || null
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  }
  const audit = auditTask({ workspaceDir, task })
  const allFacts = { ...(facts || {}), keptIndexes: chosen.filter((layer) => layer.kept).map((layer) => layer.index), selectedIndexes: chosen.map((layer) => layer.index) }
  const result = {
    taskId: task.id, title: task.title || '', digest: round.digest, resultId: round.round.id, round: round.round,
    layers: chosen.map((layer) => layer.index), cols: columns, tileWidth: tile, cached,
    sheetPath: abs, sheetRelative: path.posix.join('tasks', task.id, 'layers', 'review', fileName),
    facts: allFacts,
    audit: { level: audit.level, ok: audit.ok, summary: audit.summary, counts: audit.counts },
  }
  fs.writeFileSync(recordPath, JSON.stringify(result, null, 2) + '\n', 'utf8')
  return result
}

export function renderLayerReviewText(result) {
  const f = result.facts || {}
  const cov = f.alphaCoverage
  const lines = [
    '图层评审 · ' + result.taskId + (result.title ? '「' + result.title + '」' : '') + ' · 轮次 ' + result.resultId + ' · digest ' + String(result.digest || '').slice(0, 23) + '…',
    'contact sheet：' + result.sheetPath,
    '层 #' + result.layers.join(' #') + ' · ' + result.cols + ' 列 · tile ' + result.tileWidth + ' · ' + (result.cached ? '缓存命中' : '新生成'),
    '结构：' + f.layerCount + ' 层 · 可读 ' + f.readableLayers + ' · 缺失 ' + (f.missingLayers || []).length + ' · 空层 ' + (f.emptyLayers || []).length + ' · kept ' + (f.keptIndexes || []).length + ' · ' + f.totalBytes + ' bytes',
    'alpha 覆盖：均 ' + (cov && cov.avg !== null ? cov.avg : '—') + ' · 最小 ' + (cov && cov.min !== null ? cov.min : '—') + ' · 最大 ' + (cov && cov.max !== null ? cov.max : '—'),
    '偏移审计：' + result.audit.level + ' · ' + result.audit.summary,
    '事实不是审美通过；看 contact sheet 或 task_audit 明细，结合人/skill 判断。',
  ]
  if (f.missingLayers && f.missingLayers.length) lines.push('缺失层：#' + f.missingLayers.join(' #'))
  if (f.emptyLayers && f.emptyLayers.length) lines.push('空层：#' + f.emptyLayers.join(' #'))
  return lines.join('\n')
}
