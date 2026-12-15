/**
 * 导演台动作探针（5.40.64）：对一个视觉 clip 的 motionFrames 做确定性只读几何检查。
 *
 * 不打开 UI、不改 scene、不导出。结果只给当前 clip 的采样事实与（可选）断言失败项。
 * 几何使用轴对齐包围盒（rotation 后的 AABB），不判断 alpha / 审美。
 */

import { hasDepthTransform, projectedClipBBox } from './scene-25d.js'

const FIELDS = ['x', 'y', 'scale', 'rotation', 'opacity', 'z', 'rotationX', 'rotationY', 'perspective']
const probeCache = new Map()

function round(value, digits = 2) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  const result = Math.round(value * factor) / factor
  return Object.is(result, -0) ? 0 : result
}

function clipKey(view, clip) {
  const canvas = view.canvas || {}
  return [
    clip.clipId, clip.assetId, clip.assetVersion, clip.startFrame, clip.durationFrames, clip.inFrame, clip.speed, clip.loop,
    clip.visible, clip.opacity, JSON.stringify(clip.transform || {}), clip.motion && clip.motion.sha256,
    JSON.stringify((clip.motion && clip.motion.params) || {}), view.fps, canvas.w, canvas.h,
    clip.version && clip.version.sha256, clip.version && clip.version.fps, clip.version && clip.version.frameCount,
  ].join('|')
}

function dimsAt(clip, localFrame, view) {
  const isSprite = clip.asset && clip.asset.assetType === 'sprite'
  if (!isSprite) {
    const w = Number(clip.version && clip.version.w) || 0
    const h = Number(clip.version && clip.version.h) || 0
    return w > 0 && h > 0 ? { w, h } : null
  }
  const frames = Array.isArray(clip.frames) ? clip.frames : []
  if (!frames.length) return null
  const sourceFps = Number(clip.version && clip.version.fps) || Number(view.fps) || 24
  let at = Number(clip.inFrame || 0) + Math.floor(localFrame * Number(clip.speed || 1) * sourceFps / (Number(view.fps) || 24))
  const loops = clip.loop === 'loop' || (clip.loop === 'inherit' && clip.version && clip.version.loop !== false)
  if (loops) at = ((at % frames.length) + frames.length) % frames.length
  const frame = at >= 0 && at < frames.length ? frames[at] : null
  if (!frame || frame.exists === false) return null
  const w = Number(frame.w) || 0
  const h = Number(frame.h) || 0
  return w > 0 && h > 0 ? { w, h } : null
}

function classify(clip, item, dims, view, localFrame) {
  const cw = Number(view.canvas && view.canvas.w) || 0
  const ch = Number(view.canvas && view.canvas.h) || 0
  const centerX = cw / 2 + Number(item.x || 0)
  const centerY = ch / 2 + Number(item.y || 0)
  const scale = Number(item.scale)
  const opacity = Number(item.opacity)
  const rotation = Number(item.rotation || 0)
  let bbox = null
  if (dims && scale > 0) {
    const w = dims.w * scale
    const h = dims.h * scale
    if (hasDepthTransform(item)) {
      const projected = projectedClipBBox({ width: dims.w, height: dims.h, transform: item, canvasWidth: cw, canvasHeight: ch })
      if (projected) bbox = projected.map((value) => round(value))
    } else {
      const radians = rotation * Math.PI / 180
      const halfW = (Math.abs(Math.cos(radians)) * w + Math.abs(Math.sin(radians)) * h) / 2
      const halfH = (Math.abs(Math.sin(radians)) * w + Math.abs(Math.cos(radians)) * h) / 2
      bbox = [round(centerX - halfW), round(centerY - halfH), round(centerX + halfW), round(centerY + halfH)]
    }
  }
  let state = 'inside'
  if (clip.visible === false) state = 'hidden'
  else if (!(opacity > 0)) state = 'opacity0'
  else if (!(scale > 0)) state = 'scale0'
  else if (!bbox) state = 'unknown-size'
  else {
    const intersect = bbox[0] < cw && bbox[2] > 0 && bbox[1] < ch && bbox[3] > 0
    if (!intersect) state = 'outside'
    else if (bbox[0] < 0 || bbox[1] < 0 || bbox[2] > cw || bbox[3] > ch) state = 'partial'
    else state = 'inside'
  }
  return {
    localFrame, frame: Number(clip.startFrame) + localFrame,
    center: [round(centerX), round(centerY)], x: round(Number(item.x || 0)), y: round(Number(item.y || 0)),
    scale: round(scale, 4), rotation: round(rotation, 4), opacity: round(opacity, 4),
    ...(hasDepthTransform(item) ? { z: round(Number(item.z) || 0), rotationX: round(Number(item.rotationX) || 0), rotationY: round(Number(item.rotationY) || 0), perspective: round(item.perspective === undefined ? 1200 : Number(item.perspective)) } : {}), state,
    visible: state === 'inside' || state === 'partial', bbox,
  }
}

function analyze(view, clip) {
  const key = clipKey(view, clip)
  if (probeCache.has(key)) return probeCache.get(key)
  const frames = Array.isArray(clip.motion && clip.motion.frames) ? clip.motion.frames : []
  const all = frames.map((item, localFrame) => classify(clip, item, dimsAt(clip, localFrame, view), view, localFrame))
  const visible = all.filter((item) => item.visible)
  const scales = all.map((item) => item.scale)
  const opacities = all.map((item) => item.opacity)
  const result = {
    clipId: clip.clipId, startFrame: clip.startFrame, durationFrames: clip.durationFrames,
    sha256: String((clip.motion && clip.motion.sha256) || ''), all,
    summary: {
      firstVisibleFrame: visible.length ? visible[0].frame : null,
      lastVisibleFrame: visible.length ? visible[visible.length - 1].frame : null,
      visibleFrameCount: visible.length,
      minScale: scales.length ? Math.min(...scales) : null,
      maxScale: scales.length ? Math.max(...scales) : null,
      minOpacity: opacities.length ? Math.min(...opacities) : null,
      maxOpacity: opacities.length ? Math.max(...opacities) : null,
      lastState: all.length ? all[all.length - 1].state : null,
      geometry: 'AABB after rotation, ignores alpha',
    },
  }
  if (probeCache.size > 300) probeCache.clear()
  probeCache.set(key, result)
  return result
}

function normalFrames(value) {
  if (!Array.isArray(value)) return null
  if (value.length > 32) throw new Error('expect 帧列表最多 32 个')
  for (const item of value) {
    if (!Number.isInteger(item) || item < 0) throw new Error('expect 帧必须是非负整数：' + String(item))
  }
  return value
}

function defaultSamples(clip) {
  if (clip.durationFrames <= 1) return [clip.startFrame]
  const last = clip.startFrame + clip.durationFrames - 1
  return [...new Set([0, 0.25, 0.5, 0.75].map((t) => clip.startFrame + Math.floor(clip.durationFrames * t)).concat(last))]
    .filter((f) => f >= clip.startFrame && f <= last)
}

function checkReadout(analysis, clip, expect) {
  if (expect === undefined || expect === null) return null
  if (typeof expect !== 'object' || Array.isArray(expect)) throw new Error('expect 必须是对象')
  const allowed = ['visibleAt', 'invisibleAt', 'fullyOutAt', 'nonDecreasing', 'minScale', 'maxScale', 'minOpacity', 'maxOpacity']
  for (const key of Object.keys(expect)) if (!allowed.includes(key)) throw new Error('expect 未知字段：' + key)
  const failed = []
  let total = 0
  const byFrame = new Map(analysis.all.map((item) => [item.frame, item]))
  const frameChecks = (name, test, message) => {
    const frames = normalFrames(expect[name])
    if (!frames) return
    for (const frame of frames) {
      total += 1
      const item = byFrame.get(frame)
      if (!item) { failed.push({ check: name + ' ' + frame, detail: '不在 clip 有效帧 ' + clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1) + ' 内' }); continue }
      if (!test(item)) failed.push({ check: name + ' ' + frame, detail: message(item) })
    }
  }
  frameChecks('visibleAt', (item) => item.visible, (item) => '实际 ' + item.state)
  frameChecks('invisibleAt', (item) => !item.visible, (item) => '实际可见(' + item.state + ')')
  frameChecks('fullyOutAt', (item) => item.state === 'outside', (item) => '实际 ' + item.state)
  if (expect.nonDecreasing !== undefined) {
    if (!Array.isArray(expect.nonDecreasing)) throw new Error('expect.nonDecreasing 必须是字段数组')
    for (const field of expect.nonDecreasing) {
      if (!FIELDS.includes(field)) throw new Error('expect.nonDecreasing 未知字段：' + String(field))
      total += 1
      for (let i = 1; i < analysis.all.length; i += 1) {
        if (Number(analysis.all[i][field]) < Number(analysis.all[i - 1][field]) - 1e-9) {
          failed.push({ check: 'nonDecreasing ' + field, detail: 'f' + analysis.all[i - 1].frame + '→f' + analysis.all[i].frame + ' ' + analysis.all[i - 1][field] + '→' + analysis.all[i][field] })
          break
        }
      }
    }
  }
  for (const [name, field, op] of [
    ['minScale', 'scale', (a, b) => a < b], ['maxScale', 'scale', (a, b) => a > b],
    ['minOpacity', 'opacity', (a, b) => a < b], ['maxOpacity', 'opacity', (a, b) => a > b],
  ]) {
    if (expect[name] === undefined) continue
    if (!Number.isFinite(Number(expect[name]))) throw new Error('expect.' + name + ' 必须是数字')
    total += 1
    const actual = field === 'scale' ? (name === 'minScale' ? analysis.summary.minScale : analysis.summary.maxScale) : (name === 'minOpacity' ? analysis.summary.minOpacity : analysis.summary.maxOpacity)
    if (actual === null || op(actual, Number(expect[name]))) failed.push({ check: name, detail: field + ' 实际 ' + actual + '，期望 ' + (name.startsWith('min') ? '≥ ' : '≤ ') + expect[name] })
  }
  return { total, passed: total - failed.length, failed }
}

/** 只读探针：采样帧 + 整段 clip 摘要 + 可选 expect 断言。 */
export function probeClipMotion(view, clipId, options = {}) {
  const clip = (view.clips || []).find((item) => item.clipId === clipId)
  if (!clip) throw new Error('没有这个视觉 clip：' + String(clipId || '') + '（动作探针只支持视觉 clip）')
  if (!clip.motion || !Array.isArray(clip.motion.frames) || clip.motion.frames.length === 0) throw new Error('这个 clip 没有动作脚本：' + clipId)
  const analysis = analyze(view, clip)
  let sampleFrames = options.samples === undefined ? defaultSamples(clip) : normalFrames(options.samples)
  if (!sampleFrames) throw new Error('samples 必须是帧号数组')
  for (const frame of sampleFrames) if (frame < clip.startFrame || frame >= clip.startFrame + clip.durationFrames) throw new Error('sample frame 不在 clip 范围：' + frame)
  const sampleSet = new Set(sampleFrames)
  const samples = analysis.all.filter((item) => sampleSet.has(item.frame)).map((item) => ({ ...item, bbox: item.bbox || null }))
  const checks = checkReadout(analysis, clip, options.expect)
  return {
    clipId: clip.clipId, startFrame: clip.startFrame, durationFrames: clip.durationFrames,
    sha256: analysis.sha256, summary: analysis.summary,
    samples,
    checks, ok: checks ? checks.failed.length === 0 : true,
  }
}

/** 给场景详情用的一行摘要（不包含采样）。 */
export function motionProbeBrief(view, clip) {
  if (!clip || !clip.motion) return null
  try {
    const report = probeClipMotion(view, clip.clipId, { samples: [] })
    const s = report.summary
    return {
      summary: s, ok: report.ok,
      text: '探针：可见 ' + (s.firstVisibleFrame === null ? '无' : 'f' + s.firstVisibleFrame + '–f' + s.lastVisibleFrame + '（' + s.visibleFrameCount + ' 帧）')
        + ' · scale ' + round(s.minScale, 2) + '→' + round(s.maxScale, 2) + ' · opacity ' + round(s.minOpacity, 2) + '→' + round(s.maxOpacity, 2)
        + ' · 末帧 ' + s.lastState,
    }
  } catch (failure) {
    return { summary: null, ok: false, text: '探针失败：' + String((failure && failure.message) || failure) }
  }
}

export function renderProbeReport(report) {
  const s = report.summary
  const lines = [
    '动作探针 ' + report.clipId + ' · ' + (report.ok ? 'OK' : 'FAIL')
      + ' · clip ' + report.startFrame + '–' + (report.startFrame + report.durationFrames - 1) + ' · sha ' + String(report.sha256 || '').slice(0, 12),
    '摘要：首个可见 ' + (s.firstVisibleFrame === null ? '无' : 'f' + s.firstVisibleFrame) + ' · 最后可见 ' + (s.lastVisibleFrame === null ? '无' : 'f' + s.lastVisibleFrame)
      + ' · 可见 ' + s.visibleFrameCount + ' 帧 · scale ' + round(s.minScale, 4) + '→' + round(s.maxScale, 4)
      + ' · opacity ' + round(s.minOpacity, 4) + '→' + round(s.maxOpacity, 4) + ' · 末帧 ' + s.lastState,
  ]
  for (const sample of report.samples) {
    lines.push('f' + sample.frame + ' ' + sample.state + ' · center(' + sample.center[0] + ',' + sample.center[1] + ') scale ' + sample.scale
      + ' rot ' + sample.rotation + '° op ' + sample.opacity + (sample.bbox ? ' · bbox [' + sample.bbox.join(',') + ']' : ''))
  }
  if (!report.checks) lines.push('断言：未提供 expect（以上只是事实，不代表通过验收）')
  else if (report.checks.failed.length === 0) lines.push('断言 PASS：' + report.checks.passed + '/' + report.checks.total)
  else {
    lines.push('断言 FAIL：' + report.checks.failed.length + '/' + report.checks.total + ' 未通过')
    for (const item of report.checks.failed) lines.push('  ✗ ' + item.check + ' · ' + item.detail)
  }
  return lines.join('\n')
}
