/**
 * 交接上下文（handoff context）：给人/智能体一份"这块在哪、是什么"的事实包。
 *
 * 设计取舍：不在前端写死"要执行什么动作"——能力是工作区动态注册的，
 * 交接只负责**定位与事实**，需求由用户在聊天里写，智能体自己选工具/能力。
 *
 * ref 格式：`<taskId>/<round>#<index>[,<index>...]` 或 `<taskId>/<inputId>`
 * 返回里 targets[].ref 是稳定引用；path/abs/sha256 用于核对。
 */
import fs from 'node:fs'
import path from 'node:path'

import { imageSizeFile, sha256File } from '../core/artifacts.js'
import { BUILTIN_CAPABILITIES, readRouting, route } from '../core/capabilities.js'
import { workbenchPaths } from '../core/workspace/workbench.js'
import { spriteSpecOf } from '../core/sprite-assets.js'
import { deliverableState } from './deliverables.js'
import { spriteFrameHistorySummary, spriteSubject } from './sprite-deliverable.js'
import { spritePendingEdits } from './sprite-frame-edit.js'
import { openJobs } from './job-ledger.js'

function layerOf(task, round, index) {
  const stage = (task.stages || []).find((item) => item.id === 'layers')
  const result = ((stage && stage.results) || []).find((item) => item.id === round)
  if (!result) throw new Error('没有这一轮：' + round)
  const layer = (result.layers || []).find((item) => Number(item.index) === Number(index))
  if (!layer) throw new Error(round + ' 没有第 ' + index + ' 层')
  return { result, layer }
}

function absOf(workspaceDir, rel) {
  const raw = String(rel || '')
  if (raw === '') return ''
  return path.isAbsolute(raw) ? raw : path.join(workspaceDir, raw)
}

function lastDecisionForLayer(task, round, index) {
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  for (let i = decisions.length - 1; i >= 0; i -= 1) {
    const decision = decisions[i] || {}
    const snapshot = Array.isArray(decision.snapshot) ? decision.snapshot : []
    const hit = snapshot.find((item) => item && item.resultId === round && Number(item.index) === Number(index))
    if (hit) return { id: String(decision.id || ''), sha256: String(hit.sha256 || '') }
  }
  return null
}

function targetOfLayer({ workspaceDir, task, round, index }) {
  const { result, layer } = layerOf(task, round, index)
  const abs = absOf(workspaceDir, layer.path)
  const exists = abs !== '' && fs.existsSync(abs)
  const diskSha = exists ? sha256File(abs) : ''
  const size = exists ? imageSizeFile(abs) : null
  const keep = (task.keeps || []).find((item) => item.resultId === result.id && Number(item.index) === Number(index))
  const signed = lastDecisionForLayer(task, result.id, index)
  return {
    ref: task.id + '/' + result.id + '#' + Number(index),
    kind: 'layer',
    round: result.id,
    index: Number(index),
    op: String(result.op || result.kind || ''),
    path: String(layer.path || ''),
    abs,
    sha256: diskSha || String(layer.sha256 || ''),
    layerSha256: String(layer.sha256 || ''),
    size: size || (layer.width && layer.height ? { w: layer.width, h: layer.height } : null),
    trim: layer.trim || null,
    name: String((keep && keep.name) || layer.name || ''),
    group: String((keep && keep.group) || layer.group || ''),
    signedSha256: signed ? signed.sha256 : '',
    signedDecisionId: signed ? signed.id : '',
    signedMatchesDisk: signed && diskSha ? signed.sha256 === diskSha : null,
    sources: result.sources || [],
    exists,
  }
}

function targetOfInput({ workspaceDir, task, inputId }) {
  const hit = (task.inputs || []).find((item) => item.id === inputId && !item.removedAt)
  if (!hit) throw new Error('输入池里没有这个输入：' + inputId)
  const abs = absOf(workspaceDir, hit.path)
  const exists = abs !== '' && fs.existsSync(abs)
  return {
    ref: task.id + '/' + hit.id,
    kind: 'input',
    inputId: hit.id,
    path: String(hit.path || ''),
    abs,
    sha256: exists ? sha256File(abs) : String(hit.sha256 || ''),
    size: exists ? imageSizeFile(abs) : null,
    name: String(hit.name || ''),
    role: String(hit.role || ''),
    exists,
  }
}

function parseRef(task, raw) {
  const text = String(raw || '').trim()
  if (text === '') return []
  if (/^in-[a-z0-9-]+$/i.test(text)) return [{ kind: 'input', inputId: text }]
  const match = text.match(/^(sr-\d+)#(\d+(?:,\d+)*)$/)
  if (!match) throw new Error('ref 格式不对：' + text + '（应为 sr-0001#0 或 sr-0001#0,1,3 或 in-1）')
  return match[2].split(',').map((index) => ({ kind: 'layer', round: match[1], index: Number(index) }))
}

/** 能力清单：内置 + 工作区注册（含 paramsHint，智能体据此传参）。 */
export function capabilitySummary(workspaceDir, options = {}) {
  const { routing } = readRouting(workspaceDir)
  const out = []
  for (const name of BUILTIN_CAPABILITIES) {
    const entry = routing[name] || {}
    out.push({ name, kind: 'builtin', use: String(entry.use || 'plugin-default'), label: String(entry.label || name) })
  }
  const registered = Object.entries(routing).filter(([name]) => !BUILTIN_CAPABILITIES.includes(name)).sort(([a], [b]) => a.localeCompare(b))
  for (const [name, entry] of registered) {
    const resolved = entry && String(entry.use || '').startsWith('global:') ? route({}, workspaceDir, name, {}, options) : null
    const detail = (resolved && resolved.decl) || entry || {}
    const missing = resolved && resolved.mode === 'unregistered' ? String(resolved.error || '') : ''
    out.push({
      name, kind: 'registered', scope: resolved && resolved.mode === 'global' ? 'global' : 'workspace',
      capabilityKind: String(detail.kind || 'layer-op'),
      label: String(detail.label || name),
      input: String(detail.input || ((detail.kind && detail.kind !== 'layer-op') ? '' : 'layer')),
      script: String(detail.script || ''),
      scriptName: String(detail.script || '').split(/[\\/]/).pop() || '',
      params: Object.keys(detail.paramsHint || {}),
      ...(detail.paramsHint ? { paramsHint: detail.paramsHint } : {}),
      ...(detail.kind && detail.kind !== 'layer-op' ? { contractVersion: Number(detail.contractVersion) || 1 } : {}),
      ...(resolved && resolved.mode === 'global' ? { globalRef: entry.use, globalVersion: resolved.global.version } : {}),
      ...(missing ? { error: missing } : {}),
    })
  }
  return out
}

/**
 * @param {{workspaceDir:string, task:object, refs?:string[], includeCapabilities?:boolean}} input
 */
export function buildTaskContext({ workspaceDir, task, refs = [], includeCapabilities = true, capabilityDetails = false, sessionId = '' }) {
  const wanted = Array.isArray(refs) ? refs : (refs ? [refs] : [])
  const audioTask = task && task.deliverableKind === 'audio'
  const targets = []
  if (wanted.length === 0) {
    // 没给 refs：默认取「保留清单」（任务级交接）
    if (!audioTask) for (const keep of task.keeps || []) {
      targets.push(targetOfLayer({ workspaceDir, task, round: keep.resultId, index: keep.index }))
    }
  } else {
    if (audioTask) throw new Error('音频任务的轮次/多音频请用 audio_get({taskId,detail:"round"/"item"}) 读；task_context 的 refs 只支持图层/输入池')
    for (const raw of wanted) {
      for (const parsed of parseRef(task, raw)) {
        targets.push(parsed.kind === 'input'
          ? targetOfInput({ workspaceDir, task, inputId: parsed.inputId })
          : targetOfLayer({ workspaceDir, task, round: parsed.round, index: parsed.index }))
      }
    }
  }

  const confirm = deliverableState(task, workspaceDir)
  const sprite = task.deliverableKind === 'sprite' ? spriteSubject(workspaceDir, task.spriteAssetId) : null
  const scene = task.deliverableKind === 'scene' ? (confirm.scene || {}) : null
  const audio = audioTask ? (confirm.audio || {}) : null
  const pendingEdits = sprite
    ? spritePendingEdits(workspaceDir, task).map((row) => ({
      frameIndex: row.frameIndex, state: row.state, baseVersion: row.baseVersion,
    }))
    : []
  const frameHistory = sprite ? spriteFrameHistorySummary(task, workspaceDir) : null
  const capabilities = includeCapabilities ? capabilitySummary(workspaceDir) : []
  const compactCapabilities = capabilities.map((entry) => ({
    name: entry.name, kind: entry.kind,
    ...(entry.capabilityKind && entry.capabilityKind !== 'layer-op' ? { capabilityKind: entry.capabilityKind } : {}),
    ...(entry.label && entry.label !== entry.name ? { label: entry.label } : {}),
    ...(entry.input ? { input: entry.input } : {}),
    ...(entry.scope ? { scope: entry.scope } : {}),
    ...(entry.error ? { error: entry.error } : {}),
  }))
  return {
    kind: 'asset-studio/handoff',
    v: 1,
    workspace: workspaceDir,
    task: {
      id: task.id,
      title: task.title,
      canvas: task.canvas || null,
      keeps: (task.keeps || []).length,
      confirmed: confirm.confirmed,
    },
    targets,
    keeps: (task.keeps || []).map((keep) => ({
      ref: task.id + '/' + keep.resultId + '#' + keep.index,
      bbox: keep.bbox || null,
      name: keep.name || '',
      group: keep.group || '',
    })),
    inputs: (task.inputs || []).filter((item) => !item.removedAt).map((item) => ({
      ref: task.id + '/' + item.id, inputId: item.id, name: item.name || '', path: item.path || '',
    })),
    confirm: { digest: confirm.digest, confirmed: confirm.confirmed },
    deliverable: sprite
      ? {
        kind: 'sprite', assetId: sprite.asset.id,
        spriteVersion: Number(sprite.version.version), spriteDigest: String(sprite.version.digest || ''),
        spec: spriteSpecOf(sprite.version),
        derivedFrom: sprite.asset.derivedFrom || null,
        versionRule: 'same-spec-content-only',
        pendingCount: pendingEdits.length, pendingEdits, frameHistory,
      }
      : scene
        ? { kind: 'scene', ...scene }
      : audio
        ? { kind: 'audio', ...audio }
      : { kind: task.deliverableKind || 'layer-stack' },
    jobs: openJobs(workspaceDir, { taskId: task.id }),
    ...(includeCapabilities ? { capabilities: capabilityDetails ? capabilities : compactCapabilities } : {}),
    ...(sessionId ? { workbench: workbenchPaths(workspaceDir, sessionId) } : {}),
  }
}
