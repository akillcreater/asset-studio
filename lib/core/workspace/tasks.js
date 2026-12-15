/**
 * workspace/tasks —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import { createHash } from 'node:crypto'
import { DEFAULT_CANVAS, pngSize } from '../artifacts.js'
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_TEMPLATE, assertTemplate, buildStages, templateOf } from '../templates.js'
import { canvasOf, normalizeCanvas, nowIso } from './shared.js'
import { readManifest, writeManifest } from './manifest.js'
import { REF_EXT, nextInputId } from './inputs.js'

/** 在清单里加一个任务（原子命令；不改动产物）。 */
function createTask(workspaceDir, { title, reference, createdBy, expectedRevision, templateId, canvas, deliverableKind, spriteAssetId, scene } = {}) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const template = assertTemplate(templateId || DEFAULT_TEMPLATE, workspaceDir)
  const tpl = templateOf(template, workspaceDir)
  const existing = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const nextNumber = existing.reduce((max, task) => {
    const num = Number(String(task.id || '').replace(/^t-/, ''))
    return Number.isFinite(num) ? Math.max(max, num) : max
  }, 0) + 1
  const task = {
    id: `t-${String(nextNumber).padStart(3, '0')}`,
    title: String(title || '').trim() || `任务 ${nextNumber}`,
    createdAt: nowIso(),
    createdBy: createdBy || 'agent',
    status: 'open',
    templateId: tpl.id,
    templateVersion: tpl.version,
    ...(deliverableKind ? { deliverableKind: String(deliverableKind) } : {}),
    ...(spriteAssetId ? { spriteAssetId: String(spriteAssetId) } : {}),
    ...(scene && typeof scene === 'object' ? { scene } : {}),
    reference: reference || null,
    inputs: [],
    // 舞台：手动指定优先；否则取参考图尺寸，读不到用默认
    canvas: (() => {
      const manual = normalizeCanvas(canvas)
      return manual ? { ...manual, source: 'manual' } : canvasOf(workspaceDir, reference)
    })(),
    // 跨轮保留清单：从不同轮里挑出【要的层】，导出按它来
    keeps: [],
    // 提示词版本（追加式）：[{ id, version, text, note, sha256, createdBy, at }]
    // 采用的那一轮：{ generate: 'sr-0008', layers: 'sr-0009' }
    adopted: {},
    stages: buildStages(tpl.id, { reference: reference || null, workspaceDir }),
  }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: [...existing, task] }, expectedRevision)
  return { task, revision: written.revision }
}


function listTasks(workspaceDir) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  return { revision: manifest.revision, workspaceId: manifest.workspaceId, tasks: manifest.tasks || [] }
}


/** 改一个任务（浅合并），原子写并推进 revision。 */
function updateTask(workspaceDir, taskId, patch, expectedRevision) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const index = tasks.findIndex((task) => task.id === taskId)
  if (index < 0) throw new Error(`没有这个任务：${taskId}`)
  const nextTasks = tasks.slice()
  nextTasks[index] = { ...tasks[index], ...patch, updatedAt: nowIso() }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks }, expectedRevision)
  return { task: nextTasks[index], revision: written.revision }
}

/* ---------------- 参考图（版本化） ---------------- */


function attachReference(workspaceDir, taskId, srcPath, { createdBy = 'agent' } = {}) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error(`不是工作区：${workspaceDir}`)
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : []
  const taskIndex = tasks.findIndex((item) => item.id === taskId)
  if (taskIndex < 0) throw new Error(`没有这个任务：${taskId}`)
  const task = tasks[taskIndex]

  const src = path.resolve(String(srcPath))
  if (!fs.existsSync(src)) throw new Error(`找不到参考图：${src}`)
  const stat = fs.statSync(src)
  if (!stat.isFile()) throw new Error(`不是一个文件：${src}`)
  const ext = (path.extname(src) || '.png').toLowerCase()
  if (!REF_EXT.has(ext)) throw new Error(`不支持的图片格式：${ext}（可用 png/jpg/jpeg/webp/bmp）`)

  const bytes = fs.readFileSync(src)
  const hash = createHash('sha256').update(bytes).digest('hex')
  const current = task.reference || null
  if (current !== null && current.sha256 === hash) {
    return { changed: false, reference: current, revision: manifest.revision }
  }

  const revision = current === null ? 1 : Number(current.revision || 1) + 1
  const rel = `refs/${taskId}@v${revision}${ext}`
  fs.mkdirSync(path.join(workspaceDir, 'refs'), { recursive: true })
  fs.writeFileSync(path.join(workspaceDir, rel), bytes)

  const reference = {
    path: rel,
    sha256: hash,
    revision,
    bytes: bytes.byteLength,
    sourcePath: src,
    addedAt: nowIso(),
    addedBy: createdBy,
    previousSha256: current ? current.sha256 : null,
  }
  // 输入池：同一张图再次登记算"换版本"，旧的标 supersededBy（不物理删除）
  const inputs = Array.isArray(task.inputs) ? task.inputs.slice() : []
  const inputId = nextInputId(inputs)
  inputs.push({
    id: inputId, path: rel, sha256: hash, role: 'ref', name: path.basename(src),
    addedAt: nowIso(), addedBy: createdBy, supersededBy: null, removedAt: null,
  })
  const stages = (task.stages || []).map((stage) => (stage.id === 'input' ? { ...stage, status: 'done' } : stage))
  // 画布：文件已落盘，按真实尺寸定（之前建任务时文件还不存在，只能给默认值）
  const size = pngSize(path.join(workspaceDir, rel))
  // 手动画布不被参考图覆盖（用户显式选的就按用户的）
  const canvas = task.canvas && task.canvas.source === 'manual'
    ? task.canvas
    : (size ? { w: size.w, h: size.h, source: 'reference' } : (task.canvas || { w: 512, h: 512, source: 'default' }))
  const nextTasks = tasks.slice()
  nextTasks[taskIndex] = { ...task, reference, inputs, stages, canvas }
  const written = writeManifest(workspaceDir, { ...manifest, tasks: nextTasks })
  return { changed: true, reference, revision: written.revision }
}


function createTaskWithReference(workspaceDir, { title, referencePath, createdBy = 'agent', expectedRevision, templateId, canvas, deliverableKind, spriteAssetId, scene } = {}) {
  const created = createTask(workspaceDir, { title, createdBy, expectedRevision, templateId, canvas, deliverableKind, spriteAssetId, scene })
  if (!referencePath) {
    return { taskId: created.task.id, title: created.task.title, revision: created.revision, reference: null, changed: false, deliverableKind: created.task.deliverableKind || 'layer-stack', spriteAssetId: created.task.spriteAssetId || '' }
  }
  const attached = attachReference(workspaceDir, created.task.id, referencePath, { createdBy })
  const task = getTask(workspaceDir, created.task.id)
  return { taskId: task.id, title: task.title, revision: attached.revision, reference: attached.reference, changed: attached.changed, deliverableKind: task.deliverableKind || 'layer-stack', spriteAssetId: task.spriteAssetId || '' }
}


function getTask(workspaceDir, taskId) {
  const { tasks } = listTasks(workspaceDir)
  const task = tasks.find((item) => item.id === taskId)
  if (!task) throw new Error(`没有这个任务：${taskId}`)
  return task
}

/* ---------------- 阶段结果 ---------------- */


export { attachReference, createTask, createTaskWithReference, getTask, listTasks, updateTask }
