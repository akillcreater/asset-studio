/**
 * C3 handoff（B-2）：面板给新智能体会话的上下文摘要。
 * 只汇总当前任务事实，不判断"用户意图"；意图由用户在交接卡里明确写。
 */
import { createHash } from 'node:crypto'

import { stackSnapshot } from './confirm.js'
import { deliverableKindOf, deliverableSnapshot, deliverableState } from './deliverables.js'

function rowKey(row) {
  return String(row.resultId) + '#' + String(row.index)
}

function boxOf(row) {
  const box = row.bbox || {}
  return [Number(box.x) || 0, Number(box.y) || 0, Number(box.w) || 0, Number(box.h) || 0].join(',')
}

function labelOf(task, row) {
  const display = task && Array.isArray(task.keeps)
    ? (task.keeps.find((item) => item.resultId === row.resultId && item.index === row.index) || {}).name
    : ''
  return display ? String(display) : rowKey(row)
}

function compareWithDecision(task, current, decision) {
  if (!decision || !Array.isArray(decision.snapshot)) return null
  const previous = decision.snapshot
  const prevMap = new Map(previous.map((row) => [rowKey(row), row]))
  const curMap = new Map(current.map((row) => [rowKey(row), row]))
  const added = []; const removed = []; const moved = []; const contentChanged = []
  for (const row of current) {
    const old = prevMap.get(rowKey(row))
    if (!old) { added.push(labelOf(task, row)); continue }
    if (boxOf(old) !== boxOf(row)) moved.push(labelOf(task, row))
    if (String(old.sha256 || '') !== String(row.sha256 || '')) contentChanged.push(labelOf(task, row))
  }
  for (const row of previous) if (!curMap.has(rowKey(row))) removed.push(labelOf(task, row))
  const before = previous.map(rowKey).join('|')
  const after = current.map(rowKey).join('|')
  const sameMembers = before.split('|').sort().join('|') === after.split('|').sort().join('|')
  const orderChanged = previous.length === current.length && sameMembers && before !== after
  const changed = added.length + removed.length + moved.length + contentChanged.length > 0 || orderChanged
  return { changed, added, removed, moved, contentChanged, orderChanged }
}

export function handoffPreview({ workspaceDir, task, revision, jobs = [] }) {
  if (deliverableKindOf(task) === 'sprite') return handoffPreviewSprite({ workspaceDir, task, revision, jobs })
  if (deliverableKindOf(task) === 'scene') return handoffPreviewScene({ workspaceDir, task, revision, jobs })
  const confirm = deliverableState(task, workspaceDir)
  const current = stackSnapshot(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const lastDecision = decisions.length ? decisions[decisions.length - 1] : null
  const changes = lastDecision ? compareWithDecision(task, current, lastDecision) : null
  const activeJobs = (jobs || []).map((job) => ({ id: job.id, kind: job.kind || '', status: job.status || '', capability: job.capability || '' }))
  const warnings = []
  if (current.length === 0) warnings.push('当前保留清单为空：先确定要让智能体处理什么。')
  else if (!confirm.confirmed) warnings.push('当前层栈未确认，或上次确认已过期：不要让新会话直接沿用旧计划。')
  if (activeJobs.length) warnings.push('有 ' + activeJobs.length + ' 个未完成 job：新会话需先看队列状态。')
  if (task && task.archivedAt) warnings.push('任务已归档。')
  const tokenSource = JSON.stringify({
    revision: Number(revision) || 0, digest: confirm.digest, snapshot: current,
    jobs: activeJobs.map((job) => [job.id, job.status]), archivedAt: task && task.archivedAt || '',
  })
  return {
    taskId: task.id, title: task.title || '', revision: Number(revision) || 0,
    stateToken: createHash('sha256').update(tokenSource).digest('hex').slice(0, 20),
    keepCount: current.length,
    confirmed: confirm.confirmed,
    decisionId: confirm.decision ? confirm.decision.id : '',
    decisionAt: confirm.decision ? confirm.decision.at || '' : '',
    decisionNote: confirm.decision ? confirm.decision.note || '' : '',
    lastDecisionId: lastDecision ? lastDecision.id || '' : '',
    lastDecisionAt: lastDecision ? lastDecision.at || '' : '',
    changes,
    jobs: activeJobs,
    warnings,
  }
}

function handoffPreviewScene({ workspaceDir, task, revision, jobs }) {
  const state = deliverableState(task, workspaceDir)
  const snapshot = deliverableSnapshot(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const sceneDecisions = decisions.filter((item) => item && (item.kind === 'scene' || item.deliverableKind === 'scene'))
  const lastDecision = sceneDecisions.length ? sceneDecisions[sceneDecisions.length - 1] : null
  const activeJobs = (jobs || []).map((job) => ({ id: job.id, kind: job.kind || '', status: job.status || '', capability: job.capability || '' }))
  const warnings = []
  if (!state.confirmed) warnings.push('场景当前快照未确认，或上次确认已过期：不要让新会话直接沿用旧计划。')
  if (state.scene && state.scene.missingReferenceCount) warnings.push('场景有 ' + state.scene.missingReferenceCount + ' 个缺失引用。')
  if (activeJobs.length) warnings.push('有 ' + activeJobs.length + ' 个未完成 job：新会话需先看队列状态。')
  if (task && task.archivedAt) warnings.push('任务已归档。')
  const sc = state.scene || {}
  const subjectLine = '场景 · ' + String(sc.fps || '?') + ' fps · ' + String(sc.durationFrames || '?') + ' 帧 · ' + String(sc.clipCount || 0) + ' 视觉 clip + ' + String(sc.audioClipCount || 0) + ' 音频 clip'
  const changeSummary = state.confirmed
    ? '当前场景快照与确认 ' + String(state.decision && state.decision.id || '') + ' 一致。'
    : (lastDecision ? '当前场景快照与最近确认 ' + lastDecision.id + ' 不一致（确认已过期或场景已改）。' : '还没有确认记录。')
  const tokenSource = JSON.stringify({ revision: Number(revision) || 0, digest: state.digest, snapshot, jobs: activeJobs.map((job) => [job.id, job.status]), archivedAt: task && task.archivedAt || '' })
  return {
    taskId: task.id, title: task.title || '', revision: Number(revision) || 0,
    subjectKind: 'scene', subjectLine, changeSummary,
    stateToken: createHash('sha256').update(tokenSource).digest('hex').slice(0, 20),
    keepCount: 0, confirmed: state.confirmed,
    decisionId: state.decision ? state.decision.id : '', decisionAt: state.decision ? state.decision.at || '' : '', decisionNote: state.decision ? state.decision.note || '' : '',
    lastDecisionId: lastDecision ? lastDecision.id || '' : '', lastDecisionAt: lastDecision ? lastDecision.at || '' : '',
    changes: null, jobs: activeJobs, warnings,
  }
}

function handoffPreviewSprite({ workspaceDir, task, revision, jobs }) {
  const state = deliverableState(task, workspaceDir)
  const snapshot = deliverableSnapshot(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const spriteDecisions = decisions.filter((item) => item && (item.kind === 'sprite' || item.deliverableKind === 'sprite'))
  const lastDecision = spriteDecisions.length ? spriteDecisions[spriteDecisions.length - 1] : null
  const activeJobs = (jobs || []).map((job) => ({ id: job.id, kind: job.kind || '', status: job.status || '', capability: job.capability || '' }))
  const warnings = []
  if (!state.confirmed) warnings.push('精灵当前版本未确认，或上次确认已过期：不要让新会话直接沿用旧计划。')
  if (activeJobs.length) warnings.push('有 ' + activeJobs.length + ' 个未完成 job：新会话需先看队列状态。')
  if (task && task.archivedAt) warnings.push('任务已归档。')
  const sprite = state.sprite || {}
  const subjectLine = '精灵资产 ' + String(sprite.assetId || '') + ' · v' + String(sprite.version || '?') + ' · ' + String(sprite.frames || 0) + ' 帧' + (sprite.fps ? ' · ' + sprite.fps + ' fps' : '')
  const changeSummary = state.confirmed
    ? '当前精灵版本与确认 ' + String(state.decision && state.decision.id || '') + ' 一致。'
    : (lastDecision ? '当前精灵版本与最近确认 ' + lastDecision.id + ' 不一致（确认已过期或版本改变）。' : '还没有确认记录。')
  const tokenSource = JSON.stringify({ revision: Number(revision) || 0, digest: state.digest, snapshot, jobs: activeJobs.map((job) => [job.id, job.status]), archivedAt: task && task.archivedAt || '' })
  return {
    taskId: task.id, title: task.title || '', revision: Number(revision) || 0,
    subjectKind: 'sprite', subjectLine, changeSummary,
    stateToken: createHash('sha256').update(tokenSource).digest('hex').slice(0, 20),
    keepCount: 0, confirmed: state.confirmed,
    decisionId: state.decision ? state.decision.id : '', decisionAt: state.decision ? state.decision.at || '' : '', decisionNote: state.decision ? state.decision.note || '' : '',
    lastDecisionId: lastDecision ? lastDecision.id || '' : '', lastDecisionAt: lastDecision ? lastDecision.at || '' : '',
    changes: null, jobs: activeJobs, warnings,
  }
}

export function handoffPrompt({ preview, intent, sourceSessionId, workspaceDir }) {
  const changes = preview.changes
  const changeLines = []
  if (preview.changeSummary) changeLines.push(preview.changeSummary)
  else if (preview.confirmed) changeLines.push('当前层栈与确认 ' + preview.decisionId + ' 一致。')
  else if (preview.lastDecisionId) changeLines.push('当前状态与最近确认 ' + preview.lastDecisionId + ' 不一致（确认已过期或无有效确认）。')
  else changeLines.push('还没有确认记录。')
  if (changes && changes.changed) {
    if (changes.added.length) changeLines.push('最近确认后新增保留：' + changes.added.join('、'))
    if (changes.removed.length) changeLines.push('最近确认后移除保留：' + changes.removed.join('、'))
    if (changes.moved.length) changeLines.push('位置变化：' + changes.moved.join('、'))
    if (changes.contentChanged.length) changeLines.push('内容/文件 sha 变化：' + changes.contentChanged.join('、'))
    if (changes.orderChanged) changeLines.push('层栈顺序变化。')
  }
  if (preview.jobs.length) changeLines.push('未完成 job：' + preview.jobs.map((job) => job.id + '(' + job.status + ')').join('、'))
  return [
    '【资产工作台 · C3 交接】',
    '任务：' + preview.taskId + '「' + preview.title + '」',
    '来源会话：' + String(sourceSessionId || ''),
    '工作区：' + String(workspaceDir || ''),
    '',
    '用户在面板写下的意图：',
    String(intent || '').trim(),
    '',
    '当前状态摘要：',
    preview.subjectLine ? '- ' + preview.subjectLine : '- 保留层：' + preview.keepCount + ' 层',
    ...changeLines.map((line) => '- ' + line),
    ...preview.warnings.map((line) => '- 注意：' + line),
    '状态指纹：' + preview.stateToken,
    '',
    '请先调用 task_get / task_context 读取当前任务（以磁盘现状为准），用一两句话复述你对用户意图和当前改动的理解，再开始操作。若意图或状态有歧义，先问用户；不要静默沿用旧计划，也不要自动覆盖用户的手动改动。',
  ].join('\n')
}
