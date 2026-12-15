/**
 * 文件锁：同一任务的拆层/发布不允许并发。
 *
 * 关键不变量：
 *   1. 第二次 acquire 直接失败，错误里带"谁、什么时候开始"
 *   2. release 之后能立刻重新拿到
 *   3. 超过 staleMs 的锁可以被接管（崩溃后不会永久锁死）
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { acquireLock } from '../lib/core/lock.js'

function tempWorkspace() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ls-lock-'))
}

test('第一次拿锁成功，第二次被拒绝并说明占用者', () => {
  const dir = tempWorkspace()
  const first = acquireLock(dir, 't-001-run', { label: '这个任务的拆层' })
  assert.throws(() => acquireLock(dir, 't-001-run', { label: '这个任务的拆层' }), /还在进行中.*进程/)
  first.release()
  fs.rmSync(dir, { recursive: true, force: true })
})

test('release 之后可以再次获取；重复 release 不报错', () => {
  const dir = tempWorkspace()
  const first = acquireLock(dir, 'k')
  first.release()
  first.release()
  const second = acquireLock(dir, 'k')
  second.release()
  fs.rmSync(dir, { recursive: true, force: true })
})

test('陈旧锁（超过 staleMs）会被接管', () => {
  const dir = tempWorkspace()
  const lockDir = path.join(dir, '.assetstudio', 'locks')
  fs.mkdirSync(lockDir, { recursive: true })
  fs.writeFileSync(path.join(lockDir, 'old.lock'), JSON.stringify({ key: 'old', at: Date.now() - 60 * 60 * 1000, pid: 999999 }))
  const lock = acquireLock(dir, 'old', { staleMs: 1000 })
  lock.release()
  fs.rmSync(dir, { recursive: true, force: true })
})
