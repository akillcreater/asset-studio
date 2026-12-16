/**
 * 任务阶段折叠行（图层 / 导演台共用）：左侧阶段名 + 展开 icon，右侧摘要 + 展开按钮。
 * 沿用 TaskDetail 原本的 S.row / S.stageName / S.stageBody 形制，避免各交付物各画一套。
 */
import { h } from '../react.js'
import { Btn, Icon } from '../controls.js'

export function StageSection(props) {
  const S = props.S
  const open = props.open === true
  const toggle = props.onToggle
  return h('div', {
    key: props.id, style: S.row, 'data-ls-stage': props.id,
    ...(props.probe ? { 'data-probe': props.probe } : {}),
  }, [
    h('div', {
      key: 'n', title: open ? '收起' : '展开',
      style: { ...S.stageName, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 },
      onClick: toggle,
    }, [
      h('span', { key: 't' }, props.label),
      h(Icon, { key: 'i', S, name: open ? 'down' : 'right', size: 14, strokeWidth: 1.8, color: S.muted }),
    ]),
    h('div', { key: 'b', style: S.stageBody }, [
      h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: 8 } }, [
        h('span', { key: 's', style: { ...S.hint, flex: '1 1 auto', wordBreak: 'break-all' } }, props.summary || ''),
        h(Btn, { key: 'tg', variant: 'mini', 'data-probe': 'section-' + props.id, onClick: toggle }, open ? '收起' : '展开'),
      ]),
      open ? h('div', { key: 'body', style: { marginTop: 8 } }, [props.children]) : null,
    ].filter(Boolean)),
  ])
}
