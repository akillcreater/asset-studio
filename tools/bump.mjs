#!/usr/bin/env node
/**
 * 改版本号（唯一入口）。
 *
 * 以前要同时改 VERSION / package.json / client.js BUILD 三处，漏一个就不同步。
 * 现在只改这一处：
 *   node tools/bump.mjs 4.32.0
 * 它会同步三处，并跑 version-lint 复核。
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const next = String(process.argv[2] || '').trim()
if (!/^\d+\.\d+\.\d+$/.test(next)) {
  console.log('用法：node tools/bump.mjs <major.minor.patch>（例子：4.32.0）')
  process.exit(1)
}

const current = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim()
if (current === next) {
  console.log('已经是 ' + next + '，无需修改')
  process.exit(0)
}

fs.writeFileSync(path.join(root, 'VERSION'), next + '\n')

const pkgFile = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
pkg.version = next
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n')

// 客户端版本号在源码里；改完重新构建，client.js 是产物
const versionFile = path.join(root, 'client/src/version.js')
const versionSource = fs.readFileSync(versionFile, 'utf8')
const replaced = versionSource.replace(/export const BUILD = '[^']+'/, "export const BUILD = '" + next + "'")
if (replaced === versionSource) {
  console.log('警告：client/src/version.js 里没找到 BUILD，未修改')
} else {
  fs.writeFileSync(versionFile, replaced)
}

console.log('已更新：' + current + ' → ' + next + '（VERSION / package.json / client BUILD）')
try {
  execFileSync(process.execPath, [path.join(here, 'version-lint.mjs')], { stdio: 'inherit' })
} catch (error) {
  process.exit(1)
}
