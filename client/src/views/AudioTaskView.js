/**
 * 音频任务视图（deliverableKind = audio，2C）。
 *
 * 只借用图层线的「轮次」骨架；这里是音频自己的东西：逐条试听、看时长/采样率/声道事实、
 * 勾选保留（keeps）、确认摘要、导出、交付。选择哪些音频是最终保留对象；未选候选不影响 digest。
 * 不解释 sentences / takes / gaps：那些是业务线自己的命名与能力参数。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, DisclosureButton, fmtTime, Modal } from '../controls.js'
import { TaskHeader } from './TaskHeader.js'
import { StageSection } from './StageSection.js'

export const NEED = ['api']

function fmtMs(ms) {
  const n = Number(ms) || 0
  return n >= 1000 ? (Math.round(n / 100) / 10).toFixed(1) + 's' : n + 'ms'
}

function audioFacts(audio) {
  const parts = []
  if (Number(audio.durationMs) > 0) parts.push(fmtMs(audio.durationMs))
  if (audio.sampleRate) parts.push(String(audio.sampleRate) + 'Hz')
  if (audio.channels) parts.push(String(audio.channels) + 'ch')
  if (audio.codec) parts.push(String(audio.codec))
  if (audio.bitsPerSample) parts.push(String(audio.bitsPerSample) + 'bit')
  return parts.join(' · ') || '音频事实未读'
}

function clipForPreview(text, max = 160) {
  const s = String(text || '').replace(/\s+/g, ' ').trim()
  return s.length > max ? s.slice(0, max) + '…' : s
}

function roundLabel(round, capabilities) {
  if (round.capability) {
    const def = (capabilities || []).find((cap) => cap.name === round.capability) || null
    const label = def && def.label ? String(def.label) : String(round.capability)
    const alias = def && def.label && def.label !== round.capability ? ' (' + round.capability + ')' : ''
    return [round.id || '', label + alias].filter(Boolean).join(' · ')
  }
  if (String(round.op || '') === 'audio-import') return String(round.id || '') + ' · 内置导入'
  return [round.id || '', round.op || round.kind || 'audio'].filter(Boolean).join(' · ')
}

export function AudioTaskView(props) {
  const S = props.S
  const api = props.api
  const session = props.session
  const taskId = props.taskId
  const detail = props.detail
  const progress = detail.progress || { steps: [], doneCount: 0, total: 5, stateLabel: '', next: null }
  const stageOf = (id) => (detail.stages || []).find((stage) => stage.id === id) || { id, results: [] }
  const stepOf = (id) => (progress.steps || []).find((step) => step.id === id) || { id, label: id, status: 'pending', statusLabel: '' }
  const roundStage = stageOf('layers')
  const rounds = Array.isArray(roundStage.results) ? roundStage.results : []
  const exportResults = Array.isArray(stageOf('export').results) ? stageOf('export').results : []
  const deliverResults = Array.isArray(stageOf('deliver').results) ? stageOf('deliver').results : []
  const inputs = Array.isArray(detail.inputs) ? detail.inputs : []
  const keeps = Array.isArray(detail.keeps) ? detail.keeps : []
  const decisions = Array.isArray(detail.decisions) ? detail.decisions.filter((d) => d && d.kind === 'audio') : []
  const confirmed = Boolean(detail.confirm && detail.confirm.confirmed === true)
  const digest = String((detail.confirm && detail.confirm.digest) || '')
  const decision = detail.confirm && detail.confirm.decision ? detail.confirm.decision : null
  const lastExport = exportResults.length ? exportResults[exportResults.length - 1] : null
  const lastDeliver = deliverResults.length ? deliverResults[deliverResults.length - 1] : null
  const exportCurrent = Boolean(lastExport && confirmed && String(lastExport.deliverableDigest || lastExport.keepsDigest || '') === digest)
  const deliverCurrent = Boolean(exportCurrent && lastDeliver && String(lastDeliver.exportId || '') === String(lastExport.id || ''))
  const audioCount = rounds.reduce((sum, round) => sum + (round.audios || []).length, 0)
  const totalDurationMs = rounds.reduce((sum, round) => sum + (round.audios || []).reduce((n, audio) => n + (Number(audio.durationMs) || 0), 0), 0)
  const keptCount = keeps.length
  const keptDurationMs = keeps.reduce((sum, keep) => {
    const round = rounds.find((row) => row.id === keep.resultId)
    const audio = round && (round.audios || []).find((row) => Number(row.index) === Number(keep.index))
    return sum + Number((audio && audio.durationMs) || 0)
  }, 0)
  const audioOps = (detail.capabilities || []).filter((cap) => cap.capabilityKind === 'audio-op')
  const roundSig = rounds.map((round) => String(round.id)).join('|')

  const [openSections, setOpenSections] = React.useState({ layers: true })
  const [openRounds, setOpenRounds] = React.useState(() => {
    const init = {}
    if (rounds.length) init[rounds[rounds.length - 1].id] = true
    return init
  })
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState('info')
  const [roundModalId, setRoundModalId] = React.useState('')

  React.useEffect(() => {
    setMessage(''); setBusy(''); setOpenSections({ layers: true }); setRoundModalId('')
  }, [taskId])

  React.useEffect(() => {
    const latest = rounds.length ? rounds[rounds.length - 1] : null
    if (latest) setOpenRounds((prev) => ({ ...prev, [latest.id]: true }))
  }, [roundSig])

  const reload = async () => {
    if (typeof props.reload === 'function') await props.reload()
    if (typeof props.onChanged === 'function') props.onChanged()
  }
  const reportError = (failure) => { setTone('danger'); setMessage(String((failure && failure.message) || failure)) }

  const post = async (which, body, okMessage) => {
    setBusy(which); setMessage('')
    try {
      const response = await api.post(which, { session, taskId, ...body })
      if (response && response.error) throw new Error(response.error)
      setTone('ok'); setMessage(okMessage(response || {}))
      await reload()
    } catch (failure) {
      reportError(failure)
    } finally { setBusy('') }
  }

  const onConfirm = () => {
    if (keptCount === 0) { setTone('danger'); setMessage('先在轮次里勾选要交付的音频，再确认'); return }
    const keys = keeps.map((keep) => keep.resultId + '#' + keep.index).join('、')
    void post('confirm', { note: '面板确认：保留 ' + keptCount + ' 条音频（' + keys + '）' }, (response) => '已确认 ' + String((response.decision && response.decision.id) || ''))
  }
  const onExport = () => {
    if (!confirmed) { setTone('danger'); setMessage('先确认这版音频，再导出'); return }
    void post('export', {}, (response) => '已导出 ' + String(response.exportId || '') + ' · ' + String(response.audioCount || response.fileCount || 0) + ' 条音频' + ((response.audioAssets || []).length ? ' · 资产 ' + response.audioAssets.map((asset) => asset.assetId + '@v' + asset.version).join(', ') : ''))
  }
  const onDeliver = () => {
    if (!exportCurrent) { setTone('danger'); setMessage('先导出一份与当前确认一致的音频，再交付'); return }
    void post('deliver', { note: '面板交付', exportId: lastExport ? lastExport.id : '' }, (response) => '已交付 ' + String(response.id || '') + (response.dir ? ' · ' + response.dir : ''))
  }

  const toggleKeep = async (resultId, index, on) => {
    setBusy('keep:' + resultId + '#' + index); setMessage('')
    try {
      const response = await api.keep(session, taskId, resultId, index, on)
      if (response && response.error) throw new Error(response.error)
      setTone('ok')
      setMessage(on ? '已保留 ' + resultId + ' #' + index + '（现在参与确认摘要）' : '已移除 ' + resultId + ' #' + index + '（不影响其他已选）')
      await reload()
    } catch (failure) { reportError(failure) } finally { setBusy('') }
  }

  const copyHandoff = async () => {
    const lines = [
      '[asset-studio] 音频任务 · ' + taskId,
      '工作区：' + String(props.workspaceDir || '?'),
      '任务：' + taskId,
      '轮次：' + rounds.length + ' 轮 / ' + audioCount + ' 条 · 已选 ' + keptCount + ' 条',
      '进度：' + String(progress.stateLabel || '') + (progress.next ? ' · 下一步 ' + String(progress.next.label || '') : ''),
    ]
    lines.push('需求：')
    const ok = typeof props.copyText === 'function' ? await props.copyText(lines.join('\n')) : false
    setTone(ok ? 'ok' : 'danger')
    setMessage(ok ? '已复制交接文本：去对话里粘贴，在「需求：」后面补上你的要求' : '复制失败')
  }

  const openStage = (id) => {
    setOpenSections((prev) => ({ ...prev, [id]: true }))
    try {
      const node = document.querySelector('[data-ls-stage="' + id + '"]')
      if (node && node.scrollIntoView) node.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } catch (error) { /* ignore */ }
  }
  const nextAction = progress.next || null
  const headerNext = nextAction ? {
    label: nextAction.label || '下一步',
    onClick: () => {
      if (nextAction.id === 'confirm') onConfirm()
      else if (nextAction.id === 'export') onExport()
      else if (nextAction.id === 'deliver') onDeliver()
      else if (nextAction.id === 'layers') openStage('layers')
      else if (nextAction.id === 'input') openStage('input')
    },
  } : null

  const stageProps = (id) => ({
    key: 'stage-' + id, S, id, label: stepOf(id).label || id, summary: stageSummaries[id],
    open: openSections[id] === true, onToggle: () => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) })),
    probe: 'audio-stage-' + id,
  })
  const stageSummaries = {
    input: stepOf('input').statusLabel + (inputs.length ? ' · ' + inputs.length + ' 个输入' : ' · 可选'),
    layers: stepOf('layers').statusLabel + ' · ' + rounds.length + ' 轮 · ' + audioCount + ' 条 · 已选 ' + keptCount,
    confirm: stepOf('confirm').statusLabel + (decision ? ' · ' + decision.id : ''),
    export: stepOf('export').statusLabel + (lastExport ? ' · ' + lastExport.id : ''),
    deliver: stepOf('deliver').statusLabel + (lastDeliver ? ' · ' + lastDeliver.id : ''),
  }

  const audioRow = (round, audio) => {
    const kept = audio.kept === true || keeps.some((keep) => String(keep.resultId) === String(round.id) && Number(keep.index) === Number(audio.index))
    const src = audio.abs && !audio.missing ? api.image(audio.abs, audio.actualSha256 || audio.sha256 || String(audio.index)) : undefined
    const changed = Boolean(audio.exists && audio.actualSha256 && audio.sha256 && audio.actualSha256 !== audio.sha256)
    return h('div', {
      key: 'audio-' + round.id + '-' + audio.index,
      'data-probe': 'audio-item-' + round.id + '-' + audio.index,
      style: {
        display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: S.radiusSm,
        border: S.borderWidth + ' solid ' + (kept ? S.keepAccent : S.line2), background: kept ? S.keepSoft : S.card,
      },
    }, [
      h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'idx', style: { ...S.type.code, flex: '0 0 auto' } }, '#' + String(audio.index)),
        h('span', { key: 'name', style: S.type.bodyStrong }, String(audio.name || '未命名')),
        audio.label ? h('span', { key: 'label', style: S.badge }, String(audio.label)) : null,
        audio.group ? h('span', { key: 'group', style: S.badge }, String(audio.group)) : null,
        h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
        h('span', { key: 'facts', style: S.type.hint }, audioFacts(audio)),
      ].filter(Boolean)),
      !audio.exists || audio.missing ? h('div', { key: 'missing', style: { ...S.type.hint, color: S.danger } }, '⚠ 文件缺失：请重新 audio_get / 让智能体补上这一条') : null,
      changed ? h('div', { key: 'changed', style: { ...S.type.hint, color: S.warn } }, '⚠ 文件内容与记录校验值不一致：确认、导出会按当前文件内容计算，建议核对') : null,
      h('audio', {
        key: 'audio', controls: true, preload: 'metadata', src,
        'data-probe': 'audio-player-' + round.id + '-' + audio.index,
        style: { width: '100%', height: 32 },
      }),
      h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'wrap', 'data-probe': 'audio-keep-' + round.id + '-' + audio.index, style: { display: 'inline-flex' } },
          h(Checkbox, { S, checked: kept, disabled: busy !== '', onChange: (on) => { void toggleKeep(round.id, audio.index, on) } }, kept ? '已保留 · 参与确认摘要' : '保留这条')),
        h('span', { key: 'sha', style: S.type.code }, 'sha ' + String(audio.actualSha256 || audio.sha256 || '').slice(0, 12) + (audio.actualSha256 ? '' : ' · 待读')),
        ...(audio.warnings || []).map((warning, wi) => h('span', { key: 'warn-' + wi, style: { ...S.type.hint, color: S.warn } }, '⚠ ' + String(warning))),
      ]),
      audio.note ? h('div', { key: 'note', 'data-probe': 'audio-note-' + round.id + '-' + audio.index, style: { ...S.type.hint, lineHeight: S.lhBody } }, '说明：' + clipForPreview(audio.note, 180)) : null,
      audio.path ? h('div', { key: 'path', title: audio.path, style: { ...S.type.code, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, audio.path) : null,
    ].filter(Boolean))
  }

  const roundBlock = (round) => {
    const audios = Array.isArray(round.audios) ? round.audios : []
    const keptHere = audios.filter((audio) => audio.kept === true || keeps.some((keep) => keep.resultId === round.id && Number(keep.index) === Number(audio.index))).length
    const open = openRounds[round.id] === true
    const totalMs = audios.reduce((sum, audio) => sum + (Number(audio.durationMs) || 0), 0)
    return h('div', {
      key: 'round-' + round.id, 'data-probe': 'audio-round-' + round.id,
      style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusMd, background: S.float, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 },
    }, [
      h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'id', style: { ...S.type.bodyStrong, fontFamily: S.fontCode } }, roundLabel(round, detail.capabilities)),
        h('span', { key: 'count', style: S.type.hint }, audios.length + ' 条音频' + (totalMs ? ' · ' + fmtMs(totalMs) : '')),
        h('span', { key: 'kept', style: S.type.hint }, '已选本轮的 ' + keptHere + ' 条'),
        h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
        round.createdAt ? h('span', { key: 'time', style: S.type.hint }, fmtTime(round.createdAt)) : null,
        h(Btn, { key: 'details', tone: 'quiet', size: 'sm', 'data-probe': 'audio-round-details-' + round.id, onClick: () => setRoundModalId(round.id) }, '能力详情'),
        h(DisclosureButton, { key: 'tg', S, open, 'data-probe': 'audio-round-toggle-' + round.id, onClick: () => setOpenRounds((prev) => ({ ...prev, [round.id]: !(prev[round.id] === true) })) }, open ? '收起' : '展开'),
      ].filter(Boolean)),
      round.context && (round.context.title || round.context.note || (round.context.fields || []).length || (round.context.refs || []).length)
        ? h('div', { key: 'context', 'data-probe': 'audio-context-' + round.id, style: { display: 'flex', flexDirection: 'column', gap: 4, padding: 8, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card } }, [
            round.context.title ? h('div', { key: 'title', style: S.type.bodyStrong }, String(round.context.title)) : null,
            round.context.note ? h('div', { key: 'note', style: { ...S.type.hint, lineHeight: S.lhBody, whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, clipForPreview(round.context.note, 180)) : null,
            (round.context.fields || []).length ? h('div', { key: 'fields', style: { ...S.type.hint, lineHeight: S.lhBody } }, round.context.fields.slice(0, 2).map((field) => String(field.label) + '：' + clipForPreview(field.value, 60)).join(' · ')) : null,
            h('div', { key: 'row', style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } }, [
              h(Btn, { key: 'open', tone: 'quiet', size: 'sm', 'data-probe': 'audio-context-open-' + round.id, onClick: () => setRoundModalId(round.id) }, '查看上下文'),
              (round.context.refs || []).length ? h('span', { key: 'refs', style: S.type.hint }, '参考音频 ' + round.context.refs.length + (round.context.refs.some((ref) => ref.exists === false) ? '（含缺失）' : '')) : null,
              round.contextUpdatedAt ? h('span', { key: 'upt', style: S.type.hint }, '更新于 ' + fmtTime(round.contextUpdatedAt)) : null,
            ]),
          ].filter(Boolean))
        : null,
      open ? h('div', { key: 'audios', style: { display: 'flex', flexDirection: 'column', gap: 6 } }, audios.map((audio) => audioRow(round, audio))) : h('div', { key: 'collapsed', style: S.type.hint }, '展开看音频项；文字名/标签/分组只由你的业务线约定，插件不解释'),
    ])
  }

  const tip = h('div', { key: 'audio-tip', style: { ...S.type.hint, lineHeight: S.lhBody } }, [
    h('div', { key: 't1' }, '音频任务 = 轮次 + 多音频。逐条试听，勾选「保留」的音频才会进入确认摘要与导出；未选的候选不参与。'),
    h('div', { key: 't2' }, '改保留对象 → 旧确认、旧导出自动过期。这里不解释句子、候选、间隔等业务约定。'),
  ])
  const emptyRounds = h('div', { key: 'empty-rounds', 'data-probe': 'audio-empty-rounds', style: { display: 'flex', flexDirection: 'column', gap: 6, padding: 8, border: S.borderWidth + ' dashed ' + S.line2, borderRadius: S.radiusSm } }, [
    h('div', { key: 't', style: S.type.bodyStrong }, '还没有音频轮次'),
    h('div', { key: 'd', style: { ...S.type.hint, lineHeight: S.lhBody } }, '可以把已有 wav 导入为一轮多个候选，或调用已登记的音频能力产出一轮。也可以点右上角「让智能体接着做」。'),
    audioOps.length
      ? h('div', { key: 'ops', style: S.type.hint }, '已登记的音频能力：' + audioOps.map((cap) => cap.name + (cap.label && cap.label !== cap.name ? '（' + cap.label + '）' : '')).join('、'))
      : h('div', { key: 'noops', style: S.type.hint }, '当前工作区还没有音频能力；文本转语音、拼装等能力由智能体登记，插件不内置。'),
  ])

  const confirmBlock = h('div', { key: 'confirm-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'state', 'data-probe': 'audio-confirm-state', style: { ...S.type.hint, color: confirmed ? S.ok : decisions.length ? S.warn : S.muted } },
      confirmed ? '已确认 ' + String(decision ? decision.id : '') + ' · digest ' + digest.slice(0, 20) + '…'
        : decisions.length ? '确认已过期：保留对象或文件内容变了，需重新确认后再导出' : (keptCount === 0 ? '还没有保留音频：先在上面的轮次里勾选要交付的条目' : '未确认：确认这版后锁定保留内容的校验值和顺序')),
    decision ? h('div', { key: 'meta', style: { ...S.type.hint, lineHeight: S.lhBody } }, [decision.by || '', decision.at ? fmtTime(decision.at) : '', decision.note ? '依据：' + decision.note : ''].filter(Boolean).join(' · ')) : null,
    h('div', { key: 'row', style: S.actions }, [
      h(Btn, { key: 'confirm', tone: confirmed ? 'quiet' : 'primary', size: 'md', disabled: busy !== '' || confirmed || keptCount === 0, 'data-probe': 'audio-task-confirm', onClick: () => onConfirm() }, busy === 'confirm' ? '确认中…' : (confirmed ? '已确认' : '确认这版')),
      h('span', { key: 'sum', style: S.type.hint }, '已选 ' + keptCount + ' 条' + (keptDurationMs ? ' · ' + fmtMs(keptDurationMs) : '')),
      decisions.length ? h('span', { key: 'hist', style: S.type.hint }, '历史确认 ' + decisions.length + ' 次') : null,
    ]),
  ])

  const exportBlock = h('div', { key: 'export-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
      h(Btn, { key: 'export', tone: 'quiet', size: 'md', disabled: busy !== '' || !confirmed, 'data-probe': 'audio-task-export', onClick: () => onExport() }, busy === 'export' ? '导出中…' : '导出音频'),
      h('span', { key: 'hint', style: S.type.hint }, !confirmed ? '先确认这版后才能导出' : (exportCurrent ? '当前导出与确认一致' : '当前确认尚未导出，或上次导出已过期')),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h('span', { key: 'facts', style: S.type.hint }, '保留 ' + keptCount + ' 条 → 导出包 + manifest.json'),
    ]),
    lastExport
      ? h('div', { key: 'last', 'data-probe': 'audio-last-export', style: { ...S.type.hint, lineHeight: S.lhBody } }, [
          '最近导出：' + String(lastExport.id || '') + ' · ' + (exportCurrent ? '当前有效' : '已过期') + ' · ' + String(lastExport.audioCount || (lastExport.files || []).length || 0) + ' 条 · ' + String(lastExport.dir || ''),
          (lastExport.audioAssets || []).length ? '\n已登记音频资产：' + lastExport.audioAssets.map((asset) => asset.assetId + '@v' + asset.version + (asset.created ? '（新建）' : '（复用）')).join('、') + ' — 可直接在导演台添加到时间线' : '',
        ].join(''))
      : h('div', { key: 'noexport', style: S.type.hint }, '还没导出。导出会给每条保留的音频生成素材资产，可给导演台用。'),
  ])

  const deliverBlock = h('div', { key: 'deliver-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'row', style: { ...S.actions, alignItems: 'center' } }, [
      h(Btn, { key: 'deliver', tone: 'quiet', size: 'md', disabled: busy !== '' || !exportCurrent || deliverCurrent, 'data-probe': 'audio-task-deliver', onClick: () => onDeliver() }, busy === 'deliver' ? '交付中…' : (deliverCurrent ? '已交付' : '交付')),
      h('span', { key: 'h', style: S.type.hint }, deliverCurrent ? '当前导出已交付' : (!exportCurrent ? '先导出与当前确认一致的一份' : '可交付当前导出')),
    ]),
    lastDeliver
      ? h('div', { key: 'last', 'data-probe': 'audio-last-deliver', style: { ...S.type.hint } }, '最近交付：' + String(lastDeliver.id || '') + (lastDeliver.dir ? ' · ' + lastDeliver.dir : '') + (deliverCurrent ? ' · 当前有效' : ' · 已过期'))
      : h('div', { key: 'none', style: S.type.hint }, '还没交付。交付单会记录保留的音频、确认与导出校验值。'),
  ])

  const modalRound = roundModalId ? (rounds.find((round) => String(round.id) === String(roundModalId)) || null) : null
  const modalCap = modalRound && modalRound.capability ? ((detail.capabilities || []).find((cap) => cap.name === modalRound.capability) || null) : null
  const preStyle = {
    margin: 0, padding: '8px 10px', background: S.card, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
    ...S.type.code, lineHeight: 1.6, color: S.text, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
  }
  let roundModal = null
  if (modalRound) {
    const context = modalRound.context || null
    const modalBody = []
    if (context) {
      if (context.title) modalBody.push(h('div', { key: 'ctitle', style: S.type.cardTitle }, String(context.title)))
      if (context.note) modalBody.push(h('pre', { key: 'cnote', style: preStyle }, String(context.note)))
      for (const [fi, field] of (context.fields || []).entries()) {
        modalBody.push(h('div', { key: 'field-' + fi, style: { display: 'flex', flexDirection: 'column', gap: 2 } }, [
          h('div', { key: 'l', style: S.type.hint }, String(field.label)),
          h('pre', { key: 'v', style: preStyle }, String(field.value)),
        ]))
      }
      const refs = context.refs || []
      if (refs.length) {
        modalBody.push(h('div', { key: 'refhead', style: S.type.sectionTitle }, '参考音频'))
        for (const [ri, ref] of refs.entries()) {
          const label = String(ref.label || ref.name || (ref.kind === 'asset' ? ref.assetId + (ref.version ? '@v' + ref.version : '') : ref.resultId + '#' + ref.index))
          const exists = ref.exists !== false && ref.abs
          const src = exists ? api.image(ref.abs, ref.actualSha256 || ref.sha256 || String(ri)) : undefined
          modalBody.push(h('div', { key: 'ref-' + ri, 'data-probe': 'audio-context-ref-' + ri, style: { display: 'flex', flexDirection: 'column', gap: 4, padding: 8, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.card } }, [
            h('div', { key: 'head', style: { ...S.type.hint, color: S.text } }, label + (ref.kind === 'asset' ? ' · 素材 ' + ref.assetId + ' v' + ref.version : ' · 轮次 ' + ref.resultId + ' #' + ref.index)),
            exists
              ? h('audio', { key: 'audio', controls: true, preload: 'metadata', src, style: { width: '100%', height: 32 } })
              : h('div', { key: 'missing', style: { ...S.type.hint, color: S.danger } }, '⚠ 参考音频缺失'),
            exists ? h('div', { key: 'facts', style: S.type.hint }, audioFacts(ref) + (ref.sha256 ? ' · sha ' + String(ref.sha256).slice(0, 12) : '')) : null,
          ].filter(Boolean)))
        }
      }
      if (modalRound.contextUpdatedAt) modalBody.push(h('div', { key: 'at', style: S.type.hint }, '更新于 ' + fmtTime(modalRound.contextUpdatedAt)))
    } else {
      modalBody.push(h('div', { key: 'noctx', style: S.type.hint }, '这一轮还没有智能体自定义的说明/参考音频。'))
    }
    const notes = (modalRound.audios || []).filter((audio) => audio.note)
    if (notes.length) {
      modalBody.push(h('div', { key: 'notes', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
        h('div', { key: 'h', style: S.type.sectionTitle }, '音频说明'),
        ...notes.map((audio) => h('div', { key: 'note-' + audio.index, style: { display: 'flex', flexDirection: 'column', gap: 2 } }, [
          h('div', { key: 'l', style: S.type.hint }, '#' + String(audio.index) + ' · ' + String(audio.name || '')),
          h('pre', { key: 'v', style: preStyle }, String(audio.note)),
        ])),
      ]))
    }
    modalBody.push(h('div', { key: 'cap-section', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
      h('div', { key: 'h', style: S.type.sectionTitle }, '能力与参数'),
      h('div', { key: 'meta', style: { ...S.type.hint, lineHeight: S.lhBody } }, [
        'op ' + String(modalRound.op || 'audio'),
        modalRound.capability ? ' · capability ' + String(modalRound.capability) + (modalCap && modalCap.label ? '「' + modalCap.label + '」' : '') : ' · 内置',
        modalCap && modalCap.capabilityKind ? ' · ' + modalCap.capabilityKind : '',
        modalRound.script ? ' · 脚本 ' + String(modalRound.script) : '',
        modalRound.scriptSha256 ? ' · sha ' + String(modalRound.scriptSha256).slice(0, 12) : '',
      ].join('')),
      h('pre', { key: 'params', 'data-probe': 'audio-round-params', style: preStyle }, JSON.stringify(modalRound.params || {}, null, 2)),
    ]))
    roundModal = h(Modal, {
      key: 'audio-round-modal', S, open: true, size: 'wide',
      title: '轮次上下文 / 能力详情 · ' + String(modalRound.id),
      onClose: () => setRoundModalId(''),
      footer: [h(Btn, { key: 'close', tone: 'primary', size: 'md', onClick: () => setRoundModalId('') }, '关闭')],
    }, [h('div', { key: 'body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, modalBody)])
  }

  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h(TaskHeader, {
      S, taskId, title: '音频任务 · ' + String(detail.title || ''), progress, next: headerNext,
      archived: Boolean(detail.archivedAt), running: false, showCanvas: false,
      onHandoff: () => { void copyHandoff() },
      dotColor: (status, sx) => status === 'done' ? sx.ok : status === 'blocked' || status === 'expired' ? sx.warn : sx.muted,
    }),
    message ? h('div', { key: 'msg', 'data-probe': 'audio-message', style: { ...S.type.hint, color: tone === 'ok' ? S.ok : tone === 'danger' ? S.danger : S.muted } }, message) : null,
    tip,
    h(StageSection, stageProps('input'), h('div', { key: 'input-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      h('div', { key: 'meta', style: S.type.hint }, inputs.length ? '输入池：' + inputs.length + ' 项（音频资产可直接加入音频任务输入池）' : '输入池为空（可选）。这个任务不需要参考图；音频源可在轮次 / 能力参数里引用。'),
      inputs.length ? h('div', { key: 'list', style: S.type.hint }, inputs.slice(0, 20).map((item) => (item.assetId || item.inputId || item.id || '') + ' · ' + String(item.name || '')).join('；')) : null,
    ].filter(Boolean))),
    h(StageSection, stageProps('layers'), h('div', { key: 'layers-body', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
      rounds.length === 0 ? emptyRounds : null,
      ...rounds.slice().reverse().map((round) => roundBlock(round)),
      rounds.length ? h('div', { key: 'round-hint', style: S.type.hint }, '逐条试听 → 勾选要交付的音频 → 确认。未选候选不参与；新增候选轮次不会让旧确认过期。') : null,
    ].filter(Boolean))),
    h(StageSection, stageProps('confirm'), confirmBlock),
    h(StageSection, stageProps('export'), exportBlock),
    h(StageSection, stageProps('deliver'), deliverBlock),
    roundModal,
  ])
}
