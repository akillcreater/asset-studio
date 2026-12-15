/**
 * workspace/pointer —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import path from 'node:path'
import { REGISTRY_FILE, SESSIONS_DIR, nowIso, readJson, writeAtomic } from './shared.js'

function readRegistry() {
  const doc = readJson(REGISTRY_FILE, null)
  if (doc === null || !Array.isArray(doc.recent)) return { version: 1, recent: [] }
  return doc
}


function writeRegistry(doc) {
  writeAtomic(REGISTRY_FILE, JSON.stringify(doc, null, 2))
}


/** 登记（或更新）一个工作区到全局登记册，最多保留 10 条。 */
function registerWorkspace(workspaceDir, workspaceId, name, setBy) {
  const doc = readRegistry()
  const entry = {
    workspaceId,
    path: path.resolve(workspaceDir),
    name: name || path.basename(workspaceDir),
    at: nowIso(),
    by: setBy || 'agent',
  }
  doc.recent = [entry, ...doc.recent.filter((item) => item.workspaceId !== workspaceId)].slice(0, 10)
  writeRegistry(doc)
  return doc
}


function pointerPath(sessionId) {
  return path.join(SESSIONS_DIR, `${sessionId}.json`)
}


function readPointer(sessionId) {
  if (!sessionId) return null
  const doc = readJson(pointerPath(sessionId), null)
  return doc && doc.path ? doc : null
}


/** 写会话指针（谁切的、什么时候、为什么，都留痕）。 */
function writePointer(sessionId, workspaceDir, { workspaceId, setBy, note } = {}) {
  if (!sessionId) throw new Error('缺少 sessionId：无法确定是哪个会话在切工作区')
  const doc = {
    workspaceId: workspaceId || null,
    path: path.resolve(workspaceDir),
    setBy: setBy || 'agent',
    at: nowIso(),
    note: note || '',
  }
  writeAtomic(pointerPath(sessionId), JSON.stringify(doc, null, 2))
  return doc
}


export { pointerPath, readPointer, readRegistry, registerWorkspace, writePointer, writeRegistry }
