import { setTaskCanvas, setTasksArchived } from '../../domain/tasks.js'
import { jobRequest } from '../../domain/job-ledger.js'
import { ensureJobWorkspace } from '../../domain/job-runtime.js'
import { AUDIO_EXT } from '../../core/audio-assets.js'
import { FONT_EXT } from '../../core/font-assets.js'
import { applySceneOps } from '../../domain/scene-deliverable.js'
import { setAudioKeep } from '../../domain/audio-deliverable.js'
import {
  addSceneMaterialVersion, confirmSceneMaterial, createSceneMaterialFromTask, createSceneMaterialGroup, deleteSceneMaterialGroup,
  deprecateSceneMaterial, getSceneMaterial, insertSceneMaterial, listSceneMaterialGroups, listSceneMaterials,
  updateSceneMaterialGroup, updateSceneMaterialMeta,
} from '../../domain/scene-materials.js'
import { getFlowView, listFlowViews } from '../../domain/flows.js'
/**
 * task 路由（拆自 routes.js，P1b）。每个方法就是原来的 if 分支块，逻辑未改。
 * 需要的公共 helper / 依赖由 createTaskOps(deps) 注入。
 */
export function createTaskOps(deps) {
  const { ORIGINAL_DIR, allowExtraRoot, logOpen, readOpenLog, adoptResult, allowPath, auditTask, buildTaskDetail, commitWorkspace, confirmStack, execFile, fs, getConfig, getTask, isConfirmed, json, layerFileHashes, path, pickStageResult, readManifest, readPointer, removeStageResult, sessionOf, setKeep, setStageStatus, sha256File, updateStageResult, updateTask, writeManifest } = deps

  const ops = {
  async job({ request, url, body }) {
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    const input = request.method === 'GET'
      ? {
        action: url.searchParams.get('action') || 'list',
        jobId: url.searchParams.get('jobId') || '',
        taskId: url.searchParams.get('taskId') || '',
        status: url.searchParams.get('status') || '',
      }
      : body
    try {
      const result = await jobRequest(pointer.path, { ...input, sessionId: input.sessionId || sessionId, by: input.by || 'user' })
      if (String(input.action || 'list') === 'retry' && result.job) ensureJobWorkspace(pointer.path)
      return json({ ok: true, ...result })
    } catch (failure) {
      return json({ error: String((failure && failure.message) || failure) }, 400)
    }
  },

  async context({ request, url, body }) {
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    try {
      const task = getTask(pointer.path, String(body.taskId || url.searchParams.get('taskId') || ''))
      const { buildTaskContext } = await import('../../domain/context.js')
      const refs = Array.isArray(body.refs) ? body.refs.map(String) : (body.ref ? [String(body.ref)] : [])
      return json({ ok: true, context: buildTaskContext({ workspaceDir: pointer.path, task, refs }) })
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  },

  async publish({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'publish 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    try {
      const task = getTask(pointer.path, String(body.taskId))
      const { runPublish } = await import('../../domain/publish.js')
      const { acquireLock } = await import('../../core/lock.js')
      const lock = acquireLock(pointer.path, task.id + '-publish', { label: '这个任务的发布', by: 'user' })
      const out = await (async () => {
        try { return await runPublish({
        workspaceDir: pointer.path, task,
        exportId: String(body.exportId || ''), dir: String(body.dir || ''),
        name: String(body.name || ''), includePreview: body.includePreview === true,
          overwrite: body.overwrite === true, by: 'user',
        }) } finally { lock.release() }
      })()
      return json({ ok: true, ...out })
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  },

  async exportdir({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'exportdir 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    try {
      const task = getTask(pointer.path, String(body.taskId))
      const { exportToNewSubdirectory } = await import('../../domain/export-dir.js')
      const { acquireLock } = await import('../../core/lock.js')
      const lock = acquireLock(pointer.path, task.id + '-publish', { label: '这个任务的导出到目录', by: 'user' })
      try {
        const out = await exportToNewSubdirectory({
          workspaceDir: pointer.path, task,
          exportId: String(body.exportId || ''), parentDir: String(body.parentDir || ''),
          name: String(body.name || ''), by: 'user',
        })
        return json({ ok: true, ...out })
      } finally { lock.release() }
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  },

  /** 拖拽兜底：浏览器拿不到绝对路径时，把字节传进来存成工作区 refs/ 下的文件。 */
  async upload({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'upload 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    const taskId = String(body.taskId || '')
    const name = String(body.name || 'upload.png')
    const dataUrl = String(body.dataUrl || '')
    const imageMatch = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|bmp));base64,([A-Za-z0-9+/=]+)$/)
    const audioMatch = imageMatch ? null : dataUrl.match(/^data:audio\/(mpeg|mp3|wav|x-wav|wave|mp4|m4a|aac|ogg|flac|webm);base64,([A-Za-z0-9+/=]+)$/)
    const fontMatch = imageMatch || audioMatch ? null : dataUrl.match(/^data:font\/(ttf|otf|sfnt);base64,([A-Za-z0-9+/=]+)$/)
    if (!imageMatch && !audioMatch && !fontMatch) return json({ error: '只接受图片、音频或字体（ttf/otf）的 dataUrl' }, 400)
    const match = imageMatch || audioMatch || fontMatch
    let ext = ''
    let isAudio = false
    let isFont = false
    if (imageMatch) {
      ext = match[1] === 'image/jpeg' ? '.jpg' : match[1] === 'image/png' ? '.png' : match[1] === 'image/webp' ? '.webp' : '.bmp'
    } else if (audioMatch) {
      const byName = path.extname(name).toLowerCase()
      const byMime = { mpeg: '.mp3', mp3: '.mp3', wav: '.wav', 'x-wav': '.wav', wave: '.wav', mp4: '.m4a', m4a: '.m4a', aac: '.aac', ogg: '.ogg', flac: '.flac', webm: '.webm' }
      ext = AUDIO_EXT.has(byName) ? byName : (byMime[match[1]] || '')
      if (ext === '') return json({ error: '无法识别音频扩展名：' + name }, 400)
      isAudio = true
    } else {
      const byName = path.extname(name).toLowerCase()
      ext = FONT_EXT.has(byName) ? byName : (match[1] === 'otf' ? '.otf' : '.ttf')
      isFont = true
    }
    const safe = name.replace(/[^\w.-]+/g, '_').replace(/\.[^.]*$/, '').slice(0, 40) || 'upload'
    const relDir = path.posix.join('refs', taskId || 'misc')
    const rel = path.posix.join(relDir, Date.now().toString(36) + '-' + safe + ext)
    const abs = path.join(pointer.path, rel)
    try {
      const buffer = Buffer.from(match[2], 'base64')
      const limit = isAudio ? 64 * 1024 * 1024 : isFont ? 32 * 1024 * 1024 : 24 * 1024 * 1024
      if (buffer.length > limit) return json({ error: (isAudio ? '音频太大（>64MB）' : isFont ? '字体太大（>32MB）' : '图片太大（>24MB）') }, 400)
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      fs.writeFileSync(abs, buffer)
      console.log('[asset-studio] upload ' + rel + ' (' + buffer.length + 'B)')
      return json({ ok: true, path: rel.split(path.sep).join('/'), abs })
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  },

  async 'import-layer'({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'import-layer 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    // 用户显式拖入/粘贴的图片：把它所在目录加入本次允许范围（相当于"用户选过这个目录"）
    if (body.path) {
      try { allowExtraRoot(path.dirname(path.resolve(String(body.path)))) } catch (error) { /* 路径非法就交给下面报错 */ }
    }
    try {
      const { importForTask } = await import('../../domain/import-layer.js')
      const imported = await importForTask({
        workspaceDir: pointer.path, taskId: String(body.taskId),
        source: { path: body.path ? String(body.path) : '', inputId: body.inputId ? String(body.inputId) : '' },
        name: String(body.name || ''), group: String(body.group || ''), by: 'user',
      })
      return json({ ok: true, ...imported })
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  },

    async canvas({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'canvas 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    try {
      const task = getTask(pointer.path, String(body.taskId || ''))
      const outcome = setTaskCanvas({ workspaceDir: pointer.path, task, canvas: body.canvas || body })
      const commit = outcome.changed ? await commitWorkspace(pointer.path, 'canvas ' + task.id + ' ' + outcome.canvas.w + 'x' + outcome.canvas.h) : { ok: true, message: '未变化' }
      return json({ ok: true, changed: outcome.changed, canvas: outcome.canvas, canvasChangedAt: outcome.canvasChangedAt, commit: commit.ok ? (commit.message || '已提交') : commit.message })
    } catch (failure) {
      return json({ error: String((failure && failure.message) || failure) }, 400)
    }
  },

  async taskarchive({ request, url, body }) {
    if (request.method !== 'POST') return json({ error: 'taskarchive 需要 POST' }, 400)
    const sessionId = sessionOf(url, body)
    if (!sessionId) return json({ error: '缺少 session' }, 400)
    const pointer = readPointer(sessionId)
    if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
    try {
      const taskId = String(body.taskId || '')
      const archived = body.archived !== false
      if (Array.isArray(body.taskIds)) {
        const result = setTasksArchived({ workspaceDir: pointer.path, taskIds: body.taskIds, archived, reason: body.reason || '', by: 'user' })
        let commit = { ok: true, message: '内容未变，未提交' }
        if (result.changed > 0) commit = await commitWorkspace(pointer.path, (archived ? 'task archive bulk ' : 'task restore bulk ') + result.changed)
        return json({ ok: result.failed === 0, ...result, commit: commit.ok ? (commit.message || '已提交') : commit.message })
      }
      const result = updateTask(pointer.path, taskId, { archivedAt: archived ? new Date().toISOString() : null, archivedBy: archived ? 'user' : '', archivedReason: archived ? String(body.reason || '') : '' })
      const commit = await commitWorkspace(pointer.path, (archived ? 'task archive ' : 'task restore ') + taskId)
      return json({ ok: true, task: result.task, archived, commit: commit.ok ? (commit.message || '已提交') : commit.message })
    } catch (failure) {
      return json({ error: String((failure && failure.message) || failure) }, 400)
    }
  },

  async task({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        const taskId = url.searchParams.get('taskId') || body.taskId
        if (!sessionId || !taskId) return json({ error: '缺少 session 或 taskId' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(taskId))
        return json({ workspaceDir: pointer.path, task: buildTaskDetail(pointer.path, task) })
    },

    /** 导演台场景编辑（写；路由层按非只读 op 自动进工作区写队列）。 */
    async scene({ request, url, body }) {
      if (request.method !== 'POST') return json({ error: 'scene 需要 POST' }, 400)
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      try {
        const task = getTask(pointer.path, String(body.taskId || ''))
        if (task.deliverableKind !== 'scene') return json({ error: '不是导演台场景任务：' + task.id }, 400)
        const result = await applySceneOps({
          workspaceDir: pointer.path, task, ops: body.ops,
          expectedSceneRevision: body.expectedSceneRevision === undefined ? undefined : Number(body.expectedSceneRevision),
          by: 'user',
        })
        return json({ ok: true, ...result })
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },

    /** 导演台素材库（v0 纯代码）：list 只读 / insert 写；write-scope 按 action 区分。 */
    async 'scene-materials'({ request, url, body }) {
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      try {
        const action = String(body.action || (request.method === 'GET' ? url.searchParams.get('action') || 'list' : 'list'))
        if (action === 'insert') {
          if (request.method !== 'POST') return json({ error: 'scene-materials insert 需要 POST' }, 400)
          const result = await insertSceneMaterial({
            workspaceDir: pointer.path, taskId: String(body.taskId || ''), materialId: String(body.materialId || ''),
            version: body.version, atFrame: body.atFrame,
            expectedSceneRevision: body.expectedSceneRevision === undefined ? undefined : Number(body.expectedSceneRevision), by: 'user',
          })
          return json({ ok: true, ...result })
        }
        if (action === 'list') {
          const filters = { status: body.status, tag: body.tag, groupId: body.groupId, query: body.query }
          if (body.taskId) filters.taskId = String(body.taskId)
          const materials = listSceneMaterials(pointer.path, filters)
          const groups = listSceneMaterialGroups(pointer.path)
          return json({ ok: true, materials, groups, count: materials.length })
        }
        if (action === 'get') {
          const material = getSceneMaterial(pointer.path, String(body.materialId || ''), { taskId: body.taskId || undefined, includeCode: false })
          return json({ ok: true, material })
        }
        if (action === 'create') {
          const material = createSceneMaterialFromTask({
            workspaceDir: pointer.path, taskId: String(body.taskId || ''), layerIds: body.layerIds, clipIds: body.clipIds, name: body.name,
            note: body.note, tags: body.tags, groupIds: body.groupIds, by: 'user',
          })
          const commit = await commitWorkspace(pointer.path, 'scene material create ' + material.materialId)
          return json({ ok: true, material, commit: commit.message })
        }
        if (action === 'update') {
          const material = updateSceneMaterialMeta({
            workspaceDir: pointer.path, materialId: String(body.materialId || ''),
            patch: { name: body.name, note: body.note, tags: body.tags, groupIds: body.groupIds }, by: 'user',
          })
          const commit = await commitWorkspace(pointer.path, 'scene material update ' + material.materialId)
          return json({ ok: true, material, commit: commit.message })
        }
        if (action === 'confirm') {
          const material = confirmSceneMaterial({
            workspaceDir: pointer.path, materialId: String(body.materialId || ''), version: body.version, note: body.note, by: 'user',
          })
          const commit = await commitWorkspace(pointer.path, 'scene material confirm ' + material.materialId + '@v' + material.currentVersion)
          return json({ ok: true, material, commit: commit.message })
        }
        if (action === 'new-version') {
          const material = addSceneMaterialVersion({
            workspaceDir: pointer.path, materialId: String(body.materialId || ''), taskId: String(body.taskId || ''),
            layerIds: body.layerIds, clipIds: body.clipIds, note: body.note, by: 'user',
          })
          const commit = await commitWorkspace(pointer.path, 'scene material new version ' + material.materialId + '@v' + material.currentVersion)
          return json({ ok: true, material, commit: commit.message })
        }
        if (action === 'deprecate') {
          const material = deprecateSceneMaterial({ workspaceDir: pointer.path, materialId: String(body.materialId || ''), note: body.note, by: 'user' })
          const commit = await commitWorkspace(pointer.path, 'scene material deprecate ' + material.materialId)
          return json({ ok: true, material, commit: commit.message })
        }
        if (action === 'group-create') {
          const group = createSceneMaterialGroup({ workspaceDir: pointer.path, name: body.name, note: body.note, by: 'user' })
          const commit = await commitWorkspace(pointer.path, 'scene material group create ' + group.groupId)
          return json({ ok: true, group, commit: commit.message })
        }
        if (action === 'group-update') {
          const group = updateSceneMaterialGroup({ workspaceDir: pointer.path, group: String(body.groupId || ''), patch: { name: body.name, note: body.note } })
          const commit = await commitWorkspace(pointer.path, 'scene material group update ' + group.groupId)
          return json({ ok: true, group, commit: commit.message })
        }
        if (action === 'group-delete') {
          const removed = deleteSceneMaterialGroup({ workspaceDir: pointer.path, group: String(body.groupId || '') })
          const commit = await commitWorkspace(pointer.path, 'scene material group delete ' + removed.groupId)
          return json({ ok: true, ...removed, commit: commit.message })
        }
        return json({ error: 'scene-materials action 只能是 list / get / insert / create / update / confirm / new-version / deprecate / group-create / group-update / group-delete' }, 400)
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },

    /** 工作区级制作流程 Flow（B-86）：只读列表 / 单流程详情；写入走 flow_apply 工具。 */
    async flows({ request, url, body }) {
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      try {
        const action = String(body.action || 'list')
        if (action === 'list') return json({ ok: true, ...listFlowViews(pointer.path) })
        if (action === 'get') {
          if (!body.flowId) return json({ error: 'flows get 需要 flowId' }, 400)
          return json({ ok: true, ...getFlowView(pointer.path, String(body.flowId), { detail: body.detail || 'overview', taskId: body.taskId }) })
        }
        return json({ error: 'flows action 只能是 list 或 get（写请用 flow_apply 工具）' }, 400)
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },

    async update({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'update 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const target = path.resolve(String(body.path || ''))
        if (!allowPath(target)) return json({ error: '路径不在允许范围：' + target }, 403)
        const relative = path.relative(pointer.path, target).split(path.sep).join('/')
        if (relative.startsWith('..')) return json({ error: '文件不在当前工作区里' }, 400)
        const recent = readOpenLog(pointer.path).find((item) => path.resolve(item.abs || path.join(pointer.path, item.path)) === target) || null
        const editorName = String(body.editor || (recent && recent.editor) || '')
        const by = String(body.by || 'user')
        const config = getConfig()
        const editorPath = String(config.editorPath || '').replace(/.*[\\/]/, '').replace(/\.exe$/i, '')
        const now = new Date()
        const stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') +
          ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
        const message = [
          'update ' + relative,
          '',
          '时间: ' + stamp,
          '编辑器: ' + (editorName || editorPath || '未记录'),
          '保存者: ' + (by === 'agent' ? '智能体' : '用户'),
        ].join('\n')
        logOpen(pointer.path, target, editorName || editorPath, by)
        const commit = await commitWorkspace(pointer.path, message, [relative, '.assetstudio/open-log.json'])

        // 外部编辑回流：刷新清单里该层的 sha256（溯源与磁盘一致），并提示确认是否失效
        let layersTouched = 0
        let confirmInvalidated = false
        const after = readManifest(pointer.path)
        let touchedTask = null
        for (const item of (after.tasks || [])) {
          for (const stage of (item.stages || [])) {
            for (const result of (stage.results || [])) {
              for (const layer of (result.layers || [])) {
                const abs = (String(layer.path || '').split('/')[0] === 'tasks')
                  ? path.join(pointer.path, String(layer.path))
                  : path.join(pointer.path, result.dir || '', String(layer.path || ''))
                if (path.resolve(abs) !== target) continue
                const sha = sha256File(target)
                if (sha && sha !== layer.sha256) {
                  layer.sha256 = sha
                  layer.updatedAt = new Date().toISOString()
                  layer.updatedBy = by
                  layersTouched += 1
                  touchedTask = item
                }
              }
            }
          }
        }
        if (touchedTask) {
          const confirmState = isConfirmed(touchedTask, pointer.path)
          confirmInvalidated = !confirmState.confirmed
          writeManifest(pointer.path, after)
          await commitWorkspace(pointer.path, 'update ' + relative + ' (sha 刷新)')
        }
        return json({ ok: commit.ok, message: commit.message, hash: commit.hash || '', commitMessage: message, layersTouched, confirmInvalidated })
    },

    async original({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'original 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const target = path.resolve(String(body.path || ''))
        if (!allowPath(target)) return json({ error: '路径不在允许范围：' + target }, 403)
        const relative = path.relative(pointer.path, target).split(path.sep).join('/')
        if (relative.startsWith('..')) return json({ error: '文件不在当前工作区里' }, 400)
        // 原始快照就放在文件旁边的 .original/ 里（与 result 目录结构无关）
        const snapshot = path.join(path.dirname(target), ORIGINAL_DIR, path.basename(target))
        if (!fs.existsSync(snapshot)) return json({ error: '这一层没有原始快照（旧轮次或派生结果可能没有）' }, 400)
        fs.copyFileSync(snapshot, target)
        // 先同步清单 sha，再一起提交（否则 workspace.json 会留在未提交状态）
        const afterRestore = readManifest(pointer.path)
        let shaTouched = false
        for (const item of (afterRestore.tasks || [])) {
            for (const stage of (item.stages || [])) {
                for (const result of (stage.results || [])) {
                    for (const layer of (result.layers || [])) {
                        const abs = (String(layer.path || '').split('/')[0] === 'tasks')
                            ? path.join(pointer.path, String(layer.path))
                            : path.join(pointer.path, result.dir || '', String(layer.path || ''))
                        if (path.resolve(abs) !== target) continue
                        layer.sha256 = sha256File(target)
                        layer.updatedAt = new Date().toISOString()
                        layer.updatedBy = 'user'
                        shaTouched = true
                    }
                }
            }
        }
        if (shaTouched) writeManifest(pointer.path, afterRestore)
        const now = new Date()
        const stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') +
          ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
        const commitPaths = shaTouched ? [relative, '.assetstudio/workspace.json'] : [relative]
        const commit = await commitWorkspace(pointer.path, [
          'restore ' + relative,
          '',
          '时间: ' + stamp,
          '来源: .original 快照',
          '保存者: 用户',
        ].join('\n'), commitPaths)
        return json({
            ok: true,
            path: relative,
            committed: commit.ok === true,
            hash: commit.hash || '',
            message: commit.ok
                ? '已恢复并提交原始版本（确认已失效，请重新确认这版）'
                : '已恢复原始版本，但自动提交失败：' + commit.message,
        })
    },

    async audit({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const taskId = String(url.searchParams.get('taskId') || (body && body.taskId) || '')
        try {
          const task = getTask(pointer.path, taskId)
          return json({ ok: true, ...auditTask({ workspaceDir: pointer.path, task }) })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async keepmeta({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'keepmeta 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        const resultId = String(body.resultId || '')
        const index = Number(body.index)
        const name = String(body.name || '').trim()
        const group = String(body.group || '').trim()
        const keeps = (task.keeps || []).map((item) => {
          if (item.resultId !== resultId || Number(item.index) !== index) return item
          const next = { ...item }
          if (name) next.name = name
          else delete next.name
          if (group) next.group = group
          else delete next.group
          return next
        })
        if (!keeps.some((item) => item.resultId === resultId && Number(item.index) === index)) {
          return json({ error: '这一层不在层栈里' }, 400)
        }
        updateTask(pointer.path, task.id, { keeps })
        const commit = await commitWorkspace(pointer.path, 'keepmeta ' + task.id + ' ' + resultId + '#' + index)
        return json({ ok: true, keeps, commit: commit.ok ? '已提交' : commit.message })
    },

    async revert({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'revert 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const target = path.resolve(String(body.path || ''))
        if (!allowPath(target)) return json({ error: '路径不在允许范围：' + target }, 403)
        const relative = path.relative(pointer.path, target).split(path.sep).join('/')
        if (relative.startsWith('..')) return json({ error: '文件不在当前工作区里' }, 400)
        const run = (args) => new Promise((resolve) => {
          execFile('git', ['-C', pointer.path, ...args], { timeout: 15000, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (error, stdout, stderr) => resolve({ code: error ? (error.code || 1) : 0, out: String(stdout || '').trim(), err: String(stderr || '').trim() }))
        })
        const check = await run(['ls-files', '--error-unmatch', '--', relative])
        if (check.code !== 0) return json({ error: '这个文件不在 git 跟踪里，无法回退' }, 400)
        const restore = await run(['checkout', '--', relative])
        if (restore.code !== 0) return json({ error: '回退失败：' + (restore.err || 'git checkout 出错') }, 400)
        return json({ ok: true, path: relative, message: '已回退到已提交版本' })
    },

    async bbox({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'bbox 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        const resultId = String(body.resultId || '')
        const index = Number(body.index)
        const next = body.bbox || {}
        const canvas = task.canvas || { w: 512, h: 512 }
        const clamp = (value, max) => Math.max(0, Math.min(Number.isFinite(Number(value)) ? Number(value) : 0, max))
        // 宽高只认文件真实像素：定位只改 x/y，客户端传的 w/h 一律忽略
        let w = Math.max(1, clamp(next.w === undefined ? canvas.w : next.w, canvas.w))
        let h = Math.max(1, clamp(next.h === undefined ? canvas.h : next.h, canvas.h))
        try {
          const result = (task.stages || []).flatMap((stage) => stage.results || []).find((row) => row.id === resultId)
          const layer = result && (result.layers || []).find((row) => Number(row.index) === index)
          if (layer) {
            const rel = String(layer.path || '')
            const abs = rel === '' ? '' : (rel.split('/')[0] === 'tasks' ? path.join(pointer.path, rel) : path.join(pointer.path, result.dir || '', rel))
            const { imageSizeFile } = await import('../../core/artifacts.js')
            const natural = abs ? imageSizeFile(abs) : null
            if (natural && natural.w > 0 && natural.h > 0) { w = natural.w; h = natural.h }
          }
        } catch (error) { /* 读不到尺寸时回落到传入值 */ }
        const bbox = {
          x: Math.max(0, Math.min(canvas.w - w, clamp(next.x, canvas.w))),
          y: Math.max(0, Math.min(canvas.h - h, clamp(next.y, canvas.h))),
          w, h,
        }
        const keeps = (task.keeps || []).map((item) => (
          item.resultId === resultId && Number(item.index) === index ? { ...item, bbox } : item
        ))
        if (!keeps.some((item) => item.resultId === resultId && Number(item.index) === index)) {
          return json({ error: '这一层不在保留清单里：先保留再定位' }, 400)
        }
        updateTask(pointer.path, task.id, { keeps })
        const commit = await commitWorkspace(pointer.path, 'bbox ' + task.id + ' ' + resultId + '#' + index)
        return json({ ok: true, bbox, commit: commit.ok ? '已提交' : commit.message })
    },

    async reorder({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'reorder 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        const keys = Array.isArray(body.keys) ? body.keys.map(String) : []
        const byKey = new Map((task.keeps || []).map((item) => [item.resultId + '#' + item.index, item]))
        if (keys.length !== byKey.size) return json({ error: '顺序必须覆盖全部保留层' }, 400)
        const next = keys.map((key) => {
          const item = byKey.get(key)
          if (!item) throw new Error('未知层：' + key)
          return item
        })
        const updated = updateTask(pointer.path, task.id, { keeps: next })
        return json({ ok: true, keeps: next, revision: updated.revision })
    },

    async keep({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'keep 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const outcome = task.deliverableKind === 'audio'
            ? setAudioKeep({
              workspaceDir: pointer.path, task, resultId: body.resultId,
              index: Number(body.index), on: body.on === undefined ? undefined : body.on === true, by: 'user',
            })
            : setKeep({
              workspaceDir: pointer.path, task, resultId: body.resultId,
              index: Number(body.index), on: body.on === undefined ? undefined : body.on === true, by: 'user',
            })
          return json({ ok: true, keeps: outcome.keeps, on: outcome.on })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async confirm({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'confirm 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        try {
          const outcome = await confirmStack({ workspaceDir: pointer.path, task, note: String(body.note || ''), by: 'user' })
          return json({ ok: true, decision: outcome.decision, commit: outcome.commit, assets: outcome.assets || [], warnings: outcome.warnings || [] })
        } catch (failure) {
          return json({ error: String((failure && failure.message) || failure) }, 400)
        }
    },

    async review({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'review 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const task = getTask(pointer.path, String(body.taskId))
        const result = pickStageResult(task, 'layers', body.resultId)
        const max = (result.layers || []).length - 1
        const picked = []
        for (const raw of body.indices || []) {
          const index = Number(raw)
          if (!Number.isInteger(index) || index < 0 || index > max) return json({ error: `层号越界：${raw}（可用 0..${max}）` }, 400)
          if (!picked.includes(index)) picked.push(index)
        }
        const status = body.rejected === true ? 'rejected' : 'accepted'
        updateStageResult(pointer.path, task.id, 'layers', result.id, {
          review: { status, selected: picked, note: String(body.note || ''), decidedBy: 'user', at: new Date().toISOString(), hashes: layerFileHashes(pointer.path, result), keeps: (task.keeps || []).slice() },
        })
        setStageStatus(pointer.path, task.id, 'review', status === 'accepted' ? 'done' : 'needs-fix')
        const commit = await commitWorkspace(pointer.path, `review ${task.id} ${result.id} ${status} (panel)`)
        return json({ ok: true, status, selected: picked, commit: commit.ok ? '已提交' : commit.message })
    },

    // 采用 / 移除某一轮结果（select / unlist 共用；unlist = 从清单移出）
    async select({ request, url, body, op }) {
        if (request.method !== 'POST') return json({ error: op + ' 需要 POST' }, 400)
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const taskId = String(body.taskId)
        const stageId = 'layers'
        const resultId = String(body.resultId || '')
        try {
          const removed = removeStageResult(pointer.path, taskId, stageId, resultId)
          const commit = await commitWorkspace(pointer.path, 'unlist ' + taskId + ' ' + stageId + ' ' + resultId)
          return json({ ok: true, adopted: removed.task.adopted || {}, commit: commit.ok ? '已提交 ' + String(commit.hash || '') : commit.message })
        } catch (error) {
          return json({ error: String((error && error.message) || error) }, 400)
        }
    },
  }
  // unlist 与 select 共用同一实现（原 routes.js 里是同一个 if 分支）
  ops.unlist = ops.select
  return ops
}
