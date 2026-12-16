import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('资产库：打开弹窗时静默轮询 + 手动刷新；关闭回收站后复位到全部', () => {
  const lib = read('client/src/views/AssetLibrary.js')
  assert.match(lib, /const load = async \(silent = false\) =>/)
  assert.match(lib, /void load\(true\)/)
  assert.match(lib, /\}, 3000\)/)
  assert.match(lib, /document\.visibilityState !== 'visible'/)
  assert.match(lib, /'data-probe': 'asset-library-refresh'/)
  assert.match(lib, /const openLibrary = \(\) => \{/)
  assert.match(lib, /const closeLibrary = \(\) => \{/)
  const closeBody = lib.slice(lib.indexOf('const closeLibrary'), lib.indexOf('const addToInput'))
  assert.match(closeBody, /if \(status === 'deprecated'\) setStatus\(''\)/)
  assert.match(closeBody, /setOpen\(false\)/)
})

test('任务详情：外部工具写入后靠可见期 5s 轮询刷新（不再只在有 open job 时轮询）', () => {
  const hook = read('client/src/task/useTaskData.js')
  assert.match(hook, /openJobSig === '' \? 5000 : 3000/)
  assert.match(hook, /document\.visibilityState !== 'visible'/)
  assert.doesNotMatch(hook, /if \(openJobSig === ''\) return undefined/)
  assert.match(hook, /void load\(\)/)
})
