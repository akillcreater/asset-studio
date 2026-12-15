/**
 * 预览工具条（从 ReviewView 抽出）：画框分段 + 图层栈按钮。
 * 纯展示 + 回调，不持有状态；状态仍在 ReviewView。
 */
import { h } from '../react.js'
import { Btn, Icon, Segmented, Tip } from '../controls.js'

export function PreviewToolbar(props) {
  const S = props.S
  const frameBar = props.frameLock
    ? null
    : h(Tip, {
      S,
      text: '内容：按可见层并集裁切，适合看这一轮产出了什么；画布：按任务画布坐标，适合看位置。对比模式固定画布。',
    }, h(Segmented, {
      S,
      value: props.frame,
      label: '预览画框',
      options: [{ value: 'content', label: '内容' }, { value: 'canvas', label: '画布' }],
      onChange: (value) => { if (props.onFrame) props.onFrame(value) },
    }))

  const stackButton = h(Btn, {
    key: 'btn',
    variant: 'ghost',
    selected: props.stackOpen,
    style: { ...S.stackBtn, position: 'static', top: 'auto', right: 'auto' },
    'aria-expanded': props.stackOpen ? 'true' : 'false',
    title: '图层列表：编辑 / 原始 / 更新 / 回退 / 再生成 / 保留',
    onClick: () => { if (props.onToggleStack) props.onToggleStack() },
  }, ['图层栈 ' + props.visibleCount + '/' + props.total, h(Icon, { key: 'ic', S, name: props.stackOpen ? 'up' : 'down', size: 14, color: S.muted })])

  return h('div', {
    key: 'pbar',
    style: { position: 'absolute', top: 8, right: 8, zIndex: 6, display: 'flex', alignItems: 'center', gap: 6 },
  }, [frameBar, stackButton].filter(Boolean))
}
