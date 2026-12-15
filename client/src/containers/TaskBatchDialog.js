/**
 * B-20：面板批量计划 / 入队。第一版面板聚焦「当前任务多输入批量拆层」；
 * capability / stage 仍走 task_batch 工具（domain/batch-jobs 同一套判定）。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, Field, Modal } from '../controls.js'

export const BATCH_UI_MAX = 20

function inputName(item) {
  return (item.name || item.path || item.id || '').slice(0, 80)
}

function duplicateText(item) {
  const d = item.duplicateOf
  if (!d) return ''
  return d.kind === 'job' ? '已有 job ' + d.jobId : '同批第 ' + (Number(d.index) + 1) + ' 项'
}

export function TaskBatchDialog(props) {
  const S = props.S
  const inputs = (Array.isArray(props.inputs) ? props.inputs : []).filter((item) => !item.removedAt)
  const [picked, setPicked] = React.useState(() => {
    const initial = {}
    for (const item of inputs.slice(0, BATCH_UI_MAX)) initial[item.id] = true
    return initial
  })
  const [layers, setLayers] = React.useState('')
  const [steps, setSteps] = React.useState('')
  const [maxSide, setMaxSide] = React.useState('')
  const [seed, setSeed] = React.useState('')
  const [prompt, setPrompt] = React.useState('')
  const [plan, setPlan] = React.useState(null)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [created, setCreated] = React.useState([])

  const selectedIds = inputs.filter((item) => picked[item.id]).map((item) => item.id)
  const reset = () => { setPlan(null); setMessage(''); setCreated([]) }
  const toggle = (id, on) => { reset(); setPicked((old) => ({ ...old, [id]: on })) }
  const pickAll = (on) => {
    reset()
    const next = {}
    if (on) for (const item of inputs.slice(0, BATCH_UI_MAX)) next[item.id] = true
    setPicked(next)
    if (on && inputs.length > BATCH_UI_MAX) setMessage('一次最多 ' + BATCH_UI_MAX + ' 项，已选前 ' + BATCH_UI_MAX + ' 个输入。')
  }

  const buildItems = () => {
    if (selectedIds.length === 0) { setMessage('至少勾选一个输入'); return null }
    if (selectedIds.length > BATCH_UI_MAX) { setMessage('一次最多 ' + BATCH_UI_MAX + ' 项'); return null }
    const numeric = [['layers', layers, '层数'], ['steps', steps, '步数'], ['max_side', maxSide, '长边'], ['seed', seed, 'seed']]
    const params = {}
    for (const [key, raw, label] of numeric) {
      const text = String(raw).trim()
      if (text === '') continue
      const value = Number(text)
      if (!Number.isInteger(value)) { setMessage(label + '必须是整数'); return null }
      params[key] = value
    }
    if (prompt.trim() !== '') params.prompt = prompt.trim()
    return selectedIds.map((inputId) => ({ op: 'split', taskId: props.taskId, inputId, ...params }))
  }

  const post = async (action) => {
    const items = buildItems()
    if (!items) return
    setBusy(action); setMessage('')
    try {
      const body = await props.api.post('batch', { session: props.session, action, items })
      if (!body || !Array.isArray(body.items)) throw new Error((body && body.error) || '批量路由没有返回计划')
      setPlan(body)
      if (action === 'enqueue') {
        if (body.ok === false) { setCreated([]); setMessage(body.error || '未入队：有无效项'); return }
        const jobs = Array.isArray(body.jobs) ? body.jobs : []
        setCreated(jobs)
        setMessage(jobs.length > 0
          ? '已入队 ' + jobs.length + ' 个 job（重复跳过 ' + ((body.counts && body.counts.duplicate) || 0) + ' 项）'
          : '没有创建新 job：计划里的项都已存在')
        if (props.onDone) props.onDone()
      } else {
        setCreated([])
        setMessage(body.canEnqueue ? '' : '计划里有无效项；整批不会入队')
      }
    } catch (failure) {
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy('') }
  }

  const count = plan && plan.counts ? plan.counts : null
  const footer = [
    h(Btn, { key: 'close', variant: 'default', disabled: Boolean(busy), onClick: props.onClose }, '关闭'),
    h(Btn, { key: 'plan', variant: 'default', disabled: Boolean(busy) || selectedIds.length === 0, onClick: () => { void post('plan') } }, busy === 'plan' ? '计算中…' : '生成计划（不入队）'),
    h(Btn, {
      key: 'enqueue', variant: 'primary',
      disabled: Boolean(busy) || !plan || plan.dryRun !== true || !count || count.invalid > 0 || count.ready === 0,
      onClick: () => { void post('enqueue') },
    }, busy === 'enqueue' ? '入队中…' : (plan && plan.dryRun === false ? '已提交' : '入队 ready 项' + (count && count.ready > 0 ? '（' + count.ready + '）' : ''))),
  ]

  const itemStatus = (item) => {
    if (item.status === 'ready') return { text: '就绪', color: S.ok }
    if (item.status === 'duplicate') return { text: '重复', color: S.warn }
    return { text: '无效', color: S.danger }
  }

  return h(Modal, { S, open: true, size: 'wide', title: '批量计划 / 入队 · ' + props.taskId, onClose: () => { if (!busy) props.onClose() }, footer }, [
    h('div', { key: 'hint', style: { ...S.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
      '当前任务多输入批量拆层：先「生成计划」只做校验和重复识别（不创建 job），确认后再「入队」。同批或当前 open job 相同签名会跳过；任一无效项阻止整批。'),
    inputs.length === 0 ? h('div', { key: 'empty', style: S.warnLine }, '这个任务没有可用输入；先在输入池添加图片。') : null,
    inputs.length > 0 ? h('div', { key: 'picks', style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: S.space8, marginBottom: S.space8 } }, [
      h('div', { key: 'ph', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' } }, [
        h('span', { key: 'pt', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, flex: '1 1 auto' } }, '选择输入（已选 ' + selectedIds.length + ' / ' + BATCH_UI_MAX + '）'),
        h(Btn, { key: 'all', variant: 'mini', 'data-probe': 'batch-select-all', disabled: Boolean(busy), onClick: () => pickAll(true) }, '全选'),
        h(Btn, { key: 'none', variant: 'mini', disabled: Boolean(busy), onClick: () => pickAll(false) }, '清空'),
      ]),
      ...inputs.map((item) => {
        const on = picked[item.id] === true
        return h('div', {
          key: item.id, 'data-probe': 'batch-input-row',
          onClick: (event) => {
            // Checkbox 自己已经处理了鼠标/键盘；点到行内文字或空白处时整行切换。
            if (event && event.target && typeof event.target.closest === 'function' && event.target.closest('[role="checkbox"]')) return
            if (busy) return
            if (!on && selectedIds.length >= BATCH_UI_MAX) { setMessage('一次最多 ' + BATCH_UI_MAX + ' 项'); return }
            toggle(item.id, !on)
          },
          style: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderTop: S.borderWidth + ' solid ' + S.line, cursor: 'pointer' },
        }, [
          h(Checkbox, {
            key: 'c', S, checked: on,
            disabled: Boolean(busy) || (!on && selectedIds.length >= BATCH_UI_MAX),
            onChange: (next) => toggle(item.id, next),
          }),
          h('span', { key: 'n', style: { fontSize: S.fontSm, color: S.text, minWidth: 0 } }, item.id + ' · ' + inputName(item)),
          h('span', { key: 's', style: { ...S.hint, fontFamily: S.fontCode, marginLeft: 'auto' } }, String(item.sha256 || '').slice(0, 8)),
        ])
      }),
    ]) : null,
    inputs.length > 0 ? h('div', { key: 'params', style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: S.space6, marginBottom: S.space8 } }, [
      h('label', { key: 'layers', style: S.hint }, ['层数', h(Field, { key: 'i', S, type: 'number', min: 1, value: layers, disabled: Boolean(busy), placeholder: '默认', style: { width: '100%', marginTop: 2 }, onChange: (event) => { setLayers(event.target.value); reset() } })]),
      h('label', { key: 'steps', style: S.hint }, ['步数', h(Field, { key: 'i', S, type: 'number', min: 1, value: steps, disabled: Boolean(busy), placeholder: '默认', style: { width: '100%', marginTop: 2 }, onChange: (event) => { setSteps(event.target.value); reset() } })]),
      h('label', { key: 'side', style: S.hint }, ['长边 px', h(Field, { key: 'i', S, type: 'number', min: 64, value: maxSide, disabled: Boolean(busy), placeholder: '默认', style: { width: '100%', marginTop: 2 }, onChange: (event) => { setMaxSide(event.target.value); reset() } })]),
      h('label', { key: 'seed', style: S.hint }, ['seed（留空随机）', h(Field, { key: 'i', S, type: 'number', value: seed, disabled: Boolean(busy), placeholder: '不固定', style: { width: '100%', marginTop: 2 }, onChange: (event) => { setSeed(event.target.value); reset() } })]),
    ]) : null,
    inputs.length > 0 ? h('div', { key: 'prompt', style: { marginBottom: S.space8 } }, [
      h('div', { key: 'l', style: { ...S.hint, marginBottom: 2 } }, 'prompt（可留空）'),
      h(Field, { key: 'i', S, as: 'textarea', value: prompt, disabled: Boolean(busy), placeholder: '同一批所有项共用；留空走默认', onChange: (event) => { setPrompt(event.target.value); reset() }, style: { width: '100%', minHeight: 52 } }),
    ]) : null,
    message !== '' ? h('div', { key: 'msg', style: { ...S.hint, color: S.text, marginBottom: S.space8, lineHeight: S.lhBody } }, message) : null,
    plan && count ? h('div', { key: 'plan', 'data-probe': 'batch-plan', style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: S.space8 } }, [
      h('div', { key: 'sum', style: { fontSize: S.fontSm, fontWeight: S.weightMedium, marginBottom: 4 } },
        (plan.dryRun ? '批量计划 · dry-run' : '批量入队结果') + ' · 共 ' + plan.total + ' 项 · ready ' + count.ready + ' / duplicate ' + count.duplicate + ' / invalid ' + count.invalid),
      ...plan.items.map((item) => {
        const st = itemStatus(item)
        return h('div', { key: item.index, style: { padding: '4px 0', borderTop: S.borderWidth + ' solid ' + S.line, fontSize: S.fontXs, lineHeight: S.lhBody } }, [
          h('span', { key: 's', style: { color: st.color, fontWeight: S.weightMedium } }, '[' + st.text + '] '),
          h('span', { key: 't' }, (item.index + 1) + '. ' + (item.summary || item.op + ' · ' + item.taskId) + (duplicateText(item) ? ' · ' + duplicateText(item) : '') + (item.error ? ' · ' + item.error : '')),
        ])
      }),
      created.length ? h('div', { key: 'created', style: { ...S.hint, marginTop: 4, color: S.text } }, '已创建：' + created.map((job) => job.id + ' · ' + job.kind + ' · ' + job.taskId).join('；')) : null,
    ]) : null,
    h('div', { key: 'note', style: { ...S.hint, marginTop: S.space8 } }, '面板当前提供多输入批量拆层；能力/脚本段的批量仍可用 task_batch 工具，使用同一套校验与原子去重。'),
  ].filter(Boolean))
}
