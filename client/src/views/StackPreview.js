/**
 * 层栈缩略图：按 bbox 叠放可见层；点击合成大图交给外层放大。
 * 取图/合成都在组件内，api 与 Thumb 由外层传入。
 */
import { React, h } from '../react.js'
import { mark } from '../log.js'

export const NEED = ['api', 'Thumb']

export function StackPreview(props) {
  const S = props.S
  const keeps = props.keeps || []
  const hidden = props.hiddenKeys || []
  const layerAbs = props.layerAbs || new Map()
  const canvasSize = props.canvas || { w: 512, h: 512 }
  const version = props.version || ''
  const Thumb = props.Thumb
  const cache = React.useRef({ key: '', url: '' })
  const bg = props.bg === 'checker' ? S.checkerSmall : S.bg
  const aspect = Math.max(1, Number(canvasSize.w) || 1) / Math.max(1, Number(canvasSize.h) || 1)
  const width = aspect >= 1 ? 96 : Math.max(1, Math.round(96 * aspect))
  const height = aspect >= 1 ? Math.max(1, Math.round(96 / aspect)) : 96
  const scale = width / Math.max(1, Number(canvasSize.w) || 1)

  const visible = keeps.filter((item) => !hidden.includes(item.resultId + '#' + item.index))

  const open = async () => {
    const key = version + '|' + visible.map((item) => item.resultId + '#' + item.index + '@' + JSON.stringify(item.bbox || null)).join(',')
    const orderText = '自顶向下：' + visible.slice().reverse().map((item) => item.resultId + '#' + item.index).join(' → ')
    const show = (src) => { if (props.onZoom) props.onZoom(src, '层栈（' + visible.length + ' 层）', orderText) }
    if (cache.current.key === key && cache.current.url) { show(cache.current.url); return }
    try {
      const loaded = []
      for (const item of visible) {
        const abs = layerAbs.get(item.resultId + '#' + item.index)
        if (!abs) continue
        const response = await fetch(props.api.image(abs, version), { cache: 'no-store' })
        if (!response.ok) throw new Error('HTTP ' + String(response.status))
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        const image = await new Promise((resolve, reject) => {
          const element = new Image()
          element.onload = () => resolve(element)
          element.onerror = () => reject(new Error('decode failed'))
          element.src = url
        })
        loaded.push({ image, url, bbox: item.bbox || null })
      }
      if (loaded.length === 0) throw new Error('没有可合成的层')
      const width = canvasSize.w || Math.max.apply(null, loaded.map((row) => row.image.naturalWidth))
      const height = canvasSize.h || Math.max.apply(null, loaded.map((row) => row.image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      for (const row of loaded) {
        const box = row.bbox || { x: 0, y: 0, w: width, h: height }
        ctx.drawImage(row.image, box.x, box.y, box.w, box.h)
      }
      const dataUrl = canvas.toDataURL('image/png')
      for (const row of loaded) URL.revokeObjectURL(row.url)
      cache.current = { key, url: dataUrl }
      mark('stack-preview', key)
      show(dataUrl)
    } catch (failure) {
      if (props.onError) props.onError(String((failure && failure.message) || failure))
    }
  }

  return h('div', {
    key: 'pv',
    'data-probe': 'stack-zoom',
    title: '点击查看合成大图',
    onClick: () => { void open() },
    style: {
      cursor: 'zoom-in', position: 'relative', width, height, flex: '0 0 ' + width + 'px',
      borderRadius: S.radiusSm, border: S.borderWidth + ' solid ' + S.line2, background: bg, overflow: 'hidden',
    },
  }, visible.map((item) => {
    const abs = layerAbs.get(item.resultId + '#' + item.index)
    if (!abs) return null
    const box = item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h }
    return h(Thumb, {
      key: item.resultId + '#' + item.index, abs, S, version,
      style: {
        position: 'absolute',
        left: Math.round(box.x * scale), top: Math.round(box.y * scale),
        width: Math.max(1, Math.round(box.w * scale)), height: Math.max(1, Math.round(box.h * scale)),
        objectFit: 'fill',
      },
    })
  }).filter(Boolean))
}
