/**
 * 音频流读面（B-72 / 2A）：outline → 单轮多音频 → 单音频。
 * 不解释 name/label 的业务含义（那属于各条线自己），只给通用轮次/音频事实与 keep 状态。
 */
import fs from 'node:fs'

import { sha256File } from '../core/artifacts.js'
import { resolveAudioContext } from './audio-context.js'
import { audioDeliverableState } from './audio-deliverable.js'
import { audioAbsPath, audioRoundsOf } from './audio-rounds.js'

function isKept(task, resultId, index) {
  return (task.keeps || []).some((item) => String(item.resultId) === String(resultId) && Number(item.index) === Number(index))
}

function itemDigest(workspaceDir, round, item) {
  const abs = audioAbsPath(workspaceDir, round, item)
  let actual = ''
  try { actual = abs && fs.existsSync(abs) ? sha256File(abs) : '' } catch (error) { actual = '' }
  return { actualSha256: actual, recordedSha256: String(item.sha256 || ''), exists: Boolean(actual) }
}

function audioSummary(workspaceDir, task, round, item) {
  const abs = audioAbsPath(workspaceDir, round, item)
  const facts = itemDigest(workspaceDir, round, item)
  return {
    index: Number(item.index), name: String(item.name || ''), label: String(item.label || ''), group: String(item.group || ''),
    note: String(item.note || ''),
    kept: isKept(task, round.id, item.index), path: String(item.path || ''), abs,
    ...facts,
    bytes: Number(item.bytes) || null,
    durationMs: Number(item.durationMs) || 0,
    sampleRate: item.sampleRate || null, channels: item.channels || null,
    ...(item.codec ? { codec: String(item.codec) } : {}),
    ...(item.mime ? { mime: String(item.mime) } : {}),
    ...(Array.isArray(item.warnings) && item.warnings.length ? { warnings: item.warnings.slice() } : {}),
    ...(item.meta && typeof item.meta === 'object' ? { meta: item.meta } : {}),
  }
}

function roundSummary(task, round) {
  const audios = round.audios || []
  return {
    id: round.id, createdAt: round.createdAt || '', createdBy: round.createdBy || '', kind: round.kind || '', op: round.op || '',
    ...(round.capability ? { capability: round.capability } : {}),
    contextTitle: String((round.context && round.context.title) || ''),
    hasContext: Boolean(round.context),
    audioCount: audios.length,
    keptCount: audios.filter((item) => isKept(task, round.id, item.index)).length,
    totalDurationMs: audios.reduce((sum, item) => sum + (Number(item.durationMs) || 0), 0),
  }
}

export function audioRead(task, workspaceDir, options = {}) {
  if (!task || task.deliverableKind !== 'audio') throw new Error('不是音频交付任务：' + String(task && task.id || ''))
  const detail = String(options.detail || 'outline')
  const rounds = audioRoundsOf(task)
  const latest = rounds.length ? rounds[rounds.length - 1] : null
  const state = audioDeliverableState(task, workspaceDir)
  const audioCount = rounds.reduce((sum, round) => sum + (round.audios || []).length, 0)
  const base = { taskId: task.id, title: task.title || '', detail, digest: state.digest, roundCount: rounds.length, audioCount }
  if (detail === 'outline') {
    const shownRounds = rounds.slice(-12)
    return {
      ...base, latestRoundId: latest ? latest.id : '', keptCount: state.audio.keptCount, confirmed: state.confirmed,
      roundsShown: shownRounds.length, omittedRounds: Math.max(0, rounds.length - shownRounds.length),
      rounds: shownRounds.map((round) => roundSummary(task, round)),
      keeps: state.audio.keeps.map((item) => ({
        key: String(item.resultId) + '#' + String(item.index), resultId: String(item.resultId), index: Number(item.index),
        name: String(item.name || ''), label: String(item.label || ''), durationMs: Number(item.durationMs) || 0, exists: item.exists === true,
      })),
    }
  }
  if (detail === 'round') {
    const round = options.resultId ? rounds.find((row) => String(row.id) === String(options.resultId)) : latest
    if (!round) throw new Error(options.resultId ? '没有这个音频轮次：' + options.resultId : '还没有音频轮次')
    return {
      ...base, detail,
      round: {
        id: round.id, dir: round.dir || '', createdAt: round.createdAt || '', createdBy: round.createdBy || '',
        kind: round.kind || '', op: round.op || '', ...(round.capability ? { capability: round.capability } : {}),
        ...(round.script ? { script: round.script, scriptSha256: round.scriptSha256 || '' } : {}),
        params: round.params || {}, audioCount: (round.audios || []).length,
        ...(round.context ? { context: resolveAudioContext(workspaceDir, task, round.context) } : {}),
        ...(round.contextUpdatedAt ? { contextUpdatedAt: round.contextUpdatedAt } : {}),
      },
      audios: (round.audios || []).map((item) => audioSummary(workspaceDir, task, round, item)),
    }
  }
  if (detail === 'item') {
    const round = options.resultId ? rounds.find((row) => String(row.id) === String(options.resultId)) : latest
    if (!round) throw new Error(options.resultId ? '没有这个音频轮次：' + options.resultId : '还没有音频轮次')
    const index = Number(options.index)
    const item = (round.audios || []).find((row) => Number(row.index) === index)
    if (!item) throw new Error('轮次 ' + round.id + ' 没有音频项 #' + options.index)
    return { ...base, detail, resultId: round.id, audio: audioSummary(workspaceDir, task, round, item) }
  }
  throw new Error('audio_get detail 只能是 outline / round / item')
}

function fmtMs(ms) {
  const n = Number(ms) || 0
  return n >= 1000 ? (Math.round(n / 100) / 10) + 's' : n + 'ms'
}

export function renderAudioRead(data) {
  const lines = ['音频' + (data.detail === 'outline' ? '轮次' : data.detail === 'round' ? '单轮' : '单音频') + ' '
    + data.taskId + (data.title ? '「' + data.title + '」' : '') + ' · digest ' + String(data.digest || '（未选音频）').slice(0, 29)]
  if (data.detail === 'outline') {
    lines.push('共 ' + data.roundCount + ' 轮 · ' + data.audioCount + ' 条音频 · 最新 ' + (data.latestRoundId || '无') + ' · 已选 ' + data.keptCount + (data.confirmed ? ' · 已确认' : ''))
    for (const round of data.rounds) lines.push('  ' + round.id + ' · ' + (round.op || round.kind || 'audio') + (round.capability ? '/' + round.capability : '') + ' · ' + round.audioCount + ' 条 · kept ' + round.keptCount + (round.totalDurationMs ? ' · ' + fmtMs(round.totalDurationMs) : '') + (round.createdAt ? ' · ' + round.createdAt : ''))
    if (data.omittedRounds) lines.push('  … 另有 ' + data.omittedRounds + ' 轮较早，用 detail:"round", resultId 或 resultId 指定查看')
    if (data.keeps.length) lines.push('已选：' + data.keeps.map((keep) => keep.key + (keep.name ? '「' + keep.name + '」' : '') + (keep.exists ? '' : '（文件缺失）')).join(' · '))
    lines.push('下钻：detail:"round" 看本轮多音频 · detail:"item" + resultId/index 看单条 · task_keep 选择/取消 · task_confirm → task_export → task_deliver')
    return lines.join('\n')
  }
  if (data.detail === 'round') {
    lines.push('轮次 ' + data.round.id + ' · ' + data.audios.length + ' 条' + (data.round.capability ? ' · ' + data.round.capability : data.round.op ? ' · ' + data.round.op : ''))
    if (data.round.context && data.round.context.title) lines.push('说明：' + data.round.context.title)
    if (data.round.context && data.round.context.note) lines.push('备注：' + String(data.round.context.note).replace(/\s+/g, ' ').slice(0, 160) + (String(data.round.context.note).length > 160 ? '…' : ''))
    if (data.round.context && Array.isArray(data.round.context.fields)) {
      for (const field of data.round.context.fields) lines.push('字段 · ' + String(field.label || '') + '：' + String(field.value || '').replace(/\s+/g, ' '))
    }
    if (data.round.context && (data.round.context.refs || []).length) lines.push('参考音：' + data.round.context.refs.map((ref) => (ref.label || ref.name || ref.assetId || (ref.resultId + '#' + ref.index)) + (ref.exists === false ? '（缺失）' : '')).join(' · '))
    for (const audio of data.audios) lines.push('#' + audio.index + (audio.name ? ' · ' + audio.name : '') + (audio.label ? ' [' + audio.label + ']' : '') + ' · ' + fmtMs(audio.durationMs) + ' · ' + (audio.sampleRate || '?') + 'Hz/' + (audio.channels || '?') + 'ch · ' + (audio.exists ? '存在' : '缺失') + (audio.kept ? ' · kept' : '') + (audio.warnings && audio.warnings.length ? ' · ⚠ ' + audio.warnings.join('; ') : ''))
    return lines.join('\n')
  }
  const audio = data.audio || {}
  lines.push('#' + audio.index + (audio.name ? ' · ' + audio.name : '') + (audio.label ? ' [' + audio.label + ']' : '') + ' · ' + (audio.kept ? 'kept' : '未选'))
  lines.push('文件：' + (audio.path || '?') + ' · ' + (audio.exists ? '存在' : '缺失') + ' · ' + fmtMs(audio.durationMs) + ' · ' + (audio.sampleRate || '?') + 'Hz/' + (audio.channels || '?') + 'ch')
  lines.push('sha256：' + String(audio.actualSha256 || audio.recordedSha256 || '?').slice(0, 24) + '…' + (audio.recordedSha256 && audio.actualSha256 && audio.recordedSha256 !== audio.actualSha256 ? ' · ⚠ 记录与现文件不一致' : ''))
  if (audio.warnings && audio.warnings.length) lines.push('告警：' + audio.warnings.join('; '))
  return lines.join('\n')
}
