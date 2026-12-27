/**
 * 资产详情弹窗（设计规范见 docs/ui/asset-library.md）。
 * 摘要 → 基本信息 → 版本与引用 → 底部动作。
 */
import { React, h } from '../react.js'
import { Btn, EntryLink, Field, Modal, fmtTime } from '../controls.js'
import { ResourcePicker } from './ResourcePicker.js'
import { SpritePlayer } from './SpritePlayer.js'
import { FontGlyphPreview } from './FontGlyphPreview.js'

export const NEED = ['Thumb', 'api']

export const STATUS_LABEL = { draft: '草稿', approved: '已确认', deprecated: '已弃用' }

function workbenchSource(source) {
  const w = source && source.workbench
  if (!w || typeof w !== 'object') return ''
  const label = w.kind === 'pipeline' ? '管线 ' + (w.pipelineId || '') : (w.kind === 'session' ? '会话 ' + (w.sessionKey || '') : '')
  return '来源：工作台' + (label ? ' / ' + label : '') + ' · ' + String(w.relative || '')
}

export function sourceText(asset) {
  if (asset && asset.derivedFrom && asset.derivedFrom.assetId) return '来源：派生自 ' + asset.derivedFrom.assetId + '@v' + String(asset.derivedFrom.version || '?') + '（规格变更）'
  const source = asset && asset.source
  if (!source) return '来源：外部导入'
  const wb = workbenchSource(source)
  if (wb) return wb
  if (source.kind === 'sprite-import') return '来源：外部精灵导入'
  const parts = []
  if (source.taskId) parts.push(source.taskId)
  if (source.resultId) parts.push(source.resultId + (source.index !== undefined ? '#' + source.index : ''))
  if (parts.length === 0) return source.kind === 'input' ? '来源：外部输入' : '来源：外部导入'
  return '来源：' + parts.join(' / ')
}

export function audioFactsText(version) {
  const v = version || {}
  const bits = []
  if (Number(v.durationMs) > 0) bits.push((Number(v.durationMs) / 1000).toFixed(2).replace(/\.?0+$/, '') + 's')
  if (Number(v.sampleRate) > 0) bits.push((Number(v.sampleRate) / 1000).toFixed(1).replace(/\.0$/, '') + ' kHz')
  if (Number(v.channels) > 0) bits.push(Number(v.channels) + ' 声道')
  if (v.codec) bits.push(String(v.codec))
  if (Number(v.bitRate) > 0) bits.push(Math.round(Number(v.bitRate) / 1000) + ' kbps')
  return bits.join(' · ')
}

export function fontFactsText(version) {
  const v = version || {}
  const ext = String(v.file || '').toLowerCase().endsWith('.otf') ? 'OTF' : 'TTF'
  return ext + ' · sha ' + String(v.sha256 || '').slice(0, 8)
}

export function StatusBadge(props) {
  const S = props.S
  const status = props.status
  const color = status === 'approved' ? S.ok : status === 'deprecated' ? S.warn : S.muted
  return h('span', {
    style: {
      display: 'inline-flex', alignItems: 'center', padding: '2px 7px',
      border: S.borderWidth + ' solid ' + color, borderRadius: 999,
      ...S.type.label, color, whiteSpace: 'nowrap',
    },
  }, STATUS_LABEL[status] || status)
}

function versionSourceText(version) {
  const source = version && version.source
  if (!source) return '来源：—'
  const wb = workbenchSource(source)
  if (wb) return wb
  if (source.kind === 'sprite-import') return '来源：外部精灵导入'
  if (source.taskId) return '来源：' + source.taskId + (source.resultId ? ' / ' + source.resultId + (source.index !== undefined ? '#' + source.index : '') : '')
  if (source.kind === 'version') return '来源：追加版本'
  if (source.kind === 'input') return '来源：外部输入'
  return '来源：外部导入'
}

function readonlyTags(tags) {
  const list = tags || []
  if (list.length === 0) return '无标签'
  return list.join(' · ')
}

export function AssetDetail(props) {
  const S = props.S
  const Thumb = props.Thumb
  const api = props.api
  const assetId = props.assetId
  const [detail, setDetail] = React.useState(null)
  const [form, setForm] = React.useState({ alias: '', tags: '', role: 'ref', notes: '' })
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [msgTone, setMsgTone] = React.useState('info')
  const [loading, setLoading] = React.useState(true)
  const [picking, setPicking] = React.useState(false)
  const [deprecateOpen, setDeprecateOpen] = React.useState(false)

  const refresh = async () => {
    setLoading(true)
    try {
      const body = await api.post('asset', { session: props.session, action: 'get', assetId })
      if (body && body.error) throw new Error(body.error)
      setDetail(body)
      const asset = (body && body.asset) || {}
      setForm({ alias: asset.alias || '', tags: (asset.tags || []).join(' '), role: asset.role || 'ref', notes: asset.notes || '' })
    } catch (failure) {
      setMsgTone('danger')
      setMsg(String((failure && failure.message) || failure))
    } finally { setLoading(false) }
  }

  React.useEffect(() => {
    setDetail(null)
    setMsg('')
    setDeprecateOpen(false)
    void refresh()
  }, [assetId])

  const asset = detail && detail.asset ? detail.asset : null
  const isSprite = Boolean(asset) && asset.assetType === 'sprite'
  const isAudio = Boolean(asset) && asset.assetType === 'audio'
  const isFont = Boolean(asset) && asset.assetType === 'font'
  const current = asset ? ((detail.versions || []).find((row) => Number(row.version) === Number(asset.currentVersion)) || (detail.versions || [])[(detail.versions || []).length - 1] || {}) : {}
  const dirty = Boolean(asset) && (
    String(form.alias || '').trim() !== String(asset.alias || '') ||
    String(form.role || '').trim() !== String(asset.role || 'ref') ||
    String(form.notes || '') !== String(asset.notes || '') ||
    String(form.tags || '').split(/[\s,，]+/).filter(Boolean).join(' ') !== (asset.tags || []).join(' ')
  )

  const mutate = async (patch, success) => {
    if (!asset) return
    setBusy(true)
    setMsg('')
    try {
      const body = await api.post('asset', { session: props.session, action: 'update', assetId: asset.id, ...patch })
      if (body && body.error) throw new Error(body.error)
      setMsgTone('ok')
      setMsg(success)
      await refresh()
      if (props.onChanged) await props.onChanged()
    } catch (failure) {
      setMsgTone('danger')
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const saveMeta = () => {
    if (!asset || !dirty) return
    const tags = String(form.tags || '').split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean)
    void mutate({ alias: form.alias, tags, role: form.role, notes: form.notes }, '已保存资产元数据')
  }

  const changeStatus = (nextStatus) => {
    if (!asset) return
    void mutate({ status: nextStatus }, '状态已更新为「' + STATUS_LABEL[nextStatus] + '」')
  }

  const addVersion = async (abs) => {
    setPicking(false)
    if (!asset || !abs) return
    setBusy(true)
    setMsg('')
    try {
      const body = await api.post('asset', { session: props.session, action: 'addversion', assetId: asset.id, path: abs })
      if (body && body.error) throw new Error(body.error)
      setMsgTone('ok')
      setMsg(body && body.created === false ? '同内容已是 v' + String(body.version && body.version.version) + '，未新增重复版本' : '已追加 v' + String(body.version && body.version.version))
      await refresh()
      if (props.onChanged) await props.onChanged()
    } catch (failure) {
      setMsgTone('danger')
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const copyRef = () => {
    if (!asset) return
    const text = asset.id + '@v' + asset.currentVersion
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
        setMsgTone('ok')
        setMsg('已复制资产引用：' + text)
      } else setMsg(text)
    } catch (error) { setMsg(text) }
  }

  const exportSprite = async (capability) => {
    if (!asset) return
    setBusy(true)
    setMsg('')
    setMsgTone('info')
    try {
      const body = await api.post('asset', { session: props.session, assetId: asset.id, action: 'spriteexport', capability: capability.id, params: {} })
      if (body && body.error) throw new Error(body.error)
      setMsgTone('ok')
      setMsg('已导出：' + body.record.dir + ' · ' + body.record.files.length + ' 个文件 · ' + body.record.id)
      await refresh()
      if (props.onChanged) await props.onChanged()
    } catch (failure) {
      setMsgTone('danger')
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const requestSpriteTask = () => {
    if (!asset || !isSprite) return
    if (props.onRequestSpriteTask) props.onRequestSpriteTask(asset)
    else {
      setMsgTone('danger')
      setMsg('当前界面没有接入新建任务弹窗')
    }
  }

  const openDeprecate = () => { if (!busy) setDeprecateOpen(true) }
  const statusActions = !asset ? []
    : asset.status === 'draft'
      ? [
        h(Btn, { key: 'approve', tone: 'quiet', size: 'md', disabled: busy, onClick: () => changeStatus('approved') }, '确认资产'),
        h(Btn, { key: 'deprecate', tone: 'quiet', size: 'md', disabled: busy, 'data-probe': 'asset-deprecate-open', onClick: openDeprecate }, '弃用资产'),
      ]
      : asset.status === 'approved'
        ? [h(Btn, { key: 'deprecate', tone: 'quiet', size: 'md', disabled: busy, 'data-probe': 'asset-deprecate-open', onClick: openDeprecate }, '弃用资产')]
        : [h(Btn, { key: 'restore', tone: 'quiet', size: 'md', disabled: busy, 'data-probe': 'asset-restore-draft', onClick: () => changeStatus('draft') }, '恢复为草稿')]

  const footer = h('div', { key: 'f', style: { display: 'flex', alignItems: 'center', gap: S.space8, width: '100%' } }, [
    h(Btn, { key: 'copy', tone: 'quiet', size: 'md', disabled: busy, onClick: copyRef }, '复制引用'),
    ...statusActions,
    h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
    h(Btn, { key: 'save', tone: 'primary', size: 'md', disabled: busy || !dirty, onClick: saveMeta }, busy ? '保存中…' : '保存'),
  ])

  const fieldLabel = (label, control) => h('label', { style: { display: 'block', minWidth: 0 } }, [
    h('div', { key: 'l', style: { ...S.type.label, marginBottom: 4 } }, label),
    control,
  ])
  const exportCaps = isSprite && detail && Array.isArray(detail.exportCapabilities) ? detail.exportCapabilities : []
  const spriteExports = isSprite && detail && Array.isArray(detail.exports) ? detail.exports : []

  return [
    h(Modal, {
      key: 'asset-detail', S, open: true, size: 'detail', title: '资产详情',
    onClose: props.onClose, footer,
  }, [
    loading && !asset ? h('div', { key: 'loading', style: S.type.hint }, '读取中…') : null,
    asset ? h('div', { key: 'content', style: { display: 'flex', flexDirection: 'column', gap: S.space16 } }, [
      h('div', { key: 'summary', style: { display: 'flex', gap: S.space12, alignItems: 'flex-start' } }, [
        isFont
          ? h(FontGlyphPreview, { key: 't', S, api, fontId: asset.id, version: current.version, fileAbs: detail.abs || '', sha256: current.sha256 || '', sample: 'Aa', style: { width: 96, height: 96, flex: '0 0 96px', borderRadius: S.radiusSm, background: S.card, border: S.borderWidth + ' solid ' + S.line2, color: S.accent, ...S.type.pageTitle } })
          : isAudio
            ? h('div', { key: 't', style: { width: 96, height: 96, flex: '0 0 96px', display: 'grid', placeItems: 'center', borderRadius: S.radiusSm, background: S.card, border: S.borderWidth + ' solid ' + S.line2, fontSize: 36, color: S.accent } }, '♪')
            : h(Thumb, { key: 't', abs: detail.abs || '', S, style: { width: 96, height: 96, flex: '0 0 96px', objectFit: 'contain', borderRadius: S.radiusSm, background: S.checkerSmall }, onZoom: (url, abs) => { if (props.onZoom) props.onZoom(url, abs) } }),
        h('div', { key: 'meta', style: { flex: '1 1 auto', minWidth: 0 } }, [
          h('div', { key: 'id-row', style: { display: 'flex', alignItems: 'center', gap: S.space8, flexWrap: 'wrap' } }, [
          h('span', { key: 'id', style: { ...S.type.pageTitle, fontFamily: S.fontCode } }, asset.id),
            h(StatusBadge, { key: 'status', S, status: asset.status }),
            asset.alias ? h('span', { key: 'alias', style: { ...S.type.body, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, asset.alias) : null,
          ]),
          h('div', { key: 'source', style: { ...S.type.hint, marginTop: S.space4 } }, sourceText(asset)),
          h('div', { key: 'usage', style: S.type.hint }, '被 ' + String((detail.usedBy || []).length) + ' 个输入池引用' + ((detail.usedBy || []).length ? ' · ' + detail.usedBy.map((row) => row.taskId + ' / ' + row.inputId + ' @v' + row.version).join('、') : '')),
          h('div', { key: 'version', style: S.type.hint }, isSprite
            ? '当前 v' + asset.currentVersion + ' · ' + String((current.frames || []).length) + ' 帧 · ' + String(current.fps || '?') + ' fps · ' + (current.loop ? '循环' : '单次') + ' · ' + String((current.canvas && current.canvas.w) || current.w || '?') + '×' + String((current.canvas && current.canvas.h) || current.h || '?')
            : isAudio
              ? '当前 v' + asset.currentVersion + ' · ' + audioFactsText(current) + ' · sha ' + String(current.sha256 || '').slice(0, 8)
              : isFont
                ? '当前 v' + asset.currentVersion + ' · 字体 · ' + fontFactsText(current)
                : '当前 v' + asset.currentVersion + ' · ' + String(current.w || '?') + '×' + String(current.h || '?') + ' · sha ' + String(current.sha256 || '').slice(0, 8)),
        ]),
      ]),
      h('div', { key: 'divider1', style: { height: S.borderWidth, background: S.line } }),
      isSprite ? h('div', { key: 'sprite-task-entry', style: { display: 'flex', alignItems: 'center', gap: S.space8, padding: S.space8, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.card } }, [
        h('div', { key: 'copy', style: { flex: '1 1 auto', minWidth: 0 } }, [
          h('div', { key: 't', style: S.type.bodyStrong }, '用这个精灵新建任务'),
          h('div', { key: 'h', style: S.type.hint }, '打开统一的新建任务弹窗，已预选此精灵。下一步逐帧检查、确认、导出。'),
        ]),
        h(Btn, { key: 'create', tone: 'primary', size: 'md', disabled: busy, 'data-probe': 'asset-sprite-task', onClick: requestSpriteTask }, '用这个精灵新建任务…'),
      ]) : null,
      isSprite ? h('div', { key: 'sprite-preview', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'title', style: S.type.sectionTitle }, '精灵预览'),
        h(SpritePlayer, {
          S, api, frames: detail.frames || [], fps: current.fps, loop: current.loop,
          assetId: asset.id, version: current.version,
        }),
      ]) : null,
      isAudio ? h('div', { key: 'audio-preview', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'title', style: S.type.sectionTitle }, '音频预览'),
        h('audio', {
          key: 'audio', controls: true, preload: 'metadata', 'data-probe': 'asset-audio-player',
          src: detail.abs ? api.image(detail.abs, current.sha256 || String(asset.currentVersion || '')) : undefined,
          style: { width: '100%' },
        }),
        h('div', { key: 'facts', style: S.type.hint }, audioFactsText(current) || '未读取到音频元数据'),
      ]) : null,
      isFont ? h('div', { key: 'font-preview', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'title', style: S.type.sectionTitle }, '字体预览'),
        h(FontGlyphPreview, { key: 'sample', S, api, fontId: asset.id, version: current.version, fileAbs: detail.abs || '', sha256: current.sha256 || '', sample: '字月 Aa · 123', probe: 'asset-font-preview', style: { width: '100%', minHeight: 110, padding: 16, borderRadius: S.radiusSm, background: S.card, border: S.borderWidth + ' solid ' + S.line2, color: S.text } }),
        h('div', { key: 'facts', style: S.type.hint }, '用当前字体文件的真实字样；缺字时可能回退到系统字体。'),
      ]) : null,
      isSprite ? h('div', { key: 'sprite-export', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'title', style: S.type.sectionTitle }, '导出'),
        asset.status !== 'approved' ? h('div', { key: 'need-approve', style: S.type.hint }, '确认资产后可调用已登记的精灵导出能力。') : null,
        exportCaps.length === 0
          ? h('div', { key: 'none', style: S.type.hint }, '还没有登记精灵导出能力；可让智能体登记后再导出。')
          : h('div', { key: 'caps', style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, exportCaps.map((cap) => h(Btn, {
            key: 'cap-' + cap.id, tone: 'quiet', size: 'sm', disabled: busy || asset.status !== 'approved',
            title: JSON.stringify(cap.paramsHint || {}),
            onClick: () => { void exportSprite(cap) },
          }, cap.label))),
        spriteExports.length ? h('div', { key: 'exports', style: { display: 'flex', flexDirection: 'column', gap: 2 } }, spriteExports.slice().reverse().slice(0, 5).map((row) => h('div', { key: row.id, style: S.type.hint }, row.id + ' · v' + row.assetVersion + ' · ' + row.capability + ' · ' + (row.files || []).length + ' 个文件 · ' + row.dir))) : null,
      ]) : null,
      h('div', { key: 'basic', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
        h('div', { key: 'title', style: S.type.sectionTitle }, '基本信息'),
        h('div', { key: 'grid', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S.space8 + 'px ' + S.space12 + 'px' } }, [
          fieldLabel('别名', h(Field, { S, value: form.alias, onChange: (event) => setForm({ ...form, alias: event.target.value }), style: { width: '100%' } })),
          fieldLabel('角色', h(Field, { S, value: form.role, onChange: (event) => setForm({ ...form, role: event.target.value }), style: { width: '100%' } })),
        ]),
        fieldLabel('标签（空格或逗号分隔）', h(Field, { S, value: form.tags, onChange: (event) => setForm({ ...form, tags: event.target.value }), style: { width: '100%' } })),
        fieldLabel('备注', h(Field, { S, as: 'textarea', value: form.notes, onChange: (event) => setForm({ ...form, notes: event.target.value }), style: { width: '100%', minHeight: 72 } })),
      ]),
      h('div', { key: 'divider2', style: { height: S.borderWidth, background: S.line } }),
      h('div', { key: 'refs', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, [
        h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: S.space8 } }, [
          h('div', { key: 'title', style: S.type.sectionTitle }, '版本与引用'),
          isSprite ? null : h(Btn, { key: 'addversion', tone: 'quiet', size: 'sm', 'data-probe': 'asset-add-version', disabled: busy, onClick: () => setPicking(true) }, '追加版本'),
        ]),
        h('div', { key: 'versions', style: { display: 'flex', flexDirection: 'column', gap: 0, marginTop: S.space4 } }, (detail.versions || []).slice().sort((a, b) => Number(b.version) - Number(a.version)).map((row) => {
          const isCurrent = Number(row.version) === Number(asset.currentVersion)
          return h('div', { key: 'v' + row.version, style: { padding: '6px 0', borderBottom: S.borderWidth + ' solid ' + S.line } }, [
            h('div', { key: 'line', style: { display: 'flex', alignItems: 'baseline', gap: S.space8, minWidth: 0 } }, [
              h('span', { key: 'n', style: { ...S.type.code, color: isCurrent ? S.text : S.muted, flex: '0 0 auto' } }, 'v' + row.version),
              h('span', { key: 'cur', style: { ...S.type.hint, color: isCurrent ? S.keepAccent : S.muted, flex: '0 0 auto' } }, isCurrent ? '当前' : '历史'),
              h('span', { key: 'd', style: { ...S.type.hint, flex: '1 1 auto', minWidth: 0 } }, isSprite
                ? String((row.frames || []).length) + ' 帧 · ' + String(row.fps || '?') + ' fps · digest ' + String(row.digest || '').replace(/^sha256:/, '').slice(0, 8)
                : isAudio ? audioFactsText(row) + ' · sha ' + String(row.sha256 || '').slice(0, 8)
                  : isFont ? fontFactsText(row)
                  : String(row.w || '?') + '×' + String(row.h || '?') + ' · sha ' + String(row.sha256 || '').slice(0, 8)),
              h('span', { key: 't', style: { ...S.type.hint, flex: '0 0 auto' } }, row.createdAt ? fmtTime(row.createdAt) : '—'),
            ]),
            h('div', { key: 'src', style: { ...S.type.hint, marginLeft: 34 } }, versionSourceText(row)),
          ])
        })),
      h('div', { key: 'used', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, (detail.usedBy || []).length
        ? [
          h('div', { key: 'used-title', style: S.type.bodyStrong }, '输入池引用'),
          ...detail.usedBy.map((row) => h(EntryLink, {
            key: 'used-' + row.taskId + '-' + row.inputId, S, 'data-probe': 'asset-used-by',
            'aria-label': '打开任务 ' + row.taskId + '（输入池 ' + row.inputId + ' @v' + row.version + '）',
            title: '打开任务 ' + row.taskId + '（输入池 ' + row.inputId + ' @v' + row.version + '）',
            style: { display: 'flex', alignItems: 'center', gap: S.space8, justifyContent: 'space-between', width: '100%', height: 'auto', padding: '4px 0', textAlign: 'left' },
            onClick: () => { if (props.onOpenTask) props.onOpenTask(row.taskId, row.inputId) },
          }, h('span', { key: 'ref', style: { ...S.type.code, color: S.text, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, row.taskId + ' / ' + row.inputId + ' @v' + row.version))),
        ]
        : h('div', { key: 'none', style: S.type.hint }, '还没有被输入池引用')),
      asset.tags && asset.tags.length ? h('div', { key: 'tags', style: S.type.hint }, '标签：' + readonlyTags(asset.tags)) : null,
      ]),
      isFont ? h('div', { key: 'font-usage', 'data-probe': 'asset-font-usage', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, [
        h('div', { key: 'title', style: S.type.bodyStrong }, '字体引用'),
        ...(detail.fontUsage || []).length
          ? detail.fontUsage.map((row) => h(EntryLink, {
            key: 'font-used-' + row.taskId + '-' + row.layerId, S, 'data-probe': 'asset-font-used-by',
            onClick: () => { if (props.onOpenTask) props.onOpenTask(row.taskId) },
          }, row.taskId + ' / ' + row.layerId + ' · v' + (row.assetVersions || []).join(',') + (row.taskTitle ? ' · ' + row.taskTitle : '')))
          : h('div', { key: 'none', style: S.type.hint }, '还没有被 scene code layer 引用'),
      ]) : null,
    ]) : null,
    msg !== '' ? h('div', { key: 'msg', style: { ...S.type.body, marginTop: S.space8, color: msgTone === 'ok' ? S.ok : msgTone === 'danger' ? S.danger : S.muted } }, msg) : null,
    ]),
    deprecateOpen && asset ? h(Modal, {
      key: 'deprecate-confirm', S, open: true, size: 'standard', title: '弃用资产 · 移入回收站',
      onClose: () => { if (!busy) setDeprecateOpen(false) },
      footer: [
        h(Btn, { key: 'cancel', tone: 'quiet', size: 'md', disabled: busy, onClick: () => setDeprecateOpen(false) }, '取消'),
        h(Btn, { key: 'confirm', tone: 'primary', size: 'md', disabled: busy, 'data-probe': 'asset-deprecate-confirm', onClick: () => { setDeprecateOpen(false); void mutate({ status: 'deprecated' }, '已移入回收站（可在资产库 → 回收站恢复为草稿）') } }, busy ? '处理中…' : '确认弃用'),
      ],
    }, [
      h('div', { key: 'title', style: S.type.body }, '确认把 ' + asset.id + (asset.alias ? ' · ' + asset.alias : '') + ' 移入回收站？'),
      h('div', { key: 'impact', style: { ...S.type.hint, lineHeight: S.lhBody, marginTop: S.space8 } }, '文件、历史版本和已有 ' + String((detail.usedBy || []).length) + ' 个输入池引用都会保留；之后不能新增输入池引用，可在「资产库 → 回收站」恢复为草稿。'),
    ]) : null,
    picking ? h(ResourcePicker, { key: 'version-picker', S, api, session: props.session, open: true, kind: isFont ? 'font' : isAudio ? 'audio' : 'image', title: '追加资产版本 · ' + assetId, hint: isFont ? '选择新版本 TTF/OTF 字体；旧版本和已有输入引用保留。' : isAudio ? '选择新版本音频；旧版本和已有输入引用保留。' : '选择新版本图片；旧版本和已有输入引用保留。', confirmLabel: '用这个', onPick: (abs) => { void addVersion(abs) }, onClose: () => setPicking(false) }) : null,
  ]
}
