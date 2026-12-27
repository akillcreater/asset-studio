/**
 * 精灵 / 导演台导出历史：沿用图层 ExportSection / DeliverSection 的卡片和选择语言。
 * 数据全部来自 detail.stages 里 export.results，不改后端存储。
 */
import { React, h } from '../react.js'
import { Btn, Select, fmtTime } from '../controls.js'

export const NEED = ['api']

export function isExportCurrent(result, confirmed, digest) {
  if (!result || !confirmed) return false
  return String(result.deliverableDigest || result.keepsDigest || '') === String(digest || '')
}

/**
 * 默认选最新导出；用户选旧导出后保持选中。
 * 新导出（列表最后一项变化）出现时自动回到最新。
 */
export function useExportSelection(exports, confirmed, digest, delivers) {
  const list = Array.isArray(exports) ? exports : []
  const latest = list.length ? list[list.length - 1] : null
  const latestId = latest ? String(latest.id || '') : ''
  const [pickedId, setPickedId] = React.useState('')
  React.useEffect(() => { setPickedId('') }, [latestId])
  const selectedExport = (pickedId && list.find((item) => String(item.id || '') === String(pickedId))) || latest
  const exportCurrent = isExportCurrent(selectedExport, confirmed, digest)
  const selectedDeliver = selectedExport
    ? (Array.isArray(delivers) ? delivers : []).filter((item) => String(item.exportId || '') === String(selectedExport.id || '')).slice(-1)[0] || null
    : null
  const deliveredCurrent = Boolean(exportCurrent && selectedDeliver)
  return {
    selectedExport, selectedExportId: selectedExport ? String(selectedExport.id || '') : '',
    setSelectedExportId: setPickedId, exportCurrent, deliveredCurrent, selectedDeliver,
  }
}

export function ExportPicker(props) {
  const S = props.S
  const options = Array.isArray(props.options) ? props.options : []
  if (options.length <= 1) return null
  return h('div', { key: 'pick', style: { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 } }, [
    h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: 8 } }, [
      h('span', { key: 'l', style: { ...S.type.hint, flex: '0 0 auto' } }, '交付哪一份导出'),
      h(Select, {
        S, options, value: props.value,
        onChange: (value) => { if (props.onChange) props.onChange(value) },
        style: { flex: '1 1 auto', minWidth: 0, maxWidth: 260 },
      }),
    ]),
    h('span', { key: 'n', style: { ...S.type.hint, marginLeft: 2 } }, props.note || ('共 ' + options.length + ' 份，默认最新')),
  ])
}

function exportDirAbs(workspaceDir, relative) {
  if (!relative) return ''
  if (/^[a-zA-Z]:[\\/]/.test(relative) || String(relative).startsWith('/')) return String(relative)
  const base = String(workspaceDir || '').replace(/[\\/]$/, '')
  return base ? base + '\\' + String(relative).replace(/\//g, '\\') : String(relative)
}

function exportSummary(result) {
  if (result.kind === 'scene-export' && result.video) {
    return String(result.video.width) + '×' + String(result.video.height) + ' · ' + String(result.video.fps) + 'fps · '
      + String(result.video.frameCount) + ' 帧 · ' + String(result.video.codec) + '/' + String(result.video.audioCodec || '')
  }
  if (result.kind === 'sprite-export') {
    return [result.capability || '', result.assetId ? result.assetId + '@v' + String(result.assetVersion || '?') : ''].filter(Boolean).join(' · ')
  }
  return ''
}

export function ExportHistoryPanel(props) {
  const S = props.S
  const api = props.api
  const exports = Array.isArray(props.exports) ? props.exports : []
  const delivers = Array.isArray(props.delivers) ? props.delivers : []
  if (exports.length === 0) return null
  const selectedId = String(props.selectedExportId || '')
  const pickerOptions = exports.slice().reverse().map((result) => {
    const count = Array.isArray(result.files) ? result.files.length : Number(result.fileCount || 0)
    const valid = isExportCurrent(result, props.confirmed === true, props.confirmDigest)
    return { value: String(result.id || ''), label: String(result.id || '') + ' · ' + count + ' 文件 · ' + (valid ? '当前有效' : '已过期') }
  })
  const rows = exports.slice().reverse().map((result) => {
    const valid = isExportCurrent(result, props.confirmed === true, props.confirmDigest)
    const delivered = delivers.some((item) => String(item.exportId || '') === String(result.id || ''))
    const selected = selectedId === String(result.id || '')
    const count = Array.isArray(result.files) ? result.files.length : Number(result.fileCount || 0)
    const summary = exportSummary(result)
    const openFolder = () => {
      const dir = exportDirAbs(props.workspaceDir, result.dir)
      if (dir) void api.post('osopen', { path: dir, mode: 'folder' })
    }
    return h('div', {
      key: result.id, 'data-probe': 'export-history-row',
      style: {
        background: S.card,
        border: S.borderWidth + ' solid ' + (selected ? S.line3 : S.line2),
        borderLeft: selected ? S.railW + ' solid ' + S.keepAccent : S.borderWidth + ' solid ' + S.line2,
        borderRadius: S.radiusMd,
        padding: selected ? '8px 10px 8px 7px' : '8px 10px',
        marginBottom: 6,
      },
    }, [
      h('div', { key: 'line', style: { ...S.resultLine } }, [
        h('span', { key: 'id', style: { font: '12px ui-monospace,monospace' } }, String(result.id || '')),
        h('span', { key: 'n', style: S.badge }, count + ' 文件'),
        h('span', { key: 'state', style: { ...S.badge, color: valid ? S.ok : S.warn, borderColor: valid ? S.ok : S.warn } }, valid ? '当前有效' : '已过期'),
        delivered ? h('span', { key: 'deliv', style: { ...S.badge, color: S.ok, borderColor: S.ok } }, '已交付') : null,
        h('span', { key: 'gap', style: { flex: '1 1 auto' } }),
        result.dir ? h(Btn, { key: 'folder', tone: 'quiet', size: 'sm', 'data-probe': 'export-history-folder-' + String(result.id || ''), onClick: openFolder }, '文件夹') : null,
      ]),
      (summary || result.createdAt || result.at)
        ? h('div', { key: 'meta', style: { ...S.type.hint, marginTop: 2 } }, [summary, summary && (result.createdAt || result.at) ? ' · ' : '', fmtTime(result.createdAt || result.at || '')].filter(Boolean).join(''))
        : null,
    ])
  })
  return h('div', { key: 'export-history', 'data-probe': 'export-history', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
    h('div', { key: 'title', style: { ...S.type.hint, color: S.text, fontWeight: S.weightMedium } }, '历史导出（' + exports.length + '）'),
    h(ExportPicker, {
      key: 'export-picker',
      S, options: pickerOptions, value: selectedId,
      onChange: (value) => { if (props.onSelect) props.onSelect(String(value || '')) },
      note: '共 ' + pickerOptions.length + ' 份，默认最新',
    }),
    ...rows,
  ])
}
