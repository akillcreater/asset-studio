/**
 * 调整任务画布：创建后可改；层坐标不自动缩放；旧确认/导出失效。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal } from '../controls.js'

export const NEED = ['api']

function parseSize(value) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) && n >= 16 && n <= 8192 ? n : 0
}

export function CanvasDialog(props) {
  const S = props.S
  const api = props.api
  const canvas = props.canvas || { w: 512, h: 512 }
  const keeps = props.keeps || []
  const [w, setW] = React.useState(String(canvas.w || 512))
  const [heightValue, setHeightValue] = React.useState(String(canvas.h || 512))
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')

  const nextW = parseSize(w)
  const nextH = parseSize(heightValue)
  const valid = nextW > 0 && nextH > 0
  const changed = valid && (nextW !== Number(canvas.w) || nextH !== Number(canvas.h))
  const outside = valid ? keeps.filter((item) => {
    const box = item.bbox
    return box && (Number(box.x) + Number(box.w) > nextW || Number(box.y) + Number(box.h) > nextH)
  }).length : 0

  const preset = (label, ww, hh) => h(Btn, {
    key: label, tone: 'quiet', size: 'sm', onClick: () => { setW(String(ww)); setHeightValue(String(hh)); setMsg('') },
  }, label)

  const apply = async () => {
    if (!valid || !changed || busy || props.running) return
    setBusy(true)
    setMsg('')
    try {
      const body = await api.post('canvas', { session: props.session, taskId: props.taskId, canvas: { w: nextW, h: nextH } })
      if (body && body.error) throw new Error(body.error)
      if (props.onSaved) props.onSaved(body)
      if (props.onClose) props.onClose()
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  return h(Modal, {
    S, open: true, size: 'standard', title: '调整画布', onClose: props.onClose,
    footer: [
      h(Btn, { key: 'apply', tone: 'primary', size: 'md', disabled: busy || !valid || !changed || props.running === true, onClick: () => { void apply() } }, busy ? '应用中…' : '应用'),
    ],
  }, [
    h('div', { key: 'tip', style: { ...S.type.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
      '画布当前 ' + canvas.w + '×' + canvas.h + '。只改导出边界，不改变层的像素坐标和文件。'),
    props.running ? h('div', { key: 'running', style: S.warnLine }, '当前阶段运行中，暂时不能调整画布。') : null,
    h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space8 + 'px ' + S.space12 + 'px' } }, [
      h('label', { key: 'w', style: { display: 'block' } }, [
        h('div', { key: 'l', style: { ...S.type.label, marginBottom: 4 } }, '宽（16–8192）'),
        h(Field, { S, type: 'number', min: 16, max: 8192, value: w, onChange: (event) => { setW(event.target.value); setMsg('') }, style: { width: '100%' } }),
      ]),
      h('label', { key: 'h', style: { display: 'block' } }, [
        h('div', { key: 'l', style: { ...S.type.label, marginBottom: 4 } }, '高（16–8192）'),
        h(Field, { S, type: 'number', min: 16, max: 8192, value: heightValue, onChange: (event) => { setHeightValue(event.target.value); setMsg('') }, style: { width: '100%' } }),
      ]),
    ]),
    h('div', { key: 'presets', style: { display: 'flex', alignItems: 'center', gap: S.space6, flexWrap: 'wrap', marginTop: S.space8 } }, [
      h('span', { key: 'l', style: S.type.label }, '比例'),
      preset('1:1', nextW || 512, valid ? nextW : 512),
      preset('4:3', nextW || 512, Math.max(16, Math.round((nextW || 512) * 3 / 4))),
      preset('16:9', nextW || 512, Math.max(16, Math.round((nextW || 512) * 9 / 16))),
    ]),
    h('div', { key: 'impact', style: { ...S.warnLine, marginTop: S.space8, lineHeight: S.lhBody } }, [
      h('div', { key: 'a' }, '改画布会让当前确认和旧导出失效，需要重新确认再导出；已有交付保持历史。'),
      outside > 0 ? h('div', { key: 'b' }, '有 ' + outside + ' 个保留层超出新画布，导出时会被裁剪。') : null,
    ]),
    !valid ? h('div', { key: 'invalid', style: { ...S.type.hint, color: S.danger, marginTop: S.space6 } }, '宽高必须为 16–8192 的整数。') : null,
    !changed && valid ? h('div', { key: 'same', style: { ...S.type.hint, marginTop: S.space6 } }, '画布尺寸未变化。') : null,
    msg !== '' ? h('div', { key: 'msg', style: { ...S.error, marginTop: S.space8 } }, msg) : null,
  ])
}
