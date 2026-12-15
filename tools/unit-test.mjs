#!/usr/bin/env node
/**
 * 单元测试门禁：跑 tests/*.test.mjs（node:test），只输出一行结论。
 *
 * 为什么单独包一层：`node --test <dir>` 在 Windows + 不同 Node 版本下行为不一致，
 * 直接传文件列表最稳；同时把输出裁剪成一行，便于 gates 汇总。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const dir = path.join(root, 'tests')

if (!fs.existsSync(dir)) {
  console.log('UNIT SKIP：没有 tests/ 目录')
  process.exit(0)
}
const files = fs.readdirSync(dir).filter((name) => name.endsWith('.test.mjs')).map((name) => path.join(dir, name))
if (files.length === 0) {
  console.log('UNIT SKIP：tests/ 里没有 *.test.mjs')
  process.exit(0)
}

// 单测禁用真实 ComfyUI 自动拉起/回收（fake runner 路径不能碰本机 GPU 服务）；生命周期测试显式传 cfg 自己测。
const res = spawnSync(process.execPath, ['--test', ...files], { encoding: 'utf8', env: { ...process.env, ELECTRON_RUN_AS_NODE: '', ASSET_STUDIO_COMFY_AUTO_START: '0' } })
const out = String(res.stdout || '') + String(res.stderr || '')
const pass = (out.match(/^# pass (\d+)$/m) || out.match(/ℹ pass (\d+)/) || [])[1]
const fail = (out.match(/^# fail (\d+)$/m) || out.match(/ℹ fail (\d+)/) || [])[1]

if (res.status === 0) {
  console.log('UNIT OK：' + (pass || '?') + ' 个用例通过（' + files.length + ' 个测试文件）')
  process.exit(0)
}
console.log('UNIT FAIL：通过 ' + (pass || '?') + '，失败 ' + (fail || '?') + '（' + files.length + ' 个测试文件）')
for (const line of out.split(/\r?\n/).filter((item) => /✖|not ok|AssertionError|Error:/.test(item)).slice(0, 6)) {
  console.log('  ' + line.slice(0, 140))
}
process.exit(1)
