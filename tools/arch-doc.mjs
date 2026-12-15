#!/usr/bin/env node
/**
 * 生成 docs/ARCHITECTURE.md（源数据：docs/architecture.json）。
 *
 * 用法：
 *   node tools/arch-doc.mjs           # 打印
 *   node tools/arch-doc.mjs --write   # 写盘
 *
 * 不要手改 ARCHITECTURE.md：check-architecture 会比对生成结果。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const jsonPath = path.join(root, 'docs/architecture.json')
const mdPath = path.join(root, 'docs/ARCHITECTURE.md')

export function renderMarkdown(doc) {
  const lines = []
  lines.push('# 架构与文件边界')
  lines.push('')
  lines.push('> 由 `docs/architecture.json` 生成，不要手改；改清单后跑 `node tools/arch-doc.mjs --write`。')
  lines.push('> 先看本页，或跑 `node tools/arch-query.mjs --file <path>` 只取需要的条目。')
  lines.push('')
  lines.push('## 1. 分层')
  lines.push('')
  lines.push('| 层 | 路径 | 允许 | 禁止 |')
  lines.push('|---|---|---|---|')
  for (const layer of doc.layers || []) {
    lines.push('| ' + layer.id + ' · ' + layer.title + ' | ' + (layer.paths || []).join('<br>') + ' | ' + (layer.may || []).join('；') + ' | ' + (layer.mustNot || []).join('；') + ' |')
  }
  lines.push('')
  lines.push('## 2. 文件登记')
  lines.push('')
  lines.push('| 文件 | 层 | 说明 |')
  lines.push('|---|---|---|')
  for (const file of doc.files || []) {
    lines.push('| `' + file.path + '` | ' + file.layer + ' | ' + (file.note || '') + ' |')
  }
  lines.push('')
  lines.push('## 3. 规则')
  lines.push('')
  for (const rule of doc.rules || []) lines.push('- ' + rule)
  lines.push('')
  lines.push('## 4. 加功能的固定路径')
  lines.push('')
  for (const step of doc.featurePath || []) lines.push(step)
  lines.push('')
  lines.push('## 5. 按需查询（给智能体）')
  lines.push('')
  lines.push('```bash')
  lines.push('node tools/arch-query.mjs --file client/src/views/ReviewView.js')
  lines.push('node tools/arch-query.mjs --layer views')
  lines.push('node tools/arch-query.mjs --rules')
  lines.push('```')
  lines.push('')
  lines.push('门禁：`node tools/check-architecture.mjs`（清单 ↔ 文件 ↔ 本文一致）。')
  lines.push('')
  return lines.join('\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const doc = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  const text = renderMarkdown(doc)
  if (process.argv.includes('--write')) {
    fs.writeFileSync(mdPath, text, 'utf8')
    console.log('已生成 docs/ARCHITECTURE.md（' + (doc.files || []).length + ' 个文件 · ' + (doc.layers || []).length + ' 层）')
  } else {
    process.stdout.write(text)
  }
}
