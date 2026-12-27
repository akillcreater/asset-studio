/**
 * 导演台全片低成本评审 v0（5.40.69）：一张采样 contact sheet + 只读 QA 事实。
 * 用与导出相同的 Pillow draw_visual_frame，但不编 MP4、不需要确认；不改 scene。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { runBinary } from './exec.js'
import { sceneDeliverableState, sceneRenderPlan, sceneTaskView } from './scene-deliverable.js'
import { probeClipMotion } from './scene-probe.js'

const SCENE_REVIEWER = fileURLToPath(new URL('../../engines/scene-render/scene_review.py', import.meta.url))

export function defaultReviewFrames(durationFrames) {
  const total = Math.max(1, Number(durationFrames) || 1)
  return [...new Set([0, Math.floor(total * 0.25), Math.floor(total * 0.5), Math.floor(total * 0.75), total - 1])]
    .filter((frame) => frame >= 0 && frame < total)
}

function clipDrawsAt(clip, frame) {
  if (clip.visible === false) return false
  const local = frame - Number(clip.startFrame || 0)
  if (local < 0 || local >= Number(clip.durationFrames || 0)) return false
  const motion = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames[local] : null
  const transform = motion || clip.transform || {}
  const scale = transform.scale === undefined ? 1 : Number(transform.scale)
  const opacity = motion && motion.opacity !== undefined ? Number(motion.opacity) : (clip.opacity === undefined ? 1 : Number(clip.opacity))
  return scale > 0 && opacity > 0
}

function framesRanges(flags) {
  const ranges = []
  let start = -1
  for (let index = 0; index <= flags.length; index += 1) {
    const active = index < flags.length && flags[index]
    if (active && start < 0) start = index
    if (!active && start >= 0) { ranges.push({ from: start, to: index - 1, frames: index - start }); start = -1 }
  }
  return ranges
}

/** 确定性 QA 事实：按帧覆盖、可见区间、问题、动作探针摘要。 */
export function analyzeSceneReview(view) {
  const duration = Number(view.durationFrames) || 1
  const visualFlags = []
  const audioFlags = []
  const activeCodeLayers = (view.codeLayers || []).filter((layer) => !(layer.problems && layer.problems.length))
  for (let frame = 0; frame < duration; frame += 1) {
    let visual = false
    for (const clip of view.clips || []) if (clipDrawsAt(clip, frame)) { visual = true; break }
    if (!visual) {
      for (const clip of view.actorClips || []) {
        if (clip.visible === false || Number(clip.opacity) <= 0) continue
        const step = Array.isArray(clip.trace) ? clip.trace[frame - Number(clip.startFrame || 0)] : null
        if (step) { visual = true; break }
      }
    }
    if (!visual) visual = activeCodeLayers.some((layer) => frame >= Number(layer.startFrame || 0) && frame < Number(layer.startFrame || 0) + Number(layer.durationFrames || 0))
    visualFlags.push(visual)
    audioFlags.push((view.audioClips || []).some((clip) => frame >= Number(clip.startFrame || 0) && frame < Number(clip.startFrame || 0) + Number(clip.durationFrames || 0)))
  }
  const covered = visualFlags.filter(Boolean).length
  const audioCovered = audioFlags.filter(Boolean).length
  const visualRanges = framesRanges(visualFlags)
  const gaps = framesRanges(visualFlags.map((value) => !value))
  const warnings = []
  const problems = []
  for (const problem of view.problems || []) problems.push(String(problem.clipId || 'scene') + '：' + String(problem.message || problem))
  for (const problem of view.actorProblems || []) problems.push(String(problem.actorClipId || 'actor') + '：' + String(problem.message || problem))
  if (problems.length) warnings.push({ id: 'problems', severity: 'error', message: problems.length + ' 个引用 / actor 问题：' + problems.slice(0, 4).join('；') })
  for (const track of view.lipTracks || []) {
    if (track.levelsNotice) warnings.push({ id: 'lip-levels:' + track.trackId, severity: 'info', message: '口型轨 ' + track.trackId + ' ' + track.levelsNotice })
  }
  if (view.clips.length + view.audioClips.length + view.codeLayers.length + view.actorClips.length === 0) warnings.push({ id: 'empty-scene', severity: 'error', message: '场景没有任何 clip / code layer / actor 实例' })
  if (covered === 0) warnings.push({ id: 'no-visual-coverage', severity: 'error', message: '整段没有可见画面（clips/actor/codeLayers 都没覆盖）' })
  const midGaps = gaps.filter((range) => range.from > 0 && range.to < duration - 1)
  if (midGaps.length) warnings.push({ id: 'blank-ranges', severity: 'warn', message: '中间空画面：' + midGaps.slice(0, 5).map((range) => 'f' + range.from + '–f' + range.to).join('，') + (midGaps.length > 5 ? '…' : '') })
  if (covered > 0 && covered < duration) {
    const head = visualRanges.length ? visualRanges[0].from : null
    const tail = visualRanges.length ? visualRanges[visualRanges.length - 1].to : null
    warnings.push({ id: 'partial-coverage', severity: 'info', message: '画面覆盖 ' + covered + '/' + duration + ' 帧 · 首可见 f' + head + ' · 末可见 f' + tail })
  }
  if (!(view.audioClips || []).length) warnings.push({ id: 'no-audio-clips', severity: 'info', message: '没有音频 clip（可能是刻意静音）' })
  const motions = []
  for (const clip of view.clips || []) {
    if (!clip.motion) continue
    try {
      const report = probeClipMotion(view, clip.clipId, { samples: [] })
      motions.push({
        clipId: clip.clipId,
        firstVisibleFrame: report.summary.firstVisibleFrame, lastVisibleFrame: report.summary.lastVisibleFrame,
        visibleFrameCount: report.summary.visibleFrameCount,
        scale: [report.summary.minScale, report.summary.maxScale],
      })
      if (!report.summary.visibleFrameCount) warnings.push({ id: 'motion-invisible:' + clip.clipId, severity: 'warn', message: '动作脚本 ' + clip.clipId + ' 在所有帧都不可见（scale0/opacity0/出画/隐藏）' })
    } catch (failure) {
      warnings.push({ id: 'motion-probe:' + clip.clipId, severity: 'warn', message: '动作探针失败：' + String((failure && failure.message) || failure) })
    }
  }
  return {
    frames: duration,
    coverage: {
      visual: { coveredFrames: covered, ratio: duration ? Math.round(covered / duration * 1000) / 1000 : 0, firstVisibleFrame: visualRanges.length ? visualRanges[0].from : null, lastVisibleFrame: visualRanges.length ? visualRanges[visualRanges.length - 1].to : null },
      audio: { coveredFrames: audioCovered, ratio: duration ? Math.round(audioCovered / duration * 1000) / 1000 : 0 },
      gaps: gaps.slice(0, 20),
    },
    motions: motions.slice(0, 30),
    problems, warnings,
    ok: !warnings.some((warning) => warning.severity === 'error'),
  }
}

export async function runSceneReview({ workspaceDir, task, cfg = {}, frames, cols, tileWidth, force = false }) {
  const view = sceneTaskView(task, workspaceDir)
  const state = sceneDeliverableState(task, workspaceDir)
  const duration = Number(view.durationFrames) || 1
  let sampleFrames = frames === undefined ? defaultReviewFrames(duration) : frames
  if (!Array.isArray(sampleFrames) || sampleFrames.length < 1 || sampleFrames.length > 12) throw new Error('scene_review frames 必须是 1–12 个帧号的数组')
  sampleFrames = Array.from(new Set(sampleFrames.map(Number)))
  for (const frame of sampleFrames) if (!Number.isInteger(frame) || frame < 0 || frame >= duration) throw new Error('scene_review 帧号必须是 0–' + (duration - 1) + ' 的整数：' + String(frame))
  const columns = cols === undefined ? Math.min(3, sampleFrames.length) : Number(cols)
  if (!Number.isInteger(columns) || columns < 1 || columns > 6) throw new Error('scene_review cols 必须是 1–6 的整数')
  const tile = tileWidth === undefined ? 480 : Number(tileWidth)
  if (!Number.isInteger(tile) || tile < 160 || tile > 960) throw new Error('scene_review tileWidth 必须是 160–960 的整数')
  const qa = analyzeSceneReview(view)
  const dir = path.join(workspaceDir, 'tasks', task.id, 'scene', 'review')
  const sig = createHash('sha1').update([state.digest, sampleFrames.join(','), columns, tile].join('|')).digest('hex').slice(0, 12)
  const fileName = 'sheet-' + sig + '.png'
  const abs = path.join(dir, fileName)
  let cached = false
  if (!force && fs.existsSync(abs)) cached = true
  else {
    fs.mkdirSync(dir, { recursive: true })
    const plan = sceneRenderPlan(task, workspaceDir)
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-review-'))
    const planPath = path.join(tempDir, 'plan.json')
    fs.writeFileSync(planPath, JSON.stringify(plan), 'utf8')
    try {
      const rendered = await runBinary(String(cfg && cfg.python || '').trim() || 'python', [
        SCENE_REVIEWER, '--plan', planPath, '--out', abs, '--frames', sampleFrames.join(','), '--cols', String(columns), '--tile-width', String(tile),
      ], { timeoutMs: 120000 })
      if (!rendered || !rendered.ok || !rendered.parsed || !rendered.parsed.ok) {
        const detail = rendered && (rendered.parsed && rendered.parsed.error || rendered.error || rendered.stderr || '')
        throw new Error('场景预览渲染失败：' + String(detail || '未知错误').trim().slice(0, 1600))
      }
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  }
  const result = {
    taskId: task.id, title: task.title, revision: view.revision, digest: state.digest,
    frames: sampleFrames, cols: columns, tileWidth: tile, cached,
    sheetPath: abs, sheetRelative: path.posix.join('tasks', task.id, 'scene', 'review', fileName),
    qa,
  }
  fs.writeFileSync(path.join(dir, 'sheet-' + sig + '.json'), JSON.stringify({ ...result, frames: sampleFrames }, null, 2) + '\n', 'utf8')
  return result
}

export function renderSceneReviewText(result) {
  const qa = result.qa || {}
  const frameText = (value) => value === null || value === undefined ? '无' : 'f' + value
  const lines = [
    '导演台全片评审 · ' + result.taskId + (result.title ? '「' + result.title + '」' : '') + ' · revision ' + result.revision + ' · digest ' + String(result.digest || '').slice(0, 23) + '…',
    'contact sheet：' + result.sheetPath,
    '采样帧 ' + result.frames.join(', ') + ' · ' + result.cols + ' 列 · tile ' + result.tileWidth + ' · ' + (result.cached ? '缓存命中' : '新生成'),
    '画面覆盖：' + qa.coverage.visual.coveredFrames + '/' + qa.frames + ' 帧（' + Math.round(qa.coverage.visual.ratio * 100) + '%）'
      + ' · 首可见 ' + frameText(qa.coverage.visual.firstVisibleFrame) + ' · 末可见 ' + frameText(qa.coverage.visual.lastVisibleFrame)
      + ' · 音频覆盖 ' + qa.coverage.audio.coveredFrames + '/' + qa.frames,
  ]
  if (qa.motions && qa.motions.length) lines.push('动作脚本摘要：' + qa.motions.slice(0, 8).map((motion) => motion.clipId + ' ' + frameText(motion.firstVisibleFrame) + '–' + frameText(motion.lastVisibleFrame)).join(' · '))
  if (qa.warnings && qa.warnings.length) {
    lines.push('基础 QA：' + (qa.ok ? '无 error' : '有 error'))
    for (const warning of qa.warnings.slice(0, 8)) lines.push(' ' + (warning.severity === 'error' ? '✗' : warning.severity === 'warn' ? '⚠' : 'ℹ') + ' ' + warning.message)
  } else lines.push('基础 QA：无 warnings')
  lines.push('透明背景按导出习惯压黑。此表是模型低成本预审，不是最终验收；要像人一样看视频，仍需导出 MP4 或人审。')
  return lines.join('\n')
}
