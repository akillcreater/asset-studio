/**
 * 导演台 video clip 的逐帧取景缓存（5.40.73）。
 * 用 ffmpeg 从源视频按 scene fps / speed / sourceInMs 抽到 PNG 序列；
 * 之后 Canvas / scene_review / Python exporter 都消费同一份帧文件。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { runBinarySync } from './exec.js'

export function ensureVideoClipFrames({ workspaceDir, taskId, clip, version, sceneFps }) {
  const fps = Number(sceneFps) || 24
  const durationFrames = Math.max(1, Number(clip.durationFrames) || 1)
  const sourceInMs = Math.max(0, Number(clip.sourceInMs) || 0)
  const speed = Math.max(0.05, Math.min(20, Number(clip.speed) || 1))
  const durationMs = Number(version && version.durationMs) || 0
  if (!durationMs) throw new Error('视频资产缺少 durationMs：' + String(clip.assetId || ''))
  if (sourceInMs >= durationMs) throw new Error('sourceInMs 超过视频时长：' + sourceInMs + ' ≥ ' + durationMs + '（' + clip.clipId + '）')
  const stepMs = 1000 / fps * speed
  const cycleCount = Math.max(1, Math.floor((durationMs - sourceInMs) / stepMs + 1e-6))
  const needCount = Math.min(durationFrames, cycleCount)
  const sourceFile = path.resolve(String(version.fileAbs || ''))
  if (!fs.existsSync(sourceFile)) throw new Error('视频源文件不存在：' + String(version.fileAbs || ''))
  const key = createHash('sha1').update([version.sha256 || '', sourceInMs, speed, fps, needCount, path.resolve(workspaceDir)].join('|')).digest('hex').slice(0, 16)
  const dir = path.join(workspaceDir, 'tasks', String(taskId), 'scene', 'video-cache', (clip.assetId || 'video') + '-' + key)
  let names = []
  try { names = fs.readdirSync(dir).filter((name) => /^frame-\d+\.png$/.test(name)).sort() } catch (failure) { names = [] }
  let generated = false
  if (names.length < needCount) {
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir, { recursive: true })
    try {
      const result = runBinarySync('ffmpeg', [
        '-y', '-v', 'error', '-ss', (sourceInMs / 1000).toFixed(6), '-i', sourceFile,
        '-vf', 'setpts=PTS-STARTPTS,fps=' + (fps / speed).toFixed(6),
        '-frames:v', String(needCount), path.join(dir, 'frame-%05d.png'),
      ], { timeoutMs: 120000, maxBuffer: 4 * 1024 * 1024 })
      if (!result || !result.ok) throw new Error((result && (result.stderr || result.error)) || 'ffmpeg returned non-zero')
    } catch (failure) {
      fs.rmSync(dir, { recursive: true, force: true })
      throw new Error('视频 clip 抽帧失败（' + clip.clipId + '）：' + String((failure && failure.message) || failure).slice(0, 800))
    }
    names = fs.readdirSync(dir).filter((name) => /^frame-\d+\.png$/.test(name)).sort()
    generated = true
    if (!names.length) throw new Error('视频 clip 未抽出任何帧：' + clip.clipId)
  }
  const absolute = names.map((name) => path.join(dir, name))
  const frames = new Array(durationFrames).fill('')
  for (let index = 0; index < durationFrames; index += 1) {
    if (index < absolute.length) frames[index] = absolute[index]
    else if (clip.loop === 'loop') frames[index] = absolute[index % absolute.length]
  }
  return { frames, sequenceFrames: absolute.length, needCount, cycleCount, generated, dir, key }
}
