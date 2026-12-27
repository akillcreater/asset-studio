/**
 * B-96 任务列表批量选择条：仅在「批量选择」模式中显示。
 * 多选用现有自绘 Checkbox；归档/恢复与单个更多弹窗走同一 taskarchive 语义。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, Modal } from '../controls.js'

export const NEED = []

export function TaskBulkBar(props) {
  const S = props.S
  const [confirm, setConfirm] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [result, setResult] = React.useState('')
  React.useEffect(() => { if (props.notice) setResult('') }, [props.notice])
  const count = confirm === 'archive' ? Number(props.archiveEligible) || 0 : Number(props.restoreEligible) || 0
  const run = async () => {
    if (busy || !confirm) return
    setBusy(true)
    try {
      const receipt = await props.onApply(confirm === 'archive')
      setResult((receipt && receipt.text) || '')
      setConfirm('')
    } catch (failure) {
      setResult(confirm === 'archive' ? '批量归档失败：' + String((failure && failure.message) || failure) : '批量恢复失败：' + String((failure && failure.message) || failure))
      setConfirm('')
    } finally { setBusy(false) }
  }
  const closeConfirm = () => { if (!busy) setConfirm('') }
  const rootStyle = props.embedded
    ? { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap', flex: '0 0 auto' }
    : { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap', padding: '6px 10px', marginBottom: S.space8, flex: '0 0 auto', background: S.color.interactive.soft, border: S.borderWidth + ' solid ' + S.color.interactive.accent, borderRadius: S.radiusSm }
  return h('div', {
    key: 'task-bulk-bar', 'data-probe': 'task-bulk-bar',
    style: rootStyle,
  }, [
    props.embedded ? h('span', { key: 'title', style: S.type.label }, '批量处理') : null,
    h(Checkbox, { key: 'all', S, checked: props.allSelected === true, indeterminate: props.indeterminate === true, label: '全选当前结果', onChange: props.onToggleAll }),
    h('span', { key: 'count', 'data-probe': 'task-bulk-count', style: S.type.bodyStrong }, '已选 ' + String(props.selectedCount || 0) + ' / 当前 ' + String(props.visibleCount || 0)),
    h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
    h(Btn, { key: 'archive', tone: 'quiet', size: 'sm', 'data-probe': 'task-bulk-archive', disabled: busy || props.archiveEligible === 0, onClick: () => setConfirm('archive') }, '批量归档' + (props.archiveEligible ? ' ' + props.archiveEligible : '')),
    h(Btn, { key: 'restore', tone: 'quiet', size: 'sm', 'data-probe': 'task-bulk-restore', disabled: busy || props.restoreEligible === 0, onClick: () => setConfirm('restore') }, '批量恢复' + (props.restoreEligible ? ' ' + props.restoreEligible : '')),
    h(Btn, { key: 'cancel', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'task-bulk-cancel', onClick: () => props.onCancel() }, '取消选择'),
    result ? h('span', { key: 'result', role: 'status', 'data-probe': 'task-bulk-result', style: S.type.hint }, result) : null,
    props.notice ? h('span', { key: 'notice', role: 'status', 'data-probe': 'task-bulk-notice', style: S.type.hint }, props.notice) : null,
    confirm ? h(Modal, {
      key: 'bulk-confirm', S, open: true, size: 'compact',
      title: (confirm === 'archive' ? '批量归档 ' : '批量恢复 ') + count + ' 个任务？',
      onClose: closeConfirm,
      footer: [
        h(Btn, { key: 'cancel', tone: 'quiet', size: 'md', disabled: busy, onClick: closeConfirm }, '取消'),
        h(Btn, { key: 'confirm', tone: 'primary', size: 'md', disabled: busy || count === 0, 'data-probe': 'task-bulk-confirm', onClick: () => { void run() } }, busy ? '处理中…' : (confirm === 'archive' ? '确认归档' : '确认恢复')),
      ],
    }, [
      h('div', { key: 'body', style: S.type.body }, confirm === 'archive'
        ? '归档后任务从当前列表移出，文件与资产保留；可在「已归档」中恢复。'
        : '恢复后任务重新进入未归档列表。'),
      h('div', { key: 'hint', style: { ...S.type.hint, marginTop: S.space8 } }, '只改变选中任务的归档状态；不会自动确认、导出、交付或删除任何内容。'),
    ]) : null,
  ])
}
