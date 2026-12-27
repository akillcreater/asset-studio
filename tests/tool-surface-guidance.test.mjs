import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('B-113 工具面收敛：实际注册 59（含 surface；日常 56）+ 唯一推荐主线', () => {
  const docs = read('docs/TOOLS.md')
  const names = [...docs.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((match) => match[1])
  assert.equal(names.length, 59)
  assert.ok(names.includes('assetstudio_surface'))
  assert.ok(names.includes('assetstudio_admin')); assert.ok(names.includes('assetstudio_help'))
  const aliases = read('lib/tools/aliases.js')
  assert.match(aliases, /工具面 59 个（含 assetstudio_admin\/help\/surface；日常工具 56）/)
  assert.match(aliases, /assetstudio_surface 给当前 agent 按能力包/)
  assert.match(aliases, /task_status → task_get（默认轻量 card，不够再 detail）→ 需要时 task_context/)
  assert.match(aliases, /导演台主线：task_status → scene_get\(overview\) → 一次 scene_apply\(ops\[\]\) 批量做 → scene_review 抽看 → task_confirm/)
  const skill = read('skills/asset-studio/SKILL.md')
  assert.match(skill, /工具面有 59 个顶层入口（含 admin\/help\/surface；日常工具 56 个）——不要逐个试/)
  assert.match(skill, /assetstudio_surface\(\{action:"set",bundles:\["scene","assets"\]\}\)/)
  assert.match(skill, /task_status.*task_get\(card\).*task_context/s)
  assert.match(skill, /scene_get\(overview\).*scene_apply\(ops\[\]\).*scene_review/s)
})
