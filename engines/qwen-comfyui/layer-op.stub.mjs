#!/usr/bin/env node
/** 测试桩：把 --in 原样复制到 --out（确定性），用于验证 clean 全链而不依赖模型。 */
import fs from 'node:fs'
import path from 'node:path'
const a = process.argv.slice(2)
const get = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d }
const src = get('in'); const out = get('out')
if (!src || !out) { console.log(JSON.stringify({ ok: false, error: '需要 --in 与 --out' })); process.exit(2) }
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.copyFileSync(src, out)
console.log(JSON.stringify({ ok: true, file: out, stub: true }))
