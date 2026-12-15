/**
 * stage 路由（拆自 routes.js，P1b）。每个方法就是原来的 if 分支块，逻辑未改。
 * 需要的公共 helper / 依赖由 createStageOps(deps) 注入。
 */
export function createStageOps(deps) {
  const { cleanLayer, fs, getConfig, getTask, json, mergeLayers, path, readPointer, runDeliver, runExport, sessionOf } = deps

  return {
    async derive({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'derive 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const outcome = await cleanLayer({
            workspaceDir: pointer.path, task, resultId: body.resultId, index: Number(body.index),
            prompt: String(body.prompt || ''), seed: body.seed, script: String(body.script || ''), cfg: getConfig(),
          })
          return json({ ok: true, ...outcome })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async stagerun({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'stagerun 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const outcome = await runScriptStage({ workspaceDir: pointer.path, task, stageId: String(body.stageId), cfg: getConfig() })
          return json({ ok: true, ...outcome })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async merge({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'merge 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const outcome = await mergeLayers({
            workspaceDir: pointer.path, task, cfg: getConfig(),
            layers: body.layers || [], name: String(body.name || ''), flatten: body.flatten === true,
          })
          return json({ ok: true, ...outcome })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async export({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const result = await runExport({
            workspaceDir: pointer.path,
            task,
            cfg: getConfig(),
            formats: String(body.formats || ''),
            name: String(body.name || ''),
            resultId: String(body.resultId || ''),
            capability: String(body.capability || ''),
            params: body.params && typeof body.params === 'object' ? body.params : {},
          })
          return json({ ok: true, ...result })
        } catch (error) {
          return json({ error: String((error && error.message) || error) }, 400)
        }
    },

    async deliver({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'deliver 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const result = await runDeliver({ workspaceDir: pointer.path, task, note: String(body.note || ''), by: 'user', exportId: String(body.exportId || '') })
          return json({ ok: true, ...result })
        } catch (error) {
          return json({ error: String((error && error.message) || error) }, 400)
        }
    },

    async deliverinfo({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId || url.searchParams.get('taskId')))
        const deliverStage = (task.stages || []).find((stage) => stage.id === 'deliver') || { results: [] }
        const list = deliverStage.results || []
        const wanted = String(body.deliverId || url.searchParams.get('deliverId') || '')
        const result = wanted ? list.find((item) => item.id === wanted) : list[list.length - 1]
        if (!result) return json({ error: '还没有交付记录' }, 404)
        const dirAbs = path.join(pointer.path, result.dir)
        const docPath = path.join(dirAbs, 'deliver.json')
        let doc = null
        try { doc = JSON.parse(fs.readFileSync(docPath, 'utf8')) } catch (readError) {
          return json({ error: '读不到交付单：' + String(readError.message || readError) }, 500)
        }
        const files = (doc.files || []).map((item) => ({ ...item, abs: path.join(pointer.path, item.path) }))
        const previewAbs = doc.preview ? path.join(pointer.path, doc.preview) : ''
        return json({ ok: true, doc, files, dirAbs, previewAbs, deliverId: result.id })
    },
  }
}
