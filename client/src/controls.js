/** 基础控件（拆自 app.js）：Icon / Btn / Field / Select / Checkbox / Modal 等。 */
import { React, h } from './react.js'
import { V, R, MIXED, TOKENS, makeStyles, getStyles } from './tokens.js'
import { mark } from './log.js'


/**
 * 统一按钮：所有可点控件都走这里（交互态见 spec/45-controls.md）。
 * 内联样式没法写 :hover，所以用 React 状态机模拟，效果与宿主一致。
 */
/** 统一输入框/下拉：高度 26、内边距 0 8、hover 加深描边、focus 出焦点环。 */
function Field(props) {
  const S = props.S || getStyles()
  const [hover, setHover] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const keyboard = useModality() === 'keyboard'
  const { S: _S, as, style, ...rest } = props
  const Tag = as === 'select' ? 'select' : as === 'textarea' ? 'textarea' : 'input'
  const base = {
    appearance: 'none', boxSizing: 'border-box',
    height: as === 'textarea' ? 'auto' : S.fieldH, minWidth: 0, padding: as === 'textarea' ? '8px 10px' : '0 10px',
    border: S.borderWidth + ' solid ' + ((focused || hover) && !(focused && keyboard) ? S.line3 : S.line2),
    outline: 'none',
    borderRadius: S.radiusSm,
    background: S.card, color: S.text,
    fontFamily: 'inherit', fontSize: S.fontMd, fontWeight: S.weightRegular,
  }
  if (focused && keyboard) { base.outline = S.focusWidth + ' solid ' + S.focusColor; base.outlineOffset = '1px' }
  if (Tag === 'select') {
    // 与宿主一致：去掉系统箭头，换成同一枚 12px chevron（data URI 解析不了 token，
    // 描边色沿用宿主 caption gray #81858C，见 spec/40-theme.md §4 例外）
    base.appearance = 'none'
    base.paddingRight = 28
    base.backgroundImage = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 12 12%27 fill=%27none%27%3E%3Cpath d=%27M3 4.5L6 7.5L9 4.5%27 stroke=%27%2381858C%27 stroke-width=%271.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E")'
    base.backgroundRepeat = 'no-repeat'
    base.backgroundPosition = 'right 10px center'
    base.backgroundSize = '12px 12px'
  }
  return h(Tag, {
    'data-ls-field': props.as === 'textarea' ? undefined : '',
    ...rest,
    style: { ...base, ...style },
    onMouseEnter: (event) => { setHover(true); if (props.onMouseEnter) props.onMouseEnter(event) },
    onMouseLeave: (event) => { setHover(false); if (props.onMouseLeave) props.onMouseLeave(event) },
    onFocus: (event) => { setFocused(true); if (props.onFocus) props.onFocus(event) },
    onBlur: (event) => { setFocused(false); if (props.onBlur) props.onBlur(event) },
  })
}

/**
 * 统一弹窗：遮罩用宿主 bg-mask-1，面板用 radius-panel + bg-layer-2 + elevation-prominent
 * （尺寸与层次照抄 settings 的面板：800 宽、28 圆角、无独立描边——描边由 elevation 自带）。
 */
/**
 * 弹窗尺寸记忆：{ w, h } 存在 localStorage（dshas.size.<key>），
 * 拖右下角改尺寸，下次打开沿用。
 */
function useStoredSize(storageKey, fallback) {
  const read = () => {
    try {
      const raw = window.localStorage.getItem('dshas.size.' + storageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && Number(parsed.w) > 0) return { w: Number(parsed.w), h: Number(parsed.h) || 0 }
      }
    } catch (error) { /* 读不到用默认 */ }
    return fallback
  }
  const [size, setSize] = React.useState(read)
  const persist = (next) => {
    setSize(next)
    try { window.localStorage.setItem('dshas.size.' + storageKey, JSON.stringify(next)) } catch (error) { /* 存不住就算了 */ }
  }
  return [size, persist]
}

/**
 * 分段控件（两/多项二选一）：滑块跟随选中项，语义是“选哪个”而不是“开关”。
 * 用于「内容/画布」这类视图选项；title 走主题化 tooltip。
 */
function Segmented(props) {
  const options = Array.isArray(props.options) ? props.options : []
  return h('div', {
    role: 'group',
    'aria-label': props.label || '',
    className: 'dshas-seg',
    style: props.style || {},
  }, options.map((option) => h('button', {
    key: option.value,
    type: 'button',
    className: 'dshas-seg__item',
    'aria-pressed': option.value === props.value ? 'true' : 'false',
    onClick: () => { if (props.onChange) props.onChange(option.value) },
  }, option.label)))
}

function Range({ S: _S, label, style, onChange, ...rest }) {
  return h('input', {
    ...rest, type: 'range', 'aria-label': label || '', style: style || {},
    onChange: (event) => { if (onChange) onChange(Number(event.target.value)) },
  })
}

const modalStack = []
let modalSequence = 0
const modalStackListeners = new Set()
function notifyModalStack() {
  for (const listener of modalStackListeners) listener()
}

/** 让非 Modal 的全屏层（如灯箱）也参与弹窗栈：打开时隐藏下层，关闭后恢复下层。 */
function useModalStackLayer(open) {
  const idRef = React.useRef(null)
  if (idRef.current === null) idRef.current = 'layer-' + (++modalSequence)
  const [, setTick] = React.useState(0)
  React.useEffect(() => {
    const tick = () => setTick((value) => value + 1)
    modalStackListeners.add(tick)
    return () => modalStackListeners.delete(tick)
  }, [])
  React.useEffect(() => {
    if (open !== true) return undefined
    const id = idRef.current
    modalStack.push(id)
    notifyModalStack()
    return () => {
      const at = modalStack.lastIndexOf(id)
      if (at >= 0) { modalStack.splice(at, 1); notifyModalStack() }
    }
  }, [open])
  return modalStack[modalStack.length - 1] === idRef.current
}

const MODAL_TIERS = {
  compact: { width: 460, maxHeightVh: 70 },
  standard: { width: 560, maxHeightVh: 80 },
  detail: { width: 620, maxHeightVh: 84 },
  wide: { width: 760, maxHeightVh: 86 },
  canvas: { width: 900, maxHeightVh: 90 },
}
function modalTierOf(props) {
  if (props.size && MODAL_TIERS[props.size]) return props.size
  const width = Number(props.width) || 720
  if (width <= 460) return 'compact'
  if (width <= 560) return 'standard'
  if (width <= 620) return 'detail'
  if (width <= 760) return 'wide'
  return 'canvas'
}

function Modal(props) {
  const S = props.S || getStyles()
  const tierName = modalTierOf(props)
  const tier = MODAL_TIERS[tierName]
  const resizable = tierName === 'canvas' && Boolean(props.resizeKey)
  const [size, setSize] = useStoredSize(props.resizeKey || 'modal', { w: tier.width, h: 0 })
  const requestedW = resizable && size.w ? Math.min(Math.max(size.w, 720), 960) : tier.width
  const requestedH = resizable && size.h ? Math.min(Math.max(size.h, 480), 820) : 640
  const dragRef = React.useRef(null)
  const sizeRef = React.useRef({ w: requestedW, h: requestedH })
  sizeRef.current = { w: requestedW, h: requestedH }
  const modalIdRef = React.useRef(null)
  if (modalIdRef.current === null) modalIdRef.current = 'modal-' + (++modalSequence)
  const [, setStackTick] = React.useState(0)
  React.useEffect(() => {
    const tick = () => setStackTick((value) => value + 1)
    modalStackListeners.add(tick)
    return () => modalStackListeners.delete(tick)
  }, [])
  React.useEffect(() => {
    if (props.open !== true) return undefined
    const id = modalIdRef.current
    modalStack.push(id)
    notifyModalStack()
    return () => {
      const at = modalStack.lastIndexOf(id)
      if (at >= 0) { modalStack.splice(at, 1); notifyModalStack() }
    }
  }, [props.open])
  const modalTop = modalStack[modalStack.length - 1] === modalIdRef.current
  React.useEffect(() => {
    if (props.open !== true || !modalTop) return undefined
    const onKey = (event) => { if (event.key === 'Escape' && props.onClose) { event.preventDefault(); props.onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [props.open, modalTop, props.onClose])
  if (props.open !== true) return null

  const overlay = {
    position: 'fixed', inset: 0, zIndex: 9999,
    background: S.mask,
    display: modalTop ? 'flex' : 'none', alignItems: 'center', justifyContent: 'center', padding: 24,
  }
  const panel = {
    position: 'relative',
    width: 'min(' + requestedW + 'px, calc(100vw - 48px))',
    ...(tierName === 'canvas' ? { height: 'min(' + requestedH + 'px, calc(100vh - 48px))' } : {}),
    maxHeight: tierName === 'canvas' ? 'min(90vh, calc(100vh - 48px))' : 'min(' + tier.maxHeightVh + 'vh, calc(100vh - 48px))',
    '--dsw-elevation-stroke-color': S.line2,
  }
  const header = h('div', {
    key: 'h',
    className: 'dshas-modal__header',
  }, [
    h('span', { key: 't', className: 'dshas-modal__title' }, props.title || ''),
    props.headerExtra ? h('span', { key: 'x', style: { flex: '0 0 auto' } }, props.headerExtra) : null,
    h(Btn, {
      key: 'c', tone: 'icon', 'aria-label': '关闭',
      onClick: props.onClose,
    }, h(Icon, { S, name: 'close', size: S.icon.md })),
  ])
  const body = h('div', {
    key: 'b',
    className: 'dshas-scroll dshas-modal__body',
  }, props.children)
  const footer = props.footer
    ? h('div', { key: 'f', className: 'dshas-modal__footer' }, props.footer)
    : null
  const resizeHandle = resizable
    ? h('div', {
      key: 'rz', title: '拖动调整大小',
      onPointerDown: (event) => {
        try { event.preventDefault() } catch (error) { /* 忽略 */ }
        const start = { x: event.clientX, y: event.clientY, w: sizeRef.current.w || requestedW, h: sizeRef.current.h || requestedH }
        const maxW = Math.max(360, Math.round((window.innerWidth || 1200) * 0.94))
        const maxH = Math.max(260, Math.round((window.innerHeight || 900) * 0.9))
        const move = (moveEvent) => {
          const w = Math.min(maxW, Math.max(360, start.w + (moveEvent.clientX - start.x)))
          const hgt = Math.min(maxH, Math.max(260, start.h + (moveEvent.clientY - start.y)))
          const next = { w, h: hgt }
          sizeRef.current = next
          setSize(next)
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          try { window.localStorage.setItem('dshas.size.' + (props.resizeKey || 'modal'), JSON.stringify(sizeRef.current)) } catch (error) { /* 忽略 */ }
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      },
      style: {
        position: 'absolute', right: 0, bottom: 0, width: 18, height: 18,
        cursor: 'nwse-resize', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end',
        padding: '0 3px 1px 0', color: S.muted, fontSize: 10, userSelect: 'none',
      },
    }, '◢')
    : null
  return h('div', { className: 'dshas-modal-overlay', style: overlay, onClick: modalTop ? props.onClose : undefined, 'aria-hidden': modalTop ? undefined : 'true' }, h('div', { className: 'dshas-modal', style: panel, onClick: (event) => event.stopPropagation() }, [header, body, footer, resizeHandle]))
}

/**
 * 自建下拉：原生 <select> 的弹出列表由系统绘制（CSS 进不去），
 * 宿主的模型选择器也是自建 listbox，这里按同一套做（spec/45-controls.md §3.3）。
 */
function Select(props) {
  const S = props.S || getStyles()
  const [open, setOpen] = React.useState(false)
  const [hoverIndex, setHoverIndex] = React.useState(-1)
  const [focused, setFocused] = React.useState(false)
  const [hovered, setHovered] = React.useState(false)
  const keyboard = useModality() === 'keyboard'
  const rootRef = React.useRef(null)
  const options = props.options || []
  const current = options.find((option) => option.value === props.value)
  const hasDescription = options.some((option) => Boolean(option.description))
  const fullTitle = (option) => option.title || [option.label, option.description].filter(Boolean).join('\n')
  const popupSizing = props.popupMinWidth !== undefined
    ? { left: 0, right: 'auto', width: 'max-content', minWidth: props.popupMinWidth, maxWidth: props.popupMaxWidth || 'calc(100vw - 32px)' }
    : { left: 0, right: 0 }

  React.useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (rootRef.current !== null && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const height = S.fieldH
  const triggerStyle = {
    appearance: 'none', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8,
    width: '100%', height, minWidth: 0, padding: '0 8px 0 10px',
    border: S.borderWidth + ' solid ' + (open || hovered ? S.line3 : S.line2),
    borderRadius: S.radiusSm, background: S.card, color: S.text,
    fontFamily: 'inherit', fontSize: S.fontMd, fontWeight: S.weightRegular,
    cursor: 'pointer', textAlign: 'left', outline: 'none',
  }
  if (focused && keyboard) { triggerStyle.outline = S.focusWidth + ' solid ' + S.focusColor; triggerStyle.outlineOffset = '1px' }
  const trigger = h('button', {
    type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': open ? 'true' : 'false',
    disabled: props.disabled === true,
    style: triggerStyle,
    onClick: () => { if (!props.disabled) setOpen(!open) },
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onKeyDown: (event) => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setOpen(true)
      }
    },
  }, [
    h(Tip, {
      key: 'l', S, text: current ? fullTitle(current) : '', focusable: false, overflowOnly: true,
      style: { flex: '1 1 auto', minWidth: 0 }, childStyle: { display: 'flex', flex: '1 1 auto', minWidth: 0 },
    }, h('span', { 'data-tip-line': '1', style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: current ? S.text : S.muted } }, current ? current.label : (props.placeholder || ''))),
        h(Icon, { key: 'c', S, name: 'chevron', color: S.muted, size: S.icon.xs }),
  ])

  const popup = open ? h('div', {
    role: 'listbox',
    style: {
      position: 'absolute', top: 'calc(100% + 4px)', zIndex: 30, ...popupSizing,
      maxHeight: hasDescription ? 360 : 240, ...S.scrollBox, padding: 4,
      background: S.float, color: S.text, border: 'none',
      borderRadius: S.radiusMd, boxShadow: S.elevationProminent, '--dsw-elevation-stroke-color': S.line2,
    },
  }, options.map((option, index) => {
    const selected = option.value === props.value
    const described = Boolean(option.description)
    const itemStyle = {
      display: 'flex', alignItems: 'center', gap: 8, minHeight: 28, height: described ? 'auto' : 28, padding: described ? '5px 8px' : '0 8px',
      borderRadius: S.radiusSm, cursor: 'pointer',
      background: hoverIndex === index ? S.hover : 'transparent',
      color: selected ? S.text : S.text, fontSize: S.fontSm, fontWeight: selected ? S.weightMedium : S.weightRegular,
    }
    return h('div', {
      key: String(option.value) + ':' + index,
      role: 'option', 'aria-selected': selected ? 'true' : 'false',
      onMouseEnter: () => setHoverIndex(index),
      onMouseLeave: () => setHoverIndex(-1),
      onClick: () => { setOpen(false); if (props.onChange) props.onChange(option.value) },
      style: itemStyle,
    }, [
      h(Tip, {
        key: 't', S, text: fullTitle(option), focusable: false, overflowOnly: true,
        style: { flex: '1 1 auto', minWidth: 0 }, childStyle: { display: 'flex', flex: '1 1 auto', minWidth: 0 },
      }, h('span', { style: { flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1, overflow: 'hidden' } }, [
        h('span', { key: 'l', 'data-tip-line': '1', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, option.label),
        described ? h('span', { key: 'd', 'data-tip-line': '1', style: { ...S.type.hint, lineHeight: S.lhTight, fontWeight: S.weightRegular, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, option.description) : null,
      ])),
      selected ? h(Icon, { key: 'ok', S, name: 'check', color: S.accent, size: S.icon.sm }) : null,
    ])
  })) : null

  return h('div', {
    ref: rootRef,
    style: { position: 'relative', flex: props.flex || '1 1 auto', minWidth: 0, ...props.style },
  }, [trigger, popup])
}

/** 时间显示（唯一实现；之前两个组件各写了一份）。 */
const fmtTime = (iso) => {
  if (!iso) return ''
  try { return new Date(iso).toLocaleString('zh-CN', { hour12: false }) } catch (error) { return String(iso) }
}

/** B-93 图标原语：一个 16 格 SVG 线性库，尺寸只能从 S.icon.xs/sm/md/lg 取（见 docs/ui/ICON-RULES.md）。 */
function Icon(props) {
  const S = props.S || getStyles()
  const size = props.size || (S.icon && S.icon.md) || 16
  const numericSize = Number(size) || 16
  const strokeWidth = props.strokeWidth || (numericSize <= 12 ? 2 : numericSize <= 14 ? 1.8 : numericSize <= 16 ? 1.7 : 1.5)
  const stroke = props.color || 'currentColor'
  const paths = {
    close: 'M4 4l8 8M12 4l-8 8',
    folder: 'M2 4h4l1.5 2H14v6.5H2z',
    image: 'M2.5 3.5h11v9h-11zM5 7l2 2 2.5-3 3 3.5',
    check: 'M3 8.5l3.2 3.2L13 5',
    chevron: 'M4.5 6.5L8 10l3.5-3.5',
    down: 'M4 6l4 4 4-4', right: 'M6 4 10 8l-4 4', up: 'M4 10l4-4 4 4', left: 'M10 4 6 8l4 4',
    'chevron-down': 'M4 6l4 4 4-4', 'chevron-right': 'M6 4 10 8l-4 4', 'chevron-up': 'M4 10l4-4 4 4', 'chevron-left': 'M10 4 6 8l4 4',
    'arrow-left': 'M7 3L2 8l5 5M2 8h12', search: 'M7 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M9.7 9.7L13 13',
    warning: 'M8 2.3L14 13H2zM8 6v3.2M8 11.3h.01', info: 'M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12M8 7v4M8 5h.01',
    more: 'M3 8h.01M8 8h.01M13 8h.01',
    'check-square': 'M2.5 2.5h11v11h-11zM5 8l2.1 2.1L11.5 6',
    grip: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
    locate: 'M8 2v2M8 12v2M2 8h2M12 8h2M8 5.5A2.5 2.5 0 1 0 8 10.5 2.5 2.5 0 0 0 8 5.5Z',
    trash: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8h5.8l.6-8',
    plus: 'M8 3v10M3 8h10',
  }
  return h('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
  }, h('path', { d: paths[props.name] || '' }))
}

/**
 * 输入模态（对齐宿主的 data-input-modality）：
 * - keyboard：最近一次交互是 Tab → 画焦点环
 * - pointer：最近一次是鼠标/触摸 → 不画环，输入框只把描边加深一档
 * 这样"点一下按钮就冒蓝框"不会出现（spec/45-controls.md §3.2.1）。
 */
const MODALITY = { value: 'pointer', listeners: new Set(), installed: false }

function setModality(next) {
  if (MODALITY.value === next) return
  MODALITY.value = next
  for (const listener of MODALITY.listeners) listener(next)
}

function installModality() {
  if (MODALITY.installed) return
  MODALITY.installed = true
  try {
    window.addEventListener('keydown', (event) => { if (event.key === 'Tab') setModality('keyboard') }, true)
    window.addEventListener('pointerdown', () => setModality('pointer'), true)
    window.addEventListener('mousedown', () => setModality('pointer'), true)
  } catch (error) { /* 环境不支持就一直是 pointer */ }
}

function useModality() {
  const [value, setValue] = React.useState(MODALITY.value)
  React.useEffect(() => {
    installModality()
    MODALITY.listeners.add(setValue)
    return () => MODALITY.listeners.delete(setValue)
  }, [])
  return value
}

let BASE_S = null

/**
 * 主题化 tooltip：长文本（参数 JSON、路径）用它在悬停/聚焦时看全文。
 * 不用原生 title（样式不可控、延迟长、深色主题不跟）。
 */
function Tip(props) {
  const S = props.S || getStyles()
  const [pos, setPos] = React.useState(null)
  const [overflow, setOverflow] = React.useState(false)
  const rootRef = React.useRef(null)
  React.useEffect(() => {
    if (!props.overflowOnly) { if (overflow) setOverflow(false); return undefined }
    const measure = () => {
      const root = rootRef.current
      if (!root) return
      const lines = Array.from(root.querySelectorAll('[data-tip-line]'))
      setOverflow(lines.length > 0
        ? lines.some((line) => line.scrollWidth > line.clientWidth + 1 || line.scrollHeight > line.clientHeight + 1)
        : root.scrollWidth > root.clientWidth + 1)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [props.overflowOnly, props.text])
  const tipText = props.overflowOnly ? (overflow ? props.text : '') : props.text
  const show = (event) => {
    if (!tipText) return
    const rect = event.currentTarget.getBoundingClientRect()
    const width = Math.min(560, Math.max(320, Math.min(rect.width + 120, 560)))
    setPos({ left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 12)), top: rect.bottom + 6, width })
  }
  const hide = () => setPos(null)
  const bubble = pos === null ? null : h('div', {
    role: 'tooltip',
    style: {
      position: 'fixed', left: pos.left, top: pos.top, width: pos.width, zIndex: 10050,
      background: S.float, border: S.borderWidth + ' solid ' + S.line2, boxShadow: S.elevationPanel,
      borderRadius: S.radiusSm, padding: '6px 8px', fontSize: S.fontXs, lineHeight: S.lhBody,
      color: S.text, whiteSpace: 'pre-wrap', wordBreak: 'break-all', pointerEvents: 'none',
    },
  }, tipText)
  const child = h('span', {
    style: { display: 'inline-flex', minWidth: 0, maxWidth: '100%', ...(props.childStyle || {}) },
    onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide,
    tabIndex: props.focusable === false ? undefined : (tipText ? 0 : undefined),
  }, props.children)
  return h('span', { ref: rootRef, style: { display: 'inline-flex', minWidth: 0, maxWidth: '100%', position: 'relative', ...(props.style || {}) } }, [child, bubble])
}

function Checkbox(props) {
  const S = props.S || getStyles()
  const checked = props.checked === true
  const indeterminate = props.indeterminate === true
  const disabled = props.disabled === true
  const [hover, setHover] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const keyboard = useModality() === 'keyboard'
  const toggle = () => { if (!disabled && props.onChange) props.onChange(!checked) }
  // 自绘方框：原生 checkbox 的勾/底色/圆角由系统画，控制不住（统一用 SVG）
  const box = {
    width: 16, height: 16, flex: '0 0 auto', boxSizing: 'border-box',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    border: ((checked || indeterminate) ? 1 : S.borderWidth) + ' solid ' + ((checked || indeterminate) ? S.accent : (hover ? S.line3 : S.line2)),
    borderRadius: S.radiusXs,
    background: (checked || indeterminate) ? S.accent : 'transparent',
    color: S.onAccent,
    outline: focused && keyboard ? S.focusWidth + ' solid ' + S.focusColor : 'none',
    outlineOffset: 1,
    cursor: disabled ? 'default' : 'pointer',
    transition: 'background-color .1s, border-color .1s',
  }
  return h('span', {
    role: 'checkbox',
    'aria-checked': checked ? 'true' : (indeterminate ? 'mixed' : 'false'),
    'aria-label': props['aria-label'] || props.ariaLabel || undefined,
    'aria-disabled': disabled ? 'true' : 'false',
    tabIndex: disabled ? -1 : 0,
    onClick: toggle,
    onKeyDown: (event) => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggle() }
    },
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => { setHover(false) },
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    style: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1, fontSize: S.fontSm, color: S.text, userSelect: 'none' },
  }, [
    h('span', { key: 'b', style: box }, checked
      ? h('svg', { key: 'c', width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M3 8.5l3.2 3.2L13 5' }))
      : (indeterminate ? h('span', { key: 'm', style: { width: 8, height: 2, borderRadius: S.radiusXs, background: 'currentColor' } }) : null)),
    props.children || props.label ? h('span', { key: 'l' }, props.children || props.label) : null,
  ].filter(Boolean))
}

/**
 * B-91 控件角色约束：视图切换（tablist/tab）——选中态是下划线，不是“按下的按钮”。
 * options：[{value,label,probe?}]；左右方向键切换。
 */
function TabStrip(props) {
  const options = Array.isArray(props.options) ? props.options : []
  const value = String(props.value)
  const move = (event, delta) => {
    const at = options.findIndex((option) => String(option.value) === value)
    if (at < 0 || options.length === 0) return
    const next = (at + delta + options.length) % options.length
    event.preventDefault()
    if (props.onChange) props.onChange(options[next].value)
    const tabs = event.currentTarget && event.currentTarget.parentElement ? event.currentTarget.parentElement.querySelectorAll('[role="tab"]') : null
    if (tabs && tabs[next] && tabs[next].focus) tabs[next].focus()
  }
  return h('div', { role: 'tablist', 'aria-label': props.label || '视图', className: 'dshas-tabstrip', style: props.style || {} },
    options.map((option) => h('button', {
      key: String(option.value), type: 'button', role: 'tab', className: 'dshas-tabstrip__item',
      'aria-selected': String(option.value) === value ? 'true' : 'false', 'data-probe': option.probe,
      onClick: () => { if (props.onChange) props.onChange(option.value) },
      onKeyDown: (event) => {
        if (event.key === 'ArrowRight') move(event, 1)
        else if (event.key === 'ArrowLeft') move(event, -1)
        else if (event.key === 'Home' && options.length) { event.preventDefault(); if (props.onChange) props.onChange(options[0].value) }
        else if (event.key === 'End' && options.length) { event.preventDefault(); if (props.onChange) props.onChange(options[options.length - 1].value) }
      },
    }, option.label)))
}

/**
 * B-91 控件角色约束：互斥筛选（radiogroup/radio）——有圆点，不是 Btn selected。
 * options：[{value,label}]；label 同时给可见文本与 aria-label，probePrefix 生成 data-probe。
 */
function RadioGroup(props) {
  const S = props.S || getStyles()
  const options = Array.isArray(props.options) ? props.options : []
  const value = String(props.value)
  const move = (event, delta) => {
    const at = options.findIndex((option) => String(option.value) === value)
    if (at < 0 || options.length === 0) return
    const next = (at + delta + options.length) % options.length
    event.preventDefault()
    if (props.onChange) props.onChange(options[next].value)
    const radios = event.currentTarget && event.currentTarget.parentElement ? event.currentTarget.parentElement.querySelectorAll('[role="radio"]') : null
    if (radios && radios[next] && radios[next].focus) radios[next].focus()
  }
  return h('div', { role: 'radiogroup', 'aria-label': props.ariaLabel || props.label || '', className: 'dshas-radio-group', style: props.style || {} }, [
    props.label ? h('span', { key: 'lab', 'aria-hidden': 'true', style: { ...S.type.label, minWidth: 32, flex: '0 0 auto' } }, props.label) : null,
    ...options.map((option) => {
      const checked = String(option.value) === value
      return h('button', {
        key: String(option.value), type: 'button', role: 'radio', className: 'dshas-radio',
        'aria-checked': checked ? 'true' : 'false', 'data-probe': props.probePrefix ? props.probePrefix + '-' + option.value : option.probe,
        tabIndex: checked ? 0 : -1,
        onClick: () => { if (props.onChange) props.onChange(option.value) },
        onKeyDown: (event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(event, 1)
          else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(event, -1)
        },
      }, [
        h('span', { key: 'mark', className: 'dshas-radio__mark', 'aria-hidden': 'true' }, checked ? h('span', { key: 'dot', className: 'dshas-radio__dot' }) : null),
        h('span', { key: 'text' }, option.label),
      ])
    }),
  ])
}

/** B-91：展开/收起入口（aria-expanded）；与普通动作按钮视觉分离，不传 selected。 */
function DisclosureButton(props) {
  const S = props.S || getStyles()
  const { S: _S, open, children, disabled, onClick, style, ...rest } = props
  const turnedOff = disabled === true
  return h('button', {
    ...rest, type: 'button', className: ['dshas-disclosure', props.className].filter(Boolean).join(' '),
    'aria-expanded': open === true ? 'true' : 'false', disabled: turnedOff || undefined, style: style || {},
    onClick: (event) => { if (!turnedOff && onClick) onClick(event) },
  }, [h('span', { key: 'text' }, children), h('span', { key: 'caret', className: 'dshas-disclosure__caret' }, h(Icon, { S, name: 'chevron-down', size: (S.icon && S.icon.xs) || 12 }))])
}

/** B-91：去另一个界面/弹层的入口（link 外观的 button；仍可带 aria-haspopup）。 */
function EntryLink(props) {
  const S = props.S || getStyles()
  const { S: _S, children, disabled, onClick, style, ...rest } = props
  const turnedOff = disabled === true
  return h('button', {
    ...rest, type: 'button', className: ['dshas-entrylink', props.className].filter(Boolean).join(' '),
    disabled: turnedOff || undefined, style: style || {},
    onClick: (event) => { if (!turnedOff && onClick) onClick(event) },
  }, [h('span', { key: 'text' }, children), h('span', { key: 'arrow', className: 'dshas-entrylink__arrow' }, h(Icon, { S, name: 'chevron-right', size: (S.icon && S.icon.sm) || 14 }))])
}

function Btn(props) {
  const S = props.S || getStyles()
  const variant = props.variant || 'default'
  const disabled = props.disabled === true
  const tone = props.tone ? String(props.tone) : ''
  const size = props.size ? String(props.size) : ''
  const { S: _S, variant: _v, tone: _tone, size: _size, style, children, selected, type: _type, onClick, onKeyDown, ...rest } = props
  const mini = size === 'sm' || (!size && (variant === 'mini' || variant === 'keepOn'))
  const icon = tone === 'icon' || (!tone && variant === 'icon')
  const bare = !tone && variant === 'bare'
  const toneClass = tone === 'quiet' ? 'quiet' : tone === 'primary' ? 'primary' : tone === 'icon' ? 'icon' : tone === 'danger' ? 'danger' : ''
  const styleKind = toneClass || variant
  const base = {
    boxSizing: 'border-box',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
    height: bare ? 'auto' : icon ? S.controlHIcon : (size === 'sm' ? (S.controlHSm || '24px') : mini ? S.controlHMini : S.controlH),
    width: icon ? 24 : 'auto',
    padding: bare ? 0 : icon ? 0 : mini ? '0 8px' : '0 12px',
    flex: '0 0 auto', whiteSpace: 'nowrap',
    font: 'inherit', fontSize: mini ? S.fontXs : S.fontMd, fontWeight: S.weightMedium, lineHeight: S.lhTight,
    outline: 'none', userSelect: 'none', WebkitTapHighlightColor: 'transparent',
  }
  // 调用方常传 S.btn / S.mini（含颜色）；颜色交给 class，内联只保留几何
  const safeStyle = { ...(style || {}) }
  for (const key of ['background', 'backgroundColor', 'backgroundImage', 'border', 'borderColor', 'color', 'cursor', 'transition', 'boxShadow', 'opacity']) delete safeStyle[key]

  const activate = (event) => {
    if (disabled) return
    if (typeof onClick === 'function') onClick(event)
  }
  return h('div', {
    ...rest,
    className: ['dshas-btn', 'dshas-btn--' + styleKind, props.className].filter(Boolean).join(' '),
    role: 'button',
    tabIndex: disabled ? -1 : 0,
    'aria-disabled': disabled ? 'true' : 'false',
    'aria-pressed': selected === true ? 'true' : undefined,
    style: { ...base, ...safeStyle },
    onClick: activate,
    onKeyDown: (event) => {
      if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        activate(event)
      }
      if (typeof onKeyDown === 'function') onKeyDown(event)
    },
  }, children)
}

function Spinner(props) {
  const S = props.S || getStyles()
  const size = props.size || 13
  return h('svg', {
    width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true',
    style: { flex: '0 0 auto', animation: 'dshas-spin 1s linear infinite' },
  }, [
    h('circle', { key: 'c', cx: 12, cy: 12, r: 9, fill: 'none', stroke: S.line3, strokeWidth: 3 }),
    h('path', { key: 'p', d: 'M12 3a9 9 0 0 1 9 9', fill: 'none', stroke: S.keepAccent, strokeWidth: 3, strokeLinecap: 'round' }),
  ])
}

export { BASE_S, Spinner, Btn, Checkbox, Segmented, TabStrip, RadioGroup, DisclosureButton, EntryLink, Range, Tip, Field, Icon, MODALITY, Modal, Select, fmtTime, installModality, setModality, useModality, useStoredSize, useModalStackLayer }
