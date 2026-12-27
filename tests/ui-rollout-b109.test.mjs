import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const src = (name) => fs.readFileSync(new URL('../client/src/' + name, import.meta.url), 'utf8')
const doc = (name) => fs.readFileSync(new URL('../docs/ui/' + name, import.meta.url), 'utf8')

test('B-109 共享 TaskHeader / StageSection 已迁到 tone+size 与 S.type roles', () => {
  for (const name of ['views/TaskHeader.js', 'views/StageSection.js', 'views/InputPool.js', 'views/InputAssetPicker.js', 'containers/TaskDetail.js']) {
    assert.doesNotMatch(src(name), /variant:\s*['"]/, name + ' 不应再写旧 variant')
  }
  const header = src('views/TaskHeader.js')
  assert.match(header, /tone: 'primary', size: 'md'/)
  assert.match(header, /tone: 'quiet', size: 'sm'/)
  assert.match(header, /S\.type\.pageTitle/)
  assert.match(header, /S\.surface\.card/)
  const stage = src('views/StageSection.js')
  assert.match(stage, /S\.type\.sectionTitle/)
  assert.match(stage, /tone: 'quiet', size: 'sm'/)
  const input = src('views/InputPool.js')
  assert.match(input, /S\.type\.sectionTitle/)
  assert.match(input, /S\.surface\.floating/)
  const detail = src('containers/TaskDetail.js')
  assert.match(detail, /if \(id === 'layers'\) return layersStage/)
  assert.match(detail, /const layersOpen = openSections\.layers !== false/)
  assert.match(detail, /return collapsibleStage\(id, label, detailText,/)
  assert.doesNotMatch(detail, /\bstageRow\(/)
})

test('B-109 docs：旧的 mini/default 与进行中筛选口径不再作为当前规范', () => {
  assert.doesNotMatch(doc('DESIGN.md'), /使用 mini\/default 按钮/)
  assert.doesNotMatch(doc('DESIGN.md'), /\| mini \|/)
  assert.doesNotMatch(doc('DESIGN.md'), /`fontTitle`（16）/)
  assert.doesNotMatch(doc('patterns.md'), /过滤按钮用 `selected` 态/)
  assert.doesNotMatch(doc('patterns.md'), /13px medium/)
  assert.doesNotMatch(doc('workbench.md'), /全部\/进行中\/已归档/)
  assert.match(doc('DESIGN.md'), /tone.*size/s)
})

test('B-109 层栈区：视图过滤走 TabStrip，动作走 tone/size，旧 variant 全清', () => {
  for (const name of ['views/TaskStackSection.js', 'views/StackToolbar.js', 'views/LayerStackRows.js']) {
    assert.doesNotMatch(src(name), /variant:\s*['"]/, name + ' 不应再写旧 variant')
  }
  const toolbar = src('views/StackToolbar.js')
  assert.match(toolbar, /TabStrip/)
  assert.match(toolbar, /label: '查看层栈'/)
  assert.doesNotMatch(toolbar, /selected: props\.filter/)
  assert.match(toolbar, /tone: 'quiet', size: 'sm'/)
  assert.match(toolbar, /S\.type\.bodyStrong/)
  assert.match(src('views/TaskStackSection.js'), /tone: 'primary', size: 'md'/)
  assert.match(src('views/TaskStackSection.js'), /层栈 · 保留 · /)
})

test('B-109 Review/Export/Deliver：动作迁 quiet/sm，toggle 用 selected，图层栈用 DisclosureButton', () => {
  for (const name of ['views/ReviewView.js', 'views/PreviewToolbar.js', 'views/DeliverSection.js', 'views/ExportSection.js', 'views/ExportDirControl.js', 'views/ExportHistoryPanel.js']) {
    assert.doesNotMatch(src(name), /variant:\s*['"]/, name + ' 不应再写旧 variant')
  }
  const review = src('views/ReviewView.js')
  assert.match(review, /tone: 'icon', size: 'md', selected: on/)
  assert.match(review, /tone: 'quiet', size: 'sm', selected: kept/)
  assert.match(review, /tone: originalPending \? 'primary' : 'quiet'/)
  const toolbar = src('views/PreviewToolbar.js')
  assert.match(toolbar, /DisclosureButton/)
  assert.doesNotMatch(toolbar, /import \{ Btn/)
  const exp = src('views/ExportSection.js')
  assert.match(exp, /exportSecondary \? 'quiet' : 'primary'/)
  assert.doesNotMatch(exp, /S\.btnPrimary/)
  const deliver = src('views/DeliverSection.js')
  assert.match(deliver, /tone: \(delivered \|\| props\.primaryAction === false\) \? 'quiet' : 'primary'/)
})

test('B-109 收起入口唯一：ReviewView 不重复收起，HistoryCardHeader 用 DisclosureButton 切换', () => {
  const review = src('views/ReviewView.js')
  const history = src('views/HistoryCardHeader.js')
  const detail = src('containers/TaskDetail.js')
  assert.doesNotMatch(review, /props\.onClose/)
  assert.doesNotMatch(review, /key: 'close'/)
  assert.match(history, /DisclosureButton/)
  assert.match(history, /history-toggle-/)
  assert.doesNotMatch(detail, /onClose: \(\) => \{\}/)
})

test('B-109 工作区能力块：标题用 DisclosureButton + sectionTitle，内置/注册与 layer 文案中文化', () => {
  const detail = src('containers/TaskDetail.js')
  const i = detail.indexOf("'data-probe': 'caps-toggle'")
  assert.ok(i > 0)
  assert.match(detail.slice(i - 400, i + 100), /DisclosureButton/)
  assert.match(detail, /style: \{ \.\.\.S\.type\.sectionTitle, padding: 0, gap: 8/)
  assert.match(detail, /layer: '图层', image: '图片'/)
})

test('B-109 异步任务：TaskJobs/JobQueue/TaskBatchDialog 迁 tone+size 与 type roles', () => {
  for (const name of ['views/TaskJobs.js', 'views/JobQueue.js', 'containers/TaskBatchDialog.js']) {
    assert.doesNotMatch(src(name), /variant:\s*['"]/, name + ' 不应再写旧 variant')
    assert.doesNotMatch(src(name), /\bS\.hint\b/, name + ' 旧 hint 角色已迁')
  }
  const jobs = src('views/TaskJobs.js')
  assert.match(jobs, /S\.type\.sectionTitle/)
  assert.match(jobs, /tone: 'quiet', size: 'sm'/)
  assert.match(src('views/JobQueue.js'), /tone: 'quiet', size: 'sm'/)
  const batch = src('containers/TaskBatchDialog.js')
  assert.match(batch, /tone: 'primary', size: 'md'/)
  assert.match(batch, /tone: 'quiet', size: 'md'/)
  assert.match(batch, /tone: 'quiet', size: 'sm'/)
})

test('B-109 资产库筛选：状态→TabStrip、类型→RadioGroup、未使用/未命名→Checkbox，旧 variant 全清', () => {
  const lib = src('views/AssetLibrary.js')
  assert.doesNotMatch(lib, /variant:\s*['"]/)
  assert.doesNotMatch(lib, /\bS\.hint\b/)
  assert.match(lib, /TabStrip, \{ label: '资产状态'/)
  assert.match(lib, /RadioGroup, \{ S, label: '类型'/)
  assert.match(lib, /Checkbox, \{ key: 'unused'/)
  assert.match(lib, /Checkbox, \{ key: 'unnamed'/)
  assert.doesNotMatch(lib, /selected: status ===/)
  assert.doesNotMatch(lib, /selected: assetType ===/)
  assert.match(lib, /tone: 'quiet', size: 'sm'/)
})

test('B-109 资产详情：旧 variant 全清，section/page/code 角色，输入池引用用 EntryLink', () => {
  const detail = src('views/AssetDetail.js')
  assert.doesNotMatch(detail, /variant:\s*['"]/)
  assert.doesNotMatch(detail, /\bS\.hint\b/)
  assert.match(detail, /S\.type\.pageTitle, fontFamily: S\.fontCode/)
  assert.match(detail, /style: S\.type\.sectionTitle/)
  assert.match(detail, /\.\.\.S\.type\.label, color/)
  assert.match(detail, /h\(EntryLink, \{/)
  assert.match(detail, /tone: 'quiet', size: 'md'/)
  assert.match(detail, /tone: 'primary', size: 'md'/)
  assert.match(detail, /tone: 'quiet', size: 'sm'/)
})

test('B-109 音频任务：旧 variant 全清，轮次收起用 DisclosureButton，主/次动作与 type roles', () => {
  const audio = src('views/AudioTaskView.js')
  assert.doesNotMatch(audio, /variant:\s*['"]/)
  assert.doesNotMatch(audio, /\bS\.hint\b/)
  assert.match(audio, /DisclosureButton/)
  assert.match(audio, /audio-round-toggle-/)
  assert.match(audio, /tone: confirmed \? 'quiet' : 'primary'/)
  assert.match(audio, /S\.type\.sectionTitle/)
  assert.match(audio, /S\.type\.bodyStrong/)
  assert.match(audio, /tone: 'quiet', size: 'md'/)
  assert.match(audio, /tone: 'quiet', size: 'sm'/)
})

test('B-109 精灵任务：旧 variant 全清，帧选/洋葱皮保留 selected，主/次动作与 type roles', () => {
  const sprite = src('views/SpriteTaskView.js')
  assert.doesNotMatch(sprite, /variant:\s*['"]/)
  assert.doesNotMatch(sprite, /\bS\.hint\b/)
  assert.doesNotMatch(sprite, /fontSize:\s*S\.font/)
  assert.match(sprite, /tone: 'quiet', size: 'sm', selected: i === safeAt/)
  assert.match(sprite, /tone: 'quiet', size: 'sm', selected: onion/)
  assert.match(sprite, /tone: 'quiet', size: 'sm', selected: viewing/)
  assert.match(sprite, /tone: confirmed \? 'quiet' : 'primary'/)
  assert.match(sprite, /tone: 'primary', size: 'md'/)
  assert.match(sprite, /tone: 'quiet', size: 'md'/)
  assert.match(sprite, /S\.type\.bodyStrong/)
  assert.match(sprite, /S\.type\.pageTitle/)
  assert.match(sprite, /S\.type\.code/)
})

test('B-109 精灵帧预览 SpritePlayer：播放/上下帧/帧选迁 quiet sm，hint/code 角色', () => {
  const player = src('views/SpritePlayer.js')
  assert.doesNotMatch(player, /variant:\s*['"]/)
  assert.doesNotMatch(player, /\bS\.hint\b/)
  assert.match(player, /key: 'play', tone: 'quiet', size: 'sm'/)
  assert.match(player, /key: 'f' \+ i, tone: 'quiet', size: 'sm', selected: i === at/)
  assert.match(player, /S\.type\.hint/)
  assert.match(player, /S\.type\.code/)
})

test('B-109 导演台主视图：旧 variant 全清，clip 条保留状态填充，确认/导出/交付迁 tone+size', () => {
  const scene = src('views/SceneTaskView.js')
  assert.doesNotMatch(scene, /variant:\s*['"]/)
  assert.doesNotMatch(scene, /\bS\.hint\b/)
  assert.match(scene, /dshas-scene-clipbar/)
  assert.match(scene, /--scene-clip-bg/)
  assert.match(scene, /tone: confirmed \? 'quiet' : 'primary'/)
  assert.match(scene, /tone: 'primary', size: 'md'/)
  assert.match(scene, /tone: 'quiet', size: 'md'/)
  assert.match(scene, /tone: 'quiet', size: 'sm'/)
})

test('B-109 导演台子组件：variants/hint 清零；内容/素材页签用 TabStrip，组多选用 Checkbox，折叠用 DisclosureButton', () => {
  const names = ['views/SceneClipInspector.js', 'views/SceneCodeLayers.js', 'views/SceneContentTabs.js', 'views/SceneActorPanel.js', 'views/SceneSettingsForm.js', 'views/SceneMaterialCreateDialog.js', 'views/SceneMaterialLibrary.js']
  for (const name of names) {
    assert.doesNotMatch(src(name), /variant:\s*['"]/, name + ' 不应再写旧 variant')
    assert.doesNotMatch(src(name), /\bS\.hint\b/, name + ' 旧 hint 角色已迁')
  }
  const tabs = src('views/SceneContentTabs.js')
  assert.match(tabs, /TabStrip/)
  assert.match(tabs, /DisclosureButton/)
  const library = src('views/SceneMaterialLibrary.js')
  assert.match(library, /TabStrip, \{/)
  assert.match(library, /Checkbox, \{ key: group\.groupId, S, checked: editGroupIds\.includes/)
  assert.match(library, /DisclosureButton, \{ key: 'groups'/)
  assert.match(src('views/SceneMaterialCreateDialog.js'), /Checkbox, \{ key: group\.groupId/)
  assert.match(src('views/SceneClipInspector.js'), /tone: 'primary', size: 'md'/)
  assert.match(src('views/SceneCodeLayers.js'), /tone: 'quiet', size: 'sm'/)
})

test('B-109 资源选择器 ResourcePicker：旧 variant 全清，候选项态保留，动作迁 tone/size', () => {
  const picker = src('views/ResourcePicker.js')
  assert.doesNotMatch(picker, /variant:\s*['"]/)
  assert.doesNotMatch(picker, /\bS\.hint\b/)
  assert.match(picker, /tone: 'quiet', size: 'sm', className: 'dshas-resource-pickcell'/)
  assert.match(picker, /--resource-pick-active-bg/)
  assert.match(picker, /tone: 'primary', size: 'md'/)
  assert.match(picker, /S\.type\.bodyStrong/)
  assert.match(picker, /S\.type\.hint/)
})

test('B-109 交付相关弹窗：DeliverModal / PublishDialog / CanvasDialog 旧 variant/S.hint 清零', () => {
  for (const name of ['views/DeliverModal.js', 'views/PublishDialog.js', 'views/CanvasDialog.js']) {
    const source = src(name)
    assert.doesNotMatch(source, /variant:\s*['"]/, name + ' 不应再写旧 variant')
    assert.doesNotMatch(source, /\bS\.hint\b/, name + ' 旧 hint 角色已迁')
    assert.doesNotMatch(source, /fontSize:|fontWeight:|fontFamily:/, name + ' 不再写裸字体属性')
  }
  assert.match(src('views/DeliverModal.js'), /S\.type\.sectionTitle/)
  assert.match(src('views/PublishDialog.js'), /key: 'ok', tone: 'primary', size: 'md'/)
  assert.match(src('views/CanvasDialog.js'), /key: label, tone: 'quiet', size: 'sm'/)
  assert.match(src('views/CanvasDialog.js'), /key: 'apply', tone: 'primary', size: 'md'/)
})

test('B-109 共享弹窗 HandoffDialog / NewTaskDialog / PositionModal：旧 variant/S.hint 清零', () => {
  for (const name of ['views/HandoffDialog.js', 'views/NewTaskDialog.js', 'views/PositionModal.js']) {
    const source = src(name)
    assert.doesNotMatch(source, /variant:\s*['"]/, name + ' 不应再写旧 variant')
    assert.doesNotMatch(source, /\bS\.hint\b/, name + ' 旧 hint 角色已迁')
    assert.doesNotMatch(source, /fontSize:|fontWeight:|fontFamily:/, name + ' 不再写裸字体属性')
  }
  assert.match(src('views/HandoffDialog.js'), /key: 'send', tone: 'primary', size: 'md'/)
  assert.match(src('views/NewTaskDialog.js'), /className: 'dshas-newtask-sprite'/)
  assert.match(src('views/NewTaskDialog.js'), /--newtask-sprite-border/)
  assert.match(src('views/PositionModal.js'), /key: 'save', tone: 'primary', size: 'md'/)
  assert.match(src('views/PositionModal.js'), /key: 'center', tone: 'quiet', size: 'sm'/)
})

test('B-109 小件与灯箱：Lightbox 等 12 文件旧 variant/S.hint 清零，SVG 文本字体保留', () => {
  const names = ['views/Lightbox.js', 'views/TaskCard.js', 'views/TextViewer.js', 'views/ShareInputDialog.js', 'views/ReferenceHistory.js', 'views/DeriveDialog.js', 'views/EnvModal.js', 'views/FlowModal.js', 'containers/Panel.js', 'views/HistoryCardHeader.js', 'views/ProjectBoard.js', 'views/StackView.js']
  for (const name of names) {
    const source = src(name)
    assert.doesNotMatch(source, /variant:\s*['"]/, name + ' 不应再写旧 variant')
    assert.doesNotMatch(source, /\bS\.hint\b/, name + ' 旧 hint 角色已迁')
    if (name !== 'views/FlowModal.js') assert.doesNotMatch(source, /fontSize:|fontWeight:|fontFamily:/, name + ' 不再写裸字体属性')
  }
  assert.match(src('views/Lightbox.js'), /key: 'prev', tone: 'quiet', size: 'sm'/)
  assert.match(src('views/TaskCard.js'), /tone: 'quiet', size: 'md', className: 'dshas-task-open'/)
  assert.match(src('views/TextViewer.js'), /key: 'cp', tone: 'primary', size: 'md'/)
  assert.match(src('views/FlowModal.js'), /key: 'next', tone: 'primary', size: 'md'/)
  assert.match(src('containers/Panel.js'), /key: 'save', tone: 'primary', size: 'md'/)
})

test('B-109 收尾：FlowBoard 旧 variant/S.hint 清零，全仓无旧 variant 调用与 S.hint', () => {
  const flow = src('views/FlowBoard.js')
  assert.doesNotMatch(flow, /variant:\s*['"]/)
  assert.doesNotMatch(flow, /\bS\.hint\b/)
  assert.doesNotMatch(flow, /fontSize:|fontWeight:|fontFamily:/)
  assert.match(flow, /key: 'refresh', tone: 'quiet', size: 'sm'/)
  assert.match(flow, /key: 'open', tone: 'quiet', size: 'sm'/)
  assert.match(flow, /key: 'back', tone: 'quiet', size: 'sm'/)
  assert.match(flow, /key: 'task', tone: 'quiet', size: 'sm'/)
  assert.match(flow, /S\.type\.sectionTitle/)
  assert.match(src('controls.js'), /key: 'c', tone: 'icon'/)
  const root = new URL('../client/src/', import.meta.url)
  const files = fs.readdirSync(root, { recursive: true }).filter((name) => String(name).endsWith('.js'))
  const all = files.map((name) => fs.readFileSync(new URL(name, root), 'utf8')).join('\n')
  assert.equal((all.match(/variant:\s*['"]/g) || []).length, 0)
  assert.equal((all.match(/\bS\.hint\b/g) || []).length, 0)
})
