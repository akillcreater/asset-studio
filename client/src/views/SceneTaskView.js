/**
 * 导演台（scene deliverableKind，5.40.52 v0）。
 *
 * 舞台看当前帧，时间轴一行一个 clip；右侧只编辑选中的 clip。
 * 所有编辑走 op=scene → scene_apply（Host 写队列）；确认/导出/交付走既有 task 路由。
 */
import { React, h } from '../react.js'
import { Btn, Field, Select, Range, Checkbox, Tip, fmtTime } from '../controls.js'
import { CLIP_TIPS, clipDrawState, formatValue, makeDraft, numberFromDraft } from './scene-view-helpers.js'
import { drawProjectedImage, has25DTransform } from './scene-25d.js'

export const NEED = ['api']

function clipLabel(clip) {
  return String((clip.asset && (clip.asset.alias || clip.asset.name)) || clip.assetId || clip.clipId)
}

function statusBadge(S, label, color) {
  return h('span', {
    style: { display: 'inline-flex', alignItems: 'center', padding: '2px 7px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, color, fontSize: S.fontXs, lineHeight: S.lhTight, whiteSpace: 'nowrap' },
  }, label)
}

function DraftField(props) {
  const S = props.S
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } }, [
    props.tip
      ? h(Tip, { S, text: props.tip }, h('span', { style: { ...S.hint, cursor: 'help' } }, [props.label, h('span', { key: 'i', style: { marginLeft: 3, color: S.muted }, 'aria-hidden': 'true' }, 'ⓘ')]))
      : h('span', { style: S.hint }, props.label),
    h(Field, {
      S, value: props.value, placeholder: props.placeholder || '',
      style: { width: '100%' },
      onChange: (event) => props.onChange(event.target.value),
    }),
  ])
}

function TipMark(props) {
  return h(Tip, { S: props.S, text: props.text }, h('span', { 'aria-label': props.label + ' 说明', style: { cursor: 'help', color: props.S.muted, fontSize: props.S.fontXs } }, 'ⓘ'))
}

function ClipInspector(props) {
  const S = props.S
  const clip = props.clip
  const baseline = JSON.stringify(makeDraft(clip))
  const [draft, setDraft] = React.useState(() => JSON.parse(baseline))
  React.useEffect(() => { setDraft(JSON.parse(baseline)) }, [baseline])
  const audio = clip.kind === 'audio'
  const set = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }))
  const fail = (message) => { if (props.onMessage) props.onMessage(message) }

  const apply = () => {
    try {
      let patch
      if (audio) {
        patch = {
          startFrame: numberFromDraft(draft.startFrame, 'startFrame'),
          durationFrames: numberFromDraft(draft.durationFrames, 'durationFrames'),
          ...(clip.asset && clip.asset.assetType === 'video' ? { sourceInMs: numberFromDraft(draft.inFrame, 'sourceInMs') } : { inFrame: numberFromDraft(draft.inFrame, 'inFrame') }),
          gainDb: numberFromDraft(draft.gainDb, 'gainDb'),
          loop: draft.loop === true,
        }
      } else {
        patch = {
          startFrame: numberFromDraft(draft.startFrame, 'startFrame'),
          durationFrames: numberFromDraft(draft.durationFrames, 'durationFrames'),
          inFrame: numberFromDraft(draft.inFrame, 'inFrame'),
          speed: numberFromDraft(draft.speed, 'speed'),
          loop: draft.loop,
          opacity: numberFromDraft(draft.opacity, 'opacity'),
          visible: draft.visible === true,
          locked: draft.locked === true,
          transform: {
            x: numberFromDraft(draft.x, 'x'), y: numberFromDraft(draft.y, 'y'),
            scale: numberFromDraft(draft.scale, 'scale'), rotation: numberFromDraft(draft.rotation, 'rotation'),
            z: numberFromDraft(draft.z, 'z'), rotationX: numberFromDraft(draft.rotationX, 'rotationX'),
            rotationY: numberFromDraft(draft.rotationY, 'rotationY'), perspective: numberFromDraft(draft.perspective, 'perspective'),
          },
        }
      }
      if (props.onPatch) props.onPatch(clip.clipId, patch)
    } catch (failure) {
      fail(String((failure && failure.message) || failure))
    }
  }

  const assetType = clip.asset ? clip.asset.assetType : ''
  const version = clip.version || {}
  const assetLine = clip.assetId + '@v' + clip.assetVersion + ' · ' + clipLabel(clip) + (assetType ? ' · ' + assetType : '')
  const motionFrames = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames : []
  const motionNow = clip.motion && clip.kind !== 'audio' && Number.isFinite(Number(props.frame)) ? motionFrames[Number(props.frame) - Number(clip.startFrame)] : null
  return h('div', { key: 'inspector', 'data-probe': 'scene-inspector', style: { borderLeft: S.borderWidth + ' solid ' + S.line, paddingLeft: S.space12, minWidth: 0, display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'title', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, (audio ? '♪ 音频 clip' : '视觉 clip') + ' · ' + clip.clipId),
    h('div', { key: 'asset', style: { ...S.hint, wordBreak: 'break-all' } }, assetLine),
    clip.motion ? h('div', { key: 'motion-meta', 'data-probe': 'scene-clip-motion', style: { ...S.hint, color: S.muted } }, '动作脚本 · ' + String(clip.motion.file || '').split('/').pop() + ' · ' + (Array.isArray(clip.motion.frames) ? clip.motion.frames.length : 0) + ' 帧 · 覆盖 transform/opacity') : null,
    motionNow ? h('div', { key: 'motion-now', 'data-probe': 'scene-motion-now', style: { ...S.hint, padding: 6, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, background: S.card, display: 'flex', flexDirection: 'column', gap: 2 } }, [
      h('span', { key: 'h', style: { color: S.text, fontWeight: S.weightMedium } }, '当前帧 f' + props.frame + ' 有效值'),
      h('span', { key: 'v' }, 'x ' + formatValue(motionNow.x) + ' · y ' + formatValue(motionNow.y) + ' · scale ' + formatValue(motionNow.scale)),
      h('span', { key: 'v2' }, 'rotation ' + formatValue(motionNow.rotation) + '° · opacity ' + formatValue(motionNow.opacity)),
      (motionNow.z || motionNow.rotationX || motionNow.rotationY || motionNow.perspective) ? h('span', { key: 'v3' }, 'z ' + formatValue(motionNow.z || 0) + ' · rotX ' + formatValue(motionNow.rotationX || 0) + '° · rotY ' + formatValue(motionNow.rotationY || 0) + '° · perspective ' + formatValue(motionNow.perspective === undefined ? 1200 : motionNow.perspective)) : null,
      motionFrames.length > 1 ? h('span', { key: 'r' }, '路径 f' + clip.startFrame + '→f' + (clip.startFrame + motionFrames.length - 1) + ' · scale ' + formatValue(motionFrames[0].scale) + '→' + formatValue(motionFrames[motionFrames.length - 1].scale) + ' · Canvas 上显示虚线路径') : null,
    ]) : null,
    clip.motion && clip.motion.code ? h('details', { key: 'motion-code', style: { ...S.hint } }, [
      h('summary', { key: 's', style: { cursor: 'pointer' } }, '查看动作脚本'),
      h('pre', { key: 'c', style: { margin: '4px 0 0', padding: 6, background: S.card, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, overflow: 'auto', maxHeight: 190, fontSize: S.fontXs, lineHeight: S.lhBody } }, String(clip.motion.code || '')),
    ]) : null,
    clip.problems && clip.problems.length ? h('div', { key: 'problems', style: { ...S.hint, color: S.danger } }, '⚠ ' + clip.problems.join('；')) : null,
    h('div', { key: 'time-fields', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space8 + 'px ' + S.space8 + 'px' } }, [
      h(DraftField, { S, key: 'sf', label: 'startFrame', tip: CLIP_TIPS.startFrame, value: draft.startFrame, onChange: (value) => set('startFrame', value.replace(/[^0-9-]/g, '')) }),
      h(DraftField, { S, key: 'df', label: 'durationFrames', tip: CLIP_TIPS.durationFrames, value: draft.durationFrames, onChange: (value) => set('durationFrames', value.replace(/[^0-9-]/g, '')) }),
      h(DraftField, { S, key: 'if', label: clip.asset && clip.asset.assetType === 'video' ? 'sourceInMs' : 'inFrame', tip: clip.asset && clip.asset.assetType === 'video' ? CLIP_TIPS.sourceInMs : CLIP_TIPS.inFrame, value: draft.inFrame, onChange: (value) => set('inFrame', clip.asset && clip.asset.assetType === 'video' ? value.replace(/[^0-9.-]/g, '') : value.replace(/[^0-9-]/g, '')) }),
      ...(audio
        ? [h(DraftField, { S, key: 'gain', label: 'gainDb', tip: CLIP_TIPS.gainDb, value: draft.gainDb, onChange: (value) => set('gainDb', value.replace(/[^0-9.-]/g, '')) })]
        : [h(DraftField, { S, key: 'speed', label: 'speed', tip: CLIP_TIPS.speed, value: draft.speed, onChange: (value) => set('speed', value.replace(/[^0-9.-]/g, '')) })]),
    ]),
    audio
      ? h('div', { key: 'audio-controls', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
        h('span', { key: 'll', style: { ...S.hint, display: 'inline-flex', alignItems: 'center', gap: 4 } }, ['loop', h(TipMark, { key: 'tip', S, text: CLIP_TIPS.loopAudio, label: 'loop' })]),
        h(Checkbox, { key: 'lp', S, checked: draft.loop === true, onChange: () => set('loop', !draft.loop) }, '循环播放'),
        h('div', { key: 'facts', style: S.hint }, version.durationMs ? ('素材 ' + (Number(version.durationMs) / 1000).toFixed(2) + 's · ' + Number(version.sampleRate || 0) + 'Hz · ' + Number(version.channels || 0) + 'ch') : '未读到音频时长'),
      ])
      : h('div', { key: 'visual-controls', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'transform', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space8 + 'px ' + S.space8 + 'px' } }, [
          h(DraftField, { S, key: 'x', label: 'x', tip: CLIP_TIPS.x, value: draft.x, onChange: (value) => set('x', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'y', label: 'y', tip: CLIP_TIPS.y, value: draft.y, onChange: (value) => set('y', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'scale', label: 'scale', tip: CLIP_TIPS.scale, value: draft.scale, onChange: (value) => set('scale', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'rot', label: 'rotation°', tip: CLIP_TIPS.rotation, value: draft.rotation, onChange: (value) => set('rotation', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'op', label: 'opacity (0–1)', tip: CLIP_TIPS.opacity, value: draft.opacity, onChange: (value) => set('opacity', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'z', label: 'z · 深度', tip: CLIP_TIPS.z, value: draft.z, onChange: (value) => set('z', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'rx', label: 'rotationX° · 俯仰', tip: CLIP_TIPS.rotationX, value: draft.rotationX, onChange: (value) => set('rotationX', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'ry', label: 'rotationY° · 偏航', tip: CLIP_TIPS.rotationY, value: draft.rotationY, onChange: (value) => set('rotationY', value.replace(/[^0-9.-]/g, '')) }),
          h(DraftField, { S, key: 'persp', label: 'perspective · 透视', tip: CLIP_TIPS.perspective, value: draft.perspective, onChange: (value) => set('perspective', value.replace(/[^0-9.-]/g, '')) }),
        ]),
        h('div', { key: 'loop-row', style: { display: 'flex', flexDirection: 'column', gap: 2 } }, [
          h('span', { key: 'll', style: { ...S.hint, display: 'inline-flex', alignItems: 'center', gap: 4 } }, ['loop', h(TipMark, { key: 'tip', S, text: CLIP_TIPS.loopVisual, label: 'loop' })]),
          h(Select, { S, value: draft.loop, options: [{ value: 'inherit', label: '按资产 loop' }, { value: 'loop', label: '循环' }, { value: 'once', label: '单次' }], onChange: (value) => set('loop', String(value)) }),
        ]),
        h('div', { key: 'flags', style: { display: 'flex', gap: S.space12, alignItems: 'center' } }, [
          h('span', { key: 'vis', style: { display: 'inline-flex', alignItems: 'center', gap: 3 } }, [
            h(Checkbox, { key: 'c', S, checked: draft.visible === true, onChange: () => set('visible', !draft.visible) }, '可见'),
            h(TipMark, { key: 'tip', S, text: CLIP_TIPS.visible, label: '可见' }),
          ]),
          h('span', { key: 'lock', style: { display: 'inline-flex', alignItems: 'center', gap: 3 } }, [
            h(Checkbox, { key: 'c', S, checked: draft.locked === true, onChange: () => set('locked', !draft.locked) }, '锁定'),
            h(TipMark, { key: 'tip', S, text: CLIP_TIPS.locked, label: '锁定' }),
          ]),
        ]),
      ]),
    h('div', { key: 'apply-row', style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, [
      h(Btn, { key: 'apply', variant: 'primary', disabled: props.busy, 'data-probe': 'scene-clip-apply', onClick: apply }, '应用 clip 改动'),
      h(Btn, { key: 'remove', variant: 'mini', disabled: props.busy || clip.locked === true, 'data-probe': 'scene-clip-remove', onClick: () => { if (props.onRemove) props.onRemove(clip.clipId) } }, '删除 clip'),
      !audio && props.canMoveUp ? h(Btn, { key: 'up', variant: 'mini', disabled: props.busy, 'data-probe': 'scene-clip-up', onClick: () => props.onMove(clip.clipId, 1) }, '上移一层') : null,
      !audio && props.canMoveDown ? h(Btn, { key: 'down', variant: 'mini', disabled: props.busy, 'data-probe': 'scene-clip-down', onClick: () => props.onMove(clip.clipId, -1) }, '下移一层') : null,
    ]),
  ])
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
  const lastExport = exports.length ? exports[exports.length - 1] : null
  const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null
  const exportCurrent = Boolean(lastExport && confirmed && String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === String(detail.confirm && detail.confirm.digest || ''))
  const deliveredCurrent = Boolean(exportCurrent && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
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
  React.useEffect(() => { setMessage(''); setBusy(''); setFrame(0); setPlaying(false); setSelectedId(''); setAssetToAdd(''); setDragPreview(null); dragRef.current = null }, [taskId])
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
  const onDeliver = () => post('deliver', { note: '面板交付', exportId: lastExport && lastExport.id || '' }, (response) => '已交付 ' + String(response.id || '') + ' → ' + String(response.dir || ''))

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
      key: 'insp-' + selected.clipId, S, clip: selected, busy: busy !== '', frame: safeFrame,
      onPatch: patchClip, onRemove: removeClip, onMessage: (text) => showMessage(text, 'danger'),
      canMoveUp: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) < clips.length - 1,
      canMoveDown: selected.kind !== 'audio' && clips.findIndex((clip) => clip.clipId === selected.clipId) > 0,
      onMove: moveClip,
    })
    : h('div', { key: 'no-selection', 'data-probe': 'scene-no-selection', style: { borderLeft: S.borderWidth + ' solid ' + S.line, paddingLeft: S.space12, minWidth: 0, color: S.muted, fontSize: S.fontSm, lineHeight: S.lhBody } }, '点时间轴里的 clip 选中它。右侧只显示选中 clip 的参数；没选中时不堆积字段。')

  const actionRow = h('div', { key: 'actions', style: { borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8, display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
      h(Btn, { key: 'confirm', variant: confirmed ? 'default' : 'primary', disabled: busy !== '' || confirmed, 'data-probe': 'scene-task-confirm', onClick: () => { void onConfirm() } }, busy === 'confirm' ? '确认中…' : (confirmed ? '已确认' : '确认这版')),
      h('span', { key: 'arrow1', style: S.hint }, '→'),
      h(Btn, { key: 'export', variant: 'default', disabled: busy !== '' || !confirmed, 'data-probe': 'scene-task-export', onClick: () => { void onExport() } }, busy === 'export' ? '渲染中…' : '导出 MP4 + WAV'),
      h('span', { key: 'arrow2', style: S.hint }, '→'),
      h(Btn, { key: 'deliver', variant: 'default', disabled: busy !== '' || !exportCurrent || deliveredCurrent, 'data-probe': 'scene-task-deliver', onClick: () => { void onDeliver() } }, busy === 'deliver' ? '交付中…' : (deliveredCurrent ? '已交付' : '交付')),
    ]),
    h('div', { key: 'facts', style: S.hint }, '导出：' + (lastExport ? lastExport.id + (exportCurrent ? ' · 当前有效' : ' · 已过期') + (lastExport.video ? ' · ' + lastExport.video.width + '×' + lastExport.video.height + ' ' + lastExport.video.codec + '/' + lastExport.video.audioCodec : '') : '—') + ' · 交付：' + (lastDeliver ? lastDeliver.id : '—') + (lastExport && lastExport.fileCount != null ? ' · 文件 ' + lastExport.fileCount : '')),
    message ? h('div', { key: 'msg', 'data-probe': 'scene-message', style: { ...S.hint, color: tone === 'ok' ? S.ok : tone === 'danger' ? S.danger : S.muted } }, message) : null,
  ])

  const problems = Array.isArray(scene.problems) ? scene.problems : []
  return h('div', { style: { ...S.detail, display: 'flex', flexDirection: 'column', gap: S.space12 }, 'data-probe': 'scene-task-view' }, [
    h('div', { key: 'head', style: { display: 'flex', alignItems: 'baseline', gap: S.space8, flexWrap: 'wrap' } }, [
      h('span', { key: 'title', style: { fontSize: S.fontTitle, fontWeight: S.weightMedium } }, '导演台 · ' + String(detail.title || taskId)),
      h('span', { key: 'id', style: S.hint }, taskId + ' · revision ' + sceneRevision),
      statusBadge(S, confirmed ? '已确认 ' + (decision ? decision.id : '') : (decisions.length ? '确认已过期' : '未确认'), confirmed ? S.ok : (decisions.length ? S.warn : S.muted)),
      h('span', { key: 'handoff', style: { marginLeft: 'auto' } }, h(Btn, { key: 'copy', variant: 'mini', type: 'button', 'data-probe': 'scene-handoff-copy', onClick: () => { void copyHandoff() } }, '交给智能体')),
    ]),
    h('div', { key: 'meta', style: S.hint }, '场景 ' + cw + '×' + ch + ' · ' + fps + ' fps · ' + duration + ' 帧（' + (duration / fps).toFixed(2) + 's） · 背景 ' + String(scene.background || 'transparent') + ' · ' + clips.length + ' 视觉 clip + ' + audioClips.length + ' 音频 clip' + (codeLayers.length ? ' + ' + codeLayers.length + ' 代码层' : '') + (actorClips.length ? ' + ' + actorClips.length + ' actor clip' : '') + (lipTracks.length ? ' + ' + lipTracks.length + ' 口型轨' : '') + (motionCount ? ' + ' + motionCount + ' 动作脚本' : '')),
    detail.progress && detail.progress.steps ? h('div', { key: 'steps', style: { ...S.hint, display: 'flex', gap: S.space12, flexWrap: 'wrap' } }, detail.progress.steps.map((step) => h('span', { key: step.id, style: { color: step.status === 'done' ? S.ok : step.status === 'blocked' || step.status === 'expired' ? S.warn : S.muted } }, step.label + ' · ' + step.statusLabel))) : null,
    problems.length ? h('div', { key: 'problems', 'data-probe': 'scene-problems', style: { ...S.error, marginTop: 0 } }, '引用问题：' + problems.map((item) => item.clipId + '：' + item.message).join('；')) : null,
    actorProblems.length ? h('div', { key: 'actor-problems', 'data-probe': 'scene-actor-problems', style: { ...S.error, marginTop: 0 } }, 'Actor 状态机问题：' + actorProblems.map((item) => item.actorClipId + '：' + item.message).join('；')) : null,
    codeError ? h('div', { key: 'code-error', 'data-probe': 'scene-code-error', style: { ...S.error, marginTop: 0 } }, codeError) : null,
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
        h('div', { key: 'add', 'data-probe': 'scene-add', style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
          h('span', { key: 'l', style: S.hint }, '添加 clip @ 当前帧'),
          h('div', { key: 's', style: { flex: '1 1 210px', minWidth: 160 } }, h(Select, { S, options: assetOptions, value: assetToAdd, onChange: (value) => setAssetToAdd(String(value || '')) })),
          h(Btn, { key: 'add', variant: 'mini', disabled: busy !== '' || !assetToAdd, 'data-probe': 'scene-add-clip', onClick: () => { void addClip() } }, '加进场景'),
        ]),
      ]),
      right,
    ]),
    actionRow,
  ])
}
