/**
 * split 任务执行（J2）：同步 task_run 与异步 job runner 共用这一份实现。
 * 输入池选择/校验在这里；同步路径在结果目录做输入快照，异步路径使用入队时的 job 输入快照。
 */
import fs from 'node:fs'
import path from 'node:path'

import { addStageResult, commitWorkspace, getTask, nextResultId, readManifest, setStageStatus } from '../core/workspace.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import { sha256File, snapshotOriginal } from '../core/artifacts.js'
import { acquireLock } from '../core/lock.js'
import { getConfig } from '../core/store.js'
import { route } from '../core/capabilities.js'
import { trimLayerFile } from './trim.js'
import { runScript } from './exec.js'
import { codedError } from './failure.js'
import { beginComfyLease, capabilityNeedsComfy, endComfyLease } from '../ops/comfy-lifecycle.js'

/** 选输入池里的那张图；显式 inputId 优先，否则最近一张，最后回落 reference。 */
export function pickSplitInput(workspaceDir, task, inputId = '') {
  const inputsLive = (task.inputs || []).filter((item) => !item.removedAt)
  const pickedInput = inputId
    ? inputsLive.find((item) => item.id === String(inputId)) || null
    : (inputsLive.slice(-1)[0] || null)
  if (inputId && !pickedInput) throw codedError('input-not-found', '输入池里没有这个输入：' + inputId)
  const inputRel = (pickedInput && pickedInput.path) || (task.reference && task.reference.path) || ''
  if (inputRel === '') {
    throw codedError('input-missing', `任务 ${task.id} 没有可用的输入图：task_create 带 referenceImage，或 task_input add 加一张`)
  }
  const refAbs = path.join(workspaceDir, inputRel)
  if (!fs.existsSync(refAbs)) throw codedError('input-file-missing', `拆层输入文件不在工作区里：${inputRel}`)
  return {
    input: pickedInput || { id: 'reference', path: inputRel, assetId: '', assetVersion: null, sha256: '' },
    inputRel,
    inputId: pickedInput ? pickedInput.id : '',
  }
}

export async function runSplitTask({ workspaceDir, taskId, inputId = '', inputRel = '', args = {}, signal = null, preparedInputs = null, log = null }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw codedError('workspace-invalid', `不是工作区：${workspaceDir}`)
  const task = getTask(workspaceDir, String(taskId))
  const previousLayerStatus = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).status || 'pending'
  const cfg = getConfig()
  const usePrepared = Array.isArray(preparedInputs) && preparedInputs.length > 0
  let picked = null
  if (!usePrepared) picked = pickSplitInput(workspaceDir, task, inputId)

  const resultId = nextResultId(manifest)
  const snapshotInputs = usePrepared
    ? preparedInputs
    : snapshotRoundInputs(workspaceDir, task.id, resultId, [picked.input])
  const sourceAbs = snapshotInputs[0]
    ? (snapshotInputs[0].abs || path.join(workspaceDir, String(snapshotInputs[0].snapshot || '')))
    : ''
  if (!sourceAbs || !fs.existsSync(sourceAbs)) throw codedError('input-snapshot-missing', '拆层输入快照不存在：' + String(sourceAbs || ''))
  const inputLabel = inputRel || (snapshotInputs[0] && snapshotInputs[0].snapshot) || ''
  const inputIdValue = inputId || (snapshotInputs[0] && snapshotInputs[0].inputId !== 'reference' ? snapshotInputs[0].inputId : '')
  const inputSha256 = (snapshotInputs[0] && snapshotInputs[0].sha256) || ''

  const relDir = path.posix.join('tasks', task.id, 'layers', resultId)
  const outDir = path.join(workspaceDir, relDir)
  const splitRoute = route(cfg, workspaceDir, 'split', { file: 'qwen_layers.py' })
  if (splitRoute.mode === 'unregistered') throw codedError('route-unregistered', '工作区没有登记 split 路线：' + String(splitRoute.error || '') + '（用 assets_capability 登记）')
  const splitScript = { path: splitRoute.script, source: splitRoute.mode, file: path.basename(splitRoute.script) }
  const argv = [splitScript.path, sourceAbs, '--json', '--out', outDir, '--name', `${task.id}-${resultId}`]
  argv.push('--layers', String(args.layers ?? cfg.layers))
  argv.push('--steps', String(args.steps ?? cfg.steps))
  argv.push('--max-side', String(args.max_side ?? cfg.maxSide))
  if (cfg.modelUnet) argv.push('--unet', String(cfg.modelUnet))
  if (cfg.modelClip) argv.push('--clip', String(cfg.modelClip))
  if (cfg.modelVae) argv.push('--vae', String(cfg.modelVae))
  if (typeof args.seed === 'number') argv.push('--seed', String(args.seed))
  if (args.prompt) argv.push('--prompt', String(args.prompt))

  let comfyLease = null
  if (capabilityNeedsComfy({ cfg, capability: 'split', mode: splitRoute.mode, decl: splitRoute.decl || null })) {
    try { comfyLease = await beginComfyLease({ cfg, label: 'split ' + task.id }) }
    catch (error) {
      throw codedError('comfy-start-failed', 'ComfyUI 未就绪，自动启动失败：' + String((error && error.message) || error).slice(0, 400), { retryable: true })
    }
  }
  const runLock = acquireLock(workspaceDir, task.id + '-run', { label: '这个任务的拆层', by: 'agent' })
  try { setStageStatus(workspaceDir, task.id, 'layers', 'running', { startedAt: new Date().toISOString(), pid: process.pid }) } catch { /* 状态写不进去不影响执行 */ }
  if (typeof log === 'function') log(`split start ${task.id}/${resultId} input=${sourceAbs}`)
  let res
  const aborted = () => Boolean(signal && signal.aborted)
  try {
    res = await runScript(cfg.python, argv, { timeoutMs: 45 * 60 * 1000, ...(signal ? { signal } : {}) })
  } catch (failure) {
    try { setStageStatus(workspaceDir, task.id, 'layers', aborted() ? previousLayerStatus : 'needs-fix', { finishedAt: new Date().toISOString(), lastError: String((failure && failure.message) || failure).slice(0, 300) }) } catch { /* 忽略 */ }
    if (aborted()) throw codedError('cancelled-aborted', '拆层 job 已取消')
    throw failure
  } finally {
    if (comfyLease) await endComfyLease(comfyLease, { cfg })
    runLock.release()
  }
  if (aborted()) {
    try { setStageStatus(workspaceDir, task.id, 'layers', previousLayerStatus, { finishedAt: new Date().toISOString() }) } catch { /* 忽略 */ }
    throw codedError('cancelled-aborted', '拆层 job 已取消')
  }
  if (!res.ok || !res.parsed) {
    const detail = (res.parsed && res.parsed.error) || res.stderr || res.error || '无输出'
    try { setStageStatus(workspaceDir, task.id, 'layers', 'needs-fix', { finishedAt: new Date().toISOString(), lastError: String(detail).slice(0, 300) }) } catch { /* 忽略 */ }
    const timedOut = res.errorCode === 'ETIMEDOUT' || /timed out|timeout/i.test(String(res.error || ''))
    throw codedError(timedOut ? 'timeout-split' : 'engine-split-failed', `拆层失败：${String(detail).slice(0, 500)}`, { retryable: true })
  }
  const p = res.parsed
  const layers = (p.layer_stats || []).map((stat, index) => ({
    index,
    alpha_min: stat.alpha_min,
    alpha_max: stat.alpha_max,
    path: path.posix.join(relDir, stat.file || `layer_${String(index).padStart(2, '0')}.png`),
  }))
  for (const layer of layers) {
    const abs = path.join(workspaceDir, layer.path)
    const trimmed = await trimLayerFile({ cfg, workspaceDir, absPath: abs, pad: 1 })
    if (trimmed.ok) {
      layer.trim = trimmed.trim
      layer.width = trimmed.size.w
      layer.height = trimmed.size.h
    }
  }
  const artifacts = []
  const walkArtifacts = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) walkArtifacts(abs)
      else artifacts.push({ path: path.relative(workspaceDir, abs).replace(/\\/g, '/'), bytes: fs.statSync(abs).size })
    }
  }
  if (fs.existsSync(outDir)) walkArtifacts(outDir)
  for (const layer of layers) snapshotOriginal(outDir, path.join(workspaceDir, layer.path))
  const added = addStageResult(workspaceDir, task.id, 'layers', {
    id: resultId,
    createdBy: 'agent',
    status: 'done',
    dir: relDir,
    inputs: snapshotInputs,
    params: {
      layers: p.layers, steps: p.steps, maxSide: p.render_size, seed: p.seed, prompt: p.prompt || '',
      input: inputLabel, inputId: inputIdValue, inputSha256,
      script: splitScript.file, scriptSource: splitScript.source, scriptSha256: sha256File(splitScript.path),
    },
    engine: p.engine || '',
    layers,
    reconstruction: p.reconstruction || {},
    elapsedMs: Math.round((p.elapsed_s || 0) * 1000),
    artifacts,
    review: { status: 'pending', selected: [], note: '', decidedBy: '', at: '' },
  })
  const commit = await commitWorkspace(workspaceDir, `layers ${task.id} ${resultId}`)
  if (typeof log === 'function') log(`split done ${task.id}/${resultId}`)
  return {
    taskId: task.id,
    resultId,
    dir: relDir,
    layerCount: layers.length,
    artifactCount: artifacts.length,
    bytes: artifacts.reduce((sum, item) => sum + item.bytes, 0),
    elapsedMs: Math.round((p.elapsed_s || 0) * 1000),
    reconstruction: p.reconstruction || {},
    revision: added.revision,
    commit: commit.ok ? '已提交' : commit.message,
  }
}

export async function runSplitJob({ workspaceDir, job, appendLog, signal = null }) {
  if (!job || !Array.isArray(job.inputs) || job.inputs.length === 0) throw codedError('input-snapshot-missing', '拆层 job 没有输入快照')
  const params = job.params && typeof job.params === 'object' ? job.params : {}
  return runSplitTask({
    workspaceDir,
    taskId: job.taskId,
    inputId: params.inputId || '',
    inputRel: params.input || '',
    args: params,
    preparedInputs: job.inputs,
    log: appendLog,
    signal,
  })
}
