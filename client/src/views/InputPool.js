/**
 * 输入池：素材行 + 导入居中 + 添加。
 * 行内保留「加入层栈」+「更多」；其余动作收进菜单。
 */
import { React, h } from '../react.js'
import { Btn, Checkbox } from '../controls.js'

export const NEED = ['Thumb']

export function InputPool(props) {
  const S = props.S
  const t = props.t
  const Thumb = props.Thumb
  const inputs = (props.inputs || []).filter((item) => !item.removedAt)
  const defaultInputId = inputs.length ? inputs[inputs.length - 1].id : ''
  const dirty = props.dirty || []
  const canRemove = inputs.length > 1
  const [moreId, setMoreId] = React.useState('')
  const moreRef = React.useRef(null)

  React.useEffect(() => {
    if (!moreId) return undefined
    const onDown = (event) => {
      if (moreRef.current && !moreRef.current.contains(event.target)) setMoreId('')
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [moreId])

  const menuButton = (key, label, probe, title, onClick) => h(Btn, {
    key, variant: 'mini', 'data-probe': probe, title,
    style: { justifyContent: 'flex-start', width: '100%' },
    onClick: () => { if (onClick) onClick() },
  }, label)

  const row = (item) => {
    const itemDirty = dirty.indexOf(String(item.path || '')) >= 0
    const open = moreId === item.id
    const close = () => setMoreId('')
    return h('div', {
      key: item.id,
      style: { display: 'flex', gap: 8, alignItems: 'center', padding: '4px 0', borderTop: S.borderWidth + ' solid ' + S.line },
    }, [
      h(Thumb, {
        key: 't', abs: item.abs, S, version: props.version || '',
        style: { width: 40, height: 40, flex: '0 0 40px', objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall },
        onZoom: () => { if (props.onZoom) props.onZoom(item) },
      }),
      h('div', { key: 'i', style: { minWidth: 0, flex: '1 1 auto' } }, [
        h('div', {
          key: 'n',
          style: { fontSize: S.fontSm, color: itemDirty || item.assetStatus === 'deprecated' ? S.warn : S.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        }, (item.name || item.path) + (itemDirty ? ' · 未提交' : '')),
        h('div', { key: 'r', style: S.hint },
          (item.assetStatus === 'deprecated' ? '已弃用 · 引用保留 · ' : '') + item.id + (item.assetId ? ' · ' + item.assetId + '@v' + item.assetVersion : '') + ' · ' + item.role + (item.supersededBy ? ' · 已换版' : '') + ' · ' + String(item.sha256 || '').slice(0, 8)
          + (item.id === defaultInputId ? ' · 默认拆这张' : '')),
      ]),
      h(Btn, {
        key: 'imp', variant: 'mini', 'data-probe': 'input-import', title: '把这张图复制成一个新轮次（op=import），可在层栈里勾选/导出',
        onClick: () => { if (props.onImport) props.onImport(item) },
      }, '加入层栈'),
      h('div', {
        key: 'more', style: { position: 'relative', flex: '0 0 auto' },
        ref: open ? moreRef : null,
      }, [
        h(Btn, {
          key: 'more-btn', variant: 'mini', 'data-probe': 'input-more',
          title: '更多输入动作',
          onClick: (event) => { if (event) event.stopPropagation(); setMoreId(open ? '' : item.id) },
        }, '更多'),
        open ? h('div', {
          key: 'menu',
          style: {
            position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 30,
            minWidth: 132, padding: S.space4, display: 'flex', flexDirection: 'column', gap: S.space4,
            background: S.float, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
            boxShadow: S.elevationPanel,
          },
          onClick: (event) => event.stopPropagation(),
        }, [
          menuButton('ag', '智能体', 'input-agent', '复制交接引用（输入池 in-x + 需求行）', () => {
            if (props.onCopy) props.onCopy('[asset-studio] ' + props.taskId + '/' + item.id + ' · 输入池 · ' + (item.name || item.path) + '\n需求：', item.id)
            close()
          }),
          menuButton('ed', '编辑', 'input-open', '用外部编辑器打开这张', () => { if (props.onOpenWith) props.onOpenWith(item.abs, 'editor'); close() }),
          menuButton('fd', '文件夹', 'input-folder', '在文件夹中定位', () => { if (props.onOpenWith) props.onOpenWith(item.abs, 'folder'); close() }),
          itemDirty ? menuButton('up', '更新', 'input-update', '提交这张文件的改动（外部编辑后）', () => { if (props.onUpdate) props.onUpdate(item); close() }) : null,
          canRemove ? menuButton('rm', '移除', 'input-remove', '只移出输入池，文件保留', () => { if (props.onRemove) props.onRemove(item); close() }) : null,
        ].filter(Boolean)) : null,
      ]),
    ].filter(Boolean))
  }

  const header = h('div', { key: 'ih', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 } }, [
    h('span', { key: 't', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, '输入池 · ' + inputs.length + ' 张'),
    h('span', { key: 'h', style: S.hint }, '拆层时用 inputId 指定用哪张'),
    h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
    h('label', {
      key: 'center',
      style: { display: 'flex', alignItems: 'center', gap: 4, fontSize: S.fontSm, color: S.text },
      title: '导入层默认落在 (0,0)；勾选后放在画布中央（只是初值，之后可拖）',
    }, [
      h(Checkbox, { key: 'c', S, checked: props.importCenter === true, onChange: () => { if (props.onToggleImportCenter) props.onToggleImportCenter() }, 'data-probe': 'input-center' }),
      h('span', { key: 't' }, '导入居中'),
    ]),
    h(Btn, { key: 'add', variant: 'mini', title: '从资产池选择输入；也可从文件导入', 'data-probe': 'input-add', onClick: () => { if (props.onAdd) props.onAdd() } }, '添加资产…'),
  ])

  const rows = inputs.length ? inputs.map(row) : [h('div', { key: 'none', style: S.hint }, t('noRef'))]
  return h('div', null, [header].concat(rows).concat([
    props.message !== '' ? h('div', { key: 'm', style: { ...S.hint, marginTop: 4 } }, props.message) : null,
  ].filter(Boolean)))
}
