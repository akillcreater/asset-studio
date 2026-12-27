/**
 * 任务详情「产出」段里的层栈区：工具条 + 合成预览 + 层行 + 合并选中。
 * 确认状态/确认按钮已移到独立的「确认」阶段（5.40.11）。
 * 纯展示：状态与动作都由 TaskDetail 传入。
 */
import { h } from '../react.js'
import { Btn } from '../controls.js'
import { StackPreview } from './StackPreview.js'
import { LayerStackRows } from './LayerStackRows.js'
import { StackToolbar } from './StackToolbar.js'
import { AssetLibrary } from './AssetLibrary.js'

export const NEED = []

export function TaskStackSection(props) {
  const { S, keeps, layers, hiddenKeys, layerAbs, layerMeta, imgBust, stackBg, api, session, taskId, Thumb, EyeIcon } = props
  const stackFilter = props.stackFilter
  const stackSelect = props.stackSelect
  const stackPicked = props.stackPicked
  const roundMeta = new Map()
  for (const round of (layers.results || [])) roundMeta.set(round.id, { kind: round.kind || 'layers', op: round.op || '' })
  const allDisplayRows = keeps.map((item, order) => ({ item, order })).reverse()
  const displayRows = stackFilter === 'all'
    ? allDisplayRows
    : allDisplayRows.filter(({ item }) => {
      const meta = roundMeta.get(item.resultId) || {}
      return stackFilter === 'derive' ? meta.kind === 'derive' : meta.kind !== 'derive'
    })
  const stackRows = h(LayerStackRows, {
    S, keeps, displayRows, hiddenKeys, layerAbs, layerMeta, version: imgBust, bg: stackBg, api, session, taskId, onMessage: props.setMessage,
    Thumb, EyeIcon, filter: stackFilter, stackSelect, stackPicked,
    onTogglePick: (key) => props.setStackPicked(stackPicked.includes(key) ? stackPicked.filter((item) => item !== key) : stackPicked.concat([key])),
    onToggleHidden: (key, nextOn) => props.setHiddenKeys(nextOn ? hiddenKeys.filter((item) => item !== key) : hiddenKeys.concat([key])),
    onMove: (from, to) => props.moveKeep(from, to),
    onRename: (item, name) => props.commitKeepMeta(item.resultId, item.index, name),
    onRemove: (item) => props.toggleKeep(item.resultId, item.index, false),
    onPosition: (item) => { props.setPositionTarget({ resultId: item.resultId, index: item.index }); props.setPositionOpen(true) },
    onCopyHandoff: (item) => props.copyHandoff(item.resultId + '#' + item.index, (item.name || (layerMeta.get(item.resultId + '#' + item.index) || {}).name || '')),
  })
  const preview = h(StackPreview, {
    S, keeps, hiddenKeys, layerAbs, bg: stackBg,
    canvas: props.canvas || { w: 512, h: 512 },
    version: imgBust, Thumb, api,
    onZoom: (src, title, caption) => props.setZoom({ src, title, caption }),
    onError: (message) => props.setMessage(message),
  })
  return h('div', {
    key: 'stack',
    style: {
      ...props.listCardStyle(S, true),
      background: S.float,
      border: S.borderWidth + ' solid ' + S.line2,
      borderLeft: S.railW + ' solid ' + S.keepAccent,
      marginBottom: 8,
    },
  }, [
    h(StackToolbar, {
      key: 'h', S,
      title: '层栈 · 保留 · ' + keeps.length + ' 层 · 来自 ' + new Set(keeps.map((item) => item.resultId)).size + ' 轮',
      assetLibrary: h(AssetLibrary, { key: 'asset-library', S, api, session, taskId, Thumb, onOpenTask: props.onOpenTask }),
      filter: stackFilter, onFilter: props.setStackFilter,
      deriveCount: allDisplayRows.filter(({ item }) => (roundMeta.get(item.resultId) || {}).kind === 'derive').length,
      sourceCount: allDisplayRows.filter(({ item }) => (roundMeta.get(item.resultId) || {}).kind !== 'derive').length,
      auditBusy: props.auditBusy, onAudit: () => { void props.runAudit() },
      onPosition: () => { props.setPositionTarget(null); props.setPositionOpen(true) },
      bg: stackBg, onToggleBg: props.onToggleBg,
      selectMode: stackSelect,
      onToggleSelect: () => { props.setStackSelect(!stackSelect); props.setStackPicked([]) },
      hiddenCount: hiddenKeys.length, onClearHidden: () => props.setHiddenKeys([]),
    }),
    h('div', { key: 'b', style: { display: 'flex', gap: 10, alignItems: 'flex-start' } }, [
      preview,
      h('div', { key: 'rows', style: { flex: '1 1 auto', minWidth: 0 } }, stackFilter !== 'all' && displayRows.length === 0
        ? [h('div', { key: 'empty', style: S.type.hint }, stackFilter === 'derive' ? '没有派生层（merge / clean 的产物还没保留）' : '没有拆层来源的层')]
        : (stackFilter !== 'all'
          ? [h('div', { key: 'stack-filtered-hint', style: { ...S.type.hint, marginBottom: 4 } }, '过滤中：只影响显示；拖动排序请切回「全部」（左右按钮仍按真实顺序调整）'), stackRows]
          : stackRows)),
    ]),
    stackSelect && stackPicked.length >= 2
      ? h('div', { key: 'mergebar', style: { ...S.actions, marginTop: 6 } }, [
        h('span', { key: 'l', style: S.type.hint }, '已选 ' + stackPicked.length + ' 层（按层栈顺序合并）'),
        h(Btn, {
          key: 'merge', tone: 'primary', size: 'md', 'data-probe': 'stack-merge',
          onClick: () => { void props.mergePicked() },
        }, '合并选中 ' + stackPicked.length + ' 层'),
      ])
      : null,
    h('div', { key: 'tip', style: { ...S.type.hint, marginTop: 4 } },
      '按住拖动调整叠放；眼睛只影响这里的预览，不改导出，「移出」才改保留清单'),
  ])
}
