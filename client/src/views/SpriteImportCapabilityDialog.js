/**
 * B-36：用工作区已注册的 sprite-import 能力导入精灵（GIF / Aseprite / spritesheet 等）。
 * 能力负责格式转换，插件只负责选择能力、传参、调既有 runner 并选中导入的精灵。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal, Select } from '../controls.js'
import { getDirectoryPicker } from '../dir-picker.js'

export const NEED = ['api']

export function SpriteImportCapabilityDialog(props) {
  const S = props.S
  const api = props.api
  const caps = Array.isArray(props.capabilities) ? props.capabilities : []
  const open = props.open === true
  const [capability, setCapability] = React.useState('')
  const [input, setInput] = React.useState('')
  const [paramsText, setParamsText] = React.useState('{}')
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const active = caps.find((entry) => entry.name === capability) || caps[0] || null
  const hint = active && active.paramsHint && typeof active.paramsHint === 'object' ? active.paramsHint : {}

  React.useEffect(() => {
    if (!open) return
    setCapability(caps[0] ? caps[0].name : '')
    setInput('')
    setParamsText('{}')
    setMessage('')
  }, [open])

  const chooseInput = async () => {
    const picker = getDirectoryPicker()
    if (typeof picker !== 'function') {
      setMessage('当前环境没有原生目录选择器；可在上方直接输入目录或文件的绝对路径。')
      return
    }
    try {
      const picked = await picker()
      if (picked) setInput(String(picked))
    } catch (failure) {
      setMessage(String((failure && failure.message) || failure))
    }
  }

  const submit = async () => {
    if (busy || !active) return
    if (input.trim() === '') { setMessage('先填输入目录或文件的绝对路径'); return }
    let params = {}
    if (paramsText.trim() !== '') {
      try { params = JSON.parse(paramsText) } catch (failure) { setMessage('参数不是合法 JSON：' + String((failure && failure.message) || failure)); return }
    }
    if (!params || typeof params !== 'object' || Array.isArray(params)) { setMessage('参数必须是 JSON 对象（可留空 = {}）'); return }
    setBusy(true)
    setMessage('')
    try {
      const body = await api.post('asset', { session: props.session, action: 'spriteimportcap', capability: active.name, input: input.trim(), params })
      if (body && body.error) throw new Error(body.error)
      const outputs = (body && body.record && body.record.outputs) || []
      setMessage('已通过 ' + active.name + ' 导入 ' + String(outputs.length) + ' 个精灵输出' + (outputs.length ? '：' + outputs.map((row) => row.assetId + '@v' + row.version).join('、') : ''))
      if (typeof props.onImported === 'function') await props.onImported(body)
    } catch (failure) {
      setMessage(String((failure && failure.message) || failure))
    } finally {
      setBusy(false)
    }
  }

  const body = [
    !active
      ? h('div', { key: 'none', 'data-probe': 'sprite-import-capability-none', style: { ...S.type.hint, lineHeight: S.lhBody } }, '当前工作区还没有注册 sprite-import 能力。先让智能体调用 assets_capability({action:"register", kind:"sprite-import", …}) 注册能力脚本；已有的「导入规范精灵包…」仍可用。')
      : h('div', { key: 'form', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'cap-l', style: S.type.label }, '导入能力'),
        h('div', { key: 'cap-w', 'data-probe': 'sprite-import-capability-select-wrap' }, h(Select, {
          S, value: active.name, options: caps.map((entry) => ({ value: entry.name, label: String(entry.label || entry.name) })),
          onChange: (value) => setCapability(String(value || '')),
        })),
        h('div', { key: 'cap-meta', style: S.type.hint }, active.name + ' · ' + String(active.scope || 'workspace') + (active.scriptName ? ' · ' + active.scriptName : '')),
        h('div', { key: 'input-l', style: S.type.label }, '输入目录或文件'),
        h('div', { key: 'input-row', style: { display: 'flex', gap: 6, alignItems: 'center' } }, [
          h(Field, { key: 'i', S, value: input, placeholder: '输入文件或目录的绝对路径；GIF / Aseprite / 精灵表等由能力脚本转换', onChange: (event) => setInput(event.target.value), style: { flex: '1 1 auto' }, 'data-probe': 'sprite-import-capability-input' }),
          h(Btn, { key: 'pick', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'sprite-import-capability-pick', onClick: () => { void chooseInput() } }, '选目录…'),
        ]),
        h('div', { key: 'hint-l', style: S.type.label }, 'paramsHint'),
        Object.keys(hint).length
          ? h('div', { key: 'hint', 'data-probe': 'sprite-import-capability-hint', style: { ...S.type.hint, maxHeight: 130, overflow: 'auto', padding: 8, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, whiteSpace: 'pre-wrap', fontFamily: S.fontCode } }, Object.entries(hint).map(([key, value]) => key + '：' + (typeof value === 'string' ? value : JSON.stringify(value))).join('\n'))
          : h('div', { key: 'hint-none', style: S.type.hint }, '这个能力没有 paramsHint；params 可留空。'),
        h('div', { key: 'params-l', style: S.type.label }, '参数（JSON 对象，可留空）'),
        h(Field, { key: 'params', S, as: 'textarea', rows: 5, value: paramsText, placeholder: '{}', onChange: (event) => setParamsText(event.target.value), style: { width: '100%', fontFamily: S.fontCode }, 'data-probe': 'sprite-import-capability-params' }),
        h('div', { key: 'note', style: S.type.hint }, '只走已注册能力脚本；插件会校验它产出的规范精灵包。不会改已有的「导入规范精灵包…」入口。'),
      ]),
    message !== '' ? h('div', { key: 'msg', 'data-probe': 'sprite-import-capability-message', style: { ...S.warnLine, marginTop: S.space8 } }, message) : null,
  ]
  const footer = [
    h(Btn, { key: 'close', tone: 'quiet', size: 'md', disabled: busy, onClick: props.onClose }, '取消'),
    active ? h(Btn, { key: 'run', tone: 'primary', size: 'md', disabled: busy, 'data-probe': 'sprite-import-capability-run', onClick: () => { void submit() } }, busy ? '导入中…' : '用能力导入并选中') : null,
  ]
  return h(Modal, { S, open, size: 'standard', title: '用已注册的 sprite-import 能力导入精灵', onClose: props.onClose, footer }, [
    h('div', { key: 'body', 'data-probe': 'sprite-import-capability-dialog', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, body),
  ])
}
