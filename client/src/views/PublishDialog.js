/**
 * 导出到目录弹窗（从 TaskDetail 抽出）：目录 / zip 名 / 预览开关 / 结果。
 * 记住目录由外层 onSavedDir 处理；发布后的刷新由 onPublished 处理。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox, Field, Modal } from '../controls.js'

export const NEED = ['api']

export function PublishDialog(props) {
  const S = props.S
  const api = props.api
  const [dir, setDir] = React.useState('')
  const [name, setName] = React.useState('')
  const [preview, setPreview] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [result, setResult] = React.useState(null)

  React.useEffect(() => {
    if (props.open !== true) return
    setDir(props.initialDir || '')
    setName('')
    setPreview(false)
    setMsg('')
    setResult(null)
  // 只在打开时初始化；initialDir 随详情刷新变化时不要把正在填的表单/结果清掉
  }, [props.open])

  const submit = async () => {
    const target = dir.trim()
    if (target === '') { setMsg('先填目标目录'); return }
    try {
      const body = await api.post('publish', {
        session: props.session,
        taskId: props.taskId,
        dir: target,
        name: name.trim(),
        exportId: props.exportId,
        includePreview: preview,
      })
      if (body && body.error) throw new Error(body.error)
      if (props.onSavedDir) props.onSavedDir(target)
      setResult(body)
      setMsg('已发布：' + body.zip + '（' + body.files + ' 个文件 · ' + Math.round(body.bytes / 1024) + ' KB）')
      if (props.onPublished) props.onPublished(body)
    } catch (failure) {
      setMsg(String((failure && failure.message) || failure))
    }
  }

  return h(Modal, {
    S,
    open: props.open === true,
    size: 'standard',
    title: '导出 zip 到目录',
    onClose: props.onClose,
    footer: [
      h('span', { key: 's', style: { ...S.type.hint, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
        msg !== '' ? msg : '导出包会打成一个 zip，写到你指定的目录'),
          h(Btn, { key: 'ok', tone: 'primary', size: 'md', disabled: dir.trim() === '', onClick: () => { void submit() } }, '导出'),
    ],
  }, [
    h('div', { key: 'd', style: { display: 'flex', flexDirection: 'column', gap: 6 } }, [
      h('span', { key: 'l', style: S.type.label }, '目标目录（绝对路径）'),
      h(Field, { key: 'f', value: dir, placeholder: '目标目录的绝对路径（例如导出盘下的某个文件夹）', onChange: (event) => setDir(event.target.value) }),
      h('span', { key: 'l2', style: S.type.label }, 'zip 名（可留空）'),
      h(Field, {
        key: 'f2', value: name,
        placeholder: props.taskId + '-' + (props.exportId || 'latest'),
        onChange: (event) => setName(event.target.value),
      }),
      h('label', { key: 'pv', style: { ...S.type.body, display: 'flex', alignItems: 'center', gap: 6 } }, [
        h(Checkbox, { key: 'c', S, checked: preview, onChange: () => setPreview(!preview) }),
        h('span', { key: 't' }, '把预览图也打进 zip（默认不带）'),
      ]),
    ]),
    result
      ? h('div', { key: 'r', style: { ...S.type.hint, marginTop: 8, wordBreak: 'break-all' } }, [
        h('div', { key: 'p' }, 'zip：' + result.zip),
        h('div', { key: 'h' }, 'sha256：' + result.sha256),
        h('div', { key: 'a', style: S.actions }, [
          h(Btn, { key: 'o', tone: 'quiet', size: 'sm', onClick: () => { void api.post('osopen', { path: result.zip, mode: 'folder' }) } }, '打开文件夹'),
          h(Btn, {
            key: 'c2', tone: 'quiet', size: 'sm',
            onClick: () => {
              if (props.onCopy) props.onCopy('[asset-studio] 发布 ' + props.taskId + '：' + result.zip + ' · sha256 ' + result.sha256)
            },
          }, '复制发布说明'),
        ]),
      ])
      : null,
  ])
}
