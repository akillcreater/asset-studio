/**
 * 导演台素材草稿创建 / 新版本选层弹窗（B-84；B-110 P3 加 asset clip 模式）。
 * code 模式：选择当前场景 codeLayers；asset 模式：选择当前场景 approved 的 visual/audio clip。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, Field, Modal } from '../controls.js'

export const NEED = ['api']

function parseTagText(value) {
  return Array.from(new Set(String(value || '').split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)))
}

export function SceneMaterialCreateDialog(props) {
  const S = props.S
  const api = props.api
  const layers = Array.isArray(props.layers) ? props.layers : []
  const clipMode = props.assetMode === true
  const clips = Array.isArray(props.clips) ? props.clips : []
  const newVersion = props.mode === 'new-version'
  const initial = new Set((clipMode ? (props.initialClipIds || []) : (props.initialLayerIds || [])).map(String))
  const [selected, setSelected] = React.useState(initial)
  const [name, setName] = React.useState('')
  const [note, setNote] = React.useState('')
  const [tagsText, setTagsText] = React.useState('')
  const [groupIds, setGroupIds] = React.useState([])
  const [groups, setGroups] = React.useState([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (newVersion) return undefined
    let live = true
    void api.post('scene-materials', { session: props.session, taskId: props.taskId, action: 'list' })
      .then((body) => { if (!live) return; if (body && body.error) throw new Error(body.error); setGroups(Array.isArray(body.groups) ? body.groups : []) })
      .catch((failure) => { if (live) setError(String((failure && failure.message) || failure)) })
    return () => { live = false }
  }, [])

  const toggleItem = (layerId) => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(layerId)) next.delete(layerId); else next.add(layerId)
      return next
    })
  }
  const toggleGroup = (groupId) => setGroupIds((previous) => previous.includes(groupId) ? previous.filter((id) => id !== groupId) : previous.concat([groupId]))

  const submit = async () => {
    if (busy) return
    const ids = (clipMode ? clips.map((clip) => String(clip.clipId)) : layers.map((layer) => String(layer.layerId))).filter((id) => selected.has(id))
    if (ids.length === 0) { setError(clipMode ? '至少选一个 clip' : '至少选一个代码层'); return }
    if (!newVersion && !name.trim()) { setError('请填写素材名称'); return }
    setBusy(true); setError('')
    try {
      const body = newVersion
        ? await api.post('scene-materials', {
          session: props.session, taskId: props.taskId, action: 'new-version',
          materialId: props.materialId, ...(clipMode ? { clipIds: ids } : { layerIds: ids }), note: note.trim(),
        })
        : await api.post('scene-materials', {
          session: props.session, taskId: props.taskId, action: 'create',
          ...(clipMode ? { clipIds: ids } : { layerIds: ids }), name: name.trim(), note: note.trim(), tags: parseTagText(tagsText), groupIds,
        })
      if (body && body.error) throw new Error(body.error)
      if (typeof props.onCreated === 'function') await props.onCreated(body.material || {})
      if (typeof props.onClose === 'function') props.onClose()
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const layerRows = layers.map((layer) => {
    const id = String(layer.layerId)
    const checked = selected.has(id)
    const start = Number(layer.startFrame) || 0
    const duration = Number(layer.durationFrames) || 0
    return h('div', { key: id, style: { padding: '3px 4px' } }, h(Checkbox, { S, checked, onChange: () => toggleItem(id) },
      h('span', { style: { ...S.type.code, color: S.text } }, id),
      h('span', { style: { ...S.type.hint, marginLeft: 6 } }, '帧 ' + start + '–' + (start + Math.max(0, duration - 1)) + ' · ' + duration + ' 帧')))
  })
  const clipRows = clips.map((clip) => {
    const id = String(clip.clipId)
    const checked = selected.has(id)
    const approved = Boolean(clip.asset && clip.asset.status === 'approved')
    const start = Number(clip.startFrame) || 0
    const duration = Number(clip.durationFrames) || 0
    const label = clip.asset ? String(clip.asset.alias || clip.asset.name || clip.assetId) : String(clip.assetId || '?')
    return h('div', { key: id, 'data-probe': 'scene-material-clip-option-' + id, style: { padding: '3px 4px' } }, h(Checkbox, { S, checked, disabled: !approved, onChange: () => { if (approved) toggleItem(id) } },
      h('span', { style: { ...S.type.code, color: S.text } }, (clip.kind === 'audio' ? '♪ ' : '') + id),
      h('span', { style: { ...S.type.hint, marginLeft: 6 } }, label + ' · ' + String(clip.assetId || '?') + '@v' + String(clip.assetVersion || '?') + ' · 帧 ' + start + '–' + (start + Math.max(0, duration - 1)) + (approved ? '' : ' · 资产未 approved，不可选'))))
  })

  const title = newVersion ? '新建素材版本草稿 · ' + String(props.materialId || '') : '存为导演台素材草稿'
  const footer = [
    h(Btn, { key: 'cancel', tone: 'quiet', size: 'md', disabled: busy, onClick: props.onClose }, '取消'),
    h(Btn, { key: 'save', tone: 'primary', size: 'md', disabled: busy, 'data-probe': newVersion ? 'scene-material-new-version-save' : 'scene-material-create-save', onClick: () => { void submit() } }, busy ? '保存中…' : (newVersion ? '创建新版本草稿' : '存为草稿')),
  ]
  const content = [
    h('div', { key: 'hint', style: { ...S.type.hint, lineHeight: S.lhBody } }, newVersion
      ? '从当前场景' + (clipMode ? ' clip 快照' : '代码层') + '重建一份新版本（draft）；版本要重新确认后才可引入。'
      : clipMode ? '从当前场景选 approved 资产的 clip 生成资产型素材 draft；未 approved 的 clip 不可选。确认后才会进入可用库。'
        : '从当前场景选中的代码层生成 draft。素材 ID 自动分配；确认后才会进入可用库（确认在导演台素材库详情里）。'),
    newVersion ? null : h('div', { key: 'fields', style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: S.space8 } }, [
      h('div', { key: 'name', style: { flex: '1 1 220px', minWidth: 180 } }, h(Field, { S, value: name, placeholder: '素材名称（必填）', onChange: (event) => setName(event.target.value), style: { width: '100%' } })),
      h('div', { key: 'tags', style: { flex: '1 1 220px', minWidth: 180 } }, h(Field, { S, value: tagsText, placeholder: '标签，用逗号分隔', onChange: (event) => setTagsText(event.target.value), style: { width: '100%' } })),
      h('div', { key: 'note', style: { flex: '1 1 100%' } }, h(Field, { S, value: note, placeholder: '说明（可选）', onChange: (event) => setNote(event.target.value), style: { width: '100%' } })),
    ]),
    newVersion ? h('div', { key: 'note', style: { marginTop: S.space8 } }, h(Field, { S, value: note, placeholder: '版本说明（可选）', onChange: (event) => setNote(event.target.value), style: { width: '100%' } })) : null,
    newVersion ? null : h('div', { key: 'groups', style: { marginTop: S.space8 } }, [
      h('div', { key: 'label', style: { ...S.type.label, marginBottom: 4 } }, '素材群组（可多选）'),
      groups.length
        ? h('div', { key: 'list', style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, groups.map((group) => h(Checkbox, { key: group.groupId, S, checked: groupIds.includes(group.groupId), onChange: () => toggleGroup(group.groupId) }, group.name)))
        : h('div', { key: 'empty', style: S.type.hint }, '还没有素材群组（可在导演台素材库 → 群组管理创建）'),
    ]),
    h('div', { key: 'layers', style: { marginTop: S.space8 } }, [
      h('div', { key: 'label', style: S.type.bodyStrong }, clipMode ? 'clip（' + selected.size + ' / ' + clips.length + '；按场景顺序）' : '代码层（' + selected.size + ' / ' + layers.length + '；顺序=绘制顺序）'),
      h('div', { key: 'list', style: { maxHeight: 190, overflow: 'auto', border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusXs, padding: 4, marginTop: 4 } }, clipMode ? (clips.length ? clipRows : h('div', { style: S.type.hint }, '当前场景没有 clip')) : (layers.length ? layerRows : h('div', { style: S.type.hint }, '当前场景没有代码层'))),
    ]),
    error ? h('div', { key: 'err', style: { ...S.error, marginTop: S.space8 } }, error) : null,
  ]
  if (props.embedded === true) return h('div', { key: 'embedded-material-draft', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'title', style: S.type.cardTitle }, title),
    ...content,
    h('div', { key: 'actions', style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, footer),
  ])
  return h(Modal, { S, open: true, size: 'wide', title, onClose: props.onClose, footer }, content)
}
