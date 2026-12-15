/**
 * Job 运行时存储（J0 路径约定 → J1 账本读写）。
 *
 * 记录属于工作区运行时状态，放在 .assetstudio/jobs/，不进任务 manifest，
 * 也不提交 git；任务产物仍按现有确认/导出/交付流程提交。
 */
import fs from 'node:fs'
import path from 'node:path'

export const JOB_DIR_REL = '.assetstudio/jobs'
export const JOB_ID_RE = /^job-\d{4,}$/

export function isJobId(value) {
  return typeof value === 'string' && JOB_ID_RE.test(value)
}

export function jobsDir(workspaceDir) {
  return path.join(String(workspaceDir || ''), '.assetstudio', 'jobs')
}

function checkedId(jobId) {
  if (!isJobId(jobId)) throw new Error('不合法的 job id：' + String(jobId || ''))
  return jobId
}

export function jobRecordPath(workspaceDir, jobId) {
  return path.join(jobsDir(workspaceDir), checkedId(jobId) + '.json')
}

export function jobLogPath(workspaceDir, jobId) {
  return path.join(jobsDir(workspaceDir), checkedId(jobId) + '.log')
}

export function jobRecordRel(jobId) {
  return '.assetstudio/jobs/' + checkedId(jobId) + '.json'
}

/** 已有工作区的 .gitignore 补上运行时目录；没有 .gitignore 的工作区不新建。 */
export function ensureJobsIgnored(workspaceDir) {
  const file = path.join(String(workspaceDir || ''), '.gitignore')
  if (!fs.existsSync(file)) return false
  const text = fs.readFileSync(file, 'utf8')
  if (text.split(/\r?\n/).some((line) => line.trim() === '.assetstudio/jobs/' || line.trim() === '.assetstudio/jobs')) return false
  const next = text === '' ? '.assetstudio/jobs/\n' : text.replace(/\s*$/, '') + '\n.assetstudio/jobs/\n'
  fs.writeFileSync(file, next, 'utf8')
  return true
}

export function ensureJobsDir(workspaceDir) {
  const dir = jobsDir(workspaceDir)
  fs.mkdirSync(dir, { recursive: true })
  ensureJobsIgnored(workspaceDir)
  return dir
}

export function nextJobId(workspaceDir) {
  let max = 0
  const dir = jobsDir(workspaceDir)
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir)) {
      const match = /^job-(\d+)\.json$/.exec(name)
      if (match) max = Math.max(max, Number(match[1]) || 0)
    }
  }
  return 'job-' + String(max + 1).padStart(4, '0')
}

export function readJobRecord(workspaceDir, jobId) {
  const file = jobRecordPath(workspaceDir, jobId)
  if (!fs.existsSync(file)) return null
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/** 读取目录里的全部 job 文件；坏 JSON 跳过，交给上层按有效记录处理。 */
export function listJobRecords(workspaceDir) {
  const dir = jobsDir(workspaceDir)
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const name of fs.readdirSync(dir)) {
    if (!/^job-\d{4,}\.json$/.test(name)) continue
    try {
      const record = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
      if (record && typeof record === 'object') out.push(record)
    } catch (error) { /* 坏记录不拖垮整个列表 */ }
  }
  return out
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp-' + process.pid + '-' + Math.random().toString(36).slice(2)
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
    fs.renameSync(tmp, file)
  } catch (error) {
    try { fs.unlinkSync(tmp) } catch (cleanupError) { /* 清理失败无妨 */ }
    throw error
  }
}

export function writeJobRecord(workspaceDir, record) {
  if (!record || typeof record !== 'object') throw new Error('job 记录必须是对象')
  ensureJobsDir(workspaceDir)
  const file = jobRecordPath(workspaceDir, record.id)
  writeJsonAtomic(file, record)
  return file
}

export function appendJobLog(workspaceDir, jobId, text) {
  ensureJobsDir(workspaceDir)
  const line = String(text === undefined || text === null ? '' : text)
  const file = jobLogPath(workspaceDir, jobId)
  fs.appendFileSync(file, line.endsWith('\n') ? line : line + '\n', 'utf8')
  return file
}
