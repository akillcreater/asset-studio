/**
 * 导演台时间换算（scene time）：唯一真源，Host 与 UI 共用。
 *
 * 人类按秒 / 时间码写时间；scene 内部统一存整数帧。
 * 约定：
 *   - 秒 -> 帧四舍五入到最近帧（.5 向上）
 *   - 区间用半开区间 [startFrame, endFrameExclusive)
 *   - 所有取整只在这里做，调用方不要自己 Math.round(sec * fps)
 */

const MICROS_PER_SECOND = 1000000
const MICROS_PER_FRAME_DIVISOR = 1000000n

function assertFps(fps, label = 'fps') {
  const n = Number(fps)
  if (!Number.isInteger(n) || n < 1 || n > 120) throw new Error(label + ' 必须是 1–120 的整数：' + String(fps))
  return n
}

function decimalMicros(text) {
  const parts = String(text).split('.')
  const whole = Number(parts[0] || '0')
  const frac = parts[1] || ''
  const first6 = (frac + '000000').slice(0, 6)
  let micros = whole * MICROS_PER_SECOND + Number(first6)
  if (frac.length > 6 && Number(frac[6] || '0') >= 5) micros += 1
  return micros
}

function invalidTime(value, label) {
  return new Error(label + ' 不是有效时间：' + JSON.stringify(value) + '（可用秒数、秒字符串或 mm:ss.mmm / hh:mm:ss.mmm）')
}

/** 把秒数 / 时间码 / 带 s 后缀的秒 / 数字字符串换成整数微秒。 */
export function parseTimeMicros(value, label = 'time') {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return (() => { throw invalidTime(value, label) })()
    return Math.round(value * MICROS_PER_SECOND)
  }
  if (typeof value !== 'string') throw invalidTime(value, label)
  const text = value.trim()
  if (text === '') throw invalidTime(value, label)
  if (text.includes(':')) {
    const parts = text.split(':')
    if (parts.length < 2 || parts.length > 3) throw invalidTime(value, label)
    if (!parts.every((part) => /^\d+(?:\.\d+)?$/.test(part))) throw invalidTime(value, label)
    const secondsPart = parts.pop()
    const seconds = Number(secondsPart)
    if (!(seconds >= 0 && seconds < 60)) throw invalidTime(value, label)
    let minutes = Number(parts.pop())
    let hours = 0
    if (parts.length) {
      if (!(minutes >= 0 && minutes < 60)) throw invalidTime(value, label)
      hours = Number(parts.pop())
    }
    return hours * 3600 * MICROS_PER_SECOND + minutes * 60 * MICROS_PER_SECOND + decimalMicros(secondsPart)
  }
  const numeric = /^(\d+(?:\.\d+)?)(?:\s*(?:s|sec|secs|seconds|秒))?$/i.exec(text)
  if (!numeric) throw invalidTime(value, label)
  return decimalMicros(numeric[1])
}

export function parseTimeSeconds(value, label = 'time') {
  return parseTimeMicros(value, label) / MICROS_PER_SECOND
}

function microsToFrame(micros, fps) {
  const f = assertFps(fps)
  return Number((BigInt(micros) * BigInt(f) + 500000n) / MICROS_PER_FRAME_DIVISOR)
}

/** 秒 / 时间码 → 整数场景帧（四舍五入到最近帧）。 */
export function timeToFrame(value, fps, label = 'time') {
  return microsToFrame(parseTimeMicros(value, label), fps)
}

export function frameToSeconds(frame, fps) {
  return Number(frame) / assertFps(fps)
}

/** 时长（秒）→ 帧数；正时长四舍五入后不足 1 帧时报错。 */
export function durationToFrames(value, fps, label = 'duration') {
  const micros = parseTimeMicros(value, label)
  if (micros <= 0) throw new Error(label + ' 必须大于 0：' + JSON.stringify(value))
  const f = microsToFrame(micros, fps)
  if (f < 1) throw new Error(label + ' 在 ' + fps + ' fps 下不足 1 帧：' + JSON.stringify(value))
  return f
}

/** 半开区间 [start, end) → 帧范围（endFrameExclusive 不包含）。 */
export function rangeToFrames(startValue, endValue, fps, label = 'range') {
  const f = assertFps(fps)
  const startMicros = parseTimeMicros(startValue, label + '.start')
  const endMicros = parseTimeMicros(endValue, label + '.end')
  if (endMicros <= startMicros) throw new Error(label + '.end 必须晚于 start：' + JSON.stringify(startValue) + ' → ' + JSON.stringify(endValue))
  const startFrame = microsToFrame(startMicros, f)
  const endFrameExclusive = microsToFrame(endMicros, f)
  if (endFrameExclusive <= startFrame) {
    throw new Error(label + ' 在 ' + f + ' fps 下不足 1 帧：' + JSON.stringify(startValue) + ' → ' + JSON.stringify(endValue))
  }
  return {
    startFrame,
    endFrameExclusive,
    durationFrames: endFrameExclusive - startFrame,
    startSec: startMicros / MICROS_PER_SECOND,
    endSec: endMicros / MICROS_PER_SECOND,
  }
}

/** 仅展开小范围帧号；大范围返回 null，让调用方保留 start/duration 即可。 */
export function expandFrameRange(startFrame, durationFrames, limit = 2000) {
  const start = Math.max(0, Math.round(Number(startFrame) || 0))
  const count = Math.max(0, Math.round(Number(durationFrames) || 0))
  if (count > limit || start + count > 1000000) return null
  return Array.from({ length: count }, (_, i) => start + i)
}

/** 供文档 / UI 显示的秒文本（不带单位）；保留到毫秒。 */
export function formatSeconds(seconds, digits = 3) {
  const n = Number(seconds)
  return Number.isFinite(n) ? n.toFixed(digits) : '—'
}

/** 00:00:01.500 */
export function formatTimecode(seconds, digits = 3) {
  const total = Math.max(0, Math.round(Number(seconds || 0) * 10 ** digits))
  const unit = 10 ** digits
  const whole = Math.floor(total / unit)
  const frac = String(total % unit).padStart(digits, '0')
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const secs = whole % 60
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0') + (digits ? '.' + frac : '')
}

function sameFrame(declared, converted, label) {
  if (declared === undefined) return
  const n = Number(declared)
  if (!Number.isFinite(n)) throw new Error(label + ' 不是有效帧号：' + JSON.stringify(declared))
  if (n !== converted) {
    throw new Error(label + ' 同时给了帧时间与秒时间，但换算结果不一致：' + String(declared) + 'f ≠ ' + converted + 'f')
  }
}

/**
 * clip 时间字段的宿主换算（add_clip / update_clip patch 共用）。
 * 输入可给 startSec / durationSec / endSec / inSec（秒数或 mm:ss.mmm / hh:mm:ss.mmm），
 * 输出会把它们转成 startFrame / durationFrames / inFrame，并删掉秒字段。
 * 同时给帧字段与秒字段时，换算结果必须一致；有冲突或超界就抛错。
 */
export function normalizeClipTimeFields(input, { fps, sceneDurationFrames, base = null, label = 'clip', inSecField = 'inFrame' } = {}) {
  const out = { ...(input || {}) }
  const f = assertFps(fps)
  let timedSpan = false

  if (out.startSec !== undefined) {
    const frame = timeToFrame(out.startSec, f, label + '.startSec')
    sameFrame(out.startFrame, frame, label + '.startFrame')
    out.startFrame = frame
    delete out.startSec
    timedSpan = true
  }

  if (out.endSec !== undefined) {
    if (out.durationSec !== undefined) throw new Error(label + '.durationSec 与 endSec 只能给一个')
    const endFrame = timeToFrame(out.endSec, f, label + '.endSec')
    let startFrame
    if (out.startFrame !== undefined) startFrame = Number(out.startFrame)
    else if (base && base.startFrame !== undefined) startFrame = Number(base.startFrame)
    else startFrame = 0
    if (!Number.isFinite(startFrame)) throw new Error(label + '.startFrame 不是有效帧号')
    const count = endFrame - startFrame
    if (count < 1) throw new Error(label + ' 时间区间在 ' + f + ' fps 下不足 1 帧或 endSec 早于起点：' + JSON.stringify(out.endSec))
    if (out.durationFrames !== undefined && Number(out.durationFrames) !== count) {
      throw new Error(label + '.durationFrames 与 endSec 换算结果不一致：' + String(out.durationFrames) + 'f ≠ ' + count + 'f')
    }
    out.startFrame = startFrame
    out.durationFrames = count
    delete out.endSec
    timedSpan = true
  }

  if (out.durationSec !== undefined) {
    const count = durationToFrames(out.durationSec, f, label + '.durationSec')
    if (out.durationFrames !== undefined && Number(out.durationFrames) !== count) {
      throw new Error(label + '.durationFrames 与 durationSec 换算结果不一致：' + String(out.durationFrames) + 'f ≠ ' + count + 'f')
    }
    out.durationFrames = count
    delete out.durationSec
    timedSpan = true
  }

  if (out.inSec !== undefined) {
    if (inSecField === 'sourceInMs') {
      const ms = Math.round(parseTimeSeconds(out.inSec, label + '.inSec') * 1000)
      if (out.sourceInMs !== undefined && Number(out.sourceInMs) !== ms) {
        throw new Error(label + '.sourceInMs 与 inSec 换算结果不一致：' + String(out.sourceInMs) + 'ms ≠ ' + ms + 'ms')
      }
      out.sourceInMs = ms
    } else {
      const frame = timeToFrame(out.inSec, f, label + '.inSec')
      sameFrame(out.inFrame, frame, label + '.inFrame')
      out.inFrame = frame
    }
    delete out.inSec
  }

  if (timedSpan && sceneDurationFrames !== undefined) {
    const startFrame = out.startFrame !== undefined ? Number(out.startFrame) : (base && base.startFrame !== undefined ? Number(base.startFrame) : 0)
    const durationFrames = out.durationFrames !== undefined ? Number(out.durationFrames) : (base && base.durationFrames !== undefined ? Number(base.durationFrames) : undefined)
    if (!Number.isFinite(startFrame) || startFrame < 0) throw new Error(label + '.startFrame 不是有效帧号：' + String(out.startFrame))
    if (startFrame >= sceneDurationFrames) {
      throw new Error(label + ' 的起点超出场景时长：' + startFrame + 'f ≥ ' + sceneDurationFrames + 'f')
    }
    if (durationFrames !== undefined && Number.isFinite(durationFrames) && startFrame + durationFrames > sceneDurationFrames) {
      throw new Error(label + ' 的时间区间超出场景时长：' + startFrame + 'f + ' + durationFrames + 'f > ' + sceneDurationFrames + 'f')
    }
  }

  return out
}
