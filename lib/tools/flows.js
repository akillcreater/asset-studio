/**
 * B-86 工作区制作流程（Flow v0）工具：flow_get（只读）/ flow_apply（写，提交一次）。
 * 智能体默认只读 flow_get 的摘要：NEXT / waiting / stale；需要工作包时再 detail:"node"。
 */
import { applyFlowOps, getFlowView, listFlowViews, renderFlowNode, renderFlowOverview } from '../domain/flows.js'

function flowLine(flow) {
  const counts = flow.counts || {}
  const next = flow.next && flow.next.length ? ' · NEXT ' + flow.next[0].taskId + '「' + flow.next[0].title + '」' : ''
  const attention = flow.attention && flow.attention.length ? ' · ⚠ ' + flow.attention.length : ''
  return '· ' + flow.flowId + '「' + flow.title + '」 [' + String(flow.status || 'active') + '] · ' + flow.progress.done + '/' + flow.progress.total + ' done · ready ' + (counts.ready || 0) + ' · waiting ' + (counts.waiting || 0) + ' · stale ' + (counts.stale || 0) + ' · needs_pin ' + (counts.needs_pin || 0) + (attention ? attention : '') + next
}

function edgeLines(view) {
  if (!view.edges.length) return '还没有依赖边'
  return view.edges.map((edge) => '· ' + edge.edgeId + ' ' + edge.fromTaskId + ' → ' + edge.toTaskId + ' · ' + edge.artifact + ' · ' + edge.state + ' · pin ' + String(edge.fromDigest || '（未 pin）').slice(0, 26) + (edge.state !== 'ok' ? ' — ' + edge.stateReason : '')).join('\n')
}

export function createFlowToolDefs(deps) {
  const { commitWorkspace, resolveWorkspace, sessionOf, text } = deps
  return [
    {
      name: 'flow_get',
      description: '工作区级制作流程 Flow（B-86，agent-first DAG）：无 flowId 时只列 flows 摘要；给 flowId 返回 overview（进度、ready/NEXT、waiting/stale、节点状态和边）；detail:"edges" 可看所有边；detail:"node" + taskId 返回该节点的 agent 工作包（流程目标、状态原因、入边/出边、taskStatus）。节点=taskId，没有额外 nodeId。读只读，不改任何东西；写用 flow_apply。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          flowId: { type: 'string', description: '流程 id（fl-0001）；省略则列所有流程摘要。' },
          detail: { type: 'string', enum: ['overview', 'edges', 'node'], description: '默认 overview；edges 看边；node 需要 taskId。' },
          taskId: { type: 'string', description: 'detail:"node" 时要展开的节点 taskId。' },
        },
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        if (!args.flowId || args.detail === 'list') {
          const listed = listFlowViews(workspaceDir)
          const lines = ['工作区制作流程 ' + listed.flows.length + ' 个 · flowRevision ' + listed.flowRevision]
          if (!listed.flows.length) lines.push('还没有流程。先用 flow_apply({ops:[{op:"create_flow",title:"…",goal:"…"}]}) 建一个。')
          else for (const flow of listed.flows) lines.push(flowLine(flow))
          return { ...listed, actions: listed.flows, text: lines.join('\n') }
        }
        const detail = args.detail || 'overview'
        const view = getFlowView(workspaceDir, String(args.flowId), { detail, taskId: args.taskId })
        if (detail === 'node') return { ...view, text: renderFlowNode(view) }
        const lines = [renderFlowOverview(view)]
        if (detail === 'edges') lines.push('边：\n' + edgeLines(view))
        return { ...view, text: lines.join('\n') }
      },
    },
    {
      name: 'flow_apply',
      description: '修改工作区制作流程（写，workspace 自动提交）。ops 按序、同一批要么全成要么全不成；expectedFlowRevision=flow_get 返回的 flowRevision。op: create_flow{title,goal?,taskIds?} / update_flow{title?,goal?,status?} / add_node{taskId} / remove_node{taskId}（移出流程并移除连接边，不删任务） / add_edge{fromTaskId,toTaskId,artifact?} / remove_edge{edgeId} / rebind_edge{edgeId,artifact?}（把边 pin 到上游当前已确认 digest） / insert_between{edgeId,taskId}（把已有 task 插进 A→B：A→新→B，自动改接并保留产物语义）。create_flow 之后的 op 可省略 flowId 沿用当前 flow；否则需要 flowId。add_edge 若上游尚未确认则 fromDigest 为空（state=needs_pin），上游确认后需 rebind_edge。改线/rebind 不自动改任务，不改旧产出；上游 digest 变化只会 stale。接口给 agent：所有写操作都在这里，不要手写 flows.json。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          ops: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: true, description: '一条 op（至少 {op:…}；除 create_flow 外一般给 flowId，create_flow 后可省略沿用当前 flow）' }, description: '按顺序执行的 ops 数组。' },
          expectedFlowRevision: { type: 'integer', minimum: 0, description: '可选乐观锁：上次 flow_get 的 flowRevision；不一致就拒绝，请重新读取。' },
        },
        required: ['ops'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const result = await applyFlowOps({
          workspaceDir, ops: args.ops, expectedFlowRevision: args.expectedFlowRevision, by: 'agent',
        })
        const commit = await commitWorkspace(workspaceDir, 'flow: ' + String((result.changed && result.changed[0]) || 'update'))
        const lines = ['已更新制作流程 → flowRevision ' + result.flowRevision, ...(result.changed || []).map((item) => '· ' + item)]
        if (result.flowId) {
          const view = getFlowView(workspaceDir, result.flowId)
          lines.push('', renderFlowOverview(view))
          return { ...result, flow: view, commit: commit.message || '', text: lines.join('\n') + '\n提交：' + String(commit.message || '') }
        }
        return { ...result, commit: commit.message || '', text: lines.join('\n') + '\n提交：' + String(commit.message || '') }
      },
    },
  ]
}
