/**
 * 精灵流中层读面（5.40.76）：overview → 变化帧连续区间 / 逐帧分页 → 单帧。
 * 和 scene_get 的分级读取同一原则：默认只给事实摘要，细节按需下钻。
 */
import { spriteTaskView, spriteFrameHistory, spriteFrameHistorySummary } from './sprite-deliverable.js'
import { spritePendingEdits } from './sprite-frame-edit.js'

function contiguousRanges(indexes) {
  const sorted = Array.from(new Set(indexes.map(Number).filter(Number.isInteger))).sort((a, b) => a - b)
  const ranges = []
  for (const index of sorted) {
    const last = ranges[ranges.length - 1]
    if (last && index === last.to + 1) { last.to = index; last.count += 1; last.indexes.push(index) }
    else ranges.push({ from: index, to: index, count: 1, indexes: [index] })
  }
  return ranges
}

function spriteSubjectOf(task) {
  if (!task || task.deliverableKind !== 'sprite') throw new Error('不是精灵交付任务：' + (task && task.id))
  if (!task.spriteAssetId) throw new Error('任务没有 spriteAssetId：' + task.id)
  return task
}

export function spriteRead(task, workspaceDir, options = {}) {
  spriteSubjectOf(task)
  const detail = String(options.detail || 'overview')
  const view = spriteTaskView(task, workspaceDir)
  const pending = spritePendingEdits(workspaceDir, task).map((row) => ({ frameIndex: row.frameIndex, state: row.state, baseVersion: row.baseVersion }))
  const history = spriteFrameHistorySummary(task, workspaceDir)
  const pendingByIndex = new Map(pending.map((row) => [Number(row.frameIndex), row]))
  const historyByIndex = new Map(history.changedFrames.map((row) => [Number(row.frameIndex), row]))
  const changedRanges = contiguousRanges(history.changedFrames.map((row) => row.frameIndex))
  const missing = view.frames.filter((row) => row.exists === false).map((row) => row.index)
  const dirty = view.frames.filter((row) => row.dirty === true).map((row) => row.index)
  const base = {
    taskId: task.id, title: task.title || '', assetId: view.assetId, name: view.name, assetStatus: view.status,
    version: view.version, digest: view.digest, spec: view.spec, frameCount: view.frameCount,
  }
  if (detail === 'overview') {
    return {
      ...base, detail, canvas: view.canvas, anchor: view.anchor, fps: view.fps, loop: view.loop,
      pendingCount: pending.length, changedFrameCount: history.changedFrameCount,
      changedRangeCount: changedRanges.length, missingFrameCount: missing.length, dirtyFrameCount: dirty.length,
      missingFrames: missing.slice(0, 24), dirtyFrames: dirty.slice(0, 24),
      pendingFrames: pending.slice(0, 24), changedRanges: changedRanges.slice(0, 12).map(({ indexes, ...row }) => row),
    }
  }
  if (detail === 'list') {
    const kind = String(options.kind || 'ranges')
    const limit = Math.max(1, Math.min(50, Number(options.limit) || 12))
    const offset = Math.max(0, Number(options.offset) || 0)
    if (kind === 'ranges') {
      const rows = changedRanges.slice(offset, offset + limit).map(({ indexes, ...row }) => row)
      return { ...base, detail, kind, total: changedRanges.length, offset, limit, rows, nextOffset: offset + rows.length < changedRanges.length ? offset + rows.length : null, pendingFrames: pending, dirtyFrames: dirty, missingFrames: missing }
    }
    if (kind === 'frames') {
      const total = view.frames.length
      const rows = view.frames.slice(offset, offset + limit).map((frame) => ({
        index: frame.index, w: frame.w, h: frame.h, exists: frame.exists !== false, dirty: frame.dirty === true,
        sha256: frame.sha256, actualSha256: frame.actualSha256 || '',
        revisionCount: historyByIndex.get(Number(frame.index))?.revisionCount || 1,
        pendingState: pendingByIndex.get(Number(frame.index))?.state || '',
        ...(historyByIndex.has(Number(frame.index)) ? { changed: true } : {}),
      }))
      return { ...base, detail, kind, total, offset, limit, rows, nextOffset: offset + rows.length < total ? offset + rows.length : null }
    }
    throw new Error('sprite_get detail:"list" 的 kind 只能是 ranges 或 frames')
  }
  if (detail === 'item') {
    const index = Number(options.frameIndex)
    if (!Number.isInteger(index) || index < 0 || index >= view.frameCount) throw new Error('sprite_get detail:"item" 需要 0–' + (view.frameCount - 1) + ' 的整数 frameIndex')
    const frame = view.frames.find((row) => Number(row.index) === index)
    const historyRows = spriteFrameHistory(task, workspaceDir)[index] || []
    const current = historyRows.find((row) => row.isCurrent) || null
    return {
      ...base, detail, frame: {
        index, w: frame.w, h: frame.h, file: frame.file || '', abs: frame.abs || '', exists: frame.exists !== false,
        dirty: frame.dirty === true, sha256: frame.sha256, actualSha256: frame.actualSha256 || '',
        pendingState: pendingByIndex.get(index)?.state || '', revisionCount: historyRows.length,
        currentRevision: current ? Number(current.revision) : 0,
        ...(historyByIndex.has(index) ? { changed: true } : {}),
      },
      hint: '完整逐帧 revision：sprite_frame_history({taskId,frameIndex:' + index + '})',
    }
  }
  throw new Error('sprite_get detail 只能是 overview / list / item')
}

export function renderSpriteRead(data) {
  const lines = [
    '精灵' + (data.detail === 'overview' ? '概览' : data.detail === 'list' ? '列表' : '单项') + ' ' + data.taskId + (data.title ? '「' + data.title + '」' : '')
      + ' · ' + data.assetId + ' v' + data.version + ' · digest ' + String(data.digest || '').slice(0, 23) + '…',
    '规格 ' + data.spec.canvas.w + '×' + data.spec.canvas.h + ' · ' + data.frameCount + ' 帧 · ' + data.spec.fps + 'fps · loop ' + data.spec.loop + ' · anchor ' + data.spec.anchor.x + ',' + data.spec.anchor.y,
  ]
  if (data.detail === 'overview') {
    lines.push('状态：缺失 ' + data.missingFrameCount + ' · dirty ' + data.dirtyFrameCount + ' · 待保存 ' + data.pendingCount + ' · 变化帧 ' + data.changedFrameCount + '（' + data.changedRangeCount + ' 个连续区间）')
    if (data.changedRanges.length) lines.push('变化区间：' + data.changedRanges.map((row) => row.from === row.to ? 'f' + row.from : 'f' + row.from + '–' + row.to).join(' · '))
    lines.push('下钻：sprite_get({taskId,detail:"list",kind:"ranges"}) / kind:"frames" 分页 · item + frameIndex 看单帧 · sprite_review 看采样图')
    return lines.join('\n')
  }
  if (data.detail === 'list' && data.kind === 'ranges') {
    lines.push('变化区间 ' + data.total + ' 个 · offset ' + data.offset + ' · limit ' + data.limit + (data.total === 0 ? '（没有变化帧）' : ''))
    for (const row of data.rows) lines.push('f' + row.from + (row.from === row.to ? '' : '–f' + row.to) + ' · ' + row.count + ' 帧')
    if (data.pendingFrames.length) lines.push('待保存：' + data.pendingFrames.map((row) => 'f' + row.frameIndex + ' ' + row.state).join(' · '))
    if (data.dirtyFrames.length) lines.push('dirty：' + data.dirtyFrames.map((index) => 'f' + index).join(' · '))
    if (data.missingFrames.length) lines.push('缺失帧：' + data.missingFrames.map((index) => 'f' + index).join(' · '))
    if (data.nextOffset !== null) lines.push('下一页：offset ' + data.nextOffset)
    return lines.join('\n')
  }
  if (data.detail === 'list' && data.kind === 'frames') {
    lines.push('帧 ' + data.total + ' · offset ' + data.offset + ' · limit ' + data.limit)
    for (const row of data.rows) lines.push('f' + row.index + ' · ' + (row.exists ? '存在' : '缺失') + ' · ' + row.w + '×' + row.h + (row.changed ? ' · 变化 rev' + row.revisionCount : '') + (row.pendingState ? ' · 待保存 ' + row.pendingState : '') + (row.dirty ? ' · dirty' : ''))
    if (data.nextOffset !== null) lines.push('下一页：offset ' + data.nextOffset)
    return lines.join('\n')
  }
  const frame = data.frame
  lines.push('f' + frame.index + ' · ' + frame.w + '×' + frame.h + ' · ' + (frame.exists ? '存在' : '缺失') + (frame.dirty ? ' · dirty' : '') + ' · revision ' + frame.revisionCount + (frame.currentRevision ? '（当前 R' + frame.currentRevision + '）' : ''))
  lines.push('文件：' + frame.file + (frame.pendingState ? ' · 待保存 ' + frame.pendingState : ''))
  if (data.hint) lines.push(data.hint)
  return lines.join('\n')
}
