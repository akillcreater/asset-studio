/**
 * 任务列表行：身份 + 语义进度 + 流程入口 + 更多（归档）。
 * 主打开区、流程入口、更多按钮是并列交互，不再在按钮里嵌可点击圆点。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, EntryLink, Icon, Modal } from '../controls.js'

export const NEED = []

export function TaskCard(props) {
  const S = props.S
  const task = props.task
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [hovered, setHovered] = React.useState(false)
  const selectMode = props.selectMode === true
  const marked = props.selected === true || props.bulkSelected === true
  // 任务列表是纵向 flex（Panel 的 S.body）。卡片默认 flex-shrink:1 会在任务多时被压扁到不溢出，
  // 结果 scrollHeight === clientHeight，外层 overflow:auto 永远没有滚动范围。固定每行不收缩。
  const cardStyle = { ...S.task, ...S.surface.card, flex: '0 0 auto' }
  const progress = task.progress || { doneCount: 0, total: 5, stateLabel: '', steps: [] }
  const text = progress.doneCount + '/' + progress.total + ' · ' + (task.archived ? '已归档' : (progress.stateLabel || '待处理'))
  const dots = progress.steps.map((step) => h('span', {
    key: step.id, title: step.label + ': ' + step.statusLabel, 'aria-hidden': 'true',
    style: { ...S.dot, background: props.dotColor(step.status, S) },
  }))
  const taskDirty = (props.dirtyPaths || []).filter((item) => item.indexOf('tasks/' + task.id + '/') === 0 || item.indexOf('refs/' + task.id) === 0)
  const archive = () => {
    setMoreOpen(false)
    if (props.onArchive) void props.onArchive(task)
  }

  return h('div', {
    key: task.id,
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    // 两个分支都必须显式写 borderColor：只在一个分支写 longhand 时，React 会清掉旧值，
    // 令 border shorthand 的 color 退回 currentColor（取消选中后出现黑框）。
    // 选中/悬停态归整张 row 容器所有：内部主打开区不再画自己的 Btn selected 边框和底色。
    style: { ...cardStyle, borderColor: marked ? S.state.selectedBorder : S.line2, background: marked ? S.state.selected : hovered ? S.state.hover : S.surface.card.background },
  }, [
    h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: S.space6, paddingRight: 14 } }, [
      selectMode ? h('span', { key: 'select', style: { paddingLeft: 14, flex: '0 0 auto', display: 'inline-flex' } }, h(Checkbox, {
        S, checked: props.bulkSelected === true, 'aria-label': '选择 ' + task.id,
        onChange: () => { if (props.onToggleSelect) props.onToggleSelect(task.id) },
      })) : null,
      h(Btn, {
        tone: 'quiet', size: 'md', className: 'dshas-task-open',
        // 用完整 padding shorthand 两态互换；不要删 paddingLeft，否则 React 清 longhand 后
        // shorthand 不会补回左侧，退出批量选择会变成贴边。
        style: { ...S.taskHead, padding: selectMode ? '12px 14px 12px 4px' : S.taskHead.padding, display: 'flex', flex: '1 1 auto', minWidth: 0, height: 'auto', justifyContent: 'flex-start', textAlign: 'left', border: 'none', borderRadius: S.radiusSm },
        onClick: () => { if (selectMode) { if (props.onToggleSelect) props.onToggleSelect(task.id) } else if (props.onOpen) props.onOpen(task) },
      }, [
        h('span', { key: 'id', style: { ...S.type.code, flex: '0 0 auto' } }, task.id),
        h('span', { key: 'ti', style: { ...S.type.cardTitle, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, task.title),
        task.archived
          ? h('span', { key: 'ab', style: { ...S.type.hint, flex: '0 0 auto' } }, '已归档')
          : null,
        taskDirty.length > 0
          ? h('span', { key: 'dirty', title: taskDirty.join('\n'), style: { ...S.type.micro, color: S.warn, flex: '0 0 auto' } }, '未提交 ' + taskDirty.length)
          : null,
        h('span', { key: 'progress', style: { ...S.type.hint, flex: '0 0 auto' } }, text),
        h('span', { key: 'dots', style: { ...S.dots, flex: '0 0 auto' } }, dots),
      ]),
      !selectMode && props.onFlow ? h(EntryLink, {
        key: 'flow', 'data-probe': 'task-flow', 'aria-label': '查看 ' + task.id + ' 的流程',
        onClick: () => props.onFlow(task),
      }, '流程') : null,
      selectMode ? null : h(Btn, {
        key: 'more', tone: 'icon', size: 'md', 'data-probe': 'task-more',
        'aria-label': '更多操作 ' + task.id, 'aria-haspopup': 'dialog', title: '更多任务操作',
        onClick: () => setMoreOpen(true),
      }, h(Icon, { S, name: 'more', size: S.icon.sm })),
    ]),
    task.archived && task.archivedReason
      ? h('div', { key: 'reason', title: String(task.archivedReason), style: { ...S.type.hint, padding: '0 14px 8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '归档原因：' + task.archivedReason)
      : null,
    moreOpen ? h(Modal, {
      key: 'more-modal', S, open: true, size: 'compact', title: '任务操作 · ' + task.id, onClose: () => setMoreOpen(false),
      footer: [
        h(Btn, { key: 'close', tone: 'quiet', size: 'md', onClick: () => setMoreOpen(false) }, '关闭'),
        h(Btn, { key: 'archive', tone: 'primary', size: 'md', 'data-probe': 'task-archive', onClick: archive }, task.archived ? '恢复任务' : '归档任务'),
      ],
    }, [
      h('div', { key: 'name', style: { ...S.type.bodyStrong, marginBottom: S.space8 } }, task.id + ' · ' + task.title),
      h('div', { key: 'hint', style: S.type.hint }, task.archived
        ? '恢复后任务会重新出现在未归档列表。'
        : '归档后任务从当前列表移出，文件与资产保留，可随时在「已归档」恢复。'),
    ]) : null,
  ])
}
