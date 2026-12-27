/**
 * 三流统一决策卡（5.40.75）：图层 / 精灵 / 导演台共用 read-side 协议：
 * 当前 digest → completion gates → 唯一 nextAction。只是交付闭环，不是创意验收。
 */
import { deliverableState } from './deliverables.js'
import { taskProgress } from './progress.js'
import { computeSceneStatus, renderSceneStatus } from './scene-status.js'

const KIND_LABELS = { 'layer-stack': '图层', sprite: '精灵', scene: '导演台', audio: '音频' }

function resultsOf(task, stageId) {
  const stage = (task.stages || []).find((item) => item.id === stageId)
  return Array.isArray(stage && stage.results) ? stage.results : []
}

function nextActionOf(task, kind, next, state) {
  if (!next) return { action: 'done', why: '确认、导出、交付都与当前 digest 一致' }
  const base = { tool: null, args: { taskId: task.id } }
  if (next.id === 'confirm') return { action: 'confirm', tool: 'task_confirm', args: base.args, why: state.decision || task.decisions?.length ? '旧确认已不对应当前 digest，需要重新确认' : '当前 digest 尚未确认' }
  if (next.id === 'export') return { action: 'export', tool: 'task_export', args: base.args, why: resultsOf(task, 'export').length ? '上次导出已不对应当前确认' : '当前确认尚未导出' }
  if (next.id === 'deliver') return { action: 'deliver', tool: 'task_deliver', args: base.args, why: resultsOf(task, 'deliver').length ? '上次交付未对应最新导出' : '当前导出尚未交付' }
  if (next.id === 'input') {
    if (kind === 'sprite') return { action: 'associate-sprite', tool: 'task_get', args: { taskId: task.id }, why: '任务尚未关联 spriteAssetId' }
    return { action: 'add-input', tool: 'task_input', args: { taskId: task.id, action: 'add' }, why: '尚未添加素材输入' }
  }
  if (next.id === 'layers') {
    if (kind === 'audio') {
      if (next.label === '开始产出') return { action: 'produce-audio', tool: 'audio_get', args: { taskId: task.id, detail: 'outline' }, why: '还没有音频轮次：用 audio_import 导入已有 wav，或用 audio_run 调已注册的 audio-op' }
      return { action: 'select-audio', tool: 'audio_get', args: { taskId: task.id, detail: 'outline' }, why: '已有音频轮次，去 audio_get 看多音频并用 task_keep 选择要保留的对象' }
    }
    if (next.label === '开始产出') return { action: 'produce', tool: 'task_run', args: base.args, why: '还没有产出轮次' }
    return { action: 'select-layers', tool: 'task_get', args: { taskId: task.id, detail: 'work' }, why: '已有产出，去层栈选保留的层（task_keep）' }
  }
  return { action: String(next.id || 'next'), tool: 'task_get', args: base.args, why: String(next.label || '') }
}

export function computeTaskStatus(task, workspaceDir) {
  const kind = String(task.deliverableKind || 'layer-stack')
  if (kind === 'scene') return { kind: 'scene', ...computeSceneStatus(task, workspaceDir) }
  const state = deliverableState(task, workspaceDir)
  const progress = taskProgress(task, state)
  const checks = progress.steps.map((step) => ({
    id: step.id, label: step.label, ok: step.status === 'done',
    detail: step.statusLabel || step.status,
  }))
  const passed = checks.filter((check) => check.ok).length
  const facts = {
    stateLabel: progress.stateLabel, inputs: (task.inputs || []).filter((item) => !item.removedAt).length,
    decisionId: state.decision ? String(state.decision.id || '') : '',
    exportId: (resultsOf(task, 'export').at(-1) || {}).id || '',
    deliverId: (resultsOf(task, 'deliver').at(-1) || {}).id || '',
    stageCounts: (task.stages || []).map((stage) => ({ id: stage.id, status: stage.status || 'pending', results: (stage.results || []).length })),
    ...(kind === 'sprite' ? { sprite: state.sprite || null, spriteAssetId: task.spriteAssetId || '' } : {}),
    ...(kind === 'layer-stack' ? { rounds: resultsOf(task, 'layers').length, keeps: (task.keeps || []).length } : {}),
    ...(kind === 'audio' ? {
      rounds: resultsOf(task, 'layers').length,
      audioCount: resultsOf(task, 'layers').reduce((sum, round) => sum + (round.audios || []).length, 0),
      keeps: (task.keeps || []).length,
    } : {}),
  }
  return {
    taskId: task.id, kind, title: task.title || '', brief: String(task.brief || '').slice(0, 800), digest: state.digest,
    completed: !progress.next,
    completion: { passed, total: checks.length, label: (KIND_LABELS[kind] || kind) + '交付闭环（非创意验收）' },
    checks, nextAction: nextActionOf(task, kind, progress.next, state), facts,
  }
}

export function renderTaskStatus(status) {
  if (status.kind === 'scene') return renderSceneStatus(status)
  const lines = [
    '任务状态 ' + status.taskId + (status.title ? '「' + status.title + '」' : '') + ' · ' + (KIND_LABELS[status.kind] || status.kind) + ' · digest ' + String(status.digest || '').slice(0, 23) + '…',
    status.brief ? '目标摘要：' + status.brief.replace(/\s+/g, ' ').slice(0, 100) + (status.brief.length > 100 ? '…' : '') : '目标：尚未写 task_brief',
    '交付闭环：' + status.completion.passed + '/' + status.completion.total + '（' + status.completion.label + '）',
    ...status.checks.map((check) => (check.ok ? '✓ ' : '✗ ') + check.label + '：' + check.detail),
  ]
  const next = status.nextAction
  lines.push(next.action === 'done' ? '下一步：已完成当前确认/导出/交付。' : '下一步：' + next.tool + '(' + JSON.stringify(next.args) + ') — ' + next.why)
  lines.push('说明：交付 gate 不判断创意质量；复核用对应 review/probe 或人看。')
  return lines.join('\n')
}
