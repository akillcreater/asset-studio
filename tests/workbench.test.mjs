import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { ensureWorkbench, workbenchPaths, workbenchSessionKey } from '../lib/core/workspace/workbench.js'

test('workbench：按 sessionId 建目录与入口说明，幂等且不覆盖用户 README', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-workbench-'))
  try {
    const info = ensureWorkbench(dir, 'session-abc')
    assert.equal(fs.existsSync(info.sessionDir), true)
    assert.equal(fs.existsSync(path.join(info.root, 'README.md')), true)
    assert.equal(fs.existsSync(info.pipelinesDir), true)
    assert.match(info.sessionRelative.replace(/\\/g, '/'), /^workbench\/sessions\/session-abc$/)
    const before = fs.readFileSync(path.join(info.root, 'README.md'), 'utf8')
    fs.writeFileSync(path.join(info.root, 'README.md'), 'my notes', 'utf8')
    ensureWorkbench(dir, 'session-abc')
    assert.equal(fs.readFileSync(path.join(info.root, 'README.md'), 'utf8'), 'my notes')
    assert.equal(info.root.endsWith(path.join('workbench')) || info.root.includes('workbench'), true)
    assert.equal(before.includes('过程层'), true)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('workbench：危险/过长 sessionId 不用作路径，始终留在 sessions 目录内', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-workbench-'))
  try {
    for (const sid of ['../../escape', 'a/b\\c', 'x'.repeat(200)]) {
      const key = workbenchSessionKey(sid)
      assert.equal(/[\\/]/.test(key), false)
      assert.equal(key === '.' || key === '..', false)
      const info = workbenchPaths(dir, sid)
      assert.equal(path.relative(path.join(dir, 'workbench', 'sessions'), info.sessionDir).startsWith('..'), false)
    }
    assert.equal(workbenchPaths(dir, '').sessionDir, undefined)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('workbench：老工作区 .gitignore 自动补整棵 workbench/ 忽略，幂等且不丢旧规则', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-workbench-'))
  try {
    const ignore = path.join(dir, '.gitignore')
    fs.writeFileSync(ignore, 'node_modules/\n', 'utf8')
    ensureWorkbench(dir, 's1')
    const after = fs.readFileSync(ignore, 'utf8')
    assert.match(after, /node_modules\//)
    assert.equal(after.split(/\r?\n/).filter((line) => line.trim() === 'workbench/').length, 1)
    ensureWorkbench(dir, 's1')
    assert.equal(fs.readFileSync(ignore, 'utf8').split(/\r?\n/).filter((line) => line.trim() === 'workbench/').length, 1)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
