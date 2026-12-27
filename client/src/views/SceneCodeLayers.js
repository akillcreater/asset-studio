/**
 * 导演台代码层卡片列表（B-81 / 5.41.23；5.41.24 源码查看复用 TextViewer 弹窗）。
 *
 * 每个 codeLayer 一张只读卡：绘制顺序、生效态、帧范围、源码/参数摘要与 problems。
 * 源码内容由现有 TextViewer（api.textfile）读取，不在卡片里内联展开。
 */
import { React, h } from '../react.js'
import { Btn } from '../controls.js'
import { TextViewer } from './TextViewer.js'
import { SceneMaterialCreateDialog } from './SceneMaterialCreateDialog.js'

export const NEED = ['api']

export function codeLayerCardFacts(layer, frame, fps) {
  const start = Math.max(0, Number(layer.startFrame) || 0)
  const duration = Math.max(0, Number(layer.durationFrames) || 0)
  const end = start + Math.max(0, duration - 1)
  const inRange = duration > 0 && frame >= start && frame < start + duration
  const problems = Array.isArray(layer.problems) ? layer.problems.map(String) : []
  const code = String(layer.code || '')
  const lineCount = code === '' ? 0 : code.split(/\r?\n/).length
  const params = layer.params && typeof layer.params === 'object' ? layer.params : {}
  const paramKeys = Object.keys(params)
  const fileName = String(layer.file || '').split(/[\\/]/).pop() || '(无文件)'
  return {
    start, duration, end, inRange, problems, code, lineCount, fileName, paramKeys,
    state: problems.length ? 'problem' : inRange ? 'active' : 'idle',
    stateLabel: problems.length ? '有问题 · 未执行' : inRange ? '本帧生效' : '未覆盖本帧',
    seconds: fps > 0 ? duration / fps : 0,
    sha: String(layer.sha256 || ''),
  }
}

export function codeSourcePath(workspaceDir, file) {
  const raw = String(file || '')
  if (raw === '') return ''
  if (/^[A-Za-z]:[\\/]/.test(raw) || raw.startsWith('/') || raw.startsWith('\\\\')) return raw
  const root = String(workspaceDir || '').replace(/[\\/]+$/, '')
  if (root === '') return raw
  return root + '/' + raw.replace(/^[\\/]+/, '').replace(/\\/g, '/')
}

export function SceneCodeLayers(props) {
  const S = props.S
  const api = props.api
  const layers = Array.isArray(props.layers) ? props.layers : []
  const frame = Number(props.frame) || 0
  const fps = Number(props.fps) || 0
  const [viewerLayer, setViewerLayer] = React.useState(null)
  const [materialSelected, setMaterialSelected] = React.useState({})
  const [materialDialogOpen, setMaterialDialogOpen] = React.useState(false)
  if (layers.length === 0) return null
  const toggleMaterialSelect = (layerId) => setMaterialSelected((previous) => ({ ...previous, [layerId]: !previous[layerId] }))
  const selectedLayerIds = layers.map((layer, index) => String(layer.layerId || ('code-' + (index + 1)))).filter((layerId) => materialSelected[layerId] === true)
  const onCopy = (text) => {
    if (typeof props.copyText !== 'function') return
    try {
      const result = props.copyText(text)
      if (result && typeof result.then === 'function') {
        void result.then((ok) => { if (typeof props.onCopyResult === 'function') props.onCopyResult(Boolean(ok)) })
      } else if (typeof props.onCopyResult === 'function') props.onCopyResult(Boolean(result))
    } catch (failure) { /* copy failure is reported via onCopyResult normally */ }
  }
  // 绘制顺序是数组顺序：先画的在下层。卡片从左到右、从上到下按这个顺序编号。
  const cards = layers.map((layer, index) => {
    const facts = codeLayerCardFacts(layer, frame, fps)
    const layerId = String(layer.layerId || ('code-' + (index + 1)))
    const color = facts.state === 'problem' ? S.danger : facts.state === 'active' ? S.ok : S.muted
    const badge = h('span', { key: 'state', style: { marginLeft: 'auto', flex: '0 0 auto', padding: '1px 6px', border: S.borderWidth + ' solid ' + color, borderRadius: 999, ...S.type.label, color, whiteSpace: 'nowrap' } }, facts.stateLabel)
    return h('div', {
      key: 'code-card-' + layerId, 'data-code-layer-card': layerId,
      style: { border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.card, padding: S.space8, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 },
    }, [
      h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } }, [
        h('span', { key: 'ord', title: '绘制顺序 #' + (index + 1), style: { ...S.type.hint, flex: '0 0 auto' } }, '#' + String(index + 1).padStart(2, '0')),
        h('span', { key: 'id', title: layerId, style: { ...S.type.code, color: S.text, fontWeight: S.weightMedium, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, layerId),
        badge,
      ]),
      h('div', { key: 'range', style: S.type.hint }, '帧 ' + facts.start + '–' + facts.end + ' · ' + facts.duration + ' 帧' + (facts.seconds ? ' / ' + facts.seconds.toFixed(2) + 's' : '')),
      h('div', { key: 'meta', style: { ...S.type.hint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: String(layer.file || '') }, facts.fileName + (facts.sha ? ' · sha ' + facts.sha.slice(0, 10) + '…' : '') + ' · ' + (facts.lineCount ? facts.lineCount + ' 行' : '无源码') + ' · 参数 ' + facts.paramKeys.length + ' 键'),
      facts.problems.length ? h('div', { key: 'problems', style: { ...S.error, marginTop: 0, padding: '4px 6px' } }, facts.problems.join('；')) : null,
      h('div', { key: 'actions', style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 } }, [
        h(Btn, { key: 'source', tone: 'quiet', size: 'sm', disabled: !layer.file, 'data-probe': 'scene-code-source-' + layerId, onClick: () => setViewerLayer(layer) }, '查看源码'),
        h(Btn, { key: 'seek', tone: 'quiet', size: 'sm', 'data-probe': 'scene-code-seek-' + layerId, onClick: () => { if (typeof props.onSeek === 'function') props.onSeek(facts.start) } }, '跳到 ' + facts.start + ' 帧'),
        h(Btn, { key: 'material', tone: 'quiet', size: 'sm', selected: materialSelected[layerId] === true, 'data-probe': 'scene-code-material-select-' + layerId, onClick: () => toggleMaterialSelect(layerId) }, materialSelected[layerId] === true ? '已选为素材' : '选为素材'),
      ]),
    ])
  })
  const openLayer = viewerLayer && typeof viewerLayer === 'object' ? viewerLayer : null
  const viewer = openLayer ? h(TextViewer, {
    key: 'scene-code-text-viewer', S, api: props.api, open: true,
    path: codeSourcePath(props.workspaceDir, openLayer.file),
    title: '代码层源码 · ' + String(openLayer.layerId || '') + (openLayer.file ? ' · ' + String(openLayer.file).split(/[\\/]/).pop() : ''),
    onClose: () => setViewerLayer(null), onCopy,
  }) : null
  return h('div', { key: 'code-layers', 'data-code-layers': 'root', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    h('div', { key: 'code-layers-head', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'title', style: S.type.bodyStrong }, '代码层 ' + layers.length),
      h('span', { key: 'hint', style: S.type.hint }, '顺序 = 绘制顺序 · 每层一张卡 · 源码在只读文本弹窗中查看'),
    ]),
    selectedLayerIds.length ? h('div', { key: 'material-bar', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
      h('span', { key: 'selected', style: S.type.hint }, '素材选取：已选 ' + selectedLayerIds.length + ' 层（保持当前场景绘制顺序）'),
      h(Btn, { key: 'create', tone: 'primary', size: 'md', 'data-probe': 'scene-code-material-open', onClick: () => setMaterialDialogOpen(true) }, '存为素材草稿'),
      h(Btn, { key: 'clear', tone: 'quiet', size: 'sm', onClick: () => setMaterialSelected({}) }, '清空选择'),
    ]) : null,
    h('div', { key: 'code-cards', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: S.space8 } }, cards),
    viewer,
    materialDialogOpen ? h(SceneMaterialCreateDialog, {
      key: 'scene-material-create', S, api, session: props.session, taskId: props.taskId, layers,
      initialLayerIds: selectedLayerIds,
      onClose: () => setMaterialDialogOpen(false),
      onCreated: (material) => { setMaterialSelected({}); if (typeof props.onMaterialChanged === 'function') props.onMaterialChanged(material) },
    }) : null,
  ])
}
