/**
 * B-20：批量计划 / 入队的面板路由。只包 JSON 转接；判定仍在 domain/batch-jobs.js。
 */
import { planBatch, enqueueBatchAtomic } from '../../domain/batch-jobs.js'
import { ensureJobWorkspace } from '../../domain/job-runtime.js'

export function createBatchOps(deps) {
  const { json, sessionOf, readPointer } = deps
  return {
    async batch({ request, url, body }) {
      if (request.method !== 'POST') return json({ error: 'batch 需要 POST' }, 400)
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      const action = String(body.action || 'plan')
      try {
        if (action === 'plan') return json({ ok: true, ...planBatch(pointer.path, body.items) })
        if (action === 'enqueue') {
          const result = await enqueueBatchAtomic(pointer.path, body.items, { by: 'user', sessionId })
          if (result.jobs && result.jobs.length > 0) ensureJobWorkspace(pointer.path)
          return json(result)
        }
        return json({ error: 'action 只支持 plan / enqueue' }, 400)
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },
  }
}
