/**
 * 输入池资产选择弹窗（layer-stack）：以资产池为主入口，按 assetId@version 引用。
 * 文件导入降级为次入口（由父组件打开 ResourcePicker）；多选按勾选顺序逐条提交。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, Field, Modal, Select, fmtTime } from '../controls.js'
import { StatusBadge } from './AssetDetail.js'

export const NEED = ['api', 'Thumb']

function assetVersions(asset) {
  const seen = new Set()
  for (const row of asset.versionShas || []) {
    const n = Number(row.version)
    if (Number.isInteger(n) && n > 0) seen.add(n)
  }
  const current = Number(asset.currentVersion)
  if (Number.isInteger(current) && current > 0) seen.add(current)
  return Array.from(seen).sort((a, b) => a - b)
}

function versionKey(assetId, version) {
  return assetId + '@v' + Number(version)
}

export function InputAssetPicker(props) {
  const S = props.S
  const api = props.api
  const Thumb = props.Thumb
  const open = props.open === true
  const [assets, setAssets] = React.useState([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [picked, setPicked] = React.useState({})

  const activeInputs = (props.inputs || []).filter((item) => !item.removedAt)
  const existing = new Set(activeInputs.filter((item) => item.assetId && item.assetVersion != null).map((item) => versionKey(item.assetId, item.assetVersion)))

  React.useEffect(() => {
    if (!open) return undefined
    setPicked({})
    setQuery('')
    setError('')
    let live = true
    setBusy(true)
    void (async () => {
      try {
        const body = await api.post('assets', { session: props.session, assetType: 'image' })
        if (body && body.error) throw new Error(body.error)
        if (live) setAssets(Array.isArray(body.assets) ? body.assets : [])
      } catch (failure) {
        if (live) setError(String((failure && failure.message) || failure))
      } finally {
        if (live) setBusy(false)
      }
    })()
    return () => { live = false }
  }, [open])

  if (!open) return null

  const versionsOf = (asset) => assetVersions(asset)
  const availableVersionsOf = (asset) => versionsOf(asset).filter((version) => !existing.has(versionKey(asset.id, version)))
  const toggle = (asset) => {
    setError('')
    setPicked((previous) => {
      if (previous[asset.id] !== undefined) {
        const next = { ...previous }
        delete next[asset.id]
        return next
      }
      const available = availableVersionsOf(asset)
      if (!available.length) return previous
      const current = Number(asset.currentVersion)
      return { ...previous, [asset.id]: available.includes(current) ? current : available[available.length - 1] }
    })
  }
  const setVersion = (assetId, version) => setPicked((previous) => ({ ...previous, [assetId]: Number(version) }))

  const needle = query.trim().toLowerCase()
  const visible = assets
    .filter((asset) => {
      if (needle === '') return true
      return [asset.id, asset.alias, asset.name, asset.role, ...(asset.tags || [])].join(' ').toLowerCase().includes(needle)
    })
    .slice()
    .sort((a, b) => String(b.lastUsedAt || '').localeCompare(String(a.lastUsedAt || '')) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  const pickedIds = Object.keys(picked)
  const pickedAssets = pickedIds.map((id) => assets.find((asset) => asset.id === id)).filter(Boolean)
  const pickedText = pickedAssets.map((asset) => asset.id + '@v' + picked[asset.id]).join(' → ')

  const submit = async () => {
    if (busy || pickedAssets.length === 0) return
    setBusy(true)
    setError('')
    try {
      const added = []
      for (const asset of pickedAssets) {
        const version = picked[asset.id]
        const body = await api.post('input', {
          session: props.session, taskId: props.taskId, action: 'add',
          assetId: asset.id, version, role: asset.role || 'ref', name: asset.alias || asset.name || '',
        })
        if (body && body.error) throw new Error(body.error)
        added.push({ asset, version, body })
      }
      if (props.onReload) await props.onReload()
      const names = added.map((item) => item.asset.id + '@v' + item.version).join('、')
      const reused = added.filter((item) => item.body && item.body.created === false).length
      if (props.onResult) props.onResult('已加入输入池：' + names + (reused ? '（复用已有 ' + reused + ' 条）' : ''))
      if (props.onClose) props.onClose()
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally {
      setBusy(false)
    }
  }

  return h(Modal, {
    S, open: true, size: 'wide', title: '从资产池选择输入（图片）',
    onClose: () => { if (!busy && props.onClose) props.onClose() },
  }, [
    h('div', { key: 'top', style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: S.space8 } }, [
      h('div', { key: 'q', style: { flex: '1 1 200px', minWidth: 160 } }, h(Field, {
          S, value: query, placeholder: '搜索编号 / 别名 / 标签 / 角色', 'data-probe': 'input-asset-search',
        onChange: (event) => setQuery(event.target.value), style: { width: '100%' },
      })),
      h('span', { key: 'n', style: S.type.hint }, visible.length + ' / ' + assets.length + ' 个图片资产'),
      h(Btn, { key: 'files', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'input-asset-open-files', onClick: () => { if (props.onOpenFiles) props.onOpenFiles() } }, '从文件导入…'),
    ]),
    h('div', { key: 'hint', style: { ...S.type.hint, marginBottom: S.space8, lineHeight: S.lhBody } }, '按勾选顺序加入；最后一张会作为默认拆图层。新版本默认用当前版本；选旧版本会在输入池中固定到具体版本。'),
    error ? h('div', { key: 'error', style: { ...S.type.hint, color: S.danger, marginBottom: S.space8 } }, error) : null,
    h('div', { key: 'list', style: { maxHeight: 420, overflow: 'auto', marginTop: S.space4 } }, busy && assets.length === 0
      ? h('div', { key: 'loading', style: { ...S.type.hint, padding: '16px 0' } }, '读取资产池中…')
      : visible.length === 0
        ? h('div', { key: 'empty', style: { ...S.type.hint, padding: '16px 0' } }, '没有匹配的图片资产；可点右上角「从文件导入…」先导入资产池。')
        : visible.map((asset) => {
          const versions = versionsOf(asset)
          const available = availableVersionsOf(asset)
          const existingVersions = versions.filter((version) => existing.has(versionKey(asset.id, version)))
          const deprecated = asset.status === 'deprecated'
          const disabled = busy || deprecated || available.length === 0
          const chosen = picked[asset.id]
          return h('div', {
            key: asset.id, 'data-probe': 'input-asset-row-' + asset.id,
            style: { display: 'flex', gap: S.space8, alignItems: 'center', padding: '8px 0', borderTop: S.borderWidth + ' solid ' + S.line, opacity: deprecated ? 0.55 : 1 },
          }, [
            h(Checkbox, {
              key: 'cb', S, checked: chosen !== undefined, disabled, 'data-probe': 'input-asset-check-' + asset.id,
              onChange: () => toggle(asset),
            }, h('span', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: S.space8, minWidth: 0 } }, [
              Thumb ? h(Thumb, { key: 't', abs: asset.abs, S, version: asset.sha256 || String(asset.currentVersion || ''), style: { width: 44, height: 44, flex: '0 0 44px', objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall } }) : null,
              h('span', { key: 'm', style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, textAlign: 'left' } }, [
                h('span', { key: 'n', style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } }, [
                  h('span', { key: 'id', style: { fontFamily: S.fontCode, fontWeight: S.weightMedium, color: S.text } }, asset.id),
                  h(StatusBadge, { key: 'st', S, status: asset.status }),
                  h('span', { key: 'al', style: { color: S.text, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 190, whiteSpace: 'nowrap' } }, asset.alias || asset.name || '（未命名）'),
                ]),
                h('span', { key: 'd', style: S.type.hint }, [
                  String(asset.w || '?') + '×' + String(asset.h || '?'),
                  'v' + String(asset.currentVersion || '?') + (versions.length > 1 ? '（' + versions.length + ' 版）' : ''),
                  '角色 ' + String(asset.role || 'ref'),
                  '被 ' + String(asset.usedByCount || 0) + ' 个输入池引用',
                  asset.lastUsedAt ? '最近用于输入 ' + fmtTime(asset.lastUsedAt) : '',
                  ...(asset.tags || []).slice(0, 4),
                ].filter(Boolean).join(' · ')),
                existingVersions.length ? h('span', { key: 'ex', style: { ...S.type.hint, color: S.warn, fontSize: S.fontXs } }, '已在输入池：' + existingVersions.map((version) => 'v' + version).join('、')) : null,
              ]),
            ])),
            chosen !== undefined && available.length > 1
              ? h('div', { key: 'ver', style: { width: 104, flex: '0 0 104px' } }, h(Select, {
                S, options: available.map((version) => ({ value: String(version), label: '引用 v' + version })),
                value: String(chosen), onChange: (value) => setVersion(asset.id, value), 'data-probe': 'input-asset-version-' + asset.id,
              }))
              : chosen !== undefined ? h('span', { key: 'ver', style: { ...S.type.hint, width: 104, flex: '0 0 104px' } }, '引用 v' + String(chosen)) : null,
            disabled && !busy && !deprecated && available.length === 0 ? h('span', { key: 'all', style: { ...S.type.hint, color: S.muted, flex: '0 0 auto' } }, '全部版本已在输入池') : null,
          ].filter(Boolean))
        })),
    h('div', { key: 'foot', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: S.space8, paddingTop: S.space8, borderTop: S.borderWidth + ' solid ' + S.line } }, [
      h('span', { key: 'picked', 'data-probe': 'input-asset-picked', style: S.type.hint }, pickedText ? '已选 ' + pickedAssets.length + '：' + pickedText : '尚未勾选；最后勾选的一张会成为默认拆图层'),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'cancel', tone: 'quiet', size: 'md', disabled: busy, onClick: () => { if (props.onClose) props.onClose() } }, '取消'),
      h(Btn, { key: 'add', tone: 'primary', size: 'md', disabled: busy || pickedAssets.length === 0, 'data-probe': 'input-asset-add', onClick: () => { void submit() } }, busy ? '加入中…' : '加入输入池（' + pickedAssets.length + '）'),
    ]),
  ])
}
