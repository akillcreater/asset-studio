/**
 * B-5：同一工作区的写操作按 FIFO 串行执行。
 * 读操作不在此队列；队列只消除"两个会话同时读 → 各自写回旧清单"的竞态，
 * 显式传入的错误 revision 仍会由 writeManifest 的乐观锁拒绝（不重放用户旧输入）。
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import path from 'node:path'

const activeContext = new AsyncLocalStorage()
const tails = new Map()

function keyOf(workspaceDir) {
  const p = path.resolve(String(workspaceDir || ''))
  return process.platform === 'win32' ? p.toLowerCase() : p
}

/**
 * @template T
 * @param {string} workspaceDir
 * @param {() => Promise<T>|T} fn
 * @param {{label?:string}} [options]
 * @returns {Promise<T>}
 */
export function withWorkspaceWrite(workspaceDir, fn, options = {}) {
  if (!workspaceDir) throw new Error('withWorkspaceWrite 缺少 workspaceDir')
  if (typeof fn !== 'function') throw new Error('withWorkspaceWrite 缺少写操作')
  const key = keyOf(workspaceDir)
  // 同一异步上下文重入同一队列（例如 handler 内再调一个带队列的包装）不排队，避免自锁。
  if (activeContext.getStore() === key) return Promise.resolve().then(fn)

  const previous = tails.get(key) || Promise.resolve()
  let release
  const turn = new Promise((resolve) => { release = resolve })
  const tail = previous.catch(() => undefined).then(() => turn)
  tails.set(key, tail)

  return previous.catch(() => undefined).then(async () => {
    try {
      return await activeContext.run(key, fn)
    } finally {
      release()
      if (tails.get(key) === tail) tails.delete(key)
    }
  })
}

/** 只供测试/诊断：当前在队列中的工作区键。 */
export function workspaceWriteQueueKeys() {
  return Array.from(tails.keys())
}

export function isInsideWorkspaceWrite(workspaceDir) {
  return activeContext.getStore() === keyOf(workspaceDir)
}
