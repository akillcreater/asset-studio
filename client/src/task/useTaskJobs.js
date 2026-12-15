/**
 * 工作区异步队列数据（J4）。面板只在打开时读取；有非终态 job 时每 3 秒刷新。
 * 取消/重试都只发明确的用户操作，不自动重试。
 */
import { React } from '../react.js'

export function useTaskJobs(options) {
  const api = options.api
  const session = options.session
  const enabled = options.enabled === true
  const refreshBus = options.refreshBus

  const [jobs, setJobs] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState('')
  const [error, setError] = React.useState('')
  const [message, setMessage] = React.useState('')

  const load = React.useCallback(async () => {
    if (!api || typeof api.post !== 'function') return
    setLoading(true)
    try {
      const body = await api.post('job', { session, action: 'list' })
      if (body && body.error) throw new Error(body.error)
      setJobs(body && Array.isArray(body.jobs) ? body.jobs : [])
      setError('')
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally {
      setLoading(false)
    }
  }, [api, session])

  React.useEffect(() => {
    if (enabled) void load()
  }, [enabled, load])

  const jobSig = jobs.map((job) => [job.id, job.status, job.phase].join(':')).join('|')
  React.useEffect(() => {
    if (!enabled || jobSig === '') return undefined
    if (!jobs.some((job) => !['succeeded', 'failed', 'cancelled', 'interrupted'].includes(job.status))) return undefined
    const timer = setInterval(() => { void load() }, 3000)
    return () => clearInterval(timer)
  }, [enabled, jobSig, load, jobs])

  const act = React.useCallback(async (action, jobId) => {
    if (!api || typeof api.post !== 'function') return
    setBusy(jobId + ':' + action)
    setError('')
    setMessage('')
    try {
      const body = await api.post('job', { session, action, jobId })
      if (body && body.error) throw new Error(body.error)
      setMessage((action === 'cancel' ? '已提交取消请求：' : '已创建重试 job：') + String((body && body.job && body.job.id) || jobId))
      await load()
      if (refreshBus && typeof refreshBus.emit === 'function') refreshBus.emit()
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally {
      setBusy('')
    }
  }, [api, session, load, refreshBus])

  return {
    jobs,
    loading,
    busy,
    error,
    message,
    load,
    cancel: (jobId) => act('cancel', jobId),
    retry: (jobId) => act('retry', jobId),
  }
}
