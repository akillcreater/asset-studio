/**
 * 导演台口型通道（5.40.56）：音频驱动 lips track → actor.mouth 的 shape key。
 *
 * 口型 patch 是 actor-local 的小 image 资产，由 actor.mouth.slot 指定嘴位（相对 body 中心像素）。
 * 插件只给机制（采样、fallback、合成），不规定资产怎么画。
 */

export const LIP_DEFAULT_THRESHOLDS = [0.12, 0.42]
export const LIP_DEFAULT_FPS = 60
export const LIP_MAX_MIN_HOLD_FRAMES = 240

/** analyze_lips 的 levels→嘴形 key 映射；默认 closed/half/open。 */
export function normalizeLipLabelMap(value) {
  let src = value
  if (Array.isArray(src)) {
    if (src.length !== 3) throw new Error('labelKeys 必须是 [low, mid, high] 三个嘴形 key')
    src = { low: src[0], mid: src[1], high: src[2] }
  }
  if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('labelMap 必须是 {low,mid,high} 三个嘴形 key（或 labelKeys:[low,mid,high]）')
  const out = {}
  for (const key of ['low', 'mid', 'high']) {
    const label = String(src[key] === undefined || src[key] === null ? '' : src[key]).trim()
    if (label === '') throw new Error('labelMap.' + key + ' 必须是非空字符串（mouth.shapes 的 key）')
    if (label.length > 64) throw new Error('labelMap.' + key + ' 太长（最多 64 字符）')
    out[key] = label
  }
  return out
}

export function lipLabelsOf(track) {
  if (!track) return []
  if (Array.isArray(track.labels) && track.labels.length) return track.labels.map(String)
  const levels = Array.isArray(track.levels) ? track.levels : []
  const thresholds = Array.isArray(track.thresholds) && track.thresholds.length >= 2 ? track.thresholds : LIP_DEFAULT_THRESHOLDS
  const map = track.labelMap && typeof track.labelMap === 'object' ? track.labelMap : null
  const lowLabel = map && map.low ? String(map.low) : 'closed'
  const midLabel = map && map.mid ? String(map.mid) : 'half'
  const highLabel = map && map.high ? String(map.high) : 'open'
  const raw = levels.map((level) => (Number(level) < Number(thresholds[0]) ? lowLabel : Number(level) < Number(thresholds[1]) ? midLabel : highLabel))
  // minHoldFrames is in track samples (e.g. 4 at 60Hz ≈ 67ms). Short runs collapse into the
  // previous accepted label so nearby threshold crossings don't flicker the mouth every scene frame.
  const hold = Math.max(0, Math.floor(Number(track.minHoldFrames) || 0))
  if (hold <= 1) return raw
  const held = []
  let current = raw[0]
  let i = 0
  while (i < raw.length) {
    let j = i + 1
    while (j < raw.length && raw[j] === raw[i]) j += 1
    if (i === 0 || j - i >= hold) current = raw[i]
    for (let k = i; k < j; k += 1) held.push(current)
    i = j
  }
  return held
}

/** 音轨 clip 在 sceneFrame 的源 time 对应 track 第几格；无音频/越界返回 -1。 */
export function lipFrameIndex(scene, track, sceneFrame) {
  if (!scene || !track) return -1
  const audio = (scene.audioClips || []).find((clip) => clip.clipId === track.audioClipId)
  if (!audio) return -1
  const local = Number(sceneFrame) - Number(audio.startFrame)
  if (local < 0 || local >= Number(audio.durationFrames)) return -1
  const labels = lipLabelsOf(track)
  if (!labels.length) return -1
  const fps = Number(track.fps) || Number(scene.fps) || 24
  const raw = Math.floor((Number(audio.inFrame || 0) + local) * fps / (Number(scene.fps) || 24))
  if (audio.loop) return ((raw % labels.length) + labels.length) % labels.length
  return raw >= 0 && raw < labels.length ? raw : -1
}

export function lipLabelAt(scene, track, sceneFrame) {
  const index = lipFrameIndex(scene, track, sceneFrame)
  if (index < 0) return null
  const labels = lipLabelsOf(track)
  return labels[index] === undefined ? null : labels[index]
}

export function lipTrackLabelAt(scene, trackId, sceneFrame) {
  if (!trackId) return null
  const track = (scene.lipTracks || []).find((item) => item.trackId === trackId)
  if (!track) return null
  return lipLabelAt(scene, track, sceneFrame)
}

/** actor.mouth 在逐帧 trace 上落到的 shape key；无 mouth 返回 ''。 */
export function actorMouthKeyAt(scene, actor, actorClip, sceneFrame) {
  if (!actor || !actor.mouth) return ''
  const shapes = actor.mouth.shapes || {}
  const label = actorClip.lipTrackId ? lipTrackLabelAt(scene, actorClip.lipTrackId, sceneFrame) : null
  if (label && shapes[label]) return label
  const fallback = actor.mouth.default || (shapes.closed ? 'closed' : Object.keys(shapes)[0] || '')
  return fallback && shapes[fallback] ? fallback : ''
}

/** 某 body 状态的源帧 index 对应的嘴位（相对 body 中心）；anchors 可静态对象或逐帧数组，缺 → slot。 */
export function mouthAnchorAt(actor, stateName, frameIndex) {
  const mouth = actor && actor.mouth
  if (!mouth) return { x: 0, y: 0 }
  const anchors = mouth.anchors && typeof mouth.anchors === 'object' ? mouth.anchors : {}
  const override = anchors[stateName]
  if (Array.isArray(override)) {
    const point = override[Number(frameIndex)]
    if (point) return { x: Number(point.x) || 0, y: Number(point.y) || 0 }
  } else if (override && typeof override === 'object') {
    return { x: Number(override.x) || 0, y: Number(override.y) || 0 }
  }
  return { x: Number(mouth.slot && mouth.slot.x) || 0, y: Number(mouth.slot && mouth.slot.y) || 0 }
}

/** 嘴位在 actor 根坐标（相对 body 中心）经 scale+rotation 后的 offset。 */
export function mouthSlotOffset(mouth, transform, anchor = null) {
  if (!mouth) return { x: 0, y: 0 }
  const slot = anchor || mouth.slot || { x: 0, y: 0 }
  const t = transform || {}
  const scale = Number(t.scale) || 1
  const rad = (Number(t.rotation) || 0) * Math.PI / 180
  const dx = Number(slot.x) || 0
  const dy = Number(slot.y) || 0
  return {
    x: (dx * Math.cos(rad) - dy * Math.sin(rad)) * scale + (Number(t.x) || 0),
    y: (dx * Math.sin(rad) + dy * Math.cos(rad)) * scale + (Number(t.y) || 0),
  }
}
