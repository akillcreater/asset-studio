/**
 * 流程弹窗：5 步（输入 → 产出 → 确认 → 导出 → 交付）节点图 / 节点详情 / 跳段。
 * 节点与下一步只消费 Host 的 task.progress，不自己推导状态。
 */
import { React, h } from '../react.js'
import { getStyles } from '../tokens.js'
import { Btn, Modal, fmtTime } from '../controls.js'
import { mark } from '../log.js'

export function flowNodes(task) {
  const progress = task && task.progress
  if (!progress || !Array.isArray(progress.steps)) return []
  const stageOf = (id) => ((task.stages || []).find((item) => item.id === id) || { results: [] })
  const lastOf = (id) => {
    const list = stageOf(id).results || []
    return list.length ? list[list.length - 1] : null
  }
  return progress.steps.map((step) => {
    let detail = ''
    if (step.id === 'input') {
      const count = (task.inputs || []).filter((item) => !item.removedAt).length
      detail = count > 0 ? count + ' 张输入' : '未开始'
    } else if (step.id === 'layers') {
      const list = stageOf('layers').results || []
      detail = list.length ? list.length + ' 轮 · ' + list[list.length - 1].id : '未开始'
    } else if (step.id === 'confirm') {
      const decision = (task.confirm && task.confirm.decision) || null
      detail = decision ? decision.id : step.status === 'expired' ? '确认已过期' : '未确认'
    } else if (step.id === 'export') {
      const list = stageOf('export').results || []
      const last = list.length ? list[list.length - 1] : null
      detail = last ? list.length + ' 次 · ' + ((last.files || []).length) + ' 个文件' : '未开始'
    } else if (step.id === 'deliver') {
      const list = stageOf('deliver').results || []
      const last = list.length ? list[list.length - 1] : null
      detail = last ? '最新 ' + last.id : '未开始'
    }
    return { id: step.id, label: step.label, state: step.status, statusLabel: step.statusLabel, detail, reason: '' }
  })
}

export function flowDetailRows(task, id) {
  const stages = (task && task.stages) || []
  const stage = stages.find((item) => item.id === id) || {}
  const rows = []
  if (id === 'input') {
    const inputs = (task.inputs || []).filter((item) => !item.removedAt)
    if (!inputs.length) return [['状态', '还没有输入']]
    for (const item of inputs) {
      rows.push([item.id, String(item.name || item.path || '') + ' · ' + String(item.role || 'input') + (item.supersededBy ? ' · 已被替换' : '')])
    }
    return rows
  }
  if (id === 'confirm') {
    const decision = (task.confirm && task.confirm.decision) || null
    const decisions = task.decisions || []
    const last = decision || decisions[decisions.length - 1] || null
    if (!last) return [['状态', '还没有确认']]
    rows.push(['状态', decision ? '当前有效' : '已过期 / 与当前层栈不匹配'])
    rows.push(['确认', String(last.id || '')])
    rows.push(['摘要', String(last.digest || '').slice(0, 22)])
    rows.push(['谁写的', (last.by || '?') + ' · ' + fmtTime(last.at)])
    if (last.note) rows.push(['依据', String(last.note)])
    if (last.canvas) rows.push(['画布', last.canvas.w + '×' + last.canvas.h])
    return rows
  }
  if (id === 'layers') {
    const list = stage.results || []
    if (!list.length) return [['状态', '还没有产出结果']]
    for (const item of list) {
      const p = item.params || {}
      const side = Array.isArray(p.maxSide) ? Math.max.apply(null, p.maxSide) : p.maxSide
      const rec = item.reconstruction && item.reconstruction.mean_abs_diff
      rows.push([item.id,
        (p.layers === undefined ? '?' : p.layers) + ' 层 · ' + (p.steps === undefined ? '?' : p.steps) + ' 步 · 长边 ' + (side === undefined ? '?' : side) +
        ' · ' + Math.round((item.elapsedMs || 0) / 1000) + 's · 还原 ' + (rec === undefined ? '?' : rec)])
    }
    return rows
  }
  if (id === 'export') {
    const list = stage.results || []
    if (!list.length) return [['状态', '还没有导出']]
    for (const item of list) {
      rows.push([item.id, ((item.files || []).length) + ' 个文件 · ' + String(item.formats || '') + ' · ' + String(item.dir || '') + (item.stackStale ? ' · 已过期' : '')])
    }
    return rows
  }
  if (id === 'deliver') {
    const list = stage.results || []
    if (!list.length) return [['状态', '还没有交付']]
    for (const item of list) {
      rows.push([item.id, '导出 ' + String(item.exportId || '—') + ' · ' + String(item.fileCount || 0) + ' 个文件 · ' + fmtTime(item.createdAt)])
    }
    return rows
  }
  rows.push(['状态', stage.status || 'pending'])
  return rows
}

export function FlowModal(props) {
  const S = props.S || getStyles()
  const [detailId, setDetailId] = React.useState('')
  if (props.open !== true) return null
  const processing = !props.task || !props.task.progress
  const progress = props.task && props.task.progress ? props.task.progress : { total: 5, doneCount: 0, stateLabel: '', steps: [], next: null }
  const nodes = flowNodes(props.task)
  const toneOf = (state) => state === 'done' ? S.ok : state === 'running' ? S.accent : state === 'blocked' || state === 'expired' ? S.warn : S.muted
  const wide = (typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1200) >= 780

  const boxW = wide ? 120 : 282
  const boxH = 66
  const gapX = wide ? 18 : 46
  const gapY = 34
  const pad = 14
  const headH = 26
  const width = wide ? (Math.max(1, nodes.length) * boxW + (Math.max(1, nodes.length) - 1) * gapX + pad * 2) : (boxW + pad * 2)
  const height = wide ? (pad + headH + boxH + 46) : (Math.max(1, nodes.length) * (boxH + gapY) + pad * 2)

  const posOf = (index) => (wide
    ? { x: pad + index * (boxW + gapX), y: pad + headH }
    : { x: pad, y: pad + index * (boxH + gapY) })

  const arrow = (from, to) => (wide
    ? 'M ' + (from.x + boxW) + ' ' + (from.y + boxH / 2) + ' H ' + (to.x - 8)
    : 'M ' + (from.x + boxW / 2) + ' ' + (from.y + boxH) + ' V ' + (to.y - 8))

  const parts = []
  if (!processing) {
    parts.push(h('defs', { key: 'defs' }, [
      h('marker', {
        key: 'm', id: 'dshas-arrow', viewBox: '0 0 8 8', refX: 7, refY: 4,
        markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse',
      }, h('path', { d: 'M 0 0 L 8 4 L 0 8 z', fill: S.muted })),
    ]))
    nodes.forEach((node, index) => {
      const pos = posOf(index)
      if (index > 0) {
        parts.push(h('path', {
          key: 'edge-' + node.id, d: arrow(posOf(index - 1), pos),
          stroke: S.muted, strokeWidth: 1.2, fill: 'none', markerEnd: 'url(#dshas-arrow)',
        }))
      }
    })
    nodes.forEach((node, index) => {
      const pos = posOf(index)
      const tone = toneOf(node.state)
      const group = []
      group.push(h('rect', {
        key: 'bg', x: pos.x, y: pos.y, width: boxW, height: boxH, rx: 8,
        fill: S.float, stroke: node.state === 'blocked' || node.state === 'expired' ? tone : S.line2, strokeWidth: 0.8,
      }))
      group.push(h('rect', { key: 'accent', x: pos.x, y: pos.y, width: 4, height: boxH, rx: 2, fill: tone }))
      group.push(h('text', { key: 't', x: pos.x + 14, y: pos.y + 22, fill: S.text, fontSize: 13, fontWeight: 600 }, node.label))
      group.push(h('text', { key: 's', x: pos.x + 14, y: pos.y + 42, fill: tone, fontSize: 11, fontWeight: 600 }, node.statusLabel))
      group.push(h('text', { key: 'd', x: pos.x + 14, y: pos.y + 56, fill: S.muted, fontSize: 10 }, String(node.detail || '').slice(0, wide ? 14 : 34)))
      parts.push(h('g', {
        key: 'node-' + node.id, style: { cursor: 'pointer' },
        onClick: () => { if (props.onJump) props.onJump(node.id) },
        onContextMenu: (event) => {
          try {
            if (event && event.preventDefault) event.preventDefault()
            setDetailId((current) => (current === node.id ? '' : node.id))
          } catch (failure) {
            mark('flow-context-fail', String((failure && failure.stack) || failure).slice(0, 300))
          }
        },
      }, group))
    })
  }

  const detailNode = nodes.find((node) => node.id === detailId) || null
  let detailRows = []
  let detailError = ''
  if (detailNode) {
    try { detailRows = flowDetailRows(props.task, detailNode.id) } catch (failure) {
      detailError = String((failure && failure.message) || failure)
      mark('flow-detail-fail', detailError)
    }
  }
  const detailCard = detailNode
    ? h('div', { key: 'detail', style: { background: S.card, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: '8px 10px', marginTop: 12 } }, [
      h('div', { key: 'h', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium, marginBottom: 6 } },
        detailNode.label + ' 详情（右键切回）'),
      detailError !== '' ? h('div', { key: 'err', style: S.error }, '详情读取失败：' + detailError) : null,
      ...detailRows.map(([label, value], index) => h('div', {
        key: 'row' + index,
        style: { display: 'flex', gap: 8, fontSize: S.fontSm, padding: '2px 0' },
      }, [
        h('span', { key: 'l', style: { color: S.muted, flex: '0 0 auto', minWidth: 56 } }, label),
        h('span', { key: 'v', style: { color: S.text, wordBreak: 'break-all' } }, String(value)),
      ])),
    ])
    : h('div', { key: 'hint', style: { ...S.hint, marginTop: 10 } }, '左键节点跳转 · 右键看详情')

  const blocked = nodes.filter((node) => node.state === 'blocked')
  const running = nodes.filter((node) => node.state === 'running')
  const next = progress.next || null
  const nextHint = blocked.length
    ? '卡在：' + blocked.map((node) => node.label + '（' + (node.statusLabel || '阻塞') + '）').join('；')
    : running.length
      ? '正在执行：' + running.map((node) => node.label).join('、')
      : next ? '当前：' + progress.stateLabel : '已完成全部步骤'
  const legend = h('div', { key: 'legend', style: { ...S.hint, display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10 } }, [
    h('span', { key: 'd', style: { color: S.ok } }, '● 完成'),
    h('span', { key: 'r', style: { color: S.accent } }, '● 进行中'),
    h('span', { key: 'b', style: { color: S.warn } }, '● 阻塞 / 过期'),
    h('span', { key: 'p', style: { color: S.muted } }, '● 待处理'),
  ])
  const footer = next
    ? [h(Btn, { key: 'next', variant: 'primary', 'data-probe': 'flow-next', onClick: () => { if (props.onJump) props.onJump(next.id) } }, next.label)]
    : undefined

  return h(Modal, {
    open: true, S, size: 'wide', title: '流程状态' + (props.task ? ' · ' + props.task.title : ''),
    onClose: props.onClose, footer,
  }, [
    processing
      ? h('div', { key: 'loading', style: S.hint }, '加载中…')
      : h('div', { key: 'scroll', className: 'dshas-scroll', style: { overflowX: 'auto', overflowY: 'hidden' } },
        h('svg', { key: 'svg', width, height, viewBox: '0 0 ' + width + ' ' + height, style: { display: 'block', maxWidth: 'none' } }, parts)),
    !processing ? detailCard : null,
    h('div', { key: 'now', style: { ...S.hint, marginTop: 10, color: S.text } }, nextHint),
    legend,
  ])
}
