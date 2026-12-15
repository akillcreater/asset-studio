/**
 * Git 状态单例（客户端唯一事实源）。
 *
 * - 每 1500ms 轮询 op=gitstate（页面可见时）；focus 时立即刷新
 * - 签名 = head | revision | git files(path:code:mtimeMs:size) | spriteEditSig（workbench 待保存副本）
 * - 只有签名变化才通知订阅者；首个快照也会通知一次（用于初始化）
 * - 所有 git 动作完成后调 refresh() 立即取一次（事件只是优化，不是正确性来源）
 */
import { React } from './react.js'
import { debug, info, warn } from './trace.js'

const store = {
  session: '',
  route: '',
  timer: null,
  snapshot: null,
  signature: '',
  listeners: new Set(),
  inflight: false,
  stopped: true,
}

export function gitSignature(snapshot) {
  if (!snapshot) return ''
  const files = Array.isArray(snapshot.files)
    ? snapshot.files.map((file) => [file.path, file.code, file.mtimeMs, file.size].join(':')).sort().join('|')
    : ''
  return [snapshot.head || '', snapshot.revision === null ? '' : snapshot.revision, files, snapshot.spriteEditSig || ''].join('|')
}

function emit(next, force) {
  const sig = gitSignature(next)
  if (!force && sig === store.signature) return
  const first = store.signature === ''
  store.signature = sig
  store.snapshot = next
  if (first) info('gitstate-init', sig.slice(0, 160))
  else info('gitstate-change', 'head=' + String(next.head || '') + ' rev=' + String(next.revision) + ' dirty=' + String(next.count || 0))
  for (const listener of Array.from(store.listeners)) {
    try { listener(next) } catch (error) { /* 单个订阅者失败不影响其它 */ }
  }
}

async function poll() {
  if (store.inflight || store.session === '' || store.route === '') return
  store.inflight = true
  debug('gitstate-poll', 'start')
  try {
    const response = await fetch(store.route + '?op=gitstate&session=' + encodeURIComponent(store.session), { cache: 'no-store' })
    const body = await response.json()
    if (body && body.ok === false && body.git === false) {
      emit({ ok: false, git: false, head: '', revision: null, dirty: false, count: 0, files: [] }, false)
      return
    }
    if (body && body.ok) { debug('gitstate-poll', 'ok head=' + String(body.head || '') + ' rev=' + String(body.revision) + ' dirty=' + String(body.count || 0)); emit(body, store.snapshot === null) }
    else debug('gitstate-poll', 'not-ok ' + JSON.stringify(body).slice(0, 120))
  } catch (error) {
    warn('gitstate-fail', String((error && error.message) || error))
  } finally {
    store.inflight = false
  }
}

export function startGitState(options) {
  const session = options && options.session ? String(options.session) : ''
  const route = options && options.route ? String(options.route) : ''
  if (session === '' || route === '') return () => {}
  const same = store.session === session && store.route === route && store.timer !== null
  store.session = session
  store.route = route
  if (same) return () => {}
  if (store.timer !== null) { clearInterval(store.timer); store.timer = null }
  store.stopped = false
  store.signature = ''
  store.snapshot = null
  void poll()
  info('gitstate-start', session.slice(0, 8) + ' ' + route)
  store.timer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    void poll()
  }, 1500)
  return () => {
    if (store.timer !== null) { clearInterval(store.timer); store.timer = null }
    store.stopped = true
  }
}

export function refreshGitState() {
  info('gitstate-refresh', 'manual')
  void poll()
}

export function subscribeGitState(listener) {
  store.listeners.add(listener)
  return () => { store.listeners.delete(listener) }
}

export function getGitState() {
  return store.snapshot
}

export function useGitState() {
  const [snapshot, setSnapshot] = React.useState(() => store.snapshot)
  React.useEffect(() => subscribeGitState((next) => { setSnapshot(next) }), [])
  return snapshot
}
