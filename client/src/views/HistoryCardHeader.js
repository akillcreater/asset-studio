/**
 * 历史轮次的卡片头：标题行（轮次/层数/耗时/保留数/对比下拉）+ 参数摘要。
 * 展开后的画布/对比仍由 TaskDetail 组装（依赖 ReviewView / StackView / chip 拖拽）。
 */
import { h } from '../react.js'
import { Icon, Select } from '../controls.js'

export function HistoryCardHeader(props) {
  const S = props.S
  const t = props.t
  const fill = props.fill
  const result = props.result
  const keeps = props.keeps || []
  const expanded = props.openLayerId === result.id
  const compareMode = props.compareMode || ''
  const prevResult = (props.layerResults || [])[props.resultIndex + 1] || null
  const params = result.params || {}
  const maxSide = Array.isArray(params.maxSide) ? Math.max.apply(null, params.maxSide) : params.maxSide

  const parts = [
    h('span', { key: 'id', style: { font: '12px ui-monospace,monospace' } }, result.id),
    h('span', { key: 'n', style: S.badge }, fill(t('layers'), { count: (result.layers || []).length })),
  ]
  if (result.kind === 'derive') {
    const title = (result.display && result.display.title) || ('派生: ' + String(result.op || ''))
    parts.push(h('span', { key: 'dv', style: { ...S.badge, color: S.keepAccent, fontWeight: S.weightMedium } }, title))
  }
  if (result.elapsedMs) parts.push(h('span', { key: 'e', style: S.hint }, fill(t('sec'), { sec: Math.round(result.elapsedMs / 1000) })))
  if (params.steps !== undefined) parts.push(h('span', { key: 'st', style: S.hint }, params.steps + ' 步'))
  if (maxSide !== undefined) parts.push(h('span', { key: 'sz', style: S.hint }, '长边 ' + maxSide))

  const roundKeeps = keeps.filter((item) => item.resultId === result.id).length
  const otherRounds = keeps.filter((item) => item.resultId !== result.id)
  if (roundKeeps > 0) parts.push(h('span', { key: 'kp', style: { color: S.keepAccent, fontSize: S.fontXs, fontWeight: S.weightMedium } }, '保留 ' + roundKeeps))
  else if (otherRounds.length > 0) {
    parts.push(h('span', { key: 'kp', style: { ...S.hint, color: S.muted } },
      '未保留（保留在 ' + Array.from(new Set(otherRounds.map((item) => item.resultId))).join('、') + '）'))
  }

  if (expanded) {
    const cmpOptions = [{ value: '', label: '对比…' }]
    if (keeps.length > 0) cmpOptions.push({ value: 'stack', label: '对比层栈（' + keeps.length + ' 层）' })
    if (prevResult) cmpOptions.push({ value: 'prev', label: '对比上一轮（' + prevResult.id + '）' })
    if (cmpOptions.length > 1) {
      parts.push(h('div', {
        key: 'cmp',
        'data-probe': 'compare-select',
        style: { marginLeft: 'auto', minWidth: 150 },
        onClick: (event) => event.stopPropagation(),
        onMouseDown: (event) => event.stopPropagation(),
        onPointerDown: (event) => event.stopPropagation(),
      }, h(Select, {
        S, options: cmpOptions, value: compareMode,
        onChange: (value) => {
          if (props.onCompare) props.onCompare(value)
          if (props.mark) props.mark('compare', result.id + ' -> ' + (value || 'off'))
        },
      })))
    }
  }

  parts.push(h('span', {
    key: 'tg',
    style: { ...S.hint, marginLeft: expanded ? 6 : 'auto', color: S.muted, display: 'inline-flex', alignItems: 'center', gap: 4 },
  }, expanded ? '收起' : '展开', h(Icon, { key: 'i', S, name: expanded ? 'up' : 'down', size: 13, strokeWidth: 1.8 })))

  const line = h('div', {
    key: 'line',
    style: { ...S.resultLine, cursor: 'pointer', borderTop: 'none', paddingBottom: 2 },
    title: expanded ? '收起' : '展开图层与画布',
    onClick: () => {
      if (expanded) {
        if (props.onCompare) props.onCompare('')
        if (props.onToggle) props.onToggle('__none__')
      } else if (props.onToggle) {
        props.onToggle(result.id)
      }
    },
  }, parts)

  const detailBits = [
    result.engine || 'Qwen-Image-Layered',
    (params.layers === undefined ? '?' : params.layers) + ' 层',
    (params.steps === undefined ? '?' : params.steps) + ' 步',
    '长边 ' + (maxSide === undefined ? '?' : maxSide),
  ]
  if (params.seed !== undefined) detailBits.push('seed ' + params.seed)
  const shown = result.display
  const detailLine = shown && Array.isArray(shown.rows) && shown.rows.length
    ? h('div', {
      key: 'det',
      style: { ...S.hint, marginTop: 2, paddingLeft: 2, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
    }, [shown.title ? h('span', { key: 't', style: { color: S.text, fontWeight: S.weightMedium } }, shown.title) : null]
      .concat(shown.rows.map((row, rowIndex) => h('span', { key: 'r' + rowIndex }, props.displayRowText ? props.displayRowText(S, row) : String(row))))
      .filter(Boolean))
    : h('div', { key: 'det', style: { ...S.hint, marginTop: 2, paddingLeft: 2 } },
      '环境与参数：' + detailBits.join(' · ') + (params.prompt ? ' · 提示：' + params.prompt : ''))

  return [line, detailLine]
}
