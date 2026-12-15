#!/usr/bin/env node
/**
 * 生成开发版插件包（与稳定版包名/标题隔离）。
 *
 *   node tools/dev-package.mjs [--rev 0]
 *
 * 产物：.dev/package（本地生成，不进 git）
 *   - package.json: @blackrock/asset-studio-dev, <version>-dev.<rev>
 *   - locale: 资产工作台-开发版 / Asset Studio (Dev)
 *   - cordis.patch.yml: id=asset-studio-dev
 *   - client.js 用开发包名重新构建（__PKG_NAME__）
 *
 * 安装到 dev profile：
 *   dsh plugin --profile asset-studio-dev remove @blackrock/asset-studio
 *   dsh plugin --profile asset-studio-dev add .dev/package
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { variantOf } from './variants.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const outDir = path.join(root, '.dev/package')
const revArg = process.argv.indexOf('--rev')
const rev = revArg >= 0 ? String(process.argv[revArg + 1] || '0') : '0'

const stable = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const baseVersion = String(fs.readFileSync(path.join(root, 'VERSION'), 'utf8')).trim().replace(/-dev\.\d+$/, '')
const devVersion = baseVersion + '-dev.' + rev

if (!outDir.startsWith(path.join(root, '.dev'))) throw new Error('拒绝写到 .dev 之外：' + outDir)
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

const copy = ['index.js', 'lib', 'engines', 'templates', 'locale', 'docs', 'icon.svg', 'cordis.patch.yml', 'README.md', 'LICENSE']
for (const name of copy) {
  const src = path.join(root, name)
  if (!fs.existsSync(src)) continue
  fs.cpSync(src, path.join(outDir, name), { recursive: true })
}

const pkg = {
  ...stable,
  name: '@blackrock/asset-studio-dev',
  version: devVersion,
  description: (stable.description || '') + '（开发版，与稳定版隔离）',
}
fs.writeFileSync(path.join(outDir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n', 'utf8')

function rewriteLocale(file, title, description) {
  const p = path.join(outDir, 'locale', file)
  if (!fs.existsSync(p)) return
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'))
  doc.meta = doc.meta || {}
  doc.meta.title = title
  doc.meta.description = description
  fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n', 'utf8')
}
rewriteLocale('zh.json', '资产工作台-开发版', '资产工作台的开发版（与稳定版隔离）；用于在 dev profile 里验证未发布的改动。')
rewriteLocale('en.json', 'Asset Studio (Dev)', 'Development build of Asset Studio, isolated from the stable installation.')

fs.writeFileSync(path.join(outDir, 'cordis.patch.yml'),
  "- insert:\n    - id: asset-studio-dev\n      name: '@blackrock/asset-studio-dev'\n", 'utf8')

// 写入 dev 变体（host 读取）
const devVariant = variantOf('dev')
const variantFile = path.join(outDir, 'lib/variant.js')
fs.mkdirSync(path.dirname(variantFile), { recursive: true })
fs.writeFileSync(variantFile, '/** 生成文件：开发版变体（源：tools/variants.mjs）。 */\nexport const VARIANT = ' + JSON.stringify(devVariant, null, 2) + '\n', 'utf8')

const gitignore = path.join(root, '.gitignore')
if (fs.existsSync(gitignore)) {
  const text = fs.readFileSync(gitignore, 'utf8')
  if (!/^\.dev\/?$/m.test(text)) fs.writeFileSync(gitignore, text.trimEnd() + '\n.dev/\n', 'utf8')
}

const build = spawnSync(process.execPath, [
  path.join(root, 'tools/client-build.mjs'),
  '--pkg-name', pkg.name,
  '--out', path.relative(root, path.join(outDir, 'client.js')),
  '--variant', 'dev',
], { cwd: root, stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
if (build.status !== 0) process.exit(build.status || 1)

console.log('\n已生成开发版包：.dev/package')
console.log('  name:    ' + pkg.name)
console.log('  version: ' + pkg.version)
console.log('  title:   资产工作台-开发版')
console.log('\n安装到 dev profile：')
console.log('  dsh plugin --profile asset-studio-dev remove @blackrock/asset-studio')
console.log('  dsh plugin --profile asset-studio-dev add .dev/package')
