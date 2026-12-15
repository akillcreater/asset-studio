#!/usr/bin/env node
/**
 * 改包名（发布前用）。
 *
 * 平台用包名当模块 id，包名写在两处：
 *   1. package.json 的 name
 *   2. cordis.patch.yml 的 name
 * 客户端代码不写死包名——构建时通过 __PKG_NAME__ 注入（tools/client-build.mjs）。
 *
 * 用法：node tools/rename-package.mjs @your-scope/asset-studio
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const next = String(process.argv[2] || '').trim()

if (!/^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(next)) {
  console.log('用法：node tools/rename-package.mjs @scope/name（小写，可带 scope）')
  process.exit(1)
}

const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const before = pkg.name
pkg.name = next
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')

const patchPath = path.join(root, 'cordis.patch.yml')
let patch = fs.readFileSync(patchPath, 'utf8')
patch = patch.replace(/name:\s*'[^']+'/, "name: '" + next + "'")
fs.writeFileSync(patchPath, patch)

console.log('包名：' + before + ' → ' + next)
console.log('已同步：package.json · cordis.patch.yml')

// 重新构建（客户端包名由构建注入）
try {
  execFileSync(process.execPath, [path.join(here, 'client-build.mjs')], { stdio: 'inherit' })
} catch (error) {
  process.exit(1)
}

console.log('提醒：')
console.log('  - 用户已有的工作区数据不受影响（数据在 ~/.dsh/.assets 与 .assetstudio，按目录而非包名）')
console.log('  - 如果他们装过旧包，需要先 plugin_manager remove_bundle 旧名，再装新名')
