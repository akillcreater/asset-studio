import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('回收站入口：资产库主筛选不再含已弃用；独立回收站入口/返回/恢复', () => {
  const lib = read('client/src/views/AssetLibrary.js')
  assert.match(lib, /const STATUSES = \[\['', '全部'\], \['draft', '草稿'\], \['approved', '已确认'\]\]/)
  assert.doesNotMatch(lib, /STATUSES\s*=\s*\[[^\]]*deprecated/)
  assert.match(lib, /data-probe': 'asset-trash'/)
  assert.match(lib, /data-probe': 'asset-trash-back'/)
  assert.match(lib, /data-probe': 'asset-trash-restore'/)
  assert.match(lib, /title: trashActive \? '资产库 · 回收站' : '资产库 · 工作区'/)
  assert.match(lib, /toast|asset-trash-head/) // 回收站标题区存在
})

test('草稿可一键弃用：确认弹窗 → deprecated；不要求先确认资产', () => {
  const detail = read('client/src/views/AssetDetail.js')
  const draftBranch = detail.slice(detail.indexOf("asset.status === 'draft'"), detail.indexOf(": asset.status === 'approved'"))
  assert.match(draftBranch, /确认资产/)
  assert.match(draftBranch, /弃用资产/)
  assert.match(draftBranch, /asset-deprecate-open/)
  assert.match(detail, /asset-deprecate-confirm/)
  assert.match(detail, /移入回收站/)
  assert.match(detail, /setDeprecateOpen\(true\)/)
  assert.match(detail, /mutate\(\{ status: 'deprecated' \}/)
})

test('已有引用保留并标已弃用：task detail inputs 带 assetStatus，InputPool 行内警示', () => {
  const routes = read('lib/io/routes.js')
  assert.match(routes, /assetStatusById/)
  assert.match(routes, /assetStatus: assetStatusById\.get\(item\.assetId\)/)
  const pool = read('client/src/views/InputPool.js')
  assert.match(pool, /assetStatus === 'deprecated'/)
  assert.match(pool, /已弃用 · 引用保留/)
})

test('生命周期统一：草稿/已确认可弃用，回收站只能回草稿，不能直接回已确认', () => {
  const assets = read('lib/core/assets.js')
  assert.match(assets, /ASSET_STATUS_TRANSITIONS = \{/)
  assert.match(assets, /draft: \['approved', 'deprecated'\]/)
  assert.match(assets, /approved: \['deprecated'\]/)
  assert.match(assets, /deprecated: \['draft'\]/)
  assert.match(assets, /if \(!includeDeprecated && asset\.status === 'deprecated'\) return false/)
})
