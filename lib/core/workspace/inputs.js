/**
 * workspace/inputs —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { nowIso } from './shared.js'
import { importAsset, readAssetIndex } from '../assets.js'
import { readManifest, writeManifest } from './manifest.js'

/** 单文件 sha256（读不到返回空串）。 */
function hashFile(abs) {
  try {
    return createHash('sha256').update(fs.readFileSync(abs)).digest('hex')
  } catch {
    return ''
  }
}


/** 一轮拆层里每张层图的 sha256（文件名 → 哈希），写进评审快照。 */
function layerFileHashes(workspaceDir, result) {
  const hashes = {}
  for (const layer of (result && result.layers) || []) {
    const name = path.basename(layer.path)
    hashes[name] = hashFile(path.join(workspaceDir, layer.path))
  }
  return hashes
}


const REF_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp'])


/**
 * 把一张图登记成某任务的参考图。
 * 每次登记都写成新版本 `refs/<taskId>@v<N>.<ext>`，**永不覆盖**——历史靠文件自己留。
 * @returns {{changed:boolean, reference:object, revision:number}}
 */
/** 下一个输入 id（in-1、in-2…）。 */
function nextInputId(inputs) {
  const max = (inputs || []).reduce((acc, item) => {
    const num = Number(String(item.id || '').replace(/^in-/, ''))
    return Number.isFinite(num) ? Math.max(acc, num) : acc
  }, 0)
  return 'in-' + (max + 1)
}


/** 往任务输入池加入一个资产引用（不复制文件；输入池 pin 资产版本）。 */
export function addAssetInput(workspaceDir, taskId, assetId, { version, role = 'ref', name = '', createdBy = 'agent', source = null, allowDuplicate = false } = {}) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const task = (manifest.tasks || []).find((item) => item.id === taskId)
  if (!task) throw new Error('没有这个任务：' + taskId)
  const index = readAssetIndex(workspaceDir)
  const asset = (index.assets || []).find((item) => item.id === assetId)
  if (!asset) throw new Error('没有这个资产：' + assetId)
  if ((asset.assetType || 'image') === 'audio' && !['scene', 'audio'].includes(task.deliverableKind)) {
    throw new Error('音频资产只能加入 scene / audio 任务的输入池，不能加入当前 ' + String(task.deliverableKind || 'layer-stack') + ' 任务')
  }
  if (asset.status === 'deprecated') throw new Error('资产已弃用，不能加入输入池：' + assetId)
  const wanted = version === undefined || version === null || version === '' ? Number(asset.currentVersion) : Number(version)
  const row = (asset.versions || []).find((item) => Number(item.version) === wanted)
  if (!row) throw new Error('资产没有这个版本：' + assetId + '@v' + wanted)
  const fileAbs = path.join(workspaceDir, row.file)
  if (!fs.existsSync(fileAbs)) throw new Error('资产文件不在工作区：' + row.file)
  const inputs = Array.isArray(task.inputs) ? task.inputs.slice() : []
  // 输入池引用资产版本；同一资产版本（或同 sha）默认复用
  const existing = inputs.find((item) => !item.removedAt && ((item.assetId === assetId && Number(item.assetVersion) === wanted) || (item.sha256 && item.sha256 === row.sha256)))
  if (existing && allowDuplicate !== true) {
    return { input: existing, created: false, duplicate: true, asset, inputs }
  }
  const id = nextInputId(inputs)
  const record = {
    id,
    assetId,
    assetVersion: wanted,
    mode: 'reference',
    path: row.file,
    sha256: row.sha256,
    role: String(role || 'ref'),
    name: String(name || asset.alias || asset.name || path.basename(row.file)),
    ...(source ? { source: { ...source, sha256: row.sha256 } } : {}),
    addedAt: nowIso(),
    addedBy: createdBy,
    supersededBy: null,
    removedAt: null,
  }
  inputs.push(record)
  const tasks = manifest.tasks.slice()
  tasks[tasks.findIndex((item) => item.id === taskId)] = { ...task, inputs }
  const written = writeManifest(workspaceDir, { ...manifest, tasks })
  return { input: record, created: true, duplicate: false, asset, revision: written.revision, inputs }
}

/** 兼容入口：外部文件先进入资产池，再加入输入池引用（不再复制到 refs/）。 */
function addInput(workspaceDir, taskId, srcPath, opts = {}) {
  const imported = importAsset(workspaceDir, srcPath, {
    role: opts.role || 'ref',
    name: opts.name || '',
    source: opts.source || { kind: 'input' },
  })
  return addAssetInput(workspaceDir, taskId, imported.asset.id, {
    version: imported.version ? imported.version.version : imported.asset.currentVersion,
    role: opts.role || 'ref',
    name: opts.name || imported.asset.name,
    createdBy: opts.createdBy || 'agent',
    source: opts.source || null,
    allowDuplicate: opts.allowDuplicate === true,
  })
}

/** 把另一个任务某一层登记为资产并加入目标输入池（只复制图片，不带 bbox/trim）。 */
export function addInputFromLayer(workspaceDir, taskId, from, opts = {}) {
  const sourceTaskId = String((from && from.taskId) || '')
  const resultId = String((from && from.resultId) || '')
  const index = Number(from && from.index)
  if (sourceTaskId === '' || resultId === '' || !Number.isInteger(index)) {
    throw new Error('from 需要 { taskId, resultId, index }')
  }
  if (sourceTaskId === taskId) throw new Error('不能把层加回同一个任务的输入池')
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const source = (manifest.tasks || []).find((item) => item.id === sourceTaskId)
  if (!source) throw new Error('没有源任务：' + sourceTaskId)
  const stage = (source.stages || []).find((item) => item.id === 'layers')
  const result = stage && (stage.results || []).find((item) => item.id === resultId)
  if (!result) throw new Error('源任务里没有这一轮：' + resultId)
  const layer = (result.layers || []).find((item) => Number(item.index) === index)
  if (!layer) throw new Error('源轮次里没有这一层：' + resultId + '#' + index)
  const rel = String(layer.path || '')
  const abs = path.isAbsolute(rel)
    ? rel
    : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, result.dir || '', rel))
  if (!fs.existsSync(abs)) throw new Error('源层文件不在工作区：' + rel)
  const imported = importAsset(workspaceDir, abs, {
    alias: opts.alias,
    name: opts.name || layer.name || resultId + '#' + index,
    role: opts.role || layer.group || 'ref',
    tags: opts.tags,
    status: opts.status,
    notes: opts.notes,
    source: { taskId: sourceTaskId, resultId, index, kind: 'layer' },
  })
  const added = addAssetInput(workspaceDir, taskId, imported.asset.id, {
    version: imported.version ? imported.version.version : imported.asset.currentVersion,
    role: opts.role || 'ref',
    name: opts.name || imported.asset.name,
    createdBy: opts.createdBy || 'user',
    source: { taskId: sourceTaskId, resultId, index, kind: 'layer' },
    allowDuplicate: opts.allowDuplicate === true,
  })
  return { ...added, asset: imported.asset, assetId: imported.asset.id, assetVersion: imported.version ? imported.version.version : imported.asset.currentVersion }
}

/** 标记输入为已移除（文件保留在 refs/，历史可查）。 */
function removeInput(workspaceDir, taskId, inputId) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const task = (manifest.tasks || []).find((item) => item.id === taskId)
  if (!task) throw new Error('没有这个任务：' + taskId)
  const inputs = (task.inputs || []).map((item) => (item.id === inputId ? { ...item, removedAt: nowIso() } : item))
  const tasks = manifest.tasks.slice()
  tasks[tasks.findIndex((item) => item.id === taskId)] = { ...task, inputs }
  writeManifest(workspaceDir, { ...manifest, tasks })
  return { inputId, inputs }
}


/** 列一个目录里的图片（不递归），给面板"选目录后点图"用。 */
function listImages(dir, limit = 200, extensions = REF_EXT) {
  const target = path.resolve(String(dir))
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) throw new Error(`不是目录：${target}`)
  const files = []
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!extensions.has(ext)) continue
    const abs = path.join(target, entry.name)
    let size = 0
    try { size = fs.statSync(abs).size } catch { continue }
    files.push({ name: entry.name, abs, bytes: size })
    if (files.length >= limit) break
  }
  files.sort((a, b) => a.name.localeCompare(b.name))
  return { dir: target, files }
}


export { REF_EXT, addInput, hashFile, layerFileHashes, listImages, nextInputId, removeInput }
