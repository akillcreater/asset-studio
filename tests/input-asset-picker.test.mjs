import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('输入池资产选择器：从资产池按 assetId@version 引用，不再走 path 主入口', () => {
  const picker = read('client/src/views/InputAssetPicker.js')
  assert.match(picker, /api\.post\('assets', \{ session: props\.session, assetType: 'image' \}\)/)
  assert.match(picker, /api\.post\('input', \{/)
  assert.match(picker, /assetId: asset\.id, version, role: asset\.role \|\| 'ref'/)
  assert.doesNotMatch(picker, /action: 'add',\s*path:/)
  assert.match(picker, /existing = new Set/)
  assert.match(picker, /lastUsedAt/)
  assert.match(picker, /input-asset-add/)
  assert.match(picker, /从文件导入…/)
})

test('输入池入口资产优先：TaskDetail 的添加/主 next 打开 InputAssetPicker；文件路径多选顺序 await', () => {
  const detail = read('client/src/containers/TaskDetail.js')
  assert.match(detail, /import \{ InputAssetPicker \}/)
  assert.match(detail, /onAdd: \(\) => setAssetPickerOpen\(true\)/)
  assert.match(detail, /nextAction\.id === 'input'\) taskNext = \{ label: nextAction\.label, onClick: \(\) => setAssetPickerOpen\(true\) \}/)
  assert.match(detail, /key: 'input-asset-picker'/)
  assert.match(detail, /onOpenFiles: \(\) => \{ setAssetPickerOpen\(false\); setPickerOpen\(true\) \}/)
  assert.match(detail, /for \(const abs of paths\) await postInput\('add'/)
  assert.doesNotMatch(detail, /for \(const abs of paths\) void postInput/)
  assert.match(detail, /title: '从文件导入输入素材'/)
})

test('资产列表给输入选择器提供最近使用时间（由输入 addedAt 计算，不影响既有字段）', () => {
  const route = read('lib/io/routes/assets.js')
  assert.match(route, /const usedByLast = new Map\(\)/)
  assert.match(route, /usedByLast\.set\(input\.assetId, at\)/)
  assert.match(route, /lastUsedAt: usedByLast\.get\(asset\.id\) \|\| ''/)
})
