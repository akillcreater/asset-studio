/**
 * 文本查看弹窗（从 app.js 抽出）：只读内容 / 复制。
 */
import { React, h } from '../react.js'
import { getStyles } from '../tokens.js'
import { Btn, Modal } from '../controls.js'

export const NEED = ['api']

export function TextViewer(props) {
  const api = props.api
  const S = props.S || getStyles()
  const title = props.title || String(props.path || '').split(/[\\/]/).pop()
      const [state, setState] = React.useState({ loading: false, error: '', text: '', bytes: 0, truncated: false, formatted: false })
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

      if (props.open !== true) return null
      const body = state.loading
        ? h('div', { key: 'ld', style: S.hint }, '读取中…')
        : state.error !== ''
          ? h('div', { key: 'err', style: S.error }, state.error)
          : h('pre', {
            key: 'pre',
            // 滚动交给弹窗 body（外层已有滚动条），这里不再自己滚 —— 否则出现双滚动条
            style: {
              margin: 0, padding: '10px 12px',
              background: S.card, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
              fontFamily: S.fontCode, fontSize: S.fontXs, lineHeight: 1.6, color: S.text,
              whiteSpace: 'pre-wrap', wordBreak: 'break-word', tabSize: 2,
            },
          }, state.text)
      const meta = state.loading || state.error !== ''
        ? ''
        : Math.round(state.bytes / 1024) + ' KB' + (state.formatted ? ' · 已格式化' : '') + (state.truncated ? ' · 已截断到 512 KB' : '')
      const footer = [
        h(Btn, {
          key: 'cp', variant: 'primary', disabled: state.loading || state.error !== '',
          onClick: () => { if (props.onCopy) props.onCopy(state.text) },
        }, '复制内容'),
        h(Btn, { key: 'c', onClick: props.onClose }, '关闭'),
      ]
      return h(Modal, {
        open: true, S, size: 'wide',
        title: (props.title || '文件内容') + (meta ? ' · ' + meta : ''),
        onClose: props.onClose, footer,
      }, [body])
    }
