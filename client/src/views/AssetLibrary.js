/**
 * 面板资产库：筛选 + 列表 + 详情入口。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal, Select } from '../controls.js'
import { AssetDetail, StatusBadge, audioFactsText, sourceText } from './AssetDetail.js'
import { Lightbox } from './Lightbox.js'
import { ResourcePicker } from './ResourcePicker.js'
import { getDirectoryPicker } from '../dir-picker.js'

export const NEED = ['Thumb', 'api']

const STATUSES = [['', '全部'], ['draft', '草稿'], ['approved', '已确认']]

export function AssetLibrary(props) {
  const S = props.S
  const Thumb = props.Thumb
  const api = props.api
  const [open, setOpen] = React.useState(false)
  const [status, setStatus] = React.useState('')
  const [assetType, setAssetType] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [tag, setTag] = React.useState('')
  const [source, setSource] = React.useState('')
  const [unused, setUnused] = React.useState(false)
  const [unnamed, setUnnamed] = React.useState(false)
  const [assets, setAssets] = React.useState([])
  const [counts, setCounts] = React.useState({ all: 0, draft: 0, approved: 0, deprecated: 0 })
  const [facets, setFacets] = React.useState({ tags: [], sources: [] })
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [selectedAssetId, setSelectedAssetId] = React.useState('')
  const [zoom, setZoom] = React.useState(null)
  const [pickOpen, setPickOpen] = React.useState(false)
  const [audioPickOpen, setAudioPickOpen] = React.useState(false)

  const load = async (silent = false) => {
    if (!api || !props.session) return
    if (!silent) setBusy(true)
    try {
      const body = await api.post('assets', {
        session: props.session, status, assetType, query, tag, source, unused, unnamed,
      })
      if (body && body.error) throw new Error(body.error)
      setAssets(Array.isArray(body.assets) ? body.assets : [])
      setCounts(body && body.counts ? body.counts : { all: 0, draft: 0, approved: 0, deprecated: 0 })
      setFacets(body && body.facets ? body.facets : { tags: [], sources: [] })
    } catch (failure) {
      if (!silent) setMsg(String((failure && failure.message) || failure))
    } finally { if (!silent) setBusy(false) }
  }

  React.useEffect(() => {
    if (open) void load()
  }, [open, status, assetType, query, tag, source, unused, unnamed])

  // 外部工具（asset_import_many 等）不会发 refreshBus；资产库打开时静默轮询，避免已打开的弹窗永远看旧列表。
  React.useEffect(() => {
    if (!open) return undefined
    const timer = setInterval(() => {
      try { if (document.visibilityState !== 'visible') return } catch (error) { /* ignore */ }
      void load(true)
    }, 3000)
    return () => clearInterval(timer)
  }, [open, status, assetType, query, tag, source, unused, unnamed, props.session])

  const openLibrary = () => {
    setMsg('')
    if (status === 'deprecated') setStatus('')
    setOpen(true)
  }
  const closeLibrary = () => {
    setOpen(false)
    setMsg('')
    if (status === 'deprecated') setStatus('')
  }

  const pickStatus = (next) => {
    setStatus(next)
    setMsg('')
  }

  const addToInput = async (asset) => {
    if (!props.taskId) return
    setBusy(true)
    try {
      const body = await api.post('input', { session: props.session, taskId: props.taskId, action: 'add', assetId: asset.id, version: asset.currentVersion, role: asset.role || 'ref', name: asset.alias || asset.name || '' })
      if (body && body.error) throw new Error(body.error)
      setMsg(body.created ? '已加入输入池：' + asset.id + '@v' + asset.currentVersion : '输入池已有同文件，复用 ' + body.input.id)
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const restoreFromTrash = async (asset) => {
    setBusy(true)
    setMsg('')
    try {
      const body = await api.post('asset', { session: props.session, action: 'update', assetId: asset.id, status: 'draft' })
      if (body && body.error) throw new Error(body.error)
      setMsg('已恢复为草稿：' + asset.id + '（可在资产库重新确认）')
      await load()
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const importExternal = async (abs) => {
    setPickOpen(false)
    if (!abs) return
    setBusy(true)
    setMsg('')
    try {
      const body = await api.post('asset', { session: props.session, action: 'import', path: abs })
      if (body && body.error) throw new Error(body.error)
      setMsg(body.created ? '已导入资产 ' + body.asset.id + ' · ' + String(body.asset.alias || body.asset.name || '') : '同内容已是资产 ' + body.asset.id + '，复用')
      await load()
      if (body && body.asset && body.asset.id) setSelectedAssetId(body.asset.id)
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const importSprite = async () => {
    if (getDirectoryPicker() === null) {
      setMsg('当前环境没有原生目录选择器；可让智能体调用 asset_import_sprite 导入规范精灵包')
      return
    }
    try {
      const dir = await getDirectoryPicker()()
      if (!dir) return
      setBusy(true)
      setMsg('')
      const body = await api.post('asset', { session: props.session, action: 'importsprite', path: dir })
      if (body && body.error) throw new Error(body.error)
      setMsg(body.created ? '已导入精灵 ' + body.asset.id + ' · ' + String(body.asset.alias || '') : (body.versionCreated ? '已追加精灵版本 ' + body.asset.id + ' · v' + String(body.version.version) : '同内容已是精灵 ' + body.asset.id + '，复用'))
      await load()
      if (body && body.asset && body.asset.id) setSelectedAssetId(body.asset.id)
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const trashActive = status === 'deprecated'
  const statusCount = (id) => id === '' ? counts.all : (id === 'draft' ? counts.draft : counts.approved)
  const statusButtons = STATUSES.map(([id, label]) => h(Btn, {
    key: id || 'all', variant: 'mini', selected: status === id,
    'data-probe': 'asset-status-' + (id || 'all'),
    onClick: () => pickStatus(id),
  }, label + ' (' + String(statusCount(id) || 0) + ')'))

  const tagOptions = [{ value: '', label: '全部标签' }].concat((facets.tags || []).map((item) => ({ value: item, label: item })))
  const sourceOptions = [{ value: '', label: '全部来源任务' }].concat((facets.sources || []).map((item) => ({ value: item, label: item })))

  return h('span', { key: 'asset-library' }, [
    h(Btn, { key: 'open', variant: 'mini', 'data-probe': 'asset-library', onClick: openLibrary }, '资产库'),
    h(Modal, {
      key: 'library', S, open, size: 'wide', title: trashActive ? '资产库 · 回收站' : '资产库 · 工作区',
      onClose: closeLibrary,
    }, [
      trashActive
        ? h('div', { key: 'trash-head', 'data-probe': 'asset-trash-head', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
          h('span', { key: 't', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, '回收站 · 已弃用资产'),
          h('span', { key: 'n', style: S.hint }, String(assets.length) + ' 个'),
          h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
          h(Btn, { key: 'refresh', variant: 'mini', disabled: busy, 'data-probe': 'asset-library-refresh', onClick: () => { setMsg(''); void load() } }, busy ? '刷新中…' : '刷新'),
          h(Btn, { key: 'back', variant: 'mini', 'data-probe': 'asset-trash-back', onClick: () => { setStatus(''); setMsg('') } }, '← 返回资产库'),
        ])
        : h('div', { key: 'status', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
          ...statusButtons,
          h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
          h('span', { key: 'n', style: S.hint }, String(assets.length) + ' 个资产'),
          h(Btn, { key: 'refresh', variant: 'mini', disabled: busy, 'data-probe': 'asset-library-refresh', onClick: () => { setMsg(''); void load() } }, busy ? '刷新中…' : '刷新'),
          h(Btn, { key: 'trash', variant: 'mini', 'data-probe': 'asset-trash', onClick: () => { setStatus('deprecated'); setMsg('') } }, '回收站 (' + String(counts.deprecated || 0) + ')'),
          h(Btn, { key: 'import', variant: 'mini', 'data-probe': 'asset-import', disabled: busy, onClick: () => { setMsg(''); setPickOpen(true) } }, '导入资产'),
          h(Btn, { key: 'import-audio', variant: 'mini', 'data-probe': 'asset-import-audio', disabled: busy, onClick: () => { setMsg(''); setAudioPickOpen(true) } }, '导入音频'),
          h(Btn, { key: 'import-sprite', variant: 'mini', disabled: busy, onClick: () => { void importSprite() } }, '导入精灵'),
        ]),
      h('div', { key: 'filters', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
        h(Btn, { key: 'type-all', variant: 'mini', selected: assetType === '', onClick: () => setAssetType('') }, '全部类型'),
        h(Btn, { key: 'type-image', variant: 'mini', selected: assetType === 'image', onClick: () => setAssetType('image') }, '图片'),
        h(Btn, { key: 'type-sprite', variant: 'mini', selected: assetType === 'sprite', onClick: () => setAssetType('sprite') }, '精灵'),
        h(Btn, { key: 'type-audio', variant: 'mini', selected: assetType === 'audio', onClick: () => setAssetType('audio') }, '音频'),
        h(Btn, { key: 'type-video', variant: 'mini', selected: assetType === 'video', onClick: () => setAssetType('video') }, '视频'),
        h('div', { key: 'q', style: { flex: '1 1 180px', minWidth: 160 } }, h(Field, {
          S, value: query, placeholder: '搜索 id / alias / 标签', onChange: (event) => setQuery(event.target.value), style: { width: '100%' },
        })),
        h('div', { key: 'tag', style: { flex: '0 1 130px', minWidth: 110 } }, h(Select, {
          S, options: tagOptions, value: tag, onChange: (value) => setTag(String(value || '')),
        })),
        h('div', { key: 'source', style: { flex: '0 1 140px', minWidth: 120 } }, h(Select, {
          S, options: sourceOptions, value: source, onChange: (value) => setSource(String(value || '')),
        })),
        h(Btn, { key: 'unused', variant: 'mini', selected: unused, onClick: () => setUnused(!unused) }, '未使用'),
        h(Btn, { key: 'unnamed', variant: 'mini', selected: unnamed, onClick: () => setUnnamed(!unnamed) }, '未命名'),
      ]),
      h('div', { key: 'list', style: { maxHeight: 430, overflow: 'auto', marginTop: S.space4 } }, assets.length === 0
        ? h('div', { style: { ...S.hint, padding: '16px 0' } }, busy ? '读取中…' : (trashActive ? '回收站是空的' : '没有匹配的资产'))
        : assets.map((asset) => h('div', {
          key: asset.id,
          style: { display: 'flex', gap: S.space12, alignItems: 'center', padding: '10px 0', borderTop: S.borderWidth + ' solid ' + S.line },
        }, [
          asset.assetType === 'audio' || asset.assetType === 'video'
            ? h('div', { key: 't', style: { width: 48, height: 48, flex: '0 0 48px', display: 'grid', placeItems: 'center', borderRadius: S.radiusXs, background: S.card, border: S.borderWidth + ' solid ' + S.line2, color: S.accent, fontSize: 22 } }, asset.assetType === 'video' ? '▶' : '♪')
            : h(Thumb, { key: 't', abs: asset.abs, S, version: asset.sha256 || String(asset.currentVersion || ''), style: { width: 48, height: 48, flex: '0 0 48px', objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall }, onZoom: (url, abs) => setZoom({ src: url, abs: abs || '', version: asset.sha256 || String(asset.currentVersion || ''), title: asset.id + (asset.alias ? ' · ' + asset.alias : '') }) }),
          h('div', { key: 'm', style: { flex: '1 1 auto', minWidth: 0 } }, [
            h('div', { key: 'n', style: { display: 'flex', alignItems: 'center', gap: S.space8, fontSize: S.fontSm, color: S.text } }, [
              h('span', { key: 'id', style: { fontFamily: S.fontCode, fontWeight: S.weightMedium } }, asset.id),
              h(StatusBadge, { key: 'st', S, status: asset.status }),
              asset.alias ? h('span', { key: 'al', style: { color: S.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, asset.alias) : null,
            ]),
            h('div', { key: 'd', style: S.hint }, sourceText(asset) + ' · 被 ' + String(asset.usedByCount || 0) + ' 个输入池引用 · ' + (asset.assetType === 'sprite'
              ? '精灵 · ' + String(asset.w || '?') + '×' + String(asset.h || '?') + ' · ' + String(asset.frameCount || 0) + ' 帧 · ' + String(asset.fps || '?') + ' fps · ' + (asset.loop ? '循环' : '单次')
              : asset.assetType === 'audio' ? '音频 · ' + audioFactsText(asset)
                : asset.assetType === 'video' ? '视频 · ' + (Number(asset.durationMs || 0) / 1000).toFixed(2) + 's · ' + String(asset.fps || '?') + 'fps · ' + String(asset.codec || '') + (asset.hasAudio ? ' · 有原声' : ' · 无音轨')
                : String(asset.w || '?') + '×' + String(asset.h || '?'))),
            h('div', { key: 't', style: S.hint }, (asset.tags && asset.tags.length) ? asset.tags.join(' · ') : ((asset.alias || asset.name) ? '无标签' : '未命名 · 无标签')),
          ]),
          h(Btn, { key: 'detail', variant: 'mini', 'data-probe': 'asset-detail', onClick: () => setSelectedAssetId(asset.id) }, '查看'),
          trashActive
            ? h(Btn, { key: 'restore', variant: 'mini', disabled: busy, 'data-probe': 'asset-trash-restore', onClick: () => { void restoreFromTrash(asset) } }, '恢复为草稿')
            : props.taskId && asset.status !== 'deprecated' && asset.assetType !== 'audio' && asset.assetType !== 'video'
              ? h(Btn, { key: 'add', variant: 'mini', disabled: busy, onClick: () => { void addToInput(asset) } }, '加入输入池')
              : null,
        ]))),
      !props.taskId && !trashActive ? h('div', { key: 'hint', style: { ...S.hint, marginTop: S.space8 } }, '打开任务后，可从层栈或资产库把资产加入该任务输入池。') : null,
      msg !== '' ? h('div', { key: 'msg', style: { ...S.warnLine, marginTop: S.space8 } }, msg) : null,
    ]),
    selectedAssetId ? h(AssetDetail, {
      key: 'asset-detail', S, Thumb, api, session: props.session, assetId: selectedAssetId,
      onClose: () => setSelectedAssetId(''),
      onOpenTask: (taskId) => { setSelectedAssetId(''); setOpen(false); if (props.onOpenTask) props.onOpenTask(taskId) },
      onRequestSpriteTask: (asset) => {
        setSelectedAssetId(''); setOpen(false)
        if (props.onNewSpriteTask) props.onNewSpriteTask(asset)
      },
      onChanged: load,
      onZoom: (url, abs) => { const row = assets.find((item) => item.id === selectedAssetId); setZoom({ src: url, abs: abs || '', version: row && row.sha256 ? row.sha256 : '', title: (row ? row.id + (row.alias ? ' · ' + row.alias : '') : selectedAssetId) }) },
    }) : null,
    zoom ? h(Lightbox, { key: 'asset-lightbox', S, api, open: true, src: zoom.src, abs: zoom.abs, version: zoom.version, title: zoom.title, onClose: () => setZoom(null) }) : null,
    pickOpen ? h(ResourcePicker, { key: 'asset-import-picker', S, api, session: props.session, open: true, title: '导入资产', hint: '选择一张图片导入资产池；默认草稿，按 sha 去重。', confirmLabel: '导入', onClose: () => setPickOpen(false), onPick: (abs) => { void importExternal(abs) } }) : null,
    audioPickOpen ? h(ResourcePicker, { key: 'asset-import-audio-picker', S, api, session: props.session, open: true, kind: 'audio', title: '导入音频', hint: '选择音频文件导入资产池（wav/mp3/m4a/aac/ogg/flac/webm）；默认草稿，按 sha 去重。', confirmLabel: '导入', onClose: () => setAudioPickOpen(false), onPick: (abs) => { setAudioPickOpen(false); void importExternal(abs) } }) : null,
  ])
}
