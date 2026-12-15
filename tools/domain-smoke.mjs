#!/usr/bin/env node
/**
 * 域 op 功能冒烟：在**工作区副本**上把关键 op 真打一遍。
 *
 * 为什么需要：路由冒烟（route-probe）只能证明"每个 op 能进分支"，但很多分支在
 * 缺 session/参数时会提前 return，漏注入的变量就查不到。历史上 review 分支丢了
 * `sessionId`、unlist 丢了注册，都是这种"入口能进、真跑才炸"的错。
 *
 * 做法：把给定工作区复制到临时目录 → 用假会话指针指过去 → 调 op → 断言不出现
 * `x is not defined`、不 500 → 删副本。**永远不动原工作区。**
 *
 * 用法：node tools/domain-smoke.mjs [工作区目录]
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const { DATA_DIR } = await import(new URL('../lib/core/store.js', import.meta.url).href)
const { createRouteHandler } = await import(new URL('../lib/io/routes.js', import.meta.url).href)
const { readManifest, writePointer } = await import(new URL('../lib/core/workspace.js', import.meta.url).href)

// 默认从会话指针里找第一个可用工作区（不写死盘符，也不假设插件与工作区的相对位置）
function discoverWorkspace() {
  try {
    const dir = path.join(DATA_DIR, 'sessions')
    for (const name of fs.readdirSync(dir)) {
      try {
        const pointer = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
        if (pointer && pointer.path && ['.assetstudio', '.layerstudio'].some((meta) => fs.existsSync(path.join(pointer.path, meta, 'workspace.json')))) return pointer.path
      } catch (error) { /* 指针坏了就跳过 */ }
    }
  } catch (error) { /* 没有 sessions 目录 */ }
  return ''
}
const source = process.argv[2] || process.env.LS_SMOKE_DIR || discoverWorkspace()
if (!['.assetstudio', '.layerstudio'].some((meta) => fs.existsSync(path.join(source, meta, 'workspace.json')))) {
  console.log('DOMAIN SMOKE SKIP：没有可用工作区（' + source + '）')
  process.exit(0)
}

// 复制到临时目录（只复制清单与层文件，不要 .git 历史）
const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-domain-'))
fs.cpSync(source, copyDir, {
  recursive: true,
  filter: (name) => !name.includes(path.sep + '.git') && !name.includes(path.sep + 'node_modules'),
})

const session = 'session-domain-smoke'
const cleanup = () => { try { fs.rmSync(copyDir, { recursive: true, force: true }) } catch (error) { /* 删不掉就算了 */ } }

try {
  writePointer(session, copyDir, { setBy: 'probe', note: 'domain-smoke' })
  const manifest = readManifest(copyDir)
  const task = (manifest.tasks || [])[0]
  if (!task) {
    console.log('DOMAIN SMOKE SKIP：工作区里没有任务')
    cleanup()
    process.exit(0)
  }
  const layersStage = (task.stages || []).find((stage) => stage.id === 'layers')
  const round = layersStage && (layersStage.results || [])[0]
  const handler = createRouteHandler()

  const call = async (op, body) => {
    const isPost = body !== undefined
    const url = 'http://x/api/asset-studio?op=' + op + '&session=' + session + '&taskId=' + encodeURIComponent(task.id)
    const response = await handler(new Request(url, {
      method: isPost ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json' },
      body: isPost ? JSON.stringify({ session, taskId: task.id, ...body }) : undefined,
    }))
    const text = await response.text()
    return { op, status: response.status, bad: /is not defined/.test(text), sample: text.slice(0, 60).replace(/\n/g, ' ') }
  }

  const checks = [await call('workspace'), await call('task'), await call('audit', {})]
  if (round) {
    checks.push(await call('keep', { resultId: round.id, index: 0, on: true }))
    checks.push(await call('bbox', { resultId: round.id, index: 0, bbox: { x: 0, y: 0, w: 64, h: 64 } }))
    checks.push(await call('reorder', { keys: [round.id + '#0'] }))
    checks.push(await call('confirm', { note: 'domain smoke' }))
    checks.push(await call('keepmeta', { resultId: round.id, index: 0, name: '探针层', group: 'bg' }))
    checks.push(await call('select', { resultId: round.id }))
    // update 走"外部编辑器保存后刷新 sha"：需要真实层文件路径，且会用到打开记录（logOpen/readOpenLog）
    const firstLayer = (round.layers || [])[0]
    if (firstLayer) {
      // 层路径规则由 core 统一解析（tasks/ 前缀或相对该轮 dir），不要自己拼
      const { layerAbsPath } = await import(new URL('../lib/core/artifacts.js', import.meta.url).href)
      const absInSource = layerAbsPath(source, round, firstLayer)
      const layerAbs = absInSource.startsWith(source) ? absInSource.replace(source, copyDir) : ''
      if (layerAbs !== '' && fs.existsSync(layerAbs)) checks.push(await call('update', { path: layerAbs }))
      else console.log('（跳过 update：源层文件没找到 ' + absInSource + '）')
    }
  }
  checks.push(await call('deliverinfo'))
  checks.push(await call('editors'))

  const failed = checks.filter((item) => item.bad || item.status >= 500)
  for (const item of checks) console.log((failed.includes(item) ? '✗ ' : '✓ ') + item.op.padEnd(12) + item.status + ' ' + item.sample)

  if (failed.length === 0) {
    console.log('DOMAIN SMOKE OK：' + checks.length + ' 个域 op 在副本上跑通（原工作区未被修改）')
    cleanup()
    process.exit(0)
  }
  console.log('DOMAIN SMOKE FAIL：' + failed.length + ' 处')
  cleanup()
  process.exit(1)
} catch (error) {
  console.log('DOMAIN SMOKE FAIL：' + String((error && error.message) || error))
  cleanup()
  process.exit(1)
}
