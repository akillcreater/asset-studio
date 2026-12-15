#!/usr/bin/env node
/**
 * 架构查询（给智能体的有界上下文）：不要读整份 ARCHITECTURE.md，按需取一条。
 *
 *   node tools/arch-query.mjs --file client/src/views/ReviewView.js
 *   node tools/arch-query.mjs --layer views
 *   node tools/arch-query.mjs --rules
 *   node tools/arch-query.mjs                 # 只列层
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const doc = JSON.parse(fs.readFileSync(path.join(root, 'docs/architecture.json'), 'utf8'))

const args = process.argv.slice(2)
const get = (name) => {
  const at = args.indexOf(name)
  return at >= 0 ? args[at + 1] : ''
}

const fileArg = get('--file')
const layerArg = get('--layer')

if (args.includes('--rules')) {
  for (const rule of doc.rules || []) console.log('- ' + rule)
} else if (fileArg) {
  const file = fileArg.replace(/\\/g, '/').replace(/^\.\//, '')
  const entry = (doc.files || []).find((item) => item.path === file)
  const layer = (doc.layers || []).find((item) => (item.paths || []).some((p) => file === p || file.startsWith(p)))
  if (!entry && !layer) {
    console.log('未登记：' + file)
    process.exit(1)
  }
  console.log('文件：' + file)
  console.log('层：' + (entry ? entry.layer : layer.id) + ' · ' + (layer ? layer.title : ''))
  if (entry && entry.note) console.log('说明：' + entry.note)
  if (layer) {
    console.log('允许：' + (layer.may || []).join('；'))
    console.log('禁止：' + (layer.mustNot || []).join('；'))
  }
} else if (layerArg) {
  const layer = (doc.layers || []).find((item) => item.id === layerArg)
  if (!layer) {
    console.log('没有这一层：' + layerArg)
    process.exit(1)
  }
  console.log('层：' + layer.id + ' · ' + layer.title)
  console.log('路径：' + (layer.paths || []).join(', '))
  console.log('允许：' + (layer.may || []).join('；'))
  console.log('禁止：' + (layer.mustNot || []).join('；'))
  const files = (doc.files || []).filter((item) => item.layer === layer.id)
  if (files.length) {
    console.log('文件（' + files.length + '）：')
    for (const file of files) console.log('  ' + file.path + (file.note ? ' — ' + file.note : ''))
  }
} else {
  console.log('层（' + (doc.layers || []).length + '）：')
  for (const layer of doc.layers || []) console.log('  ' + layer.id + ' · ' + layer.title + ' — ' + (layer.paths || []).join(', '))
  console.log('用法：--file <path> / --layer <id> / --rules')
}
