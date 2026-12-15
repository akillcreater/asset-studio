/**
 * 任务流程弹窗状态：取详情、打开/关闭、按节点跳段。
 * 5 步节点和下一步由 Host progress 提供，这里不再自己算进度。
 */
import { React } from '../react.js'
import { mark } from '../log.js'

export function useTaskFlow({ api, session, onOpenTask }) {
  const [flowOpen, setFlowOpen] = React.useState('')
  const [flowTask, setFlowTask] = React.useState(null)

  const openFlow = React.useCallback(async (taskId) => {
    setFlowOpen(taskId)
    setFlowTask(null)
    try {
      const body = await api.task(session, taskId)
      if (body && body.task) setFlowTask(body.task)
    } catch (failure) { mark('flow-fail', failure) }
  }, [api, session])

  const closeFlow = React.useCallback(() => {
    setFlowOpen('')
    setFlowTask(null)
  }, [])

  const jumpToStage = React.useCallback((stageId) => {
    const taskId = flowOpen
    setFlowOpen('')
    setFlowTask(null)
    if (taskId && onOpenTask) onOpenTask(taskId)
    setTimeout(() => {
      try {
        const node = document.querySelector('[data-ls-stage="' + stageId + '"]')
        if (node && node.scrollIntoView) node.scrollIntoView({ block: 'start', behavior: 'smooth' })
      } catch (error) { mark('jump-fail', error) }
    }, 80)
  }, [flowOpen, onOpenTask])

  return { flowOpen, flowTask, openFlow, closeFlow, jumpToStage }
}
