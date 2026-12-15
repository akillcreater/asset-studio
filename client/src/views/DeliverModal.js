/**
 * 交付详情弹窗：摘要 → 交付信息 → 文件 → 封面 → 确认记录 → 底部动作。
 * 规范见 docs/ui/deliver-detail.md。
 */
import { React, h } from '../react.js'
import { getStyles } from '../tokens.js'
import { ROUTE } from '../log.js'
import { Btn, Modal, fmtTime } from '../controls.js'

export const NEED = ['Thumb', 'api']

const REVIEW_LABEL = { pending: '待确认', approved: '已确认', done: '已确认', rejected: '未通过' }

function bytesText(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
  return (n / 1024 / 1024).toFixed(2) + ' MB'
}

export function DeliverModal(props) {
  const Thumb = props.Thumb
  const api = props.api
  const S = props.S || getStyles()
  const [state, setState] = React.useState({ loading: false, error: '', doc: null, files: [], dirAbs: '', previewAbs: '' })
  React.useEffect(() => {
    if (props.open !== true) return undefined
    let live = true
    setState((current) => ({ ...current, loading: true, error: '' }))
    void fetch(ROUTE + '?op=deliverinfo&session=' + encodeURIComponent(props.session || '') + '&taskId=' + encodeURIComponent(props.taskId || '') + (props.deliverId ? '&deliverId=' + encodeURIComponent(props.deliverId) : ''), { cache: 'no-store' })
      .then((response) => response.json())
      .then((body) => {
        if (!live) return
        if (body.error) { setState({ loading: false, error: String(body.error), doc: null, files: [], dirAbs: '', previewAbs: '' }); return }
        setState({ loading: false, error: '', doc: body.doc, files: body.files || [], dirAbs: body.dirAbs || '', previewAbs: body.previewAbs || '' })
      })
      .catch((failure) => { if (live) setState((current) => ({ ...current, loading: false, error: String((failure && failure.message) || failure) })) })
    return () => { live = false }
  }, [props.open, props.session, props.taskId, props.deliverId])

  if (props.open !== true) return null
  const doc = state.doc
  const totalBytes = state.files.reduce((sum, item) => sum + (Number(item.bytes) || 0), 0)
  const section = (key, title, children) => h('div', { key, style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 't', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, title),
    ...children,
  ])
  const row = (key, label, value) => h('div', { key, style: { display: 'flex', gap: S.space12, padding: '3px 0', fontSize: S.fontSm } }, [
    h('span', { key: 'l', style: { color: S.muted, minWidth: 72, flex: '0 0 auto' } }, label),
    h('span', { key: 'v', style: { color: S.text, wordBreak: 'break-all' } }, String(value || '—')),
  ])

  const body = []
  if (state.loading) body.push(h('div', { key: 'loading', style: S.hint }, '读取交付单…'))
  if (state.error !== '') body.push(h('div', { key: 'error', style: S.error }, state.error))
  if (doc) {
    body.push(h('div', { key: 'summary', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, [
      h('div', { key: 'title', style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
        h('span', { key: 'badge', style: { padding: '2px 7px', border: S.borderWidth + ' solid ' + S.ok, borderRadius: 999, color: S.ok, fontSize: S.fontXs, lineHeight: S.lhTight } }, '已交付'),
        h('span', { key: 'name', style: { fontSize: S.fontMd, fontWeight: S.weightMedium, color: S.text } }, doc.task + ' · ' + (doc.title || '')),
      ]),
      h('div', { key: 'meta', style: S.hint }, '引用导出 ' + (doc.exportId || '—') + ' · ' + state.files.length + ' 个文件 · ' + bytesText(totalBytes)),
    ]))
    body.push(h('div', { key: 'divider1', style: { height: S.borderWidth, background: S.line } }))
    body.push(section('info', '交付信息', [
      h('div', { key: 'card', style: { background: S.card, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: '8px 10px' } }, [
        row('t', '任务', doc.task + ' · ' + (doc.title || '')),
        row('e', '引用导出', doc.exportId),
        row('d', '交付人', (doc.deliveredBy || '—') + ' · ' + fmtTime(doc.at)),
        doc.note ? row('n', '备注', doc.note) : null,
        h('div', { key: 'k', style: { display: 'flex', gap: S.space12, padding: '3px 0', fontSize: S.fontSm } }, [
          h('span', { key: 'l', style: { color: S.muted, minWidth: 72, flex: '0 0 auto' } }, '保留清单'),
          h('span', { key: 'v', style: { color: S.text, wordBreak: 'break-all' } }, (doc.keeps || []).length ? doc.keeps.map((item) => item.resultId + '#' + item.index).join('、') : '（空）'),
        ]),
      ].filter(Boolean)),
    ]))
    body.push(h('div', { key: 'divider2', style: { height: S.borderWidth, background: S.line } }))
    body.push(section('files', '交付文件（' + state.files.length + '）', [
      h('div', { key: 'list', style: { maxHeight: 240, overflow: 'auto' } }, state.files.length === 0
        ? h('div', { style: S.hint }, '交付目录里没有文件')
        : state.files.map((item) => {
          const textFile = /\.(json|md|txt|ya?ml|csv)$/i.test(item.path)
          return h('div', {
            key: item.path,
            style: { display: 'flex', gap: S.space8, alignItems: 'center', fontSize: S.fontSm, padding: '5px 0', borderTop: S.borderWidth + ' solid ' + S.line },
          }, [
            h('span', {
              key: 'p',
              title: textFile ? '点击查看内容' : item.path,
              style: { flex: '1 1 auto', minWidth: 0, wordBreak: 'break-all', fontFamily: S.fontCode, fontSize: S.fontXs, color: textFile ? S.keepAccent : S.text, cursor: textFile ? 'pointer' : 'default', textDecoration: textFile ? 'underline' : 'none' },
              onClick: () => { if (textFile && props.onView) props.onView(item.abs, item.path.split('/').slice(-2).join('/')) },
            }, item.path.split('/').slice(-2).join('/')),
            h('span', { key: 's', style: { ...S.hint, flex: '0 0 auto', fontFamily: S.fontCode } }, (item.sha256 || '').slice(0, 10)),
            h('span', { key: 'b', style: { ...S.hint, flex: '0 0 64px', textAlign: 'right' } }, bytesText(item.bytes)),
            /\.png$/i.test(item.path) ? h(Btn, { key: 'o', variant: 'mini', onClick: () => { void api.post('osopen', { path: item.abs, mode: 'editor' }) } }, '打开') : null,
          ])
        })),
    ]))
    body.push(h('div', { key: 'divider3', style: { height: S.borderWidth, background: S.line } }))
    body.push(section('preview', '交付封面', [
      state.previewAbs
        ? h('div', { key: 'pv', style: { display: 'flex', gap: S.space12, alignItems: 'flex-start' } }, [
          h(Thumb, { key: 't', abs: state.previewAbs, S, style: { width: 120, height: 120, objectFit: 'contain', borderRadius: S.radiusSm, background: S.checkerSmall, flex: '0 0 120px' }, onZoom: (url) => { if (props.onZoom) props.onZoom(url) } }),
          h('div', { key: 'i', style: { ...S.hint, lineHeight: S.lhBody } }, 'preview.png（透明合成）'),
        ])
        : h('div', { key: 'none', style: S.hint }, '没有交付封面'),
    ]))
    const confirmation = doc.confirmation && typeof doc.confirmation === 'object' ? doc.confirmation : null
    if (confirmation) {
      body.push(h('div', { key: 'divider4', style: { height: S.borderWidth, background: S.line } }))
      body.push(section('confirm', '确认记录', [
        h('div', { key: 'c', style: { ...S.hint, lineHeight: S.lhBody } },
          String(confirmation.decisionId || '—') + ' · ' + String(confirmation.by || '—')
          + (confirmation.at ? ' · ' + fmtTime(confirmation.at) : '')
          + (confirmation.note ? '：' + String(confirmation.note) : '')),
        h('div', { key: 'dg', style: { ...S.hint, fontFamily: S.fontCode, wordBreak: 'break-all' } },
          'digest ' + String(confirmation.digest || '').slice(0, 24) + '…'),
      ]))
    } else {
      // 旧交付单兼容：早期 deliver.json 里只有 review[]。
      const reviews = (Array.isArray(doc.review) ? doc.review : [])
      if (reviews.length > 0) {
      body.push(h('div', { key: 'divider4', style: { height: S.borderWidth, background: S.line } }))
      body.push(section('review', '确认记录', [
        h('div', { key: 'list', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, reviews.map((item) => {
          const status = REVIEW_LABEL[item.status] || item.status
          const who = item.decidedBy || ''
          return h('div', { key: item.resultId, style: { ...S.hint, lineHeight: S.lhBody } },
            item.resultId + ' · ' + status + (who ? ' · ' + who : '') + (item.note ? '：' + item.note : ''))
        })),
      ]))
      }
    }
  }

  const footer = [
    h(Btn, {
      key: 'cp', variant: 'default', disabled: !doc,
      onClick: () => { if (props.onCopy && doc) props.onCopy('交付 ' + doc.task + '（' + doc.exportId + '）：' + state.dirAbs + '，共 ' + state.files.length + ' 个文件') },
    }, '复制交付说明'),
    h(Btn, {
      key: 'f', variant: 'primary', disabled: !state.dirAbs,
      onClick: () => { if (state.dirAbs) void api.post('osopen', { path: state.dirAbs, mode: 'folder' }) },
    }, '打开目录'),
  ]
  return h(Modal, { open: true, S, size: 'detail', title: '交付详情', onClose: props.onClose, footer }, body)
}
