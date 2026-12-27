/**
 * 导演台（scene deliverableKind，5.40.52 v0）。
 *
 * 舞台看当前帧，时间轴一行一个 clip；右侧只编辑选中的 clip。
 * 所有编辑走 op=scene → scene_apply（Host 写队列）；确认/导出/交付走既有 task 路由。
 */
import { React, h } from '../react.js'
import { Btn, Select, Range, fmtTime, useModalStackLayer } from '../controls.js'
import { clipDrawState } from './scene-view-helpers.js'
import { loadSceneFontAssets, sceneFontFamily } from './scene-fonts.js'
import { drawProjectedImage } from './scene-25d.js'
import { actorStateFrame, audioSeekableAt, collectPlaybackPreload, collectStageDraws, createPlaybackMonitor, ensurePlaybackImage, playbackTargetFrame, summarizePlayback } from './scene-playback.js'
import { ExportDirControl, ExportDirHistory } from './ExportDirControl.js'
import { ExportHistoryPanel, useExportSelection } from './ExportHistoryPanel.js'
import { ClipInspector, clipLabel } from './SceneClipInspector.js'
import { TaskHeader } from './TaskHeader.js'
import { StageSection } from './StageSection.js'
import { SceneSettingsForm } from './SceneSettingsForm.js'
import { SceneCodeLayers } from './SceneCodeLayers.js'
import { SceneMaterialLibrary } from './SceneMaterialLibrary.js'
import { SceneActorPanel } from './SceneActorPanel.js'
import { SceneClipsPanel, SceneContentTabs, SceneGroupsPanel, clipRowNo } from './SceneContentTabs.js'
export const NEED = ['api']
function statusBadge(S, label, color) {
  return h('span', {
    style: { display: 'inline-flex', alignItems: 'center', padding: '2px 7px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, ...S.type.label, color, whiteSpace: 'nowrap' },
  }, label)
}
function drawSceneCodeOps(ctx, ops) {
  if (!Array.isArray(ops)) return
  for (const op of ops) {
    if (!op || typeof op !== 'object') continue
    const alpha = Number(op.alpha === undefined ? 1 : op.alpha)
    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    const width = Math.max(1, Number(op.strokeWidth || 1))
    if (op.type === 'rect') {
      if (op.fill) { ctx.fillStyle = op.fill; ctx.fillRect(op.x, op.y, op.w, op.h) }
      if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = width; ctx.strokeRect(op.x, op.y, op.w, op.h) }
    } else if (op.type === 'circle') {
      ctx.beginPath()
      ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2)
      if (op.fill) { ctx.fillStyle = op.fill; ctx.fill() }
      if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = width; ctx.stroke() }
    } else if (op.type === 'line') {
      ctx.beginPath(); ctx.moveTo(op.x1, op.y1); ctx.lineTo(op.x2, op.y2)
      ctx.strokeStyle = op.stroke; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke()
    } else if (op.type === 'polygon' || op.type === 'polyline') {
      const points = Array.isArray(op.points) ? op.points : []
      if (points.length) {
        ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1])
        for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1])
        if (op.type === 'polygon') ctx.closePath()
        if (op.fill) { ctx.fillStyle = op.fill; ctx.fill() }
        if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke() }
      }
    } else if (op.type === 'text') {
      ctx.font = (op.weight === 'bold' ? 'bold ' : '') + Number(op.size) + 'px ' + sceneFontFamily(op.font)
      ctx.textBaseline = 'top'
      ctx.textAlign = String(op.align || 'left')
      ctx.fillStyle = String(op.color || '#ffffff')
      String(op.text || '').split('\n').forEach((line, index) => {
        ctx.fillText(line, Number(op.x), Number(op.y) + index * Number(op.size) * 1.2)
      })
    }
    ctx.restore()
  }
}
export function SceneTaskView(props) {
  const S = props.S
  const api = props.api
  const session = props.session
  const taskId = props.taskId
  const detail = props.detail
  const scene = detail.sceneTask || {}
  const fps = Math.max(1, Number(scene.fps) || 24)
  const duration = Math.max(1, Number(scene.durationFrames) || 1)
  const clips = Array.isArray(scene.clips) ? scene.clips : []
  const audioClips = Array.isArray(scene.audioClips) ? scene.audioClips : []
  const codeLayers = Array.isArray(scene.codeLayers) ? scene.codeLayers : []
  const actors = Array.isArray(scene.actors) ? scene.actors : []
  const actorClips = Array.isArray(scene.actorClips) ? scene.actorClips : []
  const actorProblems = Array.isArray(scene.actorProblems) ? scene.actorProblems : []
  const lipTracks = Array.isArray(scene.lipTracks) ? scene.lipTracks : []
  const motionCount = clips.filter((clip) => clip.motion).length
  const available = Array.isArray(scene.availableAssets) ? scene.availableAssets : []
  const [frame, setFrame] = React.useState(0)
  const [playing, setPlaying] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState('')
  const [assetToAdd, setAssetToAdd] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState('info')
  const [codeError, setCodeError] = React.useState('')
  const audioRefs = React.useRef(new Map())
  const canvasRef = React.useRef(null)
  const previewCanvasRef = React.useRef(null)
  const imageCache = React.useRef(new Map())
  const codeCache = React.useRef(new Map())
  const playbackMonitorRef = React.useRef(null)
  if (playbackMonitorRef.current === null) playbackMonitorRef.current = createPlaybackMonitor()
  const audioSeekRetryRef = React.useRef(new Map())
  const [imageTick, setImageTick] = React.useState(0)
  const [dragPreview, setDragPreview] = React.useState(null)
  const [openSections, setOpenSections] = React.useState({ layers: true })
  const [contentTab, setContentTab] = React.useState('clips')
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const previewTop = useModalStackLayer(previewOpen)
  const dragRef = React.useRef(null)
  const allClips = clips.concat(audioClips)
  const selected = allClips.find((clip) => clip.clipId === selectedId) || null
  const safeFrame = Math.min(Math.max(0, frame), duration - 1)
  const confirmed = Boolean(detail.confirm && detail.confirm.confirmed)
  const decision = detail.confirm && detail.confirm.decision ? detail.confirm.decision : null
  const decisions = (detail.decisions || []).filter((item) => item && item.kind === 'scene')
  const stageOf = (id) => (detail.stages || []).find((stage) => stage.id === id) || { results: [] }
  const exports = stageOf('export').results || []
  const delivers = stageOf('deliver').results || []
  const { selectedExport, selectedExportId, setSelectedExportId, exportCurrent, deliveredCurrent, selectedDeliver } = useExportSelection(exports, confirmed, detail.confirm && detail.confirm.digest, delivers)
  const sceneRevision = Number(scene.revision || 0)

  React.useEffect(() => {
    if (!playing) return undefined
    if (typeof requestAnimationFrame !== 'function') { setPlaying(false); return undefined }
    const monitor = playbackMonitorRef.current
    const startedAt = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
    const from = safeFrame
    let shown = from
    let raf = 0
    monitor.reset(startedAt, from, fps)
    const tick = (now) => {
      const next = playbackTargetFrame({ startFrame: from, startTime: startedAt, now, fps, duration })
      if (next !== shown) {
        const ready = collectStageDraws({ clips, actorClips, actors, fps, frame: next, api })
        let blocked = false
        for (const draw of ready) {
          const entry = imageCache.current.get(draw.src) || ensurePlaybackImage(imageCache.current, draw.src, () => setImageTick((value) => value + 1))
          if (!entry.loaded && !entry.error) blocked = true
        }
        if (blocked) { raf = requestAnimationFrame(tick); return }
        shown = next; monitor.observe(now, next); setFrame(next)
      }
      if (next >= duration - 1) { setPlaying(false); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf) }
  }, [playing, fps, duration])

  React.useEffect(() => { setFrame((previous) => Math.min(previous, duration - 1)) }, [duration])
  React.useEffect(() => { setMessage(''); setBusy(''); setFrame(0); setPlaying(false); setSelectedId(''); setAssetToAdd(''); setDragPreview(null); setOpenSections({ layers: true }); setContentTab('clips'); setPreviewOpen(false); dragRef.current = null; playbackMonitorRef.current.reset(0, 0, fps); audioSeekRetryRef.current.clear() }, [taskId])
  React.useEffect(() => { imageCache.current.clear(); codeCache.current.clear(); setImageTick(0); setCodeError(''); return loadSceneFontAssets(api, scene.fontAssets, () => setImageTick((value) => value + 1), (message) => setCodeError(message)) }, [taskId, (scene.fontAssets || []).map((font) => font.family + ':' + font.sha256).join('|')])
  React.useEffect(() => {
    if (selectedId && !allClips.some((clip) => clip.clipId === selectedId)) setSelectedId('')
  }, [selectedId, detail])

  React.useEffect(() => {
    for (const clip of audioClips) {
      const el = audioRefs.current.get(clip.clipId)
      if (!el) continue
      el.volume = Math.min(1, Math.max(0, Math.pow(10, (Number(clip.gainDb) || 0) / 20)))
      const local = safeFrame - Number(clip.startFrame)
      const naturalSeconds = Number(clip.version && clip.version.durationMs || 0) / 1000
      const target = (Number(clip.inFrame) || 0) / fps + local / fps
      const inClip = local >= 0 && local < Number(clip.durationFrames)
      const pastNatural = !clip.loop && naturalSeconds > 0 && target >= naturalSeconds
      if (playing && inClip && !pastNatural) {
        const wanted = clip.loop && Number.isFinite(el.duration) && el.duration > 0 ? target % el.duration : target
        if (el.paused) {
          if (!audioSeekableAt(el, wanted)) {
            if (el.readyState === 0) continue
            const tries = audioSeekRetryRef.current.get(clip.clipId) || 0
            if (tries < 2) {
              audioSeekRetryRef.current.set(clip.clipId, tries + 1)
              el.addEventListener('loadedmetadata', () => setImageTick((value) => value + 1), { once: true })
              try { el.load() } catch (error) { /* reload 失败则下一帧重试，超过次数退回直接 play */ }
              continue
            }
          } else audioSeekRetryRef.current.delete(clip.clipId)
          try { el.currentTime = wanted; void el.play().catch(() => {}) } catch (error) { /* 浏览器策略拒绝时保持静音预览 */ }
        } else if (Math.abs(el.currentTime - wanted) > 0.25) {
          if (audioSeekableAt(el, wanted)) {
            audioSeekRetryRef.current.delete(clip.clipId)
            try { el.currentTime = wanted } catch (error) { /* ignore */ }
          }
        }
      } else {
        if (!el.paused) el.pause()
        audioSeekRetryRef.current.delete(clip.clipId)
      }
    }
  }, [safeFrame, playing, fps, audioClips, imageTick])

  React.useEffect(() => {
    if (!previewOpen || !previewTop) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); setPreviewOpen(false); setPlaying(false) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previewOpen, previewTop])

  const reload = async () => {
    if (props.reload) await props.reload()
    if (props.onChanged) props.onChanged()
  }

  const showMessage = (text, nextTone = 'info') => { setMessage(text); setTone(nextTone) }

  const post = async (which, body, okMessage) => {
    setBusy(which); setMessage('')
    try {
      const response = await api.post(which === 'confirm' ? 'confirm' : which === 'export' ? 'export' : 'deliver', { session, taskId, ...body })
      if (response && response.error) throw new Error(response.error)
      setTone('ok'); setMessage(okMessage(response || {}))
      await reload()
      return response
    } catch (failure) {
      setTone('danger'); setMessage(String((failure && failure.message) || failure))
      return null
    } finally { setBusy('') }
  }

  const applyOps = async (ops, okText, after = null) => {
    setBusy('scene'); setMessage('')
    try {
      const response = await api.post('scene', { session, taskId, ops, expectedSceneRevision: sceneRevision })
      if (response && response.error) throw new Error(response.error)
      setTone('ok'); setMessage(typeof okText === 'function' ? okText(response || {}) : String(okText || ''))
      await reload()
      if (after) after(response || {})
      return response
    } catch (failure) {
      setTone('danger'); setMessage(String((failure && failure.message) || failure))
      return null
    } finally { setBusy('') }
  }

  const sendActorEvent = (actorId, event) => {
    const atFrame = safeFrame
    void applyOps([{ op: 'add_event', actorId, event, atFrame }], '已加事件 @' + atFrame + ' → ' + actorId + ' · ' + event)
  }

  const onConfirm = () => post('confirm', { note: '面板确认：场景 ' + clips.length + ' 视觉 clip + ' + audioClips.length + ' 音频 clip' + (codeLayers.length ? ' + ' + codeLayers.length + ' 代码层' : '') + (actorClips.length ? ' + ' + actorClips.length + ' actor clip' : '') }, (response) => '已确认 ' + String(response.decision && response.decision.id || ''))
  const onExport = () => post('export', {}, (response) => '已导出 ' + String(response.exportId || '') + ' · ' + String(response.fileCount || 0) + ' 个文件')
  const onDeliver = () => post('deliver', { note: '面板交付', exportId: selectedExport && selectedExport.id || '' }, (response) => '已交付 ' + String(response.id || '') + ' → ' + String(response.dir || ''))

  const copyHandoff = async () => {
    const lines = [
      '[asset-studio] 导演台 · ' + taskId + ' · revision ' + sceneRevision,
      '工作区：' + String(props.workspaceDir || '?'),
      '任务：' + taskId,
      '导演台：scene · 当前帧 ' + safeFrame + ' / ' + (duration - 1) + ' · revision ' + sceneRevision,
    ]
    if (selected) lines.push('选中：' + selected.clipId + ' · ' + clipLabel(selected))
    lines.push('需求：')
    const ok = typeof props.copyText === 'function' ? await props.copyText(lines.join('\n')) : false
    showMessage(ok ? '已复制交接文本：去对话里粘贴，在「需求：」后面补上你的要求' : '复制失败：请手动复制交接文本', ok ? 'ok' : 'danger')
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
      else openStage(nextAction.label === '添加 clip' ? 'input' : 'layers')
    },
  } : null

  const patchClip = (clipId, patch) => applyOps([{ op: 'update_clip', clipId, patch }], '已应用 clip 改动（旧确认若已过期会重新显示为待确认）')
  const removeClip = (clipId) => {
    setPlaying(false)
    void applyOps([{ op: 'remove_clip', clipId }], (response) => '已删除 ' + clipId, () => setSelectedId(''))
  }
  const moveClip = (clipId, delta) => {
    const index = clips.findIndex((clip) => clip.clipId === clipId)
    if (index < 0) return
    const next = index + delta
    if (next < 0 || next >= clips.length) return
    void applyOps([{ op: 'reorder_clip', clipId, toIndex: next }], '已调整叠放顺序')
  }
  const addClip = async () => {
    if (!assetToAdd) return
    setPlaying(false)
    await applyOps([{ op: 'add_clip', assetId: assetToAdd, startFrame: safeFrame }], (response) => '已添加 clip（r' + String(response.sceneRevision || '?') + '），可从右侧继续调', (response) => {
      const changed = Array.isArray(response.changed) ? response.changed.find((item) => String(item).startsWith('add_clip ')) : ''
      if (changed) setSelectedId(String(changed).slice('add_clip '.length))
    })
  }

  const assetOptions = [{ value: '', label: '从资产池选素材…' }].concat(available.map((asset) => ({
    value: asset.id,
    label: (asset.assetType === 'audio' ? '♪ 音频' : asset.assetType === 'sprite' ? '精灵' : asset.assetType === 'video' ? '▶ 视频' : '图片') + ' · ' + asset.id + ' · ' + String(asset.alias || asset.name || '')
      + ((asset.assetType === 'audio' || asset.assetType === 'video') && asset.durationMs ? ' · ' + (Number(asset.durationMs) / 1000).toFixed(2) + 's' : asset.assetType === 'sprite' ? ' · ' + asset.frameCount + ' 帧' : ''),
  })))

  const stageDraws = collectStageDraws({ clips, actorClips, actors, fps, frame: safeFrame, api, dragPreview })
  const preloadSources = collectPlaybackPreload({ clips, actorClips, actors, fps, api }, safeFrame, duration)

  const canvas = scene.canvas || detail.canvas || { w: 512, h: 512 }
  const cw = Math.max(1, Number(canvas.w) || 1); const ch = Math.max(1, Number(canvas.h) || 1)
  const stageKey = stageDraws.map((draw) => draw.clipId + ':' + draw.src).join('|')
  const activeCodeLayers = codeLayers.filter((layer) => !(layer.problems && layer.problems.length)
    && safeFrame >= layer.startFrame && safeFrame < layer.startFrame + layer.durationFrames)
  const codeKey = activeCodeLayers.map((layer) => layer.layerId + ':' + String(layer.sha256 || '') + ':' + JSON.stringify(layer.params || {})).join('|')
  const playbackNow = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
  const playbackDiag = summarizePlayback({ stageDraws, cache: imageCache.current, monitor: playbackMonitorRef.current, now: playbackNow, playing, fps, frame: safeFrame, duration })
  const emptyStage = stageDraws.length === 0 && activeCodeLayers.length === 0
  const emptyReasons = []
  let firstVisibleFrame = -1
  if (emptyStage) {
    for (const clip of clips) {
      const state = clipDrawState(clip, safeFrame)
      if (state === 'hidden') emptyReasons.push(clip.clipId + ' · ' + clipLabel(clip) + '：已隐藏（visible=false）')
      else if (state === 'before') emptyReasons.push(clip.clipId + ' · ' + clipLabel(clip) + '：从 f' + clip.startFrame + ' 才开始')
      else if (state === 'after') emptyReasons.push(clip.clipId + ' · ' + clipLabel(clip) + '：只覆盖 f' + clip.startFrame + '–f' + (clip.startFrame + clip.durationFrames - 1) + '（' + clip.durationFrames + ' 帧）')
      else if (state === 'scale0') emptyReasons.push(clip.clipId + ' · ' + clipLabel(clip) + '：当前帧 scale=0（不可见）')
      else if (state === 'opacity0') emptyReasons.push(clip.clipId + ' · ' + clipLabel(clip) + '：当前帧 opacity=0（全透明）')
    }
    if (codeLayers.length && activeCodeLayers.length === 0) emptyReasons.push('代码层都没有覆盖当前帧')
    if (actorClips.length && stageDraws.length === 0) emptyReasons.push('actor 当前帧没有上场')
    for (let f = 0; f < duration; f += 1) {
      const anyClip = clips.some((clip) => clipDrawState(clip, f) === 'active')
      const anyActor = actorClips.some((clip) => clip.visible !== false && Array.isArray(clip.trace) && clip.trace[f - clip.startFrame])
      const anyCode = codeLayers.some((layer) => !(layer.problems && layer.problems.length) && f >= layer.startFrame && f < layer.startFrame + layer.durationFrames)
      if (anyClip || anyActor || anyCode) { firstVisibleFrame = f; break }
    }
  }
  const emptyStageOverlay = emptyStage ? h('div', { key: 'empty-stage', style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, ...S.type.body, color: S.muted, textAlign: 'center', padding: 16, pointerEvents: firstVisibleFrame >= 0 ? 'auto' : 'none', background: S.card, opacity: 0.96 } }, [
    h('div', { key: 'title', style: S.type.bodyStrong }, '当前帧没有可见内容'),
    emptyReasons.length ? h('div', { key: 'why', style: { maxHeight: 120, overflow: 'auto', textAlign: 'left', lineHeight: S.lhBody } }, emptyReasons.slice(0, 8).map((text, index) => h('div', { key: index }, text))) : null,
    firstVisibleFrame >= 0
      ? h(Btn, { key: 'jump', tone: 'quiet', size: 'sm', 'data-probe': 'scene-empty-jump', onClick: () => { setPlaying(false); setFrame(firstVisibleFrame) } }, '跳到首个可见帧 f' + firstVisibleFrame)
      : h('div', { key: 'none', style: S.type.hint }, '整个场景没有可见 clip：检查素材、durationFrames 或 visible'),
  ]) : null

  const hitStageVisual = (event) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    const px = (event.clientX - rect.left) * cw / rect.width
    const py = (event.clientY - rect.top) * ch / rect.height
    for (let i = stageDraws.length - 1; i >= 0; i -= 1) {
      const draw = stageDraws[i]
      const entry = imageCache.current.get(draw.src)
      const img = entry && entry.loaded ? entry.img : null
      if (!img) continue
      const w = Number(img.naturalWidth || img.width) || 0
      const h = Number(img.naturalHeight || img.height) || 0
      if (!w || !h) continue
      const dx = px - (cw / 2 + Number(draw.x || 0))
      const dy = py - (ch / 2 + Number(draw.y || 0))
      const angle = -Number(draw.rotation || 0) * Math.PI / 180
      const lx = (dx * Math.cos(angle) - dy * Math.sin(angle)) / Number(draw.scale || 1)
      const ly = (dx * Math.sin(angle) + dy * Math.cos(angle)) / Number(draw.scale || 1)
      if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) {
        if (String(draw.clipId).startsWith('actor')) return null
        return clips.find((clip) => clip.clipId === draw.clipId) || null
      }
    }
    return null
  }

  const onStagePointerDown = (event) => {
    if (busy !== '' || (event.button !== undefined && event.button !== 0)) return
    if (event.preventDefault) event.preventDefault()
    const clip = hitStageVisual(event)
    setPlaying(false)
    if (!clip) { setSelectedId(''); return }
    setSelectedId(clip.clipId)
    if (clip.motion) {
      showMessage('clip ' + clip.clipId + ' 的位置由动作脚本控制：请在动作脚本里调整，或先移除动作脚本再拖', 'info')
      return
    }
    const rect = canvasRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    dragRef.current = {
      clipId: clip.clipId, clientX: event.clientX, clientY: event.clientY,
      startX: Number(clip.transform.x) || 0, startY: Number(clip.transform.y) || 0,
      lastX: Number(clip.transform.x) || 0, lastY: Number(clip.transform.y) || 0,
      perX: cw / rect.width, perY: ch / rect.height, pointerId: event.pointerId, moved: false,
    }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch (error) { /* ignore */ }
  }

  const onStagePointerMove = (event) => {
    const drag = dragRef.current
    if (!drag) return
    let dx = Math.round((event.clientX - drag.clientX) * drag.perX)
    let dy = Math.round((event.clientY - drag.clientY) * drag.perY)
    if (event.shiftKey) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0 }
    let x = drag.startX + dx
    let y = drag.startY + dy
    if (Math.abs(x) <= 8) x = 0
    if (Math.abs(y) <= 8) y = 0
    drag.lastX = x; drag.lastY = y
    drag.moved = x !== drag.startX || y !== drag.startY
    setDragPreview({ clipId: drag.clipId, x, y })
  }

  const finishStageDrag = (event, cancel) => {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    setDragPreview(null)
    try { if (event.currentTarget.releasePointerCapture) event.currentTarget.releasePointerCapture(drag.pointerId) } catch (error) { /* ignore */ }
    if (cancel || !drag.moved) return
    void applyOps([{ op: 'update_clip', clipId: drag.clipId, patch: { transform: { x: drag.lastX, y: drag.lastY } } }], '已移动 ' + drag.clipId + ' → x ' + drag.lastX + ' · y ' + drag.lastY)
  }

  React.useEffect(() => {
    const element = canvasRef.current
    if (!element) return
    const ctx = element.getContext('2d')
    if (!ctx) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, element.width, element.height)
    if (scene.background !== 'transparent') {
      ctx.fillStyle = String(scene.background || '#000000')
      ctx.fillRect(0, 0, element.width, element.height)
    }
    const onImageReady = () => setImageTick((value) => value + 1)
    for (const wanted of preloadSources) ensurePlaybackImage(imageCache.current, wanted.src, onImageReady)
    for (const draw of stageDraws) {
      const entry = ensurePlaybackImage(imageCache.current, draw.src, onImageReady)
      if (!entry.loaded) continue
      ctx.save()
      ctx.globalAlpha = Math.max(0, Math.min(1, draw.opacity))
      if (draw.depth) drawProjectedImage(ctx, entry.img, draw, element.width, element.height, draw.smooth)
      else {
        ctx.translate(element.width / 2 + draw.x, element.height / 2 + draw.y)
        ctx.rotate(draw.rotation * Math.PI / 180)
        ctx.scale(draw.scale, draw.scale)
        ctx.imageSmoothingEnabled = draw.smooth
        ctx.drawImage(entry.img, -entry.img.width / 2, -entry.img.height / 2)
      }
      ctx.restore()
    }
    let nextCodeError = ''
    for (const layer of activeCodeLayers) {
      try {
        let fn = codeCache.current.get(layer.code)
        if (!fn) {
          fn = new Function('args', '"use strict";\n' + String(layer.code || ''))
          codeCache.current.set(layer.code, fn)
        }
        const value = fn({
          frame: safeFrame, localFrame: safeFrame - layer.startFrame, fps,
          width: element.width, height: element.height, durationFrames: duration,
          layerId: layer.layerId, params: layer.params || {},
        })
        const ops = Array.isArray(value) ? value : (value && Array.isArray(value.ops) ? value.ops : null)
        if (!ops) throw new Error('代码层必须返回 ops 数组，或 {ops:[...]}')
        drawSceneCodeOps(ctx, ops)
      } catch (failure) {
        nextCodeError = '代码层 ' + layer.layerId + ' 第 ' + safeFrame + ' 帧错误：' + String((failure && failure.message) || failure)
      }
    }
    if (!previewOpen && selected && selected.kind !== 'audio' && selected.motion && Array.isArray(selected.motion.frames) && selected.motion.frames.length > 1) {
      const frames = selected.motion.frames
      const lineWidth = Math.max(2, Math.min(cw, ch) / 220)
      ctx.save()
      ctx.globalAlpha = 0.85
      ctx.strokeStyle = S.accent
      ctx.fillStyle = S.accent
      ctx.lineWidth = lineWidth
      ctx.setLineDash([lineWidth * 2, lineWidth * 2])
      ctx.beginPath()
      frames.forEach((point, index) => {
        const sx = cw / 2 + Number(point.x || 0)
        const sy = ch / 2 + Number(point.y || 0)
        if (index === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy)
      })
      ctx.stroke()
      ctx.setLineDash([])
      const radius = Math.max(3, lineWidth * 1.6)
      for (const index of [0, frames.length - 1]) {
        const point = frames[index]
        const sx = cw / 2 + Number(point.x || 0)
        const sy = ch / 2 + Number(point.y || 0)
        ctx.beginPath(); ctx.arc(sx, sy, radius, 0, Math.PI * 2); ctx.fill()
        ctx.font = 'bold ' + Math.max(12, Math.round(Math.min(cw, ch) * 0.022)) + 'px sans-serif'
        ctx.fillText('f' + (Number(selected.startFrame) + index), sx + radius * 2, sy - radius * 2)
      }
      ctx.restore()
    }
    // 大窗预览直接拷贝主画布（同原生分辨率），不重复执行 code layer；编辑态选中路径在大窗中隐藏。
    if (previewOpen) {
      const big = previewCanvasRef.current
      const bigCtx = big ? big.getContext('2d') : null
      if (big && bigCtx) {
        bigCtx.setTransform(1, 0, 0, 1, 0, 0)
        bigCtx.globalAlpha = 1
        bigCtx.clearRect(0, 0, big.width, big.height)
        bigCtx.drawImage(element, 0, 0, big.width, big.height)
      }
    }
    setCodeError(nextCodeError)
  }, [safeFrame, fps, clips, scene.background, cw, ch, imageTick, stageKey, codeKey, selectedId, previewOpen, previewTop])

  const stage = h('div', { key: 'stage-wrap', style: { display: 'flex', justifyContent: 'center', width: '100%' } }, [
    h('div', { key: 'stage-box', style: { position: 'relative', width: '100%', maxWidth: 520 } }, [
      h('canvas', {
        key: 'stage', ref: canvasRef, 'data-probe': 'scene-stage', width: cw, height: ch,
        onPointerDown: onStagePointerDown, onPointerMove: onStagePointerMove,
        onPointerUp: (event) => finishStageDrag(event, false), onPointerCancel: (event) => finishStageDrag(event, true),
        style: { display: 'block', width: '100%', height: 'auto', aspectRatio: cw + ' / ' + ch, borderRadius: S.radiusSm, border: S.borderWidth + ' solid ' + S.line2, background: scene.background === 'transparent' ? S.checker : String(scene.background || '#000000'), cursor: 'grab', touchAction: 'none', userSelect: 'none' },
      }),
      emptyStageOverlay,
      dragPreview ? h('div', { key: 'drag-readout', 'data-probe': 'scene-drag-readout', style: { position: 'absolute', left: 8, top: 8, padding: '3px 6px', borderRadius: S.radiusXs, border: S.borderWidth + ' solid ' + S.line2, background: S.float, ...S.type.code, color: S.text, pointerEvents: 'none' } }, 'x ' + dragPreview.x + ' · y ' + dragPreview.y) : null,
    ]),
  ])

  const playhead = Math.min(100, Math.max(0, safeFrame / duration * 100))
  React.useEffect(() => { if (!selectedId) return; const el = document.querySelector('[data-probe="scene-clip-' + selectedId + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [selectedId])
  const timelineRow = (clip, index, audio) => {
    const left = Math.min(100, Math.max(0, Number(clip.startFrame) / duration * 100))
    const width = Math.max(1, Math.min(100 - left, Number(clip.durationFrames) / duration * 100))
    const selected = clip.clipId === selectedId
    const rowNo = clipRowNo(index)
    return h('div', { key: 'row-' + clip.clipId, style: { display: 'grid', gridTemplateColumns: '138px minmax(0, 1fr)', gap: S.space8, alignItems: 'center' } }, [
      h(Btn, { key: 'label', tone: 'quiet', size: 'sm', selected, 'data-probe': 'scene-clip-' + clip.clipId, style: { width: '100%', justifyContent: 'flex-start', gap: 6, minHeight: 26, padding: '2px 4px', overflow: 'hidden', whiteSpace: 'nowrap', textAlign: 'left' }, title: (audio ? '♪ ' : '') + rowNo + ' · ' + clipLabel(clip) + ' · ' + clip.durationFrames + ' 帧 · ' + clip.clipId + ' · ' + clip.assetId + '@v' + clip.assetVersion, onClick: () => { setPlaying(false); setSelectedId(clip.clipId); setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1)) } }, [
        h('span', { key: 'no', style: { ...S.type.code, color: S.keepAccent, fontWeight: S.weightMedium, flex: '0 0 auto' } }, (audio ? '♪ ' : '') + rowNo),
        h('span', { key: 'name', style: { minWidth: 0, flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, clipLabel(clip)),
      ]),
      h('div', { key: 'rail', style: { position: 'relative', height: 28, background: S.card, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, overflow: 'hidden' } }, [
        h(Btn, {
          key: 'bar', className: 'dshas-scene-clipbar', tone: 'quiet', size: 'sm', selected, 'data-probe': 'scene-bar-' + clip.clipId, title: (audio ? '♪ ' : '') + rowNo + ' · ' + clipLabel(clip) + ' · 第 ' + clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1) + ' 帧（含两端）· ' + clip.durationFrames + ' 帧',
          style: { position: 'absolute', left: left + '%', width: width + '%', top: 2, bottom: 2, minHeight: 0, padding: '0 5px', borderRadius: 4, overflow: 'hidden', whiteSpace: 'nowrap', textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', '--scene-clip-bg': audio ? S.keepSoft : selected ? S.keepSoft : S.accent, '--scene-clip-fg': selected ? S.keepAccent : (audio ? S.text : S.onAccent) },
          onClick: () => { setPlaying(false); setSelectedId(clip.clipId); setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1)) },
        }, (audio ? '♪ ' : '') + rowNo + ' · ' + clip.durationFrames + ' 帧'),
      ]),
    ])
  }
  const timeline = h('div', { key: 'timeline', className: 'dshas-scene-timeline', 'data-probe': 'scene-timeline', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
    h('div', { key: 'ruler', className: 'dshas-scene-timeline-ruler', style: { display: 'grid', gridTemplateColumns: '138px minmax(0, 1fr)', gap: S.space8, alignItems: 'center', background: S.bg } }, [
      h('span', { key: 'l', style: S.type.hint }, '时间轴 · ' + fps + 'fps'),
      h('div', { key: 't', style: { position: 'relative', height: 16, ...S.type.hint } }, [0, 25, 50, 75, 100].map((pct) => h('span', { key: pct, style: { position: 'absolute', left: pct === 100 ? undefined : pct + '%', right: pct === 100 ? 0 : undefined, transform: pct === 0 ? 'none' : pct === 100 ? 'none' : 'translateX(-50%)' } }, Math.round(duration * pct / 100) + 'f'))),
    ]),
    h('div', { key: 'tracks', style: { position: 'relative', display: 'flex', flexDirection: 'column', gap: 4 } }, [
      ...clips.map((clip, index) => timelineRow(clip, index, false)).reverse(),
      ...audioClips.map((clip, index) => timelineRow(clip, index, true)),
      !clips.length && !audioClips.length ? h('div', { key: 'empty', style: S.type.hint }, '还没有 clip：从下面添加一个资产。') : null,
      clips.length || audioClips.length ? h('div', {
        key: 'playhead-layer', 'aria-hidden': true,
        style: { position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: '138px minmax(0, 1fr)', gap: S.space8, pointerEvents: 'none' },
      }, [
        h('div', { key: 'pad' }),
        h('div', { key: 'lane', style: { position: 'relative' } }, [
          h('div', {
            key: 'ph', className: 'dshas-scene-playhead', 'data-probe': 'scene-playhead',
        style: { left: playhead + '%', '--dshas-playhead-color': S.keepAccent, '--dshas-playhead-halo': S.onAccent },
          }, h('span', { key: 'tip', className: 'dshas-scene-playhead__tip' })),
        ]),
      ]) : null,
    ]),
  ])

  const actorSection = actorClips.length ? h(SceneActorPanel, {
    key: 'scene-actors', S, actorClips, actors, lipTracks, safeFrame, busy: busy !== '',
    onEvent: (actorId, event) => { setPlaying(false); sendActorEvent(actorId, event) },
  }) : null

  const right = selected
    ? h(ClipInspector, {
      key: 'insp-' + selected.clipId, S, clip: selected, busy: busy !== '', frame: safeFrame, fps,
      onPatch: patchClip, onRemove: removeClip, onMessage: (text) => showMessage(text, 'danger'),
      canMoveUp: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) < clips.length - 1,
      canMoveDown: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) > 0,
      onMove: moveClip,
    })
    : h('div', { key: 'no-selection', 'data-probe': 'scene-no-selection', style: { ...S.type.body, borderLeft: S.borderWidth + ' solid ' + S.line, paddingLeft: S.space12, minWidth: 0, color: S.muted } }, '点时间轴里的 clip 选中它。右侧只显示选中 clip 的参数；没选中时不堆积字段。')

  const problems = Array.isArray(scene.problems) ? scene.problems : []
  const materialWarnings = Array.isArray(scene.warnings) ? scene.warnings : []
  const progress = detail.progress || { total: 5, doneCount: 0, stateLabel: '', steps: [], next: null }
  const stepOf = (id) => (progress.steps || []).find((step) => step.id === id) || { id, label: id, status: 'pending', statusLabel: '' }
  const stageSummaries = {
    input: [stepOf('input').statusLabel, cw + '×' + ch, fps + 'fps', duration + ' 帧'].join(' · '),
    layers: [stepOf('layers').statusLabel, clips.length + ' 视觉', audioClips.length + ' 音频', codeLayers.length + ' 代码层', actorClips.length + ' actor'].join(' · '),
    confirm: stepOf('confirm').statusLabel + (decision ? ' · ' + decision.id : ''),
    export: stepOf('export').statusLabel + (exports.length ? ' · ' + exports.length + ' 份' : ''),
    deliver: stepOf('deliver').statusLabel + (selectedDeliver ? ' · ' + selectedDeliver.id : ''),
  }
  const toggleStage = (id) => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) }))
  const stageProps = (id) => ({ key: 'stage-' + id, S, id, label: stepOf(id).label, summary: stageSummaries[id], open: openSections[id] === true, onToggle: () => toggleStage(id), probe: 'scene-stage-' + id })
  const previewWidth = 'min(92vw, 1500px, calc((100vh - 230px) * ' + (cw / ch).toFixed(4) + '))'
  const previewOverlay = previewOpen && previewTop ? h('div', {
    key: 'scene-big-preview', 'data-probe': 'scene-big-preview', role: 'dialog', 'aria-modal': 'true', 'aria-label': '导演台大窗预览',
    onMouseDown: (event) => { if (event.target === event.currentTarget) { setPreviewOpen(false); setPlaying(false) } },
    style: { position: 'fixed', inset: 0, zIndex: 10000, background: S.mask, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, cursor: 'zoom-out' },
  }, [
    h('div', { key: 'panel', onMouseDown: (event) => event.stopPropagation(), style: { background: S.float, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: 12, display: 'flex', flexDirection: 'column', gap: S.space8, maxWidth: '96vw', maxHeight: 'calc(100vh - 20px)', cursor: 'default' } }, [
      h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 't', style: S.type.bodyStrong }, '大窗预览'),
        h('span', { key: 'f', 'data-probe': 'scene-big-frame', style: S.type.hint }, '帧 ' + safeFrame + ' / ' + (duration - 1) + ' · ' + (safeFrame / fps).toFixed(2) + 's'),
        h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
        h(Btn, { key: 'close', tone: 'quiet', size: 'sm', 'data-probe': 'scene-big-close', onClick: () => { setPreviewOpen(false); setPlaying(false) } }, '关闭 (Esc)'),
      ]),
      h('div', { key: 'screen', style: { position: 'relative', width: previewWidth, maxWidth: '94vw', aspectRatio: cw + ' / ' + ch, flex: '0 0 auto' } }, [
        h('canvas', {
          key: 'big', ref: previewCanvasRef, 'data-probe': 'scene-big-canvas', width: cw, height: ch,
          style: { display: 'block', width: '100%', height: '100%', borderRadius: S.radiusSm, border: S.borderWidth + ' solid ' + S.line2, background: scene.background === 'transparent' ? S.checker : String(scene.background || '#000000') },
        }),
        emptyStageOverlay,
      ]),
      codeError ? h('div', { key: 'err', style: { ...S.error, marginTop: 0, maxWidth: previewWidth, fontSize: S.fontXs } }, codeError) : null,
      h('div', { key: 'playback-diag', 'data-probe': 'scene-big-diagnostics', style: { ...S.type.hint, maxWidth: previewWidth, fontFamily: S.fontCode, lineHeight: S.lhBody, color: playbackDiag.failed ? S.warn : playbackDiag.missing ? S.warn : S.muted } }, playbackDiag.text),
      h('div', { key: 'controls', style: { ...S.actions, alignItems: 'center', justifyContent: 'center' } }, [
        h(Btn, { key: 'play', tone: 'primary', size: 'md', 'data-probe': 'scene-big-play', onClick: () => { if (!playing && safeFrame >= duration - 1) setFrame(0); setPlaying(!playing) } }, playing ? '暂停' : '播放'),
        h(Btn, { key: 'prev', tone: 'quiet', size: 'sm', 'data-probe': 'scene-big-prev', onClick: () => { setPlaying(false); setFrame(Math.max(0, safeFrame - 1)) } }, '上一帧'),
        h(Btn, { key: 'next', tone: 'quiet', size: 'sm', 'data-probe': 'scene-big-next', onClick: () => { setPlaying(false); setFrame(Math.min(duration - 1, safeFrame + 1)) } }, '下一帧'),
      ]),
      h(Range, { key: 'scrub', min: 0, max: duration - 1, step: 1, value: safeFrame, label: '大窗预览播放头', 'data-probe': 'scene-big-scrub', className: 'dshas-scene-scrub', onChange: (value) => { setPlaying(false); setFrame(Math.min(duration - 1, Math.max(0, Number(value) || 0))) }, style: { width: previewWidth, maxWidth: '100%', '--dshas-scrub-progress': playhead + '%', '--dshas-scrub-accent': S.keepAccent, '--dshas-scrub-rail': S.line3, '--dshas-scrub-halo': S.onAccent } }),
    ]),
  ]) : null

  const materialLibraryProps = {
    S, api, session, taskId, canvas: { w: cw, h: ch }, atFrame: safeFrame, sceneRevision, disabled: busy !== '', layers: codeLayers, clips: allClips,
    onInserted: async (response, material) => {
      setTone('ok')
      const inserted = Array.isArray(response.insertedClipIds) ? response.insertedClipIds : (response.insertedLayerIds || [])
      setMessage('已引入素材 ' + material.materialId + '@v' + response.materialVersion + ' → ' + inserted.length + (response.materialKind === 'asset' ? ' 个 clip' : ' 个代码层')
        + (response.overflowFrames > 0 ? '（超出场景结尾 ' + response.overflowFrames + ' 帧，时长未改）' : ''))
      setContentTab(response.materialKind === 'asset' ? 'clips' : 'codeLayers')
      await reload()
    },
  }
  const codeLayerTab = h('div', { key: 'scene-code-layer-tab', 'data-scene-code-layers-tab': 'root', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'tools', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'hint', style: S.type.hint }, '绘制顺序 = 代码层顺序；源码只读查看。'),
      h(SceneMaterialLibrary, { ...materialLibraryProps, key: 'scene-material-library-code', triggerLabel: '从素材库引入代码层', triggerProbe: 'scene-material-library-from-code' }),
    ]),
    codeLayers.length ? h(SceneCodeLayers, {
      key: 'code-layers', S, layers: codeLayers, frame: safeFrame, fps, api, session, taskId,
      workspaceDir: props.workspaceDir, copyText: props.copyText,
      onCopyResult: (ok) => showMessage(ok ? '源码已复制' : '复制失败', ok ? 'ok' : 'danger'),
      onSeek: (nextFrame) => { setPlaying(false); setFrame(Math.max(0, Math.min(duration - 1, Number(nextFrame) || 0))) },
      onMaterialChanged: (material) => showMessage('已存为素材草稿 ' + material.materialId + '@v' + material.currentVersion + ' · 到导演台素材库 → 待确认 填写依据后确认', 'ok'),
    }) : h('div', { key: 'code-empty', style: S.type.hint }, '还没有代码层：可从素材库引入代码层，或用 scene_apply 添加代码层。'),
  ])
  const groupSummaries = Array.isArray(scene.groupSummaries) ? scene.groupSummaries : []
  const contentTabs = [
    {
      id: 'clips', label: '片段', count: clips.length + audioClips.length,
      content: h(SceneClipsPanel, {
        key: 'scene-clips-panel', S, clips, audioClips, selectedId, fps, durationFrames: duration,
        onSelect: (clip) => { setPlaying(false); setSelectedId(clip.clipId); setFrame(Math.min(Math.max(0, Number(clip.startFrame) || 0), duration - 1)) },
      }),
    },
    { id: 'codeLayers', label: '代码层', count: codeLayers.length, warn: materialWarnings.length, content: codeLayerTab },
    { id: 'actors', label: '演员', count: actorClips.length, content: actorClips.length ? actorSection : h('div', { key: 'actors-empty', style: S.type.hint }, '这个场景还没有上场演员（actorClip）。') },
  ]
  if (groupSummaries.length) contentTabs.push({ id: 'groups', label: '分组', count: groupSummaries.length, content: h(SceneGroupsPanel, { key: 'scene-groups-panel', S, groups: groupSummaries }) })

  return h('div', { style: { ...S.detail, display: 'flex', flexDirection: 'column', gap: S.space12 }, 'data-probe': 'scene-task-view' }, [
    h(TaskHeader, {
      S, taskId, title: '导演台 · ' + String(detail.title || ''), progress, next: headerNext,
      archived: Boolean(detail.archivedAt), running: false, showCanvas: false,
      onHandoff: () => { void copyHandoff() },
      dotColor: (status, sx) => status === 'done' ? sx.ok : status === 'blocked' || status === 'expired' ? sx.warn : sx.muted,
    }),
    message ? h('div', { key: 'msg', 'data-probe': 'scene-message', style: { ...S.type.hint, color: tone === 'ok' ? S.ok : tone === 'danger' ? S.danger : S.muted } }, message) : null,
    problems.length ? h('div', { key: 'problems', 'data-probe': 'scene-problems', style: { ...S.error, marginTop: 0 } }, '引用问题：' + problems.map((item) => item.clipId + '：' + item.message).join('；')) : null,
    actorProblems.length ? h('div', { key: 'actor-problems', 'data-probe': 'scene-actor-problems', style: { ...S.error, marginTop: 0 } }, 'Actor 状态机问题：' + actorProblems.map((item) => item.actorClipId + '：' + item.message).join('；')) : null,
    codeError ? h('div', { key: 'code-error', 'data-probe': 'scene-code-error', style: { ...S.error, marginTop: 0 } }, codeError) : null,
    materialWarnings.length ? h('div', { key: 'material-warnings', style: { ...S.error, color: S.warn, border: S.borderWidth + ' solid ' + S.warn, marginTop: 0, display: 'flex', flexDirection: 'column', gap: 4 } }, [
      h('div', { key: 'head', style: S.type.bodyStrong }, '⚠ 素材引入警告 ' + materialWarnings.length + ' 条 · 仅提示，不阻断确认'),
      ...materialWarnings.map((warning, index) => h('div', { key: (warning.code || 'warning') + '-' + index, style: { fontWeight: S.weightRegular, wordBreak: 'break-word' } }, '· ' + String(warning.message || '') + (warning.suggestedFix ? ' → ' + String(warning.suggestedFix) : ''))),
    ]) : null,
    h(StageSection, stageProps('input'), h('div', { key: 'input-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'meta', style: S.type.hint }, '场景 ' + cw + '×' + ch + ' · ' + fps + ' fps · ' + duration + ' 帧（' + (duration / fps).toFixed(2) + 's） · 背景 ' + String(scene.background || 'transparent') + ' · ' + clips.length + ' 视觉 clip + ' + audioClips.length + ' 音频 clip' + (codeLayers.length ? ' + ' + codeLayers.length + ' 代码层' : '') + (actorClips.length ? ' + ' + actorClips.length + ' actor clip' : '') + (lipTracks.length ? ' + ' + lipTracks.length + ' 口型轨' : '') + (motionCount ? ' + ' + motionCount + ' 动作脚本' : '')),
      h(SceneSettingsForm, { key: 'scene-settings', S, api, session, taskId, canvas: { w: cw, h: ch }, fps, durationFrames: duration, background: String(scene.background || 'transparent'), sceneRevision, disabled: busy !== '', onBusyChange: (on) => setBusy(on ? 'settings' : ''), onReload: reload }),
      h('div', { key: 'add', 'data-probe': 'scene-add', style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
        h('span', { key: 'l', style: S.type.hint }, '添加 clip @ 当前帧'),
        h('div', { key: 's', style: { flex: '1 1 210px', minWidth: 160 } }, h(Select, { S, options: assetOptions, value: assetToAdd, onChange: (value) => setAssetToAdd(String(value || '')) })),
        h(Btn, { key: 'add', tone: 'quiet', size: 'sm', disabled: busy !== '' || !assetToAdd, 'data-probe': 'scene-add-clip', onClick: () => { void addClip() } }, '加进场景'),
      ]),
      available.length ? null : h('div', { key: 'empty-assets', style: S.type.hint }, '资产池还没有可用素材；先去资产库导入图片/音频/视频，再回来添加 clip。'),
    ])),
    h(StageSection, {
      ...stageProps('layers'),
      actions: h(SceneMaterialLibrary, { ...materialLibraryProps, key: 'scene-material-library-header', triggerProbe: 'scene-material-library-header-open' }),
    }, h('div', { key: 'layers-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'viewer', style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 250px', gap: S.space12, alignItems: 'start' } }, [
        h('div', { key: 'left', style: { display: 'flex', flexDirection: 'column', gap: S.space8, minWidth: 0 } }, [
          stage,
          h('div', { key: 'controls', style: { ...S.actions, alignItems: 'center' } }, [
            h(Btn, { key: 'play', tone: 'quiet', size: 'sm', 'data-probe': 'scene-play', onClick: () => { if (!playing && safeFrame >= duration - 1) setFrame(0); setPlaying(!playing) } }, playing ? '暂停' : '播放'),
            h(Btn, { key: 'big', tone: 'quiet', size: 'sm', 'data-probe': 'scene-open-big-preview', onClick: () => setPreviewOpen(true) }, '大窗预览'),
            h(Btn, { key: 'prev', tone: 'quiet', size: 'sm', 'data-probe': 'scene-prev', onClick: () => { setPlaying(false); setFrame(Math.max(0, safeFrame - 1)) } }, '上一帧'),
            h(Btn, { key: 'next', tone: 'quiet', size: 'sm', 'data-probe': 'scene-next', onClick: () => { setPlaying(false); setFrame(Math.min(duration - 1, safeFrame + 1)) } }, '下一帧'),
            h('span', { key: 'time', 'data-probe': 'scene-frame-readout', style: { ...S.type.hint, marginLeft: 'auto', whiteSpace: 'nowrap' } }, '帧 ' + safeFrame + ' / ' + (duration - 1) + ' · ' + (safeFrame / fps).toFixed(2) + 's'),
          ]),
          h(Range, { key: 'scrub', min: 0, max: duration - 1, step: 1, value: safeFrame, label: '导演台播放头', 'data-probe': 'scene-scrub', className: 'dshas-scene-scrub', onChange: (value) => { setPlaying(false); setFrame(Math.min(duration - 1, Math.max(0, Number(value) || 0))) }, style: { width: '100%', '--dshas-scrub-progress': playhead + '%', '--dshas-scrub-accent': S.keepAccent, '--dshas-scrub-rail': S.line3, '--dshas-scrub-halo': S.onAccent } }),
          h('div', { key: 'playback-diag', 'data-probe': 'scene-playback-diagnostics', style: { ...S.type.hint, fontFamily: S.fontCode, lineHeight: S.lhBody, color: playbackDiag.failed ? S.warn : playbackDiag.missing ? S.warn : S.muted } }, playbackDiag.text),
          ...audioClips.map((clip) => h('audio', {
            key: 'audio-el-' + clip.clipId, preload: 'auto', loop: clip.loop === true, src: clip.fileAbs ? api.image(clip.fileAbs, clip.version && clip.version.sha256 || '') : undefined,
            ref: (element) => { if (element) audioRefs.current.set(clip.clipId, element); else audioRefs.current.delete(clip.clipId) },
            style: { display: 'none' },
          })),
          timeline,
        ]),
        right,
      ]),
      h(SceneContentTabs, { key: 'scene-content-tabs', S, tabs: contentTabs, active: contentTab, onChange: setContentTab }),
    ])),    h(StageSection, stageProps('confirm'), h('div', { key: 'confirm-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'state', style: { ...S.type.hint, color: confirmed ? S.ok : decisions.length ? S.warn : S.muted } },
        confirmed ? '已确认 ' + (decision ? decision.id : '') + ' · digest ' + String((detail.confirm && detail.confirm.digest) || '').slice(0, 20) + '…' : (decisions.length ? '确认已过期：内容变过，需重新确认后再导出' : '未确认：确认这版后才会锁定导出依据')),
      decision ? h('div', { key: 'meta', style: { ...S.type.hint, lineHeight: S.lhBody } }, [decision.by || '', decision.at ? fmtTime(decision.at) : '', decision.note ? '依据：' + decision.note : ''].filter(Boolean).join(' · ')) : null,
      h('div', { key: 'row', style: S.actions }, [
        h(Btn, { key: 'confirm', tone: confirmed ? 'quiet' : 'primary', size: 'md', disabled: busy !== '' || confirmed, 'data-probe': 'scene-task-confirm', onClick: () => { void onConfirm() } }, busy === 'confirm' ? '确认中…' : (confirmed ? '已确认' : '确认这版')),
        decisions.length ? h('span', { key: 'h', style: S.type.hint }, '历史确认 ' + decisions.length + ' 次 · 改动后旧确认自动过期') : null,
      ]),
    ])),
    h(StageSection, stageProps('export'), h('div', { key: 'export-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        h(Btn, { key: 'export', tone: 'quiet', size: 'md', disabled: busy !== '' || !confirmed, 'data-probe': 'scene-task-export', onClick: () => { void onExport() } }, busy === 'export' ? '渲染中…' : '导出 MP4 + WAV'),
        h('span', { key: 'h', style: S.type.hint }, confirmed ? (exportCurrent ? '当前选中导出：' + (selectedExport ? selectedExport.id : '—') : '选中导出已过期：可下拉换有效版本，或重新导出') : '先确认这版后才能导出'),
      ]),
      h('div', { key: 'facts', style: S.type.hint }, '导出：' + (selectedExport ? selectedExport.id + (exportCurrent ? ' · 当前有效' : ' · 已过期') + (selectedExport.video ? ' · ' + selectedExport.video.width + '×' + selectedExport.video.height + ' ' + selectedExport.video.codec + '/' + selectedExport.video.audioCodec : '') : '—') + (selectedExport && selectedExport.fileCount != null ? ' · 文件 ' + selectedExport.fileCount : '')),
      h(ExportHistoryPanel, { key: 'export-history-panel', S, api, workspaceDir: props.workspaceDir, exports, selectedExportId, onSelect: setSelectedExportId, confirmed, confirmDigest: detail.confirm && detail.confirm.digest, delivers }),
    ])),
    h(StageSection, stageProps('deliver'), h('div', { key: 'deliver-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        h(Btn, { key: 'deliver', tone: 'quiet', size: 'md', disabled: busy !== '' || !exportCurrent || deliveredCurrent, 'data-probe': 'scene-task-deliver', onClick: () => { void onDeliver() } }, busy === 'deliver' ? '交付中…' : (deliveredCurrent ? '已交付' : '交付')),
        h(ExportDirControl, { key: 'exportdir-control', S, api, session, taskId, workspaceDir: props.workspaceDir, exportId: selectedExport ? selectedExport.id : '', exportCurrent, onDone: reload }),
      ]),
      h('div', { key: 'facts', style: S.type.hint }, '交付：' + (selectedDeliver ? selectedDeliver.id + (selectedDeliver.dir ? ' · ' + selectedDeliver.dir : '') : '—') + (deliveredCurrent ? ' · 当前交付有效' : '')),
      h(ExportDirHistory, { key: 'export-dir-history', S, api, records: detail.fileExports || [] }),
    ])),
    previewOverlay,
  ])
}
