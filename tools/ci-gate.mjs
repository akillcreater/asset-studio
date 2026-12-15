#!/usr/bin/env node
/**
 * CI 门禁（不需要 ComfyUI / Python / 工作区）。
 *
 * 与 tools/gates.mjs 的差别：这里只跑**纯代码**检查，能在 GitHub Actions 里过。
 * 环境相关（doctor / engine / 真实拆层）留给本地发布前验证。
 */
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const checks = [
  ['客户端构建一致', 'client-build.mjs', ['--check']],
  ['版本一致', 'version-lint.mjs'],
  ['单元测试', 'unit-test.mjs'],
  ['工具文档', 'tool-docs.mjs'],
  ['路径卫生', 'path-lint.mjs'],
  ['主题检查', 'theme-lint.mjs'],
  ['模块探针', 'client-probe.cjs'],
  ['渲染冒烟', 'render-probe.cjs'],
  ['任务/点击冒烟', 'task-probe.cjs'],
  ['路由冒烟', 'route-probe.mjs'],
  ['工具冒烟', 'tool-probe.mjs'],
]

let failed = 0
for (const [label, file, extra = []] of checks) {
  const res = spawnSync(process.execPath, [path.join(here, file), ...extra], {
    encoding: 'utf8',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
  const out = String(res.stdout || '').split(/\r?\n/).filter(Boolean)
  const tail = out.length ? out[out.length - 1] : ''
  const ok = res.status === 0
  if (!ok) failed += 1
  console.log((ok ? '✓ ' : '✗ ') + label.padEnd(16) + tail)
  if (!ok) {
    for (const line of (out.length ? out : String(res.stderr || '').split(/\r?\n/).filter(Boolean)).slice(-25)) console.log('    ' + line)
  }
}

console.log(failed === 0 ? `CI GATES OK：${checks.length} 道全过` : `CI GATES FAIL：${failed} 道未过`)
process.exit(failed === 0 ? 0 : 1)
