/**
 * 任务数据 hook：把 TaskDetail 里的"远端数据 + 加载副作用"收在一处。
 *
 * 负责：
 *   - detail / detailWs / keeps / refFile / error / message / exporting
 *   - load()（初始加载 + refreshBus 重载）
 *   - 运行中每秒计时（runTick）
 *   - keeps 跟随 detail 同步
 *
 * 不负责：git 状态（由 git-state 单例提供，dirtyPaths 作为入参）、
 *         选择/弹窗等纯 UI 状态（后续 useTaskUi）。
 */
import { React } from '../react.js'
import { debug, info, warn } from '../trace.js'
import { mark } from '../log.js'

export function useTaskData(options) {
  const session = options.session
  const taskId = options.taskId
  const api = options.api
  const refreshBus = options.refreshBus
  const dirtyPaths = Array.isArray(options.dirtyPaths) ? options.dirtyPaths : []

  const [detail, setDetail] = React.useState(null)
  const [detailWs, setDetailWs] = React.useState('')
  const [refFile, setRefFile] = React.useState(null)
  const [keeps, setKeeps] = React.useState([])
  const [error, setError] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [exporting, setExporting] = React.useState(false)
  const [runTick, setRunTick] = React.useState(Date.now())
  const [revisionTick, setRevisionTick] = React.useState(0)

  const load = React.useCallback(async () => {
    debug('task-load', 'start ' + taskId)
    try {
      const body = await api.task(session, taskId)
      if (body.error) throw new Error(body.error)
      setDetail(body.task)
      setDetailWs(body.workspaceDir || '')
      setError('')
      info('task-load-done', taskId + ' rev=' + String(body.task && body.task.revision))
    } catch (failure) {
      mark('task-fail', failure)
      warn('task-fail', String((failure && failure.message) || failure))
      setError(String((failure && failure.message) || failure))
    }
  }, [api, session, taskId])

  React.useEffect(() => {
    void load()
    if (!refreshBus || typeof refreshBus.on !== 'function') return undefined
    return refreshBus.on(() => { void load() })
  }, [load, refreshBus])

  React.useEffect(() => {
    if (detail && Array.isArray(detail.keeps)) setKeeps(detail.keeps)
  }, [detail])

  const openJobSig = (detail && Array.isArray(detail.jobs) ? detail.jobs : []).map((job) => [job.id, job.status, job.phase].join(':')).join('|')
  React.useEffect(() => {
    // 外部智能体工具（task_import 等）不会发 refreshBus；详情打开时可见期轻量轮询，避免轮次/阶段停在旧快照。
    const timer = setInterval(() => {
      try { if (document.visibilityState !== 'visible') return } catch (error) { /* ignore */ }
      void load()
    }, openJobSig === '' ? 5000 : 3000)
    return () => clearInterval(timer)
  }, [openJobSig, load])

  React.useEffect(() => {
    const stages = (detail && detail.stages) || []
    const layersStage = stages.find((stage) => stage.id === 'layers')
    if (!layersStage || layersStage.status !== 'running') return undefined
    const timer = setInterval(() => setRunTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [detail])

  const refAbs = detail && detail.reference ? detail.reference.abs : ''
  React.useEffect(() => {
    if (!refAbs) { setRefFile(null); return undefined }
    let live = true
    void api.fileinfo(session, refAbs).then((body) => { if (live && body && body.ok) setRefFile(body) }, () => {})
    return () => { live = false }
  }, [api, session, refAbs, dirtyPaths.join('|')])

  return {
    detail,
    detailWs,
    refFile,
    keeps,
    setKeeps,
    error,
    setError,
    message,
    setMessage,
    exporting,
    setExporting,
    revisionTick,
    bumpRevision: () => setRevisionTick((value) => value + 1),
    runTick,
    load,
  }
}
