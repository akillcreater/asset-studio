/**
 * 导演台（scene deliverableKind，5.40.52 v0）。
 *
 * 舞台看当前帧，时间轴一行一个 clip；右侧只编辑选中的 clip。
 * 所有编辑走 op=scene → scene_apply（Host 写队列）；确认/导出/交付走既有 task 路由。
 */
import { React, h } from '../react.js'
import { Btn, Select, Range, fmtTime } from '../controls.js'
import { clipDrawState } from './scene-view-helpers.js'
import { drawProjectedImage, has25DTransform } from './scene-25d.js'
import { ExportDirControl, ExportDirHistory } from './ExportDirControl.js'
import { ExportHistoryPanel, useExportSelection } from './ExportHistoryPanel.js'
import { ClipInspector, clipLabel } from './SceneClipInspector.js'
import { TaskHeader } from './TaskHeader.js'
import { StageSection } from './StageSection.js'
import { SceneSettingsForm } from './SceneSettingsForm.js'

export const NEED = ['api']


function statusBadge(S, label, color) {
  return h('span', {
    style: { display: 'inline-flex', alignItems: 'center', padding: '2px 7px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, color, fontSize: S.fontXs, lineHeight: S.lhTight, whiteSpace: 'nowrap' },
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
      ctx.font = (op.weight === 'bold' ? 'bold ' : '') + Number(op.size) + 'px ' + String(op.font || 'sans-serif')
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

function actorStateFrame(actor, stateName, stateFrame, fps) {
  const state = actor && actor.states ? actor.states[stateName] : null
  if (!state || !state.resolved) return null
  const frames = Array.isArray(state.resolved.frames) ? state.resolved.frames : []
  if (!frames.length) return null
  const count = frames.length
  const sourceFps = Number(state.resolved.fps) || fps
  const looping = state.loop === 'loop' || (state.loop !== 'once' && state.resolved.loop !== false)
  let at = Math.floor(Number(stateFrame) * sourceFps / fps)
  at = looping ? ((at % count) + count) % count : Math.max(0, Math.min(count - 1, at))
  return frames[at] || null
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
  const imageCache = React.useRef(new Map())
  const codeCache = React.useRef(new Map())
  const [imageTick, setImageTick] = React.useState(0)
  const [dragPreview, setDragPreview] = React.useState(null)
  const [openSections, setOpenSections] = React.useState({ layers: true })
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
    const timer = setInterval(() => {
      setFrame((previous) => {
        if (previous + 1 >= duration) {
          setPlaying(false)
          return duration - 1
        }
        return previous + 1
      })
    }, Math.max(16, 1000 / fps))
    return () => clearInterval(timer)
  }, [playing, fps, duration])

  React.useEffect(() => { setFrame((previous) => Math.min(previous, duration - 1)) }, [duration])
  React.useEffect(() => { setMessage(''); setBusy(''); setFrame(0); setPlaying(false); setSelectedId(''); setAssetToAdd(''); setDragPreview(null); setOpenSections({ layers: true }); dragRef.current = null }, [taskId])
  React.useEffect(() => { imageCache.current.clear(); codeCache.current.clear(); setImageTick(0); setCodeError('') }, [taskId])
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
          try { el.currentTime = wanted; void el.play().catch(() => {}) } catch (error) { /* 浏览器策略拒绝时保持静音预览 */ }
        } else if (Math.abs(el.currentTime - wanted) > 0.25) {
          try { el.currentTime = wanted } catch (error) { /* ignore */ }
        }
      } else if (!el.paused) el.pause()
    }
  }, [safeFrame, playing, fps, audioClips])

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

  const stageDraws = []
  for (let index = 0; index < clips.length; index += 1) {
    const clip = clips[index]
    if (clip.visible === false) continue
    if (safeFrame < clip.startFrame || safeFrame >= clip.startFrame + clip.durationFrames) continue
    if (clip.asset && clip.asset.assetType === 'sprite' ? !(Array.isArray(clip.frames) && clip.frames.length > 0) : !clip.fileAbs) continue
    let src = ''
    if (clip.asset && clip.asset.assetType === 'sprite') {
      const frames = Array.isArray(clip.frames) ? clip.frames : []
      if (frames.length) {
        const sourceFps = Number(clip.version && clip.version.fps) || fps
        let at = Number(clip.inFrame || 0) + Math.floor((safeFrame - clip.startFrame) * Number(clip.speed || 1) * sourceFps / fps)
        const loops = clip.loop === 'loop' || (clip.loop === 'inherit' && clip.version && clip.version.loop !== false)
        if (loops) at = ((at % frames.length) + frames.length) % frames.length
        if (at >= 0 && at < frames.length) {
          const imageFrame = frames[at]
          if (imageFrame && imageFrame.exists !== false && imageFrame.abs) src = api.image(imageFrame.abs, imageFrame.sha256 || String(at))
        }
      }
    } else if (clip.asset && clip.asset.assetType === 'video') {
      const local = safeFrame - clip.startFrame
      const videoPath = Array.isArray(clip.videoFrames) ? clip.videoFrames[local] : ''
      if (videoPath) src = api.image(videoPath, '')
    } else {
      src = api.image(clip.fileAbs, clip.version && clip.version.sha256 || String(clip.assetVersion || ''))
    }
    if (!src) continue
    const motion = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames[safeFrame - clip.startFrame] : null
    const t = motion || clip.transform || {}
    const scale = t.scale === undefined ? 1 : Number(t.scale)
    const drawOpacity = motion && motion.opacity !== undefined ? Number(motion.opacity) : (clip.opacity === undefined ? 1 : Number(clip.opacity))
    if (!(scale > 0) || !(drawOpacity > 0)) continue
    const dragging = dragPreview && dragPreview.clipId === clip.clipId
    stageDraws.push({
      clipId: clip.clipId, src, index,
      x: dragging ? dragPreview.x : Number(t.x || 0), y: dragging ? dragPreview.y : Number(t.y || 0), rotation: Number(t.rotation || 0), scale,
      opacity: drawOpacity,
      smooth: !(clip.asset && clip.asset.assetType === 'sprite'),
      ...(has25DTransform(t) ? { depth: true, z: Number(t.z) || 0, rotationX: Number(t.rotationX) || 0, rotationY: Number(t.rotationY) || 0, perspective: t.perspective === undefined ? 1200 : Number(t.perspective) } : {}),
    })
  }
  for (let actorIndex = 0; actorIndex < actorClips.length; actorIndex += 1) {
    const actorClip = actorClips[actorIndex]
    if (actorClip.visible === false) continue
    const local = safeFrame - Number(actorClip.startFrame)
    const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null
    if (!step) continue
    const actor = actors.find((item) => item.actorId === actorClip.actorId)
    const imageFrame = actorStateFrame(actor, step.state, step.stateFrame, fps)
    if (!imageFrame || imageFrame.exists === false || !imageFrame.abs) continue
    const t = actorClip.transform || {}
    stageDraws.push({
      clipId: 'actor:' + actorClip.actorClipId, src: api.image(imageFrame.abs, imageFrame.sha256 || String(imageFrame.index)),
      index: clips.length + actorIndex, x: Number(t.x || 0), y: Number(t.y || 0), rotation: Number(t.rotation || 0), scale: Number(t.scale || 1),
      opacity: actorClip.opacity === undefined ? 1 : Number(actorClip.opacity), smooth: false,
    })
    const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : ''
    const mouth = actor && actor.mouth ? actor.mouth : null
    const mouthPatch = mouthKey && mouth && mouth.shapes ? mouth.shapes[mouthKey] : null
    const mouthResolved = mouthPatch && mouthPatch.resolved ? mouthPatch.resolved : null
    if (mouthResolved && mouthResolved.fileAbs) {
      const rad = Number(t.rotation || 0) * Math.PI / 180
      const scale = Number(t.scale || 1)
      const anchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null
      const dx = anchor ? Number(anchor.x || 0) : Number(mouth.slot && mouth.slot.x || 0)
      const dy = anchor ? Number(anchor.y || 0) : Number(mouth.slot && mouth.slot.y || 0)
      stageDraws.push({
        clipId: 'actor-mouth:' + actorClip.actorClipId, src: api.image(mouthResolved.fileAbs, mouthResolved.sha256 || String(mouthResolved.assetId || mouthKey)),
        index: clips.length + actorIndex,
        x: (dx * Math.cos(rad) - dy * Math.sin(rad)) * scale + Number(t.x || 0),
        y: (dx * Math.sin(rad) + dy * Math.cos(rad)) * scale + Number(t.y || 0),
        rotation: Number(t.rotation || 0), scale, opacity: actorClip.opacity === undefined ? 1 : Number(actorClip.opacity), smooth: true,
      })
    }
  }

  const canvas = scene.canvas || detail.canvas || { w: 512, h: 512 }
  const cw = Math.max(1, Number(canvas.w) || 1); const ch = Math.max(1, Number(canvas.h) || 1)
  const stageKey = stageDraws.map((draw) => draw.clipId + ':' + draw.src).join('|')
  const activeCodeLayers = codeLayers.filter((layer) => !(layer.problems && layer.problems.length)
    && safeFrame >= layer.startFrame && safeFrame < layer.startFrame + layer.durationFrames)
  const codeKey = activeCodeLayers.map((layer) => layer.layerId + ':' + String(layer.sha256 || '') + ':' + JSON.stringify(layer.params || {})).join('|')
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
  const emptyStageOverlay = emptyStage ? h('div', { key: 'empty-stage', style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: S.muted, fontSize: S.fontSm, textAlign: 'center', padding: 16, pointerEvents: firstVisibleFrame >= 0 ? 'auto' : 'none', background: S.card, opacity: 0.96 } }, [
    h('div', { key: 'title', style: { color: S.text, fontWeight: S.weightMedium } }, '当前帧没有可见内容'),
    emptyReasons.length ? h('div', { key: 'why', style: { maxHeight: 120, overflow: 'auto', textAlign: 'left', lineHeight: S.lhBody } }, emptyReasons.slice(0, 8).map((text, index) => h('div', { key: index }, text))) : null,
    firstVisibleFrame >= 0
      ? h(Btn, { key: 'jump', variant: 'mini', 'data-probe': 'scene-empty-jump', onClick: () => { setPlaying(false); setFrame(firstVisibleFrame) } }, '跳到首个可见帧 f' + firstVisibleFrame)
      : h('div', { key: 'none', style: S.hint }, '整个场景没有可见 clip：检查素材、durationFrames 或 visible'),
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
    for (const draw of stageDraws) {
      let entry = imageCache.current.get(draw.src)
      if (!entry) {
        const img = new Image()
        entry = { img, loaded: false, error: false }
        imageCache.current.set(draw.src, entry)
        img.onload = () => { entry.loaded = true; setImageTick((value) => value + 1) }
        img.onerror = () => { entry.error = true; setImageTick((value) => value + 1) }
        img.src = draw.src
      }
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
    if (selected && selected.kind !== 'audio' && selected.motion && Array.isArray(selected.motion.frames) && selected.motion.frames.length > 1) {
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
    setCodeError(nextCodeError)
  }, [safeFrame, fps, clips, scene.background, cw, ch, imageTick, stageKey, codeKey, selectedId])

  const stage = h('div', { key: 'stage-wrap', style: { display: 'flex', justifyContent: 'center', width: '100%' } }, [
    h('div', { key: 'stage-box', style: { position: 'relative', width: '100%', maxWidth: 520 } }, [
      h('canvas', {
        key: 'stage', ref: canvasRef, 'data-probe': 'scene-stage', width: cw, height: ch,
        onPointerDown: onStagePointerDown, onPointerMove: onStagePointerMove,
        onPointerUp: (event) => finishStageDrag(event, false), onPointerCancel: (event) => finishStageDrag(event, true),
        style: { display: 'block', width: '100%', height: 'auto', aspectRatio: cw + ' / ' + ch, borderRadius: S.radiusSm, border: S.borderWidth + ' solid ' + S.line2, background: scene.background === 'transparent' ? S.checker : String(scene.background || '#000000'), cursor: 'grab', touchAction: 'none', userSelect: 'none' },
      }),
      emptyStageOverlay,
      dragPreview ? h('div', { key: 'drag-readout', 'data-probe': 'scene-drag-readout', style: { position: 'absolute', left: 8, top: 8, padding: '3px 6px', borderRadius: S.radiusXs, border: S.borderWidth + ' solid ' + S.line2, background: S.float, color: S.text, fontSize: S.fontXs, pointerEvents: 'none' } }, 'x ' + dragPreview.x + ' · y ' + dragPreview.y) : null,
    ]),
  ])

  const playhead = Math.min(100, Math.max(0, safeFrame / duration * 100))
  const timelineRow = (clip, index, audio) => {
    const left = Math.min(100, Math.max(0, Number(clip.startFrame) / duration * 100))
    const width = Math.max(1, Math.min(100 - left, Number(clip.durationFrames) / duration * 100))
    const selected = clip.clipId === selectedId
    return h('div', { key: 'row-' + clip.clipId, style: { display: 'grid', gridTemplateColumns: '138px minmax(0, 1fr)', gap: S.space8, alignItems: 'center' } }, [
      h(Btn, { key: 'label', variant: 'bare', selected, 'data-probe': 'scene-clip-' + clip.clipId, style: { width: '100%', justifyContent: 'flex-start', minHeight: 26, padding: '2px 4px', overflow: 'hidden', whiteSpace: 'nowrap', textAlign: 'left', fontSize: S.fontXs }, title: clip.clipId + ' · ' + clip.assetId + '@v' + clip.assetVersion, onClick: () => { setPlaying(false); setSelectedId(clip.clipId); setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1)) } }, (audio ? '♪ ' : '#' + (index + 1) + ' ') + clipLabel(clip) + ' · ' + clip.durationFrames + 'f'),
      h('div', { key: 'rail', style: { position: 'relative', height: 28, background: S.card, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, overflow: 'hidden' } }, [
        h(Btn, {
          key: 'bar', variant: 'bare', selected, 'data-probe': 'scene-bar-' + clip.clipId, title: clip.clipId + ' · ' + clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1),
          style: { position: 'absolute', left: left + '%', width: width + '%', top: 2, bottom: 2, minHeight: 0, padding: '0 5px', borderRadius: 4, border: '0 none', background: audio ? S.keepSoft : selected ? S.keepSoft : S.accent, color: selected ? S.keepAccent : 'white', fontSize: S.fontXs, overflow: 'hidden', whiteSpace: 'nowrap', textAlign: 'left', display: 'block' },
          onClick: () => { setPlaying(false); setSelectedId(clip.clipId); setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1)) },
        }, clipLabel(clip)),
        h('div', { key: 'ph', style: { position: 'absolute', left: playhead + '%', top: 0, bottom: 0, width: 1, background: S.accent, pointerEvents: 'none' } }),
      ]),
    ])
  }

  const timeline = h('div', { key: 'timeline', 'data-probe': 'scene-timeline', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
    h('div', { key: 'ruler', style: { display: 'grid', gridTemplateColumns: '138px minmax(0, 1fr)', gap: S.space8, alignItems: 'center' } }, [
      h('span', { key: 'l', style: S.hint }, '时间轴 · ' + fps + 'fps'),
      h('div', { key: 't', style: { position: 'relative', height: 16, fontSize: S.fontXs, color: S.muted } }, [0, 25, 50, 75, 100].map((pct) => h('span', { key: pct, style: { position: 'absolute', left: pct === 100 ? undefined : pct + '%', right: pct === 100 ? 0 : undefined, transform: pct === 0 ? 'none' : pct === 100 ? 'none' : 'translateX(-50%)' } }, Math.round(duration * pct / 100) + 'f'))),
    ]),
    ...clips.map((clip, index) => timelineRow(clip, index, false)).reverse(),
    ...audioClips.map((clip, index) => timelineRow(clip, index, true)),
    !clips.length && !audioClips.length ? h('div', { key: 'empty', style: S.hint }, '还没有 clip：从下面添加一个资产。') : null,
  ])

  const actorSection = actorClips.length ? h('div', { key: 'scene-actors', 'data-probe': 'scene-actors', style: { display: 'flex', flexDirection: 'column', gap: 4, borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
    h('span', { key: 'title', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, '演员 · 状态机'),
    ...actorClips.map((actorClip) => {
      const actor = actors.find((item) => item.actorId === actorClip.actorId)
      const local = safeFrame - Number(actorClip.startFrame)
      const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null
      const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : ''
      const mouthAnchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null
      const transitions = Array.isArray(actorClip.traceTransitions) ? actorClip.traceTransitions : []
      const last = transitions.filter((item) => item.frame <= safeFrame).slice(-1)[0] || null
      const events = actor ? [...new Set((actor.transitions || []).map((item) => item.event).filter((event) => event && event !== 'ANIM_END'))] : []
      return h('div', { key: 'actor-' + actorClip.actorClipId, 'data-probe': 'scene-actor-' + actorClip.actorClipId, style: { display: 'flex', flexDirection: 'column', gap: 4, padding: '4px 0' } }, [
        h('div', { key: 'line', style: S.hint }, '🎭 ' + String((actor && actor.name) || actorClip.actorId) + ' · ' + actorClip.actorClipId + ' · ' + (safeFrame >= actorClip.startFrame && safeFrame < actorClip.startFrame + actorClip.durationFrames
          ? (step ? step.state + ' (s' + step.stateFrame + ')' : '状态未算出')
          : '未上场')
          + (actor && actor.mouth ? ' · mouth ' + (mouthKey || '—') + (actorClip.lipTrackId ? ' · ' + actorClip.lipTrackId : '') + (mouthAnchor ? ' · anchor(' + mouthAnchor.x + ',' + mouthAnchor.y + ')' : '') : '')),
        last ? h('div', { key: 'last', style: S.hint }, '最近转移：f' + last.frame + ' ' + last.from + ' --' + last.event + '--> ' + last.to) : null,
        events.length ? h('div', { key: 'events', style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } }, [
          h('span', { key: 'l', style: S.hint }, '发事件 @ 帧 ' + safeFrame + '：'),
          ...events.map((event) => h(Btn, { key: event, variant: 'mini', disabled: busy !== '', 'data-probe': 'scene-actor-event-' + actorClip.actorClipId + '-' + event, onClick: () => { setPlaying(false); sendActorEvent(actorClip.actorId, event) } }, event)),
        ]) : null,
      ])
    }),
  ]) : null

  const right = selected
    ? h(ClipInspector, {
      key: 'insp-' + selected.clipId, S, clip: selected, busy: busy !== '', frame: safeFrame, fps,
      onPatch: patchClip, onRemove: removeClip, onMessage: (text) => showMessage(text, 'danger'),
      canMoveUp: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) < clips.length - 1,
      canMoveDown: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) > 0,
      onMove: moveClip,
    })
    : h('div', { key: 'no-selection', 'data-probe': 'scene-no-selection', style: { borderLeft: S.borderWidth + ' solid ' + S.line, paddingLeft: S.space12, minWidth: 0, color: S.muted, fontSize: S.fontSm, lineHeight: S.lhBody } }, '点时间轴里的 clip 选中它。右侧只显示选中 clip 的参数；没选中时不堆积字段。')

  const problems = Array.isArray(scene.problems) ? scene.problems : []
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

  return h('div', { style: { ...S.detail, display: 'flex', flexDirection: 'column', gap: S.space12 }, 'data-probe': 'scene-task-view' }, [
    h(TaskHeader, {
      S, taskId, title: '导演台 · ' + String(detail.title || ''), progress, next: headerNext,
      archived: Boolean(detail.archivedAt), running: false, showCanvas: false,
      onHandoff: () => { void copyHandoff() },
      dotColor: (status, sx) => status === 'done' ? sx.ok : status === 'blocked' || status === 'expired' ? sx.warn : sx.muted,
    }),
    message ? h('div', { key: 'msg', 'data-probe': 'scene-message', style: { ...S.hint, color: tone === 'ok' ? S.ok : tone === 'danger' ? S.danger : S.muted } }, message) : null,
    problems.length ? h('div', { key: 'problems', 'data-probe': 'scene-problems', style: { ...S.error, marginTop: 0 } }, '引用问题：' + problems.map((item) => item.clipId + '：' + item.message).join('；')) : null,
    actorProblems.length ? h('div', { key: 'actor-problems', 'data-probe': 'scene-actor-problems', style: { ...S.error, marginTop: 0 } }, 'Actor 状态机问题：' + actorProblems.map((item) => item.actorClipId + '：' + item.message).join('；')) : null,
    codeError ? h('div', { key: 'code-error', 'data-probe': 'scene-code-error', style: { ...S.error, marginTop: 0 } }, codeError) : null,
    h(StageSection, stageProps('input'), h('div', { key: 'input-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'meta', style: S.hint }, '场景 ' + cw + '×' + ch + ' · ' + fps + ' fps · ' + duration + ' 帧（' + (duration / fps).toFixed(2) + 's） · 背景 ' + String(scene.background || 'transparent') + ' · ' + clips.length + ' 视觉 clip + ' + audioClips.length + ' 音频 clip' + (codeLayers.length ? ' + ' + codeLayers.length + ' 代码层' : '') + (actorClips.length ? ' + ' + actorClips.length + ' actor clip' : '') + (lipTracks.length ? ' + ' + lipTracks.length + ' 口型轨' : '') + (motionCount ? ' + ' + motionCount + ' 动作脚本' : '')),
      h(SceneSettingsForm, { key: 'scene-settings', S, api, session, taskId, canvas: { w: cw, h: ch }, fps, durationFrames: duration, background: String(scene.background || 'transparent'), sceneRevision, disabled: busy !== '', onBusyChange: (on) => setBusy(on ? 'settings' : ''), onReload: reload }),
      h('div', { key: 'add', 'data-probe': 'scene-add', style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
        h('span', { key: 'l', style: S.hint }, '添加 clip @ 当前帧'),
        h('div', { key: 's', style: { flex: '1 1 210px', minWidth: 160 } }, h(Select, { S, options: assetOptions, value: assetToAdd, onChange: (value) => setAssetToAdd(String(value || '')) })),
        h(Btn, { key: 'add', variant: 'mini', disabled: busy !== '' || !assetToAdd, 'data-probe': 'scene-add-clip', onClick: () => { void addClip() } }, '加进场景'),
      ]),
      available.length ? null : h('div', { key: 'empty-assets', style: S.hint }, '资产池还没有可用素材；先去资产库导入图片/音频/视频，再回来添加 clip。'),
    ])),
    h(StageSection, stageProps('layers'), h('div', { key: 'layers-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      codeLayers.length ? h('div', { key: 'code-layers', 'data-probe': 'scene-code-layers', style: { ...S.hint, lineHeight: S.lhBody } },
        '代码层：' + codeLayers.map((layer) => layer.layerId + ' · ' + layer.startFrame + '–' + (layer.startFrame + layer.durationFrames - 1) + ' · ' + String(layer.file || '').split(/[\\/]/).pop() + ' · sha ' + String(layer.sha256 || '').slice(0, 8) + ((layer.problems || []).length ? ' ⚠ ' + layer.problems.join('；') : '')).join('；')) : null,
      h('div', { key: 'viewer', style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 250px', gap: S.space12, alignItems: 'start' } }, [
        h('div', { key: 'left', style: { display: 'flex', flexDirection: 'column', gap: S.space8, minWidth: 0 } }, [
          stage,
          h('div', { key: 'controls', style: { ...S.actions, alignItems: 'center' } }, [
            h(Btn, { key: 'play', variant: 'mini', 'data-probe': 'scene-play', onClick: () => { if (!playing && safeFrame >= duration - 1) setFrame(0); setPlaying(!playing) } }, playing ? '暂停' : '播放'),
            h(Btn, { key: 'prev', variant: 'mini', 'data-probe': 'scene-prev', onClick: () => { setPlaying(false); setFrame(Math.max(0, safeFrame - 1)) } }, '上一帧'),
            h(Btn, { key: 'next', variant: 'mini', 'data-probe': 'scene-next', onClick: () => { setPlaying(false); setFrame(Math.min(duration - 1, safeFrame + 1)) } }, '下一帧'),
            h('span', { key: 'time', 'data-probe': 'scene-frame-readout', style: { ...S.hint, marginLeft: 'auto', whiteSpace: 'nowrap' } }, '帧 ' + safeFrame + ' / ' + (duration - 1) + ' · ' + (safeFrame / fps).toFixed(2) + 's'),
          ]),
          h(Range, { key: 'scrub', min: 0, max: duration - 1, step: 1, value: safeFrame, label: '导演台播放头', 'data-probe': 'scene-scrub', onChange: (value) => { setPlaying(false); setFrame(Math.min(duration - 1, Math.max(0, Number(value) || 0))) }, style: { width: '100%', accentColor: S.accent } }),
          ...audioClips.map((clip) => h('audio', {
            key: 'audio-el-' + clip.clipId, preload: 'auto', loop: clip.loop === true, src: clip.fileAbs ? api.image(clip.fileAbs, clip.version && clip.version.sha256 || '') : undefined,
            ref: (element) => { if (element) audioRefs.current.set(clip.clipId, element); else audioRefs.current.delete(clip.clipId) },
            style: { display: 'none' },
          })),
          timeline,
          actorSection,
        ]),
        right,
      ]),
    ])),
    h(StageSection, stageProps('confirm'), h('div', { key: 'confirm-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'state', style: { ...S.hint, color: confirmed ? S.ok : decisions.length ? S.warn : S.muted } },
        confirmed ? '已确认 ' + (decision ? decision.id : '') + ' · digest ' + String((detail.confirm && detail.confirm.digest) || '').slice(0, 20) + '…' : (decisions.length ? '确认已过期：内容变过，需重新确认后再导出' : '未确认：确认这版后才会锁定导出依据')),
      decision ? h('div', { key: 'meta', style: { ...S.hint, lineHeight: S.lhBody } }, [decision.by || '', decision.at ? fmtTime(decision.at) : '', decision.note ? '依据：' + decision.note : ''].filter(Boolean).join(' · ')) : null,
      h('div', { key: 'row', style: S.actions }, [
        h(Btn, { key: 'confirm', variant: confirmed ? 'default' : 'primary', disabled: busy !== '' || confirmed, 'data-probe': 'scene-task-confirm', onClick: () => { void onConfirm() } }, busy === 'confirm' ? '确认中…' : (confirmed ? '已确认' : '确认这版')),
        decisions.length ? h('span', { key: 'h', style: S.hint }, '历史确认 ' + decisions.length + ' 次 · 改动后旧确认自动过期') : null,
      ]),
    ])),
    h(StageSection, stageProps('export'), h('div', { key: 'export-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        h(Btn, { key: 'export', variant: 'default', disabled: busy !== '' || !confirmed, 'data-probe': 'scene-task-export', onClick: () => { void onExport() } }, busy === 'export' ? '渲染中…' : '导出 MP4 + WAV'),
        h('span', { key: 'h', style: S.hint }, confirmed ? (exportCurrent ? '当前选中导出：' + (selectedExport ? selectedExport.id : '—') : '选中导出已过期：可下拉换有效版本，或重新导出') : '先确认这版后才能导出'),
      ]),
      h('div', { key: 'facts', style: S.hint }, '导出：' + (selectedExport ? selectedExport.id + (exportCurrent ? ' · 当前有效' : ' · 已过期') + (selectedExport.video ? ' · ' + selectedExport.video.width + '×' + selectedExport.video.height + ' ' + selectedExport.video.codec + '/' + selectedExport.video.audioCodec : '') : '—') + (selectedExport && selectedExport.fileCount != null ? ' · 文件 ' + selectedExport.fileCount : '')),
      h(ExportHistoryPanel, { key: 'export-history-panel', S, api, workspaceDir: props.workspaceDir, exports, selectedExportId, onSelect: setSelectedExportId, confirmed, confirmDigest: detail.confirm && detail.confirm.digest, delivers }),
    ])),
    h(StageSection, stageProps('deliver'), h('div', { key: 'deliver-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
        h(Btn, { key: 'deliver', variant: 'default', disabled: busy !== '' || !exportCurrent || deliveredCurrent, 'data-probe': 'scene-task-deliver', onClick: () => { void onDeliver() } }, busy === 'deliver' ? '交付中…' : (deliveredCurrent ? '已交付' : '交付')),
        h(ExportDirControl, { key: 'exportdir-control', S, api, session, taskId, workspaceDir: props.workspaceDir, exportId: selectedExport ? selectedExport.id : '', exportCurrent, onDone: reload }),
      ]),
      h('div', { key: 'facts', style: S.hint }, '交付：' + (selectedDeliver ? selectedDeliver.id + (selectedDeliver.dir ? ' · ' + selectedDeliver.dir : '') : '—') + (deliveredCurrent ? ' · 当前交付有效' : '')),
      h(ExportDirHistory, { key: 'export-dir-history', S, api, records: detail.fileExports || [] }),
    ])),
  ])
}
