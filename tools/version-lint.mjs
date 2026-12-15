#!/usr/bin/env node
/**
 * 版本一致性门禁：`VERSION` 是唯一真源。
 *
 * 之前版本号手写在三处（VERSION / package.json / client.js BUILD），
 * 已经出过一次不同步。这个脚本只**检查**，不写文件。
 *
 * 修复方式：`node tools/bump.mjs <version>`
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const version = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim()
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
// 客户端版本在源码里（client.js 是构建产物，不再含 BUILD 常量）
const clientVersionSource = fs.readFileSync(path.join(root, 'client/src/version.js'), 'utf8')
const buildMatch = clientVersionSource.match(/export const BUILD = '([^']+)'/)

const problems = []
if (pkg.version !== version) problems.push('package.json 是 ' + pkg.version + '，VERSION 是 ' + version)
if (!buildMatch) problems.push('client/src/version.js 里找不到 BUILD')
else if (buildMatch[1] !== version) problems.push('client/src/version.js 是 ' + buildMatch[1] + '，VERSION 是 ' + version)

if (problems.length === 0) {
  console.log('VERSION OK：' + version + '（VERSION / package.json / client BUILD 一致）')
  process.exitCode = 0
} else {
  console.log('VERSION FAIL：')
  for (const item of problems) console.log('  - ' + item)
  console.log('  修复：node tools/bump.mjs ' + version)
  process.exitCode = 1
}
