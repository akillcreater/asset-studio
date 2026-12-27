/**
 * 层栈合成预览（从 app.js 抽出）：按 keeps 顺序与 bbox 合成一张图，失败给说明。
 * Thumb 由外层传入（取图 hook 仍依赖 app 的 api）。
 */
import { React, h } from '../react.js'
import { Btn } from '../controls.js'

export const NEED = ['api', 'Thumb']

export function StackView(props) {
  const api = props.api
  const Thumb = props.Thumb

  const S = props.S
  const [src, setSrc] = React.useState('')
  const [error, setError] = React.useState('')
  const keeps = props.keeps || []
  const hidden = props.hiddenKeys || []
  const key = keeps.map((item) => item.resultId + '#' + item.index + '@' + JSON.stringify(item.bbox || null)).join(',') + '|' + hidden.join(',')

  React.useEffect(() => {
    let live = true
    const visible = keeps.filter((item) => !hidden.includes(item.resultId + '#' + item.index))
    if (visible.length === 0) { setSrc(''); setError(''); return () => { live = false } }
    void (async () => {
      try {
        const loaded = []
        for (const item of visible) {
          const abs = (props.layerAbs || new Map()).get(item.resultId + '#' + item.index)
          if (!abs) continue
          const response = await fetch(api.image(abs, props.version || ''), { cache: 'no-store' })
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
        if (!live) return
        if (loaded.length === 0) { setError('没有可合成的层'); return }
        // 画布优先用任务的 canvas；每层按 bbox 摆放（没有 bbox 视为整画布）
        const width = (props.canvas && props.canvas.w) || Math.max.apply(null, loaded.map((row) => row.image.naturalWidth))
        const height = (props.canvas && props.canvas.h) || Math.max.apply(null, loaded.map((row) => row.image.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        for (const row of loaded) {
          const bbox = row.bbox || { x: 0, y: 0, w: width, h: height }
          ctx.drawImage(row.image, bbox.x, bbox.y, bbox.w, bbox.h)
        }
        const dataUrl = canvas.toDataURL('image/png')
        for (const row of loaded) URL.revokeObjectURL(row.url)
        setSrc(dataUrl)
        setError('')
      } catch (failure) {
        if (live) setError(String((failure && failure.message) || failure))
      }
    })()
    return () => { live = false }
  }, [key])

  if (error !== '') return h('div', { style: S.error }, error)
  if (!src) return h('div', { style: { ...S.type.hint, padding: 20 } }, '合成中…（没有可见层时不会出图）')
  return h(Thumb, {
    src, alt: '层栈合成图', S, style: S.stackPreviewImg,
    onZoom: () => { if (props.onZoom) props.onZoom(src, '层栈（' + keeps.length + ' 层）') },
  })
}
