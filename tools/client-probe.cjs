// 离线执行 client.js，抓工厂期/注册期的异常（CommonJS，便于用 require 与 vm）
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const src = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')
const calls = []

const fakeReact = {
  createElement: (...args) => ({ type: 'el', args }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: () => {},
  useRef: (v) => ({ current: v }),
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  createContext: (v) => ({ Provider: () => null, value: v }),
}

const doc = {
  baseURI: 'http://localhost/',
  body: {},
  documentElement: {},
  head: { appendChild() {} },
  querySelector: () => null,
  createElement: () => ({ setAttribute() {}, dataset: {}, remove() {} }),
}

const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  URL,
  MutationObserver: class { observe() {} disconnect() {} },
  Image: class { set src(value) { setTimeout(() => this.onerror && this.onerror(new Error('no image')), 0) } },
  fetch: (url) => {
    calls.push(String(url).slice(0, 90))
    return Promise.resolve({ ok: true, json: async () => ({}), blob: async () => ({}) })
  },
  document: doc,
  getComputedStyle: () => ({ backgroundColor: 'rgb(255,255,255)' }),
}
sandbox.window = {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  fetch: sandbox.fetch,
  getComputedStyle: sandbox.getComputedStyle,
  document: doc,
  URL,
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
try {
  vm.runInContext(src, context, { filename: 'client.js' })
  if (plugin === null) throw new Error('factory never produced a plugin（__ModuleLoader__.load 没被调用？）')
  console.log('factory ok | exports:', Object.keys(plugin).join(','), '| inject:', (plugin.inject || []).join(','))
} catch (error) {
  console.log('FACTORY FAIL:', error && error.stack ? error.stack : error)
  process.exit(1)
}

const stubCtx = {
  effect: (fn, label) => {
    try {
      const dispose = fn()
      return dispose
    } catch (error) {
      console.log('effect FAIL in', label, '→', error.message)
      return () => {}
    }
  },
  slots: {
    inject: (name, fn) => {
      try {
        fn()
        console.log('slots.inject ok:', name)
      } catch (error) {
        console.log('slots.inject FAIL:', name, '→', error.message)
      }
    },
    register: () => ({ dispose() {} }),
  },
  sidebarRightTabs: {
    register: (def) => {
      console.log('tabs.register ok:', def.kind, '| guide:', (def.guide || []).length, '| title():', def.title())
      return { dispose() {} }
    },
  },
}

try {
  plugin.apply(stubCtx)
  console.log('apply ok')
} catch (error) {
  console.log('APPLY FAIL:', error && error.stack ? error.stack : error)
}

setTimeout(() => console.log('fetch calls:', calls.length, calls.slice(0, 4)), 50)
