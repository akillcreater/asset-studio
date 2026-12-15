/**
 * 工作台目录：工作区里的「过程层」（规约见 spec/15-workbench.md）。
 * 只负责路径与空目录/入口说明；工作台里的笔记、脚本、中间产物归智能体管理。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const WORKBENCH_DIR = 'workbench'

const WORKBENCH_README = [
  '# 工作台 · 过程层',
  '',
  '这里是智能体在工作区里的草稿/过程空间，不是正式事实源。',
  '正式任务状态、确认、导出、交付仍以 `.assetstudio/workspace.json` 与 `task_get / task_context` 为准。',
  '',
  '- `sessions/<sessionId>/`：本次会话的笔记、临时脚本与中间产物',
  '- `pipelines/<pipelineId>/`：跨会话继续跑的管线（脚本、pipeline.json、runs）',
  '- 整个 `workbench/` 默认不进工作区 git；是否给 pipeline 建独立 git 仓库由用户/智能体决定',
  '- 稳定脚本提升到 `scripts/` 并用 `assets_capability register` 注册；正式产物走 task_import / asset_import',
  '',
].join('\n')

/** sessionId 只能当目录名的一部分：安全字符直用，其余用稳定短哈希。 */
export function workbenchSessionKey(sessionId) {
  const raw = String(sessionId || '').trim()
  if (raw === '') return ''
  if (/^[A-Za-z0-9._-]{1,96}$/.test(raw) && raw !== '.' && raw !== '..') return raw
  return 'session-' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 20)
}

export function workbenchPaths(workspaceDir, sessionId = '') {
  const root = path.join(path.resolve(String(workspaceDir)), WORKBENCH_DIR)
  const sessionsDir = path.join(root, 'sessions')
  const out = { root, sessionsDir, pipelinesDir: path.join(root, 'pipelines'), relative: WORKBENCH_DIR }
  const sid = String(sessionId || '').trim()
  if (sid !== '') {
    const key = workbenchSessionKey(sid)
    out.sessionId = sid
    out.sessionKey = key
    out.sessionDir = path.join(sessionsDir, key)
    out.sessionRelative = path.posix.join('workbench', 'sessions', key)
  }
  return out
}

/**
 * 识别一个文件路径是否落在 workbench 下，返回结构化来源（供 task_import / asset_import 记录）。
 * 只做路径分类；不是白名单，不读取文件。
 */
export function describeWorkbenchPath(workspaceDir, filePath) {
  const ws = path.resolve(String(workspaceDir || ''))
  const abs = path.resolve(ws, String(filePath || ''))
  const wb = path.join(ws, WORKBENCH_DIR)
  const relWb = path.relative(wb, abs)
  if (relWb === '' || relWb.startsWith('..') || path.isAbsolute(relWb)) return null
  const rel = path.relative(ws, abs).split(path.sep).join('/')
  const parts = relWb.split(path.sep)
  if (parts[0] === 'sessions' && parts.length >= 2) return { kind: 'session', sessionKey: parts[1], relative: rel }
  if (parts[0] === 'pipelines' && parts.length >= 2) return { kind: 'pipeline', pipelineId: parts[1], relative: rel }
  return { kind: 'workbench', relative: rel }
}

/** 幂等：建目录与入口说明；不覆盖已有 README，不碰工作区清单。 */
export function ensureWorkbench(workspaceDir, sessionId = '') {
  const info = workbenchPaths(workspaceDir, sessionId)
  fs.mkdirSync(info.sessionsDir, { recursive: true })
  fs.mkdirSync(info.pipelinesDir, { recursive: true })
  if (sessionId !== '') fs.mkdirSync(info.sessionDir, { recursive: true })
  const readme = path.join(info.root, 'README.md')
  if (!fs.existsSync(readme)) {
    fs.writeFileSync(readme, WORKBENCH_README, 'utf8')
  } else {
    try {
      const old = fs.readFileSync(readme, 'utf8')
      const oldLine = '- `scratch/`、`runs/` 默认不提交 git'
      if (old.startsWith('# 工作台 · 过程层') && old.includes(oldLine)) {
        fs.writeFileSync(readme, old.replace(oldLine, '- 整个 `workbench/` 默认不进工作区 git；是否给 pipeline 建独立 git 仓库由用户/智能体决定'), 'utf8')
      }
    } catch (error) { /* 用户改过的 README 不覆盖 */ }
  }
  // 老工作区的 .gitignore 可能没有新规则；只补 `workbench/`，不覆盖用户已有规则。
  const ignoreFile = path.join(path.resolve(String(workspaceDir)), '.gitignore')
  if (fs.existsSync(ignoreFile)) {
    try {
      const old = fs.readFileSync(ignoreFile, 'utf8')
      const already = old.split(/\r?\n/).some((line) => line.trim() === 'workbench/')
      if (!already) {
        fs.appendFileSync(ignoreFile, (old.endsWith('\n') ? '' : '\n') + [
          '# Asset Studio workbench 过程层（整棵目录默认不入 git）',
          'workbench/',
          '',
        ].join('\n'), 'utf8')
      }
    } catch (error) { /* 老工作区 ignore 补不了不阻塞 */ }
  }
  return info
}
