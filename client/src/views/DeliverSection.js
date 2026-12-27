/**
 * 交付段（从 TaskDetail 抽出）：签收状态 / 选哪份导出 / 交付 & 发布按钮 / 发布历史。
 * 受控：动作与副作用（复制、打开目录、弹窗）由外层传入。
 */
import { h } from '../react.js'
import { Btn, fmtTime } from '../controls.js'
import { ExportPicker } from './ExportHistoryPanel.js'

export function DeliverSection(props) {
  const S = props.S
  const t = props.t
  const taskId = props.taskId
  const delivered = props.delivered || null
  const exportList = props.exportResults || []
  const deliverExportId = props.deliverExportId || ''
  const publishes = props.publishes || []

  const exportFiles = exportList.reduce((sum, item) => sum + (item.files || []).length, 0)
  const latestExportStale = exportList.length ? Boolean(exportList[exportList.length - 1].stackStale) : false
  const canDeliver = !latestExportStale && (Boolean(delivered) || exportFiles > 0)
  const deliveredText = delivered
    ? '已交付 ' + delivered.id + ' · ' + (delivered.fileCount || 0) + ' 个文件 · '
      + Math.round((delivered.bytes || 0) / 1024) + ' KB · 引用 ' + (delivered.exportId || '')
      + ' · ' + String(delivered.createdBy || '')
    : latestExportStale
      ? '导出包已过期（层栈/层文件在导出后变过）：重新导出后才能交付'
      : (exportFiles > 0 ? '已导出 ' + exportFiles + ' 个文件，可以交付' : '还没有可交付的产物（先导出）')

  const exportOptions = exportList.slice().reverse().map((item) => ({
    value: item.id,
    label: item.id + ' · ' + ((item.files || []).length) + ' 文件 · ' + (item.formats === 'png' ? '仅图层' : item.formats === 'atlas' ? '仅图集' : '图层+图集'),
  }))
  const chosenExport = deliverExportId || (exportList.length ? exportList[exportList.length - 1].id : '')
  const exportPicker = h(ExportPicker, {
    key: 'export-picker',
    S, options: exportOptions, value: chosenExport,
    onChange: (value) => { if (props.onChooseExport) props.onChooseExport(value) },
    note: '共 ' + exportOptions.length + ' 份，默认最新',
  })

  const actions = h('div', { key: 'a', style: S.actions }, [
    h(Btn, {
      key: 'go', tone: (delivered || props.primaryAction === false) ? 'quiet' : 'primary',
      size: (delivered || props.primaryAction === false) ? 'sm' : 'md',
      disabled: !canDeliver,
      title: canDeliver ? '生成交付单并标记完成' : '先导出',
      onClick: () => { if (props.onDeliver) props.onDeliver() },
    }, delivered ? '重新交付' : '交付'),
    props.fileExportAction || null,
    h(Btn, {
      key: 'pub', tone: 'quiet', size: 'sm', 'data-probe': 'publish-open',
      title: '把选中的导出打成 zip 写到指定目录（交付物一个文件）',
      onClick: () => { if (props.onOpenPublish) props.onOpenPublish() },
    }, '导出 zip 到目录…'),
    delivered
      ? h(Btn, {
        key: 'cp', tone: 'quiet', size: 'sm',
        onClick: () => {
          if (props.onCopy) {
            props.onCopy('[asset-studio] 交付 ' + taskId + '（' + delivered.id + '）：' + delivered.dir + '/deliver.json · ' + (delivered.fileCount || 0) + ' 个文件')
          }
        },
      }, '复制交付说明')
      : null,
    delivered
      ? h(Btn, { key: 'det', tone: 'quiet', size: 'sm', onClick: () => { if (props.onOpenDetail) props.onOpenDetail(delivered) } }, '详情')
      : null,
    delivered
      ? h(Btn, { key: 'f', tone: 'quiet', size: 'sm', onClick: () => { if (props.onOpenFolder) props.onOpenFolder(delivered) } }, '文件夹')
      : null,
  ])

  const publishHistory = publishes.length
    ? h('div', { key: 'pub', style: { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 } }, [
      h('div', { key: 'ph', style: { ...S.type.hint, color: S.text, fontWeight: S.weightMedium } }, '发布历史（' + publishes.length + '）'),
      ...publishes.map((item, index) => h('div', {
        key: 'p' + index,
        style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: S.fontXs, borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: 3 },
      }, [
        h('span', { key: 'id', style: { fontFamily: S.fontCode, color: S.muted } }, item.id),
        h('span', { key: 'z', title: item.zip, style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          String(item.zip || '').split(/[\\/]/).pop() || ''),
        h('span', { key: 's', style: { fontFamily: S.fontCode, color: S.muted } }, String(item.sha256 || '').slice(0, 8)),
        h('span', { key: 't', style: S.type.hint }, fmtTime(item.at)),
        h(Btn, { key: 'o', tone: 'quiet', size: 'sm', onClick: () => { if (props.onOpenPublishFolder) props.onOpenPublishFolder(item) } }, '文件夹'),
      ])),
    ])
    : null

  return h('div', null, [
    h('div', { key: 's', style: delivered ? { ...S.type.hint, color: S.text } : S.type.hint }, deliveredText),
    exportPicker,
    actions,
    publishHistory,
  ])
}
