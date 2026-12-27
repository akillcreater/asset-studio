/**
 * 摆放弹窗（从 app.js 抽出）：拖虚线框 / 居中 / 重置 / 保存 bbox。
 * api 与 Thumb 由外层传入（取图与请求仍走 app 的客户端）。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal } from '../controls.js'

export const NEED = ['api', 'Thumb']

export function PositionModal(props) {
  const api = props.api
  const Thumb = props.Thumb

  const S = props.S
  const open = props.open === true
  const canvasSize = props.canvas || { w: 512, h: 512 }
  const keeps = props.keeps || []
  const target = props.target
  const [bbox, setBbox] = React.useState(null)
  const [msg, setMsg] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [images, setImages] = React.useState([])
  const boxRef = React.useRef(null)
  const boardRef = React.useRef(null)
  const [boardSize, setBoardSize] = React.useState({ w: 600, h: 420 })
  const dragRef = React.useRef(null)

  // 不传 target 时：默认选第一个已保留层，用户在场内点选切换
  const initialKey = target ? target.resultId + '#' + target.index : (keeps[0] ? keeps[0].resultId + '#' + keeps[0].index : '')
  const [selectedKey, setSelectedKey] = React.useState(initialKey)
  const targetKey = selectedKey
  const targetKeep = keeps.find((item) => item.resultId + '#' + item.index === targetKey) || null

  React.useEffect(() => {
    if (open) setSelectedKey(initialKey)
  }, [open])

  React.useEffect(() => {
    if (!open || !targetKeep) return
    const box = targetKeep.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h }
    setBbox({ x: Number(box.x) || 0, y: Number(box.y) || 0, w: Number(box.w) || canvasSize.w, h: Number(box.h) || canvasSize.h })
    setMsg('')
  }, [open, targetKey, canvasSize.w, canvasSize.h])

  React.useEffect(() => {
    if (!open) return undefined
    let live = true
    const urls = []
    void (async () => {
      const loaded = []
      for (const item of keeps) {
        const abs = (props.layerAbs || new Map()).get(item.resultId + '#' + item.index)
        if (!abs) continue
        try {
          const response = await fetch(api.image(abs, props.version || ''), { cache: 'no-store' })
          if (!response.ok) continue
          const blob = await response.blob()
          const url = URL.createObjectURL(blob)
          urls.push(url)
          loaded.push({ key: item.resultId + '#' + item.index, url })
        } catch (error) { /* 单层失败不影响整体 */ }
      }
      if (live) setImages(loaded)
    })()
    return () => { live = false; for (const url of urls) URL.revokeObjectURL(url) }
  }, [open, keeps.length, targetKey, props.version])

  React.useEffect(() => {
    if (!open) return undefined
    const el = boardRef.current
    if (!el) return undefined
    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 1 && rect.height > 1) setBoardSize({ w: rect.width, h: rect.height })
    }
    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    if (observer) observer.observe(el)
    window.addEventListener('resize', measure)
    return () => { if (observer) observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [open])

  if (!open) return null
  const VIEW_W = Math.max(1, boardSize.w)
  const VIEW_H = Math.max(1, boardSize.h)
  const scale = Math.min(VIEW_W / Math.max(1, canvasSize.w), VIEW_H / Math.max(1, canvasSize.h))
  const viewW = Math.round(canvasSize.w * scale)
  const viewH = Math.round(canvasSize.h * scale)

  const pointOf = (event) => {
    const rect = boxRef.current.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale }
  }
  const onDown = (event) => {
    if (!bbox) return
    const point = pointOf(event)
    const hit = (box) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h
    // 先看是否点在别的层上：命中就切换选中层（从最上层往下找）
    if (!hit(bbox)) {
      const byPoint = keeps.slice().reverse().find((item) => hit(item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h }))
      if (byPoint) {
        setSelectedKey(byPoint.resultId + '#' + byPoint.index)
        return
      }
      return
    }
    dragRef.current = { dx: point.x - bbox.x, dy: point.y - bbox.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onMove = (event) => {
    const drag = dragRef.current
    if (!drag || !bbox) return
    const point = pointOf(event)
    const x = Math.max(0, Math.min(canvasSize.w - bbox.w, point.x - drag.dx))
    const y = Math.max(0, Math.min(canvasSize.h - bbox.h, point.y - drag.dy))
    setBbox({ ...bbox, x: Math.round(x), y: Math.round(y) })
  }
  const onUp = (event) => {
    dragRef.current = null
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (error) { /* 忽略 */ }
  }

  const save = async () => {
    if (!bbox || !targetKeep) return
    setSaving(true)
    try {
      const body = await api.post('bbox', { session: props.session, taskId: props.taskId, resultId: targetKeep.resultId, index: targetKeep.index, bbox })
      if (body && body.error) throw new Error(body.error)
      setMsg('位置已保存；确认会因此失效，请重新确认这版')
      if (props.onSaved) props.onSaved()
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setSaving(false) }
  }

  const centerGroup = async () => {
  if (keeps.length < 2) return
  setSaving(true)
  try {
    const boxes = keeps.map((item) => {
      const box = item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h }
      return { item, box: { x: Number(box.x) || 0, y: Number(box.y) || 0, w: Number(box.w) || 1, h: Number(box.h) || 1 } }
    })
    const minX = Math.min(...boxes.map((row) => row.box.x))
    const minY = Math.min(...boxes.map((row) => row.box.y))
    const maxX = Math.max(...boxes.map((row) => row.box.x + row.box.w))
    const maxY = Math.max(...boxes.map((row) => row.box.y + row.box.h))
    const dx = Math.round((canvasSize.w - (maxX - minX)) / 2 - minX)
    const dy = Math.round((canvasSize.h - (maxY - minY)) / 2 - minY)
    for (const row of boxes) {
      const body = await api.post('bbox', {
        session: props.session, taskId: props.taskId,
        resultId: row.item.resultId, index: row.item.index,
        bbox: { x: row.box.x + dx, y: row.box.y + dy, w: row.box.w, h: row.box.h },
      })
      if (body && body.error) throw new Error(body.error)
    }
    setMsg('整组已居中（相对位置不变）')
    if (props.onSaved) props.onSaved()
  } catch (failure) {
    setMsg(String((failure && failure.message) || failure))
  } finally { setSaving(false) }
}

const field = (label, key) => h('label', { key, style: { ...S.type.label, display: 'flex', alignItems: 'center', gap: 4 } }, label,
    h(Field, {
      style: { width: 64 }, value: String(bbox ? bbox[key] : ''),
      onChange: (event) => {
        const value = Number(event.target.value)
        if (!Number.isFinite(value) || !bbox) return
        const next = { ...bbox, [key]: value }
        if (key === 'x') next.x = Math.max(0, Math.min(canvasSize.w - next.w, value))
        if (key === 'y') next.y = Math.max(0, Math.min(canvasSize.h - next.h, value))
        setBbox(next)
      },
    }))

  const layerBoxes = keeps.map((item) => {
    const key = item.resultId + '#' + item.index
    const loaded = images.find((row) => row.key === key)
    const box = key === targetKey && bbox ? bbox : (item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h })
    // 用 Thumb（内部才是原生 img，spec/45 只允许它）
    return h(Thumb, {
      key,
      S,
      src: loaded ? loaded.url : '',
      alt: key,
      onZoom: undefined,
      style: {
        position: 'absolute', left: Math.round(box.x * scale), top: Math.round(box.y * scale),
        width: Math.max(1, Math.round(box.w * scale)), height: Math.max(1, Math.round(box.h * scale)),
        objectFit: 'fill', pointerEvents: 'none', opacity: loaded ? 1 : 0.15,
      },
    })
  })
  const targetBox = bbox
    ? h('div', {
      key: 'target-box',
      style: {
        position: 'absolute', left: Math.round(bbox.x * scale), top: Math.round(bbox.y * scale),
        width: Math.max(1, Math.round(bbox.w * scale)), height: Math.max(1, Math.round(bbox.h * scale)),
        border: '2px dashed ' + S.warn, pointerEvents: 'none',
      },
    })
    : null

  return h(Modal, {
    S, open, size: 'canvas', resizeKey: 'position', title: '摆放 · ' + (targetKey || '（先选一层）'),
    onClose: props.onClose,
    footer: [
      h(Btn, { key: 'save', tone: 'primary', size: 'md', disabled: saving, onClick: () => { void save() } }, saving ? '保存中…' : '保存位置'),
    ],
  }, [
    h('div', { key: 'position-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8, height: '100%', minHeight: 0 } }, [
      h('div', { key: 'tip', style: { ...S.type.hint, lineHeight: 1.6 } },
        '拖动虚线框定位这一层；画布 ' + canvasSize.w + '×' + canvasSize.h + '，实际尺寸 ' + (bbox ? bbox.w + '×' + bbox.h : '?')),
      bbox && bbox.w >= canvasSize.w && bbox.h >= canvasSize.h
        ? h('div', { key: 'fulltip', style: S.warnLine }, '这一层与画布同尺寸，没有可移动的余量；等裁剪成实际尺寸后才能拖动定位')
        : null,
      h('div', { key: 'cv', style: { display: 'flex', gap: S.space8, flex: '1 1 auto', minHeight: 0, alignItems: 'stretch' } }, [
        h('div', {
          key: 'list',
          style: { width: 132, flex: '0 0 132px', height: '100%', minHeight: 0, overflow: 'auto', border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: 4 },
        }, keeps.map((item) => {
          const itemKey = item.resultId + '#' + item.index
          const picked = itemKey === targetKey
          const loaded = images.find((row) => row.key === itemKey)
          return h('div', {
            key: itemKey,
            title: '选中这一层后拖动',
            onClick: () => setSelectedKey(itemKey),
            style: {
              display: 'flex', alignItems: 'center', gap: 6, padding: '3px 4px', cursor: 'pointer',
              borderRadius: S.radiusXs, background: picked ? S.keepSoft : 'transparent',
              border: S.borderWidth + ' solid ' + (picked ? S.keepAccent : 'transparent'),
            },
          }, [
            h(Thumb, { key: 't', src: loaded ? loaded.url : '', S, style: { width: 24, height: 24, flex: '0 0 24px', objectFit: 'contain', background: S.checkerSmall } }),
            h('span', { key: 'k', style: S.type.code }, itemKey),
          ])
        })),
        h('div', { key: 'board', ref: boardRef, style: { flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } }, [
          h('div', {
            key: 'box', ref: boxRef,
            style: {
              position: 'relative', width: viewW, height: viewH, overflow: 'hidden',
              background: S.bg, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
              touchAction: 'none', cursor: 'move',
            },
            onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp,
          }, layerBoxes.concat([targetBox])),
        ]),
      ]),
      h('div', { key: 'num', style: { ...S.actions, gap: 12 } }, [
        field('x', 'x'), field('y', 'y'),
        h(Btn, { key: 'center', tone: 'quiet', size: 'sm', onClick: () => setBbox((current) => current ? { ...current, x: Math.round((canvasSize.w - current.w) / 2), y: Math.round((canvasSize.h - current.h) / 2) } : current) }, '居中'),
        keeps.length >= 2 ? h(Btn, { key: 'all-center', tone: 'quiet', size: 'sm', disabled: saving, onClick: () => { void centerGroup() } }, '整组居中') : null,
        h(Btn, { key: 'reset', tone: 'quiet', size: 'sm', onClick: () => setBbox((current) => current ? { ...current, x: 0, y: 0 } : current) }, '重置到左上'),
      ]),
      msg !== '' ? h('div', { key: 'm', style: S.warnLine }, msg) : null,
    ]),
  ])
}
