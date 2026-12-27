/**
 * 导演台素材库（B-82 浏览+引入；B-84 管理闭环；B-110 P3 资产型 clip 素材）。
 * 列表三态：待确认 / 可用 / 已下架；详情内可编辑元数据、确认、发新版本、下架；群组可增删改。
 * 代码素材由 SceneCodeLayers 选层 → SceneMaterialCreateDialog；资产型素材在库内「从场景 clip 建素材」→ 同一个对话框 assetMode。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, DisclosureButton, Field, Modal, Select, TabStrip } from '../controls.js'
import { SceneMaterialCreateDialog } from './SceneMaterialCreateDialog.js'

export const NEED = ['api']

function parseTagText(value) {
  return Array.from(new Set(String(value || '').split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)))
}
function statusLabel(status) { return status === 'approved' ? '可用' : status === 'draft' ? '待确认' : status === 'deprecated' ? '已下架' : String(status || '未知') }
function statusColor(S, status) { return status === 'approved' ? S.ok : status === 'draft' ? S.warn : S.muted }

/** 素材详情 / 管理面板：自行取 detail（不含 code），避免把源码搬进管理弹窗。 */
function MaterialDetailPanel(props) {
  const S = props.S
  const api = props.api
  const [detail, setDetail] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [msg, setMsg] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [editName, setEditName] = React.useState('')
  const [editNote, setEditNote] = React.useState('')
  const [editTags, setEditTags] = React.useState('')
  const [editGroupIds, setEditGroupIds] = React.useState([])
  const [confirmNote, setConfirmNote] = React.useState('')
  const [deprecateArm, setDeprecateArm] = React.useState(false)
  const [newVersionOpen, setNewVersionOpen] = React.useState(false)

  const adopt = (material) => {
    setDetail(material)
    setEditName(String(material.name || '')); setEditNote(String(material.note || ''))
    setEditTags((material.tags || []).join(', ')); setEditGroupIds(Array.isArray(material.groupIds) ? material.groupIds : [])
    setConfirmNote(''); setDeprecateArm(false)
  }

  const loadDetail = async () => {
    setLoading(true); setMsg('')
    try {
      const body = await api.post('scene-materials', { session: props.session, taskId: props.taskId, action: 'get', materialId: props.materialId })
      if (body && body.error) throw new Error(body.error)
      adopt(body.material || {})
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setLoading(false) }
  }

  React.useEffect(() => { void loadDetail() }, [props.materialId])

  const afterChange = async (message, tab) => {
    setMsg(message)
    await loadDetail()
    if (typeof props.onChanged === 'function') await props.onChanged(tab)
    setMsg(message)
  }

  const saveMeta = async () => {
    if (busy) return
    if (!editName.trim()) { setMsg('素材名称不能为空'); return }
    setBusy('save'); setMsg('')
    try {
      const body = await api.post('scene-materials', {
        session: props.session, taskId: props.taskId, action: 'update', materialId: props.materialId,
        name: editName.trim(), note: editNote, tags: parseTagText(editTags), groupIds: editGroupIds,
      })
      if (body && body.error) throw new Error(body.error)
      await afterChange('已保存名称 / 说明 / 标签 / 群组')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }

  const confirmCurrent = async () => {
    if (busy) return
    if (!confirmNote.trim()) { setMsg('确认需要写确认依据（note）'); return }
    setBusy('confirm'); setMsg('')
    try {
      const body = await api.post('scene-materials', {
        session: props.session, taskId: props.taskId, action: 'confirm', materialId: props.materialId,
        version: detail.currentVersion, note: confirmNote.trim(),
      })
      if (body && body.error) throw new Error(body.error)
      await afterChange('已确认当前版本 · 现在可用于同画布引入', 'approved')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }

  const deprecate = async () => {
    if (busy) return
    if (!deprecateArm) { setDeprecateArm(true); setMsg('再次点击「确认下架」才真正停用；已引入场景的代码层不会被删除'); return }
    setBusy('deprecate'); setMsg('')
    try {
      const body = await api.post('scene-materials', { session: props.session, taskId: props.taskId, action: 'deprecate', materialId: props.materialId })
      if (body && body.error) throw new Error(body.error)
      await afterChange('素材已下架；已有引入仍保留源码', 'deprecated')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }

  if (loading && !detail) return h('div', { style: S.type.hint }, '读取素材详情中…')
  if (!detail) return h('div', { style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h(Btn, { tone: 'quiet', size: 'sm', onClick: props.onBack }, '← 返回素材列表'),
    msg ? h('div', { style: S.warnLine }, msg) : null,
  ])

  // 新版本表单嵌入当前详情 Modal 内，避免叠第二个 Modal 时 modalStack 的可见性竞争。
  if (newVersionOpen) return h(SceneMaterialCreateDialog, {
    key: 'new-version-embedded', embedded: true, S, api, session: props.session, taskId: props.taskId,
    mode: 'new-version', materialId: detail.materialId, assetMode: detail.kind === 'asset', layers: props.layers || [],
    clips: props.clips || [], initialLayerIds: detail.kind === 'asset' ? [] : (props.layers || []).map((layer) => String(layer.layerId)),
    onClose: () => setNewVersionOpen(false),
    onCreated: async (material) => { setNewVersionOpen(false); adopt(material); await props.onChanged('draft'); setMsg('已创建新版本草稿 · 请重新确认当前版本') },
  })

  const versions = Array.isArray(detail.versions) ? detail.versions : []
  const current = versions.find((version) => Number(version.version) === Number(detail.currentVersion)) || versions[versions.length - 1] || null
  const items = current && Array.isArray(current.items) ? current.items : []
  const assetDeps = Array.isArray(detail.assetDependencies) ? detail.assetDependencies : []
  const color = statusColor(S, detail.status)
  const isDeprecated = detail.status === 'deprecated'
  const canConfirm = detail.versionStatus !== 'approved' || detail.status === 'draft'
  const groupChoices = (props.groups || []).map((group) => h(Checkbox, { key: group.groupId, S, checked: editGroupIds.includes(group.groupId), disabled: busy !== '', onChange: () => setEditGroupIds((prev) => prev.includes(group.groupId) ? prev.filter((id) => id !== group.groupId) : prev.concat([group.groupId])) }, group.name))

  return h('div', { key: 'material-detail', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'top', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h(Btn, { key: 'back', tone: 'quiet', size: 'sm', 'data-probe': 'scene-material-detail-back', onClick: props.onBack }, '← 返回素材列表'),
      h('span', { key: 'name', style: S.type.cardTitle }, String(detail.name || detail.materialId)),
      h('span', { key: 'id', style: S.type.code }, detail.materialId + '@v' + String(detail.currentVersion)),
      h('span', { key: 'state', style: { padding: '1px 6px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, ...S.type.label, color } }, statusLabel(detail.status)),
    ]),
    h('div', { key: 'facts', style: { ...S.type.hint, lineHeight: S.lhBody } }, '画布 ' + String(detail.canvas && detail.canvas.w) + '×' + String(detail.canvas && detail.canvas.h) + ' · ' + (detail.kind === 'asset' ? '资产型' : '纯代码') + ' · ' + String(detail.itemCount || 0) + ' 项 · ' + String(detail.durationFrames || 0) + ' 帧 · 版本数 ' + String(detail.versionCount || versions.length) + (detail.compatibility && !detail.compatibility.ok ? ' · ⚠ 当前场景画布不适用' : '')),
    assetDeps.length ? h('div', { key: 'asset-deps', 'data-probe': 'scene-material-asset-deps', style: { ...S.type.hint, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' } }, [
      h('span', { key: 'l', style: S.type.bodyStrong }, '依赖资产：'),
      ...assetDeps.map((dep) => h('span', { key: dep.assetId + '@' + dep.assetVersion, style: { ...S.type.hint, color: dep.state === 'ok' ? S.text : S.warn } }, dep.assetId + '@v' + dep.assetVersion + (dep.name ? ' · ' + dep.name : '') + ' · ' + (dep.state === 'ok' ? '可用' : dep.state === 'missing' ? '缺失' : dep.state === 'deprecated' ? '已弃用' : dep.state === 'not-approved' ? '未确认' : dep.state === 'version-missing' ? '版本缺失' : dep.state))),
    ]) : null,
    msg ? h('div', { key: 'msg', style: S.warnLine }, msg) : null,
    h('div', { key: 'meta-title', style: S.type.bodyStrong }, '元数据'),
    h('div', { key: 'meta-fields', style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }, [
      h('div', { key: 'name', style: { flex: '1 1 200px', minWidth: 150 } }, h(Field, { S, value: editName, placeholder: '素材名称', onChange: (event) => setEditName(event.target.value), style: { width: '100%' } })),
      h('div', { key: 'tags', style: { flex: '1 1 220px', minWidth: 170 } }, h(Field, { S, value: editTags, placeholder: '标签，用逗号分隔', onChange: (event) => setEditTags(event.target.value), style: { width: '100%' } })),
      h('div', { key: 'note', style: { flex: '1 1 100%' } }, h(Field, { S, value: editNote, placeholder: '说明', onChange: (event) => setEditNote(event.target.value), style: { width: '100%' } })),
    ]),
    h('div', { key: 'groups', style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } }, [
      h('span', { key: 'l', style: S.type.hint }, '素材群组：'),
      ...(groupChoices.length ? groupChoices : [h('span', { key: 'none', style: S.type.hint }, '暂无群组（可在列表页群组管理创建）')]),
    ]),
    h('div', { key: 'save-row', style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } }, [
      h(Btn, { key: 'save', tone: 'primary', size: 'md', disabled: busy !== '', 'data-probe': 'scene-material-save-meta', onClick: () => { void saveMeta() } }, busy === 'save' ? '保存中…' : '保存元数据'),
      h('span', { key: 'save-hint', style: S.type.hint }, '只改素材库元数据，不改已引入场景的代码层'),
    ]),
    h('div', { key: 'versions', style: { borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
      h('div', { key: 'h', style: { ...S.type.bodyStrong, marginBottom: 4 } }, '当前版本 v' + String(detail.currentVersion) + ' · ' + String(detail.versionStatus || '') + ' 来源 ' + String(current && current.source ? current.source.taskId : '?') + ' r' + String(current && current.source ? current.source.sceneRevision : '?')),
      ...items.map((item) => h('div', { key: item.itemId, style: S.type.hint }, item.assetId ? '  ' + item.itemId + ' ← ' + String(item.sourceClipId || '?') + ' · ' + item.track + ' · ' + item.assetId + '@v' + item.assetVersion + ' · 相对帧 ' + item.startFrame + '–' + (item.startFrame + item.durationFrames - 1) : '  ' + item.itemId + ' ← ' + item.sourceLayerId + ' · 相对帧 ' + item.startFrame + '–' + (item.startFrame + item.durationFrames - 1) + ' · 参数 ' + Object.keys(item.params || {}).length + ' 键 · 源码 ' + String(item.codeChars || 0) + ' 字符')),
      ...versions.slice().reverse().map((version) => h('div', { key: 'v' + version.version, style: { ...S.type.hint, marginTop: 4 } },
        'v' + version.version + ' [' + String(version.status || '?') + '] · ' + String(version.items ? version.items.length : 0) + ' 项 · ' + String(version.durationFrames || 0) + ' 帧'
        + (version.approveNote ? ' · 确认：' + version.approveNote : '') + (version.note ? ' · ' + version.note : ''))),
    ]),
    canConfirm && !isDeprecated ? h('div', { key: 'confirm-box', style: { borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8, display: 'flex', flexDirection: 'column', gap: 6 } }, [
      h('div', { key: 'h', style: S.type.bodyStrong }, '确认当前版本 v' + String(detail.currentVersion)),
      h(Field, { S, value: confirmNote, placeholder: '确认依据 note（必填；记录是谁确认了什么）', onChange: (event) => setConfirmNote(event.target.value), style: { width: '100%' } }),
      h(Btn, { key: 'confirm', tone: 'primary', size: 'md', disabled: busy !== '', 'data-probe': 'scene-material-confirm', onClick: () => { void confirmCurrent() } }, busy === 'confirm' ? '确认中…' : '确认当前版本'),
    ]) : null,
    h('div', { key: 'manage', style: { borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } }, [
      h(Btn, { key: 'new-version', tone: 'quiet', size: 'sm', disabled: busy !== '' || isDeprecated, 'data-probe': 'scene-material-new-version', onClick: () => setNewVersionOpen(true) }, detail.kind === 'asset' ? '发新版本（选当前场景 clip）' : '发新版本（选当前场景代码层）'),
      h(Btn, { key: 'deprecate', tone: 'quiet', size: 'sm', disabled: busy !== '' || isDeprecated, 'data-probe': 'scene-material-deprecate', onClick: () => { void deprecate() } }, isDeprecated ? '已下架' : (deprecateArm ? '确认下架' : '下架素材')),
      isDeprecated ? h('span', { key: 'readonly', style: S.type.hint }, '已下架：不能再确认/发版本；旧引入源码仍保留') : null,
    ]),
  ])
}

export function SceneMaterialLibrary(props) {
  const S = props.S
  const api = props.api
  const [open, setOpen] = React.useState(false)
  const [materials, setMaterials] = React.useState([])
  const [groups, setGroups] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [groupId, setGroupId] = React.useState('')
  const [tag, setTag] = React.useState('')
  const [tab, setTab] = React.useState('approved')
  const [detailId, setDetailId] = React.useState('')
  const [clipCreateOpen, setClipCreateOpen] = React.useState(false)
  const [groupOpen, setGroupOpen] = React.useState(false)
  const [newGroupName, setNewGroupName] = React.useState('')
  const [groupEditId, setGroupEditId] = React.useState('')
  const [groupEditName, setGroupEditName] = React.useState('')
  const [groupArmId, setGroupArmId] = React.useState('')

  const load = async () => {
    setLoading(true)
    try {
      const body = await api.post('scene-materials', { session: props.session, taskId: props.taskId, action: 'list' })
      if (body && body.error) throw new Error(body.error)
      setMaterials(Array.isArray(body.materials) ? body.materials : [])
      setGroups(Array.isArray(body.groups) ? body.groups : [])
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setLoading(false) }
  }

  React.useEffect(() => { if (open) { setMsg(''); void load() } }, [open, props.taskId, props.sceneRevision])

  const close = () => { setOpen(false); setDetailId(''); setClipCreateOpen(false); setMsg(''); setGroupOpen(false); setGroupEditId(''); setGroupArmId('') }
  const afterListChange = async (nextTab) => { if (nextTab) setTab(nextTab); await load() }

  const insert = async (material) => {
    if (busy) return
    setBusy('insert'); setMsg('')
    try {
      const body = await api.post('scene-materials', {
        session: props.session, taskId: props.taskId, action: 'insert',
        materialId: material.materialId, version: material.currentVersion, atFrame: props.atFrame, expectedSceneRevision: props.sceneRevision,
      })
      if (body && body.error) throw new Error(body.error)
      if (typeof props.onInserted === 'function') await props.onInserted(body, material)
      setOpen(false); setDetailId('')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }

  const createGroup = async () => {
    if (busy) return
    if (!newGroupName.trim()) { setMsg('请填写新群组名称'); return }
    setBusy('group'); setMsg('')
    try {
      const body = await api.post('scene-materials', { session: props.session, action: 'group-create', name: newGroupName.trim() })
      if (body && body.error) throw new Error(body.error)
      setNewGroupName(''); await load(); setMsg('已创建素材群组 ' + String(body.group ? body.group.name : ''))
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }
  const saveGroupName = async (group) => {
    if (busy) return
    if (!groupEditName.trim()) { setMsg('群组名不能为空'); return }
    setBusy('group'); setMsg('')
    try {
      const body = await api.post('scene-materials', { session: props.session, action: 'group-update', groupId: group.groupId, name: groupEditName.trim() })
      if (body && body.error) throw new Error(body.error)
      setGroupEditId(''); await load(); setMsg('已重命名素材群组')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }
  const dropGroup = async (group) => {
    if (busy) return
    if (groupArmId !== group.groupId) { setGroupArmId(group.groupId); setMsg('再次点击「确认删除」会移除群组和素材的群组归属（不删素材）'); return }
    setBusy('group'); setMsg('')
    try {
      const body = await api.post('scene-materials', { session: props.session, action: 'group-delete', groupId: group.groupId })
      if (body && body.error) throw new Error(body.error)
      setGroupArmId(''); if (groupId === group.groupId) setGroupId('')
      await load(); setMsg('已删除素材群组，素材本身保留')
    } catch (failure) { setMsg(String((failure && failure.message) || failure)) }
    finally { setBusy('') }
  }

  const tags = Array.from(new Set(materials.flatMap((item) => item.tags || []))).sort()
  const tagOptions = [{ value: '', label: '全部标签' }].concat(tags.map((item) => ({ value: item, label: item })))
  const groupOptions = [{ value: '', label: '全部素材群组' }].concat(groups.map((group) => ({ value: group.groupId, label: group.name + ' (' + String(group.materialCount || 0) + ')' })))
  const needle = query.trim().toLowerCase()
  const shown = materials.filter((m) => {
    if (String(m.status || '') !== tab) return false
    if (groupId && !(m.groupIds || []).includes(groupId)) return false
    if (tag && !(m.tags || []).includes(tag)) return false
    if (needle) {
      const hay = [m.materialId, m.name, m.note || '', ...(m.tags || []), ...(m.groupNames || [])].join('\n').toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })

  const tabDefs = [
    { id: 'draft', label: '待确认' }, { id: 'approved', label: '可用' }, { id: 'deprecated', label: '已下架' },
  ]
  const tabButtons = h(TabStrip, {
    label: '素材状态', value: tab,
    options: tabDefs.map((entry) => ({ value: entry.id, label: entry.label + ' ' + materials.filter((m) => m.status === entry.id).length, probe: 'scene-material-tab-' + entry.id })),
    onChange: (value) => { setTab(value); setDetailId(''); setGroupOpen(false); setMsg('') },
  })

  const cards = shown.map((m) => {
    const compatible = !m.compatibility || m.compatibility.ok
    const usable = m.usable === true && compatible
    const why = !m.compatibility ? '' : m.compatibility.reasons.map((r) => r.message).join('；')
    const color = statusColor(S, m.status)
    return h('div', {
      key: m.materialId, 'data-scene-material-card': m.materialId,
      style: { display: 'flex', flexDirection: 'column', gap: 4, padding: 8, border: S.borderWidth + ' solid ' + (tab === 'approved' && usable ? S.line2 : S.line), borderRadius: S.radiusSm, background: S.card },
    }, [
      h('div', { key: 'top', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h('span', { key: 'name', style: S.type.bodyStrong }, String(m.name || m.materialId)),
        h('span', { key: 'id', style: S.type.code }, m.materialId + '@v' + String(m.currentVersion)),
        h('span', { key: 'state', style: { marginLeft: 'auto', ...S.type.label, color } }, statusLabel(m.status)),
      ]),
      h('div', { key: 'facts', style: { ...S.type.hint, wordBreak: 'break-word' } }, '画布 ' + String(m.canvas && m.canvas.w) + '×' + String(m.canvas && m.canvas.h) + ' · ' + (m.kind === 'asset' ? '资产型' : '纯代码') + ' · ' + String(m.itemCount || 0) + ' 项 · ' + String(m.durationFrames || 0) + ' 帧 · 版本 ' + String(m.currentVersion) + '/' + String(m.versionCount || 0)),
      (m.groupNames || []).length ? h('div', { key: 'groups', style: S.type.hint }, '群组：' + m.groupNames.join(' · ')) : null,
      (m.tags || []).length ? h('div', { key: 'tags', style: { display: 'flex', gap: 4, flexWrap: 'wrap' } }, m.tags.map((item) => h('span', { key: item, style: { ...S.type.hint, padding: '0 5px', border: S.borderWidth + ' solid ' + S.line2, borderRadius: 999 } }, '#' + item))) : null,
      m.note ? h('div', { key: 'note', style: { ...S.type.hint, wordBreak: 'break-word' } }, String(m.note)) : null,
      !compatible && tab === 'approved' && why ? h('div', { key: 'why', style: { ...S.warnLine, marginTop: 0, padding: '4px 6px' } }, '⚠ ' + why) : null,
      h('div', { key: 'actions', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 } }, [
        h(Btn, { key: 'detail', tone: 'quiet', size: 'sm', 'data-probe': 'scene-material-detail-' + m.materialId, onClick: () => { setMsg(''); setDetailId(m.materialId) } }, '详情 / 管理'),
        tab === 'approved' ? h(Btn, { key: 'insert', tone: usable ? 'primary' : 'quiet', size: usable ? 'md' : 'sm', disabled: !usable || Boolean(props.disabled) || Boolean(busy), 'data-probe': 'scene-material-insert-' + m.materialId, onClick: () => { void insert(m) } }, busy === 'insert' && props.atFrame !== undefined ? '引入中…' : '引入到第 ' + String(props.atFrame) + ' 帧') : null,
        tab === 'approved' && !compatible ? h('span', { key: 'nogo', style: S.type.hint }, '当前场景画布不满足使用条件') : null,
        tab === 'draft' ? h('span', { key: 'draft-hint', style: S.type.hint }, '待确认：打开详情填确认依据') : null,
        tab === 'deprecated' ? h('span', { key: 'dep-hint', style: S.type.hint }, '已下架：不可再引入或发版') : null,
      ]),
    ])
  })

  const groupPanel = groupOpen ? h('div', { key: 'group-panel', 'data-scene-material-groups': 'panel', style: { marginTop: S.space8, padding: S.space8, border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, display: 'flex', flexDirection: 'column', gap: 6 } }, [
    h('div', { key: 'h', style: S.type.bodyStrong }, '群组管理（分类，不是 scene.groups）'),
    h('div', { key: 'create', style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, [
      h('div', { key: 'i', style: { flex: '1 1 160px' } }, h(Field, { S, value: newGroupName, placeholder: '新群组名称', onChange: (event) => setNewGroupName(event.target.value), style: { width: '100%' } })),
      h(Btn, { key: 'add', tone: 'quiet', size: 'sm', disabled: busy !== '', 'data-probe': 'scene-material-group-create', onClick: () => { void createGroup() } }, '新建群组'),
    ]),
    ...groups.map((group) => h('div', { key: group.groupId, style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', padding: '3px 0', borderTop: S.borderWidth + ' solid ' + S.line } }, [
      h('span', { key: 'id', style: S.type.code }, group.groupId),
      groupEditId === group.groupId
        ? h('div', { key: 'edit', style: { display: 'flex', gap: 6 } }, [
          h(Field, { S, value: groupEditName, onChange: (event) => setGroupEditName(event.target.value), style: { width: 150 } }),
          h(Btn, { key: 's', tone: 'quiet', size: 'sm', disabled: busy !== '', onClick: () => { void saveGroupName(group) } }, '保存'),
          h(Btn, { key: 'c', tone: 'quiet', size: 'sm', onClick: () => setGroupEditId('') }, '取消'),
        ])
        : h('span', { key: 'name', style: S.type.body }, String(group.name) + ' (' + String(group.materialCount || 0) + ')'),
      groupEditId !== group.groupId ? h('span', { key: 'ops', style: { marginLeft: 'auto', display: 'flex', gap: 4 } }, [
        h(Btn, { key: 'ren', tone: 'quiet', size: 'sm', disabled: busy !== '', onClick: () => { setGroupEditId(group.groupId); setGroupEditName(String(group.name || '')); setGroupArmId('') } }, '改名'),
        h(Btn, { key: 'del', tone: 'quiet', size: 'sm', disabled: busy !== '', onClick: () => { void dropGroup(group) } }, groupArmId === group.groupId ? '确认删除' : '删除'),
      ]) : null,
    ])),
    groups.length ? null : h('div', { key: 'none', style: S.type.hint }, '还没有素材群组。'),
  ]) : null

  const listView = h('div', { key: 'library-list' }, [
    h('div', { key: 'intro', style: { ...S.type.hint, lineHeight: S.lhBody } }, '当前画布 ' + String(props.canvas && props.canvas.w) + '×' + String(props.canvas && props.canvas.h) + ' · 引入到第 ' + String(props.atFrame) + ' 帧。代码层素材从代码层卡片「选为素材」创建；资产型素材点「从场景 clip 建素材」选 approved 资产的 clip。确认后才会出现在可用里。引入不改场景总时长、不裁剪素材。'),
    h('div', { key: 'tabs', style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: S.space8 } }, tabButtons),
    h('div', { key: 'filters', style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: S.space8 } }, [
      h('div', { key: 'q', style: { flex: '1 1 160px', minWidth: 130 } }, h(Field, { S, value: query, placeholder: '搜索名称 / id / 标签', onChange: (event) => setQuery(event.target.value), style: { width: '100%' } })),
      h('div', { key: 'g', style: { flex: '0 1 180px', minWidth: 130 } }, h(Select, { S, options: groupOptions, value: groupId, onChange: (value) => setGroupId(String(value || '')) })),
      h('div', { key: 't', style: { flex: '0 1 150px', minWidth: 110 } }, h(Select, { S, options: tagOptions, value: tag, onChange: (value) => setTag(String(value || '')) })),
      h(DisclosureButton, { key: 'groups', S, open: groupOpen, disabled: busy !== '', 'data-probe': 'scene-material-groups-toggle', onClick: () => setGroupOpen(!groupOpen) }, '群组管理 ' + groups.length),
      h(Btn, { key: 'create-clips', tone: 'quiet', size: 'sm', 'data-probe': 'scene-material-create-from-clips', disabled: loading || !(props.clips || []).length, onClick: () => { setMsg(''); setClipCreateOpen(true) } }, '从场景 clip 建素材'),
      h(Btn, { key: 'refresh', tone: 'quiet', size: 'sm', disabled: loading, 'data-probe': 'scene-material-library-refresh', onClick: () => { setMsg(''); void load() } }, loading ? '读取中…' : '刷新'),
    ]),
    groupPanel,
    msg ? h('div', { key: 'msg', style: { ...S.warnLine, marginTop: S.space8 } }, msg) : null,
    h('div', { key: 'count', style: { ...S.type.hint, marginTop: S.space8 } }, statusLabel(tab) + '素材 ' + shown.length + ' 个' + (materials.length !== shown.length ? ' · 全部状态共 ' + materials.length + ' 个' : '')),
    shown.length
      ? h('div', { key: 'cards', style: { display: 'flex', flexDirection: 'column', gap: S.space8, marginTop: S.space8, maxHeight: 460, overflow: 'auto' } }, cards)
      : h('div', { key: 'empty', style: { ...S.type.hint, padding: '18px 0' } }, loading ? '读取中…' : (materials.length ? '当前状态下没有匹配的素材（可切换上方状态页签）' : '还没有素材。到代码层卡片点「选为素材」→「存为素材草稿」，或点「从场景 clip 建素材」；确认后会出现在「可用」里。')),
  ])

  const body = detailId ? h(MaterialDetailPanel, {
    key: 'detail-' + detailId, S, api: props.api, session: props.session, taskId: props.taskId,
    materialId: detailId, groups, layers: props.layers || [], clips: props.clips || [],
    onBack: () => { setDetailId(''); setMsg('') }, onChanged: afterListChange,
  }) : clipCreateOpen ? h(SceneMaterialCreateDialog, {
    key: 'clip-create-embedded', embedded: true, S, api, session: props.session, taskId: props.taskId, assetMode: true,
    clips: props.clips || [],
    onClose: () => setClipCreateOpen(false),
    onCreated: async (material) => { setClipCreateOpen(false); setTab('draft'); await load(); setMsg('已创建资产型素材草稿 ' + material.materialId + '@v' + material.currentVersion + ' · 打开详情写依据后确认') },
  }) : listView

  return h('span', { key: 'scene-material-library' }, [
    h(Btn, { key: 'open', tone: 'quiet', size: 'sm', 'data-probe': props.triggerProbe || 'scene-material-library-open', disabled: Boolean(props.disabled), onClick: () => setOpen(true) }, props.triggerLabel || '导演台素材库'),
    h(Modal, {
      key: 'modal', S, open, size: 'wide', title: detailId ? '素材详情 / 管理' : '导演台素材库 · 管理', onClose: close,
      footer: [h(Btn, { key: 'close', tone: 'quiet', size: 'md', onClick: close }, '关闭')],
    }, [body]),
  ])
}
