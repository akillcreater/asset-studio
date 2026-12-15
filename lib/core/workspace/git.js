/**
 * workspace/git —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { readManifest } from './manifest.js'

/** 找 git 可执行文件（PATH 优先，退回本机已验证路径）。 */
function gitBin() {
  const candidates = [process.env.ASSET_STUDIO_GIT || 'git']
  for (const candidate of candidates) {
    if (candidate === 'git') return 'git'
  }
  return candidates[1]
}


/** 跑一次 git，返回 {ok, stdout, stderr}。 */
function git(cwd, args, timeoutMs = 30_000) {
  return new Promise((resolve) => {
    // GIT_OPTIONAL_LOCKS=0：status/diff 这类只读操作不去抢 index.lock，避免和提交撞车
    execFile(gitBin(), args, { cwd, timeout: timeoutMs, windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim(), error: err ? String(err.message || err) : null })
    })
  })
}


/** 目标目录是否已在别的 git 仓库里（避免嵌套仓库）。 */
async function gitTopLevel(dir) {
  const r = await git(dir, ['rev-parse', '--show-toplevel'])
  return r.ok ? r.stdout.replace(/\\/g, '/') : ''
}


/**
 * 把一个工作区的改动提交成一次 commit（关键动作后调用）。
 * 工作树不干净是可预期的（用户可能正在改），所以只 add 已知路径，不做 reset。
 * @returns {{ok:boolean, message:string}}
 */
async function commitWorkspace(workspaceDir, message, paths = ['.']) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null || !manifest.git || manifest.git.enabled !== true) {
    return { ok: false, message: '工作区未启用 git' }
  }
  const add = await git(workspaceDir, ['add', '--', ...paths])
  if (!add.ok) return { ok: false, message: `add 失败：${add.stderr || add.error}` }
  const status = await git(workspaceDir, ['status', '--porcelain'])
  if (status.ok && status.stdout === '') return { ok: true, message: '没有改动，跳过提交' }
  const commit = await git(workspaceDir, ['commit', '-m', message])
  if (!commit.ok) return { ok: false, message: `commit 失败：${commit.stderr || commit.error}` }
  const head = await git(workspaceDir, ['rev-parse', '--short', 'HEAD'])
  return { ok: true, message: '已提交', hash: head.ok ? head.stdout.trim() : '' }
}


/** 外部编辑器的打开记录（谁、用什么、什么时候）。 */
function readOpenLog(workspaceDir) {
  try { return JSON.parse(fs.readFileSync(path.join(workspaceDir, '.assetstudio', 'open-log.json'), 'utf8')) } catch { return [] }
}


/** 当前工作区有哪些未提交改动（外部编辑器改过的文件也在这里）。 */
async function workspaceStatus(workspaceDir) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null || !manifest.git || manifest.git.enabled !== true) {
    return { ok: true, git: false, count: 0, files: [] }
  }
  const status = await git(workspaceDir, ['status', '--porcelain'])
  if (!status.ok) return { ok: false, git: true, count: 0, files: [], error: status.stderr || status.error }
  const files = status.stdout.split(/\r?\n/).filter((line) => line.trim() !== '')
  return { ok: true, git: true, count: files.length, files }
}

/* ---------------- 清单 ---------------- */


const GITATTRIBUTES = [
  '# 大文件走 LFS（必须在首次 add 前就位）',
  '*.png filter=lfs diff=lfs merge=lfs -text',
  '*.jpg filter=lfs diff=lfs merge=lfs -text',
  '*.jpeg filter=lfs diff=lfs merge=lfs -text',
  '*.psd filter=lfs diff=lfs merge=lfs -text',
  '*.tga filter=lfs diff=lfs merge=lfs -text',
  '',
].join('\n')


const GITIGNORE = [
  '# Harness 侧缓存与临时文件，不属于交付物',
  '.assetstudio/backups/',
  '.assetstudio/jobs/',
  '# 工作台是过程层，整棵目录不进 git（独立 pipeline repo 由用户/智能体自行决定）',
  'workbench/',
  '*.tmp-*',
  'Thumbs.db',
  '.DS_Store',
  '',
].join('\n')


export { GITATTRIBUTES, GITIGNORE, commitWorkspace, git, gitBin, gitTopLevel, readOpenLog, workspaceStatus }
