/**
 * 任务详情里的 job 入口：只读 open jobs + 队列面板（J4）。
 * 队列的加载/取消/重试都在 useTaskJobs；本容器只持有是否打开。
 */
import { React, h } from '../react.js'
import { useTaskJobs } from '../task/useTaskJobs.js'
import { TaskJobs } from '../views/TaskJobs.js'
import { JobQueue } from '../views/JobQueue.js'
import { TaskBatchDialog } from './TaskBatchDialog.js'

export function TaskJobsPanel(props) {
  const [open, setOpen] = React.useState(false)
  const [batchOpen, setBatchOpen] = React.useState(false)
  const queue = useTaskJobs({ api: props.api, session: props.session, enabled: open, refreshBus: props.refreshBus })
  return [
    h(TaskJobs, { key: 'jobs', S: props.S, jobs: props.jobs || [], onOpenQueue: () => setOpen(true), onOpenBatch: () => setBatchOpen(true) }),
    h(JobQueue, {
      key: 'queue', S: props.S, open,
      jobs: queue.jobs, loading: queue.loading, busy: queue.busy, error: queue.error, message: queue.message,
      onClose: () => setOpen(false), onCancel: queue.cancel, onRetry: queue.retry,
    }),
    batchOpen ? h(TaskBatchDialog, {
      key: 'batch', S: props.S, api: props.api, session: props.session, taskId: props.taskId,
      inputs: props.inputs || [], onClose: () => setBatchOpen(false),
      onDone: () => { void queue.load(); if (props.refreshBus && typeof props.refreshBus.emit === 'function') props.refreshBus.emit() },
    }) : null,
  ]
}
