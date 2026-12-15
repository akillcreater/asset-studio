/**
 * 任务列表行：身份 + 语义进度 + 归档动作（见 docs/ui/workbench.md）。
 */
import { h } from '../react.js'
import { Btn } from '../controls.js'

export const NEED = []

export function TaskCard(props) {
  const S = props.S
  const task = props.task
  const progress = task.progress || { doneCount: 0, total: 5, stateLabel: '', steps: [] }
  const text = progress.doneCount + '/' + progress.total + ' · ' + (task.archived ? '已归档' : (progress.stateLabel || '待处理'))
  const dots = progress.steps.map((step) => h('span', {
    key: step.id, title: step.label + ': ' + step.statusLabel,
    style: { ...S.dot, background: props.dotColor(step.status, S) },
  }))
  const taskDirty = (props.dirtyPaths || []).filter((item) => item.indexOf('tasks/' + task.id + '/') === 0 || item.indexOf('refs/' + task.id) === 0)

  return h('div', {
    key: task.id,
    style: props.selected ? { ...S.task, borderColor: S.selectedBorder } : S.task,
  }, [
    h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: S.space6, paddingRight: 14 } }, [
      h(Btn, {
        variant: 'ghost', selected: props.selected,
        style: { ...S.taskHead, display: 'flex', flex: '1 1 auto', minWidth: 0, height: 'auto', justifyContent: 'flex-start', textAlign: 'left', border: 'none', borderRadius: S.radiusSm },
        onClick: () => { if (props.onOpen) props.onOpen(task) },
      }, [
        h('span', { key: 'id', style: S.taskId }, task.id),
        h('span', { key: 'ti', style: S.taskTitle }, task.title),
        task.archived
          ? h('span', { key: 'ab', style: { ...S.hint, color: S.muted, flex: '0 0 auto' } }, '已归档')
          : null,
        taskDirty.length > 0
          ? h('span', { key: 'dirty', title: taskDirty.join('\n'), style: { color: S.warn, fontSize: S.fontXs, fontWeight: S.weightMedium, flex: '0 0 auto' } }, '未提交 ' + taskDirty.length)
          : null,
        h('span', { key: 'progress', style: { ...S.hint, flex: '0 0 auto' } }, text),
        h('span', { key: 'dots', style: { ...S.dots, flex: '0 0 auto', cursor: 'pointer' }, title: '查看流程状态', onClick: (event) => { event.stopPropagation(); if (props.onFlow) props.onFlow(task) } }, dots),
      ]),
      h(Btn, {
        key: 'arch', variant: 'mini', 'data-probe': 'task-archive',
        title: task.archived ? '恢复这个任务' : '归档这个任务（资产与文件保留）',
        onClick: () => { if (props.onArchive) void props.onArchive(task) },
      }, task.archived ? '恢复' : '归档'),
    ]),
    task.archived && task.archivedReason
      ? h('div', { key: 'reason', style: { ...S.hint, padding: '0 14px 8px' } }, '归档原因：' + task.archivedReason)
      : null,
  ])
}
