/**
 * workspace 路由（拆自 routes.js，P1b）。每个方法就是原来的 if 分支块，逻辑未改。
 * 需要的公共 helper / 依赖由 createWorkspaceOps(deps) 注入。
 */
import { addAssetInput, addInputFromLayer } from '../../core/workspace.js'
import { spriteSubject } from '../../domain/sprite-deliverable.js'
import { initialScene } from '../../domain/scene-deliverable.js'
import { readProjectBoard, boardView } from '../../domain/project-board.js'
import { recordPerf } from '../../core/perf.js'

export function createWorkspaceOps(deps) {
  const { addInput, adoptWorkspace, attachReference, commitWorkspace, createTaskWithReference, createWorkspace, getConfig, getTask, json, openWorkspace, path, publicConfig, readPointer, readRegistry, readWorkspaceManifest, removeInput, sessionOf, slugify, taskSummary, writePointer } = deps

  return {
    async workspace({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const perfStarted = performance.now()
        const pointer = readPointer(sessionId)
        const registry = readRegistry().recent
        if (pointer === null) return json({ workspace: null, tasks: [], registry, config: publicConfig() })
        const manifest = readWorkspaceManifest(pointer.path)
        const afterManifest = performance.now()
        if (manifest === null) {
          return json({ workspace: { path: pointer.path, missing: true }, tasks: [], registry, config: publicConfig(), error: '目录里没有工作区清单' })
        }
        let projectBoard = null
        const boardStarted = performance.now()
        try { projectBoard = boardView(readProjectBoard(pointer.path)) }
        catch (failure) { projectBoard = { revision: 0, updatedAt: '', updatedBy: '', now: null, waiting: [], backlog: [], done: [], error: String((failure && failure.message) || failure) } }
        const boardMs = performance.now() - boardStarted
        const tasks = (manifest.tasks || []).map((task) => taskSummary(pointer.path, task))
        const tasksDone = performance.now()
        const response = json({
          workspace: { path: pointer.path, name: manifest.name, id: manifest.workspaceId, revision: manifest.revision, setBy: pointer.setBy, at: pointer.at, git: manifest.git },
          tasks,
          registry,
          config: publicConfig(),
          projectBoard,
        })
        try {
          recordPerf({ source: 'server', kind: 'detail', op: 'workspace', ms: performance.now() - perfStarted, bytes: Number(response.headers.get('content-length')) || 0,
            detail: { readManifestMs: Math.round((afterManifest - perfStarted) * 10) / 10, tasksMs: Math.round((tasksDone - afterManifest - boardMs) * 10) / 10,
              boardMs: Math.round(boardMs * 10) / 10, taskCount: tasks.length, taskBytes: Buffer.byteLength(JSON.stringify(tasks), 'utf8') } })
        } catch (failure) { /* 观测不影响响应 */ }
        return response
    },

    async open({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId || !body.dir) return json({ error: '缺少 session 或 dir' }, 400)
        const opened = openWorkspace({ dir: String(body.dir), setBy: 'user' })
        writePointer(sessionId, opened.workspaceDir, { workspaceId: opened.manifest.workspaceId, setBy: 'user', note: body.note || '面板切换' })
        return json({ ok: true, workspace: { path: opened.workspaceDir, name: opened.manifest.name } })
    },

    async create({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const cfg = getConfig()
        const name = String(body.name || '').trim()
        const dir = body.dir ? path.resolve(String(body.dir)) : path.join(cfg.workspaceRoot, slugify(name || `workspace-${Date.now().toString(36)}`, 'workspace'))
        const created = await createWorkspace({ dir, name, setBy: 'user', useGit: body.git !== false })
        writePointer(sessionId, created.workspaceDir, { workspaceId: created.manifest.workspaceId, setBy: 'user', note: '面板新建' })
        return json({ ok: true, workspace: { path: created.workspaceDir, name: created.manifest.name }, git: created.git })
    },

    async adopt({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        if (!body.dir) return json({ error: '缺少 dir' }, 400)
        const adopted = await adoptWorkspace({ dir: String(body.dir), setBy: 'user' })
        writePointer(sessionId, adopted.workspaceDir, { workspaceId: adopted.manifest.workspaceId, setBy: 'user', note: '面板接管已有目录' })
        return json({ ok: true, workspace: { path: adopted.workspaceDir, name: adopted.manifest.name }, git: adopted.git })
    },

    async ref({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const taskId = String(body.taskId || '')
        const refPath = String(body.referencePath || '')
        if (taskId === '' || refPath === '') return json({ error: '缺少 taskId 或 referencePath' }, 400)
        const attached = attachReference(pointer.path, taskId, refPath, { createdBy: 'user' })
        let commit = { ok: true, message: '内容未变，未提交' }
        if (attached.changed) {
          commit = await commitWorkspace(pointer.path, 'ref ' + taskId + ' v' + attached.reference.revision + ' (panel)')
        }
        return json({
          ok: true, changed: attached.changed, reference: attached.reference,
          commit: commit.ok ? (attached.changed ? '已提交' : '内容未变，未提交') : commit.message,
        })
    },

    async input({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'input 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const taskId = String(body.taskId || '')
        const action = String(body.action || 'list')
        try {
          if (action === 'add') {
            const opts = { role: String(body.role || 'ref'), createdBy: 'user', allowDuplicate: body.allowDuplicate === true }
            const added = body.assetId
              ? addAssetInput(pointer.path, taskId, String(body.assetId), { ...opts, version: body.version })
              : (body.from ? addInputFromLayer(pointer.path, taskId, body.from, opts) : addInput(pointer.path, taskId, String(body.path || ''), opts))
            const commit = added.created ? await commitWorkspace(pointer.path, 'input add ' + taskId + ' ' + added.input.id) : { ok: true, message: '已有同文件，复用' }
            return json({ ok: true, inputs: added.inputs, input: added.input, created: added.created, duplicate: added.duplicate === true, commit: commit.ok ? (commit.message || '已提交') : commit.message })
          }
          if (action === 'remove') {
            const removed = removeInput(pointer.path, taskId, String(body.inputId || ''))
            await commitWorkspace(pointer.path, 'input remove ' + taskId + ' ' + String(body.inputId || ''))
            return json({ ok: true, inputs: removed.inputs })
          }
          const task = getTask(pointer.path, taskId)
          return json({ ok: true, inputs: (task.inputs || []).map((item) => ({ ...item, abs: path.join(pointer.path, item.path) })) })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async 'task-create'({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const title = String(body.title || '').trim()
        if (title === '') return json({ error: '任务标题不能为空' }, 400)
        const deliverableKind = String(body.deliverableKind || 'layer-stack')
        let spriteAssetId = ''
        let scene = undefined
        if (deliverableKind === 'sprite') {
          if (!body.spriteAssetId) return json({ error: 'sprite 交付任务需要 spriteAssetId' }, 400)
          if (body.referencePath) return json({ error: 'sprite 交付任务不能带 referencePath' }, 400)
          spriteAssetId = spriteSubject(pointer.path, String(body.spriteAssetId)).asset.id
        } else if (deliverableKind === 'scene') {
          if (body.referencePath) return json({ error: 'scene 任务不用 referencePath；素材通过 scene_apply 从资产池添加 clip' }, 400)
          try {
            scene = initialScene({ fps: body.sceneFps, durationFrames: body.sceneDurationFrames, background: body.sceneBackground })
          } catch (failure) {
            return json({ error: String((failure && failure.message) || failure) }, 400)
          }
        } else if (deliverableKind === 'audio') {
          if (body.referencePath) return json({ error: 'audio 任务不用 referencePath；用 audio_import 导入已有 wav，或 audio_run 调已注册 audio-op' }, 400)
        } else if (deliverableKind !== 'layer-stack') {
          return json({ error: 'deliverableKind 只支持 layer-stack / sprite / scene / audio：' + deliverableKind }, 400)
        }
        const created = createTaskWithReference(pointer.path, {
          title,
          referencePath: body.referencePath ? String(body.referencePath) : '',
          createdBy: 'user',
          templateId: body.template ? String(body.template) : undefined,
          canvas: body.canvas || null,
          deliverableKind: deliverableKind === 'layer-stack' ? undefined : deliverableKind,
          spriteAssetId: spriteAssetId || undefined,
          scene,
        })
        const commit = await commitWorkspace(pointer.path, 'task ' + created.taskId + ': ' + created.title + ' (panel)')
        return json({
          ok: true, taskId: created.taskId, title: created.title, revision: created.revision,
          deliverableKind: created.deliverableKind, spriteAssetId: created.spriteAssetId,
          ...(scene ? { sceneRevision: 0 } : {}),
          reference: created.reference, commit: commit.ok ? '已提交' : commit.message,
        })
    },
  }
}
