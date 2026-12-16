// 渲染冒烟：在假 React 下真调用组件函数，抓渲染期 ReferenceError / TypeError。
// 与 client_probe.cjs 的分工：那个验证"能加载/能注册"，这个验证"能渲染"。
// 用法：node tmp/render_probe.cjs
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const src = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')

const fakeReact = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  // 真的跑一遍 effect：setXxx is not defined 这类错误就发生在 effect 里（3.25.0 踩过）
  useEffect: (fn) => { if (typeof fn === 'function') { const cleanup = fn(); if (typeof cleanup !== 'function') return } },
  useLayoutEffect: (fn) => { if (typeof fn === 'function') fn() },
  useRef: (v) => ({ current: v }),
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  createContext: (v) => ({ Provider: () => null, value: v }),
}

const doc = {
  baseURI: 'http://localhost/',
  body: { backgroundColor: 'rgb(255,255,255)' },
  documentElement: {},
  head: { appendChild() {} },
  querySelector: () => null,
  createElement: () => ({ setAttribute() {}, dataset: {}, remove() {} }),
}

const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  setInterval: () => 0,
  clearInterval: () => {},
  URL,
  MutationObserver: class { observe() {} disconnect() {} },
  Image: class { set src(v) { setTimeout(() => this.onerror && this.onerror(new Error('no image')), 0) } },
  fetch: () => Promise.resolve({ ok: true, json: async () => ({}), blob: async () => ({}) }),
  document: { ...doc, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
  getComputedStyle: () => ({ backgroundColor: 'rgb(255,255,255)' }),
}
sandbox.window = {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  fetch: sandbox.fetch,
  getComputedStyle: sandbox.getComputedStyle,
  document: doc,
  URL,
  addEventListener() {},
  removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {} },
  dispatchEvent: () => true,
  Event: class {},
}
sandbox.globalThis = sandbox

let plugin = null
sandbox.window.__ModuleLoader__ = {
  load: (m) => {
    plugin = m.factory((id) => {
      if (id === 'react') return fakeReact
      throw new Error('unknown module ' + id)
    })
  },
}

const context = vm.createContext(sandbox)
vm.runInContext(src, context, { filename: 'client.js' })

const api = plugin && plugin.__internals
if (!api) {
  console.log('RENDER FAIL: 插件没有导出 __internals（client.js 末尾的 return 被改坏了？）')
  process.exit(1)
}

const hooks = { seen: new Set() }

/** 展开元素树：函数组件就地调用，宿主标签继续往下走（限制深度，避免无限展开）。 */
function walk(node, depth) {
  if (node === null || node === undefined || typeof node === 'boolean') return
  if (Array.isArray(node)) {
    for (const item of node) walk(item, depth)
    return
  }
  if (typeof node === 'string' || typeof node === 'number') return
  if (typeof node !== 'object' || !('type' in node)) return
  if (depth > 8) return
  if (typeof node.type === 'function') {
    const name = node.type.name || 'Anonymous'
    if (hooks.seen.has(name) && depth > 3) return
    hooks.seen.add(name)
    const rendered = node.type(node.props || {})
    walk(rendered, depth + 1)
    return
  }
  walk(node.props && node.props.children, depth + 1)
}

const styles = api.makeStyles()
// 门禁：基础态必须显式 outline:none，焦点环只能在 focus 状态画（否则会叠出浏览器默认蓝框）
for (const [label, element] of [
  ['Btn', api.Btn({ S: styles, variant: 'default' }, 'x')],
  ['Field', api.Field({ S: styles, placeholder: 'x' })],
]) {
  const outline = element && element.props && element.props.style && element.props.style.outline
  if (outline !== 'none') {
    console.log('RENDER FAIL: ' + label + ' 基础态缺少 outline:none（当前 ' + outline + '）')
    process.exit(1)
  }
}
console.log('  ✓ 基础态 outline:none（焦点环只在 focus 时画）')

// 门禁：大图查看的三个固定背景色必须都在（曾漏掉 reviewMagenta → 点"检漏"没反应）
for (const key of ['reviewWhite', 'reviewBlack', 'reviewMagenta']) {
  if (!styles[key]) {
    console.log('RENDER FAIL: 缺少背景 token ' + key + '（大图背景切换会失效）')
    process.exit(1)
  }
}
console.log('  ✓ 大图背景 token 齐全（白/黑/检漏）')

// 门禁：TOKENS 必须整体暴露给组件（曾经只暴露 14 个，导致弹窗透明、交互态静默失效）
const missingTokens = Object.keys(api.TOKENS).filter((key) => styles[key] === undefined)
if (missingTokens.length > 0) {
  console.log('RENDER FAIL: makeStyles 缺少 token → ' + missingTokens.join(', '))
  process.exit(1)
}
console.log('  ✓ token 暴露完整（' + Object.keys(api.TOKENS).length + ' 项）')

const probeSpriteFrame = {
  index: 0, assetId: 'as-probe', assetVersion: 1, sha256: 'a'.repeat(64),
  abs: '/tmp/frame.png', exists: true, w: 64, h: 64, dirty: false,
}
const probeSpriteDetail = {
  title: '精灵探针', deliverableKind: 'sprite', archivedAt: null,
  spriteTask: {
    name: '探针精灵', assetId: 'as-probe', version: 1, fps: 12, loop: true,
    frameCount: 1, digest: 'sha256:probe', frames: [probeSpriteFrame],
    spec: { canvas: { w: 64, h: 64 }, fps: 12, frameCount: 1, loop: true, anchor: { x: 0, y: 0 } },
  },
  confirm: { confirmed: true, digest: 'sha256:probe', decision: { id: 'dc-0001', by: 'probe', at: '2026-12-16T00:00:00.000Z', note: '探针' } },
  decisions: [{ kind: 'sprite', id: 'dc-0001' }],
  stages: [
    { id: 'export', results: [{ id: 'sr-0001', deliverableDigest: 'sha256:probe', fileCount: 1, createdAt: '2026-12-16T00:00:00.000Z' }] },
    { id: 'deliver', results: [{ id: 'dl-0001', exportId: 'sr-0001', dir: '/tmp/out' }] },
  ],
  capabilities: [{ kind: 'registered', capabilityKind: 'sprite-export', name: 'probe-export', label: '探针导出' }],
  progress: {
    total: 5, doneCount: 5, stateLabel: '已交付',
    steps: [
      { id: 'input', label: '输入', status: 'done', statusLabel: '已关联精灵' },
      { id: 'layers', label: '资产', status: 'done', statusLabel: '精灵 v1' },
      { id: 'confirm', label: '确认', status: 'done', statusLabel: '已确认' },
      { id: 'export', label: '导出', status: 'done', statusLabel: '完成' },
      { id: 'deliver', label: '交付', status: 'done', statusLabel: '已交付' },
    ],
    next: null,
  },
  fileExports: [],
}
const cases = [
  ['Btn', api.Btn, { S: styles, variant: 'primary' }, '导出'],
  ['Btn(bare/selected)', api.Btn, { S: styles, variant: 'bare', selected: true }, '格子'],
  ['Field', api.Field, { S: styles, placeholder: '路径' }],
  ['StackView(empty)', api.StackView, { S: styles, keeps: [], hiddenKeys: [], layerAbs: new Map() }],
  ['TextViewer(closed)', api.TextViewer, { S: styles, open: false, path: '', onClose() {} }],
  ['Checkbox(on)', api.Checkbox, { S: styles, checked: true, onChange() {} }, '勾选项'],
  ['Checkbox(off/disabled)', api.Checkbox, { S: styles, checked: false, disabled: true, onChange() {} }, '禁用'],
  ['Field(select)', api.Field, { S: styles, as: 'select', value: '' }, '选项'],
  ['Icon', api.Icon, { S: styles, name: 'close' }],
  ['Thumb(empty)', api.Thumb, { S: styles }],
  ['Thumb(src)', api.Thumb, { S: styles, src: 'data:image/png;base64,AA==' }],
  ['Lightbox(open)', api.Lightbox, { S: styles, open: true, src: 'data:image/png;base64,AA==', title: '大图', onClose() {} }],
  ['Lightbox(closed)', api.Lightbox, { S: styles, open: false, onClose() {} }],
  ['Select(closed)', api.Select, { S: styles, options: [{ value: 'a', label: 'A' }], value: 'a' }],
  ['Select(open)', api.Select, { S: styles, open: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], value: 'b' }],
  ['Modal(open)', api.Modal, { S: styles, open: true, title: '选参考图', children: '内容', onClose() {} }],
  ['Modal(closed)', api.Modal, { S: styles, open: false, onClose() {} }],
  ['ResourcePicker(open)', api.ResourcePicker, {
    S: styles, open: true, session: 'probe-session', title: '选参考图',
    onPick() {}, onClose() {},
  }],
  ['ReviewView(dirty)', api.ReviewView, {
    S: styles, session: 'probe-session', taskId: 't-001',
    result: {
      id: 'sr-0001',
      layers: [
        { index: 0, path: 'tasks/t-001/layers/sr-0001/layer_00.png', url: 'data:image/png;base64,AA==', alpha_min: 0, alpha_max: 255 },
        { index: 1, path: 'tasks/t-001/layers/sr-0001/layer_01.png', url: 'data:image/png;base64,AA==', alpha_min: 0, alpha_max: 12, hasOriginal: true },
        { index: 2, path: 'tasks/t-001/layers/sr-0001/layer_02.png', url: '', alpha_min: 0, alpha_max: 0, missing: true },
      ],
    },
    dirty: ['tasks/t-001/layers/sr-0001/layer_01.png'],
    keeps: [], onKeep() {}, onChanged() {}, onClose() {}, onMessage() {},
    api: { image: () => '', post: async () => ({}) },
        refreshBus: { emit() {} },
    fill: (text) => text, t: (key) => key,
    Thumb: () => null, Lightbox: () => null, EyeIcon: () => null,
  }],
  ['PositionModal(open)', api.PositionModal, {
    S: styles, open: true, session: 'probe-session', taskId: 't-001',
    canvas: { w: 512, h: 512 },
    keeps: [{ resultId: 'sr-0001', index: 0, bbox: { x: 10, y: 10, w: 200, h: 200 } }],
    layerAbs: new Map(), target: { resultId: 'sr-0001', index: 0 },
    onClose() {}, onSaved() {},
  }],
  ['EnvModal(ready)', api.EnvModal, {
    S: styles, open: true,
    env: { level: 'ready', summary: '环境就绪', capabilities: [
      { id: 'split', label: '拆层', status: 'ok', route: '内置默认', needs: [{ kind: 'runtime', id: 'python', status: 'ok' }] },
      { id: 'trim', label: '裁剪', status: 'fail', route: '工作区脚本', needs: [], missing: ['缺 trim_layer.py'] },
    ], checks: [
      { id: 'python', level: 'ok', kind: 'runtime', title: 'Python + Pillow', detail: '3.13.14 12.3.0', requiredBy: ['拆层', '合并'] },
      { id: 'comfy', level: 'warn', kind: 'service', title: 'ComfyUI 服务', detail: '连不上', fix: '启动它', requiredBy: ['拆层'] },
      { id: 'engine', level: 'ok', kind: 'declaration', title: '引擎声明', detail: 'Qwen 引擎 · 声明 5 个能力' },
      { id: 'git', level: 'ok', kind: 'tool', title: 'git', detail: 'git 2.49' },
      { id: 'models', level: 'fail', title: '模型文件', detail: '缺 qwen-image-layered-Q4_K_M.gguf', fix: 'assets_setup plan 会列出下载地址与体积' },
    ] },
    onRefresh() {}, onClose() {},
  }],
  ['TaskDetail(loading)', api.TaskDetail, { S: styles, session: 'probe-session', taskId: 't-001' }],
  ['DeliverModal(closed)', api.DeliverModal, { S: styles, open: false, onClose() {} }],
  ['FlowModal(rejected)', api.FlowModal, {
    S: styles, open: true, onClose() {}, onJump() {},
    task: {
      id: 't-probe', title: '流程探针',
      reference: { revision: 2 },
      keeps: [{ resultId: 'sr-0002', index: 1 }],
      stages: [
        { id: 'input', status: 'done', results: [] },
        { id: 'generate', status: 'pending', results: [] },
        { id: 'layers', status: 'done', results: [
          { id: 'sr-0001', layers: [], review: { status: 'rejected', note: '发缝白边' } },
          { id: 'sr-0002', layers: [], review: { status: 'pending' } },
        ] },
        { id: 'review', status: 'needs-fix', results: [] },
        { id: 'export', status: 'pending', results: [] },
        { id: 'deliver', status: 'pending', results: [] },
      ],
    },
  }],
  ['FlowModal(no-task)', api.FlowModal, { S: styles, open: true, task: null, onClose() {} }],
  ['ExportDirControl', api.ExportDirControl, {
    S: styles, api: { post: async () => ({}) }, session: 'probe-session', taskId: 't-001',
    workspaceDir: '/tmp/ws', exportId: 'sr-0001', exportCurrent: true,
    onDone() {},
  }],
  ['ExportDirHistory', api.ExportDirHistory, {
    S: styles, api: { post: async () => ({}) },
    records: [{ id: 'ed-0001', dir: '/tmp/out/t-001-sr-0001', fileCount: 4, at: '2026-12-16T00:00:00.000Z' }],
  }],
  ['ExportHistoryPanel', api.ExportHistoryPanel, {
    S: styles, api: { post: async () => ({}) }, workspaceDir: '/tmp/ws',
    exports: [{
      id: 'sr-0001', kind: 'scene-export', createdAt: '2026-12-16T00:00:00.000Z',
      deliverableDigest: 'sha256:abc', dir: 'tasks/t-001/export/sr-0001', files: [{ path: 'final.mp4' }],
      video: { width: 1280, height: 720, fps: 24, frameCount: 120, codec: 'h264', audioCodec: 'aac' },
    }],
    selectedExportId: 'sr-0001', onSelect() {}, confirmed: true, confirmDigest: 'sha256:abc', delivers: [],
  }],
  ['StageSection(open)', api.StageSection, { S: styles, id: 'layers', label: '编排', summary: '5 clip', open: true, onToggle() {}, probe: 'probe-stage' }, fakeReact.createElement('div', null, 'body')],
  ['SpriteTaskView(staged)', api.SpriteTaskView, {
    S: styles, session: 'probe-session', taskId: 't-probe', detail: probeSpriteDetail,
    api: { post: async () => ({}), image: () => '' }, workspaceDir: '/tmp/ws', reload: async () => {}, copyText: async () => true,
  }],
  ['SceneSettingsForm', api.SceneSettingsForm, {
    S: styles, api: { post: async () => ({}) }, session: 'probe-session', taskId: 't-probe',
    canvas: { w: 1920, h: 1080 }, fps: 24, durationFrames: 120, background: '#000000', sceneRevision: 7,
    disabled: false, onReload: async () => {}, onBusyChange() {},
  }],
  ['InputAssetPicker', api.InputAssetPicker, {
    S: styles, api: { post: async () => ({ assets: [] }) }, session: 'probe-session', taskId: 't-probe',
    open: true, inputs: [], Thumb: api.Thumb, onClose() {}, onOpenFiles() {}, onReload: async () => {}, onResult() {},
  }],
  ['Panel', api.Panel, { sessionId: 'probe-session' }],
]

let failed = 0
for (const [name, comp, props, children] of cases) {
  try {
    const element = fakeReact.createElement(comp, props, children)
    walk(element, 0)
    console.log('  ✓ ' + name)
  } catch (error) {
    failed += 1
    console.log('  ✗ ' + name + ' → ' + (error && error.message))
    if (error && error.stack) console.log('    ' + error.stack.split('\n').slice(1, 4).join('\n    '))
  }
}

console.log(failed === 0 ? 'RENDER OK：' + cases.length + ' 个组件渲染无异常' : 'RENDER FAIL：' + failed + ' 个组件渲染异常')
process.exit(failed === 0 ? 0 : 1)
