import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const viewsDir = path.join(here, '..', 'client', 'src', 'views')

test('views 使用 api 时必须从 props 取并声明 NEED', () => {
  const problems = []
  for (const file of fs.readdirSync(viewsDir).filter((name) => name.endsWith('.js'))) {
    const source = fs.readFileSync(path.join(viewsDir, file), 'utf8')
    if (!/\bapi\./.test(source)) continue
    if (!/const api = props\.api|props\.api/.test(source)) problems.push(file + ' 缺少 const api = props.api')
    if (!/NEED\s*=\s*\[[^\]]*'api'/.test(source)) problems.push(file + ' 的 NEED 缺少 api')
  }
  assert.deepEqual(problems, [])
})
