/**
 * 任务可见工作链：输入 → 产出 → 确认 → 导出 → 交付。
 *
 * 这是顶部进度、任务列表、流程弹窗和下一步按钮的唯一来源。
 * 计数只算「当前有效」的状态：旧确认 / 旧导出 / 旧交付不算完成。
 */
import { canvasStaleForExport, isConfirmed } from './confirm.js'

const STEP_LABELS = { input: '输入', layers: '产出', confirm: '确认', export: '导出', deliver: '交付' }
const TOTAL = 5

function stageOf(task, id) {
  return ((task.stages || []).find((stage) => stage.id === id) || { id, status: 'pending', results: [] })
}

function stageProblem(stage) {
  return ['needs-fix', 'blocked', 'failed', 'error'].includes(String(stage.status || ''))
}

/** @param {object} task @param {object|null} [confirmState] 可复用已算好的确认态，避免重复 hash。 */
export function taskProgress(task, confirmState = null) {
  if (task && task.deliverableKind === 'scene') {
    const state = confirmState || { confirmed: false, digest: '', scene: null }
    const sc = state.scene || {}
    const clipCount = Number(sc.clipCount || 0) + Number(sc.audioClipCount || 0) + Number(sc.codeLayerCount || 0) + Number(sc.actorClipCount || 0)
    const confirmed = state.confirmed === true
    const exportStage = stageOf(task, 'export')
    const exports = exportStage.results || []
    const lastExport = exports.length ? exports[exports.length - 1] : null
    const exportDigestOk = Boolean(lastExport) && (String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === String(state.digest || '')
      || Boolean(state.decision && String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === String(state.decision.digest || '')))
    const exportDone = Boolean(confirmed && lastExport && exportDigestOk)
    const deliverStage = stageOf(task, 'deliver')
    const delivers = deliverStage.results || []
    const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null
    const deliverDone = Boolean(exportDone && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
    const missing = Number(sc.missingReferenceCount || 0)
    const hasClips = clipCount > 0
    const steps = [
      { id: 'input', label: '素材', status: hasClips ? 'done' : 'pending', statusLabel: hasClips ? '已加入' : '待添加' },
      { id: 'layers', label: '编排', status: missing ? 'blocked' : hasClips ? 'done' : 'pending', statusLabel: missing ? '引用缺失' : hasClips ? clipCount + ' clip' : '待编排' },
      { id: 'confirm', label: '确认', status: confirmed ? 'done' : (task.decisions || []).length ? 'expired' : 'pending', statusLabel: confirmed ? '已确认' : ((task.decisions || []).length ? '已过期' : '待确认') },
      { id: 'export', label: '导出', status: exportDone ? 'done' : exports.length ? 'expired' : 'pending', statusLabel: exportDone ? '完成' : (exports.length ? '已过期' : '待导出') },
      { id: 'deliver', label: '交付', status: deliverDone ? 'done' : delivers.length ? 'expired' : 'pending', statusLabel: deliverDone ? '已交付' : (delivers.length ? '已过期' : '待交付') },
    ]
    let next = null
    if (!hasClips) next = { id: 'layers', label: '添加 clip' }
    else if (missing) next = { id: 'layers', label: '修引用' }
    else if (!confirmed) next = { id: 'confirm', label: '确认这版' }
    else if (!exportDone) next = { id: 'export', label: '导出' }
    else if (!deliverDone) next = { id: 'deliver', label: '交付' }
    return {
      total: steps.length, doneCount: steps.filter((item) => item.status === 'done').length,
      stateLabel: next === null ? '已交付' : next.label === '确认这版' ? '待确认' : next.label === '导出' ? '待导出' : next.label === '交付' ? '待交付' : hasClips ? '待确认' : '待编排',
      steps, next,
    }
  }
  if (task && task.deliverableKind === 'sprite') {
    const state = confirmState || { confirmed: false, digest: '', sprite: null }
    const confirmed = state.confirmed === true
    const sprite = state.sprite || {}
    const exportStage = stageOf(task, 'export')
    const exports = exportStage.results || []
    const lastExport = exports.length ? exports[exports.length - 1] : null
    const exportDigestOk = Boolean(lastExport) && String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === String(state.digest || '')
    const exportDone = Boolean(confirmed && lastExport && exportDigestOk)
    const deliverStage = stageOf(task, 'deliver')
    const delivers = deliverStage.results || []
    const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null
    const deliverDone = Boolean(exportDone && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
    const spriteDone = Boolean(task.spriteAssetId)
    const steps = [
      { id: 'input', label: '输入', status: spriteDone ? 'done' : 'pending', statusLabel: spriteDone ? '已关联精灵' : '待关联' },
      { id: 'layers', label: '资产', status: spriteDone ? 'done' : 'pending', statusLabel: spriteDone ? ('精灵 v' + String(sprite.version || '?')) : '待导入' },
      { id: 'confirm', label: '确认', status: confirmed ? 'done' : (task.decisions || []).length ? 'expired' : 'pending', statusLabel: confirmed ? '已确认' : ((task.decisions || []).length ? '已过期' : '待确认') },
      { id: 'export', label: '导出', status: exportDone ? 'done' : exports.length ? 'expired' : 'pending', statusLabel: exportDone ? '完成' : (exports.length ? '已过期' : '待导出') },
      { id: 'deliver', label: '交付', status: deliverDone ? 'done' : delivers.length ? 'expired' : 'pending', statusLabel: deliverDone ? '已交付' : (delivers.length ? '已过期' : '待交付') },
    ]
    let next = null
    if (!spriteDone) next = { id: 'input', label: '关联精灵' }
    else if (!confirmed) next = { id: 'confirm', label: '确认这版' }
    else if (!exportDone) next = { id: 'export', label: '导出' }
    else if (!deliverDone) next = { id: 'deliver', label: '交付' }
    return { total: TOTAL, doneCount: steps.filter((item) => item.status === 'done').length, stateLabel: next === null ? '已交付' : next.label === '确认这版' ? '待确认' : next.label === '导出' ? '待导出' : next.label === '交付' ? '待交付' : '待关联', steps, next }
  }
  if (task && task.deliverableKind === 'audio') {
    const state = confirmState || { confirmed: false, digest: '' }
    const confirmed = state.confirmed === true
    const inputs = (task.inputs || []).filter((item) => !item.removedAt)
    const rounds = stageOf(task, 'layers').results || []
    const keeps = task.keeps || []
    const audioCount = rounds.reduce((sum, round) => sum + (round.audios || []).length, 0)
    const exportStage = stageOf(task, 'export')
    const exports = exportStage.results || []
    const deliverStage = stageOf(task, 'deliver')
    const delivers = deliverStage.results || []
    const lastExport = exports.length ? exports[exports.length - 1] : null
    const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null
    const exportDone = Boolean(confirmed && lastExport && String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === String(state.digest || ''))
    const deliverDone = Boolean(exportDone && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
    const hasRounds = rounds.length > 0
    const hasKeeps = keeps.length > 0
    const steps = [
      { id: 'input', label: '输入', status: inputs.length > 0 || hasRounds ? 'done' : 'pending', statusLabel: inputs.length > 0 ? '完成' : hasRounds ? '直接产出' : '可选' },
      { id: 'layers', label: '轮次', status: hasKeeps ? 'done' : 'pending', statusLabel: hasKeeps ? '已选 ' + keeps.length + ' 条' : hasRounds ? '待选择' : '待产出' },
      { id: 'confirm', label: '确认', status: confirmed ? 'done' : (task.decisions || []).length ? 'expired' : 'pending', statusLabel: confirmed ? '已确认' : ((task.decisions || []).length ? '已过期' : '待确认') },
      { id: 'export', label: '导出', status: exportDone ? 'done' : exports.length ? 'expired' : 'pending', statusLabel: exportDone ? '完成' : (exports.length ? '已过期' : '待导出') },
      { id: 'deliver', label: '交付', status: deliverDone ? 'done' : delivers.length ? 'expired' : 'pending', statusLabel: deliverDone ? '已交付' : (delivers.length ? '已过期' : '待交付') },
    ]
    let next = null
    if (!hasRounds) next = { id: 'layers', label: '开始产出' }
    else if (!hasKeeps) next = { id: 'layers', label: '选择音频' }
    else if (!confirmed) next = { id: 'confirm', label: '确认这版' }
    else if (!exportDone) next = { id: 'export', label: '导出' }
    else if (!deliverDone) next = { id: 'deliver', label: '交付' }
    const stateLabel = next === null ? '已交付'
      : next.id === 'layers' ? (hasRounds ? '待选择' : '待产出')
        : next.id === 'confirm' ? '待确认' : next.id === 'export' ? '待导出' : '待交付'
    return { total: TOTAL, doneCount: steps.filter((item) => item.status === 'done').length, stateLabel, steps, next }
  }
  const state = confirmState || null
  const confirmedState = state || { confirmed: false, digest: '' }
  const inputs = (task.inputs || []).filter((item) => !item.removedAt)
  const layersStage = stageOf(task, 'layers')
  const layerResults = layersStage.results || []
  const keeps = task.keeps || []
  const decisions = task.decisions || []
  const exportStage = stageOf(task, 'export')
  const exports = exportStage.results || []
  const deliverStage = stageOf(task, 'deliver')
  const delivers = deliverStage.results || []
  const lastExport = exports.length ? exports[exports.length - 1] : null
  const lastDeliver = delivers.length ? delivers[delivers.length - 1] : null

  const inputDone = inputs.length > 0
  const layersDone = keeps.length > 0
  const confirmed = confirmedState.confirmed === true
  const exportDigestOk = Boolean(lastExport) && (!lastExport.keepsDigest || String(lastExport.keepsDigest) === String(confirmedState.digest || ''))
  const exportDone = Boolean(confirmed && lastExport && exportDigestOk && !canvasStaleForExport(task, lastExport))
  const deliverDone = Boolean(exportDone && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))

  const inputStage = stageOf(task, 'input')
  const inputStatus = inputDone ? 'done' : inputStage.status === 'running' ? 'running' : stageProblem(inputStage) ? 'blocked' : 'pending'
  const layersStatus = layersDone ? 'done' : layersStage.status === 'running' ? 'running' : stageProblem(layersStage) ? 'blocked' : 'pending'
  const confirmStatus = confirmed ? 'done' : decisions.length > 0 ? 'expired' : 'pending'
  const exportStatus = exportDone ? 'done' : exportStage.status === 'running' ? 'running' : stageProblem(exportStage) ? 'blocked' : exports.length > 0 ? 'expired' : 'pending'
  const deliverStatus = deliverDone ? 'done' : deliverStage.status === 'running' ? 'running' : stageProblem(deliverStage) ? 'blocked' : delivers.length > 0 ? 'expired' : 'pending'

  const step = (id, status, statusLabel) => ({ id, label: STEP_LABELS[id], status, statusLabel })
  const steps = [
    step('input', inputStatus, inputDone ? '完成' : inputStatus === 'running' ? '进行中' : inputStatus === 'blocked' ? '阻塞' : '待输入'),
    step('layers', layersStatus, layersDone ? '完成' : layersStatus === 'running' ? '进行中' : layersStatus === 'blocked' ? '阻塞' : layerResults.length > 0 ? '待选层' : '待产出'),
    step('confirm', confirmStatus, confirmed ? '已确认' : confirmStatus === 'expired' ? '已过期' : '待确认'),
    step('export', exportStatus, exportDone ? '完成' : exportStatus === 'running' ? '进行中' : exportStatus === 'blocked' ? '阻塞' : exportStatus === 'expired' ? '已过期' : '待导出'),
    step('deliver', deliverStatus, deliverDone ? '已交付' : deliverStatus === 'running' ? '进行中' : deliverStatus === 'blocked' ? '阻塞' : deliverStatus === 'expired' ? '已过期' : '待交付'),
  ]

  let next = null
  if (!inputDone) next = { id: 'input', label: '添加输入' }
  else if (layerResults.length === 0) next = { id: 'layers', label: '开始产出' }
  else if (!layersDone) next = { id: 'layers', label: '去层栈选层' }
  else if (!confirmed) next = { id: 'confirm', label: '确认这版' }
  else if (!exportDone) next = { id: 'export', label: '导出' }
  else if (!deliverDone) next = { id: 'deliver', label: '交付' }

  const stateLabel = next === null ? '已交付' : next.label === '添加输入' ? '待输入' : next.label === '开始产出' ? '待产出' : next.label === '去层栈选层' ? '待选层' : next.label === '确认这版' ? '待确认' : next.label === '导出' ? '待导出' : '待交付'

  return {
    total: TOTAL,
    doneCount: steps.filter((item) => item.status === 'done').length,
    stateLabel,
    steps,
    next,
  }
}
