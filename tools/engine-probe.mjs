#!/usr/bin/env node
/**
 * 引擎冒烟：确认"外部进程"这一层真的能跑（六道门禁都是静态/渲染层，抓不到路径与依赖问题）。
 *
 * 出处：A 步把 lib/ 分层后，io/engine.js 的 engines 目录少了一层 ..，
 * merge / clean / export 从 3.81.0 起全部不可用，而所有门禁都是绿的。
 *
 * 做三件事：
 *  1. 引擎目录与关键脚本存在
 *  2. 用 python + PIL 造两张小图，真跑 merge_layers.py，断言输出与 JSON
 *  3. 用 node 真跑 layer-op.stub.mjs，断言 JS 侧脚本也通
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { getConfig } from '../lib/core/store.js'
import { DEFAULT_ENGINE_DIR, resolvePython } from '../lib/io/engine.js'

const cfg = getConfig()
const python = resolvePython(cfg) || cfg.python
const failures = []

function check(label, ok, detail = '') {
  console.log((ok ? '✓ ' : '✗ ') + label + (detail ? ' — ' + detail : ''))
  if (!ok) failures.push(label + (detail ? '：' + detail : ''))
}

// 1) 目录与脚本
const required = ['merge_layers.py', 'export.py', 'layer-op.stub.mjs', 'layer-op.opencv.py', 'qwen_layers.py']
check('引擎目录', fs.existsSync(DEFAULT_ENGINE_DIR), DEFAULT_ENGINE_DIR)
for (const name of required) {
  check('脚本 ' + name, fs.existsSync(path.join(DEFAULT_ENGINE_DIR, name)))
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-engine-probe-'))
try {
  // 2) 造两张 16×16 图并真跑 merge_layers.py
  const gen = spawnSync(python, ['-c', [
    'from PIL import Image',
    "Image.new('RGBA',(16,16),(255,0,0,255)).save(r'" + path.join(tmp, 'a.png') + "')",
    "Image.new('RGBA',(16,16),(0,0,255,128)).save(r'" + path.join(tmp, 'b.png') + "')",
  ].join(';')], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } })
  check('造测试图（python+PIL）', gen.status === 0, String(gen.stderr || '').slice(0, 120))

  const imgs = JSON.stringify([path.join(tmp, 'a.png'), path.join(tmp, 'b.png')])
  const merged = spawnSync(python, [path.join(DEFAULT_ENGINE_DIR, 'merge_layers.py'), '--layers', imgs, '--out', path.join(tmp, 'merged.png')], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } })
  const last = String(merged.stdout || '').trim().split(/\r?\n/).pop() || ''
  let parsed = null
  try { parsed = JSON.parse(last) } catch (error) { parsed = null }
  check('merge_layers.py 可执行', merged.status === 0 && parsed && parsed.ok === true, last.slice(0, 140))
  check('merge 产物存在', fs.existsSync(path.join(tmp, 'merged.png')))

  // 3) JS 侧脚本（stub）
  const stub = spawnSync(process.execPath, [path.join(DEFAULT_ENGINE_DIR, 'layer-op.stub.mjs'), '--in', path.join(tmp, 'a.png'), '--out', path.join(tmp, 'stub.png')], { encoding: 'utf8' })
  const stubLast = String(stub.stdout || '').trim().split(/\r?\n/).pop() || ''
  let stubParsed = null
  try { stubParsed = JSON.parse(stubLast) } catch (error) { stubParsed = null }
  check('layer-op.stub.mjs 可执行', stub.status === 0 && stubParsed && stubParsed.ok === true, stubLast.slice(0, 120))
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}

if (failures.length > 0) {
  console.log('ENGINE PROBE FAIL：' + failures.length + ' 项')
  process.exit(1)
}
console.log('ENGINE PROBE OK：引擎脚本可执行（python 侧 + node 侧）')
