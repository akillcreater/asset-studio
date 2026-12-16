/**
 * 任务详情对象头部：身份 / 5 步语义进度 / 唯一主操作；画布是独立属性行。
 */
import { h } from '../react.js'
import { Btn } from '../controls.js'

export const NEED = []

export function TaskHeader(props) {
  const S = props.S
  const progress = props.progress || { doneCount: 0, total: 5, stateLabel: '', next: null }
  const next = props.next || null
  const canvas = props.canvas || { w: 0, h: 0 }
  const archived = props.archived === true
  return h('div', {
    style: {
      border: S.borderWidth + ' solid ' + S.line2,
      borderRadius: S.radiusMd,
      background: S.float,
      padding: S.space12,
      display: 'flex',
      flexDirection: 'column',
      gap: S.space8,
    },
  }, [
    h('div', { key: 'id-row', style: { display: 'flex', alignItems: 'center', gap: S.space8, minWidth: 0 } }, [
      h('span', { key: 'id', style: { fontFamily: S.fontCode, fontSize: S.fontXs, color: S.muted, flex: '0 0 auto' } }, props.taskId),
      h('span', { key: 'title', style: { fontSize: S.fontMd, fontWeight: S.weightMedium, color: S.text, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, props.title),
      archived ? h('span', { key: 'arch', style: { ...S.hint, color: S.muted, flex: '0 0 auto' } }, '已归档') : null,
    ]),
    h('div', { key: 'progress-row', style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
      h('span', { key: 'progress', style: { ...S.hint, color: S.text } }, '进度 ' + progress.doneCount + '/' + progress.total + ' · ' + progress.stateLabel),
      progress.steps && progress.steps.length ? h('span', { key: 'steps', style: { ...S.dots, flex: '0 0 auto' } },
        progress.steps.map((step) => h('span', {
          key: step.id, title: step.label + ': ' + step.statusLabel,
          style: { ...S.dot, background: props.dotColor ? props.dotColor(step.status, S) : S.muted },
        }))) : null,
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, {
        key: 'handoff', variant: 'mini', 'data-probe': 'task-handoff', disabled: archived,
        title: '把当前任务和你的下一步意图交给一个新会话',
        onClick: () => { if (props.onHandoff) props.onHandoff() },
      }, '让智能体接着做'),
      next ? h(Btn, {
        key: 'next', variant: 'primary', 'data-probe': 'task-next',
        onClick: () => { if (next.onClick) next.onClick() },
      }, next.label) : null,
    ]),
    props.showCanvas === false ? null : h('div', { key: 'canvas-row', style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
      h('span', { key: 'canvas', style: S.hint }, '画布 ' + canvas.w + '×' + canvas.h),
      h(Btn, {
        key: 'canvas-edit', variant: 'mini', 'data-probe': 'task-canvas-edit',
        disabled: props.running === true,
        title: props.running ? '阶段运行中，暂时不能改画布' : '调整画布尺寸',
        onClick: () => { if (props.onEditCanvas) props.onEditCanvas() },
      }, '调整画布'),
    ]),
  ])
}
