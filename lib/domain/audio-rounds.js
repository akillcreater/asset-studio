/**
 * 音频任务轮次（B-72 / 2A）：轮次 + 多音频的通用底层。
 *
 * 不定义“句子 / take / gap”：每轮只是多条音频的集合，name/label/group/meta 由智能体或脚本自定。
 * 两种入口：
 *   - importAudioRound：把已有 wav 文件导入成一轮（audio_import）
 *   - runAudioCapability：调用智能体注册的 audio-op 脚本产出一轮多音频（audio_run）
 */
import fs from 'node:fs'
import path from 'node:path'

import { sha256File } from '../core/artifacts.js'
import { isAudioFile, probeAudioFile } from '../core/audio-assets.js'
import { route } from '../core/capabilities.js'
import { getConfig } from '../core/store.js'
import { addStageResult, commitWorkspace, getTask, nextResultId, readManifest, updateStageResult } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import { runBinary } from './exec.js'
import { normalizeAudioContext, normalizeAudioNote } from './audio-context.js'

export function audioRoundsOf(task) {
  const stage = ((task && task.stages) || []).find((item) => item.id === 'layers')
  return (stage && Array.isArray(stage.results)) ? stage.results : []
}

/** 轮次里的音频相对工作区路径 / 轮次目录均可。 */
export function audioAbsPath(workspaceDir, round, item) {
  const rel = String((item && item.path) || '')
  if (rel === '') return ''
  if (path.isAbsolute(rel)) return rel
  return rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, (round && round.dir) || '', rel)
}

function assertAudioTask(task) {
  if (!task || task.deliverableKind !== 'audio') throw new Error('不是音频交付任务：' + String(task && task.id || ''))
}

function safeBaseName(raw, fallback = 'audio') {
  let name = String(raw || '').trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '')
  if (name === '' || name === '.' || name === '..') name = fallback
  return name
}

function uniqueFileName(wanted, used) {
  let name = wanted
  let n = 2
  while (used.has(name.toLowerCase())) {
    const ext = path.extname(wanted)
    const base = wanted.slice(0, wanted.length - ext.length)
    name = base + '-' + n + ext
    n += 1
  }
  used.add(name.toLowerCase())
  return name
}

function audioFactsOf(abs) {
  const probed = probeAudioFile(abs)
  return {
    durationMs: probed.durationMs,
    sampleRate: probed.sampleRate,
    channels: probed.channels,
    ...(probed.codec ? { codec: probed.codec } : {}),
    ...(probed.container ? { container: probed.container } : {}),
    ...(probed.bitRate ? { bitRate: probed.bitRate } : {}),
    ...(probed.bitsPerSample ? { bitsPerSample: probed.bitsPerSample } : {}),
    ...(probed.mime ? { mime: probed.mime } : {}),
  }
}

function makeAudioItem(abs, workspaceDir, index, extra = {}) {
  return {
    index,
    path: path.relative(workspaceDir, abs).split(path.sep).join('/'),
    bytes: fs.statSync(abs).size,
    sha256: sha256File(abs),
    name: String(extra.name || path.basename(abs)),
    ...(String(extra.label || '').trim() ? { label: String(extra.label).trim() } : {}),
    ...(String(extra.group || '').trim() ? { group: String(extra.group).trim() } : {}),
    ...(normalizeAudioNote(extra.note) !== '' ? { note: normalizeAudioNote(extra.note) } : {}),
    ...(extra.meta && typeof extra.meta === 'object' && !Array.isArray(extra.meta) ? { meta: extra.meta } : {}),
    ...(Array.isArray(extra.warnings) && extra.warnings.length ? { warnings: extra.warnings.map(String) } : {}),
    ...audioFactsOf(abs),
  }
}

function recordRound(workspaceDir, task, round, message) {
  addStageResult(workspaceDir, task.id, 'layers', round)
  return commitWorkspace(workspaceDir, message)
}

/**
 * 把已有音频文件导入成一个轮次（每条一个音频项；不自动 keep）。
 * @param {{workspaceDir:string, taskId:string, items:Array<{path:string,name?:string,label?:string,group?:string,meta?:object}>, by?:string}} input
 */
export async function importAudioRound({ workspaceDir, taskId, items, context = null, by = 'agent' }) {
  const task = getTask(workspaceDir, taskId)
  assertAudioTask(task)
  const rows = Array.isArray(items) ? items : []
  if (rows.length === 0) throw new Error('audio_import 需要至少一个音频文件')
  const normalizedContext = normalizeAudioContext(context, { workspaceDir, task })
  const prepared = rows.map((row, i) => {
    const raw = String((row && row.path) || '').trim()
    if (raw === '') throw new Error('audio_import 第 ' + (i + 1) + ' 项缺少 path')
    const abs = path.isAbsolute(raw) ? raw : path.resolve(workspaceDir, raw)
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error('音频文件不存在：' + raw)
    if (!isAudioFile(abs)) throw new Error('不是支持的音频格式：' + raw)
    audioFactsOf(abs) // fail early; don't create a half-round for an unreadable file
    return { abs, row }
  })
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const resultId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'audio', resultId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const used = new Set()
  const audios = []
  for (let i = 0; i < prepared.length; i += 1) {
    const { abs, row } = prepared[i]
    const defaultName = path.basename(abs)
    const wantedName = row && row.name !== undefined && String(row.name).trim() !== '' ? safeBaseName(row.name, path.basename(abs)) : path.basename(abs)
    // Keep the source extension when the requested display name didn't include one.
    const srcExt = path.extname(abs)
    const hasExt = path.extname(wantedName) !== ''
    const fileName = uniqueFileName(hasExt ? wantedName : wantedName + srcExt, used)
    const target = path.join(outDir, fileName)
    fs.copyFileSync(abs, target)
    audios.push(makeAudioItem(target, workspaceDir, i, {
      name: defaultName && row.name === undefined ? path.basename(abs) : String(row.name),
      label: row.label || '', group: row.group || '', note: row.note || '',
      meta: row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta) ? row.meta : undefined,
      warnings: row.warnings,
    }))
  }
  const round = {
    id: resultId, createdBy: by, status: 'done', kind: 'audio', op: 'audio-import', deliverableKind: 'audio',
    dir: relDir, createdAt: nowIso(), inputs: [], params: { count: audios.length },
    ...(normalizedContext ? { context: normalizedContext } : {}),
    audios, files: audios.map((item) => ({ path: item.path, bytes: item.bytes, sha256: item.sha256 })),
  }
  const commit = await recordRound(workspaceDir, task, round, 'audio import ' + task.id + ' ' + resultId)
  return {
    taskId: task.id, resultId, dir: relDir, audioCount: audios.length, audios,
    context: normalizedContext || null,
    commit: commit.ok ? String(commit.message || '已提交') : String(commit.message || ''),
  }
}

function runtimeForAudioScript(script) {
  if (/\.(?:mjs|cjs|js)$/i.test(script)) return { bin: process.execPath, node: true }
  if (/\.py$/i.test(script)) return { bin: String(getConfig().python || 'python'), node: false }
  return null
}

/**
 * 调用工作区注册的 audio-op 能力，产出一个音频轮次（可多次输出）。
 * ABI：<script> --out <目录> --params <json>；stdout 最后一行 JSON：
 *   { ok:true, outputs:[{ path, name?, label?, group?, meta?, warnings? }] }
 * 产物必须在 --out 目录内。
 */
export async function runAudioCapability({ workspaceDir, taskId, capability, params = {}, context = null, by = 'agent', signal = null }) {
  const task = getTask(workspaceDir, taskId)
  assertAudioTask(task)
  const name = String(capability || '').trim()
  if (name === '') throw new Error('audio_run 需要 capability（已注册的 audio-op 名）')
  const cfg = getConfig()
  const resolved = route(cfg, workspaceDir, name)
  if (resolved.mode === 'unregistered') throw new Error('工作区没有注册这个能力：' + name + '（用 assets_capability register kind="audio-op"）')
  const decl = resolved.decl || {}
  if (String(decl.kind || 'layer-op') !== 'audio-op') {
    throw new Error(name + ' 不是 audio-op 能力（kind=' + String(decl.kind || 'layer-op') + '）；audio_run 只调用 audio-op')
  }
  const script = resolved.script
  if (!script || !fs.existsSync(script) || !fs.statSync(script).isFile()) throw new Error('音频能力脚本不存在：' + String(script || ''))
  const runtime = runtimeForAudioScript(script)
  if (!runtime) throw new Error('audio-op 脚本需为 .py / .js / .mjs / .cjs：' + script)
  const normalizedContext = normalizeAudioContext(context, { workspaceDir, task })

  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const resultId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'audio', resultId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })

  const res = await runBinary(runtime.bin, [script, '--out', outDir, '--params', JSON.stringify(params || {})], {
    timeoutMs: 15 * 60 * 1000, ...(signal ? { signal } : {}),
  })
  if (!res || !res.parsed || res.parsed.ok !== true) {
    const detail = (res && res.parsed && res.parsed.error) || (res && res.stderr) || (res && res.error) || '无输出'
    throw new Error('音频能力执行失败（' + name + '）：' + String(detail).slice(0, 400))
  }
  const outputs = Array.isArray(res.parsed.outputs) ? res.parsed.outputs : []
  if (outputs.length === 0) throw new Error('音频能力没有产出任何音频：' + name)
  const outRoot = path.resolve(outDir)
  const audios = []
  for (let i = 0; i < outputs.length; i += 1) {
    const item = outputs[i] || {}
    const raw = String(item.path || '')
    if (raw === '') throw new Error('音频能力输出第 ' + (i + 1) + ' 项缺少 path')
    const abs = path.resolve(path.isAbsolute(raw) ? raw : path.join(outDir, raw))
    if (abs !== outRoot && !abs.startsWith(outRoot + path.sep)) throw new Error('音频能力产物必须在输出目录内：' + raw)
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error('音频能力产物不存在：' + raw)
    if (!isAudioFile(abs)) throw new Error('音频能力产物不是支持的音频格式：' + raw)
    audios.push(makeAudioItem(abs, workspaceDir, i, {
      name: item.name || path.basename(abs), label: item.label || '', group: item.group || '', note: item.note || '',
      meta: item.meta, warnings: item.warnings,
    }))
  }
  const round = {
    id: resultId, createdBy: by, status: 'done', kind: 'audio', op: 'audio-op', deliverableKind: 'audio',
    capability: name, script: path.basename(script), scriptSha256: sha256File(script), params: params && typeof params === 'object' ? params : {},
    dir: relDir, createdAt: nowIso(), inputs: [], audios,
    ...(normalizedContext ? { context: normalizedContext } : {}),
    files: audios.map((item) => ({ path: item.path, bytes: item.bytes, sha256: item.sha256 })),
  }
  const commit = await recordRound(workspaceDir, task, round, 'audio run ' + task.id + ' ' + resultId + ' (' + name + ')')
  return {
    taskId: task.id, resultId, dir: relDir, capability: name, audioCount: audios.length, audios,
    context: normalizedContext || null,
    commit: commit.ok ? String(commit.message || '已提交') : String(commit.message || ''),
  }
}

/**
 * 更新轮次的说明/参考音频（context）：只改 metadata，不改音频文件/keeps/digest。
 * context 传 null/{} 清除（只留下 contextUpdatedAt 标记）。返回 lossless JSON。
 */
export async function updateAudioRoundContext({ workspaceDir, taskId, resultId, context, by = 'agent' }) {
  const task = getTask(workspaceDir, taskId)
  assertAudioTask(task)
  const round = audioRoundsOf(task).find((row) => String(row.id) === String(resultId))
  if (!round) throw new Error('没有这个音频轮次：' + String(resultId))
  const normalized = normalizeAudioContext(context, { workspaceDir, task })
  const at = nowIso()
  updateStageResult(workspaceDir, task.id, 'layers', round.id, { context: normalized, contextUpdatedAt: at })
  const commit = await commitWorkspace(workspaceDir, 'audio context ' + task.id + ' ' + round.id)
  return {
    taskId: task.id, resultId: round.id, context: normalized || null, contextUpdatedAt: at,
    commit: commit.ok ? String(commit.message || '已提交') : String(commit.message || ''),
  }
}
