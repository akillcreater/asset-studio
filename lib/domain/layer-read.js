/**
 * 图层流轮次读面（5.40.77）：outline → 单轮 layer 摘要 → 单层 → 两轮 diff。
 * 不复制 task_get(work/full) 的全量层清单，默认只给轮次骨架和 kept 摘要。
 */
import fs from 'node:fs'
import path from 'node:path'

import { sha256File } from '../core/artifacts.js'
import { deliverableState } from './deliverables.js'

function roundsOf(task) {
  return ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
}

function layerAbs(workspaceDir, task, round, layer) {
  const rel = String(layer && layer.path || '')
  if (!rel) return ''
  if (path.isAbsolute(rel)) return rel
  return rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, round.dir || '', rel)
}

function isKept(task, resultId, index) {
  return (task.keeps || []).some((item) => String(item.resultId) === String(resultId) && Number(item.index) === Number(index))
}

function layerSummary(workspaceDir, task, round, layer) {
  const abs = layerAbs(workspaceDir, task, round, layer)
  const exists = Boolean(abs) && fs.existsSync(abs)
  return {
    index: Number(layer.index), name: String(layer.name || ''), group: String(layer.group || ''),
    width: Number(layer.width) || null, height: Number(layer.height) || null, bytes: Number(layer.bytes) || null,
    path: String(layer.path || ''), abs, trim: layer.trim || null, kept: isKept(task, round.id, layer.index),
    exists,
    ...(layer.alpha_min !== undefined ? { alphaMin: Number(layer.alpha_min) } : {}),
    ...(layer.alpha_max !== undefined ? { alphaMax: Number(layer.alpha_max) } : {}),
  }
}

function layerDigest(workspaceDir, task, round, layer) {
  const abs = layerAbs(workspaceDir, task, round, layer)
  let actual = ''
  try { actual = abs && fs.existsSync(abs) ? sha256File(abs) : '' } catch (failure) { actual = '' }
  return { sha256: actual || String(layer.sha256 || ''), actualSha256: actual, recordedSha256: String(layer.sha256 || ''), exists: Boolean(actual) }
}

function diffRounds(workspaceDir, task, fromRound, toRound) {
  const a = new Map((fromRound.layers || []).map((layer) => [Number(layer.index), layer]))
  const b = new Map((toRound.layers || []).map((layer) => [Number(layer.index), layer]))
  const added = []
  const removed = []
  const changed = []
  const unchanged = []
  const indexes = Array.from(new Set([...a.keys(), ...b.keys()])).sort((x, y) => x - y)
  for (const index of indexes) {
    const before = a.get(index)
    const after = b.get(index)
    if (!before) { added.push({ index, name: String(after.name || ''), width: Number(after.width) || null, height: Number(after.height) || null }); continue }
    if (!after) { removed.push({ index, name: String(before.name || ''), width: Number(before.width) || null, height: Number(before.height) || null }); continue }
    const da = layerDigest(workspaceDir, task, fromRound, before)
    const db = layerDigest(workspaceDir, task, toRound, after)
    const fields = ['width', 'height', 'name', 'group', 'trim', 'bytes'].filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null))
    const sameDigest = da.sha256 && db.sha256 ? da.sha256 === db.sha256 : fields.length === 0
    if (sameDigest && fields.length === 0) unchanged.push(index)
    else changed.push({
      index, name: String(after.name || before.name || ''),
      changes: [...fields, ...(da.sha256 !== db.sha256 ? ['sha256'] : [])],
      from: { width: Number(before.width) || null, height: Number(before.height) || null, name: String(before.name || ''), bytes: Number(before.bytes) || null, sha256: da.sha256 },
      to: { width: Number(after.width) || null, height: Number(after.height) || null, name: String(after.name || ''), bytes: Number(after.bytes) || null, sha256: db.sha256 },
    })
  }
  return {
    from: { resultId: fromRound.id, layerCount: (fromRound.layers || []).length, createdAt: fromRound.createdAt || '', kind: fromRound.kind || '', op: fromRound.op || '' },
    to: { resultId: toRound.id, layerCount: (toRound.layers || []).length, createdAt: toRound.createdAt || '', kind: toRound.kind || '', op: toRound.op || '' },
    layerCountDelta: (toRound.layers || []).length - (fromRound.layers || []).length,
    added, removed, changed, unchanged,
    summary: (toRound.layers || []).length - (fromRound.layers || []).length + ' layers delta · +' + added.length + ' −' + removed.length + ' ~' + changed.length + ' =' + unchanged.length,
  }
}

export function layerRead(task, workspaceDir, options = {}) {
  const kind = String(task.deliverableKind || 'layer-stack')
  if (kind !== 'layer-stack') throw new Error('不是图层交付任务：' + task.id)
  const detail = String(options.detail || 'outline')
  const rounds = roundsOf(task)
  const latest = rounds.length ? rounds[rounds.length - 1] : null
  const base = { taskId: task.id, title: task.title || '', detail, digest: deliverableState(task, workspaceDir).digest, roundCount: rounds.length }
  if (detail === 'outline') {
    const shownRounds = rounds.slice(-12)
    return {
      ...base,
      latestRoundId: latest ? latest.id : '',
      keptCount: (task.keeps || []).length,
      roundsShown: shownRounds.length,
      omittedRounds: Math.max(0, rounds.length - shownRounds.length),
      rounds: shownRounds.map((round) => ({
        id: round.id, createdAt: round.createdAt || '', createdBy: round.createdBy || '', kind: round.kind || '', op: round.op || '',
        layerCount: (round.layers || []).length, keptCount: (round.layers || []).filter((layer) => isKept(task, round.id, layer.index)).length,
      })),
      keeps: (task.keeps || []).map((keep) => ({
        key: String(keep.resultId) + '#' + String(keep.index), resultId: String(keep.resultId), index: Number(keep.index),
        name: String(keep.name || ''), bbox: keep.bbox || null,
      })),
    }
  }
  if (detail === 'round') {
    const round = options.resultId ? rounds.find((row) => String(row.id) === String(options.resultId)) : latest
    if (!round) throw new Error(options.resultId ? '没有这个图层轮次：' + options.resultId : '还没有图层轮次')
    return {
      ...base, detail, round: { id: round.id, dir: round.dir || '', createdAt: round.createdAt || '', createdBy: round.createdBy || '', kind: round.kind || '', op: round.op || '' },
      layers: (round.layers || []).map((layer) => ({ ...layerSummary(workspaceDir, task, round, layer), ...layerDigest(workspaceDir, task, round, layer) })),
    }
  }
  if (detail === 'item') {
    const round = options.resultId ? rounds.find((row) => String(row.id) === String(options.resultId)) : latest
    if (!round) throw new Error(options.resultId ? '没有这个图层轮次：' + options.resultId : '还没有图层轮次')
    const index = Number(options.index)
    const layer = (round.layers || []).find((row) => Number(row.index) === index)
    if (!layer) throw new Error('轮次 ' + round.id + ' 没有第 ' + index + ' 层')
    const abs = layerAbs(workspaceDir, task, round, layer)
    return { ...base, detail, resultId: round.id, layer: { ...layerSummary(workspaceDir, task, round, layer), abs, ...layerDigest(workspaceDir, task, round, layer) } }
  }
  if (detail === 'diff') {
    let to = options.to ? rounds.find((row) => String(row.id) === String(options.to)) : latest
    if (!to) throw new Error(options.to ? '没有目标轮次：' + options.to : '还没有图层轮次')
    let from
    if (options.from) from = rounds.find((row) => String(row.id) === String(options.from))
    else { const at = rounds.findIndex((row) => row.id === to.id); from = at > 0 ? rounds[at - 1] : null }
    if (!from) throw new Error(options.from ? '没有基准轮次：' + options.from : '至少需要两轮或指定 from 才能 diff（当前 to=' + to.id + '）')
    return { ...base, detail, diff: diffRounds(workspaceDir, task, from, to) }
  }
  throw new Error('layer_get detail 只能是 outline / round / item / diff')
}

export function renderLayerRead(data) {
  const lines = ['图层' + (data.detail === 'outline' ? '轮次' : data.detail === 'round' ? '单轮' : data.detail === 'item' ? '单层' : '差异') + ' '
    + data.taskId + (data.title ? '「' + data.title + '」' : '') + ' · digest ' + String(data.digest || '').slice(0, 23) + '…']
  if (data.detail === 'outline') {
    lines.push('共 ' + data.roundCount + ' 轮 · 最新 ' + data.latestRoundId + ' · 保留 ' + data.keptCount + ' 层')
    for (const round of data.rounds) lines.push('  ' + round.id + ' · ' + (round.kind || 'layers') + (round.op ? '/' + round.op : '') + ' · ' + round.layerCount + ' 层 · kept ' + round.keptCount + (round.createdAt ? ' · ' + round.createdAt : ''))
    if (data.omittedRounds) lines.push('  … 另有 ' + data.omittedRounds + ' 轮较早，用 detail:"round", resultId 或 resultId 指定查看')
    if (data.keeps.length) lines.push('保留：' + data.keeps.map((keep) => keep.key + (keep.name ? '「' + keep.name + '」' : '')).join(' · '))
    lines.push('下钻：detail:"round" 单轮 layers · detail:"item" + resultId/index 单层 · detail:"diff" 两轮差异 · layer_review 看 contact sheet')
    return lines.join('\n')
  }
  if (data.detail === 'round') {
    lines.push('轮次 ' + data.round.id + ' · ' + data.layers.length + ' 层' + (data.round.op ? ' · ' + data.round.op : ''))
    for (const layer of data.layers) lines.push('#' + layer.index + (layer.name ? ' · ' + layer.name : '') + ' · ' + (layer.width || '?') + '×' + (layer.height || '?') + ' · ' + (layer.exists ? '存在' : '缺失') + (layer.kept ? ' · kept' : '') + (layer.sha256 ? ' · ' + String(layer.sha256).slice(0, 12) : ''))
    return lines.join('\n')
  }
  if (data.detail === 'item') {
    const layer = data.layer
    lines.push(data.resultId + ' #' + layer.index + (layer.name ? ' · ' + layer.name : '') + ' · ' + (layer.width || '?') + '×' + (layer.height || '?') + (layer.kept ? ' · kept' : ''))
    lines.push('路径：' + layer.path + (layer.exists ? ' · 存在' : ' · 缺失') + ' · sha ' + String(layer.sha256 || '').slice(0, 16) + (layer.actualSha256 && layer.actualSha256 !== layer.recordedSha256 ? ' · 磁盘 sha 已变' : ''))
    if (layer.trim) lines.push('trim：(' + layer.trim.x + ',' + layer.trim.y + ') ' + layer.trim.w + '×' + layer.trim.h)
    return lines.join('\n')
  }
  const diff = data.diff
  lines.push('diff ' + diff.from.resultId + ' → ' + diff.to.resultId + ' · ' + diff.summary)
  lines.push('+ 新增：' + (diff.added.length ? diff.added.map((row) => '#' + row.index + (row.name ? ' ' + row.name : '')).join(' · ') : '无'))
  lines.push('− 移除：' + (diff.removed.length ? diff.removed.map((row) => '#' + row.index + (row.name ? ' ' + row.name : '')).join(' · ') : '无'))
  lines.push('~ 变化：' + (diff.changed.length ? diff.changed.map((row) => '#' + row.index + '[' + row.changes.join(',') + ']').join(' · ') : '无'))
  lines.push('= 未变：' + (diff.unchanged.length ? diff.unchanged.map((index) => '#' + index).join(' · ') : '无'))
  return lines.join('\n')
}
