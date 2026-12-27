/**
 * B-86 工作区制作流程（Flow v0）的只读查看面。
 * 写入走 flow_get 工具，UI 只负责让流程/节点/依赖/阻塞一眼可见；表格是图的一个投影。
 */
import { React, h } from '../react.js'
import { Btn, EntryLink, Modal } from '../controls.js'

export const NEED = ['api']

const INPUT_STATE_LABEL = {
  done: '已完成', ready: '可继续', waiting: '等上游', stale: '上游已更新',
  needs_pin: '待绑定产物', blocked: '阻塞', missing: '缺少任务',
}

function stateLabelOf(state) { return INPUT_STATE_LABEL[String(state)] || String(state || '未知') }
function stateColor(S, state) {
  if (state === 'done') return S.ok
  if (state === 'ready') return S.accent
  if (state === 'waiting') return S.muted
  return S.warn
}
function nextLabel(node) {
  const next = node && node.nextAction
  if (!next) return ''
  return String(next.action || '') + (next.why ? ' · ' + String(next.why).slice(0, 72) : '')
}

export function FlowBoard(props) {
  const S = props.S
  const api = props.api
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [data, setData] = React.useState(null)
  const [detail, setDetail] = React.useState(null)

  const loadList = async () => {
    setLoading(true); setError('')
    try {
      const body = await api.post('flows', { session: props.session, action: 'list' })
      if (body && body.error) throw new Error(body.error)
      setData(body || {}); setDetail(null)
    } catch (failure) { setError(String((failure && failure.message) || failure)) }
    finally { setLoading(false) }
  }
  const loadFlow = async (flowId) => {
    setLoading(true); setError('')
    try {
      const body = await api.post('flows', { session: props.session, action: 'get', flowId, detail: 'overview' })
      if (body && body.error) throw new Error(body.error)
      setDetail(body || {})
    } catch (failure) { setError(String((failure && failure.message) || failure)) }
    finally { setLoading(false) }
  }
  const close = () => { setOpen(false); setDetail(null); setError('') }
  const start = () => { setOpen(true); setDetail(null); void loadList() }
  const openTask = (taskId) => { setOpen(false); setDetail(null); if (typeof props.onOpenTask === 'function') props.onOpenTask(taskId) }
  const back = () => { setDetail(null); setError(''); void loadList() }

  const listView = h('div', { key: 'flow-list', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'hint', style: { ...S.type.hint, lineHeight: S.lhBody } }, '工作区级制作流程：节点是实际任务，边是带确认摘要的产物交接。写入由智能体完成；这里只读，不会改动任务。'),
    h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'rev', style: S.type.hint }, data ? 'flowRevision ' + String(data.flowRevision || 0) : ''),
      h('span', { key: 'gap', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'refresh', tone: 'quiet', size: 'sm', disabled: loading, 'data-probe': 'flow-board-refresh', onClick: () => { void loadList() } }, loading ? '读取中…' : '刷新'),
    ]),
    error ? h('div', { key: 'err', style: S.warnLine }, error) : null,
    !data
      ? h('div', { key: 'empty-loading', style: S.type.hint }, loading ? '读取流程中…' : '')
      : (!Array.isArray(data.flows) || !data.flows.length)
        ? h('div', { key: 'empty', style: { ...S.type.hint, padding: '16px 0' } }, '还没有制作流程。让智能体用 flow_apply：create_flow → add_node → add_edge（可在中间 insert_between）。')
        : h('div', { key: 'flows', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, data.flows.map((flow) => {
          const c = flow.counts || {}
          const next = flow.next && flow.next.length ? flow.next[0] : null
          return h('div', { key: flow.flowId, 'data-flow-card': flow.flowId, style: { border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, padding: S.space8, display: 'flex', flexDirection: 'column', gap: 4 } }, [
            h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
              h('span', { key: 'name', style: S.type.bodyStrong }, String(flow.title || flow.flowId)),
              h('span', { key: 'id', style: S.type.code }, flow.flowId),
              h('span', { key: 'state', style: { ...S.type.hint, marginLeft: 'auto' } }, String(flow.status || 'active') + ' · ' + String(flow.progress.done) + '/' + String(flow.progress.total) + ' done'),
            ]),
            flow.goal ? h('div', { key: 'goal', style: { ...S.type.hint, wordBreak: 'break-word' } }, String(flow.goal)) : null,
            h('div', { key: 'counts', style: S.type.hint }, 'ready ' + String(c.ready || 0) + ' · waiting ' + String(c.waiting || 0) + ' · stale ' + String(c.stale || 0) + ' · needs_pin ' + String(c.needs_pin || 0) + ' · blocked ' + String((c.blocked || 0) + (c.missing || 0))),
            next ? h('div', { key: 'next', style: { ...S.type.hint, color: S.accent } }, 'NEXT ' + next.taskId + ' · ' + String(next.title || '')) : null,
            h('div', { key: 'actions', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 } }, [
              h(Btn, { key: 'open', tone: 'quiet', size: 'sm', 'data-probe': 'flow-open-' + flow.flowId, onClick: () => { void loadFlow(flow.flowId) } }, '查看流程表'),
            ]),
          ])
        })),
  ])

  const detailView = detail ? h('div', { key: 'flow-detail', 'data-flow-detail': detail.flowId, style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'top', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h(Btn, { key: 'back', tone: 'quiet', size: 'sm', 'data-probe': 'flow-board-back', onClick: back }, '← 返回流程列表'),
      h('span', { key: 'title', style: S.type.sectionTitle }, String(detail.title || detail.flowId)),
      h('span', { key: 'id', style: S.type.code }, detail.flowId),
      h('span', { key: 'rev', style: { ...S.type.hint, marginLeft: 'auto' } }, 'flowRevision ' + String(detail.flowRevision || 0) + ' · ' + String(detail.progress.done) + '/' + String(detail.progress.total) + ' done'),
    ]),
    detail.goal ? h('div', { key: 'goal', style: { ...S.type.hint, lineHeight: S.lhBody } }, '目标：' + String(detail.goal)) : null,
    error ? h('div', { key: 'err', style: S.warnLine }, error) : null,
    h('div', { key: 'counts', style: S.type.hint }, 'ready ' + String(detail.counts.ready || 0) + ' · waiting ' + String(detail.counts.waiting || 0) + ' · stale ' + String(detail.counts.stale || 0) + ' · needs_pin ' + String(detail.counts.needs_pin || 0) + ' · blocked ' + String((detail.counts.blocked || 0) + (detail.counts.missing || 0))),
    h('div', { key: 'nodes-title', style: S.type.sectionTitle }, '节点（拓扑序）'),
    h('div', { key: 'nodes', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, (detail.nodes || []).map((node) => h('div', {
      key: node.taskId, 'data-flow-node': node.taskId,
      style: { border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, padding: 6, display: 'flex', flexDirection: 'column', gap: 2 },
    }, [
      h('div', { key: 'line', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'ord', style: { ...S.type.hint, flex: '0 0 auto' } }, '#' + String(node.order || '').padStart(2, '0')),
        h(Btn, { key: 'task', tone: 'quiet', size: 'sm', 'data-probe': 'flow-node-' + node.taskId, style: { ...S.type.code, padding: 0 }, onClick: () => openTask(node.taskId) }, node.taskId),
        h('span', { key: 'title', style: { ...S.type.body, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 120px' }, title: node.title }, node.title),
        h('span', { key: 'state', title: node.stateReason, style: { ...S.type.hint, color: stateColor(S, node.state) } }, stateLabelOf(node.state)),
      ]),
      node.state !== 'ok' && node.stateReason ? h('div', { key: 'reason', style: { ...S.type.hint, color: node.state === 'done' ? S.muted : S.warn } }, String(node.stateReason)) : null,
      node.nextAction ? h('div', { key: 'next', style: S.type.hint }, '下一步：' + nextLabel(node)) : null,
    ]))),
    h('div', { key: 'edges-title', style: { ...S.type.sectionTitle, marginTop: 4 } }, '依赖边 ' + String((detail.edges || []).length)),
    h('div', { key: 'edges', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, (detail.edges || []).map((edge) => h('div', { key: edge.edgeId, 'data-flow-edge': edge.edgeId, style: { border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, padding: 6, display: 'flex', flexDirection: 'column', gap: 2 } }, [
      h('div', { key: 'line', style: { ...S.type.hint, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } }, [
        h('span', { key: 'id', style: S.type.code }, edge.edgeId),
        h('span', { key: 'from', style: { ...S.type.code, color: S.text } }, edge.fromTaskId),
        h('span', { key: 'arrow', style: S.type.hint }, '→'),
        h('span', { key: 'to', style: { ...S.type.code, color: S.text } }, edge.toTaskId),
        h('span', { key: 'art', style: S.type.hint }, '· ' + String(edge.artifact || '')),
        h('span', { key: 'state', style: { ...S.type.hint, marginLeft: 'auto', color: stateColor(S, edge.state === 'ok' ? 'done' : edge.state === 'waiting_source' ? 'waiting' : 'stale') } }, edge.state === 'ok' ? '已绑定' : edgeStateLabel(edge.state)),
      ]),
      edge.state !== 'ok' ? h('div', { key: 'reason', style: { ...S.type.hint, color: S.warn } }, String(edge.stateReason || edge.state)) : null,
    ]))),
    (detail.edges || []).length ? null : h('div', { key: 'no-edges', style: S.type.hint }, '还没有依赖边。'),
  ]) : null

  return h('span', { key: 'flow-board' }, [
    h(EntryLink, { key: 'open', 'data-probe': 'flow-board-open', 'aria-haspopup': 'dialog', disabled: Boolean(props.disabled), onClick: start }, '流程'),
    h(Modal, { key: 'modal', S, open, size: 'wide', title: detail ? '制作流程 · 流程表' : '制作流程', onClose: close, footer: [h(Btn, { key: 'close', tone: 'quiet', size: 'md', onClick: close }, '关闭')] }, [
      detail ? detailView : listView,
    ]),
  ])
}

function edgeStateLabel(state) {
  if (state === 'waiting_source') return '等上游确认'
  if (state === 'needs_pin') return '待绑定产物'
  if (state === 'stale') return '上游已更新'
  if (state === 'missing_source') return '上游缺任务'
  if (state === 'source_error') return '上游状态失败'
  return String(state || '')
}
