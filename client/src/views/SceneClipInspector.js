/**
 * 导演台 clip 检查器（从 SceneTaskView 抽出）：时间/变换/循环/删除，改完点「应用 clip 改动」。
 */
import { React, h } from '../react.js'
import { Btn, Field, Select, Checkbox, Tip } from '../controls.js'
import { CLIP_TIPS, formatValue, makeDraft, numberFromDraft } from './scene-view-helpers.js'
import { formatSeconds, frameToSeconds } from '../../../lib/domain/scene-time.js'

export function clipLabel(clip) {
  return String((clip.asset && (clip.asset.alias || clip.asset.name)) || clip.assetId || clip.clipId)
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

export function ClipInspector(props) {
  const S = props.S
  const clip = props.clip
  const baseline = JSON.stringify(makeDraft(clip))
  const [draft, setDraft] = React.useState(() => JSON.parse(baseline))
  React.useEffect(() => { setDraft(JSON.parse(baseline)) }, [baseline])
  const audio = clip.kind === 'audio'
  const inspectorFps = Math.max(1, Number(props.fps) || 24)
  const draftStartSec = frameToSeconds(draft.startFrame, inspectorFps)
  const draftDurationSec = frameToSeconds(draft.durationFrames, inspectorFps)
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
    h('div', { key: 'time-sec', 'data-probe': 'scene-time-sec', style: S.hint },
      '按秒：' + formatSeconds(draftStartSec) + 's → ' + formatSeconds(draftStartSec + draftDurationSec) + 's（' + formatSeconds(draftDurationSec) + 's，' + inspectorFps + 'fps）'),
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
