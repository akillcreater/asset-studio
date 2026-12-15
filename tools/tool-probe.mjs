#!/usr/bin/env node
/**
 * 工具门禁：逐个注册工具，用"不存在的任务"当参数调用一次。
 *
 * 目的只有一个：抓 ReferenceError / 未定义 helper（3.68.2 那次 sessionOf 丢失，
 * 六道门禁全绿但所有工具都挂）。参数校验类错误是预期内的，放行。
 */
import { readManifest, readPointer } from '../lib/core/workspace.js'

// 探针在测试进程里应用插件：不要启动 job worker，避免扫描/恢复真实工作区的运行中 job。
process.env.ASSET_STUDIO_NO_JOB_WORKER = '1'

const SESSION = process.env.ASSET_STUDIO_SESSION || 'session-b6438acb-f43a-485e-a501-7601c7ef0804'
const BAD_TASK = 't-probe-none'

const mod = await import('../index.js')
const tools = new Map()
const ctx = {
  tools: { register: (def) => tools.set(def.name, def) },
  connection: { fetch: { register: () => ({ dispose() {} }) } },
  effect: (fn) => fn(),
}
mod.apply(ctx)

const exec = { agent: { id: SESSION } }
const pointer = readPointer(SESSION)
const manifest = pointer ? readManifest(pointer.path) : null
console.log('工作区：' + (pointer ? pointer.path : '（无，工具会报缺少工作区，也属预期）'))
console.log('任务：' + (manifest ? (manifest.tasks || []).length : 0) + ' 个 · 工具：' + tools.size)

// 这些工具会改会话指针或产生真实产物，探针里不调用（3.69.0 首次运行时 workspace_adopt 被真的执行了）
const SKIP = new Set([
  'workspace_adopt', 'workspace_create', 'workspace_open', 'workspace_commit',
  'task_create', 'task_run', 'task_export', 'task_deliver', 'task_merge', 'task_derive',
  'task_review', 'task_keep', 'task_adopt', 'task_brief',
  'assets_setup',
])

const FATAL = /is not defined|Cannot read properties of undefined|Cannot read properties of null|is not a function/
const failures = []
for (const [name, def] of tools) {
  if (SKIP.has(name)) continue
  const args = { taskId: BAD_TASK, title: 'probe', dir: 'C:\\__probe__' /* path-lint: ignore（故意的非法路径，用于测报错分支） */, layers: [], brief: 'x', text: 'x' }
  try {
    await def.execute(args, exec)
  } catch (error) {
    const message = String((error && error.message) || error)
    if (FATAL.test(message)) failures.push(name + '：' + message.slice(0, 120))
  }
}

if (failures.length > 0) {
  console.log('TOOL PROBE FAIL：' + failures.length + ' 个工具抛了未定义错误')
  for (const line of failures) console.log('  ✗ ' + line)
  process.exit(1)
}
console.log('TOOL PROBE OK：' + tools.size + ' 个工具均未出现未定义 helper')
