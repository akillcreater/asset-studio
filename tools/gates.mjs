#!/usr/bin/env node
/**
 * 一次跑完自动门禁（路由自测需工作区，另跑）。
 *
 * 为什么需要：清评审时按"每步只跑 task-probe + theme-lint"推进，漏了 render-probe，
 * 导致 FlowModal 里 reviewIndex 残留（3.79.11 引入）直到 A 步才暴露。
 * 纪律：改完 client.js 就跑这个，不要挑探针跑。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const node = process.execPath
const gates = [
  ['客户端构建一致', 'client-build.mjs', ['--check']],
  ['模块探针', 'client-probe.cjs'],
  ['渲染冒烟', 'render-probe.cjs'],
  ['任务/点击冒烟', 'task-probe.cjs'],
  ['版本一致', 'version-lint.mjs'],
  ['单元测试', 'unit-test.mjs'],
  ['路径卫生', 'path-lint.mjs'],
  ['主题检查', 'theme-lint.mjs'],
  ['CSS 分层', 'check-css-layers.mjs'],
  ['CSS token', 'check-css-tokens.mjs'],
  ['视图原生控件', 'check-view-raw.mjs'],
  ['构建产物标记', 'check-client-artifact.mjs'],
  ['客户端文件规模', 'check-client-size.mjs'],
  ['架构文档', 'check-architecture.mjs'],
  ['自检探针', 'doctor-probe.cjs'],
  ['引擎冒烟', 'engine-probe.mjs'],
  ['路由冒烟', 'route-probe.mjs'],
  ['域冒烟', 'domain-smoke.mjs'],
  ['工具冒烟', 'tool-probe.mjs'],
  ['工具文档', 'tool-docs.mjs'],
  ['面板深度渲染', 'task-probe.cjs', ['--panel']],
]

let failed = 0
for (const [label, file, extraArgs] of gates) {
  const res = spawnSync(node, [path.join(here, file), ...(extraArgs || [])], { encoding: 'utf8', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
  const out = String(res.stdout || '').split(/\r?\n/).filter(Boolean)
  const tail = out.length ? out[out.length - 1] : ''
  const ok = res.status === 0
  if (!ok) failed += 1
  console.log((ok ? '✓ ' : '✗ ') + label.padEnd(14) + tail.slice(0, 90))
  if (!ok) for (const line of out.slice(-4)) console.log('    ' + line.slice(0, 110))
}
console.log(failed === 0 ? ('GATES OK：' + gates.length + ' 道全过') : ('GATES FAIL：' + failed + ' 道未过'))
process.exitCode = failed === 0 ? 0 : 1
