#!/usr/bin/env node
/**
 * 主题门禁：防止面板样式持续偏移。
 *
 * 规则（见 spec/40-theme.md）：
 * 1. 颜色字面量只允许出现在 TOKENS 块里；
 * 2. 阴影与磨砂色调层是白名单例外（行内含 boxShadow / glassTint）；
 * 3. 圆角只允许 token 或药丸值 999；
 * 4. 禁止重新引入 PALETTES / detectMode / useMode；
 * 5. 控件必须走统一组件（Btn / Field / Select / Thumb），裸 button/input 受限。
 *
 * P5 之后源码拆成 client/src/*.js：逐文件检查颜色/圆角/边框，
 * 但"组件是否存在""样式 token 是否都有定义"按**全部文件合并**判定。
 *
 * 用法：node tools/theme-lint.mjs [file...]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC_DIR = path.join(HERE, '..', 'client', 'src')
const targets = process.argv.slice(2)
const files = targets.length > 0
  ? targets
  : fs.readdirSync(SRC_DIR).filter((name) => name.endsWith('.js')).map((name) => path.join(SRC_DIR, name))

const COLOR = /(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\()/
const RADIUS = /borderRadius:\s*([^,}\n]+)/g

let failed = false
const problems = []
const allLines = []
const allOrigins = []

/** TOKENS 块的行区间（按文件算，允许跨文件只有一个 TOKENS 定义）。 */
function tokensRange(lines) {
  const start = lines.findIndex((line) => line.includes('const TOKENS = {'))
  if (start < 0) return null
  let depth = 0
  let end = start
  for (let i = start; i < lines.length; i += 1) {
    depth += (lines[i].match(/{/g) || []).length - (lines[i].match(/}/g) || []).length
    if (i > start && depth <= 0) { end = i; break }
  }
  return { start, end }
}

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  allLines.push(...lines)
  allOrigins.push(...lines.map(() => path.basename(file)))
  const range = tokensRange(lines)
  const inTokens = (index) => range !== null && index >= range.start && index <= range.end

  lines.forEach((line, index) => {
    const lineNo = index + 1
    if (line.trim().startsWith('*') || line.trim().startsWith('//')) return
    if (!inTokens(index) && COLOR.test(line)) {
      const allowed = (line.includes('boxShadow') && !line.includes('color:')) || line.includes('scrollbarColor') || line.includes('--dsh-scrollbar') || line.includes('dshas-scroll')
      if (!allowed) problems.push(`${path.basename(file)}:${lineNo} 直接写了颜色（应改用 TOKENS） → ${line.trim().slice(0, 110)}`)
    }
    if (!inTokens(index)) {
      for (const match of line.matchAll(RADIUS)) {
        const value = match[1].trim()
        if (/^(p|S)\.radius(Xs|Sm|Md|Lg)$/.test(value)) continue
        if (value === '999' || value === "'50%'" || value === '"50%"') continue
        if (/^[a-zA-Z_$][\w$.]*$/.test(value)) continue
        problems.push(`${path.basename(file)}:${lineNo} 非白名单圆角 ${value}（用 radius-xs/sm/md） → ${line.trim().slice(0, 110)}`)
      }
    }
    if (!inTokens(index) && /1px solid/.test(line) && !/outline|focus/.test(line)) {
      problems.push(`${path.basename(file)}:${lineNo} 用了 1px 边框（宿主默认 0.5px，改用 S.borderWidth） → ${line.trim().slice(0, 110)}`)
    }
    if (!inTokens(index) && /boxShadow:\s*'0\s+\d+px/.test(line)) {
      problems.push(`${path.basename(file)}:${lineNo} 手写阴影（改用 elevation-prominent / elevation-panel） → ${line.trim().slice(0, 110)}`)
    }
  })

  for (const banned of ['PALETTES', 'detectMode', 'useMode']) {
    const hit = lines.findIndex((line) => new RegExp(`\\b${banned}\\b`).test(line))
    if (hit >= 0) problems.push(`${path.basename(file)}:${hit + 1} 出现了 ${banned}（主题必须由 token 接管，见 spec/40-theme.md §1）`)
  }
}

// ---- 以下按"全部源码合并"判定 ----
const combined = allLines.join('\n')
const rawButtons = allLines.map((line, i) => (/h\('button',\s*\{/.test(line) ? i : -1)).filter((i) => i >= 0)
const rawButtonsOutsidePrimitives = rawButtons.filter((i) => allOrigins[i] !== 'controls.js')
if (rawButtonsOutsidePrimitives.length > 0) problems.push(`h('button') 出现在统一控件文件之外：${Array.from(new Set(rawButtonsOutsidePrimitives.map((i) => allOrigins[i]))).join(', ')}（只允许 controls.js 的原语实现：Btn/Select/B-91 角色控件）`)

const rawFields = allLines.filter((line) => /h\('(input|select)',\s*\{/.test(line)).length
const hasCheckbox = /function Checkbox\(/.test(combined)
if (rawFields > (hasCheckbox ? 1 : 0)) problems.push(`h('input'/'select') 出现 ${rawFields} 处：除 Checkbox 内部外都应改用 h(Field, { … })（spec/45-controls.md §3）`)

for (const [name, message] of [
  ['Btn', '找不到 Btn 组件：所有可点控件必须走统一组件（spec/45-controls.md）'],
  ['Select', '找不到 Select 组件：下拉必须走自建 listbox（spec/45-controls.md §3.3）'],
  ['Field', '找不到 Field 组件：输入框/下拉必须走统一组件（spec/45-controls.md §3）'],
]) {
  if (!new RegExp('function ' + name + '\\(').test(combined)) problems.push(message)
}
if (!/function Thumb\(/.test(combined)) problems.push('找不到 Thumb 组件：缩略图必须走统一组件')

const usedTokens = new Set([...combined.matchAll(/\bS\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]))
const definedTokens = new Set([...combined.matchAll(/(?:^|[\s{,])([A-Za-z_$][\w$]*)\s*:/gm)].map((m) => m[1]))
const runtimeKeys = new Set(['length', 'map', 'filter', 'forEach', 'slice', 'concat', 'text', 'props', 'style', 'children', 'key', 'ref', 'type'])
const missingTokens = [...usedTokens].filter((name) => !definedTokens.has(name) && !runtimeKeys.has(name))
if (missingTokens.length > 0) problems.push(`样式 token 不存在：${missingTokens.join(', ')}（S.xxx 引用了没定义的键，会静默降级）`)

if (problems.length > 0) {
  failed = true
  for (const item of problems.slice(0, 12)) console.log('  ' + item)
  console.log(`✗ 主题检查：${problems.length} 处问题（${files.length} 个源码文件）`)
} else {
  console.log(`✓ 主题检查通过：${files.length} 个源码文件 token 化，无硬编码颜色/圆角`)
}
process.exit(failed ? 1 : 0)
