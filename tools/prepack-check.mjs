#!/usr/bin/env node
/**
 * 发布前检查（prepack 调用）。
 *
 * 为什么需要：`client.js` 是构建产物，`engines/` 是运行时必需的大件。
 * 发版最容易犯两个错：① 发了旧产物；② files 白名单漏了 engines（用户装上跑不了）。
 * 这里把这两类错在 `pnpm pack` 之前就挡掉。
 *
 * 用法：node tools/prepack-check.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const problems = []

/** 跑一个门禁脚本，失败即记问题。 */
function runGate(label, file, args = []) {
  const res = spawnSync(process.execPath, [path.join(here, file), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
  const tail = String(res.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || ''
  if (res.status !== 0) problems.push(label + ' 失败：' + tail)
  return res.status === 0
}

// 1) 产物必须与源码一致
runGate('客户端构建一致', 'client-build.mjs', ['--check'])
// 2) 版本三处一致
runGate('版本一致', 'version-lint.mjs')
// 3) 单测
runGate('单元测试', 'unit-test.mjs')
// 4) 工具文档不漂移
runGate('工具文档', 'tool-docs.mjs')

// 5) 运行时必需文件存在
const required = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'LICENSE',
  'lib/io/routes.js',
  'lib/tools/workspace.js',
  'engines/qwen-comfyui/capability.json',
  'engines/qwen-comfyui/qwen_layers.py',
  'templates/direct.json',
]
for (const rel of required) {
  if (!fs.existsSync(path.join(root, rel))) problems.push('缺少运行必需文件：' + rel)
}

// 6) files 白名单：必须含 engines，不能含开发目录
const files = pkg.files || []
if (!files.includes('engines')) problems.push('files 里没有 engines（发出去的包会没有拆层脚本）')
if (!files.includes('templates')) problems.push('files 里没有 templates（发出去的包 task_create 会报“未知模板”）')
for (const banned of ['tools', 'tests', 'tmp', '.out', 'node_modules', 'pm', 'spec']) {
  if (files.includes(banned)) problems.push('files 里不该包含 ' + banned)
}

// 7) 元数据
if (!pkg.license) problems.push('package.json 缺 license')
if (!pkg.repository || !pkg.repository.url) problems.push('package.json 缺 repository.url')
const allowLocalName = process.env.LS_ALLOW_LOCAL_NAME === '1'
if (!pkg.name) problems.push('package.json 缺 name')
else if (pkg.name.startsWith('@local/') && !allowLocalName) {
  problems.push('包名还是 ' + pkg.name + '：发布前用 node tools/rename-package.mjs <@scope/name> 改成公开名（本地打包实测可设 LS_ALLOW_LOCAL_NAME=1）')
} else if (pkg.name.startsWith('@local/') && allowLocalName) {
  console.log('提示：允许 @local 包名（LS_ALLOW_LOCAL_NAME=1，仅用于本地 tarball 实测）')
}

if (problems.length === 0) {
  console.log('PREPACK OK：产物一致 · 版本一致 · 单测通过 · 工具文档一致 · files 含 engines · 元数据完整')
  process.exit(0)
}
console.log('PREPACK FAIL：' + problems.length + ' 处')
for (const item of problems) console.log('  - ' + item)
process.exit(1)
