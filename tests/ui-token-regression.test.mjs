import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'src')
function files(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...files(abs))
    else if (entry.name.endsWith('.js')) out.push(abs)
  }
  return out
}

test('UI token 回归：颜色字段不能使用样式对象 S.error', () => {
  const bad = []
  for (const file of files(root)) {
    const text = fs.readFileSync(file, 'utf8')
    for (const [i, line] of text.split('\n').entries()) {
      if (/\bcolor\s*:[^\n;]*\bS\.error\b/.test(line)) bad.push(path.relative(root, file) + ':' + (i + 1))
    }
  }
  assert.deepEqual(bad, [])
})
