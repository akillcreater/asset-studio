import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { digestOfStack, isConfirmed, stackSnapshot } from '../lib/domain/confirm.js'

test('行为回归：磁盘层文件被本地覆盖会改变 digest 并使旧确认失效', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-confirm-disk-'))
  try {
    const rel = 'tasks/t-1/layers/sr-1/layer.png'
    const abs = path.join(dir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, 'before-local-edit')
    const task = {
      id: 't-1', canvas: { w: 64, h: 64 },
      keeps: [{ resultId: 'sr-1', index: 0, bbox: { x: 0, y: 0, w: 64, h: 64 } }],
      decisions: [],
      stages: [{ id: 'layers', results: [{ id: 'sr-1', dir: 'tasks/t-1/layers/sr-1', layers: [{ index: 0, path: rel, sha256: 'stale-recorded-sha' }] }] }],
    }
    const before = digestOfStack(task, dir)
    task.decisions = [{ id: 'dc-0001', digest: before, at: new Date().toISOString() }]
    assert.equal(isConfirmed(task, dir).confirmed, true)
    assert.notEqual(stackSnapshot(task, dir)[0].sha256, 'stale-recorded-sha')

    fs.writeFileSync(abs, 'after-local-edit')
    const after = digestOfStack(task, dir)
    assert.notEqual(after, before)
    assert.equal(isConfirmed(task, dir).confirmed, false)
    const actual = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')
    assert.equal(stackSnapshot(task, dir)[0].sha256, actual)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
