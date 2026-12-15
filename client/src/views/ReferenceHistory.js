/**
 * B-8：参考图历史版本（只读）+ 任一新旧版本并排对比。
 */
import { React, h } from '../react.js'
import { Btn, Modal, fmtTime } from '../controls.js'

export const NEED = ['Thumb']

function metaLine(v) {
  return [
    'v' + v.revision + (v.current ? ' · 当前' : ''),
    v.bytes ? Math.round(v.bytes / 1024) + ' KB' : '',
    v.addedAt ? fmtTime(v.addedAt) : '',
  ].filter(Boolean).join(' · ')
}

function ReferenceCompare(props) {
  const S = props.S
  const Thumb = props.Thumb
  const versions = [props.right, props.left].filter(Boolean)
  const side = (v, label) => h('div', { key: label + v.revision, style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } }, [
    h('div', { key: 't', style: { fontWeight: S.weightMedium, fontSize: S.fontSm } }, label + ' · v' + v.revision),
    h(Thumb, {
      S, abs: v.abs, version: v.sha256,
      style: { width: '100%', height: 240, objectFit: 'contain', borderRadius: S.radiusSm, background: S.checkerSmall, cursor: 'zoom-in' },
      onZoom: () => { if (props.onOpen) props.onOpen(v) },
    }),
    h('div', { key: 'm', style: { ...S.hint, lineHeight: S.lhBody, wordBreak: 'break-all' } }, [
      h('div', { key: 'line1' }, metaLine(v)),
      h('div', { key: 'sha', style: { fontFamily: S.fontCode } }, 'sha256 ' + String(v.sha256 || '').slice(0, 16) + '…'),
      v.sourcePath ? h('div', { key: 'src' }, '来源：' + v.sourcePath) : null,
    ].filter(Boolean)),
  ])
  return h(Modal, {
    S, open: true, size: 'detail', title: '参考图对比 · v' + props.left.revision + ' ↔ v' + props.right.revision,
    onClose: props.onClose,
  }, [
    h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space12 } }, [
      side(props.right, props.right.current ? '当前' : '版本'),
      side(props.left, props.left.current ? '当前' : '对比'),
    ]),
    h('div', { key: 'tip', style: { ...S.hint, marginTop: S.space8 } }, '点任一图可在灯箱里看大图；两个版本均读取 refs/ 原文件。'),
  ])
}

export function ReferenceHistory(props) {
  const S = props.S
  const Thumb = props.Thumb
  const history = Array.isArray(props.history) ? props.history : []
  const [compare, setCompare] = React.useState(null)
  if (history.length === 0) return null
  const current = history.find((row) => row.current) || history[0]
  return h('div', { key: 'ref-history', style: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: S.space8 } }, [
    h('div', { key: 'head', style: { fontSize: S.fontXs, fontWeight: S.weightMedium, color: S.text } }, '参考图历史 · ' + history.length + ' 个版本'),
    h('div', { key: 'row', style: { display: 'flex', gap: S.space8, flexWrap: 'wrap', alignItems: 'flex-end' } }, history.map((v) => h('div', {
      key: 'v' + v.revision, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 4, border: S.borderWidth + ' solid ' + (v.current ? S.keepAccent : S.line2), borderRadius: S.radiusSm },
    }, [
      h(Thumb, {
        key: 't', S, abs: v.abs, version: v.sha256,
        style: { width: 64, height: 64, objectFit: 'contain', background: S.checkerSmall, borderRadius: S.radiusXs, cursor: 'zoom-in' },
        onZoom: () => { if (props.onOpen) props.onOpen(v) },
      }),
      h('div', { key: 'l', style: { ...S.hint, fontSize: S.fontXs } }, 'v' + v.revision + (v.current ? ' · 当前' : '')),
      v.current ? null : h(Btn, { key: 'cmp', variant: 'mini', onClick: () => setCompare({ left: v, right: current }) }, '对比当前'),
    ]))),
    history.length === 1 ? h('div', { key: 'single', style: S.hint }, '只有 1 版；换参考图后旧版会保留在这里。') : null,
    compare ? h(ReferenceCompare, { S, Thumb, left: compare.left, right: compare.right, onOpen: props.onOpen, onClose: () => setCompare(null) }) : null,
  ].filter(Boolean))
}
