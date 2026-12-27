/**
 * 文本查看弹窗（从 app.js 抽出）：只读内容 / 复制。
 * JS 源码可切换「格式化显示 / 显示原始」——格式化只发生在显示层，不写原文件。
 */
import { React, h } from '../react.js'
import { getStyles } from '../tokens.js'
import { Btn, Modal } from '../controls.js'
import { formatJavaScriptPreview, isJavaScriptPreviewPath } from './code-format.js'

export const NEED = ['api']

export function TextViewer(props) {
  const api = props.api
  const S = props.S || getStyles()
  const title = props.title || String(props.path || '').split(/[\\/]/).pop()
  const [state, setState] = React.useState({ loading: false, error: '', text: '', bytes: 0, truncated: false, formatted: false })
  const [pretty, setPretty] = React.useState({ status: 'idle', text: '', error: '' })
  const [showFormatted, setShowFormatted] = React.useState(true)
  const isCode = isJavaScriptPreviewPath(props.path)

  React.useEffect(() => {
    if (props.open !== true) return undefined
    let live = true
    setState((current) => ({ ...current, loading: true, error: '' }))
    void api.textfile(props.path || '')
      .then((body) => {
        if (!live) return
        if (body.error) { setState({ loading: false, error: String(body.error), text: '', bytes: 0, truncated: false, formatted: false }); return }
        setState({ loading: false, error: '', text: body.text || '', bytes: body.bytes || 0, truncated: body.truncated === true, formatted: body.formatted === true })
      })
      .catch((failure) => { if (live) setState((current) => ({ ...current, loading: false, error: String((failure && failure.message) || failure) })) })
    return () => { live = false }
  }, [props.open, props.path])

  React.useEffect(() => { setShowFormatted(true) }, [props.path])

  React.useEffect(() => {
    if (props.open !== true || !isCode) { setPretty({ status: 'idle', text: '', error: '' }); return undefined }
    if (state.loading || state.error !== '') return undefined
    let live = true
    setPretty({ status: 'loading', text: state.text, error: '' })
    void formatJavaScriptPreview(state.text).then((result) => {
      if (!live) return
      setPretty({ status: result.ok ? 'ready' : 'error', text: result.ok ? result.text : state.text, error: result.ok ? '' : String(result.error || '') })
    })
    return () => { live = false }
  }, [props.open, props.path, state.loading, state.error, state.text, isCode])

  if (props.open !== true) return null
  const formatting = isCode && showFormatted && pretty.status === 'ready'
  const displayText = formatting ? pretty.text : state.text
  const body = state.loading
    ? h('div', { key: 'ld', style: S.type.hint }, '读取中…')
    : state.error !== ''
      ? h('div', { key: 'err', style: S.error }, state.error)
      : h('pre', {
        key: 'pre',
        // 滚动交给弹窗 body（外层已有滚动条），这里不再自己滚 —— 否则出现双滚动条
        style: {
          margin: 0, padding: '10px 12px',
          background: S.card, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
          ...S.type.code, lineHeight: 1.6, color: S.text,
          whiteSpace: 'pre-wrap', wordBreak: 'break-word', tabSize: 2,
        },
      }, displayText)
  const meta = state.loading || state.error !== ''
    ? ''
    : Math.round(state.bytes / 1024) + ' KB' + (state.formatted ? ' · 已格式化' : '') + (state.truncated ? ' · 已截断到 512 KB' : '')
      + (isCode && pretty.status === 'loading' ? ' · 格式化中…' : '')
      + (formatting ? ' · 格式化显示（原文件未改）' : (isCode && showFormatted && pretty.status === 'error' ? ' · 格式化失败，显示原文' : ''))
  const formatNote = isCode && showFormatted && pretty.status === 'error'
    ? h('div', { key: 'fmt-err', style: { ...S.type.hint, color: S.warn, marginBottom: 8, wordBreak: 'break-word' } }, '格式化失败，显示原文：' + String(pretty.error || '').slice(0, 600))
    : null
  const formatToggle = isCode && !state.loading && state.error === '' && pretty.status === 'ready'
    ? h(Btn, { key: 'fmt', tone: 'quiet', size: 'sm', 'data-probe': 'text-viewer-format-toggle', onClick: () => setShowFormatted(!showFormatted) }, showFormatted ? '显示原始' : '格式化显示')
    : null
  const footer = [
    ...(formatToggle ? [formatToggle] : []),
    h(Btn, {
      key: 'cp', tone: 'primary', size: 'md', disabled: state.loading || state.error !== '',
      onClick: () => { if (props.onCopy) props.onCopy(displayText) },
    }, '复制内容'),
    h(Btn, { key: 'c', tone: 'quiet', size: 'md', onClick: props.onClose }, '关闭'),
  ]
  return h(Modal, {
    open: true, S, size: 'wide',
    title: (props.title || '文件内容') + (meta ? ' · ' + meta : ''),
    onClose: props.onClose, footer,
  }, formatNote ? [formatNote, body] : [body])
}
