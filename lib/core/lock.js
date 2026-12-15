/**
 * 工作区内的轻量文件锁：防止同一个任务被并发拆层/发布。
 *
 * 为什么需要：拆层要跑 3–8 分钟，用户或智能体很容易在"没反应"时再点一次；
 * 两次运行会交错写清单、互相覆盖阶段状态。锁文件只做互斥与提示，不做调度。
 *
 * 锁文件：<工作区>/.assetstudio/locks/<key>.lock（JSON：pid/at/by/label）
 * 陈旧锁：超过 staleMs（默认 45 分钟）自动接管，避免崩溃后永远锁死。
 */
import fs from 'node:fs'
import path from 'node:path'

function lockDir(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'locks')
}

function lockPath(workspaceDir, key) {
  return path.join(lockDir(workspaceDir), String(key).replace(/[^a-zA-Z0-9._-]+/g, '_') + '.lock')
}

function readLock(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    return null
  }
}

/**
 * 取锁；拿不到直接抛错（带"谁在什么时候开始"的说明）。
 * @returns {{release: () => void}}
 */
export function acquireLock(workspaceDir, key, options = {}) {
  const staleMs = Number.isFinite(options.staleMs) ? options.staleMs : 45 * 60 * 1000
  const label = String(options.label || key)
  const dir = lockDir(workspaceDir)
  fs.mkdirSync(dir, { recursive: true })
  const file = lockPath(workspaceDir, key)

  if (fs.existsSync(file)) {
    const held = readLock(file)
    const at = held && Number(held.at) ? Number(held.at) : 0
    if (at > 0 && Date.now() - at < staleMs) {
      const since = new Date(at).toISOString().replace('T', ' ').slice(0, 19)
      const busy = new Error(label + '还在进行中（开始于 ' + since + (held.pid ? '，进程 ' + held.pid : '') + '）；等它结束，或确认已卡死后手动删除锁文件：' + file)
      busy.code = 'conflict-locked'
      busy.retryable = true
      throw busy
    }
    // 陈旧锁：接管
    try { fs.unlinkSync(file) } catch (error) { /* 别人刚释放 */ }
  }

  fs.writeFileSync(file, JSON.stringify({
    key, label, at: Date.now(), iso: new Date().toISOString(),
    pid: process.pid, by: String(options.by || 'agent'),
  }, null, 2), 'utf8')

  let released = false
  return {
    release() {
      if (released) return
      released = true
      try { fs.unlinkSync(file) } catch (error) { /* 已被接管/删除 */ }
    },
  }
}
