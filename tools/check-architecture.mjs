#!/usr/bin/env node
/**
 * 架构门禁：docs/architecture.json ↔ 实际文件 ↔ docs/ARCHITECTURE.md 三者一致。
 *
 * 规则：
 *   - 登记的文件必须存在
 *   - client/src 下每个 .js 必须登记（新增文件不登记 → 失败）
 *   - 层路径必须存在
 *   - ARCHITECTURE.md 必须等于生成结果（防止手改/腐烂）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderMarkdown } from './arch-doc.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const jsonPath = path.join(root, 'docs/architecture.json')
const mdPath = path.join(root, 'docs/ARCHITECTURE.md')

function walk(dir, prefix) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + '/' + entry.name
    if (entry.isDirectory()) out.push(...walk(dir + '/' + entry.name, rel))
    else if (entry.name.endsWith('.js')) out.push(rel)
  }
  return out
}

export function checkArchitecture(doc, markdown, filesOnDisk) {
  const errors = []
  const registered = new Set((doc.files || []).map((file) => file.path))
  for (const file of doc.files || []) {
    if (!fs.existsSync(path.join(root, file.path))) errors.push('登记的文件不存在：' + file.path)
  }
  for (const file of filesOnDisk) {
    if (!registered.has(file)) errors.push('新文件未登记：' + file)
  }
  for (const layer of doc.layers || []) {
    for (const p of layer.paths || []) {
      if (!fs.existsSync(path.join(root, p))) errors.push('层的路径不存在：' + p)
    }
  }
  const expected = renderMarkdown(doc)
  if (markdown !== expected) errors.push('ARCHITECTURE.md 与 architecture.json 不一致（跑 node tools/arch-doc.mjs --write）')
  return errors
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const doc = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  const markdown = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : ''
  const files = walk(path.join(root, 'client/src'), 'client/src')
  const errors = checkArchitecture(doc, markdown, files)
  if (errors.length > 0) {
    console.log('ARCHITECTURE FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  console.log('ARCHITECTURE OK：' + doc.files.length + ' 个文件 · ' + doc.layers.length + ' 层 · 文档已同步')
}
