import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'src')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('B-28：TaskDetail 不再保留本地 nextStep /「下一步：」旧入口', () => {
  const detail = read('containers/TaskDetail.js')
  assert.doesNotMatch(detail, /\bnextStep\b/)
  assert.doesNotMatch(detail, /下一步：/)
  assert.doesNotMatch(read('views/InputPool.js'), /nextStepNode/)
  assert.doesNotMatch(read('views/ExportSection.js'), /nextStepNode/)
})

test('B-28：TaskHeader 消费 Host progress.steps 显示五个进度点', () => {
  const header = read('views/TaskHeader.js')
  assert.match(header, /progress\.steps\.map/)
  assert.match(header, /dotColor\(step\.status, S\)/)
  assert.match(header, /S\.dots/)
})

test('B-28：TaskDetail 渲染 输入/产出/确认/导出/交付 五段（确认独立）', () => {
  const detail = read('containers/TaskDetail.js')
  const i18n = read('i18n.js')
  assert.match(i18n, /stageLayers: '产出'/)
  assert.match(i18n, /stageConfirm: '确认'/)
  assert.match(detail, /SECTION_ORDER = \['input', 'layers', 'confirm', 'export', 'deliver'\]/)
  assert.match(detail, /stageList\.push\(\{ id: 'confirm'/)
  assert.match(detail, /if \(id === 'confirm'\) return confirmRow/)
})

test('精灵预览：固定 canvas + 帧预加载，切帧不重建 img、不塌尺寸', () => {
  const player = read('views/SpritePlayer.js')
  assert.match(player, /React\.useRef\(null\)/)
  assert.match(player, /new Image\(\)/)
  assert.match(player, /drawImage\(/)
  assert.match(player, /h\('canvas'/)
  assert.doesNotMatch(player, /h\('img'/)
  assert.match(player, /maxHeight: 320/)
  assert.match(player, /loadedKey === framesKey/)
})
