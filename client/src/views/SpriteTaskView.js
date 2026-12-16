/**
 * 精灵交付任务视图（sprite deliverableKind）。
 *
 * 不是层栈 UI 的变体：这里看的是「一个精灵版本」的帧序列、确认状态和导出/交付。
 * 逐帧浏览状态只是本页辅助（已看标记不写 manifest）；确认/导出/交付仍走原任务路由。
 */
import { React, h } from '../react.js'
import { Btn, Select, Segmented, Range, fmtTime, Tip } from '../controls.js'
import { Lightbox } from './Lightbox.js'
import { ExportDirControl, ExportDirHistory } from './ExportDirControl.js'
import { ExportHistoryPanel, useExportSelection } from './ExportHistoryPanel.js'
import { TaskHeader } from './TaskHeader.js'
import { StageSection } from './StageSection.js'

export const NEED = ['api']

function frameImage(api, frame, index) {
  if (!frame || !frame.abs || frame.exists === false) return ''
  return api.image(frame.abs, frame.actualSha256 || frame.sha256 || String(index))
}

function historySourceLabel(item) {
  const source = item && item.source ? item.source : {}
  if (source.kind === 'sprite-frame-edit') {
    const by = source.by === 'user' ? '用户' : String(source.by || '')
    return '改帧 · 来自 sprite v' + String(source.baseVersion || '?') + (by ? ' · ' + by : '')
  }
  if (source.kind === 'sprite-frame-restore') {
    return '恢复历史帧 · R' + String(source.restoredFromRevision || '?') + '（来自 sprite v' + String(source.restoredFromSpriteVersion || '?') + '）'
  }
  if (!source.kind || source.kind === 'sprite-import') return item && item.revision === 1 ? '初版 · 初始导入' : '导入'
  return '版本变化 · ' + String(source.kind)
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    if (!src) { reject(new Error('图像地址为空')); return }
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('对比图像载入失败'))
    image.src = src
  })
}

async function compareFrameImages(historySrc, currentSrc) {
  const [historyImage, currentImage] = await Promise.all([loadImageElement(historySrc), loadImageElement(currentSrc)])
  const width = Math.max(historyImage.naturalWidth || 0, currentImage.naturalWidth || 0)
  const height = Math.max(historyImage.naturalHeight || 0, currentImage.naturalHeight || 0)
  if (!width || !height) throw new Error('对比图像没有有效尺寸')
  const sample = (image) => {
    const canvas = document.createElement('canvas')
    canvas.width = width; canvas.height = height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  }
  const oldPixels = sample(historyImage)
  const newPixels = sample(currentImage)
  const out = new ImageData(width, height)
  let changed = 0
  for (let i = 0; i < oldPixels.data.length; i += 4) {
    const oldAlpha = oldPixels.data[i + 3]
    const newAlpha = newPixels.data[i + 3]
    const differs = oldAlpha !== newAlpha
      || (oldAlpha !== 0 && (oldPixels.data[i] !== newPixels.data[i] || oldPixels.data[i + 1] !== newPixels.data[i + 1] || oldPixels.data[i + 2] !== newPixels.data[i + 2]))
    if (differs) {
      changed += 1
      out.data[i] = 235; out.data[i + 1] = 64; out.data[i + 2] = 80; out.data[i + 3] = 255
    } else if (newAlpha !== 0) {
      out.data[i] = newPixels.data[i]; out.data[i + 1] = newPixels.data[i + 1]; out.data[i + 2] = newPixels.data[i + 2]
      out.data[i + 3] = Math.max(18, Math.round(newAlpha * 0.18))
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  canvas.getContext('2d').putImageData(out, 0, 0)
  return { width, height, changed, total: width * height, url: canvas.toDataURL('image/png') }
}

export function SpriteTaskView(props) {
  const S = props.S
  const api = props.api
  const session = props.session
  const taskId = props.taskId
  const detail = props.detail
  const sprite = detail.spriteTask || {}
  const frames = Array.isArray(sprite.frames) ? sprite.frames : []
  const fps = Number(sprite.fps) > 0 ? Number(sprite.fps) : 12
  const assetLoop = sprite.loop !== false
  const framesKey = frames.map((frame) => String(frame.sha256 || frame.abs || '')).join('|')
  const [at, setAt] = React.useState(0)
  const [playing, setPlaying] = React.useState(true)
  const [seen, setSeen] = React.useState([])
  const [onion, setOnion] = React.useState(true)
  const [onionOpacity, setOnionOpacity] = React.useState('0.35')
  const [capability, setCapability] = React.useState('')
  const [previewMode, setPreviewMode] = React.useState('contract')
  const [previewSpeed, setPreviewSpeed] = React.useState('1')
  const [zoomIndex, setZoomIndex] = React.useState(-1)
  const [stageHovered, setStageHovered] = React.useState(false)
  const [historyPick, setHistoryPick] = React.useState(null)
  const [compareMode, setCompareMode] = React.useState('single')
  const [compareOverlayOpacity, setCompareOverlayOpacity] = React.useState(50)
  const [diffState, setDiffState] = React.useState(null)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState('info')
  const [openSections, setOpenSections] = React.useState({ layers: true })

  const playbackSpeed = Number(previewSpeed) > 0 ? Number(previewSpeed) : 1
  const loop = previewMode === 'loop' ? true : previewMode === 'once' ? false : assetLoop
  const previewDiffers = previewMode === 'loop' ? !assetLoop : previewMode === 'once' ? assetLoop : false
  const safeAt = frames.length ? Math.min(Math.max(at, 0), frames.length - 1) : 0
  const frame = frames[safeAt] || null
  const previous = frames.length > 0 && (safeAt > 0 || loop)
    ? frames[(safeAt - 1 + frames.length) % frames.length]
    : null
  const seenCount = seen.filter(Boolean).length
  const spriteDecisions = (detail.decisions || []).filter((item) => item && (item.kind === 'sprite' || item.deliverableKind === 'sprite'))
  const confirmed = Boolean(detail.confirm && detail.confirm.confirmed)
  const decision = detail.confirm && detail.confirm.decision ? detail.confirm.decision : null
  const stageOf = (id) => (detail.stages || []).find((stage) => stage.id === id) || { results: [] }
  const exports = stageOf('export').results || []
  const delivers = stageOf('deliver').results || []
  const { selectedExport, selectedExportId, setSelectedExportId, exportCurrent, deliveredCurrent, selectedDeliver } = useExportSelection(exports, confirmed, detail.confirm && detail.confirm.digest, delivers)
  const caps = (detail.capabilities || []).filter((entry) => entry.kind === 'registered' && entry.capabilityKind === 'sprite-export' && !entry.error)
  const activeCap = caps.some((entry) => entry.name === capability) ? capability : (caps[0] ? caps[0].name : '')
  const spec = sprite.spec || { canvas: sprite.canvas || {}, fps: sprite.fps, frameCount: sprite.frameCount, loop: sprite.loop, anchor: sprite.anchor || {} }
  const specText = String(spec.canvas && spec.canvas.w || '?') + '×' + String(spec.canvas && spec.canvas.h || '?') + ' · ' + String(spec.fps || '?') + ' fps（只读） · ' + String(spec.frameCount || frames.length) + ' 帧 · ' + (spec.loop ? '循环' : '单次') + ' · 锚点 (' + String(spec.anchor && spec.anchor.x || 0) + ', ' + String(spec.anchor && spec.anchor.y || 0) + ')'
  const pendingEdits = Array.isArray(detail.spritePendingEdits) ? detail.spritePendingEdits : []
  const pendingByFrame = new Map(pendingEdits.map((item) => [Number(item.frameIndex), item]))
  const currentPending = frame ? (pendingByFrame.get(Number(frame.index)) || null) : null
  const pendingModified = pendingEdits.filter((item) => item.state === 'modified')
  const pendingOpened = pendingEdits.filter((item) => item.state === 'opened')
  const pendingMissing = pendingEdits.filter((item) => item.state === 'missing')
  const historyByIndex = detail.spriteFrameHistory && typeof detail.spriteFrameHistory === 'object' ? detail.spriteFrameHistory : {}
  const frameHistory = frame ? (historyByIndex[String(frame.index)] || []) : []
  const historyPickEntry = historyPick && frame
    ? (frameHistory.find((item) => Number(item.revision) === Number(historyPick.revision)) || null)
    : null
  const historyActive = Boolean(historyPickEntry)
  const compareModeActive = Boolean(historyActive && compareMode !== 'single')
  const historyViewFrame = historyActive ? { ...historyPickEntry, actualSha256: historyPickEntry.sha256, dirty: false } : null
  const viewFrame = historyViewFrame || frame
  const canInspect = !playing && !compareModeActive && Boolean(viewFrame) && viewFrame.exists !== false && Boolean(viewFrame.abs)
  const zoomBase = zoomIndex >= 0 ? (frames[zoomIndex] || null) : null
  const zoomFrame = historyActive && zoomIndex === safeAt ? viewFrame : zoomBase
  const zoomIsHistory = Boolean(historyActive && zoomIndex === safeAt)
  const compareHistoryRevision = historyPickEntry ? Number(historyPickEntry.revision) : 0
  const compareCurrentSha = frame ? String(frame.actualSha256 || frame.sha256 || '') : ''

  React.useEffect(() => {
    setAt(0)
    setPlaying(true)
    setSeen(Array(frames.length).fill(false))
    setPreviewMode('contract')
    setPreviewSpeed('1')
    setZoomIndex(-1)
    setStageHovered(false)
    setHistoryPick(null)
    setCompareMode('single')
    setCompareOverlayOpacity(50)
    setDiffState(null)
  }, [taskId, sprite.version, framesKey])

  React.useEffect(() => {
    if (frames.length === 0) return
    setSeen((prev) => {
      const next = prev.length === frames.length ? prev.slice() : Array(frames.length).fill(false)
      if (next[safeAt]) return prev
      next[safeAt] = true
      return next
    })
  }, [safeAt, frames.length, framesKey])

  React.useEffect(() => {
    setHistoryPick(null)
  }, [safeAt])

  React.useEffect(() => {
    if (!historyActive) setCompareMode('single')
  }, [historyActive])

  React.useEffect(() => {
    if (!compareModeActive || compareMode !== 'diff' || !historyPickEntry || !frame) {
      setDiffState(null)
      return undefined
    }
    let live = true
    const historySrc = frameImage(api, historyPickEntry, historyPickEntry.index)
    const currentSrc = frameImage(api, frame, safeAt)
    setDiffState({ loading: true })
    compareFrameImages(historySrc, currentSrc).then((result) => {
      if (live) setDiffState({ loading: false, ...result })
    }).catch((error) => {
      if (live) setDiffState({ loading: false, error: String((error && error.message) || error) })
    })
    return () => { live = false }
  }, [compareModeActive, compareMode, compareHistoryRevision, compareCurrentSha])

  React.useEffect(() => {
    if (!playing || frames.length === 0) return undefined
    const timer = setTimeout(() => {
      if (safeAt + 1 >= frames.length) {
        if (loop) setAt(0)
        else setPlaying(false)
      } else setAt(safeAt + 1)
    }, Math.max(16, 1000 / (fps * playbackSpeed)))
    return () => clearTimeout(timer)
  }, [playing, safeAt, frames.length, fps, loop, playbackSpeed])

  React.useEffect(() => { setMessage(''); setBusy(''); setOpenSections({ layers: true }) }, [taskId])

  const reload = async () => {
    if (props.reload) await props.reload()
    if (props.onChanged) props.onChanged()
  }
  const post = async (which, body, okMessage) => {
    setBusy(which)
    setMessage('')
    try {
      const response = await api.post(which === 'confirm' ? 'confirm' : which === 'export' ? 'export' : 'deliver', {
        session, taskId, ...body,
      })
      if (response && response.error) throw new Error(response.error)
      setTone('ok')
      setMessage(okMessage(response || {}))
      await reload()
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy('') }
  }

  const onConfirm = () => post('confirm', { note: '面板确认：' + frames.length + ' 帧' }, (response) => '已确认 ' + String(response.decision && response.decision.id || ''))
  const onExport = () => post('export', { capability: activeCap, params: {} }, (response) => '已导出 ' + String(response.exportId || '') + ' · ' + String(response.fileCount || 0) + ' 个文件 · ' + String(response.spriteExportId || ''))
  const onDeliver = () => post('deliver', { note: '面板交付', exportId: selectedExport && selectedExport.id || '' }, (response) => '已交付 ' + String(response.id || '') + ' → ' + String(response.dir || ''))

  const copyHandoff = async () => {
    const lines = [
      '[asset-studio] 精灵 · ' + taskId + ' · sprite v' + String(sprite.version || '?'),
      '工作区：' + String(props.workspaceDir || '?'),
      '任务：' + taskId,
      '精灵：' + String(sprite.name || sprite.assetId || ''),
      '规格：' + specText,
      '帧：' + frames.length + ' 帧 · 已看 ' + seenCount + '/' + frames.length,
    ]
    if (frame) lines.push('当前帧：' + (safeAt + 1) + ' / ' + frames.length + ' · index ' + frame.index)
    lines.push('需求：')
    const ok = typeof props.copyText === 'function' ? await props.copyText(lines.join('\n')) : false
    setTone(ok ? 'ok' : 'danger')
    setMessage(ok ? '已复制交接文本：去对话里粘贴，在「需求：」后面补上你的要求' : '复制失败：请手动复制交接文本')
  }

  const openStage = (id) => {
    setOpenSections((prev) => ({ ...prev, [id]: true }))
    try {
      const node = document.querySelector('[data-ls-stage="' + id + '"]')
      if (node && node.scrollIntoView) node.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } catch (error) { /* ignore */ }
  }
  const nextAction = detail.progress && detail.progress.next ? detail.progress.next : null
  const headerNext = nextAction ? {
    label: nextAction.label,
    onClick: () => {
      if (nextAction.id === 'confirm') void onConfirm()
      else if (nextAction.id === 'export') void onExport()
      else if (nextAction.id === 'deliver') void onDeliver()
      else openStage('input')
    },
  } : null

  const onOpenFrameEditor = async () => {
    if (!frame) return
    const index = Number(frame.index)
    setBusy('editopen')
    setMessage('')
    let copy = null
    try {
      copy = await api.post('asset', { session, taskId, assetId: sprite.assetId, action: 'spriteeditcopy', frameIndex: index })
      if (copy && copy.error) throw new Error(copy.error)
      await reload()
      const opened = await api.post('osopen', { path: String(copy.absPath || ''), mode: 'editor' })
      if (opened && opened.error) throw new Error(opened.error)
      setTone('ok')
      setMessage('已用外部编辑器打开工作副本' + (copy.reused ? '（沿用之前的工作副本）' : '') + '。改完保存后回来点「保存为新版本」。')
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure) + (copy && copy.relative ? ' · 工作副本：' + String(copy.relative) : ''))
    } finally { setBusy('') }
  }

  const onDiscardFrameEdit = async () => {
    if (!frame) return
    setBusy('editdiscard')
    setMessage('')
    try {
      const result = await api.post('asset', { session, taskId, assetId: sprite.assetId, action: 'spriteeditdiscard', frameIndex: Number(frame.index) })
      if (result && result.error) throw new Error(result.error)
      setTone('ok')
      setMessage(result.discarded ? '已丢弃第 ' + (Number(frame.index) + 1) + ' 帧的工作副本' : '没有待丢弃的工作副本')
      await reload()
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy('') }
  }

  const moveZoom = (delta) => {
    if (zoomIndex < 0 || frames.length === 0) return
    const next = (zoomIndex + delta + frames.length) % frames.length
    setCompareMode('single')
    setDiffState(null)
    setHistoryPick(null)
    setZoomIndex(next)
    setAt(next)
  }

  const onPickHistory = (entry) => {
    if (!entry) return
    setPlaying(false)
    setZoomIndex(-1)
    if (entry.isCurrent) {
      setHistoryPick(null)
      setCompareMode('single')
      setDiffState(null)
    } else {
      setHistoryPick({ frameIndex: Number(frame.index), revision: Number(entry.revision) })
    }
  }

  const clearHistoryView = () => {
    setHistoryPick(null)
    setZoomIndex(-1)
    setCompareMode('single')
    setDiffState(null)
  }

  const onRestoreHistory = async () => {
    if (!frame || !historyPickEntry) return
    setBusy('historyrestore')
    setMessage('')
    try {
      const result = await api.post('asset', {
        session, taskId, assetId: sprite.assetId, action: 'spriteeditrestore',
        frameIndex: Number(frame.index), revision: Number(historyPickEntry.revision),
      })
      if (result && result.error) throw new Error(result.error)
      setTone('ok')
      setMessage('已用 R' + String(historyPickEntry.revision) + ' 生成 v' + String(result.version || '?') + '（新版本仍需重新确认）')
      await reload()
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy('') }
  }

  const onSaveFrameVersion = async () => {
    if (!frame) return
    setBusy('editsave')
    setMessage('')
    try {
      const result = await api.post('asset', { session, taskId, assetId: sprite.assetId, action: 'spriteeditapply', frameIndex: Number(frame.index) })
      if (result && result.error) throw new Error(result.error)
      setTone('ok')
      setMessage('已保存为 v' + String(result.version || '?') + '（旧确认已过期，请重新确认这版）')
      await reload()
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy('') }
  }

  const badge = (label, color) => h('span', {
    key: 'badge-' + label,
    style: { display: 'inline-flex', alignItems: 'center', padding: '2px 7px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, color, fontSize: S.fontXs, lineHeight: S.lhTight, whiteSpace: 'nowrap' },
  }, label)

  if (frames.length === 0) {
    return h('div', { style: S.detail, 'data-probe': 'sprite-task-view' }, [
      h('div', { key: 't', style: { fontSize: S.fontTitle, fontWeight: S.weightMedium } }, detail.title || taskId),
      h('div', { key: 'e', style: S.hint }, '这个精灵没有帧数据，无法确认或导出。'),
    ])
  }

  const progress = detail.progress || { total: 5, doneCount: 0, stateLabel: '', steps: [], next: null }
  const stepOf = (id) => (progress.steps || []).find((step) => step.id === id) || { id, label: id, status: 'pending', statusLabel: '' }
  const stageSummaries = {
    input: stepOf('input').statusLabel + (sprite.assetId ? ' · ' + sprite.assetId : ''),
    layers: stepOf('layers').statusLabel + ' · ' + frames.length + ' 帧 · 已看 ' + seenCount + '/' + frames.length,
    confirm: stepOf('confirm').statusLabel + (decision ? ' · ' + decision.id : ''),
    export: stepOf('export').statusLabel + (exports.length ? ' · ' + exports.length + ' 份' : ''),
    deliver: stepOf('deliver').statusLabel + (selectedDeliver ? ' · ' + selectedDeliver.id : ''),
  }
  const toggleStage = (id) => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) }))
  const stageProps = (id) => ({ key: 'stage-' + id, S, id, label: stepOf(id).label, summary: stageSummaries[id], open: openSections[id] === true, onToggle: () => toggleStage(id), probe: 'sprite-stage-' + id })

  const historyImage = historyActive ? frameImage(api, historyViewFrame, historyPickEntry.index) : ''
  const currentImage = frame ? frameImage(api, frame, safeAt) : ''
  const comparePane = (key, src, heading, probe) => h('div', { key, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minWidth: 0, width: '100%' } }, [
    h('div', { key: 'h', style: { ...S.hint, color: S.text, textAlign: 'center', fontWeight: S.weightMedium } }, heading),
    h('img', { key: 'i', src, alt: heading, draggable: false, 'data-probe': probe, style: { width: '100%', height: 300, objectFit: 'contain', display: 'block', background: S.checkerSmall, borderRadius: S.radiusSm, imageRendering: 'pixelated' } }),
  ])
  const compareBody = compareMode === 'side'
    ? h('div', { key: 'compare-side', 'data-probe': 'sprite-compare-side', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space8, width: '100%' } }, [
      comparePane('history', historyImage, '历史 R' + String(historyPickEntry.revision) + ' · sprite v' + String(historyPickEntry.introducedInSpriteVersion), 'sprite-compare-history-image'),
      comparePane('current', currentImage, '当前 · sprite v' + String(sprite.version || '?'), 'sprite-compare-current-image'),
    ])
    : compareMode === 'overlay'
      ? h('div', { key: 'compare-overlay', 'data-probe': 'sprite-compare-overlay', style: { width: '100%', display: 'flex', flexDirection: 'column', gap: 4 } }, [
        h('div', { key: 'h', style: { ...S.hint, textAlign: 'center' } }, '叠加：历史 R' + String(historyPickEntry.revision) + ' ↔ 当前 v' + String(sprite.version || '?') + ' · 历史透明度 ' + compareOverlayOpacity + '%'),
        h('div', { key: 'stack', style: { position: 'relative', width: '100%', height: 300, borderRadius: S.radiusSm, overflow: 'hidden', background: S.checkerSmall } }, [
          h('img', { key: 'current', src: currentImage, alt: '当前帧', draggable: false, 'data-probe': 'sprite-compare-current-image', style: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' } }),
          h('img', { key: 'history', src: historyImage, alt: '历史帧叠加', draggable: false, 'data-probe': 'sprite-compare-history-image', style: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated', opacity: compareOverlayOpacity / 100 } }),
        ]),
      ])
      : compareMode === 'diff'
        ? diffState && diffState.url
          ? h('div', { key: 'compare-diff', 'data-probe': 'sprite-compare-diff', style: { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 } }, [
            h('div', { key: 'h', style: { ...S.hint, textAlign: 'center' } }, '差异像素 ' + String(diffState.changed) + ' / ' + String(diffState.total) + '（' + (diffState.total ? (diffState.changed * 100 / diffState.total).toFixed(2) : '0.00') + '%） · 红色 = 改动，淡色 = 未变'),
            h('img', { key: 'i', src: diffState.url, alt: '历史帧与当前帧像素差异', draggable: false, 'data-probe': 'sprite-compare-diff-image', style: { width: '100%', height: 300, objectFit: 'contain', display: 'block', background: S.checkerSmall, imageRendering: 'pixelated' } }),
          ])
          : h('div', { key: 'compare-diff-wait', 'data-probe': 'sprite-compare-diff-status', style: { ...S.hint, textAlign: 'center' } }, diffState && diffState.error ? '差异计算失败：' + diffState.error : '计算像素差异中…')
        : null
  const stage = h('div', {
    key: 'stage', 'data-probe': 'sprite-stage',
    role: canInspect ? 'button' : undefined,
    tabIndex: canInspect ? 0 : undefined,
    'aria-label': canInspect ? '放大检查当前精灵帧' : undefined,
    title: canInspect ? '点击放大检查' : compareModeActive ? '历史与当前对比中；切回「仅历史」后可点开放大' : (!playing ? '帧文件不存在，无法放大' : '暂停后可点击放大检查'),
    onClick: canInspect ? () => setZoomIndex(safeAt) : undefined,
    onKeyDown: canInspect ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setZoomIndex(safeAt) } } : undefined,
    onMouseEnter: () => setStageHovered(true),
    onMouseLeave: () => setStageHovered(false),
    style: {
      display: 'grid', placeItems: 'center', position: 'relative', minHeight: 220, maxHeight: 420,
      background: S.checkerSmall, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: 10, overflow: 'hidden',
      cursor: canInspect ? 'zoom-in' : 'default',
    },
  }, compareModeActive ? [compareBody] : [
    !historyActive && previous && onion && !previous.dirty && previous.exists !== false
      ? h('img', { key: 'onion', src: frameImage(api, previous, safeAt - 1), alt: '上一帧洋葱皮', draggable: false, 'aria-hidden': 'true', style: { gridArea: '1 / 1', maxWidth: '100%', maxHeight: 400, opacity: Number(onionOpacity), pointerEvents: 'none', display: 'block', position: 'relative', zIndex: 2 } })
      : null,
    h('img', { key: 'current', src: frameImage(api, viewFrame, safeAt), alt: (historyActive ? '精灵历史帧 ' : '精灵第 ') + safeAt + ' 帧', draggable: false, 'data-probe': 'sprite-task-frame-image', style: { gridArea: '1 / 1', maxWidth: '100%', maxHeight: 400, display: 'block', position: 'relative', zIndex: 1 } }),
    viewFrame.exists === false || !viewFrame.abs ? h('div', { key: 'missing', style: { gridArea: '1 / 1', color: S.danger, zIndex: 3 } }, '帧文件不存在：' + String(viewFrame.assetId || '')) : null,
    stageHovered && canInspect ? h('div', { key: 'zoom-hint', style: { position: 'absolute', right: 10, bottom: 10, zIndex: 4, pointerEvents: 'none', padding: '3px 8px', borderRadius: 999, background: S.float, color: S.text, fontSize: S.fontSm, border: S.borderWidth + ' solid ' + S.line2 } }, '点击放大检查') : null,
  ])

  const frameButtons = h('div', { key: 'frames', style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, frames.map((row, i) => {
    const missing = row.exists === false || !row.abs
    const pending = pendingByFrame.get(Number(row.index)) || null
    const historyCount = (historyByIndex[String(row.index)] || []).length
    const marks = []
    if (missing) marks.push('缺帧')
    if (row.dirty) marks.push('改动')
    if (pending && pending.state === 'modified') marks.push('待保存')
    else if (pending && pending.state === 'opened') marks.push('编辑中')
    else if (pending && pending.state === 'missing') marks.push('副本丢失')
    if (historyCount > 1) marks.push(historyCount + '版')
    if (seen[i]) marks.push('已看')
    const mark = marks.join(' · ')
    return h('div', { key: 'frame-' + i, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 } }, [
      h(Btn, {
        key: 'b', variant: 'mini', selected: i === safeAt, 'data-probe': 'sprite-frame-' + i,
        title: '查看第 ' + i + ' 帧' + (missing ? '（文件缺失）' : row.dirty ? '（磁盘与版本记录不一致）' : '') + (historyCount > 1 ? ' · 该帧有 ' + historyCount + ' 个版本' : ''),
        style: { width: 72, height: 72, padding: 3, borderColor: missing || row.dirty ? S.danger : pending && pending.state === 'modified' ? S.warn : undefined },
        onClick: () => { setPlaying(false); setHistoryPick(null); setZoomIndex(-1); setAt(i) },
      }, [h('img', { key: 'img', src: frameImage(api, row, i), alt: '第 ' + i + ' 帧缩略图', draggable: false, style: { width: 60, height: 60, objectFit: 'contain', display: 'block', background: S.checkerSmall } })]),
      h('span', { key: 'm', style: { ...S.hint, color: missing || row.dirty ? S.danger : i === safeAt ? S.text : S.muted, minHeight: 14 } }, String(i) + (mark ? ' · ' + mark : '')),
    ])
  }))

  return h('div', { style: { ...S.detail, display: 'flex', flexDirection: 'column', gap: S.space12 }, 'data-probe': 'sprite-task-view' }, [
    h(TaskHeader, {
      S, taskId, title: '精灵交付 · ' + String(sprite.name || sprite.assetId || taskId), progress, next: headerNext,
      archived: Boolean(detail.archivedAt), running: false, showCanvas: false,
      onHandoff: () => { void copyHandoff() },
      dotColor: (status, sx) => status === 'done' ? sx.ok : status === 'blocked' || status === 'expired' ? sx.warn : sx.muted,
    }),
    message ? h('div', { key: 'msg', 'data-probe': 'sprite-message', style: { ...S.hint, color: tone === 'ok' ? S.ok : tone === 'danger' ? S.danger : S.muted } }, message) : null,
    h(StageSection, stageProps('input'), h('div', { key: 'input-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h(Tip, { key: 'spec-tip', S, text: '规格契约：画布 / fps / 帧数 / loop / 锚点相同才算同一变体的新版本；修改这些字段应派生新变体和新任务。' },
        h('span', { 'data-probe': 'sprite-spec', style: { ...S.hint, cursor: 'help', borderBottom: S.borderWidth + ' dashed ' + S.line3, alignSelf: 'flex-start' } }, '规格：' + specText)),
      h('div', { key: 'meta', style: S.hint }, '当前 v' + String(sprite.version || '?') + ' · 已看 ' + seenCount + '/' + frames.length + ' · 精灵 ' + String(sprite.assetId || '')),
    ])),
    h(StageSection, stageProps('layers'), h('div', { key: 'layers-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    pendingEdits.length ? h('div', {
      key: 'pending-banner', 'data-probe': 'sprite-pending-banner',
      style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap', padding: '6px 8px', border: S.borderWidth + ' solid ' + (pendingModified.length ? S.warn : S.line2), borderRadius: S.radiusSm, background: S.card, color: pendingModified.length ? S.warn : S.muted, fontSize: S.fontSm },
    }, [
      h('span', { key: 'txt', style: { flex: '1 1 auto' } }, pendingModified.length
        ? ('待保存：' + pendingModified.map((item) => '第 ' + (Number(item.frameIndex) + 1) + ' 帧（index ' + item.frameIndex + '）').join('、') + ' 的 workbench 工作副本已修改，尚未成为正式新版本；当前仍为 v' + String(sprite.version || '?') + '。')
        : pendingOpened.length
          ? ('编辑中：' + pendingOpened.map((item) => '第 ' + (Number(item.frameIndex) + 1) + ' 帧（index ' + item.frameIndex + '）').join('、') + ' 的编辑器已打开，尚无修改。')
          : ('工作副本丢失：' + pendingMissing.map((item) => '第 ' + (Number(item.frameIndex) + 1) + ' 帧').join('、'))),
      ...pendingEdits.map((item) => h(Btn, { key: 'loc-' + item.frameIndex, variant: 'mini', 'data-probe': 'sprite-pending-locate-' + item.frameIndex, onClick: () => { setPlaying(false); setHistoryPick(null); setZoomIndex(-1); setAt(Number(item.frameIndex)) } }, '定位 #' + item.frameIndex)),
    ].filter(Boolean)) : null,
    historyActive ? h('div', {
      key: 'history-banner', 'data-probe': 'sprite-history-banner',
      style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap', padding: '6px 8px', border: S.borderWidth + ' solid ' + S.accent, borderRadius: S.radiusSm, background: S.float, color: S.text, fontSize: S.fontSm },
    }, [
      h('span', { key: 'txt', style: { flex: '1 1 auto' } }, '历史回看：第 ' + (Number(viewFrame.index) + 1) + ' 帧 · R' + String(historyPickEntry.revision) + ' · 来自 sprite v' + String(historyPickEntry.introducedInSpriteVersion) + '（sha ' + String(historyPickEntry.sha256).slice(0, 12) + '…）。当前正式版本仍是 v' + String(sprite.version || '?') + '；此处只读，可用这一版生成新版本。'),
      h(Btn, { key: 'restore', variant: 'primary', disabled: busy !== '', 'data-probe': 'sprite-history-restore', onClick: () => { void onRestoreHistory() } }, busy === 'historyrestore' ? '生成中…' : '用这一版生成新版本'),
      h(Btn, { key: 'back', variant: 'mini', 'data-probe': 'sprite-history-back', onClick: clearHistoryView }, '返回当前'),
    ]) : null,
    historyActive ? h('div', { key: 'compare-bar', 'data-probe': 'sprite-compare-bar', style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
      h('span', { key: 'label', style: S.hint }, '与当前对比'),
      h('span', { key: 'modes', 'data-probe': 'sprite-compare-modes' }, h(Segmented, {
        S, value: compareMode, label: '历史帧对比方式',
        options: [{ value: 'single', label: '仅历史' }, { value: 'side', label: '并排' }, { value: 'overlay', label: '叠加' }, { value: 'diff', label: '差异' }],
        onChange: (value) => setCompareMode(String(value)),
      })),
      compareMode === 'overlay' ? h('span', { key: 'opacity', style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, [
        h('span', { key: 'ol', style: S.hint }, '历史透明度'),
        h(Range, {
          key: 'range', min: 0, max: 100, step: 5, value: compareOverlayOpacity, label: '历史帧叠加透明度',
          'data-probe': 'sprite-compare-opacity', onChange: setCompareOverlayOpacity, style: { width: 110, accentColor: S.accent },
        }),
        h('span', { key: 'ov', style: { ...S.hint, minWidth: 34 } }, compareOverlayOpacity + '%'),
      ]) : null,
    ].filter(Boolean)) : null,
    h('div', { key: 'viewer', style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 220px', gap: S.space12, alignItems: 'start' } }, [
      h('div', { key: 'left', style: { display: 'flex', flexDirection: 'column', gap: S.space8, minWidth: 0 } }, [
        stage,
        h('div', { key: 'controls', style: { ...S.actions, alignItems: 'center' } }, [
          h(Btn, { key: 'play', variant: 'mini', 'data-probe': 'sprite-play', onClick: () => { setHistoryPick(null); if (!playing && safeAt === frames.length - 1) setAt(0); setPlaying(!playing) } }, playing ? '暂停' : '播放'),
          h(Btn, { key: 'prev', variant: 'mini', 'data-probe': 'sprite-prev', onClick: () => { setPlaying(false); setHistoryPick(null); setAt((safeAt - 1 + frames.length) % frames.length) } }, '上一帧'),
          h(Btn, { key: 'next', variant: 'mini', 'data-probe': 'sprite-next', onClick: () => { setPlaying(false); setHistoryPick(null); setAt((safeAt + 1) % frames.length) } }, '下一帧'),
          h('span', { key: 'preview-label', style: S.hint }, '预览'),
          h('span', { key: 'preview-mode', 'data-probe': 'sprite-preview-mode' }, h(Select, {
            S, value: previewMode,
            options: [{ value: 'contract', label: '按资产设定' }, { value: 'loop', label: '循环预览' }, { value: 'once', label: '单次预览' }],
            onChange: (value) => setPreviewMode(String(value || 'contract')),
            style: { width: 100 },
          })),
          h('span', { key: 'speed-label', style: S.hint }, '速度'),
          h('span', { key: 'preview-speed', 'data-probe': 'sprite-preview-speed' }, h(Select, {
            S, value: previewSpeed,
            options: [{ value: '0.25', label: '0.25×' }, { value: '0.5', label: '0.5×' }, { value: '1', label: '1×' }, { value: '2', label: '2×' }],
            onChange: (value) => setPreviewSpeed(String(value || '1')),
            style: { width: 70 },
          })),
          h(Tip, { key: 'onion-tip', S, text: '洋葱皮：把上一帧半透明叠在当前帧上，方便检查动作和位置有没有跳；右侧可调不透明度。' },
            h(Btn, { key: 'onion', variant: 'mini', selected: onion, 'data-probe': 'sprite-onion', onClick: () => setOnion(!onion) }, '洋葱皮')),
          h('span', { key: 'onion-label', style: S.hint }, '上一帧'),
          h(Select, { key: 'opacity', S, options: [{ value: '0.2', label: '20%' }, { value: '0.35', label: '35%' }, { value: '0.5', label: '50%' }, { value: '0.75', label: '75%' }], value: onionOpacity, onChange: (value) => setOnionOpacity(String(value || '0.35')), style: { width: 74 } }),
          h('span', { key: 'at', style: { ...S.hint, marginLeft: 'auto' } }, '帧 ' + (safeAt + 1) + ' / ' + frames.length),
        ]),
        previewDiffers || playbackSpeed !== 1 ? h('div', {
          key: 'preview-note', 'data-probe': 'sprite-preview-note',
          style: { ...S.hint, color: S.warn, lineHeight: S.lhBody },
        }, '预览：' + (loop ? '循环' : '单次') + (playbackSpeed !== 1 ? ' · ' + previewSpeed + '×' : '') + '（仅观察，不改变资产契约；确认/导出仍按资产设定 ' + (assetLoop ? '循环' : '单次') + ' · ' + fps + ' fps）') : null,
        h('div', { key: 'frame-title', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, '帧条 · 点击任意帧查看'),
        frameButtons,
      ]),
      h('div', { key: 'right', style: { borderLeft: S.borderWidth + ' solid ' + S.line, paddingLeft: S.space12, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } }, [
        h('div', { key: 'ft', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, (historyActive ? '历史回看 ' : '当前帧 ') + (safeAt + 1) + ' / ' + frames.length),
        h('div', { key: 'idx', style: S.hint }, 'index ' + String(viewFrame.index) + ' · ' + String(viewFrame.w || '?') + '×' + String(viewFrame.h || '?')),
        h('div', { key: 'sha', style: { ...S.hint, fontFamily: S.fontCode, wordBreak: 'break-all' } }, 'sha256 ' + String(viewFrame.sha256 || '—')),
        viewFrame.assetId ? h('div', { key: 'ref', style: S.hint }, '帧资产 ' + String(viewFrame.assetId) + ' @v' + String(viewFrame.assetVersion)) : null,
        viewFrame.exists === false || !viewFrame.abs ? h('div', { key: 'miss', style: { ...S.hint, color: S.danger } }, '帧文件不存在') : null,
        viewFrame.dirty ? h('div', { key: 'dirty', style: { ...S.hint, color: S.danger } }, '磁盘 sha 与版本记录不一致：需要保存为新版本后才能重新确认') : null,
        currentPending && !historyActive ? h('div', { key: 'pending-current', 'data-probe': 'sprite-pending-current', style: { ...S.hint, color: currentPending.state === 'modified' ? S.warn : S.muted } },
          currentPending.state === 'modified' ? '工作副本已修改 · 待保存为新版本'
            : currentPending.state === 'opened' ? '工作副本已打开 · 尚无修改'
              : '工作副本丢失，需重新打开') : null,
        h('div', { key: 'ver', style: { ...S.hint, marginTop: 8 } }, '当前确认的版本 digest：'),
        h('div', { key: 'dg', style: { ...S.hint, fontFamily: S.fontCode, wordBreak: 'break-all' } }, String(sprite.digest || '')),
        h('div', { key: 'ver-note', style: S.hint }, decision ? '确认人 ' + String(decision.by || '') + ' · ' + (decision.at ? fmtTime(decision.at) : '') : '当前版本尚未确认'),
        h('div', { key: 'history-box', 'data-probe': 'sprite-frame-history', style: { marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + ' solid ' + S.line, display: 'flex', flexDirection: 'column', gap: 4 } }, [
          h('div', { key: 'ht', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, '这一帧的版本（' + frameHistory.length + '）'),
          ...frameHistory.slice().reverse().map((item) => {
            const viewing = historyActive && Number(historyPickEntry.revision) === Number(item.revision)
            const sameContent = item.repeatsRevision ? ' · 内容同 R' + String(item.repeatsRevision) : ''
            return h(Btn, {
              key: 'hist-' + item.revision, variant: 'mini', selected: viewing, 'data-probe': 'sprite-history-item-' + item.revision,
              title: '查看第 ' + String(frame.index) + ' 帧历史版本 R' + String(item.revision) + (item.isCurrent ? '（当前）' : '（只读）'),
              style: { width: '100%', height: 'auto', display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 6, padding: '4px 5px', whiteSpace: 'normal', textAlign: 'left', fontWeight: 'normal' },
              onClick: () => onPickHistory(item),
            }, [
              h('span', { key: 'thumb', style: { width: 30, height: 30, flex: '0 0 auto', display: 'grid', placeItems: 'center', background: S.checkerSmall, borderRadius: S.radiusSm } }, h('img', { src: frameImage(api, item, item.index), alt: '', draggable: false, style: { maxWidth: '100%', maxHeight: '100%', display: 'block' } })),
              h('span', { key: 'lines', style: { display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, flex: '1 1 auto' } }, [
                h('span', { key: 'top', style: { fontSize: S.fontSm, color: S.text, fontWeight: S.weightMedium } }, 'R' + String(item.revision) + (item.isCurrent ? ' · 当前' : '') + ' · sprite v' + String(item.introducedInSpriteVersion)),
                h('span', { key: 'src', style: { ...S.hint, fontSize: S.fontXs } }, historySourceLabel(item) + (item.createdAt ? ' · ' + fmtTime(item.createdAt) : '') + sameContent),
                h('span', { key: 'sha', style: { ...S.hint, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: 'break-all' } }, String(item.sha256).slice(0, 12) + '… · ' + String(item.assetId) + '@v' + String(item.assetVersion)),
              ]),
            ])
          }),
        ]),
        historyActive
          ? h('div', { key: 'history-readonly', style: { ...S.hint, marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + ' solid ' + S.line } }, '历史回看只读；返回当前后才能继续编辑、确认或导出。')
          : h('div', { key: 'edit-box', style: { marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + ' solid ' + S.line, display: 'flex', flexDirection: 'column', gap: 4 } }, [
          h('div', { key: 'et', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, '外部编辑这一帧'),
          h('div', { key: 'eh', style: S.hint }, '只编辑 workbench 工作副本；保存会生成新 sprite 版本。'),
          h('div', { key: 'ea', style: { ...S.actions, marginTop: 2 } }, [
            h(Btn, { key: 'open', variant: 'mini', disabled: busy !== '', 'data-probe': 'sprite-edit-open', onClick: () => { void onOpenFrameEditor() } }, busy === 'editopen' ? '打开中…' : '用编辑器打开'),
            h(Btn, { key: 'save', variant: currentPending && currentPending.state === 'modified' ? 'default' : 'mini', disabled: busy !== '' || !currentPending || currentPending.state !== 'modified', 'data-probe': 'sprite-edit-save', onClick: () => { void onSaveFrameVersion() } }, busy === 'editsave' ? '保存中…' : '保存为新版本'),
            currentPending ? h(Btn, { key: 'discard', variant: 'mini', disabled: busy !== '', 'data-probe': 'sprite-edit-discard', onClick: () => { void onDiscardFrameEdit() } }, busy === 'editdiscard' ? '丢弃中…' : '丢弃') : null,
          ]),
        ]),
      ]),
    ]),
    ])),
    h(StageSection, stageProps('confirm'), h('div', { key: 'confirm-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'state', style: { ...S.hint, color: confirmed ? S.ok : spriteDecisions.length ? S.warn : S.muted } },
        confirmed ? '已确认 ' + (decision ? decision.id : '') + ' · digest ' + String((detail.confirm && detail.confirm.digest) || '').slice(0, 20) + '…' : (spriteDecisions.length ? '确认已过期：请重新确认这版' : '未确认：确认后才能导出')),
      decision ? h('div', { key: 'meta', style: { ...S.hint, lineHeight: S.lhBody } }, [decision.by || '', decision.at ? fmtTime(decision.at) : '', decision.note ? '依据：' + decision.note : ''].filter(Boolean).join(' · ')) : null,
      h('div', { key: 'row', style: S.actions }, [
        h(Btn, { key: 'confirm', variant: confirmed ? 'default' : 'primary', disabled: historyActive || busy !== '' || confirmed, 'data-probe': 'sprite-task-confirm', onClick: () => { void onConfirm() } }, busy === 'confirm' ? '确认中…' : (confirmed ? '已确认' : '确认这版')),
      ]),
    ])),
    h(StageSection, stageProps('export'), h('div', { key: 'export-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        caps.length <= 1
          ? h('span', { key: 'cap-label', style: S.hint }, activeCap ? '导出能力：' + activeCap : '未注册 sprite-export 能力')
          : h(Select, { key: 'cap', S, options: caps.map((entry) => ({ value: entry.name, label: entry.label || entry.name })), value: activeCap, onChange: (value) => setCapability(String(value || '')), style: { width: 150 } }),
        h(Btn, { key: 'export', variant: 'default', disabled: historyActive || busy !== '' || !confirmed || !activeCap, 'data-probe': 'sprite-task-export', onClick: () => { void onExport() } }, busy === 'export' ? '导出中…' : '导出…'),
      ]),
      h('div', { key: 'facts', style: S.hint }, '导出：' + (selectedExport ? selectedExport.id + (exportCurrent ? ' · 当前有效' : ' · 已过期') : '—') + (selectedExport && selectedExport.fileCount != null ? ' · 文件 ' + String(selectedExport.fileCount) : '')),
      h(ExportHistoryPanel, { key: 'export-history-panel', S, api, workspaceDir: props.workspaceDir, exports, selectedExportId, onSelect: setSelectedExportId, confirmed, confirmDigest: detail.confirm && detail.confirm.digest, delivers }),
    ])),
    h(StageSection, stageProps('deliver'), h('div', { key: 'deliver-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        h(Btn, { key: 'deliver', variant: 'default', disabled: historyActive || busy !== '' || !exportCurrent || deliveredCurrent, 'data-probe': 'sprite-task-deliver', onClick: () => { void onDeliver() } }, busy === 'deliver' ? '交付中…' : (deliveredCurrent ? '已交付' : '交付')),
        h(ExportDirControl, { key: 'exportdir-control', S, api, session, taskId, workspaceDir: props.workspaceDir, exportId: selectedExport ? selectedExport.id : '', exportCurrent, onDone: reload }),
      ]),
      h('div', { key: 'facts', style: S.hint }, '交付：' + (selectedDeliver ? selectedDeliver.id : '—') + (selectedDeliver && selectedDeliver.dir ? ' · ' + String(selectedDeliver.dir) : '') + (deliveredCurrent ? ' · 当前交付有效' : '')),
      h(ExportDirHistory, { key: 'export-dir-history', S, api, records: detail.fileExports || [] }),
    ])),
    zoomFrame ? h(Lightbox, {
      key: 'frame-lightbox', S, api, open: true, fit: true,
      src: frameImage(api, zoomFrame, zoomIndex),
      title: '精灵帧 · ' + String(sprite.name || sprite.assetId || taskId) + ' · ' + (zoomIsHistory ? '历史 R' + String(historyPickEntry.revision) + '（来自 sprite v' + String(historyPickEntry.introducedInSpriteVersion) + '，只读）' : '当前 v' + String(sprite.version || '?')) + ' · 第 ' + (zoomIndex + 1) + ' 帧（index ' + String(zoomFrame.index) + '）',
      caption: String(zoomFrame.w || '?') + '×' + String(zoomFrame.h || '?') + ' · ' + String(sprite.fps || '?') + ' fps · 帧资产 ' + String(zoomFrame.assetId || '—') + ' @v' + String(zoomFrame.assetVersion || '?') + (zoomIsHistory ? ' · 历史只读' : ''),
      navLabel: frames.length > 1 ? '第 ' + (zoomIndex + 1) + ' / ' + frames.length + ' 帧' : '',
      onPrev: frames.length > 1 ? () => moveZoom(-1) : undefined,
      onNext: frames.length > 1 ? () => moveZoom(1) : undefined,
      onClose: () => setZoomIndex(-1),
    }) : null,
  ])
}
