/**
 * 导出段（从 TaskDetail 抽出）：摘要 / 格式 / 导出按钮 / 历史产物。
 * 受控组件：状态与动作仍在 TaskDetail；fileRow 由外层传入（含查看/跳转副作用）。
 */
import { h } from '../react.js'
import { Btn, Checkbox, Icon } from '../controls.js'

export function ExportSection(props) {
  const S = props.S
  const t = props.t
  const fill = props.fill
  const results = props.results || []
  const keeps = props.keeps || []
  const keepsTotal = props.keepsTotal || 0
  const fileRow = props.fileRow

  const blocks = results.map((result) => {
    const expanded = props.openExportId === result.id
    const files = (result.files || []).filter((item) => item.abs)
    const layerFiles = files.filter((item) => /\/layers\//.test(item.path))
    const maskFiles = files.filter((item) => /\/masks\//.test(item.path))
    const otherFiles = files.filter((item) => !/\/layers\//.test(item.path) && !/\/masks\//.test(item.path))
    const lineParts = [
      h('span', { key: 'id', style: { font: '12px ui-monospace,monospace' } }, result.id),
      h('span', { key: 'n', style: S.badge }, fill(t('files'), { count: files.length })),
      h('span', { key: 'f', style: { ...S.badge, color: result.formats === 'png' ? S.text : S.keepAccent, fontWeight: S.weightMedium } },
        result.formats === 'png' ? '仅图层' : result.formats === 'atlas' ? '仅图集' : '图层 + 图集'),
    ]
    const sources = result.sources || []
    if (sources.length > 0) lineParts.push(h('span', { key: 's', style: S.hint }, '来自 ' + sources.map((item) => item.resultId + '#' + item.indices.join(',')).join(' + ')))
    const line = h('div', {
      key: 'line',
      style: { ...S.resultLine, cursor: 'pointer', borderTop: 'none', paddingBottom: 2 },
      title: expanded ? '收起' : '展开文件列表',
      onClick: () => { if (props.onToggleExport) props.onToggleExport(expanded ? '__none__' : result.id) },
    }, lineParts.concat([
      h('span', { key: 'tg', style: { ...S.hint, marginLeft: 'auto', color: S.muted, display: 'inline-flex', alignItems: 'center', gap: 4 } },
        expanded ? '收起' : '展开', h(Icon, { key: 'i', S, name: expanded ? 'up' : 'down', size: 13, strokeWidth: 1.8 })),
    ]))
    const layerBlock = layerFiles.length
      ? h('div', { key: 'lay' }, [
        h('div', { key: 'h', style: { ...S.hint, color: S.text, marginBottom: 2 } }, '图层（' + layerFiles.length + '）'),
        ...layerFiles.map(fileRow),
      ])
      : null
    const maskBlock = maskFiles.length
      ? h('div', { key: 'mk', style: { marginTop: 6 } }, [
        h('div', { key: 'h', style: { ...S.hint, color: S.text, marginBottom: 2 } }, '遮罩（' + maskFiles.length + '，单通道 alpha）'),
        ...maskFiles.map(fileRow),
      ])
      : null
    const otherBlock = otherFiles.length
      ? h('div', { key: 'ot', style: { marginTop: 6 } }, [
        h('div', { key: 'h', style: { ...S.hint, color: S.text, marginBottom: 2 } }, '其他（' + otherFiles.length + '）'),
        ...otherFiles.map(fileRow),
      ])
      : null
    const cardStyle = {
      background: S.card,
      border: S.borderWidth + ' solid ' + (expanded ? S.line3 : S.line2),
      borderLeft: expanded ? S.railW + ' solid ' + S.keepAccent : S.borderWidth + ' solid ' + S.line2,
      borderRadius: S.radiusMd,
      padding: expanded ? '8px 10px 8px 7px' : '8px 10px',
      marginBottom: 6,
    }
    return h('div', { key: result.id, style: cardStyle }, [line].concat(expanded ? [layerBlock, maskBlock, otherBlock].filter(Boolean) : []))
  })

  const latest = results.length ? results[results.length - 1] : null
  const staleLine = latest && latest.stackStale
    ? h('div', { key: 'stale', style: { ...S.warnLine, marginTop: 6 } }, '导出包已过期：导出之后层栈或层文件变过，请重新导出再交付')
    : null

  const summary = h('div', { key: 'sum', style: S.hint },
    keepsTotal > 0
      ? '将导出 ' + keepsTotal + ' 项（来自 ' + Array.from(new Set(keeps.map((item) => item.resultId))).join('、') + '）：' + keeps.map((item) => item.resultId + '#' + item.index).join('、')
      : '还没有保留层：先在「拆层」勾选，再在层栈卡片底部「确认这版」')

  const canExport = props.confirmedNow === true && (props.formatPng || props.formatAtlas)
  const exportBtn = h(Btn, {
    key: 'exp', type: 'button',
    title: canExport ? '按当前层栈导出' : (props.confirmedNow ? '至少勾一项导出格式' : '先确认这版层栈（层栈卡片底部「确认这版」）'),
    style: props.primaryAction === false ? { ...S.btn, opacity: (props.exporting || !canExport) ? 0.6 : 1 } : (props.exporting || !canExport ? { ...S.btnPrimary, opacity: 0.6 } : S.btnPrimary),
    disabled: props.exporting === true || !canExport,
    onClick: () => { if (props.onExport) props.onExport() },
  }, props.exporting ? t('exporting') : t('export'))

  const formatBox = (label, checked, onChange) => h(Checkbox, { key: label, S, checked, onChange }, label)
  const formatRow = h('div', { key: 'fmt', style: { ...S.actions, marginTop: 8 } }, [
    h('span', { key: 'l', style: { ...S.hint, color: S.text } }, '下次导出格式'),
    formatBox('图层 PNG', props.formatPng === true, () => { if (props.onFormatPng) props.onFormatPng(!props.formatPng) }),
    formatBox('图集 + 遮罩', props.formatAtlas === true, () => { if (props.onFormatAtlas) props.onFormatAtlas(!props.formatAtlas) }),
    (props.formatPng || props.formatAtlas) ? null : h('span', { key: 'w', style: S.warnLine }, '至少勾一项'),
    h('span', { key: 'n', style: { ...S.hint, flex: '1 1 auto', textAlign: 'right' } }, '下面的列表是历史产物，各自格式见右侧标签'),
  ])

  const actions = h('div', { key: 'act', style: S.actions }, [
    exportBtn,
    props.message ? h('span', { key: 'm', style: S.hint }, props.message) : null,
  ])

  const children = [summary, staleLine, formatRow, actions].filter(Boolean)
    .concat(blocks.length ? [h('div', { key: 'hist', style: { ...S.hint, color: S.text, marginTop: 10, marginBottom: 2 } }, '历史导出（' + blocks.length + '）')] : [])
    .concat(blocks)
  return h('div', null, children)
}
