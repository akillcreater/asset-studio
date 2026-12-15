#!/usr/bin/env node
/**
 * 资产池迁移（schema 9 → 资产引用模型）
 *
 *   node tools/migrate-assets.mjs <workspace>            # dry-run，只报告
 *   node tools/migrate-assets.mjs <workspace> --apply    # 写盘（先备份）
 *
 * 做什么：
 *   - 扫描 task.inputs / task.reference
 *   - 按文件 sha256 去重，生成 assets/as-xxxx/vN.png + assets.json
 *   - 输入池改成 { assetId, assetVersion, mode:'reference' }
 *   - reference 补 referenceAssetId；若其 sha 不在输入池，补一条输入引用
 *   - 旧 refs/ 文件保留
 *
 * 幂等：已有 assetId 的输入、已有 referenceAssetId 的 reference 都跳过。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import { readManifest, writeManifest } from '../lib/core/workspace.js'
import { imageSizeFile } from '../lib/core/artifacts.js'

const argv = process.argv.slice(2)
const apply = argv.includes('--apply')
const jsonOut = argv.includes('--json')
const workspaceArg = argv.find((arg) => !arg.startsWith('--'))
if (!workspaceArg) {
  console.error('用法：node tools/migrate-assets.mjs <workspace> [--apply] [--json]')
  process.exit(2)
}
const ws = path.resolve(workspaceArg)
const assetsJsonPath = path.join(ws, '.assetstudio', 'assets.json')
const assetsDir = path.join(ws, 'assets')

function hashBytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch (error) { return fallback }
}

function resolveInWorkspace(rel) {
  const text = String(rel || '')
  if (text === '') return ''
  return path.isAbsolute(text) ? text : path.join(ws, text)
}

function nextAssetNumber(assets, nextId) {
  let max = Number(nextId) || 1
  for (const asset of assets || []) {
    const n = Number(String(asset.id || '').replace(/^as-/, ''))
    if (Number.isFinite(n)) max = Math.max(max, n + 1)
  }
  return max
}

function uniqueAlias(base, used) {
  const clean = String(base || '').trim() || 'asset'
  if (!used.has(clean)) return clean
  let n = 2
  while (used.has(clean + '-' + n)) n += 1
  return clean + '-' + n
}

const manifest = readManifest(ws)
if (manifest === null) {
  console.error('不是工作区（缺 .assetstudio/workspace.json）：' + ws)
  process.exit(2)
}
const index = readJson(assetsJsonPath, null) || { schemaVersion: 1, nextId: 1, assets: [] }
const assets = Array.isArray(index.assets) ? index.assets.slice() : []
const usedAliases = new Set(assets.map((asset) => String(asset.alias || '')).filter(Boolean))
const shaIndex = new Map()
for (const asset of assets) {
  for (const version of asset.versions || []) {
    if (version.sha256) shaIndex.set(version.sha256, { assetId: asset.id, version: Number(version.version) || 1, file: version.file })
  }
}
let nextId = nextAssetNumber(assets, index.nextId)

const plan = {
  assets: [],
  inputs: [],
  references: [],
  missing: [],
  warnings: [],
  skippedRemoved: 0,
  reused: [],
}
const activeShasByTask = new Map()

function ensureAsset(bytes, fileAbs, meta) {
  const sha = hashBytes(bytes)
  const existing = shaIndex.get(sha)
  if (existing) {
    plan.reused.push({ sha256: sha, assetId: existing.assetId, version: existing.version })
    return { asset: assets.find((a) => a.id === existing.assetId), assetId: existing.assetId, version: existing.version, sha }
  }
  const id = 'as-' + String(nextId++).padStart(4, '0')
  const version = 1
  const ext = (path.extname(fileAbs) || '.png').toLowerCase()
  const rel = 'assets/' + id + '/v' + version + ext
  const size = imageSizeFile(fileAbs)
  const name = String(meta.name || path.basename(fileAbs))
  const alias = uniqueAlias(name.replace(/\.[^.]+$/, ''), usedAliases)
  usedAliases.add(alias)
  const now = new Date().toISOString()
  const asset = {
    id,
    alias,
    name,
    role: String(meta.role || 'ref'),
    tags: ['migrated'],
    status: 'draft',
    currentVersion: version,
    source: meta.source || {},
    versions: [{
      version,
      file: rel,
      sha256: sha,
      w: size ? size.w : null,
      h: size ? size.h : null,
      createdAt: now,
      source: meta.source || {},
    }],
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
  assets.push(asset)
  shaIndex.set(sha, { assetId: id, version, file: rel })
  plan.assets.push({ id, alias, sha256: sha, file: rel, bytes: bytes.byteLength, w: asset.versions[0].w, h: asset.versions[0].h, sourceAbs: fileAbs })
  return { asset, assetId: id, version, sha }
}

function planInput(task, input) {
  if (!input || typeof input !== 'object') return
  if (input.removedAt) { plan.skippedRemoved += 1; return }
  if (input.assetId && input.assetVersion) return
  const abs = resolveInWorkspace(input.path)
  if (abs === '' || !fs.existsSync(abs)) {
    plan.missing.push({ taskId: task.id, kind: 'input', id: input.id, path: input.path })
    return
  }
  const bytes = fs.readFileSync(abs)
  const actualSha = hashBytes(bytes)
  if (input.sha256 && input.sha256 !== actualSha) {
    plan.warnings.push({ taskId: task.id, kind: 'input', id: input.id, message: '清单 sha 与文件不一致，以文件为准' })
  }
  const got = ensureAsset(bytes, abs, {
    name: input.name || path.basename(abs), role: input.role || 'ref',
    source: { taskId: task.id, kind: 'input', inputId: input.id },
  })
  activeShasByTask.set(task.id + ':' + actualSha, { assetId: got.assetId, version: got.version })
  plan.inputs.push({
    taskId: task.id, id: input.id, assetId: got.assetId, assetVersion: got.version,
    newAsset: plan.assets.some((row) => row.id === got.assetId),
    legacyPath: input.path,
  })
}

function planReference(task) {
  const reference = task.reference
  if (!reference || reference.assetId) return
  const abs = resolveInWorkspace(reference.path)
  if (abs === '' || !fs.existsSync(abs)) {
    plan.missing.push({ taskId: task.id, kind: 'reference', path: reference.path })
    return
  }
  const bytes = fs.readFileSync(abs)
  const actualSha = hashBytes(bytes)
  if (reference.sha256 && reference.sha256 !== actualSha) {
    plan.warnings.push({ taskId: task.id, kind: 'reference', message: 'reference sha 与文件不一致，以文件为准' })
  }
  const got = ensureAsset(bytes, abs, {
    name: path.basename(abs), role: 'ref',
    source: { taskId: task.id, kind: 'reference' },
  })
  const key = task.id + ':' + got.sha
  const inInputs = activeShasByTask.has(key)
  plan.references.push({
    taskId: task.id, assetId: got.assetId, assetVersion: got.version,
    needsInput: !inInputs, legacyPath: reference.path,
  })
}

for (const task of manifest.tasks || []) {
  // 先输入，再 reference：reference 可以复用输入池里同 sha 的资产
  for (const input of task.inputs || []) planInput(task, input)
  planReference(task)
}

if (!jsonOut) {
  console.log('工作区：' + ws)
  console.log('模式：' + (apply ? 'APPLY' : 'DRY-RUN（不写盘）'))
  console.log('任务：' + (manifest.tasks || []).length)
  console.log('将新建资产：' + plan.assets.length + '；复用已有：' + plan.reused.length)
  console.log('将改输入条目：' + plan.inputs.length + '；将处理 reference：' + plan.references.length)
  console.log('缺失文件：' + plan.missing.length + '；警告：' + plan.warnings.length + '；跳过已移除输入：' + plan.skippedRemoved)
  for (const row of plan.assets) console.log('  + ' + row.id + ' ' + row.alias + ' ' + row.file + ' ' + (row.w || '?') + '×' + (row.h || '?') + ' sha=' + row.sha256.slice(0, 8))
  for (const row of plan.references.filter((item) => item.needsInput)) console.log('  + 输入引用（来自 reference） t=' + row.taskId + ' ' + row.assetId + '@v' + row.assetVersion)
  for (const row of plan.missing) console.log('  ! 缺文件 t=' + row.taskId + ' ' + row.kind + ' ' + row.path)
  for (const row of plan.warnings) console.log('  ! ' + JSON.stringify(row))
  if (!apply) console.log('\n确认后加 --apply 写盘（会先备份 workspace.json / assets.json）。')
}

if (plan.missing.length > 0 && apply) {
  console.error('\n有缺失文件，拒绝 apply。先修文件或单独处理缺失项。')
  process.exit(1)
}

if (apply && (plan.assets.length > 0 || plan.inputs.length > 0 || plan.references.length > 0)) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupDir = path.join(ws, '.assetstudio', 'backups')
  fs.mkdirSync(backupDir, { recursive: true })
  fs.copyFileSync(path.join(ws, '.assetstudio', 'workspace.json'), path.join(backupDir, 'workspace.assets-' + stamp + '.json'))
  if (fs.existsSync(assetsJsonPath)) fs.copyFileSync(assetsJsonPath, path.join(backupDir, 'assets-' + stamp + '.json'))

  // 1) 新资产文件 + 每个资产的 asset.json（含仅从 reference 建出来的资产）
  for (const row of plan.assets) {
    const asset = assets.find((item) => item.id === row.id)
    if (!asset) continue
    const target = path.join(ws, asset.versions[0].file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(row.sourceAbs, target)
    fs.writeFileSync(path.join(path.dirname(target), 'asset.json'), JSON.stringify(asset, null, 2) + '\n', 'utf8')
  }
  for (const task of manifest.tasks || []) {
    for (const input of task.inputs || []) {
      if (!input || input.removedAt || (input.assetId && input.assetVersion)) continue
      const abs = resolveInWorkspace(input.path)
      if (!abs || !fs.existsSync(abs)) continue
      const got = shaIndex.get(hashBytes(fs.readFileSync(abs)))
      if (!got) continue
      const asset = assets.find((item) => item.id === got.assetId)
      if (!asset) continue
      const version = asset.versions.find((v) => Number(v.version) === got.version) || asset.versions[0]
      input.assetId = asset.id
      input.assetVersion = Number(version.version)
      input.mode = 'reference'
      input.legacyPath = input.path
      input.path = version.file
      input.sha256 = version.sha256
    }
    const reference = task.reference
    if (reference && !reference.assetId) {
      const abs = resolveInWorkspace(reference.path)
      if (abs && fs.existsSync(abs)) {
        const got = shaIndex.get(hashBytes(fs.readFileSync(abs)))
        if (got) {
          reference.assetId = got.assetId
          reference.assetVersion = got.version
          task.referenceAssetId = got.assetId
          task.referenceAssetVersion = got.version
          const key = task.id + ':' + hashBytes(fs.readFileSync(abs))
          if (!activeShasByTask.has(key)) {
            const asset = assets.find((row) => row.id === got.assetId)
            const inputs = Array.isArray(task.inputs) ? task.inputs.slice() : []
            const max = inputs.reduce((acc, item) => {
              const n = Number(String(item.id || '').replace(/^in-/, ''))
              return Number.isFinite(n) ? Math.max(acc, n) : acc
            }, 0)
            inputs.push({
              id: 'in-' + (max + 1),
              assetId: got.assetId,
              assetVersion: got.version,
              mode: 'reference',
              path: asset.versions.find((v) => Number(v.version) === got.version).file,
              sha256: asset.versions.find((v) => Number(v.version) === got.version).sha256,
              role: 'ref',
              name: path.basename(reference.path),
              addedAt: new Date().toISOString(),
              addedBy: 'migration',
              supersededBy: null,
              removedAt: null,
              legacyPath: reference.path,
            })
            task.inputs = inputs
          }
        }
      }
    }
  }

  // 2) 资产台账
  index.schemaVersion = 1
  index.nextId = nextId
  index.assets = assets
  index.migratedAt = new Date().toISOString()
  fs.writeFileSync(assetsJsonPath, JSON.stringify(index, null, 2) + '\n', 'utf8')

  // 3) manifest（保留 schema 迁移逻辑；revision 自动 +1）
  for (const task of manifest.tasks || []) {
    if (task.reference && task.reference.assetId) {
      task.referenceAssetId = task.reference.assetId
      task.referenceAssetVersion = task.reference.assetVersion
    }
  }
  manifest.assetSchemaVersion = 1
  manifest.assetsMigratedAt = new Date().toISOString()
  writeManifest(ws, manifest)

  if (!jsonOut) {
    console.log('\n已写入：' + assetsJsonPath)
    console.log('已备份：' + backupDir)
    console.log('请检查后提交：git -C "' + ws + '" status')
  }
}

if (jsonOut) console.log(JSON.stringify(plan, null, 2))
