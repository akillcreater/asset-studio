/**
 * 面板用的 Host 路由（走连接层的认证桥，页面用相对 base 的 api/asset-studio 访问）。
 *
 * 工作区/任务（新）：
 *   GET  ?op=workspace&session=<sid>              → 当前会话的工作区 + 任务摘要 + 登记册
 *   GET  ?op=task&session=<sid>&taskId=<id>       → 任务详情（产物已补绝对路径）
 *   POST ?op=open     {session, dir, note?}       → 切工作区
 *   POST ?op=create   {session, name?, dir?}      → 建工作区
 *   POST ?op=review   {session, taskId, resultId?, indices, note, rejected?}
 *   POST ?op=export   {session, taskId, formats, resultId?}
 * 素材库（旧，仍保留给 layers_* 工具那一套面板）：
 *   GET  ?op=state / ?op=image&path= / POST ?op=pick / ?op=rename
 * 自检：
 *   POST ?op=clientlog {stage, message}
 */
import { execFile, spawn } from 'node:child_process'
import { readFile, appendFile } from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, getConfig, setConfig, isAllowedPath } from '../core/store.js'
import { setKeep, reorderKeeps } from '../domain/tasks.js'
import { capabilitySummary } from '../domain/context.js'
import { cleanLayer, mergeLayers } from '../domain/derive.js'
import { auditTask } from '../domain/audit.js'
import { canvasStaleForExport } from '../domain/confirm.js'
import { taskProgress } from '../domain/progress.js'
import { openJobs } from '../domain/job-ledger.js'
import { ORIGINAL_DIR, imageSizeFile, originalOf, sha256File } from '../core/artifacts.js'
import { readAssetIndex } from '../core/assets.js'
import { addInput, adoptResult,
  removeInput, layerFileHashes, removeStageResult, reviewStale } from '../core/workspace.js'
import { writeManifest } from '../core/workspace.js'
import { deliverableState as isConfirmed, confirmDeliverable, deliverDeliverable, exportDeliverable } from '../domain/deliverables.js'
import { spriteTaskView, spriteFrameHistory as buildSpriteFrameHistory } from '../domain/sprite-deliverable.js'
import { spritePendingEdits as listSpritePendingEdits } from '../domain/sprite-frame-edit.js'
import { sceneTaskView } from '../domain/scene-deliverable.js'
import { enginePaths, python } from './engine.js'
import { doctor } from '../ops/doctor.js'
import { DEFAULT_TEMPLATE, listTemplates } from '../core/templates.js'
import { createStageOps } from './routes/stage.js'
import { createAssetOps } from './routes/assets.js'
import { createSystemOps } from './routes/system.js'
import { createTaskOps } from './routes/task.js'
import { recordPerf } from '../core/perf.js'
import { createWorkspaceOps } from './routes/workspace.js'
import { createHandoffOps } from './routes/handoff.js'
import { createBatchOps } from './routes/batch.js'
import { listReferenceHistory } from '../domain/reference-history.js'
import { resolveAudioContext } from '../domain/audio-context.js'
import { withWorkspaceWrite } from '../core/workspace/write-queue.js'
import { shouldQueueRoute } from '../domain/write-scope.js'
import {
  addStageResult,
  adoptWorkspace,
  attachReference,
  commitWorkspace,
  createTaskWithReference,
  createWorkspace,
  getTask,
  listImages,
  listTasks,
  nextResultId,
  openWorkspace,
  pickStageResult,
  readManifest,
  readPointer,
  readRegistry,
  readManifest as readWorkspaceManifest,
  setStageStatus,
  updateStageResult,
  updateTask,
  writePointer,
} from '../core/workspace.js'

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const CLIENT_LOG = path.join(DATA_DIR, 'client.log')

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac',
  ogg: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm',
  ttf: 'font/ttf', otf: 'font/otf',
}

function json(value, status = 200) {
  const body = JSON.stringify(value)
  return new Response(body, { status, headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(Buffer.byteLength(body, 'utf8')) } })
}

function mimeOf(file) {
  const name = String(file).toLowerCase()
  const dot = name.lastIndexOf('.')
  return (dot >= 0 && MIME[name.slice(dot + 1)]) || 'application/octet-stream'
}

function publicConfig() {
  const cfg = getConfig()
  return { libraryDir: cfg.libraryDir, formats: cfg.formats, layers: cfg.layers, steps: cfg.steps, maxSide: cfg.maxSide, workspaceRoot: cfg.workspaceRoot }
}

/** 允许读图的根：缓存目录、素材库、以及登记册/指针里出现过的所有工作区。 */
function allowedRoots() {
  const roots = [DATA_DIR, getConfig().libraryDir]
  for (const entry of readRegistry().recent) if (entry.path) roots.push(entry.path)
  try {
    for (const name of fs.readdirSync(path.join(DATA_DIR, 'sessions'))) {
      if (!name.endsWith('.json')) continue
      const pointer = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sessions', name), 'utf8'))
      if (pointer && pointer.path) roots.push(pointer.path)
    }
  } catch { /* 没有 sessions 目录就只靠登记册 */ }
  return roots
}

/** 面板临时浏览过的目录：用户明确选过的，才允许读图。 */
const extraRoots = new Set()

function allowExtraRoot(dir) {
  try {
    extraRoots.add(path.resolve(String(dir)).toLowerCase())
  } catch { /* 非法路径忽略 */ }
}

function allowPath(file) {
  const resolved = path.resolve(String(file))
  const low = resolved.toLowerCase()
  if (extraRoots.has(path.dirname(low))) return true
  return allowedRoots().map((root) => path.resolve(root).toLowerCase()).some((root) => low === root || low.startsWith(root + path.sep))
}

async function readImageFile(file, request) {
  if (!allowPath(file)) return json({ error: 'path not allowed' }, 403)
  try {
    const bytes = await readFile(file)
    const total = bytes.byteLength
    const range = request && request.headers && typeof request.headers.get === 'function' ? request.headers.get('range') : ''
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim())
      let start = 0
      let end = total - 1
      let valid = Boolean(match)
      if (valid) {
        if (match[1] === '' && match[2] !== '') {
          start = Math.max(0, total - Number(match[2]))
        } else {
          start = Number(match[1])
          if (match[2] !== '') end = Math.min(Number(match[2]), total - 1)
        }
        valid = Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && start < total
      }
      if (!valid) return new Response('', { status: 416, headers: { ...HEADERS, 'Content-Range': 'bytes */' + String(total) } })
      const chunk = bytes.subarray(start, end + 1)
      return new Response(chunk, {
        status: 206,
        headers: {
          ...HEADERS, 'Content-Type': mimeOf(file), 'Content-Length': String(chunk.byteLength),
          'Content-Range': 'bytes ' + start + '-' + end + '/' + total, 'Accept-Ranges': 'bytes',
        },
      })
    }
    return new Response(bytes, { headers: { ...HEADERS, 'Content-Type': mimeOf(file), 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } })
  } catch {
    return json({ error: 'not found' }, 404)
  }
}

/* ---------------- 旧素材库 ops（保留） ---------------- */

function normalizeRun(run) {
  const outDir = run.outDir || ''
  const layers = (run.layers || []).map((layer, index) => ({
    ...layer,
    index: typeof layer.index === 'number' ? layer.index : index,
    path: layer.path || path.join(outDir, layer.file || `layer_${String(index).padStart(2, '0')}.png`),
    name: (run.names && run.names[index]) || '',
  }))
  return { ...run, layers, preview: run.preview || run.contact || '' }
}

function slugify(value, fallback = 'material') {
  const s = String(value || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
  return s.slice(0, 40) || fallback
}

/* ---------------- 工作区 / 任务 ---------------- */

/** 任务摘要：列表用，带一张能直接取图的预览。 */
function taskSummary(workspaceDir, task) {
  const stages = (task.stages || []).map((stage) => ({
    id: stage.id,
    status: stage.status,
    resultCount: (stage.results || []).length,
    lastResultId: (stage.results || []).length ? stage.results[stage.results.length - 1].id : null,
  }))
  const stageOf = (id) => (task.stages || []).find((stage) => stage.id === id)
  const lastOf = (id) => {
    const results = (stageOf(id) && stageOf(id).results) || []
    return results.length ? results[results.length - 1] : null
  }

  // 预览：导出包的 preview.png 最真实（含评审结果），退而用拆层的 contact.png。
  // 注意导出包外面还会套一层以素材名命名的目录，所以要往下一层找。
  let preview = ''
  const exportLast = lastOf('export')
  if (exportLast && exportLast.dir) {
    const base = path.join(workspaceDir, exportLast.dir)
    const direct = path.join(base, 'preview.png')
    if (fs.existsSync(direct)) preview = direct
    else if (fs.existsSync(base)) {
      for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const candidate = path.join(base, entry.name, 'preview.png')
        if (fs.existsSync(candidate)) { preview = candidate; break }
      }
    }
  }
  if (preview === '') {
    const layersLast = lastOf('layers')
    if (layersLast && layersLast.dir) {
      const candidate = path.join(workspaceDir, layersLast.dir, 'contact.png')
      if (fs.existsSync(candidate)) preview = candidate
    }
  }

  const summaryConfirm = isConfirmed(task, workspaceDir)
  return {
    id: task.id,
    title: task.title,
    deliverableKind: task.deliverableKind || 'layer-stack',
    status: task.status,
    progress: taskProgress(task, summaryConfirm),
    openJobs: openJobs(workspaceDir, { taskId: task.id }).length,
    archived: Boolean(task.archivedAt),
    archivedAt: task.archivedAt || null,
    archivedReason: task.archivedReason || '',
    updatedAt: task.updatedAt || task.createdAt,
    createdAt: task.createdAt,
    stages,
    preview,
    review: (() => {
      const last = lastOf('layers')
      return last && last.review ? last.review : null
    })(),
  }
}

/** 任务详情：把产物补成绝对路径，前端直接用 op=image 取。 */
export function buildTaskDetail(workspaceDir, task) {
  // 先算确认态：stages 里判断导出是否过期要用到 digest
  const confirmState = isConfirmed(task, workspaceDir)
  const spriteTask = task.deliverableKind === 'sprite' ? spriteTaskView(task, workspaceDir) : null
  const sceneTask = task.deliverableKind === 'scene' ? sceneTaskView(task, workspaceDir) : null
  const audioTask = task.deliverableKind === 'audio' ? (confirmState.audio || null) : null
  const spritePendingEdits = task.deliverableKind === 'sprite' ? listSpritePendingEdits(workspaceDir, task) : []
  const spriteFrameHistory = task.deliverableKind === 'sprite' ? buildSpriteFrameHistory(task, workspaceDir) : null
  const stages = (task.stages || []).map((stage) => ({
    id: stage.id,
    status: stage.status,
    // 面板按 kind 分发、脚本段需要 script/blocking，必须透出
    kind: stage.kind || stage.id,
    ...(stage.script ? { script: stage.script } : {}),
    ...(stage.blocking === true ? { blocking: true } : {}),
    ...(stage.params ? { params: stage.params } : {}),
    results: (stage.results || []).map((result) => ({
      ...result,
      ...(result.context ? { context: resolveAudioContext(workspaceDir, task, result.context) } : {}),
      dirAbs: result.dir ? path.join(workspaceDir, result.dir) : '',
      artifacts: (result.artifacts || []).map((item) => ({ ...item, abs: path.join(workspaceDir, item.path) })),
      files: (result.files || []).map((item) => ({ ...item, abs: path.join(workspaceDir, item.path) })),
      layers: (result.layers || []).map((layer) => {
        // layer.path 可能是工作区相对（tasks/…）也可能只是结果目录内的文件名（合并产物）
        const rel = String(layer.path || '')
        const abs = path.isAbsolute(rel)
          ? rel
          : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, result.dir || '', rel))
        const onDisk = fs.existsSync(abs)
        const snapshot = originalOf(path.join(workspaceDir, result.dir || ''), abs)
        const hasOriginal = fs.existsSync(snapshot)
        // 内容就是原始版时不再显示「原始」按钮（点了也是空操作）
        const originalDiffers = hasOriginal && onDisk ? sha256File(abs) !== sha256File(snapshot) : false
        let mtimeMs = 0
        let size = 0
        if (onDisk) {
            try { const stat = fs.statSync(abs); mtimeMs = Math.round(stat.mtimeMs); size = stat.size } catch (error) { /* 读不到就置 0 */ }
        }
        const natural = onDisk ? imageSizeFile(abs) : null
        // 展示层 trim 的 w/h 也以文件真实尺寸为准；x/y 仍取原摆放位置
        const trim = layer.trim && natural ? { ...layer.trim, w: natural.w, h: natural.h } : layer.trim
        return { ...layer, trim, abs, natural, actualSha256: onDisk ? sha256File(abs) : '', missing: !onDisk, hasOriginal, originalDiffers, mtimeMs, size }
      }),
      ...(Array.isArray(result.audios) ? { audios: result.audios.map((audio) => {
        const rel = String(audio.path || '')
        const abs = path.isAbsolute(rel)
          ? rel
          : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, result.dir || '', rel))
        const onDisk = Boolean(abs) && fs.existsSync(abs)
        let mtimeMs = 0
        let size = 0
        if (onDisk) {
          try { const stat = fs.statSync(abs); mtimeMs = Math.round(stat.mtimeMs); size = stat.size } catch (error) { /* 读不到就置 0 */ }
        }
        return {
          ...audio, abs, exists: onDisk, missing: !onDisk,
          actualSha256: onDisk ? sha256File(abs) : '', mtimeMs, size,
          kept: (task.keeps || []).some((keep) => String(keep.resultId) === String(result.id) && Number(keep.index) === Number(audio.index)),
        }
      }) } : {}),
      ...(() => { const s = reviewStale(workspaceDir, result); return { reviewStale: s.stale, reviewStaleFiles: s.changed } })(),
      // A2：导出包是否仍对应「当前层栈」（层被改过 → 需重新导出）
      ...(result.keepsDigest || canvasStaleForExport(task, result) ? { stackStale: Boolean((result.keepsDigest && String(result.keepsDigest) !== confirmState.digest) || canvasStaleForExport(task, result)) } : {}),
    })),
  }))
  const reference = task.reference ? { ...task.reference, abs: path.join(workspaceDir, task.reference.path) } : null
  const referenceHistory = listReferenceHistory(workspaceDir, task)
  // 发布历史（publish 只在工作区记 publish.json，不复制素材；这里读出来给面板列表）
  const publishRoot = path.join(workspaceDir, 'tasks', task.id, 'publish')
  const publishes = Array.isArray(task.publishes) && task.publishes.length
    ? task.publishes.map((item) => ({ ...item, sha256: item.zipSha256 }))
    : (fs.existsSync(publishRoot)
    ? fs.readdirSync(publishRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        try {
          const doc = JSON.parse(fs.readFileSync(path.join(publishRoot, entry.name, 'publish.json'), 'utf8'))
          return { id: entry.name, zip: doc.zip, sha256: doc.zipSha256, at: doc.at, files: doc.files, exportId: doc.exportId, bytes: doc.zipBytes }
        } catch (error) { return null }
      })
      .filter(Boolean)
      .sort((a, b) => String(a.at).localeCompare(String(b.at)))
    : [])
  const fileExports = Array.isArray(task.fileExports) ? task.fileExports.slice() : []
  const assetStatusById = new Map((readAssetIndex(workspaceDir).assets || []).map((asset) => [asset.id, String(asset.status || 'draft')]))
  return {
    id: task.id, title: task.title, status: task.status, createdAt: task.createdAt,
    deliverableKind: task.deliverableKind || 'layer-stack',
    ...(task.spriteAssetId ? { spriteAssetId: task.spriteAssetId } : {}),
    ...(spriteTask ? { spriteTask } : {}),
    ...(sceneTask ? { sceneTask } : {}),
    ...(audioTask ? { audioTask } : {}),
    ...(spriteTask ? { spritePendingEdits } : {}),
    ...(spriteTask ? { spriteFrameHistory } : {}),
    canvas: task.canvas || { w: 512, h: 512, source: 'default' },
    brief: task.brief || '', keeps: (task.keeps || []).map((item) => {
      const result = stages.find((stage) => stage.id === 'layers' && (stage.results || []).some((row) => row.id === item.resultId))
      const layer = result && (result.results || []).find((row) => row.id === item.resultId)
      const row = layer && (layer.layers || []).find((entry) => entry.index === item.index)
      const natural = row && row.natural
      if (!natural) return item
      const box = item.bbox || {}
      return { ...item, bbox: { x: Number(box.x) || 0, y: Number(box.y) || 0, w: natural.w, h: natural.h } }
    }), prompts: task.prompts || [], adopted: task.adopted || {},
    decisions: task.decisions || [],
    confirm: { digest: confirmState.digest, confirmed: confirmState.confirmed, decision: confirmState.decision },
    progress: taskProgress(task, confirmState),
    jobs: openJobs(workspaceDir, { taskId: task.id }),
    reference,
    referenceHistory,
    inputs: (task.inputs || []).map((item) => ({
      ...item, abs: path.join(workspaceDir, item.path),
      ...(item.assetId ? { assetStatus: assetStatusById.get(item.assetId) || '' } : {}),
    })),
    stages,
    capabilities: capabilitySummary(workspaceDir),
    publishes,
    fileExports,
  }
}

function sessionOf(url, body) {
  const raw = url.searchParams.get('session') || (body && body.session) || ''
  return String(raw || '')
}

/** 编辑器候选：配置 editors > PATH 命令名 > 系统自带（盘符来自 SystemRoot）。 */
function editorCandidates() {
  const cfg = getConfig()
  if (Array.isArray(cfg.editors) && cfg.editors.length) return cfg.editors
  const sysRoot = process.env.SystemRoot || process.env.windir || ''
  const list = [
    { name: 'GIMP', path: 'gimp', args: '{file}' },
    { name: 'Krita', path: 'krita', args: '{file}' },
    { name: 'VS Code', path: 'code', args: '{file}' },
  ]
  if (sysRoot) list.push({ name: 'Paint', path: path.join(sysRoot, 'System32', 'mspaint.exe'), args: '{file}' })
  return list
}

export function createRouteHandler(options = {}) {
  return async function handle(request) {
    const url = new URL(request.url)
    // 默认 op 已随 legacy 移除：缺省时给空串，走 unknown op 分支（不再隐式落到 state）
    // 默认 op 已随 legacy 移除：缺省给空串，走 unknown op 分支
    const op = url.searchParams.get('op') ?? ''
    let body = {}
    if (request.method === 'POST') {
      try { body = JSON.parse((await request.text()) || '{}') } catch { body = {} }
    }
    try {
      // 系统类 op 先走独立模块（P1 拆分）；返回 undefined 表示这个模块不处理，继续往下走
      const systemOps = createSystemOps({
        json, sessionOf, readPointer, readRegistry, getConfig, setConfig,
        publicConfig, editorCandidates, allowedRoots, allowExtraRoot, readImageFile, mimeOf,
        HEADERS, CLIENT_LOG, slugify, allowPath, readWorkspaceManifest, taskSummary, listImages,
      })
      if (systemOps[op]) return await systemOps[op]({ request, url, body })

      // 其余 op 按域拆分（P1b）；deps 把 routes 层可见的 helper 原样交给子模块
      // 打开记录：谁、用什么编辑器、什么时候打开了哪个文件；"更新"按钮靠它生成提交信息
      const logOpen = (workspaceDir, target, editor, by) => {
        const file = path.join(workspaceDir, '.assetstudio', 'open-log.json')
        let log = []
        try { log = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { log = [] }
        const relative = path.relative(workspaceDir, target).split(path.sep).join('/')
        log.unshift({ at: new Date().toISOString(), path: relative, abs: target, editor: editor || '', by: by || 'user' })
        log = log.slice(0, 50)
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, JSON.stringify(log, null, 2), 'utf8')
        return log[0]
      }

      const readOpenLog = (workspaceDir) => {
        try { return JSON.parse(fs.readFileSync(path.join(workspaceDir, '.assetstudio', 'open-log.json'), 'utf8')) } catch { return [] }
      }

      const routeDeps = {
    logOpen, readOpenLog, CLIENT_LOG, DATA_DIR, DEFAULT_TEMPLATE, HEADERS, MIME, ORIGINAL_DIR, addInput, addStageResult, adoptResult, adoptWorkspace, allowExtraRoot, allowPath, allowedRoots, appendFile, attachReference, auditTask, buildTaskDetail, cleanLayer, commitWorkspace, confirmStack: confirmDeliverable, createRouteHandler, createSystemOps, createTaskWithReference, createWorkspace, doctor, editorCandidates, enginePaths, execFile, extraRoots, fs, getConfig, getTask, isAllowedPath, isConfirmed, json, layerFileHashes, listImages, listTasks, listTemplates, mergeLayers, mimeOf, nextResultId, normalizeRun, openWorkspace, originalOf, path, pickStageResult, publicConfig, python, readFile, readImageFile, readManifest, readPointer, readRegistry, readWorkspaceManifest, removeInput, removeStageResult, reorderKeeps, reviewStale, runDeliver: deliverDeliverable, runExport: exportDeliverable, sessionOf, setConfig, setKeep, setStageStatus, sha256File, slugify, spawn, taskSummary, updateStageResult, updateTask, writeManifest, writePointer,
    getSessionController: options.getSessionController, getWorkspaceRegistry: options.getWorkspaceRegistry }
  const table = Object.assign({}, createWorkspaceOps(routeDeps), createTaskOps(routeDeps), createStageOps(routeDeps), createAssetOps(routeDeps), createHandoffOps(routeDeps), createBatchOps(routeDeps))
      if (table[op]) {
        const invoke = () => table[op]({ request, url, body, op })
        const started = performance.now()
        try {
          let response
          if (shouldQueueRoute(op, request.method, body)) {
            const sid = sessionOf(url, body)
            const pointer = sid ? readPointer(sid) : null
            if (pointer && pointer.path) response = await withWorkspaceWrite(pointer.path, invoke, { label: 'route ' + op })
          }
          if (!response) response = await invoke()
          try {
            recordPerf({ source: 'server', kind: 'request', op, ms: performance.now() - started, bytes: Number(response && response.headers && response.headers.get('content-length')) || 0, status: Number(response && response.status) || 0, ok: Boolean(response && response.ok), method: String(request.method || '') })
          } catch (failure) { /* 观测不影响请求 */ }
          return response
        } catch (failure) {
          try { recordPerf({ source: 'server', kind: 'request', op, ms: performance.now() - started, ok: false, status: 500, method: String(request.method || '') }) } catch (ignore) { /* ignore */ }
          throw failure
        }
      }

      /* ---- 工作区 / 任务 ---- */
























      // 采用 / 移除某一轮结果（注意：不能叫 adopt，已被"接管工作区"占用）




















      /* ---- 旧素材库 ops ---- */




      return json({ error: `unknown op: ${op}` }, 404)
    } catch (error) {
      return json({ error: String((error && error.message) || error) }, 400)
    }
  }
}
