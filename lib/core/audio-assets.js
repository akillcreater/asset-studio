/**
 * 音频资产的事实探测（5.40.51）：不搬运、不渲染，只读文件头/ffprobe 得到
 * 时长、采样率、声道等事实，供资产池和导演台时间线使用。
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

export const AUDIO_EXT = new Set(['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac', '.webm'])

export const AUDIO_MIME = {
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.webm': 'audio/webm',
}

export function isAudioFile(file) {
  return AUDIO_EXT.has(path.extname(String(file || '')).toLowerCase())
}

export function audioMimeOf(file) {
  return AUDIO_MIME[path.extname(String(file || '')).toLowerCase()] || 'application/octet-stream'
}

function wavFacts(abs) {
  try {
    const bytes = fs.readFileSync(abs)
    if (bytes.length < 12 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') return null
    let offset = 12
    let format = null
    let dataBytes = 0
    while (offset + 8 <= bytes.length) {
      const id = bytes.toString('ascii', offset, offset + 4)
      const size = bytes.readUInt32LE(offset + 4)
      const start = offset + 8
      if (id === 'fmt ' && size >= 16 && start + 16 <= bytes.length) {
        format = {
          channels: bytes.readUInt16LE(start + 2),
          sampleRate: bytes.readUInt32LE(start + 4),
          byteRate: bytes.readUInt32LE(start + 8),
          bitsPerSample: bytes.readUInt16LE(start + 14),
        }
      } else if (id === 'data') {
        dataBytes = Math.min(size, Math.max(0, bytes.length - start))
        break
      }
      offset = start + size + (size % 2)
    }
    if (!format || !format.sampleRate || !format.channels || dataBytes <= 0) return null
    const byteRate = format.byteRate || format.sampleRate * format.channels * Math.max(1, Math.round(format.bitsPerSample / 8))
    const durationMs = Math.round((dataBytes / byteRate) * 1000)
    if (!Number.isFinite(durationMs) || durationMs <= 0) return null
    return {
      durationMs, sampleRate: format.sampleRate, channels: format.channels,
      codec: 'pcm', container: 'wav', bitRate: byteRate * 8,
      bitsPerSample: format.bitsPerSample || null, mime: 'audio/wav',
    }
  } catch (error) {
    return null
  }
}

/** 返回可序列化的音频事实；失败时抛错，不把未知时长悄悄当成 0。 */
export function probeAudioFile(abs) {
  const file = path.resolve(String(abs || ''))
  const ext = path.extname(file).toLowerCase()
  if (!AUDIO_EXT.has(ext)) throw new Error('不是支持的音频格式：' + (ext || '(无扩展名)'))
  let problem = ''
  try {
    const stdout = execFileSync('ffprobe', [
      '-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_name,sample_rate,channels,bit_rate,bits_per_sample:format=duration,bit_rate,format_name',
      '-of', 'json', file,
    ], { encoding: 'utf8', timeout: 15000, windowsHide: true, maxBuffer: 1024 * 1024 })
    const doc = JSON.parse(stdout)
    const stream = (doc.streams || [])[0]
    const format = doc.format || {}
    const seconds = Number(format.duration || (stream && stream.duration) || 0)
    if (!stream) throw new Error('文件里没有音频流')
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('读不到有效时长')
    const bitRate = Number(format.bit_rate || (stream && stream.bit_rate) || 0)
    return {
      durationMs: Math.round(seconds * 1000),
      sampleRate: Number(stream.sample_rate) || null,
      channels: Number(stream.channels) || null,
      codec: String(stream.codec_name || ''),
      container: String(format.format_name || ''),
      bitRate: Number.isFinite(bitRate) && bitRate > 0 ? Math.round(bitRate) : null,
      bitsPerSample: Number(stream.bits_per_sample) > 0 ? Number(stream.bits_per_sample) : null,
      mime: audioMimeOf(file),
    }
  } catch (error) {
    problem = String((error && error.message) || error)
  }
  if (ext === '.wav') {
    const fallback = wavFacts(file)
    if (fallback) return fallback
  }
  throw new Error('无法读取音频元数据（格式不支持或 ffprobe 不可用）：' + problem.slice(0, 300))
}
