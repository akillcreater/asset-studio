/**
 * 导演台「素材」阶段的场景设置：画布宽高（canvas 路由）+ fps / 时长 / 背景（scene set_scene）。
 * 两段写入都只走既有接口；改完 reload 会按新 digest 自动把旧确认/导出/交付标为过期。
 */
import { React, h } from '../react.js'
import { Btn, Field } from '../controls.js'

export const NEED = ['api']

function parseIntIn(value, min, max) {
  const n = Number(value)
  return Number.isInteger(n) && n >= min && n <= max ? n : 0
}

function parseBackground(value) {
  const text = String(value || '').trim()
  if (text === 'transparent' || /^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase()
  return ''
}

export function SceneSettingsForm(props) {
  const S = props.S
  const api = props.api
  const canvas = props.canvas || { w: 512, h: 512 }
  const [w, setW] = React.useState(String(canvas.w || ''))
  const [heightValue, setHeightValue] = React.useState(String(canvas.h || ''))
  const [fpsValue, setFpsValue] = React.useState(String(props.fps || ''))
  const [durationValue, setDurationValue] = React.useState(String(props.durationFrames || ''))
  const [backgroundValue, setBackgroundValue] = React.useState(String(props.background || 'transparent'))
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [err, setErr] = React.useState('')

  React.useEffect(() => {
    setW(String(canvas.w || ''))
    setHeightValue(String(canvas.h || ''))
    setFpsValue(String(props.fps || ''))
    setDurationValue(String(props.durationFrames || ''))
    setBackgroundValue(String(props.background || 'transparent'))
  }, [canvas.w, canvas.h, props.fps, props.durationFrames, props.background])

  const nextW = parseIntIn(w, 16, 8192)
  const nextH = parseIntIn(heightValue, 16, 8192)
  const nextFps = parseIntIn(fpsValue, 1, 120)
  const nextDuration = parseIntIn(durationValue, 1, 100000)
  const nextBackground = parseBackground(backgroundValue)
  const valid = nextW > 0 && nextH > 0 && nextFps > 0 && nextDuration > 0 && Boolean(nextBackground)
  const canvasChanged = valid && (nextW !== Number(canvas.w) || nextH !== Number(canvas.h))
  const scenePatch = valid ? {
    ...(nextFps !== Number(props.fps) ? { fps: nextFps } : {}),
    ...(nextDuration !== Number(props.durationFrames) ? { durationFrames: nextDuration } : {}),
    ...(nextBackground !== String(props.background || '') ? { background: nextBackground } : {}),
  } : {}
  const sceneChanged = Object.keys(scenePatch).length > 0
  const changed = canvasChanged || sceneChanged

  const reset = () => {
    setW(String(canvas.w || ''))
    setHeightValue(String(canvas.h || ''))
    setFpsValue(String(props.fps || ''))
    setDurationValue(String(props.durationFrames || ''))
    setBackgroundValue(String(props.background || 'transparent'))
    setMsg('')
    setErr('')
  }

  const apply = async () => {
    if (!valid || !changed || busy || props.disabled) return
    setBusy(true)
    setMsg('')
    setErr('')
    if (props.onBusyChange) props.onBusyChange(true)
    try {
      if (canvasChanged) {
        const response = await api.post('canvas', { session: props.session, taskId: props.taskId, canvas: { w: nextW, h: nextH } })
        if (response && response.error) throw new Error(response.error)
      }
      if (sceneChanged) {
        const response = await api.post('scene', {
          session: props.session, taskId: props.taskId, ops: [{ op: 'set_scene', ...scenePatch }],
          expectedSceneRevision: props.sceneRevision,
        })
        if (response && response.error) throw new Error(response.error)
      }
      if (props.onReload) await props.onReload()
      setMsg('已更新场景设置；旧确认/导出会按新内容过期，请重新确认后再导出。')
    } catch (failure) {
      setErr(String((failure && failure.message) || failure))
      if (props.onReload) await props.onReload()
    } finally {
      setBusy(false)
      if (props.onBusyChange) props.onBusyChange(false)
    }
  }

  const field = (key, label, value, onChange, attrs) => h('div', { key, style: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 } }, [
    h('span', { key: 'l', style: S.type.label }, label),
    h(Field, { S, value, onChange: (event) => { onChange(event.target.value); setMsg(''); setErr('') }, ...attrs }),
  ])

  return h('div', {
    'data-probe': 'scene-settings', style: { borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8, display: 'flex', flexDirection: 'column', gap: S.space8 },
  }, [
    h('div', { key: 'title-row', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'title', style: S.type.bodyStrong }, '场景设置'),
      h('span', { key: 'hint', style: S.type.hint }, '画布 / 帧率 / 时长 / 背景'),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'reset', tone: 'quiet', size: 'sm', disabled: busy || props.disabled || !changed, onClick: reset }, '恢复'),
      h(Btn, { key: 'apply', tone: 'quiet', size: 'md', disabled: busy || props.disabled || !valid || !changed, 'data-probe': 'scene-settings-apply', onClick: () => { void apply() } }, busy ? '应用中…' : '应用设置'),
    ]),
    h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: S.space8 } }, [
      field('w', '画布宽（16–8192）', w, setW, { type: 'number', min: 16, max: 8192, 'data-probe': 'scene-setting-width', placeholder: '1920' }),
      field('h', '画布高（16–8192）', heightValue, setHeightValue, { type: 'number', min: 16, max: 8192, 'data-probe': 'scene-setting-height', placeholder: '1080' }),
      field('fps', '帧率 fps（1–120）', fpsValue, setFpsValue, { type: 'number', min: 1, max: 120, 'data-probe': 'scene-setting-fps', placeholder: '24' }),
      field('dur', '总帧数（1–100000）', durationValue, setDurationValue, { type: 'number', min: 1, max: 100000, 'data-probe': 'scene-setting-duration', placeholder: '120' }),
    ]),
    h('div', { key: 'bgrow', style: { display: 'flex', flexDirection: 'column', gap: 3 } }, [
      h('span', { key: 'l', style: S.type.label }, '背景（transparent 或 #rrggbb）'),
      h('div', { key: 'bg-line', style: { display: 'flex', alignItems: 'center', gap: 6 } }, [
        h(Field, {
          S, value: backgroundValue, 'data-probe': 'scene-setting-background', placeholder: 'transparent 或 #000000',
          onChange: (event) => { setBackgroundValue(event.target.value); setMsg(''); setErr('') }, style: { flex: '1 1 auto', minWidth: 0 },
        }),
        h('span', { key: 'swatch', title: '背景色预览', style: { width: 24, height: 24, flex: '0 0 auto', borderRadius: S.radiusSm, border: S.borderWidth + ' solid ' + S.line2, background: nextBackground === 'transparent' ? S.checkerSmall : (nextBackground || 'transparent') } }),
      ]),
    ]),
    h('div', { key: 'note', style: { ...S.type.hint, lineHeight: S.lhBody, color: S.warn } }, '改动画布或场景规格后，旧确认/导出/交付会过期；画布不缩放已有 clip，超出部分会被裁剪。'),
    !valid ? h('div', { key: 'invalid', style: { ...S.type.hint, color: S.danger } }, '画布 16–8192 整数；fps 1–120 整数；总帧数 1–100000 整数；背景仅 transparent 或 #rrggbb。') : null,
    err ? h('div', { key: 'err', style: { ...S.type.hint, color: S.danger, lineHeight: S.lhBody } }, err) : null,
    msg ? h('div', { key: 'msg', style: { ...S.type.hint, color: S.ok, lineHeight: S.lhBody } }, msg) : null,
  ].filter(Boolean))
}
