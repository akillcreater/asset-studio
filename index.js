/**
 * asset-studio —— 参考图 → 多层素材（人机共用同一份状态）
 *
 * 设计原则（用户定的）：
 *   · 插件只负责执行：拆层、记录、导出；
 *   · 思路调整（参数）与效果评审（哪几层算数）由人决定，智能体有同等权限；
 *   · 人和智能体看到同一份 runs / selected / config —— 对齐靠共享状态，不靠权限。
 *
 * Host 半边：5 个模型工具 + 面板用的 /api/asset-studio 路由。
 * Client 半边（client.js）：侧边栏面板入口与页面。
 */
import { addInput, removeInput } from './lib/core/workspace.js'
import { readRouting, registerCapability, removeCapability, setRoute } from './lib/core/capabilities.js'
import { auditTask } from './lib/domain/audit.js'
import { sha256File, snapshotOriginal } from './lib/core/artifacts.js'
import { trimLayerFile } from './lib/domain/trim.js'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { DATA_DIR, DEFAULTS, getConfig, setConfig } from './lib/core/store.js'
import { VARIANT } from './lib/variant.js'
import { createRouteHandler } from './lib/io/routes.js'
import { createOpsToolDefs } from './lib/tools/ops.js'
import { createTaskToolDefs } from './lib/tools/task.js'
import { createAudioToolDefs } from './lib/tools/audio.js'
import { buildToolSurface } from './lib/tools/aliases.js'
import { createSurfaceRuntime, createSurfaceToolDef } from './lib/tools/surface.js'
import { createAssetToolDefs } from './lib/tools/assets.js'
import { createSceneToolDefs } from './lib/tools/scene.js'
import { createSceneMaterialToolDefs } from './lib/tools/scene-materials.js'
import { createFlowToolDefs } from './lib/tools/flows.js'
import { createPerfToolDefs } from './lib/tools/perf.js'
import { createWorkspaceToolDefs } from './lib/tools/workspace.js'
import { enginePaths, python } from './lib/io/engine.js'
import { route } from './lib/core/capabilities.js'
import { runCapability } from './lib/domain/capability-run.js'
import { deliverableState as isConfirmed, confirmDeliverable, deliverDeliverable, exportDeliverable } from './lib/domain/deliverables.js'
import { doctor } from './lib/ops/doctor.js'
import { adoptComfy, comfyInstallEvidence, discoverComfy, preflight } from './lib/ops/comfy.js'
import { comfyLifecycleStatus, ensureComfy, stopComfy } from './lib/ops/comfy-lifecycle.js'
import { apply as applySetup, plan as planSetup } from './lib/ops/setup.js'
import {
  addStageResult,
  adoptWorkspace,
  attachReference,
  commitWorkspace,
  adoptResult,
  layerFileHashes,
  readOpenLog,
  reviewStale,
  workspaceStatus,
  createTask,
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
  resolveWorkspace,
  setStageStatus,
  updateStageResult,
  updateTask,
  writePointer,
} from './lib/core/workspace.js'
import { setKeep } from './lib/domain/tasks.js'
import { cleanLayer, mergeLayers } from './lib/domain/derive.js'
import { runScriptStage } from './lib/domain/stage-runner.js'
import { startJobRuntime } from './lib/domain/job-runtime.js'
import { withWorkspaceWrite } from './lib/core/workspace/write-queue.js'
import { shouldQueueToolCall } from './lib/domain/write-scope.js'

const TABLE = VARIANT.table
/** 面板数据路由（页面用 `api/asset-studio?op=…` 访问）。 */
const ROUTE = VARIANT.route

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function slug(value, fallback = 'run') {
  const s = String(value || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
  return s.slice(0, 40) || fallback
}

const text = (value) => [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]

export const name = TABLE
export const inject = ['tools', 'connection']

export function apply(ctx) {
  let TOOL_COUNT = 0
  const registerTool = (definition) => { TOOL_COUNT += 1; ctx.tools.register({ ...definition, name: VARIANT.toolPrefix + definition.name }) }
  /* ---------- 面板数据路由（认证桥；与 dsh-media-preview 同一写法） ---------- */
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: (request) => createRouteHandler({
      getSessionController: () => (typeof ctx.get === 'function' ? ctx.get('sessionController') : undefined),
      getWorkspaceRegistry: () => (typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : undefined),
    })(request),
  }), 'asset-studio: /api/asset-studio')

  /* ---------- 工具 ---------- */
  const cfg0 = getConfig()

  // 会话 → 工作区（legacy 清理时误删，工具全靠这两个）
  const sessionOf = (exec) => String((exec && exec.agent && exec.agent.id) || '')
  const resolveWorkspace = (sessionId) => {
    const pointer = readPointer(sessionId)
    if (pointer === null) throw new Error('这个会话还没有指定工作区：先用 workspace_create / workspace_open，或让用户在面板里选')
    const manifest = readManifest(pointer.path)
    if (manifest === null) throw new Error('不是工作区：' + pointer.path)
    return { workspaceDir: pointer.path, manifest }
  }

  // 工具定义按域拆到 lib/tools/（P2）；这里只负责组装依赖 + 注册
  const toolDeps = {
    addInput, addStageResult, adoptComfy, adoptResult, adoptWorkspace, applySetup, auditTask, cleanLayer, commitWorkspace, confirmStack: confirmDeliverable, createTaskWithReference, createWorkspace, discoverComfy, comfyInstallEvidence, comfyLifecycleStatus, doctor, ensureComfy, fs, getConfig, getTask, isConfirmed, listTasks, mergeLayers, nextResultId, openWorkspace, path, planSetup, preflight, python, readManifest, readOpenLog, readPointer, readRegistry, readRouting, registerCapability, removeCapability, removeInput, resolveWorkspace, reviewStale, route, runCapability, runDeliver: deliverDeliverable, runExport: exportDeliverable, runScriptStage, sessionOf, setConfig, setKeep, setRoute, setStageStatus, sha256File, slug, snapshotOriginal, stamp, stopComfy, text, trimLayerFile, updateTask, workspaceStatus, writePointer,
  }
  const surfaceHolder = { runtime: null }
  const rawToolDefs = [
    ...createWorkspaceToolDefs(toolDeps),
    ...createTaskToolDefs(toolDeps),
    ...createAudioToolDefs(toolDeps),
    ...createSceneToolDefs(toolDeps),
    ...createSceneMaterialToolDefs(toolDeps),
    createSurfaceToolDef({ getRuntime: () => surfaceHolder.runtime }),
    ...createFlowToolDefs(toolDeps),
    ...createPerfToolDefs(toolDeps),
    ...createOpsToolDefs(toolDeps),
    ...createAssetToolDefs(toolDeps),
  ]
  // B-5：写命令按工作区 FIFO 串行。读工具不排队；工具别名继承同一 execute 包装。
  const queuedDefs = rawToolDefs.map((definition) => {
    const original = definition.execute
    return {
      ...definition,
      async execute(args, exec) {
        if (!shouldQueueToolCall(definition.name, args)) return original(args, exec)
        const sid = sessionOf(exec)
        const pointer = sid ? readPointer(sid) : null
        if (!pointer || !pointer.path) return original(args, exec)
        return withWorkspaceWrite(pointer.path, () => original(args, exec), { label: 'tool ' + definition.name })
      },
    }
  })
  const toolDefs = buildToolSurface(queuedDefs, text)
  surfaceHolder.runtime = createSurfaceRuntime({ allToolNames: toolDefs.map((definition) => definition.name), toolPrefix: VARIANT.toolPrefix })
  ctx.effect(() => () => { surfaceHolder.runtime.disposeAll() }, 'assetstudio_surface: release agent masks')
  if (typeof ctx.on === 'function') ctx.on('agent/disposed', ({ agent }) => { surfaceHolder.runtime.disposeAgent(agent) }, { global: true })
  for (const definition of toolDefs) registerTool(definition)

  // J2：Host 进程内 job worker。会话关闭/切换不影响它；进程退出后 queued 下次启动恢复。
  if (process.env.ASSET_STUDIO_NO_JOB_WORKER !== '1') {
    try { startJobRuntime() } catch (error) { console.error('[asset-studio] job runtime start failed:', String((error && error.message) || error)) }
  }






























  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(path.join(DATA_DIR, '.loaded'), new Date().toISOString())
  } catch {}
  console.log(`[${TABLE}] 已注册 ${TOOL_COUNT} 个工具 + 面板路由 ${ROUTE}（默认 ${DEFAULTS.libraryDir}）`)
}
