/**
 * Workspace 项目看板（B-79 / 5.41.21）：
 * 任务列表顶部的只读 NOW 卡 + 四格弹窗。跨会话状态，写入走 workspace_board_update。
 */
import { React, h } from '../react.js'
import { Btn, EntryLink, Icon, Modal, fmtTime } from '../controls.js'

function boardLabel(item, S, onOpenTask, close) {
  const meta = []
  if (item.taskId) meta.push(item.taskId)
  if (item.resultId) meta.push(item.resultId)
  if (item.path) meta.push(item.path)
  return h('div', { key: item.id, 'data-probe': 'board-item-' + item.id, style: { padding: '7px 8px', border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, display: 'flex', flexDirection: 'column', gap: 3 } }, [
    h('div', { key: 't', style: { ...S.type.body, wordBreak: 'break-word' } }, String(item.text || '')),
    meta.length ? h('div', { key: 'm', style: { ...S.type.code, wordBreak: 'break-all' } }, meta.join(' · ')) : null,
    item.evidence ? h('div', { key: 'e', style: { ...S.type.hint, wordBreak: 'break-word' } }, '证据：' + String(item.evidence)) : null,
    item.completedAt ? h('div', { key: 'at', style: S.type.hint }, '完成于 ' + fmtTime(item.completedAt)) : null,
    item.taskId && onOpenTask ? h('div', { key: 'open', style: { marginTop: 2 } }, h(Btn, { tone: 'quiet', size: 'sm', onClick: () => { if (close) close(); onOpenTask(item.taskId) } }, '打开 ' + item.taskId)) : null,
  ])
}

function bucketBlock(key, title, items, S, onOpenTask, close, emptyText) {
  return h('section', { key: 'bucket-' + key, 'data-probe': 'board-bucket-' + key, style: { display: 'flex', flexDirection: 'column', gap: 5, padding: 8, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.bg } }, [
    h('div', { key: 'h', style: S.type.bodyStrong }, title + ' · ' + items.length),
    items.length ? items.map((item) => boardLabel(item, S, onOpenTask, close)) : h('div', { key: 'empty', style: S.type.hint }, emptyText),
  ])
}

export function ProjectBoard(props) {
  const S = props.S
  const board = props.board || null
  const [open, setOpen] = React.useState(false)
  const now = board && board.now ? board.now : null
  const waiting = (board && board.waiting) || []
  const backlog = (board && board.backlog) || []
  const done = (board && board.done) || []
  const close = () => setOpen(false)
  const revision = Number((board && board.revision)) || 0
  const nowText = now
    ? '当前重点：' + String(now.text || '') + (now.taskId ? ' · ' + now.taskId : '')
    : '尚未设置当前重点'
  const countParts = []
  if (waiting.length) countParts.push('等待中 ' + waiting.length)
  if (backlog.length) countParts.push('待办 ' + backlog.length)
  if (done.length) countParts.push('已完成 ' + done.length)
  const countsText = countParts.join(' · ')
  const summary = h('div', { key: 'board-card', 'data-probe': 'project-board', title: '项目看板 · 版本号 ' + revision, style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.card, padding: '5px 10px', flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
    h('span', { key: 'title', style: S.type.bodyStrong }, '项目看板'),
    h('span', { key: 'now', title: nowText, style: { ...S.type.body, color: now ? S.text : S.muted, flex: '1 1 220px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, nowText),
    countsText ? h('span', { key: 'counts', style: S.type.hint }, countsText) : null,
    h(EntryLink, { key: 'open', 'data-probe': 'project-board-open', 'aria-haspopup': 'dialog', onClick: () => setOpen(true) }, '展开四格'),
    board && board.error ? h('span', { key: 'err', style: { ...S.type.hint, color: S.warn } }, [h(Icon, { key: 'i', S, name: 'warning', size: S.icon.sm }), h('span', { key: 't' }, ' ' + board.error)]) : null,
  ])
  const modal = open ? h(Modal, {
    key: 'project-board-modal', S, open: true, size: 'wide', title: '项目看板 · 工作区级', onClose: close,
    footer: [h(Btn, { key: 'close', tone: 'quiet', size: 'md', onClick: close }, '关闭')],
  }, [
    h('div', { key: 'hint', style: { ...S.type.hint, lineHeight: S.lhBody } }, '版本号 ' + revision + ' · 只读视图。看板由智能体维护；写入时必须带当前版本号作为基线。当前重点只能一条；已完成需要完成时间和完成依据。规范、复盘、决策不写进这里。'),
    h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: S.space8, marginTop: S.space8 } }, [
      h('section', { key: 'bucket-now', 'data-probe': 'board-bucket-NOW', style: { display: 'flex', flexDirection: 'column', gap: 5, padding: 8, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.bg } }, [
      h('div', { key: 'h', style: S.type.bodyStrong }, '当前重点 · ' + (now ? 1 : 0) + ' / 1'),
        now ? boardLabel(now, S, props.onOpenTask, close) : h('div', { key: 'empty', style: S.type.hint }, '现在没有在做的事 —— 先设一条当前重点。'),
      ]),
      bucketBlock('WAITING', '等待中', waiting, S, props.onOpenTask, close, '没有在等谁。'),
      bucketBlock('BACKLOG', '待办', backlog, S, props.onOpenTask, close, '待办为空。'),
      bucketBlock('DONE', '已完成', done, S, props.onOpenTask, close, '还没有完成记录。'),
    ]),
  ]) : null
  return h('span', { key: 'project-board-wrap' }, [summary, modal])
}
