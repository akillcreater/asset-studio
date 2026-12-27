/**
 * 面板资产库：筛选 + 列表 + 详情入口。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, EntryLink, Field, Modal, RadioGroup, Select, TabStrip } from '../controls.js'
import { AssetDetail, StatusBadge, audioFactsText, fontFactsText, sourceText } from './AssetDetail.js'
import { FontGlyphPreview } from './FontGlyphPreview.js'
import { Lightbox } from './Lightbox.js'
import { ResourcePicker } from './ResourcePicker.js'
import { SpriteImportCapabilityDialog } from './SpriteImportCapabilityDialog.js'
import { VirtualList } from './VirtualList.js'
import { getDirectoryPicker } from '../dir-picker.js'

export const NEED = ['Thumb', 'api']

const STATUSES = [['', '全部'], ['draft', '草稿'], ['approved', '已确认']]
const ASSET_TYPES = [
  { value: '', label: '全部类型' },
  { value: 'image', label: '图片' },
  { value: 'sprite', label: '精灵' },
  { value: 'audio', label: '音频' },
  { value: 'video', label: '视频' },
  { value: 'font', label: '字体' },
]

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
  const [collection, setCollection] = React.useState('')
  const [collections, setCollections] = React.useState([])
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
  const [fontPickOpen, setFontPickOpen] = React.useState(false)
  const [spriteImportCapabilities, setSpriteImportCapabilities] = React.useState([])
  const [spriteCapOpen, setSpriteCapOpen] = React.useState(false)

  const load = async (silent = false) => {
    if (!api || !props.session) return
    if (!silent) setBusy(true)
    try {
      const body = await api.post('assets', {
        session: props.session, status, assetType, query, tag, source, unused, unnamed, collection,
      })
      if (body && body.error) throw new Error(body.error)
      setAssets(Array.isArray(body.assets) ? body.assets : [])
      setCounts(body && body.counts ? body.counts : { all: 0, draft: 0, approved: 0, deprecated: 0 })
      setFacets(body && body.facets ? body.facets : { tags: [], sources: [] })
      setCollections(body && Array.isArray(body.collections) ? body.collections : [])
      setSpriteImportCapabilities(body && Array.isArray(body.spriteImportCapabilities) ? body.spriteImportCapabilities : [])
    } catch (failure) {
      if (!silent) setMsg(String((failure && failure.message) || failure))
    } finally { if (!silent) setBusy(false) }
  }

  React.useEffect(() => {
    if (open) void load()
  }, [open, status, assetType, query, tag, source, collection, unused, unnamed])

  // 外部工具（asset_import_many 等）不会发 refreshBus；资产库打开时静默轮询，避免已打开的弹窗永远看旧列表。
  React.useEffect(() => {
    if (!open) return undefined
    const timer = setInterval(() => {
      try { if (document.visibilityState !== 'visible') return } catch (error) { /* ignore */ }
      void load(true)
    }, 3000)
    return () => clearInterval(timer)
  }, [open, status, assetType, query, tag, source, collection, unused, unnamed, props.session])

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

  const afterSpriteCapabilityImport = async (body) => {
    setSpriteCapOpen(false)
    const record = body && body.record ? body.record : {}
    const outputs = Array.isArray(record.outputs) ? record.outputs : []
    const chosen = outputs.find((row) => row.versionCreated) || outputs[0] || null
    await load()
    if (chosen && chosen.assetId) setSelectedAssetId(String(chosen.assetId))
    setMsg('已通过 ' + String(record.capability || 'sprite-import') + ' 导入 ' + outputs.length + ' 个精灵输出' + (chosen ? '；已选 ' + String(chosen.assetId) : ''))
  }

  const trashActive = status === 'deprecated'
  const statusCount = (id) => id === '' ? counts.all : (id === 'draft' ? counts.draft : counts.approved)
  const statusOptions = STATUSES.map(([id, label]) => ({
    value: id,
    label: label + ' (' + String(statusCount(id) || 0) + ')',
    probe: 'asset-status-' + (id || 'all'),
  }))

  const tagOptions = [{ value: '', label: '全部标签' }].concat((facets.tags || []).map((item) => ({ value: item, label: item })))
  const sourceOptions = [{ value: '', label: '全部来源任务' }].concat((facets.sources || []).map((item) => ({ value: item, label: item })))
  const collectionOptions = [{ value: '', label: '全部合集' }].concat(collections.map((item) => ({ value: item.collectionId, label: String(item.name || item.collectionId) + ' (' + String(item.itemCount || 0) + ')' })))
  const selectedCollection = collections.find((item) => item.collectionId === collection) || null

  return h('span', { key: 'asset-library' }, [
    h(EntryLink, { key: 'open', 'data-probe': 'asset-library', 'aria-haspopup': 'dialog', onClick: openLibrary }, '资产库'),
    h(Modal, {
      key: 'library', S, open, size: 'wide', title: trashActive ? '资产库 · 回收站' : '资产库 · 工作区',
      onClose: closeLibrary,
    }, [
      trashActive
        ? h('div', { key: 'trash-head', 'data-probe': 'asset-trash-head', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
          h('span', { key: 't', style: S.type.bodyStrong }, '回收站 · 已弃用资产'),
          h('span', { key: 'n', style: S.type.hint }, String(assets.length) + ' 个'),
          h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
          h(Btn, { key: 'refresh', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'asset-library-refresh', onClick: () => { setMsg(''); void load() } }, busy ? '刷新中…' : '刷新'),
          h(Btn, { key: 'back', tone: 'quiet', size: 'sm', 'data-probe': 'asset-trash-back', onClick: () => { setStatus(''); setMsg('') } }, '← 返回资产库'),
        ])
        : h('div', { key: 'status', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
          h(TabStrip, { label: '资产状态', options: statusOptions, value: status, onChange: pickStatus }),
          h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
          h('span', { key: 'n', style: S.type.hint }, String(assets.length) + ' 个资产'),
          h(Btn, { key: 'refresh', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'asset-library-refresh', onClick: () => { setMsg(''); void load() } }, busy ? '刷新中…' : '刷新'),
          h(Btn, { key: 'trash', tone: 'quiet', size: 'sm', 'data-probe': 'asset-trash', onClick: () => { setStatus('deprecated'); setMsg('') } }, '回收站 (' + String(counts.deprecated || 0) + ')'),
          h(Btn, { key: 'import', tone: 'quiet', size: 'sm', 'data-probe': 'asset-import', disabled: busy, onClick: () => { setMsg(''); setPickOpen(true) } }, '导入资产'),
          h(Btn, { key: 'import-audio', tone: 'quiet', size: 'sm', 'data-probe': 'asset-import-audio', disabled: busy, onClick: () => { setMsg(''); setAudioPickOpen(true) } }, '导入音频'),
          h(Btn, { key: 'import-sprite', tone: 'quiet', size: 'sm', disabled: busy, onClick: () => { void importSprite() } }, '导入精灵'),
          h(Btn, { key: 'import-sprite-capability', tone: 'quiet', size: 'sm', 'data-probe': 'asset-import-sprite-capability', disabled: busy, onClick: () => { setMsg(''); setSpriteCapOpen(true) } }, '能力导入…' + (spriteImportCapabilities.length ? ' (' + spriteImportCapabilities.length + ')' : '')),
          h(Btn, { key: 'import-font', tone: 'quiet', size: 'sm', 'data-probe': 'asset-import-font', disabled: busy, onClick: () => { setMsg(''); setFontPickOpen(true) } }, '导入字体'),
        ]),
      h('div', { key: 'filters', style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: S.space8, flexWrap: 'wrap' } }, [
        h(RadioGroup, { S, label: '类型', ariaLabel: '资产类型', options: ASSET_TYPES, value: assetType, onChange: setAssetType, probePrefix: 'asset-type' }),
        h('div', { key: 'q', style: { flex: '1 1 180px', minWidth: 160 } }, h(Field, {
          S, value: query, placeholder: '搜索编号 / 别名 / 标签', onChange: (event) => setQuery(event.target.value), style: { width: '100%' },
        })),
        h('div', { key: 'tag', style: { flex: '0 1 130px', minWidth: 110 } }, h(Select, {
          S, options: tagOptions, value: tag, onChange: (value) => setTag(String(value || '')),
        })),
        h('div', { key: 'collection', style: { flex: '0 1 200px', minWidth: 150 } }, h(Select, {
          S, options: collectionOptions, value: collection, onChange: (value) => setCollection(String(value || '')),
        })),
        h('div', { key: 'source', style: { flex: '0 1 140px', minWidth: 120 } }, h(Select, {
          S, options: sourceOptions, value: source, onChange: (value) => setSource(String(value || '')),
        })),
        h(Checkbox, { key: 'unused', S, checked: unused === true, onChange: (on) => setUnused(on), 'data-probe': 'asset-unused' }, '未使用'),
        h(Checkbox, { key: 'unnamed', S, checked: unnamed === true, onChange: (on) => setUnnamed(on), 'data-probe': 'asset-unnamed' }, '未命名'),
      ]),
      selectedCollection && (selectedCollection.warnings || []).length
        ? h('div', { key: 'collection-warnings', style: { ...S.type.hint, color: S.warn, marginBottom: S.space8 } }, '⚠ ' + selectedCollection.warnings.join('；'))
        : null,
      assets.length === 0
        ? h('div', { key: 'list', style: { maxHeight: 430, overflow: 'auto', marginTop: S.space4 } }, h('div', { style: { ...S.type.hint, padding: '16px 0' } }, busy ? '读取中…' : (trashActive ? '回收站是空的' : '没有匹配的资产')))
        : h(VirtualList, {
          key: 'list', S, items: assets, rowHeight: 80, overscan: 5, initialViewportHeight: 430,
          resetKey: JSON.stringify([status, assetType, query, tag, source, collection, unused, unnamed]),
          style: { maxHeight: 430, marginTop: S.space4 },
          listName: 'asset',
          renderItem: (asset) => h('div', {
            key: asset.id,
            style: { display: 'flex', gap: S.space12, alignItems: 'center', padding: '10px 0', borderTop: S.borderWidth + ' solid ' + S.line },
          }, [
            asset.assetType === 'font'
              ? h(FontGlyphPreview, { key: 't', S, api, fontId: asset.id, version: asset.currentVersion, fileAbs: asset.abs, sha256: asset.sha256 || '', sample: 'Aa', style: { width: 48, height: 48, flex: '0 0 48px', borderRadius: S.radiusSm, background: S.card, border: S.borderWidth + ' solid ' + S.line2, color: S.accent, ...S.type.sectionTitle } })
              : asset.assetType === 'audio' || asset.assetType === 'video'
              ? h('div', { key: 't', style: { width: 48, height: 48, flex: '0 0 48px', display: 'grid', placeItems: 'center', borderRadius: S.radiusXs, background: S.card, border: S.borderWidth + ' solid ' + S.line2, color: S.accent, fontSize: 22 } }, asset.assetType === 'video' ? '▶' : '♪')
              : h(Thumb, { key: 't', abs: asset.abs, S, version: asset.sha256 || String(asset.currentVersion || ''), style: { width: 48, height: 48, flex: '0 0 48px', objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall }, onZoom: (url, abs) => setZoom({ src: url, abs: abs || '', version: asset.sha256 || String(asset.currentVersion || ''), title: asset.id + (asset.alias ? ' · ' + asset.alias : '') }) }),
            h('div', { key: 'm', style: { flex: '1 1 auto', minWidth: 0 } }, [
              h('div', { key: 'n', style: { ...S.type.body, display: 'flex', alignItems: 'center', gap: S.space8 } }, [
                h('span', { key: 'id', style: { ...S.type.code, color: S.text, fontWeight: S.weightMedium } }, asset.id),
                h(StatusBadge, { key: 'st', S, status: asset.status }),
                asset.alias ? h('span', { key: 'al', style: { color: S.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, asset.alias) : null,
              ]),
              h('div', { key: 'd', style: { ...S.type.hint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, (asset.collectionVersion ? '合集 pin v' + asset.collectionVersion + (asset.collectionVersionOutdated ? '（最新 v' + asset.currentVersion + '）' : '') + ' · ' : '') + sourceText(asset) + ' · 被 ' + String(asset.usedByCount || 0) + ' 个输入池引用 · ' + (asset.assetType === 'sprite'
                ? '精灵 · ' + String(asset.w || '?') + '×' + String(asset.h || '?') + ' · ' + String(asset.frameCount || 0) + ' 帧 · ' + String(asset.fps || '?') + ' fps · ' + (asset.loop ? '循环' : '单次')
                : asset.assetType === 'audio' ? '音频 · ' + audioFactsText(asset)
                  : asset.assetType === 'video' ? '视频 · ' + (Number(asset.durationMs || 0) / 1000).toFixed(2) + 's · ' + String(asset.fps || '?') + 'fps · ' + String(asset.codec || '') + (asset.hasAudio ? ' · 有原声' : ' · 无音轨')
                  : asset.assetType === 'font' ? '字体 · ' + fontFactsText(asset)
                  : String(asset.w || '?') + '×' + String(asset.h || '?'))),
              h('div', { key: 't', style: { ...S.type.hint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, (asset.tags && asset.tags.length) ? asset.tags.join(' · ') : ((asset.alias || asset.name) ? '无标签' : '未命名 · 无标签')),
            ]),
            h(Btn, { key: 'detail', tone: 'quiet', size: 'sm', 'data-probe': 'asset-detail', onClick: () => setSelectedAssetId(asset.id) }, '查看'),
            trashActive
              ? h(Btn, { key: 'restore', tone: 'quiet', size: 'sm', disabled: busy, 'data-probe': 'asset-trash-restore', onClick: () => { void restoreFromTrash(asset) } }, '恢复为草稿')
              : props.taskId && asset.status !== 'deprecated' && asset.assetType !== 'audio' && asset.assetType !== 'video' && asset.assetType !== 'font'
                ? h(Btn, { key: 'add', tone: 'quiet', size: 'sm', disabled: busy, onClick: () => { void addToInput(asset) } }, '加入输入池')
                : null,
          ]),
        }),
      !props.taskId && !trashActive ? h('div', { key: 'hint', style: { ...S.type.hint, marginTop: S.space8 } }, '打开任务后，可从层栈或资产库把资产加入该任务输入池。') : null,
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
      pickOpen ? h(ResourcePicker, { key: 'asset-import-picker', S, api, session: props.session, open: true, title: '导入资产', hint: '选择一张图片导入资产池；默认草稿，按内容校验去重。', confirmLabel: '导入', onClose: () => setPickOpen(false), onPick: (abs) => { void importExternal(abs) } }) : null,
      audioPickOpen ? h(ResourcePicker, { key: 'asset-import-audio-picker', S, api, session: props.session, open: true, kind: 'audio', title: '导入音频', hint: '选择音频文件导入资产池（wav/mp3/m4a/aac/ogg/flac/webm）；默认草稿，按内容校验去重。', confirmLabel: '导入', onClose: () => setAudioPickOpen(false), onPick: (abs) => { setAudioPickOpen(false); void importExternal(abs) } }) : null,
      fontPickOpen ? h(ResourcePicker, { key: 'asset-import-font-picker', S, api, session: props.session, open: true, kind: 'font', title: '导入字体', hint: '选择 TTF/OTF 字体导入资产池；默认草稿，按内容校验去重。', confirmLabel: '导入', onClose: () => setFontPickOpen(false), onPick: (abs) => { setFontPickOpen(false); void importExternal(abs) } }) : null,
      h(SpriteImportCapabilityDialog, {
        key: 'asset-import-sprite-capability-dialog', S, api, session: props.session, open: spriteCapOpen,
        capabilities: spriteImportCapabilities, onClose: () => setSpriteCapOpen(false), onImported: afterSpriteCapabilityImport,
      }),
  ])
}
