/**
 * 轻量虚拟滚动列表（B-80 / 5.41.22）：只挂载视口内的行 + overscan。
 * 无第三方依赖；支持固定行高或 (item,index)=>height。保留原生滚动条/键盘焦点。
 */
import { React, h } from '../react.js'

export function VirtualList(props) {
  const items = Array.isArray(props.items) ? props.items : []
  const overscan = Number(props.overscan) >= 0 ? Number(props.overscan) : 4
  const rowSpec = props.rowHeight
  const heights = items.map((item, index) => {
    const value = typeof rowSpec === 'function' ? rowSpec(item, index) : rowSpec
    return Math.max(1, Number(value) || 48)
  })
  const offsets = new Array(items.length + 1)
  offsets[0] = 0
  for (let i = 0; i < items.length; i += 1) offsets[i + 1] = offsets[i] + heights[i]
  const total = offsets[items.length] || 0
  const scrollerRef = React.useRef(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const [viewH, setViewH] = React.useState(Number(props.initialViewportHeight) || 0)

  React.useEffect(() => {
    const el = scrollerRef.current
    if (!el) return undefined
    const measure = () => {
      const next = Math.round(el.clientHeight || 0)
      setViewH((prev) => (prev === next ? prev : next))
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure)
      observer.observe(el)
      return () => observer.disconnect()
    }
    if (typeof window !== 'undefined') window.addEventListener('resize', measure)
    return () => { if (typeof window !== 'undefined') window.removeEventListener('resize', measure) }
  }, [])

  React.useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0
    setScrollTop(0)
  }, [props.resetKey])

  let rawStart = 0
  while (rawStart < items.length - 1 && offsets[rawStart + 1] <= scrollTop) rawStart += 1
  let rawEnd = rawStart
  while (rawEnd < items.length && offsets[rawEnd] < scrollTop + viewH) rawEnd += 1
  const start = Math.max(0, rawStart - overscan)
  const end = Math.min(items.length, rawEnd + overscan)

  const rows = []
  for (let index = start; index < end; index += 1) {
    const item = items[index]
    const key = item && item.id !== undefined ? String(item.id) : String(index)
    rows.push(h('div', {
      key,
      'data-virtual-row': index,
      'data-index': index,
      style: { position: 'absolute', top: offsets[index], left: 0, right: 0, height: heights[index], boxSizing: 'border-box', overflow: 'hidden' },
    }, props.renderItem(item, index)))
  }
  return h('div', {
    ref: scrollerRef,
    className: props.className,
    'data-virtual-list': props.listName || 'default',
    'data-virtual-total': items.length,
    'data-virtual-start': start,
    'data-virtual-end': end,
    style: { position: 'relative', overflowY: 'auto', ...(props.style || {}) },
    onScroll: (event) => setScrollTop(Number(event.currentTarget.scrollTop) || 0),
  }, h('div', { key: 'spacer', style: { position: 'relative', width: '100%', height: total } }, rows))
}
