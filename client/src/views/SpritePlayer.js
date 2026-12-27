/**
 * 精灵帧动画预览（资产详情用）：固定 canvas 逐帧绘制，不要求资产存成 GIF。
 * 帧先全部预加载后直接 drawImage，避免换 src 时 <img> 尺寸归零造成页面收缩/闪白。
 * 只看/播放，不编辑帧。
 */
import { React, h } from '../react.js'
import { Btn } from '../controls.js'

export const NEED = ['api']

export function SpritePlayer(props) {
  const S = props.S
  const api = props.api
  const frames = Array.isArray(props.frames) ? props.frames : []
  const fps = Number(props.fps) > 0 ? Number(props.fps) : 12
  const loop = props.loop !== false
  const [index, setIndex] = React.useState(0)
  const [playing, setPlaying] = React.useState(true)
  const canvasRef = React.useRef(null)
  const frameCache = React.useRef([])
  const [loadedKey, setLoadedKey] = React.useState('')
  const framesKey = frames.map((frame) => String(frame.sha256 || frame.abs || '')).join('|')

  React.useEffect(() => {
    setIndex(0)
    setPlaying(true)
  }, [props.assetId, props.version])

  React.useEffect(() => {
    if (!playing || frames.length === 0) return undefined
    const timer = setTimeout(() => {
      if (index + 1 >= frames.length) {
        if (loop) setIndex(0)
        else setPlaying(false)
      } else setIndex(index + 1)
    }, Math.max(16, 1000 / fps))
    return () => clearTimeout(timer)
  }, [playing, index, frames.length, fps, loop])

  React.useEffect(() => {
    let cancelled = false
    frameCache.current = []
    setLoadedKey('')
    if (frames.length === 0) return undefined
    const promises = frames.map((frame) => new Promise((resolve, reject) => {
      if (!frame.abs || frame.exists === false) { reject(new Error('missing')); return }
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('load'))
      image.src = api.image(frame.abs, frame.sha256 || String(frame.index))
    }))
    Promise.allSettled(promises).then((results) => {
      if (cancelled) return
      frameCache.current = results.map((result) => result.status === 'fulfilled' ? result.value : null)
      setLoadedKey(framesKey)
    })
    return () => { cancelled = true }
  }, [framesKey])

  const at = Math.min(index, frames.length - 1)
  const frame = frames[at] || {}
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const width = Number(frame.w) > 0 ? Number(frame.w) : 512
    const height = Number(frame.h) > 0 ? Number(frame.h) : 512
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    ctx.clearRect(0, 0, width, height)
    if (loadedKey !== framesKey) return
    const image = frameCache.current[at]
    if (image) ctx.drawImage(image, 0, 0, width, height)
  }, [at, loadedKey, framesKey, frame.w, frame.h])

  if (frames.length === 0) return h('div', { style: S.type.hint }, '没有帧数据')
  const missing = frame.exists === false || !frame.abs
  const ready = loadedKey === framesKey
  return h('div', { key: 'sprite-player', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', {
      key: 'stage', style: {
        position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 180,
        background: S.checkerSmall, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: 8,
      },
    }, [
      h('canvas', {
        key: 'canvas', ref: canvasRef, width: Number(frame.w) > 0 ? Number(frame.w) : 512, height: Number(frame.h) > 0 ? Number(frame.h) : 512,
        'aria-label': '精灵第 ' + at + ' 帧预览',
        style: { maxWidth: '100%', maxHeight: 320, display: 'block', visibility: missing || !ready ? 'hidden' : 'visible' },
      }),
      missing ? h('div', { key: 'missing', style: { position: 'absolute', ...S.type.hint } }, '帧文件不存在：' + String(frame.assetId || '')) : null,
      !ready && !missing ? h('div', { key: 'loading', style: { position: 'absolute', ...S.type.hint } }, '加载帧…') : null,
    ].filter(Boolean)),
    h('div', { key: 'controls', style: { ...S.actions, alignItems: 'center' } }, [
      h(Btn, {
        key: 'play', tone: 'quiet', size: 'sm',
        onClick: () => {
          if (index === frames.length - 1 && !playing && !loop) setIndex(0)
          setPlaying(!playing)
        },
      }, playing ? '暂停' : '播放'),
      h(Btn, { key: 'prev', tone: 'quiet', size: 'sm', onClick: () => { setPlaying(false); setIndex((at - 1 + frames.length) % frames.length) } }, '上一帧'),
      h(Btn, { key: 'next', tone: 'quiet', size: 'sm', onClick: () => { setPlaying(false); setIndex((at + 1) % frames.length) } }, '下一帧'),
      h('span', { key: 'meta', style: S.type.hint }, '帧 ' + (at + 1) + '/' + frames.length + ' · ' + fps + ' fps · ' + (loop ? '循环' : '单次')),
    ]),
    h('div', { key: 'frames', style: { display: 'flex', gap: 4, flexWrap: 'wrap' } }, frames.map((row, i) => h(Btn, {
      key: 'f' + i, tone: 'quiet', size: 'sm', selected: i === at,
      title: '查看第 ' + i + ' 帧',
      onClick: () => { setPlaying(false); setIndex(i) },
    }, String(i)))),
    h('div', { key: 'detail', style: { ...S.type.hint, lineHeight: S.lhBody } }, [
      h('div', { key: 'idx' }, '当前帧 index ' + String(frame.index) + ' · ' + String(frame.w || '?') + '×' + String(frame.h || '?')),
      h('div', { key: 'sha', style: { ...S.type.code, wordBreak: 'break-all' } }, 'sha256 ' + String(frame.sha256 || '—')),
      frame.assetId ? h('div', { key: 'ref' }, '帧资产 ' + String(frame.assetId) + ' @v' + String(frame.assetVersion)) : null,
    ].filter(Boolean)),
  ])
}
