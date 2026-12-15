#!/usr/bin/env node
/**
 * 工作区升级：把已有工作区补齐到当前插件版本（幂等，可重复跑）。
 *
 * 做的事：
 *   1. 迁移 schema（ensureSchema 内部只前向）
 *   2. 写入能力路线表 .assetstudio/capabilities.json（不存在时，显式写 plugin-default）
 *   3. 打印每个工作区的 schema / 路线状态
 *
 * 用法：
 *   node tools/migrate-workspaces.mjs            # 只检查（dry-run）
 *   node tools/migrate-workspaces.mjs --apply    # 真写
 *   node tools/migrate-workspaces.mjs --apply <dir1> <dir2>   # 只处理指定目录
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(here, '..')

const { getConfig } = await import(pathToFileURL(path.join(ROOT, 'lib/core/store.js')).href)
const workspace = await import(pathToFileURL(path.join(ROOT, 'lib/core/workspace.js')).href)
const capabilities = await import(pathToFileURL(path.join(ROOT, 'lib/core/capabilities.js')).href)

const apply = process.argv.includes('--apply')
const explicit = process.argv.slice(2).filter((item) => !item.startsWith('--'))

function looksLikeWorkspace(dir) {
  try { return fs.existsSync(path.join(dir, '.assetstudio', 'workspace.json')) } catch (error) { return false }
}

const candidates = new Set()
for (const dir of explicit) candidates.add(path.resolve(dir))
try {
  for (const item of (workspace.readRegistry().workspaces || [])) if (item.path) candidates.add(path.resolve(item.path))
} catch (error) { /* 登记册可能不存在 */ }
try {
  const pointer = workspace.readPointer(process.env.DSH_SESSION_ID || '')
  if (pointer && pointer.path) candidates.add(path.resolve(pointer.path))
} catch (error) { /* 没有指针 */ }
try {
  const { workspaceRoot } = getConfig()
  if (workspaceRoot && fs.existsSync(workspaceRoot)) {
    for (const entry of fs.readdirSync(workspaceRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) candidates.add(path.join(workspaceRoot, entry.name))
    }
  }
} catch (error) { /* 忽略 */ }

const targets = [...candidates].filter(looksLikeWorkspace)
if (targets.length === 0) {
  console.log('MIGRATE SKIP：没有找到任何工作区（登记册/会话指针/workspaceRoot 都为空）')
  process.exit(0)
}

let changed = 0
for (const dir of targets) {
  const before = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, '.assetstudio/workspace.json'), 'utf8')).schemaVersion } catch (error) { return null } })()
  const routingBefore = capabilities.readRouting(dir)
  if (!apply) {
    console.log(`[dry] ${dir} | schema=${before} | 路线=${routingBefore.exists ? '有' : '缺'}`)
    continue
  }
  let after = before
  try {
    const ensured = workspace.ensureSchema(dir) || {}
    after = ensured.manifest ? ensured.manifest.schemaVersion : before
  } catch (error) {
    console.log(`[fail] ${dir} | ${String((error && error.message) || error).slice(0, 120)}`)
    continue
  }
  const routingAfter = capabilities.readRouting(dir)
  const didChange = before !== after || (routingBefore.exists !== routingAfter.exists)
  if (didChange) changed += 1
  console.log(`[${didChange ? 'ok' : '='}] ${dir} | schema ${before}→${after} | 路线 ${routingBefore.exists ? '有' : '缺'}→${routingAfter.exists ? '有' : '缺'}`)
}

if (apply) console.log('已处理 ' + targets.length + ' 个工作区，其中 ' + changed + ' 个有变化')
else console.log('dry-run：' + targets.length + ' 个工作区（加 --apply 才写）')
