#!/usr/bin/env node
/**
 * 客户端构建：client/src/*.js → client.js（单文件懒工厂）。
 *
 * 平台 ABI 是 `window.__ModuleLoader__.load({ id, factory })`，浏览器不解析相对 import，
 * 所以源码用真 ES 模块写、由 esbuild 打成 iife，再套上平台要求的 factory 外壳。
 *
 * 用法：
 *   node tools/client-build.mjs            # 构建并写 client.js
 *   node tools/client-build.mjs --check    # 只校验 client.js 是否与当前源码一致
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'
import { variantOf } from './variants.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const entry = path.join(root, 'client/src/index.js')

const argv = process.argv.slice(2)
const argOf = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 ? argv[at + 1] : ''
}
const outArg = argOf('--out')
const target = outArg ? path.resolve(root, outArg) : path.join(root, 'client.js')
const pkgName = argOf('--pkg-name') || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name
const variant = variantOf(argOf('--variant') || 'stable')

/**
 * 把 client/src/styles/app.css（@layer + @import 清单）拼成运行时 CSS 字符串。
 * - 每个 part 重新包进自己的 @layer，避免注入的 <style> 里 @import 相对路径失效
 * - 产物写到 client/src/styles.gen.js（由 app.js import，不要手改）
 */
function buildPanelCss() {
  const stylesDir = path.join(root, 'client/src/styles')
  const manifest = fs.readFileSync(path.join(stylesDir, 'app.css'), 'utf8')
  const layerDecl = manifest.match(/@layer\s+([^;]+);/)
  if (!layerDecl) throw new Error('styles/app.css 缺少 @layer 顺序声明')
  const order = layerDecl[1].split(',').map((x) => x.trim()).filter(Boolean)
  const imports = [...manifest.matchAll(/@import\s+url\(\s*['"]([^'"]+)['"]\s*\)\s+layer\(([^)]+)\)\s*;/g)]
  const chunks = ['@layer ' + order.join(', ') + ';']
  for (const [, href, layer] of imports) {
    const file = path.join(stylesDir, href.replace(/^\.\//, ''))
    if (!fs.existsSync(file)) throw new Error('styles 片段不存在：' + href)
    const text = fs.readFileSync(file, 'utf8').trimEnd()
    chunks.push('@layer ' + layer + ' {\n' + text + '\n}')
  }
  return chunks.join('\n\n') + '\n'
}

const panelCss = buildPanelCss()
fs.writeFileSync(
  path.join(root, 'client/src/styles.gen.js'),
  '/** 构建产物：由 tools/client-build.mjs 从 client/src/styles/ 生成，不要手改。 */\n'
    + 'export const PANEL_CSS = ' + JSON.stringify(panelCss) + '\n',
  'utf8',
)

const result = await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  format: 'iife',
  globalName: '__LS_BUNDLE__',
  platform: 'browser',
  target: ['es2020'],
  define: { __PKG_NAME__: JSON.stringify(pkgName), __VARIANT__: JSON.stringify(variant), __VARIANT_ID__: JSON.stringify(variant.id) },
  write: false,
  legalComments: 'none',
})

const bundle = result.outputFiles[0].text.trimEnd()
const indented = bundle.split('\n').map((line) => (line === '' ? '' : '    ' + line)).join('\n')

const content = `/**
 * asset-studio 浏览器半边（**构建产物，不要手改**）。
 *
 * 源码：client/src/*.js（真 ES 模块）→ \`node tools/client-build.mjs\` → 本文件。
 * 门禁「client 构建一致」会校验本文件与源码同步；改完源码忘了构建会直接失败。
 */
window.__ModuleLoader__.load({
  id: '${pkgName}',
  factory(require) {
    const React = require('react')
${indented}
    return __LS_BUNDLE__.createFactory(React)
  },
})
`

if (process.argv.includes('--check')) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
  if (current !== content) {
    console.log('CLIENT BUILD FAIL：client.js 与 client/src 不一致（跑 node tools/client-build.mjs）')
    process.exit(1)
  }
  console.log('CLIENT BUILD OK：client.js 与 client/src 一致（' + content.split('\n').length + ' 行）')
  process.exit(0)
}

fs.writeFileSync(target, content)
console.log('已构建 client.js：' + content.split('\n').length + ' 行（源码 ' + fs.readdirSync(path.join(root, 'client/src')).length + ' 个模块）')
