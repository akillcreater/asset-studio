/**
 * Git 状态快照（服务端）：把 `git status --porcelain` 解析成结构化文件清单，
 * 附 mtimeMs/size，供客户端做"内容变了但 dirty 集合没变"的检测。
 *
 * 单独成文件是为了让解析逻辑可单测（不依赖 session / HTTP）。
 */
import fs from 'node:fs'
import path from 'node:path'

/**
 * @param {string} text `git status --porcelain` 输出
 * @returns {{path:string, code:string}[]}
 */
export function parsePorcelain(text) {
  const out = []
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (raw.trim() === '') continue
    const code = raw.slice(0, 2)
    let file = raw.slice(3).trim()
    // 重命名：`R  old -> new`，取新路径
    if (file.includes(' -> ')) file = file.split(' -> ').pop().trim()
    // git 会对含空格/中文的路径加引号
    if (file.startsWith('"') && file.endsWith('"')) file = file.slice(1, -1)
    if (file === '') continue
    out.push({ path: file, code })
  }
  return out
}

/**
 * @param {string} workspaceDir
 * @param {{path:string, code:string}} file
 */
export function statOf(workspaceDir, file) {
  try {
    const stat = fs.statSync(path.join(workspaceDir, file.path))
    return { mtimeMs: Math.round(stat.mtimeMs), size: stat.size }
  } catch (error) {
    return { mtimeMs: 0, size: 0 }
  }
}

/**
 * @param {string} workspaceDir
 * @param {string} statusText
 * @param {string} head
 * @param {number|string|null} revision
 */
export function buildGitState(workspaceDir, statusText, head, revision) {
  const files = parsePorcelain(statusText).map((file) => ({ ...file, ...statOf(workspaceDir, file) }))
  return {
    ok: true,
    git: true,
    head: String(head || ''),
    revision: revision === null || revision === undefined ? null : revision,
    dirty: files.length > 0,
    count: files.length,
    files,
  }
}
