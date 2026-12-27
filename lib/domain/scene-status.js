/**
 * 导演台「交付闭环状态」v0（5.40.68）：只读汇总当前 revision/digest、确认、导出、交付是否一致，
 * 以及唯一 first blocking check + next action。它不是创意验收：画面/节奏仍需 probe 或人看。
 */
import { sceneDeliverableState, sceneTaskView } from './scene-deliverable.js'
import { GROUP_STATUS_LABELS } from './scene-groups.js'

function resultsOf(task, stageId) {
  const stage = (task.stages || []).find((item) => item.id === stageId)
  return Array.isArray(stage && stage.results) ? stage.results : []
}

function sameExportDigest(entry, digest) {
  return Boolean(entry && String(entry.deliverableDigest || entry.keepsDigest || '') === String(digest || ''))
}

export function computeSceneStatus(task, workspaceDir) {
  const view = sceneTaskView(task, workspaceDir)
  const state = sceneDeliverableState(task, workspaceDir)
  const digest = state.digest
  const exports = resultsOf(task, 'export')
  const delivers = resultsOf(task, 'deliver')
  const lastExport = exports.length ? exports[exports.length - 1] : null
  const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null
  const exportCurrent = Boolean(lastExport && state.confirmed && (sameExportDigest(lastExport, digest) || (state.decision && sameExportDigest(lastExport, state.decision.digest))))
  const deliverCurrent = Boolean(exportCurrent && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
  const totalContent = view.clips.length + view.audioClips.length + view.codeLayers.length + view.actorClips.length
  const referenceProblems = Number(view.missingReferenceCount) || 0
  const actorProblems = Array.isArray(state.actorProblems) ? state.actorProblems : []
  const warnings = Array.isArray(view.warnings) ? view.warnings : []
  const problemCount = referenceProblems + actorProblems.length
  const motionCount = view.clips.filter((clip) => clip.motion).length
  const groupSummaries = Array.isArray(view.groupSummaries) ? view.groupSummaries : []
  const statusCounts = {}
  const acceptanceTotals = { total: 0, passed: 0, pending: 0, failed: 0 }
  for (const group of groupSummaries) {
    statusCounts[group.status] = (statusCounts[group.status] || 0) + 1
    const acceptance = group.acceptance || {}
    acceptanceTotals.total += acceptance.total || 0
    acceptanceTotals.passed += acceptance.passed || 0
    acceptanceTotals.pending += acceptance.pending || 0
    acceptanceTotals.failed += acceptance.failed || 0
  }
  const blockedGroups = groupSummaries.filter((group) => group.status === 'blocked').map((group) => group.groupId)
  const incompleteGroups = groupSummaries.filter((group) => (group.acceptance && group.acceptance.total > 0)
    && (group.acceptance.failed > 0 || group.acceptance.pending > 0 || group.acceptance.passed < group.acceptance.total)).map((group) => group.groupId)
  const hasGroupGate = blockedGroups.length > 0 || acceptanceTotals.total > 0
  const groupGateOk = blockedGroups.length === 0 && acceptanceTotals.failed === 0 && acceptanceTotals.pending === 0
  const checks = [
    {
      id: 'content', label: '有可渲染内容', ok: totalContent > 0,
      detail: '视觉 ' + view.clips.length + ' · 音频 ' + view.audioClips.length + ' · 代码层 ' + view.codeLayers.length + ' · actor 实例 ' + view.actorClips.length + (motionCount ? ' · 动作脚本 ' + motionCount : ''),
    },
    { id: 'references', label: '引用 / actor 状态机无问题', ok: problemCount === 0, detail: problemCount ? referenceProblems + ' 引用问题 · ' + actorProblems.length + ' actor 问题' : '0 问题' },
    ...(hasGroupGate ? [{
      id: 'group-acceptance', label: '分组验收全部通过且无 blocked', ok: groupGateOk,
      detail: groupSummaries.length + ' 个分组 · 验收 ' + acceptanceTotals.passed + '/' + acceptanceTotals.total
        + (acceptanceTotals.pending ? ' · 待验 ' + acceptanceTotals.pending : '') + (acceptanceTotals.failed ? ' · 未过 ' + acceptanceTotals.failed : '')
        + (blockedGroups.length ? ' · blocked ' + blockedGroups.join(',') : ''),
    }] : []),
    {
      id: 'confirm', label: '当前 digest 已确认', ok: state.confirmed,
      detail: state.decision ? String(state.decision.id || '已确认') + (state.decision.note ? '「' + String(state.decision.note).slice(0, 80) + '」' : '') : ((task.decisions || []).some((item) => item && item.kind === 'scene') ? '确认已过期' : '未确认'),
    },
    {
      id: 'export', label: '当前 digest 已导出', ok: exportCurrent,
      detail: lastExport ? String(lastExport.id) + (exportCurrent ? ' · 当前' : state.confirmed ? ' · 已过期' : ' · 确认未成立') : '未导出',
    },
    {
      id: 'deliver', label: '交付对应最新导出', ok: deliverCurrent,
      detail: lastDeliver ? String(lastDeliver.id) + ' → ' + String(lastDeliver.exportId || '?') + (deliverCurrent ? ' · 当前' : ' · 未对应最新导出') : '未交付',
    },
  ]
  let next = { action: 'done', why: '确认、导出、交付都与当前 digest 一致' }
  if (totalContent === 0) next = { action: 'add-content', tool: 'scene_apply', args: { taskId: task.id }, why: '还没有可渲染的视觉 / 音频 / 代码层 / actor 实例' }
  else if (problemCount) next = { action: 'fix-problems', tool: 'scene_get', args: { taskId: task.id, detail: 'overview' }, why: '先处理 ' + problemCount + ' 个引用或 actor 问题' }
  else if (hasGroupGate && !groupGateOk) next = { action: 'review-groups', tool: 'scene_get', args: { taskId: task.id, detail: 'list', kind: 'groups' }, why: '分组验收未全部通过' + (incompleteGroups.length ? '：' + incompleteGroups.join(',') : '') + (blockedGroups.length ? '；blocked：' + blockedGroups.join(',') : '') }
  else if (!state.confirmed) next = { action: 'confirm', tool: 'task_confirm', args: { taskId: task.id }, why: '当前 digest 尚未确认' }
  else if (!exportCurrent) next = { action: 'export', tool: 'task_export', args: { taskId: task.id }, why: lastExport ? '上次导出 ' + lastExport.id + ' 已不对应当前确认' : '当前确认尚未导出' }
  else if (!deliverCurrent) next = { action: 'deliver', tool: 'task_deliver', args: { taskId: task.id }, why: lastDeliver ? '上次交付 ' + lastDeliver.id + ' 未对应最新导出' : '当前导出尚未交付' }
  const passed = checks.filter((check) => check.ok).length
  return {
    taskId: task.id, title: task.title, brief: String(task.brief || '').slice(0, 800), revision: view.revision, digest,
    completed: next.action === 'done', completion: { passed, total: checks.length, label: hasGroupGate ? '交付闭环 + 分组验收' : '交付闭环（非创意验收）' },
    checks, nextAction: next, warnings, warningCount: warnings.length,
    facts: {
      clips: view.clips.length, audioClips: view.audioClips.length, codeLayers: view.codeLayers.length,
      actorClips: view.actorClips.length, motionClips: motionCount, groups: view.groups.length, problems: problemCount,
      materialWarningCount: warnings.length,
      groupProgress: {
        total: groupSummaries.length, statusCounts, acceptance: acceptanceTotals,
        blockedGroups: blockedGroups.slice(0, 20), incompleteGroups: incompleteGroups.slice(0, 20),
      },
      decisionId: state.decision ? String(state.decision.id || '') : '', exportId: lastExport ? String(lastExport.id || '') : '',
      exportCurrent, deliverId: lastDeliver ? String(lastDeliver.id || '') : '', exportIdOnDeliver: lastDeliver ? String(lastDeliver.exportId || '') : '',
      deliverCurrent,
    },
  }
}

export function renderSceneStatus(status) {
  const lines = [
    '导演台状态 ' + status.taskId + (status.title ? '「' + status.title + '」' : '') + ' · revision ' + status.revision + ' · digest ' + String(status.digest || '').slice(0, 23) + '…',
    status.brief ? '目标摘要：' + status.brief.replace(/\s+/g, ' ').slice(0, 100) + (status.brief.length > 100 ? '…' : '') : '目标：尚未写 task_brief',
    '交付闭环：' + status.completion.passed + '/' + status.completion.total + '（' + status.completion.label + '）',
  ]
  for (const check of status.checks) lines.push((check.ok ? '✓ ' : '✗ ') + check.label + '：' + check.detail)
  if (status.warnings && status.warnings.length) {
    lines.push('素材引入警告 ' + status.warnings.length + '（仅警告，不阻断确认；不进入 digest）：')
    for (const warning of status.warnings.slice(0, 8)) lines.push('  ⚠ ' + warning.code + ' · ' + warning.message + (warning.suggestedFix ? ' → ' + warning.suggestedFix : ''))
    if (status.warnings.length > 8) lines.push('  … 剩余 ' + (status.warnings.length - 8) + ' 条见 warnings')
  }
  const groups = status.facts && status.facts.groupProgress
  if (groups && groups.total > 0) {
    const statuses = Object.entries(groups.statusCounts || {}).map(([state, count]) => (GROUP_STATUS_LABELS[state] || state) + ' ' + count).join(' · ')
    lines.push('分组进度：' + groups.total + ' 组 · ' + statuses + ' · 验收 ' + groups.acceptance.passed + '/' + groups.acceptance.total
      + (groups.acceptance.pending ? ' · 待验 ' + groups.acceptance.pending : '') + (groups.acceptance.failed ? ' · 未过 ' + groups.acceptance.failed : '')
      + (groups.blockedGroups.length ? ' · blocked: ' + groups.blockedGroups.join(',') : ''))
  }
  const next = status.nextAction
  lines.push(next.action === 'done' ? '下一步：已完成当前确认/导出/交付。' : '下一步：' + next.tool + '(' + JSON.stringify(next.args) + ') — ' + next.why)
  lines.push('说明：交付/分组验收不是自动审美判定；动效用 scene_motion_probe 或人审画面，勿把未验证当通过。')
  return lines.join('\n')
}
