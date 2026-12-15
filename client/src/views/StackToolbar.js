/**
 * 层栈工具条：标题/查看过滤/主要动作/更多（见 docs/ui/workbench.md）。
 */
import { React, h } from '../react.js'
import { Btn } from '../controls.js'

export const NEED = []

export function StackToolbar(props) {
  const S = props.S
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef(null)
  React.useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => { if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const close = () => setOpen(false)
  const filterBtn = (id, label, probe) => h(Btn, {
    key: id, variant: 'mini', selected: props.filter === id, 'data-probe': probe,
    onClick: () => { if (props.onFilter) props.onFilter(id) },
  }, label)

  const menuBtn = (key, label, probe, title, onClick) => h(Btn, {
    key, variant: 'mini', 'data-probe': probe, title,
    style: { justifyContent: 'flex-start', width: '100%' },
    onClick: () => { if (onClick) onClick(); close() },
  }, label)

  const menuItems = [
    menuBtn('bg', '背景：' + (props.bg === 'checker' ? '棋盘' : '主题'), 'stack-bg', '切换层栈预览背景（主题/棋盘）', () => { if (props.onToggleBg) props.onToggleBg() }),
    menuBtn('pick', props.selectMode ? '取消选择' : '选择层做合并', 'stack-select', '多选若干层做合并', () => { if (props.onToggleSelect) props.onToggleSelect() }),
    props.hiddenCount > 0
      ? menuBtn('all', '全部可见（' + props.hiddenCount + ' 隐藏）', 'stack-all-visible', '恢复隐藏的层', () => { if (props.onClearHidden) props.onClearHidden() })
      : null,
  ].filter(Boolean)

  return h('div', {
    key: 'h',
    style: { display: 'flex', alignItems: 'center', gap: S.space8, marginBottom: S.space4, flexWrap: 'wrap' },
  }, [
    h('div', { key: 'title', style: { display: 'flex', alignItems: 'baseline', gap: S.space8, minWidth: 0, flex: '1 1 240px' } }, [
      h('span', { key: 't', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium, flex: '0 0 auto' } }, props.title),
      h('span', { key: 's', style: { ...S.hint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '导出的就是这个顺序（顶在上）'),
    ]),
    h('div', { key: 'view', style: { display: 'flex', alignItems: 'center', gap: 2, padding: 2, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, background: S.card } }, [
      h('span', { key: 'label', style: { ...S.hint, padding: '0 4px' } }, '查看'),
      filterBtn('all', '全部', 'stack-filter-all'),
      filterBtn('derive', '派生 ' + (props.deriveCount || 0), 'stack-filter-derive'),
      filterBtn('source', '拆层 ' + (props.sourceCount || 0), 'stack-filter-source'),
    ]),
    h('div', { key: 'actions', style: { display: 'flex', alignItems: 'center', gap: S.space4, flexWrap: 'wrap' } }, [
      props.assetLibrary || null,
      h(Btn, {
        key: 'audit', variant: 'mini', 'data-probe': 'stack-audit',
        title: '检查这一版有没有偏移（内容/位置/数量/顺序/血缘/文件）',
        onClick: () => { if (props.onAudit) props.onAudit() },
      }, props.auditBusy ? '检查中…' : '检查'),
      h(Btn, {
        key: 'place', variant: 'mini', 'data-probe': 'stack-position',
        title: '打开摆放画布（在左侧列表里选层，或直接点画布上的层）',
        onClick: () => { if (props.onPosition) props.onPosition() },
      }, '摆放…'),
      h('div', { key: 'more', ref: rootRef, style: { position: 'relative', flex: '0 0 auto' } }, [
        h(Btn, {
          key: 'more-btn', variant: 'mini', 'data-probe': 'stack-toolbar-more',
          title: '更多层栈动作', onClick: () => setOpen(!open),
        }, '更多'),
        open ? h('div', {
          key: 'menu',
          style: {
            position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 30,
            minWidth: 150, padding: S.space4, display: 'flex', flexDirection: 'column', gap: S.space4,
            background: S.float, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
            boxShadow: S.elevationPanel,
          },
          onClick: (event) => event.stopPropagation(),
        }, menuItems) : null,
      ]),
    ]),
  ])
}
