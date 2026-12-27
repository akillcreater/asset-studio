/**
 * 工作区异步队列面板（J4，只读状态 + 显式取消/重试）。
 * 只消费 props；数据加载和动作在 useTaskJobs。
 */
import { h } from '../react.js'
import { Btn, fmtTime, Modal } from '../controls.js'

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

export function JobQueue(props) {
  const S = props.S
  const jobs = (Array.isArray(props.jobs) ? props.jobs : []).slice().sort((a, b) => {
    return String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(b.id || '').localeCompare(String(a.id || ''))
  })
  const busy = String(props.busy || '')
  const jobRow = (job) => {
    const kind = String(job.kind || '')
    const kindText = (KIND_LABELS[kind] || kind || '作业') + (job.capability && kind === 'capability' ? ' · ' + job.capability : '')
    const statusLabel = STATUS_LABELS[job.status] || String(job.status || '')
    const color = job.status === 'failed' || job.status === 'interrupted'
      ? S.danger
      : (job.status === 'running' || job.status === 'cancelRequested' ? S.warn : S.muted)
    const failure = job.failure && typeof job.failure === 'object' ? job.failure : null
    const canCancel = ['queued', 'running'].includes(job.status)
    const canRetry = job.canRetry === true
    const errorText = job.error && job.error.message ? String(job.error.message) : ''
    return h('div', {
      key: job.id,
      style: { padding: '8px 0', borderTop: S.borderWidth + ' solid ' + S.line },
    }, [
      h('div', { key: 'r', style: { display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'id', style: { ...S.type.code, color: S.text, flex: '0 0 auto' } }, String(job.id || '')),
        h('span', { key: 'task', style: { ...S.type.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, String(job.taskId || '')),
        h('span', { key: 'kind', style: { ...S.type.hint, flex: '0 0 auto' } }, kindText),
        h('span', { key: 'status', style: { fontSize: S.fontXs, color, flex: '0 0 auto' } }, statusLabel),
        job.resultId ? h('span', { key: 'result', style: { ...S.type.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, '→ ' + String(job.resultId)) : null,
        job.retryOf ? h('span', { key: 'retry', style: { ...S.type.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, '← ' + String(job.retryOf)) : null,
        h('span', { key: 'time', style: { ...S.type.hint, flex: '1 1 auto', textAlign: 'right' } }, job.createdAt ? fmtTime(job.createdAt) : ''),
      ]),
      failure ? h('div', { key: 'failure', style: { ...S.type.hint, marginTop: 2, color: S.text } },
        String(failure.label || failure.category || '失败') + (failure.hint ? ' · ' + String(failure.hint) : '')) : null,
      errorText ? h('div', { key: 'e', style: { ...S.type.hint, color: S.danger, wordBreak: 'break-all' } }, errorText) : null,
      h('div', { key: 'a', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' } }, [
        canCancel && typeof props.onCancel === 'function'
          ? h(Btn, { key: 'cancel', tone: 'quiet', size: 'sm', disabled: Boolean(busy), onClick: () => props.onCancel(job.id) }, busy === job.id + ':cancel' ? '提交中…' : '取消')
          : null,
        canRetry && typeof props.onRetry === 'function'
          ? h(Btn, { key: 'retry', tone: 'quiet', size: 'sm', disabled: Boolean(busy), onClick: () => props.onRetry(job.id) }, busy === job.id + ':retry' ? '创建中…' : (job.status === 'cancelled' ? '重新入队' : '重试'))
          : null,
        job.status === 'succeeded' ? h('span', { key: 'done', style: { ...S.type.hint, color: S.muted } }, '已完成，不需要重试') : null,
      ].filter(Boolean)),
    ])
  }
  return h(Modal, {
    S, open: props.open === true, size: 'wide', title: '异步队列',
    onClose: typeof props.onClose === 'function' ? props.onClose : undefined,
  }, [
    h('div', { key: 'hint', style: { ...S.type.hint, marginBottom: 8 } }, '工作区所有作业，最近在前。重试只由手动操作创建新作业，绝不会自动重试；成功仍需确认、导出等原有门禁。'),
    props.loading ? h('div', { key: 'loading', style: { ...S.type.hint, marginBottom: 4 } }, '加载中…') : null,
    props.error ? h('div', { key: 'error', style: { ...S.error, marginBottom: 4, wordBreak: 'break-all' } }, String(props.error)) : null,
    props.message ? h('div', { key: 'message', style: { ...S.type.hint, marginBottom: 4, color: S.text } }, String(props.message)) : null,
    h('div', { key: 'list', style: { maxHeight: 430, overflow: 'auto' } }, jobs.length === 0
    ? h('div', { key: 'empty', style: S.type.hint }, '还没有作业')
      : jobs.map(jobRow)),
  ])
}
