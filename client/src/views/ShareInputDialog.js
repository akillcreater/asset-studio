/**
 * 把当前层复制进其他任务的输入池（只复制文件，不带 bbox）。
 * 右键层行打开；目标任务列表由外层传入。
 */
import { React, h } from '../react.js'
import { Btn, Modal } from '../controls.js'

export const NEED = []

export function ShareInputDialog(props) {
  const S = props.S
  const open = props.open === true
  const tasks = props.tasks || []
  const busy = props.busy === true
  const msg = props.msg || ''
  if (!open) return null
  const visible = tasks

  return h(Modal, {
    S, open, size: 'compact', title: '加入其他任务的输入池',
    onClose: props.onClose,
    }, [
    h('div', { key: 'hint', style: { ...S.type.hint, marginBottom: 8 } },
      '复制这一层的图片文件；不复制位置/层序。目标任务的输入池按文件 sha256 去重。'),
    h('div', { key: 'list', style: { maxHeight: 320, overflow: 'auto' } }, visible.length === 0
      ? h('div', { style: S.type.hint }, tasks.length === 0 ? '没有可加入的其他任务' : '没有匹配的任务')
      : visible.map((task) => h('div', {
        key: task.id,
        style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: S.borderWidth + ' solid ' + S.line },
      }, [
        h('div', { key: 't', style: { flex: '1 1 auto', minWidth: 0 } }, [
          h('div', { key: 'n', style: S.type.bodyStrong }, String(task.title || task.id)),
          h('div', { key: 'm', style: S.type.hint }, task.id + ' · ' + String((task.inputs || []).length) + ' 张输入'),
        ]),
        h(Btn, { key: 'add', tone: 'quiet', size: 'sm', disabled: busy, onClick: () => { if (props.onPick) void props.onPick(task.id) } }, busy ? '加入中…' : '加入'),
      ]))),
    msg !== '' ? h('div', { key: 'msg', style: { ...S.warnLine, marginTop: 8 } }, msg) : null,
  ])
}
