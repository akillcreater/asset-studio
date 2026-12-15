import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { buildGitState, parsePorcelain, statOf } from '../lib/io/gitstate.js'

test('parsePorcelain：普通修改 / 新增 / 重命名 / 带引号路径', () => {
  const text = [
    ' M .assetstudio/workspace.json',
    '?? tasks/t-001/new layer.png',
    'R  old/layer_00.png -> new/layer_00.png',
    '',
  ].join('\n')
  const files = parsePorcelain(text)
  assert.equal(files.length, 3)
  assert.deepEqual(files[0], { path: '.assetstudio/workspace.json', code: ' M' })
  assert.deepEqual(files[2], { path: 'new/layer_00.png', code: 'R ' })
})

test('statOf：文件存在给 mtime/size，不存在给 0', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-gitstate-'))
  fs.writeFileSync(path.join(dir, 'a.png'), 'hello')
  const hit = statOf(dir, { path: 'a.png', code: ' M' })
  assert.ok(hit.mtimeMs > 0)
  assert.equal(hit.size, 5)
  assert.deepEqual(statOf(dir, { path: 'missing.png', code: '??' }), { mtimeMs: 0, size: 0 })
})

test('buildGitState：head/revision/dirty 与文件清单', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-gitstate-'))
  fs.writeFileSync(path.join(dir, 'layer.png'), 'abc')
  const state = buildGitState(dir, ' M layer.png\n', 'abc1234', 684)
  assert.equal(state.ok, true)
  assert.equal(state.head, 'abc1234')
  assert.equal(state.revision, 684)
  assert.equal(state.dirty, true)
  assert.equal(state.count, 1)
  assert.equal(state.files[0].path, 'layer.png')
  assert.ok(state.files[0].mtimeMs > 0)
  assert.equal(state.files[0].size, 3)
})

test('buildGitState：干净工作区 dirty=false', () => {
  const state = buildGitState(os.tmpdir(), '', 'abc1234', 1)
  assert.equal(state.dirty, false)
  assert.equal(state.count, 0)
})
