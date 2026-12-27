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

test('五阶段同构：SceneTaskView / SpriteTaskView 共用 TaskHeader + StageSection', () => {
  for (const rel of ['views/SceneTaskView.js', 'views/SpriteTaskView.js']) {
    const src = read(rel)
    assert.match(src, /import \{ TaskHeader \} from '\.\/TaskHeader\.js'/, rel + ' 应用 TaskHeader')
    assert.match(src, /import \{ StageSection \} from '\.\/StageSection\.js'/, rel + ' 应用 StageSection')
    assert.match(src, /h\(TaskHeader,/, rel + ' 渲染 TaskHeader')
    const pos = ['input', 'layers', 'confirm', 'export', 'deliver'].map((id) => src.indexOf("stageProps('" + id + "')"))
    assert.ok(pos.every((at) => at > 0), rel + ' 五个阶段都渲染')
    assert.deepEqual(pos, pos.slice().sort((a, b) => a - b), rel + ' 阶段顺序 输入→资产→确认→导出→交付')
  }
})

test('素材阶段可编辑画布/fps/时长/背景：由 SceneSettingsForm 写给既有 canvas/scene 路由', () => {
  const scene = read('views/SceneTaskView.js')
  const form = read('views/SceneSettingsForm.js')
  assert.match(scene, /h\(SceneSettingsForm,/, 'SceneTaskView 在素材阶段挂设置表单')
  assert.match(form, /api\.post\('canvas'/, '画布走 canvas 路由')
  assert.match(form, /api\.post\('scene'/, 'fps/时长/背景走 scene set_scene')
  assert.match(form, /op: 'set_scene'/)
  assert.match(form, /expectedSceneRevision: props\.sceneRevision/)
  assert.match(form, /parseIntIn\(w, 16, 8192\)/)
  assert.match(form, /parseIntIn\(fpsValue, 1, 120\)/)
  assert.match(form, /transparent/)
  assert.match(form, /旧确认\/导出\/交付会过期/)
})

test('导演台大窗预览：按钮/遮罩/大画布/播放条/ Esc，并复用主画布不重复跑 code', () => {
  const scene = read('views/SceneTaskView.js')
  assert.match(scene, /useModalStackLayer\(previewOpen\)/)
  assert.match(scene, /'data-probe': 'scene-open-big-preview'/)
  assert.match(scene, /'data-probe': 'scene-big-preview'/)
  assert.match(scene, /'data-probe': 'scene-big-canvas'/)
  assert.match(scene, /'data-probe': 'scene-big-play'/)
  assert.match(scene, /'data-probe': 'scene-big-scrub'/)
  assert.match(scene, /bigCtx\.drawImage\(element, 0, 0, big\.width, big\.height\)/)
  assert.match(scene, /!previewOpen && selected/)
  assert.match(scene, /event\.key === 'Escape'/)
})
