#!/usr/bin/env node
/**
 * 路由冒烟：把每个 op 都真打一次，抓"注册了但一调就炸 / 客户端还在调但后端没了"。
 *
 * 为什么需要：路由按域拆分后，某个分支漏注入变量只会在运行时暴露，而且
 * 往往伪装成 400（错误信息里写着 `x is not defined`）。历史上 op=audit 就出过这种事。
 *
 * 判定方式：
 *   1. 候选 op = 源码里出现的 op 名 ∪ 客户端 api.get/post 调用的 op 名
 *   2. 每个 op GET + POST 各打一次；404 = 未注册（失败）
 *   3. 返回体里出现 `x is not defined` 视为失败（比 500 更隐蔽）
 *   4. 未知 op 必须 404
 *
 * 只验证"能进分支、返回合法 JSON、不炸"，不验证业务效果（那由 task-probe 覆盖）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const { createRouteHandler } = await import(new URL('../lib/io/routes.js', import.meta.url).href)

// 客户端真实调用的 op（契约侧）
const clientFiles = ['client.js']
const clientSrcDir = path.join(root, 'client/src')
if (fs.existsSync(clientSrcDir)) {
  for (const name of fs.readdirSync(clientSrcDir)) if (name.endsWith('.js')) clientFiles.push('client/src/' + name)
}
const clientSource = clientFiles
  .map((rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8') } catch (error) { return '' } })
  .join('\n')
const clientOps = [...new Set([...clientSource.matchAll(/api\.(?:get|post)\(\s*['"]([a-z0-9-]+)['"]/g)].map((m) => m[1]))]

// 服务端源码里出现的 op（路由文件可能已拆到 lib/io/routes/ 下）
const routeFiles = ['lib/io/routes.js']
const routesDir = path.join(root, 'lib/io/routes')
if (fs.existsSync(routesDir)) {
  for (const name of fs.readdirSync(routesDir)) if (name.endsWith('.js')) routeFiles.push('lib/io/routes/' + name)
}
const source = routeFiles
  .map((rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8') } catch (error) { return '' } })
  .join('\n')
const sourceOps = [
  ...[...source.matchAll(/op === '([a-z0-9-]+)'/g)].map((m) => m[1]),
  ...[...source.matchAll(/^\s+async '?([a-z0-9-]+)'?\(\{ request/gm)].map((m) => m[1]),
]
const ops = [...new Set([...sourceOps, ...clientOps])].sort()

const handler = createRouteHandler()
const problems = []

async function call(op, method = 'GET') {
  const request = new Request('http://probe/api/asset-studio?op=' + encodeURIComponent(op), {
    method,
    headers: { 'content-type': 'application/json' },
    body: method === 'POST' ? '{}' : undefined,
  })
  try {
    const response = await handler(request)
    const text = await response.text()
    const type = String(response.headers.get('content-type') || '')
    // 少数 op 故意返回纯文本（如 clientlog 的日志内容）：日志里可能出现历史错误字样，不做文本判定
    if (type.includes('text/plain')) return { status: response.status, body: { text: text.slice(0, 40) } }
    // 分支里引用了不存在的变量 → 400 里会带 "x is not defined"；这比 500 更隐蔽，必须报出来
    if (/is not defined/.test(text)) return { status: response.status, error: '引用了未定义变量：' + text.slice(0, 90) }
    try { return { status: response.status, body: JSON.parse(text || '{}') } } catch (error) {
      return { status: response.status, error: '返回不是 JSON：' + text.slice(0, 60) }
    }
  } catch (error) {
    return { status: 0, error: String((error && error.message) || error) }
  }
}

// 客户端调用但后端没注册的 op：直接列出来（拆分最容易断的链）
const missing = clientOps.filter((op) => !sourceOps.includes(op) && !op.includes('-'))
for (const op of missing) {
  const got = await call(op, 'GET')
  if (got.status === 404) problems.push('客户端调用但后端未注册：' + op)
}

for (const op of ops) {
  const got = await call(op, 'GET')
  if (got.error) { problems.push(op + '：' + got.error); continue }
  if (got.status === 404) { problems.push(op + '：未注册（404）'); continue }
  if (got.status >= 500) { problems.push(op + '：HTTP ' + got.status); continue }
  const posted = await call(op, 'POST')
  if (posted.error || posted.status >= 500) problems.push(op + '(POST)：' + (posted.error || ('HTTP ' + posted.status)))
}

// 只读 op 的真实调用：这些分支在缺参数时会提前 return，漏注入的变量只有真给参数才暴露
const os = await import('node:os')
const tmpDir = os.tmpdir()
for (const [op, query] of [
  ['ls', '&dir=' + encodeURIComponent(tmpDir)],
  ['recent', '&dir=' + encodeURIComponent(tmpDir)],
  ['fileinfo', '&path=' + encodeURIComponent(tmpDir)],
]) {
  const res = await handler(new Request('http://probe/api/asset-studio?op=' + op + query))
  const text = await res.text()
  if (/is not defined/.test(text)) problems.push(op + '（带参数）引用了未定义变量：' + text.slice(0, 100))
  if (res.status >= 500) problems.push(op + '（带参数）HTTP ' + res.status)
}

// 未知 op 必须是 404，不能悄悄落到某个分支
const unknown = await call('__no_such_op__', 'GET')
if (unknown.status !== 404) problems.push('未知 op 应该是 404，实际 ' + unknown.status)

if (problems.length === 0) {
  console.log('ROUTE PROBE OK：' + ops.length + ' 个 op 均可调用（GET+POST）· 客户端 ' + clientOps.length + ' 个 op 全部有后端 · 未知 op 返回 404')
  process.exit(0)
}
console.log('ROUTE PROBE FAIL：' + problems.length + ' 处')
for (const item of problems.slice(0, 10)) console.log('  - ' + item)
process.exit(1)
