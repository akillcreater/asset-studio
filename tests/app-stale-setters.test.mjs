import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const app = fs.readFileSync(path.join(here, '..', 'client', 'src', 'app.js'), 'utf8')

test('app.js 不引用已删除的状态 setter', () => {
  // 这些状态已在 C4 收尾中删除，只保留派生值；残留调用会在运行时抛 ReferenceError。
  for (const name of ['setViewerTitle', 'setAuditOpen']) {
    assert.equal(app.includes(name + '('), false, name + ' 仍有调用')
  }
})
