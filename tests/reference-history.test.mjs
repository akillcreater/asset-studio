import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { attachReference, createTask, getTask } from '../lib/core/workspace.js'
import { listReferenceHistory } from '../lib/domain/reference-history.js'

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-ref-history-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-ref-history', name: 'ref-history',
    stages: ['input', 'layers', 'review', 'export', 'deliver'], git: { enabled: false }, tasks: [],
  }))
  return dir
}

test('B-8：换参考图后历史 v1/v2 仍在，最新版标 current，sha 取真实文件', () => {
  const dir = makeWorkspace()
  try {
    const task = createTask(dir, { title: '历史测试', createdBy: 'user' }).task
    const a = path.join(dir, 'a.png'); const b = path.join(dir, 'b.png')
    fs.writeFileSync(a, 'ref-alpha-bytes'); fs.writeFileSync(b, 'ref-beta-bytes')
    attachReference(dir, task.id, a, { createdBy: 'user' })
    attachReference(dir, task.id, b, { createdBy: 'user' })
    const history = listReferenceHistory(dir, getTask(dir, task.id))
    assert.equal(history.length, 2)
    assert.deepEqual(history.map((row) => row.revision), [2, 1])
    assert.equal(history[0].current, true)
    assert.equal(history[1].current, false)
    assert.equal(history[0].sha256, crypto.createHash('sha256').update(fs.readFileSync(b)).digest('hex'))
    assert.equal(history[1].sha256, crypto.createHash('sha256').update(fs.readFileSync(a)).digest('hex'))
    assert.equal(history[1].addedBy, 'user')
    assert.equal(fs.existsSync(history[1].abs), true)
    assert.equal(history[0].abs.endsWith('t-001@v2.png'), true)
    assert.equal(history[1].abs.endsWith('t-001@v1.png'), true)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('B-8：参考图版本目录不会把普通 input-*.png 混进历史', () => {
  const dir = makeWorkspace()
  try {
    const task = createTask(dir, { title: 'history', createdBy: 'user' }).task
    const a = path.join(dir, 'a.png'); fs.writeFileSync(a, 'ref-only')
    attachReference(dir, task.id, a, { createdBy: 'user' })
    fs.writeFileSync(path.join(dir, 'refs', task.id + '@input-in-2.png'), 'not-a-ref-version')
    const history = listReferenceHistory(dir, getTask(dir, task.id))
    assert.equal(history.length, 1)
    assert.equal(history[0].revision, 1)
    assert.equal(history[0].path.endsWith('@v1.png'), true)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
