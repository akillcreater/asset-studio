/**
 * 偏移检查（D-019）：把"产物是否偏移"的判据聚合成一份可读清单。
 *
 * 判据（spec/00-principles.md §9）：
 *   内容 sha / 位置 bbox / 数量 / 顺序 / 血缘（导出是否过期）/ 文件是否存在
 *
 * 输出是事实，不做判断：每项给 expected / actual / hint，由人或智能体决定怎么处理。
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { canvasStaleForExport } from './confirm.js'
import { deliverableExportDigest, deliverableState } from './deliverables.js'

const KEY = (item) => String(item.resultId) + '#' + String(item.index)

function layerAbs(workspaceDir, task, keep) {
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  const round = rounds.find((row) => row.id === keep.resultId)
  if (!round) return ''
  const layer = (round.layers || []).find((row) => row.index === keep.index)
  if (!layer) return ''
  const rel = String(layer.path || '')
  if (path.isAbsolute(rel)) return rel
  return rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, round.dir || '', rel)
}

export function auditTask({ workspaceDir, task }) {
  if (task.deliverableKind === 'sprite') return auditSpriteTask({ workspaceDir, task })
  if (task.deliverableKind === 'scene') return auditSceneTask({ workspaceDir, task })
  const keeps = (task.keeps || []).slice()
  const state = deliverableState(task, workspaceDir)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  // 与"最近一次签收"比，而不是"与当前 digest 匹配的那次"——否则一改文件就没有比对基线了
  const latest = state.decision || (decisions.length ? decisions[decisions.length - 1] : null)
  const items = []

  // 文件缺失（与确认无关，永远查）
  for (const keep of keeps) {
    const abs = layerAbs(workspaceDir, task, keep)
    if (!abs || !fs.existsSync(abs)) {
      items.push({
        type: 'missing', level: 'error', object: KEY(keep),
        expected: '文件存在', actual: abs ? '文件不存在' : '清单里找不到这一层',
        hint: '层文件被外部删除/移动；可在轮次里重跑或从 git 恢复',
      })
    }
  }

  if (!latest) {
    items.push({ type: 'confirm', level: 'warn', object: '(整版)', expected: '已签收', actual: '未确认', hint: '点「确认这版」或 task_confirm' })
  } else {
    if (!state.confirmed) {
      items.push({ type: 'confirm', level: 'warn', object: latest.id, expected: '当前层栈 == 签收时的快照', actual: '当前层栈与签收不一致（见下列各项）', hint: '处理完偏移后重新「确认这版」' })
    }
    const snap = Array.isArray(latest.snapshot) ? latest.snapshot : null
    if (!snap) {
      items.push({ type: 'confirm', level: 'info', object: latest.id, expected: '逐项快照', actual: '旧确认记录（无 snapshot）', hint: '这一版确认早于 4.9，只能比对数量/顺序；再确认一次即可获得逐项比对' })
    }

    // 数量 / 顺序（有 snapshot 或至少 stack）
    const expectedKeys = (latest.stack || []).map(KEY)
    const actualKeys = keeps.map(KEY)
    if (expectedKeys.length !== actualKeys.length) {
      items.push({ type: 'count', level: 'warn', object: '(整版)', expected: expectedKeys.length + ' 层', actual: actualKeys.length + ' 层', hint: '层栈数量与签收时不同' })
    }
    if (expectedKeys.join(',') !== actualKeys.join(',')) {
      items.push({ type: 'order', level: 'warn', object: '(整版)', expected: expectedKeys.join(' → '), actual: actualKeys.join(' → '), hint: '叠放顺序或成员与签收时不同' })
    }

    // 逐项：内容 sha / 位置 bbox
    if (snap) {
      for (const row of snap) {
        const keep = keeps.find((item) => item.resultId === row.resultId && item.index === row.index)
        if (!keep) continue // 已移出，由 count/order 覆盖
        const abs = layerAbs(workspaceDir, task, keep)
        const actualSha = abs && fs.existsSync(abs) ? createHash('sha256').update(fs.readFileSync(abs)).digest('hex') : ''
        if (row.sha256 && actualSha && row.sha256 !== actualSha) {
          items.push({ type: 'content', level: 'error', object: KEY(row) + ' · 内容', expected: String(row.sha256).slice(0, 12) + '…', actual: String(actualSha).slice(0, 12) + '…', hint: '签名后这一层被改过（外部编辑或重跑覆盖）；确认需重新签' })
        }
        const box = keep.bbox || null
        if (row.bbox && box) {
          const same = ['x', 'y', 'w', 'h'].every((key) => Number(row.bbox[key]) === Number(box[key]))
          if (!same) {
            items.push({
              type: 'position', level: 'warn', object: KEY(row) + ' · 位置',
              expected: '(' + row.bbox.x + ',' + row.bbox.y + ') ' + row.bbox.w + '×' + row.bbox.h,
              actual: '(' + box.x + ',' + box.y + ') ' + box.w + '×' + box.h,
              hint: '位置与签收时不同；确认需重新签',
            })
          }
        }
      }
    }
  }

  // 血缘：导出是否还对得上当前层栈
  const exportsList = ((task.stages || []).find((stage) => stage.id === 'export') || {}).results || []
  const lastExport = exportsList.length ? exportsList[exportsList.length - 1] : null
  if (lastExport && ((lastExport.keepsDigest && lastExport.keepsDigest !== state.digest) || canvasStaleForExport(task, lastExport))) {
    items.push({ type: 'lineage', level: 'warn', object: lastExport.id, expected: '与当前层栈/画布一致', actual: '导出后层栈/层文件/画布变过', hint: '重新导出后再交付' })
  }

  const counts = items.reduce((acc, item) => { acc[item.type] = (acc[item.type] || 0) + 1; return acc }, {})
  const level = items.some((item) => item.level === 'error') ? 'error' : items.some((item) => item.level === 'warn') ? 'warn' : 'ok'
  return {
    taskId: task.id,
    digest: state.digest,
    decisionId: latest ? latest.id : null,
    ok: level === 'ok',
    level,
    counts,
    summary: level === 'ok'
      ? '没有发现偏移（' + keeps.length + ' 层与签收一致）'
      : '发现 ' + items.length + ' 项偏移：' + Object.entries(counts).map(([key, num]) => key + '×' + num).join('、'),
    items,
  }
}

/** sprite 任务的偏移检查：版本/确认/导出过期；不套用 layer 的 keeps 比较。 */
function auditSpriteTask({ workspaceDir, task }) {
  const state = deliverableState(task, workspaceDir)
  const decisions = (Array.isArray(task.decisions) ? task.decisions : []).filter((item) => item && (item.kind === 'sprite' || item.deliverableKind === 'sprite'))
  const latest = state.decision || (decisions.length ? decisions[decisions.length - 1] : null)
  const items = []
  if (!latest) items.push({ type: 'confirm', level: 'warn', object: '(整版)', expected: '已签收', actual: '未确认', hint: '点「确认这版」或 task_confirm' })
  else if (!state.confirmed) items.push({ type: 'confirm', level: 'warn', object: latest.id, expected: '当前精灵版本 == 签收时版本', actual: '当前版本/资产状态与签收不一致', hint: '确认当前版本后再导出/交付' })
  const exportsList = ((task.stages || []).find((stage) => stage.id === 'export') || {}).results || []
  const lastExport = exportsList.length ? exportsList[exportsList.length - 1] : null
  if (lastExport && String(deliverableExportDigest(lastExport)) !== String(state.digest || '')) {
    items.push({ type: 'lineage', level: 'warn', object: lastExport.id, expected: '与当前精灵版本一致', actual: '导出后精灵版本变过', hint: '重新导出后再交付' })
  }
  const counts = items.reduce((acc, item) => { acc[item.type] = (acc[item.type] || 0) + 1; return acc }, {})
  const level = items.some((item) => item.level === 'error') ? 'error' : items.some((item) => item.level === 'warn') ? 'warn' : 'ok'
  return {
    taskId: task.id, digest: state.digest, decisionId: latest ? latest.id : null,
    ok: level === 'ok', level, counts,
    summary: level === 'ok' ? ('没有发现偏移（精灵 ' + state.sprite.assetId + ' v' + state.sprite.version + ' 与签收一致）') : ('发现 ' + items.length + ' 项偏移：' + Object.entries(counts).map(([key, num]) => key + '×' + num).join('、')),
    items,
  }
}

/** 场景任务的偏移检查：缺失引用 / 确认过期 / 导出过期。 */
function auditSceneTask({ workspaceDir, task }) {
  const state = deliverableState(task, workspaceDir)
  const decisions = (Array.isArray(task.decisions) ? task.decisions : []).filter((item) => item && (item.kind === 'scene' || item.deliverableKind === 'scene'))
  const latest = state.decision || (decisions.length ? decisions[decisions.length - 1] : null)
  const items = []
  for (const problem of (state.scene && state.scene.problems) || []) {
    items.push({ type: 'missing', level: 'error', object: problem.clipId, expected: '引用的资产版本存在', actual: problem.message, hint: '补回资产/版本，或改 clip 的资产引用后再确认' })
  }
  if (!latest) items.push({ type: 'confirm', level: 'warn', object: '(整版)', expected: '已签收', actual: '未确认', hint: '点「确认这版」或 task_confirm' })
  else if (!state.confirmed) items.push({ type: 'confirm', level: 'warn', object: latest.id, expected: '当前场景快照 == 签收时场景快照', actual: '当前场景与签收不一致或引用缺失', hint: '处理完变更后重新「确认这版」' })
  const exportsList = ((task.stages || []).find((stage) => stage.id === 'export') || {}).results || []
  const lastExport = exportsList.length ? exportsList[exportsList.length - 1] : null
  if (lastExport && String(deliverableExportDigest(lastExport)) !== String(state.digest || '')) {
    items.push({ type: 'lineage', level: 'warn', object: lastExport.id, expected: '与当前场景快照一致', actual: '导出后场景变过', hint: '重新导出后再交付' })
  }
  const counts = items.reduce((acc, item) => { acc[item.type] = (acc[item.type] || 0) + 1; return acc }, {})
  const level = items.some((item) => item.level === 'error') ? 'error' : items.some((item) => item.level === 'warn') ? 'warn' : 'ok'
  const sc = state.scene || {}
  return {
    taskId: task.id, digest: state.digest, decisionId: latest ? latest.id : null,
    ok: level === 'ok', level, counts,
    summary: level === 'ok' ? ('没有发现偏移（' + String(sc.clipCount || 0) + ' 视觉 clip + ' + String(sc.audioClipCount || 0) + ' 音频 clip 与签收一致）') : ('发现 ' + items.length + ' 项偏移：' + Object.entries(counts).map(([key, num]) => key + '×' + num).join('、')),
    items,
  }
}
