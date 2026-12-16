/**
 * 导演台 clip 动作脚本（5.40.60）：一个视觉 clip 的逐帧 transform 求值器。
 *
 * 脚本是函数体，拿 args，返回（部分）{x,y,scale,rotation,opacity}；
 * 未返回的字段沿用 clip 的静态 transform/opacity。x/y 与静态变换一样相对画布中心。
 * Canvas 与导出渲染共同消费 Host 算出的 motionFrames 数组。
 */

const FIELDS = ['x', 'y', 'scale', 'rotation', 'opacity', 'z', 'rotationX', 'rotationY', 'perspective']
const DEPTH_FIELDS = ['z', 'rotationX', 'rotationY', 'perspective']
const compiled = new Map()

function finite(value, label) {
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(label + ' 必须是有限数字：' + String(value))
  // DSH tool output 要求 lossless JSON；-0 经 JSON 会变 0，被判定为不保真。
  // 动作脚本常见的 `-8 * 0` 会产出 -0，这里统一归一到 +0。
  return Object.is(number, -0) ? 0 : number
}

function compile(code) {
  const source = String(code || '')
  if (compiled.has(source)) return compiled.get(source)
  let fn
  try {
    fn = new Function('args', '"use strict";\n' + source)
  } catch (failure) {
    throw new Error('动作脚本语法错误：' + String((failure && failure.message) || failure))
  }
  if (compiled.size > 200) compiled.clear()
  compiled.set(source, fn)
  return fn
}

export function validateClipMotionValue(value, base) {
  if (value === undefined || value === null) return { ...base }
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('动作脚本必须 return {x?, y?, scale?, rotation?, opacity?, z?, rotationX?, rotationY?, perspective?}')
  const out = { ...base }
  for (const key of Object.keys(value)) {
    if (!FIELDS.includes(key)) throw new Error('动作脚本不支持返回字段：' + key + '（可用 x / y / scale / rotation / opacity / z / rotationX / rotationY / perspective）')
    if (value[key] === undefined || value[key] === null) continue
    const number = finite(value[key], '动作脚本 ' + key)
    if (key === 'scale' && (number < 0 || number > 20)) throw new Error('动作脚本 scale 要在 0–20')
    if (key === 'opacity' && (number < 0 || number > 1)) throw new Error('动作脚本 opacity 要在 0–1')
    if (key === 'z' && (number < -10000 || number > 10000)) throw new Error('动作脚本 z 要在 -10000–10000')
    if (key === 'perspective' && (number < 200 || number > 20000)) throw new Error('动作脚本 perspective 要在 200–20000')
    out[key] = number
  }
  if (DEPTH_FIELDS.some((key) => out[key] !== undefined)) {
    const perspective = out.perspective === undefined ? 1200 : out.perspective
    if (!(perspective > (out.z || 0) + 1)) throw new Error('动作脚本 perspective 必须大于 z + 1（镜头不能在平面后方）')
  }
  return out
}

/**
 * 求整个 clip 的逐帧有效 transform。
 * context: {width,height,fps,sceneDurationFrames}
 */
export function evaluateClipMotionFrames(clip, code, context) {
  const fn = compile(code)
  const depth = clip.transform && DEPTH_FIELDS.some((key) => clip.transform[key] !== undefined)
  const base = {
    x: Number(clip.transform && clip.transform.x) || 0,
    y: Number(clip.transform && clip.transform.y) || 0,
    scale: clip.transform && clip.transform.scale !== undefined ? Number(clip.transform.scale) : 1,
    rotation: Number(clip.transform && clip.transform.rotation) || 0,
    opacity: clip.opacity === undefined ? 1 : Number(clip.opacity),
    ...(depth ? {
      z: Number(clip.transform.z) || 0, rotationX: Number(clip.transform.rotationX) || 0,
      rotationY: Number(clip.transform.rotationY) || 0,
      perspective: clip.transform.perspective === undefined ? 1200 : Number(clip.transform.perspective),
    } : {}),
  }
  for (const key of FIELDS) if (Object.is(base[key], -0)) base[key] = 0
  const frames = []
  const durationFrames = Math.max(1, Number(clip.durationFrames) || 1)
  for (let localFrame = 0; localFrame < durationFrames; localFrame += 1) {
    const args = {
      frame: Number(clip.startFrame || 0) + localFrame,
      localFrame, startFrame: Number(clip.startFrame || 0),
      durationFrames, sceneDurationFrames: Number(context.sceneDurationFrames) || durationFrames,
      fps: Number(context.fps) || 24, width: Number(context.width) || 0, height: Number(context.height) || 0,
      clipId: String(clip.clipId || ''), params: (clip.motion && clip.motion.params) || {},
      base: { ...base },
    }
    let value
    try {
      value = fn(args)
    } catch (failure) {
      throw new Error('动作脚本运行错误（localFrame ' + localFrame + '）：' + String((failure && failure.message) || failure))
    }
    frames.push(validateClipMotionValue(value, base))
  }
  return frames
}
