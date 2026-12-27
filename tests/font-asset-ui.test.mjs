import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('B-112 字体资产 UI：font 类型筛选、导入入口、专用卡片/字样预览、详情引用反查', () => {
  const lib = read('client/src/views/AssetLibrary.js')
  assert.match(lib, /\{ value: 'font', label: '字体' \}/)
  assert.match(lib, /'data-probe': 'asset-import-font'/)
  assert.match(lib, /kind: 'font'.*title: '导入字体'/)
  assert.match(lib, /FontGlyphPreview/)
  assert.match(lib, /asset\.assetType === 'font' \? '字体 · ' \+ fontFactsText\(asset\)/)
  assert.match(lib, /asset\.assetType !== 'font'/)

  const detail = read('client/src/views/AssetDetail.js')
  assert.match(detail, /const isFont = Boolean\(asset\) && asset\.assetType === 'font'/)
  assert.match(detail, /probe: 'asset-font-preview'/)
  assert.match(detail, /'data-probe': 'asset-font-usage'/)
  assert.match(detail, /detail\.fontUsage/)
  assert.match(detail, /isFont \? 'font' : isAudio \? 'audio' : 'image'/)
  assert.match(detail, /export function fontFactsText/)

  const picker = read('client/src/views/ResourcePicker.js')
  assert.match(picker, /const font = props\.kind === 'font'/)
  assert.match(picker, /font \? \/\\\.\(ttf\|otf\)\$\/i/)
  assert.match(picker, /font \? '&kind=font'/)
  assert.match(picker, /data:font\//)

  const system = read('lib/io/routes/system.js')
  assert.match(system, /kind === 'font' \? listImages\(String\(dir\), 200, FONT_EXT\)/)
  const task = read('lib/io/routes/task.js')
  assert.match(task, /const fontMatch =/)
  assert.match(task, /FONT_EXT\.has\(byName\)/)
  const route = read('lib/io/routes/assets.js')
  assert.match(route, /findFontAssetUsage\(pointer\.path, readManifest\(pointer\.path\), assetId\)/)
})
