/**
 * 视频资产的事实探测（5.40.72）：只读 ffprobe，不拆帧、不改文件。
 * 这些元数据供资产池 / 之后的 scene video clip / video→sprite derive 使用。
 */
import path from 'node:path'
import { execFileSync } from 'node:child_process'

export const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.mkv', '.avi'])

export const VIDEO_MIME = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.m4v': 'video/x-m4v',
  '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo',
}

export function isVideoFile(file) {
  return VIDEO_EXT.has(path.extname(String(file || '')).toLowerCase())
}

export function videoMimeOf(file) {
  return VIDEO_MIME[path.extname(String(file || '')).toLowerCase()] || 'application/octet-stream'
}

function ratio(value) {
  const text = String(value || '').trim()
  if (!text || text === '0/0') return 0
  if (text.includes('/')) {
    const [a, b] = text.split('/').map(Number)
    return Number.isFinite(a) && Number.isFinite(b) && b ? a / b : 0
  }
  return Number(text) || 0
}

/** 返回可序列化的视频事实；没有视频流/时长无效时抛错，不默默当 0。 */
export function probeVideoFile(abs) {
  const file = path.resolve(String(abs || ''))
  const ext = path.extname(file).toLowerCase()
  if (!VIDEO_EXT.has(ext)) throw new Error('不是支持的视频格式：' + (ext || '(无扩展名)') + '（v0 支持 ' + [...VIDEO_EXT].join(' ') + '）')
  let raw
  try {
    raw = execFileSync('ffprobe', [
      '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file,
    ], { encoding: 'utf8', timeout: 30000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
  } catch (failure) {
    throw new Error('无法读取视频元数据（ffprobe 不可用或文件损坏）：' + String((failure && failure.message) || failure).slice(0, 300))
  }
  const doc = JSON.parse(String(raw || '{}'))
  const streams = Array.isArray(doc.streams) ? doc.streams : []
  const video = streams.find((stream) => stream.codec_type === 'video' && stream.disposition?.attached_pic !== 1)
  if (!video) throw new Error('文件里没有视频流')
  const audio = streams.find((stream) => stream.codec_type === 'audio') || null
  const fmt = doc.format && typeof doc.format === 'object' ? doc.format : {}
  const seconds = Number(fmt.duration || video.duration || 0)
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('读不到有效视频时长')
  const fps = ratio(video.avg_frame_rate) || ratio(video.r_frame_rate)
  if (!Number.isFinite(fps) || fps <= 0) throw new Error('读不到有效视频帧率')
  const width = Number(video.width) || 0
  const height = Number(video.height) || 0
  if (width <= 0 || height <= 0) throw new Error('读不到视频宽高')
  let rotation = 0
  const side = Array.isArray(video.side_data_list) ? video.side_data_list.find((entry) => Number(entry.rotation) !== 0) : null
  if (side) rotation = Number(side.rotation) || 0
  else if (video.tags && Number(video.tags.rotate)) rotation = Number(video.tags.rotate)
  const framesRaw = Number(video.nb_frames)
  const frameCount = Number.isFinite(framesRaw) && framesRaw > 0 ? Math.round(framesRaw) : Math.max(1, Math.round(seconds * fps))
  const bitRate = Number(fmt.bit_rate) || Number(video.bit_rate) || 0
  return {
    durationMs: Math.round(seconds * 1000), w: width, h: height,
    fps: Math.round(fps * 1000) / 1000, fpsRational: String(video.avg_frame_rate || video.r_frame_rate || ''),
    frameCount, rotation, codec: String(video.codec_name || ''), pixFmt: String(video.pix_fmt || ''),
    container: String(fmt.format_name || ''), bitRate: bitRate > 0 ? Math.round(bitRate) : null, mime: videoMimeOf(file),
    hasAudio: Boolean(audio),
    ...(audio ? {
      audioCodec: String(audio.codec_name || ''), sampleRate: Number(audio.sample_rate) || null, channels: Number(audio.channels) || null,
    } : {}),
  }
}
