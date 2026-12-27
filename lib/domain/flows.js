/**
 * B-86 工作区制作流程（Flow v0，agent-first）。
 *
 * Flow 是 workspace 级多任务生产关系：节点就是 taskId（不再造 nodeId），边记录
 * fromTask → artifact（文本标签）→ toTask，并在创建时 pin 上游当前已确认的 digest。
 * 状态每次读取时由 task_status + pin 推导；不写回任务、不自动重跑下游。
 */
import fs from 'node:fs'
import path from 'node:path'

import { getTask } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import { computeTaskStatus } from './task-status.js'

export const FLOW_STATUSES = ['active', 'done', 'archived']
export const FLOW_NODE_STATES = ['done', 'ready', 'waiting', 'stale', 'needs_pin', 'blocked', 'missing']

const CONFIRMED_ACTIONS = new Set(['export', 'deliver', 'done'])

export function flowsFile(workspaceDir) { return path.join(workspaceDir, '.assetstudio', 'flows.json') }

function freshDoc() { return { version: 1, revision: 0, nextFlow: 1, nextEdge: 1, flows: [], updatedAt: '' } }

function clean(value, max = 300) { return String(value === undefined || value === null ? '' : value).trim().slice(0, max) }

export function readFlowDoc(workspaceDir) {
  const file = flowsFile(workspaceDir)
  if (!fs.existsSync(file)) return freshDoc()
  let raw
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (error) { throw new Error('flows.json 无法解析：' + String((error && error.message) || error)) }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.flows)) throw new Error('flows.json 格式无效：缺少 flows 数组')
  return {
    version: 1, revision: Number(raw.revision) || 0, nextFlow: Number(raw.nextFlow) || 1, nextEdge: Number(raw.nextEdge) || 1,
    flows: raw.flows.map((flow) => ({
      ...flow,
      nodes: Array.isArray(flow.nodes) ? flow.nodes : [],
      edges: Array.isArray(flow.edges) ? flow.edges : [],
    })),
    updatedAt: raw.updatedAt || '',
  }
}

export function writeFlowDoc(workspaceDir, doc) {
  const file = flowsFile(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n', 'utf8')
}

function taskContext(workspaceDir, taskId, cache) {
  if (cache && cache.has(taskId)) return cache.get(taskId)
  let ctx = null
  try {
    const task = getTask(workspaceDir, taskId)
    let status = null
    let statusError = ''
    try { status = computeTaskStatus(task, workspaceDir) } catch (error) { statusError = String((error && error.message) || error) }
    const checks = status && Array.isArray(status.checks) ? status.checks : []
    const confirmCheck = checks.find((check) => check && check.id === 'confirm') || null
    const action = status && status.nextAction ? String(status.nextAction.action || '') : ''
    ctx = {
      task, title: String(task.title || task.id), taskId,
      deliverableKind: String(task.deliverableKind || 'layer-stack'),
      digest: status && status.digest ? String(status.digest) : '',
      confirmed: Boolean((confirmCheck && confirmCheck.ok) || CONFIRMED_ACTIONS.has(action) || (status && status.completed)),
      completed: Boolean(status && status.completed),
      nextAction: status && status.nextAction ? status.nextAction : null,
      status, statusError,
    }
  } catch (error) {
    ctx = null
  }
  if (cache) cache.set(taskId, ctx)
  return ctx
}

function topoOrder(flow) {
  const ids = flow.nodes.map((node) => String(node.taskId))
  const indegree = new Map(ids.map((id) => [id, 0]))
  const adjacency = new Map(ids.map((id) => [id, []]))
  for (const edge of flow.edges) {
    if (!indegree.has(edge.fromTaskId) || !indegree.has(edge.toTaskId)) continue
    adjacency.get(edge.fromTaskId).push(edge.toTaskId)
    indegree.set(edge.toTaskId, indegree.get(edge.toTaskId) + 1)
  }
  const queue = ids.filter((id) => indegree.get(id) === 0)
  const ordered = []
  while (queue.length) {
    const id = queue.shift()
    ordered.push(id)
    for (const next of adjacency.get(id) || []) {
      indegree.set(next, indegree.get(next) - 1)
      if (indegree.get(next) === 0) queue.push(next)
    }
  }
  for (const id of ids) if (!ordered.includes(id)) ordered.push(id)
  return ordered
}

function hasCycle(flow) {
  const ids = flow.nodes.map((node) => String(node.taskId))
  const adjacency = new Map(ids.map((id) => [id, []]))
  for (const edge of flow.edges) if (adjacency.has(edge.fromTaskId)) adjacency.get(edge.fromTaskId).push(edge.toTaskId)
  const visiting = new Set()
  const done = new Set()
  const visit = (id) => {
    if (visiting.has(id)) return true
    if (done.has(id)) return false
    visiting.add(id)
    for (const next of adjacency.get(id) || []) if (visit(next)) return true
    visiting.delete(id); done.add(id)
    return false
  }
  return ids.some((id) => visit(id))
}

function shortDigest(value) {
  const text = String(value || '')
  return text.length > 22 ? text.slice(0, 22) + '…' : (text || '（无）')
}

function buildFlowView(workspaceDir, doc, flow, cache) {
  const ctxById = new Map()
  for (const node of flow.nodes) ctxById.set(String(node.taskId), taskContext(workspaceDir, String(node.taskId), cache))

  const edges = flow.edges.map((edge) => {
    const ctx = ctxById.get(String(edge.fromTaskId)) || null
    let state = 'ok'
    let stateReason = ''
    if (!ctx) { state = 'missing_source'; stateReason = '上游任务不存在：' + edge.fromTaskId }
    else if (ctx.statusError) { state = 'source_error'; stateReason = '上游状态计算失败：' + ctx.statusError }
    else if (!edge.fromDigest) {
      if (!ctx.confirmed) { state = 'waiting_source'; stateReason = '等待上游 ' + edge.fromTaskId + ' 确认当前交付摘要' + (ctx.nextAction ? '（下一步 ' + String(ctx.nextAction.action || '') + '）' : '') }
      else { state = 'needs_pin'; stateReason = '上游已确认，但这条边还没 pin 产物；请 flow_apply rebind_edge' }
    } else if (String(edge.fromDigest) !== String(ctx.digest)) { state = 'stale'; stateReason = '上游摘要已变：pin ' + shortDigest(edge.fromDigest) + ' → 当前 ' + shortDigest(ctx.digest) + (ctx.confirmed ? '' : '（新摘要尚未确认）') }
    else if (!ctx.confirmed) { state = 'waiting_source'; stateReason = '等待上游 ' + edge.fromTaskId + ' 确认当前交付摘要' + (ctx.nextAction ? '（下一步 ' + String(ctx.nextAction.action || '') + '）' : '') }
    return {
      edgeId: edge.edgeId, fromTaskId: edge.fromTaskId, toTaskId: edge.toTaskId,
      fromTitle: ctx ? ctx.title : String(edge.fromTaskId), artifact: edge.artifact || '',
      fromDigest: edge.fromDigest || '', currentDigest: ctx ? ctx.digest : '', state, stateReason,
      createdAt: edge.createdAt || '', createdBy: edge.createdBy || '', pinnedAt: edge.pinnedAt || '', pinnedBy: edge.pinnedBy || '',
    }
  })

  const incoming = new Map(); const outgoing = new Map()
  for (const edge of edges) {
    if (!incoming.has(edge.toTaskId)) incoming.set(edge.toTaskId, [])
    if (!outgoing.has(edge.fromTaskId)) outgoing.set(edge.fromTaskId, [])
    incoming.get(edge.toTaskId).push(edge)
    outgoing.get(edge.fromTaskId).push(edge)
  }

  const order = topoOrder(flow)
  const nodesById = new Map(flow.nodes.map((node) => [String(node.taskId), node]))
  const nodes = order.map((taskId, index) => {
    const ctx = ctxById.get(taskId) || null
    const ins = incoming.get(taskId) || []
    const outs = outgoing.get(taskId) || []
    let state = 'ready'; let stateReason = '前置输入已齐，可继续本节点'
    if (!ctx) { state = 'missing'; stateReason = '任务不存在（可能已删除或清单被移动）' }
    else if (ctx.statusError) { state = 'blocked'; stateReason = '任务状态计算失败：' + ctx.statusError }
    else if (ins.some((edge) => edge.state === 'stale')) state = 'stale'
    else if (ins.some((edge) => edge.state === 'needs_pin')) state = 'needs_pin'
    else if (ctx.completed) state = 'done'
    else if (ins.some((edge) => edge.state === 'missing_source' || edge.state === 'source_error')) state = 'blocked'
    else if (ins.some((edge) => edge.state === 'waiting_source')) state = 'waiting'

    if (state === 'stale') stateReason = '上游有新版本：' + ins.filter((edge) => edge.state === 'stale').map((edge) => edge.edgeId + ' ' + edge.fromTaskId + ' ' + shortDigest(edge.fromDigest) + '→' + shortDigest(edge.currentDigest)).join('；') + '；先决定是否 rebind_edge'
    else if (state === 'needs_pin') stateReason = '上游产物还没 pin：' + ins.filter((edge) => edge.state === 'needs_pin').map((edge) => edge.edgeId).join('、') + '；用 flow_apply rebind_edge'
    else if (state === 'blocked') stateReason = '上游边阻塞：' + ins.filter((edge) => edge.state === 'missing_source' || edge.state === 'source_error').map((edge) => edge.edgeId).join('、')
    else if (state === 'waiting') stateReason = '等待上游确认：' + ins.filter((edge) => edge.state === 'waiting_source').map((edge) => edge.fromTaskId).join('、')
    else if (state === 'done') stateReason = '当前任务已交付（确认 / 导出 / 交付均匹配）'

    return {
      taskId, order: index + 1, title: ctx ? ctx.title : taskId, deliverableKind: ctx ? ctx.deliverableKind : '',
      state, stateReason, confirmed: Boolean(ctx && ctx.confirmed), completed: Boolean(ctx && ctx.completed),
      digest: ctx ? ctx.digest : '', nextAction: ctx ? ctx.nextAction : null,
      incomingCount: ins.length, outgoingCount: outs.length,
      incomingEdgeIds: ins.map((edge) => edge.edgeId), outgoingEdgeIds: outs.map((edge) => edge.edgeId),
      blockers: ins.filter((edge) => edge.state !== 'ok').map((edge) => ({ edgeId: edge.edgeId, state: edge.state, fromTaskId: edge.fromTaskId, reason: edge.stateReason })),
    }
  })

  const counts = {}
  for (const state of FLOW_NODE_STATES) counts[state] = 0
  for (const node of nodes) counts[node.state] = (counts[node.state] || 0) + 1
  const ready = nodes.filter((node) => node.state === 'ready')
  return {
    flowId: flow.flowId, title: flow.title, goal: flow.goal || '', status: flow.status || 'active',
    createdAt: flow.createdAt || '', updatedAt: flow.updatedAt || '', createdBy: flow.createdBy || '',
    flowRevision: doc.revision, counts, progress: { done: counts.done, total: nodes.length },
    nodes, edges, ready, attention: nodes.filter((node) => node.state !== 'done' && node.state !== 'ready'),
  }
}

function summaryOf(view) {
  return {
    flowId: view.flowId, title: view.title, goal: view.goal, status: view.status,
    flowRevision: view.flowRevision, counts: view.counts, progress: view.progress,
    next: view.ready.map((node) => ({ taskId: node.taskId, title: node.title, state: node.state, nextAction: node.nextAction })),
    attention: view.attention.map((node) => ({ taskId: node.taskId, title: node.title, state: node.state, stateReason: node.stateReason })),
  }
}

export function listFlowViews(workspaceDir) {
  const doc = readFlowDoc(workspaceDir)
  const cache = new Map()
  return { flowRevision: doc.revision, updatedAt: doc.updatedAt || '', flows: doc.flows.map((flow) => summaryOf(buildFlowView(workspaceDir, doc, flow, cache))) }
}

function findFlow(doc, flowId) {
  const id = String(flowId || '').trim()
  if (!id) throw new Error('需要 flowId（如 fl-0001；可先 flow_get 列表）')
  const flow = doc.flows.find((item) => String(item.flowId) === id)
  if (!flow) throw new Error('流程不存在：' + id)
  return flow
}

export function getFlowView(workspaceDir, flowId, { detail = 'overview', taskId } = {}) {
  const doc = readFlowDoc(workspaceDir)
  const flow = findFlow(doc, flowId)
  const view = buildFlowView(workspaceDir, doc, flow, new Map())
  if (detail === 'overview' || detail === 'edges') return { flowRevision: doc.revision, ...view }
  if (detail === 'node') {
    const id = String(taskId || '').trim()
    if (!id) throw new Error('detail:"node" 需要 taskId')
    const node = view.nodes.find((item) => item.taskId === id)
    if (!node) throw new Error('任务不在这个流程里：' + id)
    const ctx = taskContext(workspaceDir, id, new Map())
    if (!ctx) throw new Error('任务不存在：' + id)
    return {
      flowRevision: doc.revision, flow: { flowId: flow.flowId, title: flow.title, goal: flow.goal || '', status: flow.status || 'active' },
      node: { ...node, brief: ctx.task.brief || '', taskCompleted: ctx.completed, taskConfirmed: ctx.confirmed },
      taskStatus: ctx.status,
      incoming: view.edges.filter((edge) => edge.toTaskId === id),
      outgoing: view.edges.filter((edge) => edge.fromTaskId === id),
    }
  }
  throw new Error('flow_get detail 只能是 overview / edges / node')
}

export function flowContextForTask(workspaceDir, taskId) {
  const doc = readFlowDoc(workspaceDir)
  const id = String(taskId || '')
  const out = []
  const cache = new Map()
  for (const flow of doc.flows) {
    if (!flow.nodes.some((node) => String(node.taskId) === id)) continue
    const view = buildFlowView(workspaceDir, doc, flow, cache)
    const node = view.nodes.find((item) => item.taskId === id)
    out.push({
      flowId: flow.flowId, title: flow.title, goal: flow.goal || '', flowStatus: flow.status || 'active', flowRevision: doc.revision,
      nodeState: node ? node.state : 'missing', stateReason: node ? node.stateReason : '',
      incoming: node ? node.incomingEdgeIds : [], outgoing: node ? node.outgoingEdgeIds : [],
    })
  }
  return out
}

/** 任务读面是主入口，Flow 是辅助上下文：flows.json 损坏时只报告读不了，不让 task_status/task_get 整体失败。 */
export function flowContextForTaskSafe(workspaceDir, taskId) {
  try { return { flows: flowContextForTask(workspaceDir, taskId), error: '' } }
  catch (failure) { return { flows: [], error: String((failure && failure.message) || failure) } }
}

function ensureTaskExists(workspaceDir, taskId) {
  const id = String(taskId || '').trim()
  if (!id) throw new Error('需要 taskId')
  try { return getTask(workspaceDir, id) } catch (error) { throw new Error('任务不存在：' + id) }
}

function edgeStateForSource(workspaceDir, cache, fromTaskId) {
  const ctx = taskContext(workspaceDir, fromTaskId, cache)
  if (!ctx) throw new Error('上游任务不存在：' + fromTaskId)
  if (ctx.statusError) throw new Error('上游任务状态计算失败：' + ctx.statusError)
  if (ctx.confirmed && ctx.digest) return ctx.digest
  return ''
}

export function applyFlowOps({ workspaceDir, ops, expectedFlowRevision, by = 'agent' }) {
  if (!Array.isArray(ops) || ops.length === 0) throw new Error('flow_apply 需要非空 ops 数组')
  const original = readFlowDoc(workspaceDir)
  if (expectedFlowRevision !== undefined && expectedFlowRevision !== null && Number(expectedFlowRevision) !== original.revision) {
    throw new Error('flowRevision 已变化：期望 ' + expectedFlowRevision + '，当前 ' + original.revision + '。请重新 flow_get。')
  }
  const doc = JSON.parse(JSON.stringify(original))
  const now = nowIso()
  const actor = clean(by, 80) || 'agent'
  const cache = new Map()
  let activeFlowId = null
  let current = null
  const changed = []
  const createdEdges = []
  const createdTaskIds = []

  const chooseFlow = (op) => {
    if (op.flowId !== undefined && op.flowId !== null && String(op.flowId).trim() !== '') {
      activeFlowId = String(op.flowId).trim()
      current = findFlow(doc, activeFlowId)
      return current
    }
    if (!current) throw new Error('这个 op 需要 flowId（或先在同一批创建 flow / 上一条 op 指定 flowId）')
    activeFlowId = current.flowId
    return current
  }
  const addNode = (flow, taskId) => {
    const id = String(taskId || '').trim()
    ensureTaskExists(workspaceDir, id)
    if (flow.nodes.some((node) => String(node.taskId) === id)) throw new Error('任务已在流程里：' + id)
    flow.nodes.push({ taskId: id, addedAt: now, addedBy: actor })
  }
  const appendEdge = (flow, fromTaskId, toTaskId, artifact, fromDigest) => {
    if (!flow.nodes.some((node) => node.taskId === fromTaskId) || !flow.nodes.some((node) => node.taskId === toTaskId)) throw new Error('边的两端必须都已加入流程')
    if (fromTaskId === toTaskId) throw new Error('不能从任务连到自己：' + fromTaskId)
    if (flow.edges.some((edge) => edge.fromTaskId === fromTaskId && edge.toTaskId === toTaskId)) throw new Error('这两个任务之间已经有一条依赖边：' + fromTaskId + ' → ' + toTaskId)
    const candidate = { nodes: flow.nodes, edges: flow.edges.concat([{ fromTaskId, toTaskId }]) }
    if (hasCycle(candidate)) throw new Error('这条边会形成循环依赖：' + fromTaskId + ' → ' + toTaskId)
    const edge = {
      edgeId: 'fe-' + String(doc.nextEdge++).padStart(4, '0'), fromTaskId, toTaskId,
      artifact: clean(artifact, 200) || '主要交付物', fromDigest: String(fromDigest || ''),
      createdAt: now, createdBy: actor,
      ...(fromDigest ? { pinnedAt: now, pinnedBy: actor } : {}),
    }
    flow.edges.push(edge); createdEdges.push(edge.edgeId)
    return edge
  }

  for (let index = 0; index < ops.length; index += 1) {
    const op = ops[index] && typeof ops[index] === 'object' ? ops[index] : {}
    const kind = String(op.op || '')
    if (kind === 'create_flow') {
      const title = clean(op.title, 160)
      if (!title) throw new Error('create_flow 需要 title')
      const flowId = 'fl-' + String(doc.nextFlow++).padStart(4, '0')
      current = {
        flowId, title, goal: clean(op.goal, 800), status: 'active',
        createdAt: now, createdBy: actor, updatedAt: now, nodes: [], edges: [],
      }
      doc.flows.push(current); activeFlowId = flowId
      if (Array.isArray(op.taskIds)) for (const taskId of op.taskIds) { addNode(current, taskId); createdTaskIds.push(String(taskId)) }
      changed.push('create_flow ' + flowId + '「' + title + '」')
    } else if (kind === 'update_flow') {
      const flow = chooseFlow(op)
      if (op.title !== undefined) { const value = clean(op.title, 160); if (!value) throw new Error('title 不能为空'); flow.title = value }
      if (op.goal !== undefined) flow.goal = clean(op.goal, 800)
      if (op.status !== undefined) { if (!FLOW_STATUSES.includes(String(op.status))) throw new Error('flow status 只能是 ' + FLOW_STATUSES.join('/')); flow.status = String(op.status) }
      flow.updatedAt = now
      changed.push('update_flow ' + flow.flowId)
    } else if (kind === 'add_node') {
      const flow = chooseFlow(op); const id = String(op.taskId || '').trim()
      addNode(flow, id); createdTaskIds.push(id)
      changed.push('add_node ' + flow.flowId + ' +' + id)
    } else if (kind === 'remove_node') {
      const flow = chooseFlow(op); const id = String(op.taskId || '').trim()
      const before = flow.nodes.length
      flow.nodes = flow.nodes.filter((node) => node.taskId !== id)
      if (flow.nodes.length === before) throw new Error('任务不在流程里：' + id)
      const removedEdges = flow.edges.filter((edge) => edge.fromTaskId === id || edge.toTaskId === id).map((edge) => edge.edgeId)
      flow.edges = flow.edges.filter((edge) => edge.fromTaskId !== id && edge.toTaskId !== id)
      changed.push('remove_node ' + flow.flowId + ' -' + id + (removedEdges.length ? '（同时移除边 ' + removedEdges.join('、') + '）' : ''))
    } else if (kind === 'add_edge') {
      const flow = chooseFlow(op)
      const fromTaskId = String(op.fromTaskId || '').trim(); const toTaskId = String(op.toTaskId || '').trim()
      if (!fromTaskId || !toTaskId) throw new Error('add_edge 需要 fromTaskId 和 toTaskId')
      const fromDigest = edgeStateForSource(workspaceDir, cache, fromTaskId)
      const edge = appendEdge(flow, fromTaskId, toTaskId, op.artifact, fromDigest)
      edge.fromTaskTitle = (taskContext(workspaceDir, fromTaskId, cache) || {}).title || fromTaskId
      changed.push('add_edge ' + edge.edgeId + ' ' + fromTaskId + ' → ' + toTaskId + '（' + edge.artifact + '）')
    } else if (kind === 'remove_edge') {
      const flow = chooseFlow(op); const id = String(op.edgeId || '').trim()
      const edge = flow.edges.find((item) => item.edgeId === id)
      if (!edge) throw new Error('边不存在：' + id)
      flow.edges = flow.edges.filter((item) => item.edgeId !== id)
      changed.push('remove_edge ' + id)
    } else if (kind === 'rebind_edge') {
      const flow = chooseFlow(op); const id = String(op.edgeId || '').trim()
      const edge = flow.edges.find((item) => item.edgeId === id)
      if (!edge) throw new Error('边不存在：' + id)
      const source = taskContext(workspaceDir, edge.fromTaskId, cache)
      if (!source) throw new Error('上游任务不存在：' + edge.fromTaskId)
      if (source.statusError) throw new Error('上游任务状态计算失败：' + source.statusError)
      if (!source.confirmed) throw new Error('上游任务尚未确认当前摘要，不能 rebind：' + edge.fromTaskId + (source.nextAction ? '（下一步 ' + String(source.nextAction.action || '') + '）' : ''))
      if (!source.digest) throw new Error('上游任务没有可 pin 的 digest：' + edge.fromTaskId)
      edge.fromDigest = source.digest; edge.pinnedAt = now; edge.pinnedBy = actor
      if (op.artifact !== undefined) { const label = clean(op.artifact, 200); if (!label) throw new Error('artifact 不能为空'); edge.artifact = label }
      changed.push('rebind_edge ' + id + ' → ' + edge.fromTaskId + '@' + shortDigest(source.digest))
    } else if (kind === 'insert_between') {
      const flow = chooseFlow(op); const edgeId = String(op.edgeId || '').trim(); const taskId = String(op.taskId || '').trim()
      if (!taskId) throw new Error('insert_between 需要 taskId')
      const old = flow.edges.find((item) => item.edgeId === edgeId)
      if (!old) throw new Error('边不存在：' + edgeId)
      if (taskId === old.fromTaskId || taskId === old.toTaskId) throw new Error('插入任务不能是边两端的任务：' + taskId)
      ensureTaskExists(workspaceDir, taskId)
      if (!flow.nodes.some((node) => node.taskId === taskId)) addNode(flow, taskId)
      const rest = flow.edges.filter((edge) => edge.edgeId !== edgeId)
      const nextPin = edgeStateForSource(workspaceDir, cache, taskId)
      const candidateFlow = {
        nodes: flow.nodes,
        edges: rest.concat([
          { fromTaskId: old.fromTaskId, toTaskId: taskId, edgeId: 'candidate-upstream' },
          { fromTaskId: taskId, toTaskId: old.toTaskId, edgeId: 'candidate-downstream' },
        ]),
      }
      if (hasCycle(candidateFlow)) throw new Error('insert_between 会形成循环依赖：' + old.fromTaskId + ' → ' + taskId + ' → ' + old.toTaskId)
      flow.edges = rest
      const upstream = {
        edgeId: 'fe-' + String(doc.nextEdge++).padStart(4, '0'), fromTaskId: old.fromTaskId, toTaskId: taskId,
        artifact: old.artifact || '主要交付物', fromDigest: String(old.fromDigest || ''),
        createdAt: now, createdBy: actor, ...(old.fromDigest ? { pinnedAt: old.pinnedAt || now, pinnedBy: old.pinnedBy || actor } : {}),
      }
      const downstream = {
        edgeId: 'fe-' + String(doc.nextEdge++).padStart(4, '0'), fromTaskId: taskId, toTaskId: old.toTaskId,
        artifact: old.artifact || '主要交付物', fromDigest: nextPin,
        createdAt: now, createdBy: actor, ...(nextPin ? { pinnedAt: now, pinnedBy: actor } : {}),
      }
      flow.edges.push(upstream, downstream)
      createdEdges.push(upstream.edgeId, downstream.edgeId); createdTaskIds.push(taskId)
      changed.push('insert_between ' + edgeId + ' ' + old.fromTaskId + ' → +' + taskId + ' → ' + old.toTaskId + '（' + upstream.edgeId + ', ' + downstream.edgeId + '）')
    } else {
      throw new Error('不支持的 flow_apply op：' + (kind || '(missing)'))
    }
  }

  if (changed.length) {
    doc.revision = Number(original.revision || 0) + 1
    doc.updatedAt = now
    writeFlowDoc(workspaceDir, doc)
    if (current) { current.updatedAt = now; writeFlowDoc(workspaceDir, doc) }
  }
  return {
    flowRevision: doc.revision, flowId: activeFlowId || null, changed, edgeIds: createdEdges, taskIds: Array.from(new Set(createdTaskIds)),
    flow: activeFlowId ? summaryOf(buildFlowView(workspaceDir, doc, findFlow(doc, activeFlowId), new Map())) : null,
  }
}

export function renderFlowOverview(view) {
  const c = view.counts || {}
  const lines = [
    'Flow ' + view.flowId + '「' + view.title + '」 · ' + String(view.status || 'active') + ' · flowRevision ' + view.flowRevision,
    '进度 ' + view.progress.done + '/' + view.progress.total + ' delivered · ' + (c.ready || 0) + ' ready · ' + (c.waiting || 0) + ' waiting · ' + (c.stale || 0) + ' stale · ' + (c.needs_pin || 0) + ' needs_pin · ' + ((c.blocked || 0) + (c.missing || 0)) + ' blocked',
  ]
  if (view.goal) lines.push('目标：' + view.goal)
  const ready = view.ready || []
  if (ready.length) for (const node of ready.slice(0, 8)) lines.push('NEXT ' + node.taskId + ' 「' + node.title + '」 · ' + node.state + (node.nextAction ? ' · ' + String(node.nextAction.action || '') + '：' + String(node.nextAction.why || '') : ''))
  else lines.push('NEXT：没有 ready 节点')
  for (const node of (view.attention || []).slice(0, 8)) lines.push('ATTN ' + node.taskId + ' [' + node.state + '] ' + node.stateReason)
  if ((view.attention || []).length > 8) lines.push('… 还有 ' + ((view.attention || []).length - 8) + ' 条，flow_get detail:"edges" 看边')
  lines.push('节点：' + (view.nodes || []).map((node) => node.taskId + '[' + node.state + ']').join(' · '))
  return lines.join('\n')
}

export function renderFlowNode(view) {
  const node = view.node
  const lines = [
    'FLOW ' + view.flow.flowId + '「' + view.flow.title + '」 · ' + node.taskId + '「' + node.title + '」 · ' + node.state,
    '为什么：' + node.stateReason,
  ]
  if (view.flow.goal) lines.push('流程目标：' + view.flow.goal)
  if (node.brief) lines.push('任务目标：' + String(node.brief).replace(/\s+/g, ' ').slice(0, 220))
  lines.push('上游：' + (view.incoming.length ? view.incoming.map((edge) => edge.edgeId + ' ' + edge.fromTaskId + ' [' + edge.state + '] → ' + edge.artifact + ' @ ' + shortDigest(edge.fromDigest)).join('；') : '无'))
  lines.push('下游：' + (view.outgoing.length ? view.outgoing.map((edge) => edge.edgeId + ' → ' + edge.toTaskId + ' [' + edge.state + '] · ' + edge.artifact + ' @ ' + shortDigest(edge.fromDigest)).join('；') : '无'))
  if (view.taskStatus && view.taskStatus.nextAction) lines.push('task nextAction：' + JSON.stringify(view.taskStatus.nextAction))
  lines.push('提示：task_get/task_status 看任务细节；flow_get detail:"edges" 看全部依赖。')
  return lines.join('\n')
}
