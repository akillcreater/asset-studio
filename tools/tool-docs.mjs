#!/usr/bin/env node
/**
 * 工具清单生成 / 校验。
 *
 * 为什么需要：27 个工具的描述一直手写在 spec/40-commands.md 里，改代码不改文档就漂了
 * （历史上有过 3 次）。现在清单从**工具定义本身**生成：
 *
 *   node tools/tool-docs.mjs          # 校验（与 docs/TOOLS.md 不一致则失败）
 *   node tools/tool-docs.mjs --write  # 重新生成
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const { createWorkspaceToolDefs } = await import(new URL('../lib/tools/workspace.js', import.meta.url).href)
const { createTaskToolDefs } = await import(new URL('../lib/tools/task.js', import.meta.url).href)
const { createAudioToolDefs } = await import(new URL('../lib/tools/audio.js', import.meta.url).href)
const { createOpsToolDefs } = await import(new URL('../lib/tools/ops.js', import.meta.url).href)
const { createAssetToolDefs } = await import(new URL('../lib/tools/assets.js', import.meta.url).href)
const { createSceneToolDefs } = await import(new URL('../lib/tools/scene.js', import.meta.url).href)
const { createSceneMaterialToolDefs } = await import(new URL('../lib/tools/scene-materials.js', import.meta.url).href)
const { createSurfaceToolDef } = await import(new URL('../lib/tools/surface.js', import.meta.url).href)
const { createFlowToolDefs } = await import(new URL('../lib/tools/flows.js', import.meta.url).href)
const { createPerfToolDefs } = await import(new URL('../lib/tools/perf.js', import.meta.url).href)
const { buildToolSurface } = await import(new URL('../lib/tools/aliases.js', import.meta.url).href)

// 构造阶段不会执行 execute，所以依赖传空对象即可（只用字段名，不调用函数）
const emptyDeps = {}
const defs = buildToolSurface([...createWorkspaceToolDefs(emptyDeps), ...createTaskToolDefs(emptyDeps), ...createAudioToolDefs(emptyDeps), ...createSceneToolDefs(emptyDeps), ...createSceneMaterialToolDefs(emptyDeps), createSurfaceToolDef(), ...createFlowToolDefs(emptyDeps), ...createPerfToolDefs(emptyDeps), ...createOpsToolDefs(emptyDeps), ...createAssetToolDefs(emptyDeps)])

const typeOf = (schema) => {
  if (!schema) return '—'
  if (schema.type === 'array') return 'array'
  return schema.type || '—'
}

const lines = [
  '# 工具清单（自动生成）',
  '',
  '> 由 `node tools/tool-docs.mjs --write` 从工具定义生成，**不要手改**。',
  '> 门禁「工具文档」会在清单与定义不一致时失败。',
  '',
  `共 ${defs.length} 个工具。`,
  '',
  '| 工具 | 说明 | 参数 |',
  '|---|---|---|',
]
for (const def of defs) {
  const props = (def.parameters && def.parameters.properties) || {}
  const required = new Set((def.parameters && def.parameters.required) || [])
  const params = Object.entries(props).map(([key, schema]) => {
    const mark = required.has(key) ? '**' : ''
    return `${mark}${key}${mark}:${typeOf(schema)}`
  }).join(' · ') || '—'
  const description = String(def.description || '').replace(/\|/g, '\\|')
  lines.push(`| \`${def.name}\` | ${description} | ${params} |`)
}
lines.push('')

const rendered = lines.join('\n')
const target = path.join(root, 'docs', 'TOOLS.md')

if (process.argv.includes('--write')) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, rendered, 'utf8')
  console.log('已生成 docs/TOOLS.md：' + defs.length + ' 个工具')
  process.exit(0)
}

if (!fs.existsSync(target)) {
  console.log('TOOL DOCS FAIL：docs/TOOLS.md 不存在，先跑 node tools/tool-docs.mjs --write')
  process.exit(1)
}
if (fs.readFileSync(target, 'utf8') !== rendered) {
  console.log('TOOL DOCS FAIL：docs/TOOLS.md 与工具定义不一致（跑 node tools/tool-docs.mjs --write）')
  process.exit(1)
}
console.log('TOOL DOCS OK：docs/TOOLS.md 与 ' + defs.length + ' 个工具定义一致')
