/**
 * 通用能力执行器（D-022，v1：只支持产物为图层）。
 *
 * 工作区可以注册任意"加工图层"的能力；执行器负责：
 *   1. 按路线解析脚本（工作区注册的能力 → ./scripts/x.py）
 *   2. 用统一 ABI 调用：--in <源层> --out <目录> --params <json>
 *   3. 读末行 JSON { ok, outputs: [{ path }] }，登记成一个轮次（op = 能力名）
 *   4. 记溯源：源层 sha、脚本 sha、参数
 *
 * 护栏：
 *   - 非 layers 产物直接拒绝（不做第二套闭环，见 pm/plans/product-lines.md）
 *   - 产物路径必须在输出目录内（脚本不能往别处写）
 */
import fs from 'node:fs'
import path from 'node:path'

import { addStageResult, nextResultId, readManifest } from '../core/workspace.js'
import { imageSizeFile, layerAbsPath, sha256File } from '../core/artifacts.js'
import { resolvePlacement } from '../core/placement.js'
import { route } from '../core/capabilities.js'
import { getConfig } from '../core/store.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import { runBinary } from './exec.js'
import { codedError } from './failure.js'
import { beginComfyLease, capabilityNeedsComfy, endComfyLease } from '../ops/comfy-lifecycle.js'

/** 找运行时：.py 用解析到的 python，.mjs 用 node。 */
function runtimeFor(script, cfg) {
  if (!/\.py$/i.test(script)) return ''
  const py = String((cfg && cfg.python) || '').trim()
  return py
}

/**
 * 跑一个注册能力。
 * @returns {Promise<{ok:boolean, resultId?:string, layers?:object[], error?:string}>}
 */
export async function runCapability({ workspaceDir, task, capability, resultId = '', index = -1, params = {}, preparedInputs = null, sourceMeta = null, signal = null }) {
  const cfg = getConfig()
  const manifest = readManifest(workspaceDir)
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  const usePrepared = Array.isArray(preparedInputs) && preparedInputs.length > 0
  const round = rounds.find((row) => row.id === resultId)
  if (!usePrepared && !round) throw codedError('input-round-missing', '找不到这一轮：' + resultId)
  const layer = (round ? (round.layers || []) : []).find((row) => row.index === Number(index))
  if (!usePrepared && !layer) throw codedError('input-layer-missing', '找不到这一层：' + resultId + '#' + index)
  const sourceLayer = usePrepared ? (sourceMeta || {}) : layer

  const resolved = route(cfg, workspaceDir, capability)
  if (resolved.mode === 'unregistered') throw codedError('route-unregistered', '工作区没有注册这个能力：' + capability + '（用 assets_capability register）')
  const decl = resolved.decl || {}
  if (String(decl.kind || 'layer-op') !== 'layer-op') {
    const kind = String(decl.kind || '')
    const hint = kind === 'audio-pipeline'
      ? 'audio-pipeline 是工作区音频管线清单（供发现/说明），不通过 task_capability 的 layers 契约执行；请按它的 manifest / README 调用脚本'
      : kind === 'audio-op'
        ? 'audio-op 是音频任务的可执行算子：请在音频任务里用 audio_run 调用（不产出图层）'
        : '请用对应的 sprite-import / sprite-export 入口'
    throw codedError('route-kind-unsupported', capability + ' 是 ' + kind + ' 能力，不是图层算子；' + hint)
  }
  if (String(decl.outputType || 'layers') !== 'layers') {
    throw codedError('route-output-unsupported', '当前只支持产物为图层（outputType=layers）的能力；' + capability + ' 声明为 ' + decl.outputType)
  }
  const script = resolved.script
  if (!fs.existsSync(script)) throw codedError('route-script-missing', '脚本不在：' + script)

  const srcAbs = usePrepared ? '' : layerAbsPath(workspaceDir, round, layer)
  if (!usePrepared && !fs.existsSync(srcAbs)) throw codedError('input-source-missing', '源层文件不存在：' + srcAbs)

  const newId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'layers', newId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })

  const sourceSnapshot = usePrepared ? preparedInputs : snapshotRoundInputs(workspaceDir, task.id, newId, [{ id: resultId + '#' + index, path: srcAbs, assetId: '', assetVersion: null, sha256: sourceLayer.sha256 || '', role: 'source', name: resultId + '#' + index }])
  const inputAbs = sourceSnapshot[0] ? (sourceSnapshot[0].abs || path.join(workspaceDir, String(sourceSnapshot[0].snapshot || ''))) : srcAbs
  if (!inputAbs || !fs.existsSync(inputAbs)) throw codedError('input-snapshot-missing', '源层快照不存在：' + String(inputAbs || ''))
  const args = ['--in', inputAbs, '--out', outDir, '--params', JSON.stringify(params || {})]
  let comfyLease = null
  if (capabilityNeedsComfy({ cfg, capability, mode: resolved.mode, decl })) {
    try { comfyLease = await beginComfyLease({ cfg, label: capability + ' ' + task.id }) }
    catch (error) {
      throw codedError('comfy-start-failed', 'ComfyUI 未就绪，自动启动失败：' + String((error && error.message) || error).slice(0, 400), { retryable: true })
    }
  }
  let res
  try {
    res = await runBinary(runtimeFor(script, cfg) || cfg.python, [script, ...args], { timeoutMs: 15 * 60 * 1000, ...(signal ? { signal } : {}) })
  } finally {
    if (comfyLease) await endComfyLease(comfyLease, { cfg })
  }
  if (!res.ok || !res.parsed || res.parsed.ok !== true) {
    const detail = (res.parsed && res.parsed.error) || res.stderr || res.error || '无输出'
    const timedOut = res.errorCode === 'ETIMEDOUT' || /timed out|timeout/i.test(String(res.error || ''))
    throw codedError(timedOut ? 'timeout-capability' : 'engine-capability-failed', '能力执行失败（' + capability + '）：' + String(detail).slice(0, 300), { retryable: true })
  }

  const outputs = Array.isArray(res.parsed.outputs) ? res.parsed.outputs : []
  if (outputs.length === 0) throw codedError('engine-no-output', '能力没有产出任何文件：' + capability)

  const layers = []
  const files = []
  for (const [outIndex, item] of outputs.entries()) {
    const raw = String(item.path || '')
    const abs = path.isAbsolute(raw) ? raw : path.join(outDir, raw)
    const normalized = path.resolve(abs)
    if (!normalized.startsWith(path.resolve(outDir) + path.sep) && normalized !== path.resolve(outDir)) {
      throw codedError('engine-output-outside', '产物必须在输出目录内：' + raw)
    }
    if (!fs.existsSync(normalized)) throw codedError('engine-output-missing', '产物不存在：' + normalized)
    const rel = path.relative(outDir, normalized).split(path.sep).join('/')
    const relWs = path.relative(workspaceDir, normalized).split(path.sep).join('/')
    const bytes = fs.statSync(normalized).size
    const sha = sha256File(normalized)
    // 产物摆放：尺寸用真实像素（不拉伸）；位置优先继承源层（影子/干净底属于同一区域）
    const size = imageSizeFile(normalized)
    const canvas = (task && task.canvas) || { w: 0, h: 0 }
    const srcTrim = sourceLayer && sourceLayer.trim && sourceLayer.trim.w && sourceLayer.trim.h ? sourceLayer.trim : null
    const srcW = sourceLayer && Number(sourceLayer.width) > 0 ? Number(sourceLayer.width) : 0
    const srcH = sourceLayer && Number(sourceLayer.height) > 0 ? Number(sourceLayer.height) : 0
    // 摆放：脚本声明 > 继承源层 > (0,0)；宽高恒取真图（core/placement 唯一实现）
    const trim = size
      ? resolvePlacement({
        natural: size,
        declared: item && item.placement ? item.placement : null,
        sourceTrim: srcTrim,
        sourceSize: srcW > 0 && srcH > 0 ? { w: srcW, h: srcH } : null,
      })
      : null
    layers.push({
      index: outIndex, path: relWs, bytes, sha256: sha,
      ...(size ? { width: size.w, height: size.h } : {}),
      ...(trim ? { trim } : {}),
    })
    files.push({ path: path.relative(workspaceDir, normalized).split(path.sep).join('/'), bytes })
  }

  const scriptSha = sha256File(script)
  const display = {
    title: (decl.label || capability) + ' ' + layers.length + ' 项',
    rows: [
      { label: '来源', value: resultId + '#' + index },
      { label: '脚本', value: path.basename(script) + ' · ' + scriptSha.slice(0, 8) },
      { label: '参数', value: Object.keys(params || {}).length ? JSON.stringify(params) : '（空）' },
    ],
  }

  addStageResult(workspaceDir, task.id, 'layers', {
    id: newId,
    createdBy: 'user',
    status: 'done',
    kind: 'derive',
    op: capability,
    dir: relDir,
    inputs: sourceSnapshot,
  sources: [{ resultId, index: Number(index), sha256: sourceLayer.sha256 || '' }],
    params: {
      capability,
      script: path.basename(script),
      scriptSha256: scriptSha,
      source: resultId + '#' + index,
      params: params || {},
    },
    layers,
    files,
    display,
  })

  return { ok: true, resultId: newId, layers, display }
}
