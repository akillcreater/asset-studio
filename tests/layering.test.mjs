/**
 * 分层测试（P4）：域层不直接依赖 io/engine，进程执行只能经 domain/exec.js。
 *
 * 这条断言是自动化的"依赖方向检查"：以后谁在 domain 里 import io/engine，
 * 测试立刻红，不用靠人眼审。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const domainDir = path.join(here, '..', 'lib', 'domain')

const domainFiles = fs.readdirSync(domainDir).filter((name) => name.endsWith('.js'))

test('domain 层不出现 io/ 导入（进程执行必须走 domain/exec.js）', () => {
  const offenders = []
  for (const name of domainFiles) {
    const text = fs.readFileSync(path.join(domainDir, name), 'utf8')
    if (/from '\.\.\/io\//.test(text)) offenders.push(name)
  }
  assert.deepEqual(offenders, [], '这些域文件直接依赖 io/：' + offenders.join(', '))
})

test('domain 层不直接 spawn 进程（child_process 只在 io 层）', () => {
  const offenders = []
  for (const name of domainFiles) {
    const text = fs.readFileSync(path.join(domainDir, name), 'utf8')
    if (/from 'node:child_process'/.test(text)) offenders.push(name)
  }
  assert.deepEqual(offenders, [])
})

test('exec 接口：未注入时明确报错，注入后走注入的实现', async () => {
  // 用 query 绕过模块缓存，拿到一份"未注入"的新实例
  const fresh = await import('../lib/domain/exec.js?fresh=' + Date.now())
  assert.equal(fresh.hasRunner(), false)
  assert.throws(() => fresh.getRunner(), /执行器未注入/)

  const calls = []
  fresh.setRunner({
    run: async (bin, argv, options) => {
      calls.push({ bin, argv, options })
      return { ok: true, parsed: { ok: true }, stdout: '', stderr: '', error: null }
    },
    paths: () => ({ dir: '/engine', runner: 'r.py', exporter: 'e.py' }),
  })
  assert.equal(fresh.hasRunner(), true)
  const result = await fresh.runBinary('python.exe', ['a.py'], { timeoutMs: 5 })
  assert.equal(result.ok, true)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].argv, ['a.py'])
  assert.equal(fresh.enginePath('/engine').exporter, 'e.py')
})
