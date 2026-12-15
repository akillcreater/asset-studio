/**
 * 脚本阶段执行器（P3）：把"工作区脚本"当成流程里的一个阶段来跑。
 *
 * 契约（与 generate / layer-op 一致）：
 *   node|python <script> --workspace <dir> --task <id> --stage <id> --in <dir> --out <dir>
 *   stdout 末行：{ "ok": true, "outputs": [{ "path": "...", "role": "artifact" }], "blocked": false, "reason": "", "display": {...}, "metrics": {...} }
 *
 * 失败/阻塞语义：
 *   ok=false      → 抛错（脚本自身坏了）
 *   blocked=true  → 该段记 needs-fix；若模板里 blocking:true，导出被拒
 */
import fs from 'node:fs'
import path from 'node:path'

import { buildResultDoc, sha256File, writeResultJson } from '../core/artifacts.js'
import {
  addStageResult,
  commitWorkspace,
  nextResultId,
  readManifest,
  setStageStatus,
} from '../core/workspace.js'
import { runBinary, runNodeAsync } from './exec.js'
import { codedError } from './failure.js'

function resolveScriptPath(stage, workspaceDir) {
  const raw = String(stage.script || '')
  if (!raw) throw codedError('route-script-missing', '阶段 ' + stage.id + ' 没有配置 script')
  return path.isAbsolute(raw) ? raw : path.join(workspaceDir, raw)
}

function lastJson(text) {
  const line = String(text || '').trim().split(/\r?\n/).filter(Boolean).pop() || ''
  try { return JSON.parse(line) } catch (error) { return null }
}

/** 跑一次脚本阶段，写结果 + result.json，返回摘要。 */
export async function runScriptStage({ workspaceDir, task, stageId, cfg, preparedStage = null, signal = null }) {
  const currentStage = (task.stages || []).find((item) => item.id === String(stageId))
  if (!currentStage) throw codedError('input-stage-missing', '任务里没有这个阶段：' + stageId)
  if ((currentStage.kind || '') !== 'script') throw codedError('route-stage-not-script', '阶段 ' + stageId + ' 不是 script 类型（kind=' + (currentStage.kind || '?') + '）')
  const stage = preparedStage ? { ...currentStage, ...preparedStage } : currentStage

  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw codedError('workspace-invalid', '不是工作区：' + workspaceDir)

  const scriptPath = resolveScriptPath(stage, workspaceDir)
  if (!fs.existsSync(scriptPath)) throw codedError('route-script-missing', '脚本不存在：' + scriptPath)

  const resultId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, stage.id, resultId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })

  // 输入：layers 段当前层栈（若有），否则任务参考图目录
  const inDir = path.join(workspaceDir, 'tasks', task.id)
  const args = [
    '--workspace', workspaceDir,
    '--task', task.id,
    '--stage', stage.id,
    '--in', inDir,
    '--out', outDir,
    '--params', JSON.stringify(stage.params || {}),
  ]

  const isPython = /\.py$/i.test(scriptPath)
  const res = isPython
    ? await runBinary(cfg.python, [scriptPath, ...args], { timeoutMs: 10 * 60 * 1000, ...(signal ? { signal } : {}) })
    : await runNodeAsync([scriptPath, ...args], { timeoutMs: 10 * 60 * 1000, ...(signal ? { signal } : {}) })
  const stdout = isPython ? res.stdout : res.stdout
  const status = isPython ? (res.ok ? 0 : 1) : res.status
  const stderr = isPython ? res.stderr : res.stderr
  const parsed = isPython ? res.parsed : lastJson(stdout)

  if (status !== 0 || !parsed || parsed.ok !== true) {
    const detail = (parsed && parsed.error) || stderr || stdout || '无输出'
    const timedOut = res.errorCode === 'ETIMEDOUT' || /timed out|timeout/i.test(String(res.error || ''))
    throw codedError(timedOut ? 'timeout-script-stage' : 'engine-script-stage-failed', '脚本阶段失败（' + stage.id + '）：' + String(detail).slice(0, 300), { retryable: true })
  }

  const outputs = (Array.isArray(parsed.outputs) ? parsed.outputs : []).map((item) => {
    // 脚本可能返回工作区相对路径（tasks/…）或输出目录内文件名
    const rel = String(item.path || '')
    const abs = path.isAbsolute(rel)
      ? rel
      : (rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(outDir, rel))
    return {
      path: path.relative(workspaceDir, abs).split(path.sep).join('/'),
      sha256: sha256File(abs),
      role: String(item.role || 'artifact'),
    }
  })
  const blocked = parsed.blocked === true
  const blockReason = String(parsed.reason || parsed.blockedReason || '')

  const doc = buildResultDoc({
    stage: stage.id, resultId, kind: 'script', op: String(stage.script || ''),
    status: blocked ? 'blocked' : 'ok',
    inputs: [],
    outputs,
    params: stage.params || {},
    metrics: parsed.metrics && typeof parsed.metrics === 'object' ? parsed.metrics : undefined,
    display: parsed.display && typeof parsed.display === 'object' ? parsed.display : undefined,
    blockedReason: blocked ? (blockReason || '脚本判定未通过') : '',
  })
  writeResultJson(outDir, doc)

  addStageResult(workspaceDir, task.id, stage.id, {
    id: resultId,
    createdBy: 'agent',
    status: blocked ? 'blocked' : 'done',
    kind: 'script',
    dir: relDir,
    params: stage.params || {},
    display: doc.display,
    metrics: doc.metrics,
    blockedReason: doc.blockedReason,
    files: outputs.map((item) => ({ path: item.path, bytes: fs.statSync(path.join(workspaceDir, item.path)).size })),
  })
  setStageStatus(workspaceDir, task.id, stage.id, blocked ? 'needs-fix' : 'done')
  const commit = await commitWorkspace(workspaceDir, 'stage ' + task.id + ' ' + stage.id + ' ' + resultId + (blocked ? ' (blocked)' : ''))
  return {
    resultId, stageId: stage.id, blocked, blockReason,
    outputs, display: doc.display || null,
    commit: commit.ok ? '已提交' : commit.message,
  }
}

/** 该任务是否有"阻塞型脚本阶段"未通过（导出前置用）。 */
export function blockingStagesOf(task) {
  const stages = task.stages || []
  const blocking = stages.filter((stage) => (stage.kind || '') === 'script' && stage.blocking === true)
  const failed = []
  for (const stage of blocking) {
    const list = stage.results || []
    const last = list.length ? list[list.length - 1] : null
    if (last && last.status === 'blocked') failed.push({ id: stage.id, reason: String(last.blockedReason || '脚本判定未通过'), resultId: last.id })
  }
  return { blocking, failed }
}
