// 任务详情探针：用一个"会跑状态更新"的迷你 React 渲染 TaskDetail（带真实数据），
// 专门抓「只在有数据时才执行」的段体里的 TDZ / ReferenceError。
// 背景：3.21–3.36 期间连续三次白屏都是同一类错误（const 声明在使用之后），而假 React 不跑
// effect、不更新 state，导致 render-probe 覆盖不到 TaskDetail 的真实渲染路径。
//
// 用法：node tools/task-probe.cjs [workspaceDir] [taskId]
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// 工作区来源：命令行参数 > 环境变量 > 当前会话指针（都不写死路径）
const panelMode = process.argv.includes('--panel')
// 位置参数：跳过 --flag，第一个是工作区，第二个是任务
const positional = process.argv.slice(2).filter((item) => !item.startsWith('--'))
const taskArg = positional[1] || ''
let workspaceDir = positional[0] || process.env.ASSET_STUDIO_PROBE_WS || ''
const clientFile = path.join(__dirname, '..', 'client.js')

/* ---------------- 迷你 React：支持 state 更新 + effect ---------------- */
function createHarness(fetchImpl) {
  const store = { hooks: [], deps: [], pending: [], cursor: 0, dirty: false, depth: 0 }

  const useState = (init) => {
    const slot = store.cursor
    store.cursor += 1
    if (!(slot in store.hooks)) store.hooks[slot] = typeof init === 'function' ? init() : init
    const set = (next) => {
      const value = typeof next === 'function' ? next(store.hooks[slot]) : next
      const a = JSON.stringify(value === undefined ? null : value)
      const b = JSON.stringify(store.hooks[slot] === undefined ? null : store.hooks[slot])
      if (a !== b) { store.hooks[slot] = value; store.dirty = true }
    }
    return [store.hooks[slot], set]
  }
  const useRef = (value) => {
    const slot = store.cursor
    store.cursor += 1
    if (!(slot in store.hooks)) store.hooks[slot] = { current: value }
    return store.hooks[slot]
  }
  const useEffect = (fn, deps) => {
    const slot = store.cursor
    store.cursor += 1
    const prev = store.deps[slot]
    const changed = !prev || !deps || deps.length !== prev.length || deps.some((item, index) => !Object.is(item, prev[index]))
    if (changed) { store.deps[slot] = deps; store.pending.push(fn) }
  }

  const React = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    useState, useRef, useEffect,
    useLayoutEffect: useEffect,
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    createContext: (value) => ({ Provider: () => null, value }),
  }
  return { React, store, fetchImpl }
}

/* ---------------- 假浏览器环境 ---------------- */
function buildSandbox(React, fetchImpl) {
  const doc = {
    body: { backgroundColor: 'rgb(255,255,255)' },
    documentElement: {},
    head: { appendChild() {} },
    querySelector: () => null,
    createElement: () => ({ setAttribute() {}, remove() {}, style: {} }),
    visibilityState: 'visible',
    addEventListener() {}, removeEventListener() {},
  }
  const sandbox = {
    console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    URL: { createObjectURL: () => 'blob:probe', revokeObjectURL() {} },
    Blob: class {},
    document: doc,
    getComputedStyle: () => ({ backgroundColor: 'rgb(255,255,255)' }),
    MutationObserver: class { observe() {} disconnect() {} },
    Image: class { set src(v) { if (this.onerror) this.onerror(new Error('no image')) } },
    fetch: fetchImpl,
  }
  sandbox.window = {
    ...sandbox,
    innerWidth: 1280, innerHeight: 900,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    dispatchEvent: () => true,
    Event: class {},
    navigator: { language: 'zh-CN' },
  }
  sandbox.navigator = { language: 'zh-CN' }
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = {
    load: (mod) => {
      sandbox.__plugin = mod.factory((id) => {
        if (id === 'react') return React
        throw new Error('unknown module ' + id)
      })
    },
  }
  return sandbox
}

/* ---------------- 构造 TaskDetail 需要的真实数据 ---------------- */
// 未提交文件（外部编辑/面板改动）：让探针能覆盖「未提交」这一态
function dirtyFiles(dir) {
  try {
    const out = require('node:child_process').execFileSync('git', ['-C', dir, 'status', '--porcelain'], {
      encoding: 'utf8', env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    })
    return String(out).split(/\r?\n/).map((line) => line.slice(3).trim()).filter(Boolean)
  } catch (error) {
    return []
  }
}

function manifestFile(dir) {
  // 兼容 5.0 之前的工作区（.layerstudio）；只读探针不触发迁移
  for (const meta of ['.assetstudio', '.layerstudio']) {
    const file = path.join(dir, meta, 'workspace.json')
    if (fs.existsSync(file)) return file
  }
  return path.join(dir, '.assetstudio', 'workspace.json')
}

function readManifest(dir) {
  return JSON.parse(fs.readFileSync(manifestFile(dir), 'utf8'))
}

async function buildDetail(manifest, dir, id) {
  const task = (manifest.tasks || []).find((item) => item.id === id)
  if (!task) throw new Error('工作区里没有任务 ' + id)
  // 直接复用路由的映射：面板与探针看到同一份形状（避免两处漂移）
  const { buildTaskDetail } = await import('../lib/io/routes.js')
  return buildTaskDetail(dir, task)
}
/* ---------------- 深执行：把函数组件都跑一遍 ---------------- */
// 假 React 只建树不执行子组件；这里手动执行，抓 ReferenceError/TDZ 以及"类型 undefined"的组件。
function deepRun(tree) {
  let visited = 0
  let error = null
  const walk = (node, depth) => {
    if (error || node === null || node === undefined || depth > 24 || visited > 4000) return
    if (typeof node === 'string' || typeof node === 'number') return
    if (Array.isArray(node)) { node.forEach((item) => walk(item, depth)); return }
    if (typeof node !== 'object') return
    const type = node.type
    if (type === undefined) { error = new Error('组件类型 undefined（很可能是忘了 import 或没传 prop）'); return }
    if (typeof type === 'function') {
      visited += 1
      try { walk(type(node.props || {}), depth + 1) } catch (failure) { error = failure }
      return
    }
    if (node.props) walk(node.props.children, depth + 1)
  }
  walk(tree, 0)
  return { visited, error }
}

/* ---------------- 跑起来 ---------------- */
async function main() {
  if (workspaceDir === '') {
    try {
      const { readPointer } = await import('../lib/core/workspace.js')
      const pointer = readPointer(process.env.DSH_SESSION_ID || '')
      if (pointer && pointer.path) workspaceDir = pointer.path
    } catch (error) { /* 拿不到就跳过 */ }
  }
  if (workspaceDir === '') { console.log('TASK PROBE SKIP（没有工作区：传参数或先 workspace_open）'); return }
  const manifest = readManifest(workspaceDir)
  // 没指定任务时自动挑一个"结果最多"的（数据越多，越接近真实渲染路径）
  const taskId = taskArg || (manifest.tasks || []).slice().sort((a, b) => {
    const count = (task) => (task.stages || []).reduce((sum, stage) => sum + (stage.results || []).length, 0)
    return count(b) - count(a)
  })[0]?.id
  if (!taskId) {
    // 空工作区（例如刚重置过）：没有可渲染的任务，跳过而不是判定失败
    console.log('TASK PROBE SKIP：工作区里没有任务（' + workspaceDir + '）')
    process.exit(0)
  }
  const detail = await buildDetail(manifest, workspaceDir, taskId)
  const src = fs.readFileSync(clientFile, 'utf8')

  if (panelMode) {
    const { createRouteHandler } = await import('../lib/io/routes.js')
    const handler = createRouteHandler()
    const fetchImpl = async (input, init) => {
      const raw = String(typeof input === 'string' ? input : input && input.url)
      const url = raw.startsWith('/') ? 'http://probe' + raw : raw
      const method = (init && init.method) || 'GET'
      const request = new Request(url, { method, headers: { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : (init && init.body) })
      const response = await handler(request)
      const text = await response.text()
      return { ok: response.ok, status: response.status, json: async () => JSON.parse(text || '{}'), text: async () => text, blob: async () => new Blob() }
    }
    const harness = createHarness(fetchImpl)
    const sandbox = buildSandbox(harness.React, fetchImpl)
    vm.runInContext(src, vm.createContext(sandbox), { filename: 'client.js' })
    const internals = sandbox.__plugin.__internals
    const S = internals.makeStyles()
    const props = { sessionId: process.env.DSH_SESSION_ID || 'probe-session', session: process.env.DSH_SESSION_ID || 'probe-session', S, onChanged() {} }
    let tree = null
    let error = null
    for (let pass = 0; pass < 12; pass += 1) {
      harness.store.cursor = 0
      harness.store.pending = []
      try { tree = internals.Panel(props) } catch (failure) { error = failure; break }
      const effects = harness.store.pending
      harness.store.pending = []
      for (const fn of effects) { try { fn() } catch (failure) { error = failure; break } }
      if (error) break
      // 等 effect 里的 fetch 落地（微任务）
      for (let tick = 0; tick < 5; tick += 1) await Promise.resolve()
      if (!harness.store.dirty && pass > 2) break
    }
    if (error) { console.log('PANEL RENDER FAIL：' + error.message); console.log(String(error.stack || '').split('\n').slice(0, 4).join('\n')); process.exit(1) }
    const texts = []
    const walk = (node) => {
      if (node === null || node === undefined) return
      if (typeof node === 'string') { texts.push(node); return }
      if (Array.isArray(node)) { for (const item of node) walk(item); return }
      if (typeof node === 'object' && node.props) { const kids = node.props.children; walk(kids) }
    }
    walk(tree)
    const joined = texts.join(' | ')
    console.log('PANEL OK：文本节点 ' + texts.length + ' 个 · ' + joined.slice(0, 120))
    if (!joined.includes('图层') && !joined.includes('工作区')) { console.log('PANEL WARN：没找到预期文案'); process.exit(1) }
    // 深度执行：假 React 只建树、不执行子组件——这里手动把函数组件跑一遍，抓 ReferenceError/TDZ
    let deepError = null
    let visited = 0
    const runDeep = (node, depth) => {
      if (deepError || node === null || node === undefined || depth > 24 || visited > 3000) return
      if (typeof node === 'string' || typeof node === 'number') return
      if (Array.isArray(node)) { node.forEach((item) => runDeep(item, depth)); return }
      if (typeof node !== 'object') return
      const type = node.type
      if (typeof type === 'function') {
        visited += 1
        try {
          const child = type(node.props || {})
          runDeep(child, depth + 1)
        } catch (failure) { deepError = failure }
        return
      }
      if (node.props) runDeep(node.props.children, depth + 1)
    }
    harness.store.deps = []
    runDeep(tree, 0)
    if (deepError) {
      console.log('DEEP RENDER FAIL：' + deepError.message)
      console.log(String(deepError.stack || '').split('\n').slice(0, 3).join('\n'))
      process.exit(1)
    }
    console.log('DEEP RENDER OK：执行了 ' + visited + ' 个组件')

    // 点击接线：所有带 data-probe 的可点元素必须真的有 onClick / onPointerDown
    let probes = 0
    let missing = []
    const checkClick = (node, depth) => {
      if (node === null || node === undefined || depth > 30) return
      if (typeof node === 'string' || typeof node === 'number') return
      if (Array.isArray(node)) { node.forEach((item) => checkClick(item, depth)); return }
      if (typeof node !== 'object' || !node.props) return
      const props = node.props
      const probe = props['data-probe']
      if (probe) {
        probes += 1
        const wired = typeof props.onClick === 'function' || typeof props.onPointerDown === 'function' || typeof props.onChange === 'function'
        if (!wired) missing.push(probe)
      }
      checkClick(props.children, depth + 1)
    }
    checkClick(tree, 0)
    console.log('CLICK WIRING：' + probes + ' 个探针' + (missing.length ? '，缺回调：' + missing.join(',') : '，全部有回调'))
    if (missing.length) process.exit(1)

    // 体检弹窗：真实 doctor 数据执行一遍函数体（假 React 不执行子组件，但能抓 ReferenceError）
    try {
      const { doctor } = await import('../lib/ops/doctor.js')
      const env = await doctor({ workspaceDir })
      const modal = internals.EnvModal({ S, open: true, env, onClose() {}, onRefresh() {} })
      console.log('ENV MODAL OK：' + (modal && modal.type ? '已构建' : '空树'))

      // 自绘按钮：语义、键盘激活、禁用行为
      let fired = 0
      const btn = internals.Btn({ S, onClick: () => { fired += 1 } }, 'x')
      const okRole = btn.props.role === 'button'
      const okTab = btn.props.tabIndex === 0
      btn.props.onClick({})
      btn.props.onKeyDown({ key: 'Enter', preventDefault() {} })
      btn.props.onKeyDown({ key: ' ', preventDefault() {} })
      const disabledBtn = internals.Btn({ S, disabled: true, onClick: () => { fired += 100 } }, 'y')
      disabledBtn.props.onClick({})
      disabledBtn.props.onKeyDown({ key: 'Enter', preventDefault() {} })
      const okDisabled = disabledBtn.props['aria-disabled'] === 'true' && disabledBtn.props.tabIndex === -1
      const keyboardOk = fired === 3
      console.log('BTN A11Y：role=' + okRole + ' tabIndex0=' + okTab + ' 键盘激活=' + keyboardOk + ' 禁用拦截=' + okDisabled)
      if (!(okRole && okTab && keyboardOk && okDisabled)) {
        console.log('BTN A11Y FAIL：fired=' + fired)
        process.exit(1)
      }
    } catch (failure) {
      console.log('ENV MODAL FAIL：' + failure.message)
      process.exit(1)
    }
    return
  }

  const fetchImpl = (input) => {
    const url = String(typeof input === 'string' ? input : input && input.url)
    const reply = (body) => Promise.resolve({ ok: true, status: 200, json: async () => body, blob: async () => new Blob() })
    if (url.includes('op=task')) return reply({ workspaceDir, task: detail })
    if (url.includes('op=fileinfo')) return reply({ ok: true, state: 'committed', lfs: true, tracked: true, head: { hash: 'abc1234', at: new Date().toISOString(), subject: 'probe' }, bytes: 1024 })
    if (url.includes('op=status')) return reply({ ok: true, git: true, count: 0, files: [] })
    if (url.includes('op=editor')) return reply({ ok: true, editorPath: '', editorArgs: '{file}', generatorScript: '' })
    if (url.includes('op=image')) return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob() })
    return reply({ ok: true })
  }

  const harness = createHarness(fetchImpl)
  const sandbox = buildSandbox(harness.React, fetchImpl)
  vm.runInContext(src, vm.createContext(sandbox), { filename: 'client.js' })

  const plugin = sandbox.__plugin
  const internals = plugin.__internals
  const S = internals.makeStyles()
  const props = {
    session: 'probe-session', taskId, S, config: { generatorScript: '' }, dirty: dirtyFiles(workspaceDir), onChanged() {},
  }

  // 多轮渲染：第一轮拿 detail（effect 里的 fetch），后续把 state 更新跑干净
  let error = null
  let tree = null
  for (let pass = 0; pass < 6; pass += 1) {
    harness.store.cursor = 0
    harness.store.pending = []
    harness.store.dirty = false
    try {
      tree = internals.TaskDetail(props)
    } catch (failure) {
      error = failure
      break
    }
    const effects = harness.store.pending
    harness.store.pending = []
    for (const fn of effects) {
      try { fn() } catch (failure) { error = failure; break }
    }
    if (error) break
    // 让 fetch/await 这些微任务跑完，state 才会真正更新（否则 detail 永远是 null，
    // 段体一条都不会执行 —— 这正是之前漏掉 TDZ 的原因）
    await new Promise((resolve) => setImmediate(resolve))
    await new Promise((resolve) => setImmediate(resolve))
    if (!harness.store.dirty) break
  }

  // 点击冒烟：data-probe 元素必须真的挂上回调（缺回调也算失败，不能静默跳过）
  const probes = []
  const clicks = []
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    const probe = node.props && node.props['data-probe']
    if (probe) {
      probes.push(node)
      if (typeof node.props.onClick === 'function') clicks.push(node)
    }
    const children = (node.props && node.props.children) || []
    if (Array.isArray(children)) children.forEach(walk)
  }
  walk(tree)
  // 输入类探针（textarea/input）用 onChange，其余用 onClick / onPointerDown
  const unwired = probes.filter((node) =>
    typeof node.props.onClick !== 'function' &&
    typeof node.props.onPointerDown !== 'function' &&
    typeof node.props.onChange !== 'function')
  if (unwired.length > 0) {
    console.log('TASK CLICK FAIL：这些探针没有回调：' + unwired.map((node) => node.props['data-probe']).join(', '))
    process.exitCode = 1
    return
  }
  const clickError = []
  for (const node of clicks) {
    const name = node.props['data-probe']
    const event = { stopPropagation() {}, preventDefault() {}, target: { checked: true } }
    try {
      node.props.onClick(event)
    } catch (failure) {
      clickError.push(name + '：' + String((failure && failure.message) || failure))
    }
  }

  // 点击可能打开弹窗（定位/发布/详情）：再渲染几轮让新组件进树，然后深执行
  for (let pass = 0; pass < 3; pass += 1) {
    harness.store.cursor = 0
    harness.store.pending = []
    harness.store.dirty = false
    try { tree = internals.TaskDetail(props) } catch (failure) { error = failure; break }
    const effects = harness.store.pending
    harness.store.pending = []
    for (const fn of effects) { try { fn() } catch (failure) { error = failure; break } }
    if (error) break
    await new Promise((resolve) => setImmediate(resolve))
    if (!harness.store.dirty) break
  }
  const deep = deepRun(tree)
  if (deep.error) {
    console.log('TASK DEEP FAIL：' + deep.error.message)
    console.log(String(deep.error.stack || '').split('\n').slice(0, 4).join('\n'))
    process.exit(1)
  }
  console.log('TASK DEEP OK：执行了 ' + deep.visited + ' 个组件')
  if (internals.ReviewView) {
    try {
      const rvProps = {
        S, session: 'probe', taskId,
        result: { id: 'sr-probe', layers: [{ index: 0, path: 'p', abs: 'p', alpha_max: 255, originalDiffers: true }], params: {} },
        keeps: [], dirty: [], imgVersion: '',
        canvas: { w: 512, h: 512 },
        Thumb: () => null, Lightbox: () => null, EyeIcon: internals.EyeIcon,
        api: { image: () => '', post: async () => ({}) },
        refreshBus: { emit() {} },
        fill: (text) => text, t: (key) => key,
        onKeep() {}, onClose() {}, onMessage() {}, onPosition() {}, onChanged() {}, onDerive() {},
      }
      const rvTree = internals.ReviewView(rvProps)
      const rvDeep = deepRun(rvTree)
      if (rvDeep.error) throw rvDeep.error

      if (rvDeep.error) throw rvDeep.error
      console.log('REVIEW VIEW OK')
    } catch (failure) {
      console.log('REVIEW VIEW FAIL：' + failure.message)
      console.log(String(failure.stack || '').split('\n').slice(0, 4).join('\n'))
      process.exit(1)
    }
  }

  if (error) {
    console.log('TASK RENDER FAIL（' + taskId + '）：' + (error && error.message))
    const stack = String((error && error.stack) || '').split('\n').slice(1, 4).join('\n')
    console.log(stack)
    process.exit(1)
  }
  console.log('  ✓ TaskDetail 渲染通过（' + taskId + ' · ' + detail.stages.map((s) => s.id).join('/') + '）')
  if (clickError.length > 0) {
    console.log('TASK CLICK FAIL：' + clickError.join(' | '))
    process.exitCode = 1
    return
  }
  console.log('点击冒烟 ' + clicks.length + '/' + probes.length + ' 个探针有回调并触发过：' + (clicks.map((node) => node.props['data-probe']).join(', ') || '无'))
  console.log('TASK PROBE OK')
}

main().catch((failure) => { console.log("TASK RENDER FAIL：" + (failure && failure.message)); process.exit(1) })
