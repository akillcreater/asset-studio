/**
 * 精灵流低成本评审（5.40.76）：contact sheet + 结构事实。
 * 复用 sprite 帧文件与 Pillow；只读，不改帧/版本，也不自动宣称审美通过。
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { runBinary } from './exec.js'
import { spriteTaskView, spriteFrameHistorySummary } from './sprite-deliverable.js'
import { spritePendingEdits } from './sprite-frame-edit.js'

const SPRITE_REVIEWER = fileURLToPath(new URL('../../engines/scene-render/sprite_review.py', import.meta.url))

export function defaultSpriteReviewFrames(view, changedFrames = [], pendingFrames = []) {
  const total = Number(view.frameCount) || 0
  if (total < 1) return []
  const base = [...new Set([
    0, Math.floor((total - 1) * 0.25), Math.floor((total - 1) * 0.5),
    Math.floor((total - 1) * 0.75), total - 1,
  ])]
  const out = base.slice()
  for (const index of changedFrames.concat(pendingFrames)) {
    const value = Number(index)
    if (Number.isInteger(value) && value >= 0 && value < total && !out.includes(value) && out.length < 12) out.push(value)
  }
  return out.sort((a, b) => a - b)
}

export async function runSpriteReview({ workspaceDir, task, cfg = {}, frames, cols, tileWidth, force = false }) {
  if (!task || task.deliverableKind !== 'sprite') throw new Error('不是精灵交付任务：' + (task && task.id))
  const view = spriteTaskView(task, workspaceDir)
  const total = Number(view.frameCount) || 0
  if (total < 1) throw new Error('精灵没有帧，无法评审：' + view.assetId)
  const pending = spritePendingEdits(workspaceDir, task).map((row) => Number(row.frameIndex))
  const history = spriteFrameHistorySummary(task, workspaceDir)
  const changedFrames = history.changedFrames.map((row) => Number(row.frameIndex))
  let sampleFrames = frames === undefined ? defaultSpriteReviewFrames(view, changedFrames, pending) : frames
  if (!Array.isArray(sampleFrames) || sampleFrames.length < 1 || sampleFrames.length > 12) throw new Error('sprite_review frames 必须是 1–12 个帧号的数组')
  sampleFrames = Array.from(new Set(sampleFrames.map(Number))).sort((a, b) => a - b)
  for (const frame of sampleFrames) if (!Number.isInteger(frame) || frame < 0 || frame >= total) throw new Error('sprite_review 帧号必须是 0–' + (total - 1) + ' 的整数：' + String(frame))
  const columns = cols === undefined ? Math.min(4, sampleFrames.length) : Number(cols)
  if (!Number.isInteger(columns) || columns < 1 || columns > 6) throw new Error('sprite_review cols 必须是 1–6 的整数')
  const tile = tileWidth === undefined ? Math.min(960, Math.max(16, Number(view.canvas && view.canvas.w) || 96)) : Number(tileWidth)
  if (!Number.isInteger(tile) || tile < 16 || tile > 960) throw new Error('sprite_review tileWidth 必须是 16–960 的整数')
  const dir = path.join(workspaceDir, 'tasks', task.id, 'sprite', 'review')
  const sig = createHash('sha1').update([view.digest, sampleFrames.join(','), columns, tile].join('|')).digest('hex').slice(0, 12)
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
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-sprite-review-'))
    const planPath = path.join(tempDir, 'plan.json')
    const changedSet = new Set(changedFrames)
    const pendingSet = new Set(pending)
    const plan = {
      taskId: task.id, title: task.title || '', assetId: view.assetId, version: view.version, fps: view.fps, loop: view.loop,
      canvas: view.canvas, anchor: view.anchor, sampleFrames, cols: columns, tileWidth: tile,
      frames: view.frames.map((frame) => ({
        index: Number(frame.index), file: frame.abs || '', changed: changedSet.has(Number(frame.index)),
        pending: pendingSet.has(Number(frame.index)),
      })),
    }
    fs.writeFileSync(planPath, JSON.stringify(plan), 'utf8')
    try {
      const rendered = await runBinary(String(cfg && cfg.python || '').trim() || 'python', [
        SPRITE_REVIEWER, '--plan', planPath, '--out', abs,
      ], { timeoutMs: 120000 })
      if (!rendered || !rendered.ok || !rendered.parsed || !rendered.parsed.ok) {
        const detail = rendered && (rendered.parsed && rendered.parsed.error || rendered.error || rendered.stderr || '')
        throw new Error('精灵评审图渲染失败：' + String(detail || '未知错误').trim().slice(0, 1600))
      }
      facts = rendered.parsed.facts || null
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  }
  const allFacts = {
    ...(facts || {}),
    frameCount: total, uniqueFrameCount: new Set(view.frames.map((frame) => frame.sha256).filter(Boolean)).size,
    changedFrameCount: history.changedFrameCount, pendingCount: pending.length,
    changedFrames: history.changedFrames.map((row) => ({ frameIndex: row.frameIndex, revisionCount: row.revisionCount })),
    pendingFrames: pending.slice(),
    missingFramesFromView: view.frames.filter((frame) => frame.exists === false).map((frame) => frame.index),
    dirtyFrames: view.frames.filter((frame) => frame.dirty === true).map((frame) => frame.index),
  }
  const result = {
    taskId: task.id, title: task.title || '', assetId: view.assetId, version: view.version, digest: view.digest,
    frameCount: total, fps: view.fps, loop: view.loop, canvas: view.canvas, anchor: view.anchor,
    frames: sampleFrames, cols: columns, tileWidth: tile, cached,
    sheetPath: abs, sheetRelative: path.posix.join('tasks', task.id, 'sprite', 'review', fileName),
    facts: allFacts,
  }
  fs.writeFileSync(recordPath, JSON.stringify(result, null, 2) + '\n', 'utf8')
  return result
}

export function renderSpriteReviewText(result) {
  const f = result.facts || {}
  const n = (value) => (value === null || value === undefined ? '—' : String(value))
  const range = f.bboxRanges
  const seam = f.loopSeam
  const cov = f.alphaCoverage
  const lines = [
    '精灵评审 · ' + result.taskId + (result.title ? '「' + result.title + '」' : '') + ' · ' + result.assetId + ' v' + result.version + ' · digest ' + String(result.digest || '').slice(0, 23) + '…',
    'contact sheet：' + result.sheetPath,
    '采样帧 ' + result.frames.join(', ') + ' · ' + result.cols + ' 列 · tile ' + result.tileWidth + ' · ' + (result.cached ? '缓存命中' : '新生成'),
    '规格：' + f.frameCount + ' 帧 · ' + result.canvas.w + '×' + result.canvas.h + ' · ' + result.fps + 'fps · loop ' + result.loop + ' · anchor ' + (result.anchor ? result.anchor.x + ',' + result.anchor.y : '—'),
    '结构：唯一帧 ' + n(f.uniqueFrameCount) + ' · 变化帧 ' + n(f.changedFrameCount) + ' · 待保存 ' + n(f.pendingCount) + ' · 缺失 ' + n((f.missingFrames || f.missingFramesFromView || []).length) + ' · 空帧 ' + n((f.emptyFrames || []).length),
    'alpha 覆盖：均 ' + n(cov && cov.avgCoverage) + ' · 最小 ' + n(cov && cov.minCoverage) + ' · 最大 ' + n(cov && cov.maxCoverage),
    'bbox 波动：top ' + n(range && range.top) + ' · bottom ' + n(range && range.bottom) + ' · left ' + n(range && range.left) + ' · right ' + n(range && range.right) + ' px',
    seam ? ('首尾接缝：meanAbsDiff ' + n(seam.meanAbsDiff) + ' · changedPixelRatio ' + n(seam.changedPixelRatio)) : '首尾接缝：—',
    '这是低成本预审；facts 只作证据，不是审美通过。通过与否请结合图、skill 或人判。',
  ]
  if (f.changedFrames && f.changedFrames.length) lines.splice(4, 0, '变化帧：' + f.changedFrames.slice(0, 24).map((row) => 'f' + row.frameIndex + '(rev' + row.revisionCount + ')').join(' · ') + (f.changedFrames.length > 24 ? ' …' : ''))
  return lines.join('\n')
}
