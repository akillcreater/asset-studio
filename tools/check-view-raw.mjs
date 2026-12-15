#!/usr/bin/env node
/**
 * 视图原生控件门禁：views / app.js 里禁止直接写原生控件，必须走 ui 里的 primitive。
 *
 * 例外：
 *   - client/src/controls.js（primitive 自己实现原生控件）
 *   - client/src/ui/**（后续拆分后的 primitive 目录）
 *   - 行内带 `allow-raw` 注释（需要时显式豁免，评审可见）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const srcDir = path.join(root, 'client/src')

const RAW_TAG = /h\(\s*['"](?:button|input|select|textarea|form)['"]/

const PRIMITIVES = ['Btn', 'Field', 'Select', 'Modal', 'Checkbox', 'Icon', 'Tip', 'Segmented', 'Thumb']

/**
 * 视图文件里用到 primitive 时，必须真的 import 或本地声明。
 * （上一轮 PositionModal 漏 import Field，点击才炸；静态扫一遍就能提前发现）
 */
export function checkPrimitiveImports(files) {
  const errors = []
  for (const { file, text } of files) {
    const imported = new Set()
    const importMatch = text.match(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]*controls\.js['"]/s)
    if (importMatch) {
      for (const raw of importMatch[1].split(',')) {
        const name = raw.trim().split(/\s+as\s+/).pop()
        if (name) imported.add(name)
      }
    }
    for (const name of PRIMITIVES) {
      const declared = imported.has(name) || new RegExp('(?:function|const|let|var)\\s+' + name + '\\b').test(text)
      if (!declared && new RegExp('h\\(\\s*' + name + '\\b').test(text)) {
        errors.push(file + ' 用了 ' + name + ' 但没有 import/声明')
      }
    }
  }
  return errors
}

/**
 * 视图声明的 NEED（必须由外层传入的 prop）要在 h(View, {...}) 调用里出现。
 * 抓的是"拆视图后忘了传 prop"这一类（Field/Thumb 事故的同类）。
 */
export function checkViewNeeds(views, texts) {
  const errors = []
  const allText = Array.isArray(texts) ? texts.join('\n') : String(texts || '')
  for (const { name, needs } of views) {
    if (!needs.length) continue
    const at = allText.indexOf('h(' + name + ', {')
    if (at < 0) { errors.push('客户端源码没有使用视图 ' + name); continue }
    const block = allText.slice(at, at + 900)
    for (const prop of needs) {
      if (!new RegExp('(?:^|[\\s,{])' + prop + '(?=[\\s,}])').test(block)) {
        errors.push(name + ' 需要 prop ' + prop + '，但调用处没传')
      }
    }
  }
  return errors
}

/** @param {{file:string, text:string}[]} files */
export function checkViewRaw(files) {
  const errors = []
  for (const { file, text } of files) {
    text.split(/\r?\n/).forEach((line, index) => {
      if (RAW_TAG.test(line) && !line.includes('allow-raw')) {
        errors.push(file + ':' + (index + 1) + ' 原生控件（改 ui 里的 primitive，或行内标 allow-raw）')
      }
    })
  }
  return errors
}

function walk(dir, prefix = '') {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name
    if (entry.isDirectory()) {
      if (rel === 'ui') continue
      out.push(...walk(path.join(dir, entry.name), rel))
    } else if (entry.name.endsWith('.js') && entry.name !== 'controls.js' && entry.name !== 'styles.gen.js') {
      out.push(rel)
    }
  }
  return out.sort()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = walk(srcDir).map((rel) => ({ file: rel, text: fs.readFileSync(path.join(srcDir, rel), 'utf8') }))
  const viewNeeds = walk(srcDir)
    .filter((rel) => rel.startsWith('views/'))
    .map((rel) => {
      const text = fs.readFileSync(path.join(srcDir, rel), 'utf8')
      const m = text.match(/export const NEED = \[([^\]]*)\]/)
      const needs = m ? m[1].split(',').map((x) => x.trim().replace(/['"]/g, '')).filter(Boolean) : []
      return { name: rel.replace(/^views\//, '').replace(/\.js$/, ''), needs }
    })
  const appText = fs.readFileSync(path.join(srcDir, 'app.js'), 'utf8')
  const errors = checkViewRaw(files).concat(checkPrimitiveImports(files)).concat(checkViewNeeds(viewNeeds, files.map((item) => item.text)))
  if (errors.length > 0) {
    console.log('VIEW RAW FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  console.log('VIEW RAW OK：' + files.length + ' 个文件未直接使用原生控件')
}
