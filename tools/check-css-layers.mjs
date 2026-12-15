#!/usr/bin/env node
/**
 * CSS 分层契约门禁：client/src/styles/app.css 只能当"清单"，不能写规则。
 *
 * 规则（与 docs/pm/drafts/2026-12-css-and-components.md 对齐）：
 *   1. 必须有 @layer 顺序声明，且顺序固定：tokens → base → components → views → responsive → theme
 *   2. 每个 @import 必须带 layer(...)，层名在白名单里
 *   3. 同一片段不得重复 import
 *   4. app.css 本身除注释 / @layer / @import 外不许有规则
 *   5. parts/ 下每个 .css 都必须被 import（不许游离片段）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const stylesDir = path.join(root, 'client/src/styles')
const appCss = path.join(stylesDir, 'app.css')

export const LAYER_ORDER = Object.freeze(['tokens', 'base', 'components', 'views', 'responsive', 'theme'])

export function checkAppCss(css, { files = [] } = {}) {
  const errors = []
  const text = String(css || '')
  // 先去掉注释：注释里提到 @layer / @import 不能当成契约
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, '')

  const decl = clean.match(/@layer\s+([^;]+);/)
  if (!decl) {
    errors.push('缺少 @layer 顺序声明')
  } else {
    const names = decl[1].split(',').map((item) => item.trim()).filter(Boolean)
    if (JSON.stringify(names) !== JSON.stringify(LAYER_ORDER)) {
      errors.push('层顺序不符：' + names.join(', ') + '（应为 ' + LAYER_ORDER.join(', ') + '）')
    }
  }

  const imports = [...clean.matchAll(/@import\s+url\(\s*['"]([^'"]+)['"]\s*\)\s+layer\(([^)]+)\)\s*;/g)]
  if (imports.length === 0) errors.push('没有任何 @import')
  const seen = new Set()
  for (const [, href, layer] of imports) {
    if (!LAYER_ORDER.includes(layer)) errors.push('未知层：' + layer + '（' + href + '）')
    if (seen.has(href)) errors.push('重复 import：' + href)
    seen.add(href)
    const rel = href.replace(/^\.\//, '')
    if (files.length > 0 && !files.includes(rel)) errors.push('import 的片段不存在：' + rel)
  }

  if (files.length > 0) {
    for (const rel of files) {
      const href = './' + rel
      if (!seen.has(href)) errors.push('片段没有被 import：' + rel)
    }
  }

  const rest = clean
    .replace(/@layer\s+[^;]+;/g, '')
    .replace(/@import\s+url\([^)]*\)\s+layer\([^)]+\)\s*;/g, '')
    .trim()
  if (rest !== '') errors.push('app.css 里写了规则（只允许 @layer 与 @import）：' + rest.slice(0, 80))

  return errors
}

function listParts(dir, prefix = '') {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name
    if (entry.isDirectory()) out.push(...listParts(path.join(dir, entry.name), rel))
    else if (entry.name.endsWith('.css')) out.push(rel)
  }
  return out.sort()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const css = fs.readFileSync(appCss, 'utf8')
  // 与 @import 的 href 对齐：统一带 parts/ 前缀
  const files = listParts(path.join(stylesDir, 'parts')).map((rel) => 'parts/' + rel)
  const errors = checkAppCss(css, { files })
  if (errors.length > 0) {
    console.log('CSS LAYERS FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  console.log('CSS LAYERS OK：' + files.length + ' 个片段 · 层顺序 ' + LAYER_ORDER.join(' → '))
}
