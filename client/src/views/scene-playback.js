/**
 * 导演台预览播放 helper（B-114）：当前帧 stageDraws、按时间预载、时钟/帧率监控。
 * 纯字符串/数组计算，不依赖 React；SceneTaskView 用它们做绘制、预载与诊断。
 */
import { has25DTransform } from './scene-25d.js'

/** actor 的 stateFrame 按场景 fps 取源帧；循环状态取模，单次状态夹到最后一帧。 */
export function actorStateFrame(actor, stateName, stateFrame, fps) {
  const state = actor && actor.states ? actor.states[stateName] : null
  if (!state || !state.resolved) return null
  const frames = Array.isArray(state.resolved.frames) ? state.resolved.frames : []
  if (!frames.length) return null
  const count = frames.length
  const sourceFps = Number(state.resolved.fps) || fps
  const looping = state.loop === 'loop' || (state.loop !== 'once' && state.resolved.loop !== false)
  let at = Math.floor(Number(stateFrame) * sourceFps / fps)
  at = looping ? ((at % count) + count) % count : Math.max(0, Math.min(count - 1, at))
  return frames[at] || null
}

/** 把某一帧实际会绘制的视觉 clip / actor / mouth 解析成 canvas draw 清单。 */
export function collectStageDraws(input) {
  const clips = Array.isArray(input && input.clips) ? input.clips : []
  const actorClips = Array.isArray(input && input.actorClips) ? input.actorClips : []
  const actors = Array.isArray(input && input.actors) ? input.actors : []
  const fps = Number(input && input.fps) || 24
  const frame = Number(input && input.frame) || 0
  const { image: imageFor } = (input && input.api) || {}
  const dragPreview = input && input.dragPreview
  const stageDraws = []

  for (let index = 0; index < clips.length; index += 1) {
    const clip = clips[index]
    if (clip.visible === false) continue
    if (frame < clip.startFrame || frame >= clip.startFrame + clip.durationFrames) continue
    if (clip.asset && clip.asset.assetType === 'sprite' ? !(Array.isArray(clip.frames) && clip.frames.length > 0) : !clip.fileAbs) continue
    let src = ''
    if (clip.asset && clip.asset.assetType === 'sprite') {
      const frames = Array.isArray(clip.frames) ? clip.frames : []
      if (frames.length) {
        const sourceFps = Number(clip.version && clip.version.fps) || fps
        let at = Number(clip.inFrame || 0) + Math.floor((frame - clip.startFrame) * Number(clip.speed || 1) * sourceFps / fps)
        const loops = clip.loop === 'loop' || (clip.loop === 'inherit' && clip.version && clip.version.loop !== false)
        if (loops) at = ((at % frames.length) + frames.length) % frames.length
        if (at >= 0 && at < frames.length) {
          const imageFrame = frames[at]
          if (imageFrame && imageFrame.exists !== false && imageFrame.abs) src = imageFor(imageFrame.abs, imageFrame.sha256 || String(at))
        }
      }
    } else if (clip.asset && clip.asset.assetType === 'video') {
      const local = frame - clip.startFrame
      const videoPath = Array.isArray(clip.videoFrames) ? clip.videoFrames[local] : ''
      if (videoPath) src = imageFor(videoPath, '')
    } else {
      src = imageFor(clip.fileAbs, clip.version && clip.version.sha256 || String(clip.assetVersion || ''))
    }
    if (!src) continue
    const motion = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames[frame - clip.startFrame] : null
    const t = motion || clip.transform || {}
    const scale = t.scale === undefined ? 1 : Number(t.scale)
    const drawOpacity = motion && motion.opacity !== undefined ? Number(motion.opacity) : (clip.opacity === undefined ? 1 : Number(clip.opacity))
    if (!(scale > 0) || !(drawOpacity > 0)) continue
    const dragging = dragPreview && dragPreview.clipId === clip.clipId
    stageDraws.push({
      clipId: clip.clipId, src, index,
      x: dragging ? dragPreview.x : Number(t.x || 0), y: dragging ? dragPreview.y : Number(t.y || 0), rotation: Number(t.rotation || 0), scale,
      opacity: drawOpacity,
      smooth: !(clip.asset && clip.asset.assetType === 'sprite'),
      ...(has25DTransform(t) ? { depth: true, z: Number(t.z) || 0, rotationX: Number(t.rotationX) || 0, rotationY: Number(t.rotationY) || 0, perspective: t.perspective === undefined ? 1200 : Number(t.perspective) } : {}),
    })
  }
  for (let actorIndex = 0; actorIndex < actorClips.length; actorIndex += 1) {
    const actorClip = actorClips[actorIndex]
    if (actorClip.visible === false) continue
    const local = frame - Number(actorClip.startFrame)
    const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null
    if (!step) continue
    const actor = actors.find((item) => item.actorId === actorClip.actorId)
    const imageFrame = actorStateFrame(actor, step.state, step.stateFrame, fps)
    if (!imageFrame || imageFrame.exists === false || !imageFrame.abs) continue
    const t = actorClip.transform || {}
    stageDraws.push({
      clipId: 'actor:' + actorClip.actorClipId, src: imageFor(imageFrame.abs, imageFrame.sha256 || String(imageFrame.index)),
      index: clips.length + actorIndex, x: Number(t.x || 0), y: Number(t.y || 0), rotation: Number(t.rotation || 0), scale: Number(t.scale || 1),
      opacity: actorClip.opacity === undefined ? 1 : Number(actorClip.opacity), smooth: false,
    })
    const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : ''
    const mouth = actor && actor.mouth ? actor.mouth : null
    const mouthPatch = mouthKey && mouth && mouth.shapes ? mouth.shapes[mouthKey] : null
    const mouthResolved = mouthPatch && mouthPatch.resolved ? mouthPatch.resolved : null
    if (mouthResolved && mouthResolved.fileAbs) {
      const rad = Number(t.rotation || 0) * Math.PI / 180
      const scale = Number(t.scale || 1)
      const anchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null
      const dx = anchor ? Number(anchor.x || 0) : Number(mouth.slot && mouth.slot.x || 0)
      const dy = anchor ? Number(anchor.y || 0) : Number(mouth.slot && mouth.slot.y || 0)
      stageDraws.push({
        clipId: 'actor-mouth:' + actorClip.actorClipId, src: imageFor(mouthResolved.fileAbs, mouthResolved.sha256 || String(mouthResolved.assetId || mouthKey)),
        index: clips.length + actorIndex,
        x: (dx * Math.cos(rad) - dy * Math.sin(rad)) * scale + Number(t.x || 0),
        y: (dx * Math.sin(rad) + dy * Math.cos(rad)) * scale + Number(t.y || 0),
        rotation: Number(t.rotation || 0), scale, opacity: actorClip.opacity === undefined ? 1 : Number(actorClip.opacity), smooth: true,
      })
    }
  }
  return stageDraws
}

/** 预载窗口：约 1.25s，上限 90 帧、至少 12 帧（30fps→38）。 */
export function playbackLookaheadFrames(fps) {
  return Math.min(90, Math.max(12, Math.ceil((Number(fps) || 24) * 1.25)))
}

/** 当前帧起的 future sources（去重）= 即将需要的素材。 */
export function collectPlaybackPreload(input, from, duration) {
  const fps = Number(input && input.fps) || 24
  const end = Math.min(Math.max(0, Number(duration) - 1), Math.max(0, Number(from)) + playbackLookaheadFrames(fps))
  const seen = new Set()
  const out = []
  for (let frame = Math.max(0, Number(from)); frame <= end; frame += 1) {
    for (const draw of collectStageDraws({ ...input, frame, dragPreview: null })) {
      if (seen.has(draw.src)) continue
      seen.add(draw.src)
      out.push({ src: draw.src, clipId: draw.clipId, frame })
    }
  }
  return out
}

/** 时间驱动播放：按经过的时间取帧（慢机器跳帧，不把播放拖慢）。 */
export function playbackTargetFrame({ startFrame, startTime, now, fps, duration }) {
  const from = Math.max(0, Number(startFrame) || 0)
  const elapsed = Math.max(0, Number(now) - Number(startTime))
  const reached = from + Math.floor(elapsed * (Number(fps) || 24) / 1000)
  return Math.max(0, Math.min(Math.max(0, Number(duration) - 1), reached))
}

/** HTMLMediaElement.seekable 是否覆盖 wanted 秒；0 秒无需 seek，直接视为就绪。 */
export function audioSeekableAt(element, seconds) {
  const wanted = Number(seconds)
  if (!(wanted > 0.05)) return true
  if (!Number.isFinite(wanted)) return false
  const ranges = element && element.seekable
  if (!ranges || !ranges.length) return false
  for (let i = 0; i < ranges.length; i += 1) {
    const start = Number(ranges.start(i))
    const end = Number(ranges.end(i))
    if (Number.isFinite(start) && !Number.isNaN(end) && wanted >= start - 0.05 && wanted <= end + 0.05) return true
  }
  return false
}

/** 播放监控只读快照：最近一次播放的实测 fps、跳帧数、停顿时间。 */
export function createPlaybackMonitor() {
  let startFrame = 0
  let startTime = 0
  let lastFrame = 0
  let lastTime = 0
  let targetFps = 24
  let observed = 0
  let droppedFrames = 0
  let maxJumpFrames = 0
  return {
    reset(now, frame, fps) {
      const f = Math.max(0, Number(frame) || 0)
      startFrame = f; lastFrame = f; startTime = Number(now) || 0; lastTime = startTime
      targetFps = Number(fps) || 24; observed = 0; droppedFrames = 0; maxJumpFrames = 0
    },
    observe(now, frame) {
      const f = Number(frame) || 0
      const step = f - lastFrame
      if (step <= 0) return
      if (step > 1) droppedFrames += step - 1
      if (step - 1 > maxJumpFrames) maxJumpFrames = step - 1
      observed += 1; lastFrame = f; lastTime = Number(now) || lastTime
    },
    snapshot(now) {
      const span = lastTime - startTime
      const actual = span > 0 ? Math.round(observed * 1000 / span * 10) / 10 : 0
      const stalledMs = Math.max(0, Math.round(Number(now) - lastTime))
      return { targetFps, actualFps: actual, observedFrames: observed, droppedFrames, maxJumpFrames, stalledMs }
    },
  }
}

/** 图片缓存 entries：{img,loaded,error,requestedAt,loadedAt,failedAt}；onReady 供 React 触发重绘。 */
export function ensurePlaybackImage(cache, src, onReady) {
  let entry = cache.get(src)
  if (entry) return entry
  const img = new Image()
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
  entry = { img, loaded: false, error: false, requestedAt: now() }
  cache.set(src, entry)
  img.onload = () => { entry.loaded = true; entry.loadedAt = now(); if (typeof onReady === 'function') onReady(entry) }
  img.onerror = () => { entry.error = true; entry.failedAt = now(); if (typeof onReady === 'function') onReady(entry) }
  img.src = src
  return entry
}

/** 本帧素材、全缓存与最近播放时钟的只读汇总；SceneTaskView 的诊断行/大窗监控条共用。 */
export function summarizePlayback({ stageDraws, cache, monitor, now, playing, fps, frame, duration }) {
  let loaded = 0
  const missing = []
  const failed = []
  for (const draw of stageDraws) {
    const entry = cache.get(draw.src)
    if (entry && entry.loaded) loaded += 1
    else if (entry && entry.error) failed.push(draw.clipId)
    else missing.push(draw.clipId)
  }
  let loadedSources = 0
  let pendingSources = 0
  let failedSources = 0
  let loadSum = 0
  let loadCount = 0
  for (const entry of cache.values()) {
    if (entry.loaded) {
      loadedSources += 1
      if (entry.loadedAt !== undefined && entry.requestedAt !== undefined) { loadSum += Math.max(0, entry.loadedAt - entry.requestedAt); loadCount += 1 }
    } else if (entry.error) failedSources += 1
    else pendingSources += 1
  }
  const timing = monitor.snapshot(now)
  const waiting = Boolean(playing) && timing.stalledMs > Math.max(200, Math.round(3000 / Math.max(1, Number(fps) || 24)))
  const actual = Number(timing.actualFps || 0).toFixed(1)
  const parts = [
    playing ? '播放中' : '暂停',
    '实测 ' + actual + ' / ' + fps + ' fps',
    '本帧素材 ' + loaded + '/' + stageDraws.length,
    missing.length ? '未就绪 ' + missing.length + '（' + missing.join('、') + '）' : '',
    failed.length ? '失败 ' + failed.length + '（' + failed.join('、') + '）' : '',
    timing.droppedFrames ? '跳帧 ' + timing.droppedFrames : '',
    '预载队列 ' + pendingSources,
    '缓存 ' + loadedSources + ' 已载 / ' + failedSources + ' 失败' + (loadCount ? ' / 平均 ' + Math.round(loadSum / loadCount) + 'ms' : ''),
    waiting ? '等待素材 ' + Math.round(timing.stalledMs) + 'ms' : '',
  ].filter(Boolean)
  return {
    text: '播放诊断 · ' + parts.join(' · '),
    loaded, total: stageDraws.length, missing: missing.length, failed: failed.length,
    pendingSources, loadedSources, failedSources, actualFps: timing.actualFps,
    droppedFrames: timing.droppedFrames, maxJumpFrames: timing.maxJumpFrames,
    waiting, stalledMs: timing.stalledMs,
    lookaheadFrames: playbackLookaheadFrames(fps),
  }
}
