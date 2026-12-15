/**
 * B-2 / C3：面板「让智能体接着做」。
 * 预览 = 只读摘要；发送 = 用户确认意图后新建普通 DSH 会话、继承资产工作区指针并投递交接消息。
 */
import { randomUUID } from 'node:crypto'

import { readManifest } from '../../core/workspace.js'
import { openJobs } from '../../domain/job-ledger.js'
import { handoffPreview, handoffPrompt } from '../../domain/handoff.js'

function taskPreview({ workspaceDir, taskId }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const task = (manifest.tasks || []).find((item) => item.id === taskId)
  if (!task) throw new Error('没有这个任务：' + taskId)
  const jobs = openJobs(workspaceDir, { taskId })
  return { manifest, task, jobs, preview: handoffPreview({ workspaceDir, task, revision: manifest.revision, jobs }) }
}

export function createHandoffOps(deps) {
  const { json, sessionOf, readPointer, writePointer, getSessionController, getWorkspaceRegistry } = deps

  return {
    async handoff({ request, url, body }) {
      if (request.method !== 'POST') return json({ error: 'handoff 需要 POST' }, 400)
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      const taskId = String(body.taskId || '')
      const action = String(body.action || 'preview')
      const state = taskPreview({ workspaceDir: pointer.path, taskId })
      if (action === 'preview') {
        return json({ ok: true, preview: state.preview })
      }
      if (action !== 'send') return json({ error: '未知 handoff action：' + action }, 400)

      const intent = String(body.intent || '').trim()
      if (intent.length < 2) return json({ error: '请先写一句接下来要智能体做什么（至少 2 个字）' }, 400)
      if (body.stateToken && String(body.stateToken) !== state.preview.stateToken) {
        return json({ error: '任务状态已经变化，请关闭交接卡，重新打开后再确认。' }, 409)
      }
      const controller = typeof getSessionController === 'function' ? getSessionController() : null
      if (!controller || typeof controller.create !== 'function' || typeof controller.prompt !== 'function') {
        return json({ error: '当前 DSH 环境没有提供 sessionController，无法新建会话；可继续用复制指令（C1）。' }, 503)
      }

      let cwd = pointer.path
      let workspaceId = ''
      try {
        const summaries = await controller.list({}, request.signal || new AbortController().signal)
        const current = (summaries && summaries.items || []).find((item) => String(item.sessionId) === sessionId)
        if (current && current.cwd) cwd = String(current.cwd)
      } catch { /* 读不到 summary 时退回资产工作区路径，不阻塞创建 */ }
      try {
        const registry = typeof getWorkspaceRegistry === 'function' ? getWorkspaceRegistry() : null
        const list = registry && typeof registry.list === 'function' ? registry.list() : []
        const owner = (list || []).find((item) => Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId))
        if (owner && owner.id) workspaceId = String(owner.id)
      } catch { /* cwd 仍能创建普通会话；workspace 归属只是更精确 */ }
      try {
        // DSH sessionController.create 明确要求 workspaceId 与 cwd 二选一。
        const created = await controller.create(workspaceId ? { workspaceId } : { cwd })
        if (!created || !created.sessionId) throw new Error('sessionController.create 没有返回 sessionId')
        const newSessionId = String(created.sessionId)
        writePointer(newSessionId, pointer.path, { setBy: 'agent', note: 'C3 交接 from ' + sessionId + ' · ' + taskId })
        const prompt = handoffPrompt({ preview: state.preview, intent, sourceSessionId: sessionId, workspaceDir: pointer.path })
        try {
          await controller.prompt({ requestId: randomUUID(), sessionId: newSessionId, mode: 'queue', content: [{ type: 'text', text: prompt }] }, request.signal || new AbortController().signal)
        } catch (failure) {
          throw new Error('新会话已创建但交接消息发送失败：' + String((failure && failure.message) || failure) + '（会话 ' + newSessionId + '）')
        }
        return json({ ok: true, sessionId: newSessionId, stateToken: state.preview.stateToken, prompt })
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },
  }
}
