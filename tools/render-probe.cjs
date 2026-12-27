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
  ['AudioTaskView(round)', api.AudioTaskView, {
    S: styles, session: 'probe-session', taskId: 't-audio', workspaceDir: '/tmp/ws',
    api: { post: async () => ({}), keep: async () => ({ keeps: [] }), image: () => '' },
    reload: async () => {}, copyText: async () => true,
    detail: {
      title: '音频探针', deliverableKind: 'audio', inputs: [], keeps: [], decisions: [],
      confirm: { confirmed: false, digest: '', decision: null },
      capabilities: [{ name: 'voice-assemble', capabilityKind: 'audio-op', label: '台词拼装', paramsHint: { files: 'paths[]' } }],
      progress: {
        total: 5, doneCount: 1, stateLabel: '待选择', next: { id: 'layers', label: '选择音频' },
        steps: [
          { id: 'input', label: '输入', status: 'done', statusLabel: '直接产出' },
          { id: 'layers', label: '轮次', status: 'pending', statusLabel: '待选择' },
          { id: 'confirm', label: '确认', status: 'pending', statusLabel: '待确认' },
          { id: 'export', label: '导出', status: 'pending', statusLabel: '待导出' },
          { id: 'deliver', label: '交付', status: 'pending', statusLabel: '待交付' },
        ],
      },
      stages: [
        { id: 'input', status: 'pending', results: [] },
        { id: 'layers', status: 'done', results: [{
          id: 'sr-0001', op: 'audio-op', kind: 'audio', capability: 'voice-assemble', createdAt: '2026-12-17T00:00:00.000Z',
          context: {
            title: '第 1 句 · 候选', note: '台词：这是一段很长的试听说明，用于验证文字弹窗入口。', fields: [{ label: '目标语气', value: '自然、略快' }],
            refs: [{ kind: 'asset', assetId: 'as-0001', version: 1, label: '参考声线', exists: true, abs: '/tmp/ws/assets/as-0001/v1.wav', sha256: 'refsha', durationMs: 800, sampleRate: 16000, channels: 1, name: '参考声线' }],
          },
          audios: [{
            index: 0, name: 'final', label: '候选', group: 's01', durationMs: 2450, sampleRate: 16000, channels: 1,
            codec: 'pcm_s16le', bitsPerSample: 16, bytes: 123, sha256: 'abc', actualSha256: 'abc',
            abs: '/tmp/ws/tasks/t-audio/audio/sr-0001/final.wav', path: 'tasks/t-audio/audio/sr-0001/final.wav',
            exists: true, missing: false, kept: false, warnings: ['示例告警'], note: '这是一条长说明，需弹窗看全文。',
          }],
        }] },
        { id: 'export', status: 'pending', results: [] },
        { id: 'deliver', status: 'pending', results: [] },
      ],
    },
  }],
  ['ProjectBoard', api.ProjectBoard, {
    S: styles,
    board: {
      revision: 3, updatedAt: '2026-12-17T00:00:00.000Z', updatedBy: 'agent',
      now: { id: 'pb-0001', text: '来做现在这一件', taskId: 't-037' },
      waiting: [{ id: 'pb-0002', text: '等主人确认', taskId: 't-019' }],
      backlog: [{ id: 'pb-0003', text: '下一件待办' }],
      done: [{ id: 'pb-0004', text: '上一件已完成', evidence: '检查通过', completedAt: '2026-12-17T00:00:00.000Z' }],
    },
    onOpenTask: () => {},
  }],
  ['VirtualList(100 rows)', api.VirtualList, {
    S: styles, items: Array.from({ length: 100 }, (_, i) => ({ id: 'v-' + i, text: '行 ' + i })), rowHeight: 24,
    overscan: 2, initialViewportHeight: 96, resetKey: 'probe', renderItem: (item) => fakeReact.createElement('div', null, item.text),
  }],
  ['SceneCodeLayers', api.SceneCodeLayers, {
    S: styles, frame: 12, fps: 24,
    layers: [
      { layerId: 'card-1', file: 'tasks/probe/scene/code/card-1.js', startFrame: 0, durationFrames: 48, params: { mask: [1, 2, 3] }, sha256: 'abcdef0123456789', problems: [], code: 'const f = args.frame;\nreturn [{type:"rect",x:0,y:0,w:10,h:10,fill:"#ffffff"}]' },
      { layerId: 'card-2', file: 'tasks/probe/scene/code/card-2.js', startFrame: 48, durationFrames: 24, params: {}, sha256: 'fedcba9876543210', problems: ['示例代码层问题'], code: 'return []' },
    ],
    onSeek: () => {},
  }],
  ['SceneMaterialLibrary', api.SceneMaterialLibrary, {
    S: styles, api: { post: async () => ({ ok: true, materials: [], groups: [] }) }, session: 'probe', taskId: 't-probe',
    canvas: { w: 1920, h: 1080 }, atFrame: 0, sceneRevision: 0, disabled: false, onInserted: () => {}, layers: [], groups: [],
  }],
  ['SceneContentTabs', api.SceneContentTabs, {
    S: styles, active: 'clips', onChange() {},
    tabs: [
      { id: 'clips', label: '片段', count: 1, content: fakeReact.createElement('div', null, 'clips') },
      { id: 'codeLayers', label: '代码层', count: 2, warn: 1, content: fakeReact.createElement('div', null, 'code') },
      { id: 'actors', label: '演员', count: 0, content: fakeReact.createElement('div', null, 'actors') },
    ],
  }],
  ['FlowBoard', api.FlowBoard, { S: styles, api: { post: async () => ({ ok: true, flows: [] }) }, session: 'probe', onOpenTask() {} }],
  ['TaskSearchPanel', api.TaskSearchPanel, { S: styles, open: true, query: '', kind: 'all', progress: 'all', count: 39, total: 39, onQuery() {}, onKind() {}, onProgress() {}, onClear() {}, onClose() {} }],
  ['TaskBulkBar', api.TaskBulkBar, { S: styles, visibleCount: 39, selectedCount: 3, allSelected: false, indeterminate: true, archiveEligible: 3, restoreEligible: 0, onToggleAll() {}, onApply: async () => ({ text: '' }), onCancel() {} }],
  ['TabStrip', api.TabStrip, { S: styles, options: [{ value: 'all', label: '全部' }, { value: 'active', label: '进行中' }], value: 'active', onChange() {} }],
  ['RadioGroup', api.RadioGroup, { S: styles, label: '类型', options: [{ value: 'all', label: '全部' }, { value: 'scene', label: '场景' }], value: 'scene', onChange() {} }],
  ['DisclosureButton', api.DisclosureButton, { S: styles, open: true }, '检索'],
  ['EntryLink', api.EntryLink, { S: styles }, '资产库'],
  ['SceneClipsPanel', api.SceneClipsPanel, {
    S: styles, selectedId: 'clip-1', onSelect() {},
    clips: [{ clipId: 'clip-1', assetId: 'as-1', assetVersion: 1, startFrame: 0, durationFrames: 24, asset: { alias: '示例视觉' } }],
    audioClips: [{ clipId: 'audio-1', assetId: 'as-2', assetVersion: 1, startFrame: 4, durationFrames: 12, asset: { name: '示例音频' } }],
  }],
  ['SceneGroupsPanel', api.SceneGroupsPanel, {
    S: styles,
    groups: [{ groupId: 'shot-a', name: '开场', status: 'in_progress', statusLabel: '进行中', memberCount: 2, goal: '先给主角一个镜头', acceptance: { total: 2, passed: 1, pending: 1 } }],
  }],
  ['SceneActorPanel', api.SceneActorPanel, {
    S: styles, safeFrame: 5, busy: false, onEvent() {}, lipTracks: [],
    actors: [{ actorId: 'actor-1', name: '主角', transitions: [{ event: 'OPEN', to: 'open' }] }],
    actorClips: [{ actorClipId: 'ac-1', actorId: 'actor-1', startFrame: 0, durationFrames: 24, trace: [], traceTransitions: [] }],
  }],
  ['SceneMaterialCreateDialog(create)', api.SceneMaterialCreateDialog, {
    S: styles, api: { post: async () => ({ ok: true, materials: [], groups: [] }) }, session: 'probe', taskId: 't-probe',
    layers: [{ layerId: 'card-1', startFrame: 0, durationFrames: 48 }, { layerId: 'card-2', startFrame: 48, durationFrames: 24 }],
    initialLayerIds: ['card-1'], onClose() {}, onCreated() {},
  }],
  ['SceneMaterialCreateDialog(new-version)', api.SceneMaterialCreateDialog, {
    S: styles, api: { post: async () => ({ ok: true, materials: [], groups: [] }) }, session: 'probe', taskId: 't-probe',
    mode: 'new-version', materialId: 'sm-0001',
    layers: [{ layerId: 'card-1', startFrame: 0, durationFrames: 48 }, { layerId: 'card-2', startFrame: 48, durationFrames: 24 }],
    initialLayerIds: ['card-1', 'card-2'], onClose() {}, onCreated() {},
  }],
  ['SceneMaterialCreateDialog(embedded-new-version)', api.SceneMaterialCreateDialog, {
    S: styles, api: { post: async () => ({ ok: true }) }, session: 'probe', taskId: 't-probe', embedded: true,
    mode: 'new-version', materialId: 'sm-0001',
    layers: [{ layerId: 'card-1', startFrame: 0, durationFrames: 48 }], initialLayerIds: ['card-1'], onClose() {}, onCreated() {},
  }],
  ['SpriteImportCapabilityDialog', api.SpriteImportCapabilityDialog, {
    S: styles, api: { post: async () => ({ ok: true, record: { outputs: [] } }) }, session: 'probe',
    open: true, capabilities: [{ name: 'fake-sprite-import', label: '假精灵导入', scope: 'workspace', scriptName: 'fake-import.mjs', paramsHint: { tag: '测试标签' } }],
    onClose() {}, onImported() {},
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
