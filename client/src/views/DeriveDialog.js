/**
 * 再生成弹窗（从 TaskDetail 抽出）：clean 参数 / 提示词 / seed / 提交。
 * 只负责弹窗与请求；结果消息、刷新由外层 onDone 处理。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal } from '../controls.js'

export const NEED = ['api']

export function DeriveDialog(props) {
  const S = props.S
  const api = props.api
  const target = props.target
  const [prompt, setPrompt] = React.useState('')
  const [seed, setSeed] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  const targetKey = target ? target.resultId + '#' + target.index : ''
  React.useEffect(() => {
    if (targetKey === '') return
    setPrompt('')
    setSeed('')
    setError('')
  }, [targetKey])

  const submit = async () => {
    if (!target || busy) return
    setBusy(true)
    setError('')
    try {
      const body = await api.post('derive', {
        session: props.session,
        taskId: props.taskId,
        resultId: target.resultId,
        index: target.index,
        op: 'clean',
        prompt,
        seed: seed === '' ? undefined : Number(seed),
      })
      if (body.error) throw new Error(body.error)
      if (props.onDone) props.onDone(body.resultId)
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally {
      setBusy(false)
    }
  }

  return h(Modal, {
    S,
    open: Boolean(target),
    size: 'standard',
    title: target ? ('再生成 · ' + target.resultId + '#' + target.index) : '再生成',
    onClose: props.onClose,
    footer: [
      h(Btn, { key: 'go', variant: 'primary', disabled: busy, onClick: () => { void submit() } }, busy ? '生成中…' : '生成（clean）'),
        ],
  }, [
    h('div', { key: 'tip', style: { ...S.hint, marginBottom: 10, lineHeight: 1.6 } },
      '用这层的 alpha 当 mask，交给工作区脚本补出“没有主体”的底。脚本由配置 layerOpScript 决定（未配置用内置 stub）。'),
    h('div', { key: 'pblock', style: { marginBottom: 10 } }, [
      h('div', { key: 'l', style: { ...S.hint, color: S.text, marginBottom: 4 } }, '提示词'),
      h(Field, {
        key: 'i', as: 'textarea', rows: 4, value: prompt,
        placeholder: '例如：干净室内背景，无角色；保持地面纹理与光照方向一致',
        'data-probe': 'derive-prompt',
        onChange: (event) => setPrompt(event.target.value),
        style: { width: '100%', resize: 'vertical', minHeight: 78, fontSize: S.fontSm, lineHeight: 1.6 },
      }),
    ]),
    h('div', { key: 'sblock' }, [
      h('div', { key: 'l', style: { ...S.hint, color: S.text, marginBottom: 4 } }, 'seed（可空，便于复现）'),
      h(Field, {
        S, value: seed, placeholder: '42', inputMode: 'numeric',
        style: { maxWidth: 160 },
        onChange: (event) => setSeed(event.target.value.replace(/[^0-9]/g, '')),
      }),
    ]),
    error !== '' ? h('div', { key: 'err', style: { ...S.hint, color: S.danger, marginTop: 8 } }, error) : null,
  ])
}
