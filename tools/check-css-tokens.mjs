#!/usr/bin/env node
/**
 * CSS token 门禁：parts/ 里（tokens 片段除外）禁止裸色值，颜色必须走 var(--…)。
 *
 * 允许 var() 的 fallback 里写颜色（例如 var(--x, rgba(0,0,0,.06))）：扫描前先整体剔除 var(...)。
 * 这样"主题 token + 降级值"仍然是单点的，不会在组件里散落硬编码颜色。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const partsDir = path.join(root, 'client/src/styles/parts')

/** 去掉 var(...)（支持括号嵌套），剩下的文本里不该再有颜色字面量。 */
export function stripVars(text) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const at = text.indexOf('var(', i)
    if (at < 0) { out += text.slice(i); break }
    out += text.slice(i, at)
    let depth = 0
    let j = at + 3
    for (; j < text.length; j += 1) {
      if (text[j] === '(') depth += 1
      else if (text[j] === ')') { depth -= 1; if (depth === 0) { j += 1; break } }
    }
    i = j
  }
  return out
}

const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/

/** @param {{file:string, text:string}[]} files */
export function checkCssTokens(files) {
  const errors = []
  for (const { file, text } of files) {
    if (path.basename(file).startsWith('00-tokens')) continue
    const clean = text.replace(/\/\*[\s\S]*?\*\//g, '')
    const rest = stripVars(clean)
    rest.split(/\r?\n/).forEach((line, index) => {
      if (RAW_COLOR.test(line)) {
        errors.push(file + ':' + (index + 1) + ' 裸色值（改 var(--…)）')
      }
    })
  }
  return errors
}

function walk(dir, prefix = '') {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel))
    else if (entry.name.endsWith('.css')) out.push(rel)
  }
  return out.sort()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = walk(partsDir).map((rel) => ({
    file: 'parts/' + rel,
    text: fs.readFileSync(path.join(partsDir, rel), 'utf8'),
  }))
  const errors = checkCssTokens(files)
  if (errors.length > 0) {
    console.log('CSS TOKENS FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  console.log('CSS TOKENS OK：' + files.length + ' 个片段，颜色均走 token')
}
