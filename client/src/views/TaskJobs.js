/**
 * 任务详情里的异步 job 只读状态（J2c）。
 * 只消费 Host 传来的 open jobs；不轮询、不取消、不重试。
 */
import { h } from '../react.js'
import { Btn, fmtTime } from '../controls.js'

export const NEED = []

const KIND_LABELS = { split: '拆层', capability: '能力', script: '脚本段' }
const STATUS_LABELS = {
  queued: '排队中',
  running: '运行中',
  cancelRequested: '取消中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
  interrupted: '已中断',
}

export function TaskJobs(props) {
  const S = props.S
  const jobs = Array.isArray(props.jobs) ? props.jobs : []
  if (jobs.length === 0 && typeof props.onOpenQueue !== 'function') return null
  return h('div', {
    'data-probe': 'task-jobs',
    style: { padding: '8px 0', borderBottom: S.borderWidth + ' solid ' + S.line2 },
  }, [
    h('div', {
      key: 'h',
      style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 },
    }, [
      h('span', { key: 't', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text, flex: '1 1 auto' } }, '异步任务（' + jobs.length + '）'),
      typeof props.onOpenQueue === 'function'
        ? h(Btn, { key: 'q', variant: 'mini', onClick: props.onOpenQueue }, '队列面板')
        : null,
      typeof props.onOpenBatch === 'function'
        ? h(Btn, { key: 'b', variant: 'mini', 'data-probe': 'task-batch-open', onClick: props.onOpenBatch }, '批量计划…')
        : null,
    ]),
    h('div', { key: 'l' }, jobs.map((job) => {
      const kind = String(job.kind || '')
      const kindLabel = KIND_LABELS[kind] || kind || 'job'
      const statusLabel = STATUS_LABELS[job.status] || String(job.status || '')
      const color = job.status === 'failed' || job.status === 'interrupted'
        ? S.danger
        : (job.status === 'running' || job.status === 'cancelRequested' ? S.warn : S.muted)
      const errorText = job.error && job.error.message ? String(job.error.message) : ''
      return h('div', {
        key: job.id,
        style: { padding: '3px 0', borderTop: S.borderWidth + ' solid ' + S.line },
      }, [
        h('div', { key: 'r', style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' } }, [
          h('span', { key: 'id', style: { fontFamily: S.fontCode, fontSize: S.fontXs, color: S.text } }, String(job.id || '')),
          h('span', { key: 'kind', style: { ...S.hint, flex: '0 0 auto' } }, kindLabel + (job.capability && kind === 'capability' ? ' · ' + job.capability : '')),
          h('span', { key: 'status', style: { fontSize: S.fontXs, color, flex: '0 0 auto' } }, statusLabel),
          job.phase ? h('span', { key: 'phase', style: { ...S.hint, flex: '0 0 auto' } }, String(job.phase)) : null,
          job.resultId ? h('span', { key: 'result', style: { ...S.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, '→ ' + String(job.resultId)) : null,
          job.retryOf ? h('span', { key: 'retry', style: { ...S.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, '← ' + String(job.retryOf)) : null,
          h('span', { key: 'time', style: { ...S.hint, flex: '1 1 auto', textAlign: 'right' } }, job.createdAt ? fmtTime(job.createdAt) : ''),
        ]),
        errorText ? h('div', { key: 'e', style: { ...S.hint, color: S.danger, wordBreak: 'break-all' } }, errorText) : null,
      ])
    })),
  ])
}
