/**
 * B-90 任务列表检索面板：只做客户端即时过滤，不发请求、不改 workspace。
 * 关键词（id/标题，空格分词的 AND）+ deliverableKind + 进度桶；与状态 tabs 叠加。
 * `footer` 槽：批量模式开启时把 TaskBulkBar 嵌在筛选面板底部，成为同一块检索/处理区。
 */
import { h } from '../react.js'
import { Btn, Field, RadioGroup } from '../controls.js'

export const NEED = []

export const TASK_SEARCH_KINDS = [
  { value: 'all', label: '全部' },
  { value: 'scene', label: '场景' },
  { value: 'sprite', label: '精灵' },
  { value: 'audio', label: '音频' },
  { value: 'layer-stack', label: '图层' },
]

export const TASK_SEARCH_PROGRESS = [
  { value: 'all', label: '全部' },
  { value: 'todo', label: '未开始' },
  { value: 'doing', label: '进行中' },
  { value: 'confirm', label: '待确认' },
  { value: 'done', label: '已交付' },
]

export function taskKindOf(task) {
  return String((task && task.deliverableKind) || 'layer-stack')
}

export function taskProgressBucket(task) {
  const progress = (task && task.progress) || {}
  const state = String(progress.stateLabel || '')
  const total = Number(progress.total) || 0
  const done = Number(progress.doneCount) || 0
  if (state === '已交付' || (total > 0 && done >= total)) return 'done'
  if (state.includes('待确认')) return 'confirm'
  if (done <= 0) return 'todo'
  return 'doing'
}

export function taskMatchesSearch(task, search) {
  const value = search || {}
  const tokens = String(value.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length) {
    const haystack = (String(task.id || '') + ' ' + String(task.title || '')).toLowerCase()
    if (!tokens.every((token) => haystack.includes(token))) return false
  }
  const kind = String(value.kind || 'all')
  if (kind !== 'all' && taskKindOf(task) !== kind) return false
  const progress = String(value.progress || 'all')
  if (progress !== 'all' && taskProgressBucket(task) !== progress) return false
  return true
}

export function taskSearchActiveCount(search) {
  const value = search || {}
  return (String(value.query || '').trim() !== '' ? 1 : 0)
    + (String(value.kind || 'all') !== 'all' ? 1 : 0)
    + (String(value.progress || 'all') !== 'all' ? 1 : 0)
}

export function TaskSearchPanel(props) {
  if (!props.open) return null
  const S = props.S
  const active = taskSearchActiveCount(props)
  return h('div', {
    key: 'task-search-panel', id: 'task-search-panel', 'data-probe': 'task-search-panel',
    style: { ...S.surface.card, borderRadius: S.radiusSm, padding: S.space8, marginBottom: S.space8, display: 'flex', flexDirection: 'column', gap: S.space8, flex: '0 0 auto' },
  }, [
    h('div', { key: 'head', style: { ...S.container.groupHeader, flexWrap: 'wrap' } }, [
      h('span', { key: 'title', style: S.type.sectionTitle }, '检索任务'),
      h('span', { key: 'count', 'data-probe': 'task-search-count', style: { ...S.type.hint, color: active ? S.color.interactive.accent : S.muted } }, '命中 ' + String(props.count || 0) + ' / ' + String(props.total || 0) + ' 条'),
      active ? h('span', { key: 'active', style: S.type.hint }, '已启用 ' + active + ' 个条件') : null,
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'clear', tone: 'quiet', size: 'sm', disabled: active === 0, 'data-probe': 'task-search-clear', onClick: props.onClear }, '清空条件'),
      h(Btn, { key: 'close', tone: 'quiet', size: 'sm', 'data-probe': 'task-search-close', onClick: props.onClose }, '收起'),
    ]),
    h('div', { key: 'input-row', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'lab', style: { ...S.type.label, flex: '0 0 auto' } }, '关键词'),
      h('div', { key: 'q', style: { flex: '1 1 220px', minWidth: 160 } }, h(Field, {
        S, value: props.query || '', placeholder: '任务编号 / 标题（多个关键词用空格分隔，需全部匹配）', 'aria-label': '检索任务编号或标题',
        'data-probe': 'task-search-input', autoFocus: true, style: { width: '100%' },
        onChange: (event) => props.onQuery(event.target.value),
      })),
    ]),
    h(RadioGroup, { key: 'kinds', S, label: '类型', ariaLabel: '任务类型', options: TASK_SEARCH_KINDS, value: props.kind || 'all', onChange: props.onKind, probePrefix: 'task-search-kind' }),
    h(RadioGroup, { key: 'progress', S, label: '进度', ariaLabel: '任务进度', options: TASK_SEARCH_PROGRESS, value: props.progress || 'all', onChange: props.onProgress, probePrefix: 'task-search-progress' }),
    h('div', { key: 'hint', style: S.type.hint }, '即时过滤当前列表，不发请求；与上方 全部 / 未归档 / 已归档 叠加。'),
    props.footer ? h('div', { key: 'bulk-footer', style: { borderTop: S.borderWidth + ' solid ' + S.line2, paddingTop: S.space8 } }, props.footer) : null,
  ])
}
