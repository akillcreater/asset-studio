/**
 * B-2 / C3：交接确认卡。先把当前任务状态和下一步意图讲清，再新建会话。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal } from '../controls.js'
import { openSessionById } from '../session-nav.js'

export const NEED = ['api']

function changeText(preview) {
  const c = preview.changes
  if (!c) return '还没有确认基线（第一次交接）。'
  if (!c.changed) return '当前状态与最近确认一致。'
  const out = []
  if (c.added.length) out.push('新增保留 ' + c.added.length + ' 层')
  if (c.removed.length) out.push('移除保留 ' + c.removed.length + ' 层')
  if (c.moved.length) out.push('位置变化 ' + c.moved.length + ' 层')
  if (c.contentChanged.length) out.push('内容变化 ' + c.contentChanged.length + ' 层')
  if (c.orderChanged) out.push('层顺序变化')
  return out.join(' · ')
}

export function HandoffDialog(props) {
  const S = props.S
  const api = props.api
  const [loading, setLoading] = React.useState(true)
  const [preview, setPreview] = React.useState(null)
  const [intent, setIntent] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')

  const load = async () => {
    setLoading(true); setMsg('')
    try {
      const body = await api.post('handoff', { session: props.session, taskId: props.taskId, action: 'preview' })
      if (body && body.error) throw new Error(body.error)
      setPreview(body.preview || null)
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setLoading(false) }
  }

  React.useEffect(() => { void load() }, [props.taskId, props.session])

  const send = async () => {
    if (!preview || busy || intent.trim().length < 2) return
    setBusy(true); setMsg('')
    try {
      const body = await api.post('handoff', {
        session: props.session, taskId: props.taskId, action: 'send', intent: intent.trim(), stateToken: preview.stateToken,
      })
      if (body && body.error) throw new Error(body.error)
      const opened = openSessionById(body.sessionId)
      if (!opened) {
        setMsg('新会话已创建并发送交接：' + body.sessionId + '。请从左侧会话列表打开它。')
        return
      }
      if (props.onClose) props.onClose()
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
      if (String((failure && failure.message) || failure).includes('状态已经变化')) void load()
    } finally { setBusy(false) }
  }

  const quick = (text) => { setIntent(text); setMsg('') }
  const changes = preview ? (preview.changeSummary || changeText(preview)) : ''
  const stateText = !preview ? '' : preview.confirmed
    ? '已确认 ' + (preview.decisionId || '') + '（当前层栈）'
    : preview.lastDecisionId ? '确认已过期（上次 ' + preview.lastDecisionId + '）' : '还没有确认'
  const footer = [
    h(Btn, { key: 'cancel', tone: 'quiet', size: 'md', disabled: busy, onClick: props.onClose }, '取消'),
    h(Btn, { key: 'send', tone: 'primary', size: 'md', disabled: busy || loading || !preview || intent.trim().length < 2, onClick: () => { void send() } }, busy ? '创建中…' : '打开新会话并发送'),
  ]

  return h(Modal, {
    S, open: true, size: 'standard', title: '让智能体接着做', onClose: () => { if (!busy) props.onClose() }, footer,
  }, [
    h('div', { key: 'intro', style: { ...S.type.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
      '新会话会带入当前任务、工作区和下面的意图。请先确认状态摘要；它不会自动执行任何操作。'),
    loading ? h('div', { key: 'loading', style: S.type.hint }, '读取当前任务状态…') : null,
    preview ? h('div', { key: 'summary', style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: S.space8, display: 'flex', flexDirection: 'column', gap: 4 } }, [
      h('div', { key: 'title', style: S.type.bodyStrong }, preview.taskId + ' · ' + preview.title),
      h('div', { key: 'keep', style: S.type.hint }, (preview.subjectLine || ('当前保留 ' + preview.keepCount + ' 层')) + ' · ' + stateText),
      h('div', { key: 'change', style: S.type.hint }, changes),
      preview.warnings.length ? h('div', { key: 'warn', style: S.warnLine }, preview.warnings.join(' / ')) : null,
    ]) : null,
    preview ? h('div', { key: 'quick', style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: S.space8 } }, [
      h('span', { key: 'l', style: S.type.hint }, '快捷写法：'),
      h(Btn, { key: 'keep-current', tone: 'quiet', size: 'sm', disabled: busy, onClick: () => quick('请先读当前任务状态，按我在面板上的调整继续；如果有歧义先问我。') }, '按我当前调整继续'),
      h(Btn, { key: 'continue-stage', tone: 'quiet', size: 'sm', disabled: busy, onClick: () => quick('请先读当前任务状态，接着当前阶段继续推进。') }, '继续当前阶段'),
    ]) : null,
    h('div', { key: 'intent', style: { marginTop: S.space8 } }, [
      h('div', { key: 'l', style: { ...S.type.label, marginBottom: 4 } }, '接下来想做什么（必填）'),
      h(Field, {
        S, as: 'textarea', value: intent, disabled: busy || !preview,
        placeholder: '例如：按我现在的位置继续清理 / 我想把图层 2 重新做一遍 / 先只看看有什么变化，不要改文件',
        onChange: (event) => { setIntent(event.target.value); setMsg('') },
        style: { width: '100%', minHeight: 84 },
      }),
    ]),
    msg !== '' ? h('div', { key: 'msg', style: { ...S.type.hint, marginTop: S.space8, color: S.danger, lineHeight: S.lhBody } }, msg) : null,
  ].filter(Boolean))
}
