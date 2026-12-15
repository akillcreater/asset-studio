#!/usr/bin/env node
/**
 * 客户端文件规模门禁：源文件不得超过 800 行；暂时拆不动的登记 allowlist（只减不增）。
 *
 * allowlist 规则：
 *   - 文件超过上限且没登记 → 失败
 *   - 已登记但实际行数 > 登记的 maxLines（又长大了）→ 失败
 *   - 已登记但实际行数已 ≤ 上限（回落到阈值内）→ 失败：请移出 allowlist
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const srcDir = path.join(root, 'client/src')
const allowPath = path.join(here, 'client-size-allowlist.json')

export const LIMIT = 800

function walk(dir, prefix = '') {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel))
    else if (entry.name.endsWith('.js') && entry.name !== 'styles.gen.js') out.push(rel)
  }
  return out.sort()
}

/**
 * @param {{file:string, lines:number}[]} files
 * @param {{files:{file:string,maxLines:number,reason?:string}[]}} allowlist
 */
export function checkClientSize(files, allowlist = { files: [] }) {
  const errors = []
  const entries = new Map((allowlist.files || []).map((item) => [item.file, item]))
  for (const { file, lines } of files) {
    const entry = entries.get(file)
    if (lines > LIMIT) {
      if (!entry) errors.push(file + '：' + lines + ' 行 > ' + LIMIT + '，且未登记 allowlist')
      else if (lines > Number(entry.maxLines)) errors.push(file + '：' + lines + ' 行，超过登记的 ' + entry.maxLines + '（只减不增）')
    } else if (entry) {
      errors.push(file + '：' + lines + ' 行已 ≤ ' + LIMIT + '，请移出 allowlist')
    }
  }
  for (const item of allowlist.files || []) {
    if (!files.some((file) => file.file === item.file)) errors.push('allowlist 里的文件不存在：' + item.file)
  }
  return errors
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = walk(srcDir).map((rel) => {
    const text = fs.readFileSync(path.join(srcDir, rel), 'utf8')
    return { file: rel, lines: text.split(/\r?\n/).length }
  })
  const allowlist = fs.existsSync(allowPath) ? JSON.parse(fs.readFileSync(allowPath, 'utf8')) : { files: [] }
  const errors = checkClientSize(files, allowlist)
  if (errors.length > 0) {
    console.log('CLIENT SIZE FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  const max = files.reduce((best, cur) => (cur.lines > best.lines ? cur : best), { file: '', lines: 0 })
  console.log('CLIENT SIZE OK：' + files.length + ' 文件 · 最大 ' + max.file + ' ' + max.lines + ' 行 · allowlist ' + (allowlist.files || []).length)
}
