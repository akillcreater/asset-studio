/**
 * 层栈行（从 TaskDetail 抽出）：拖拽排序 / 眼睛 / 改名 / 勾选 / 行内动作。
 * 拖拽与改名状态留在组件内；保留清单与持久化动作由外层回调。
 */
import { React, h } from '../react.js'
import { mark } from '../log.js'
import { Btn, Checkbox, Field, Icon } from '../controls.js'
import { ShareInputDialog } from './ShareInputDialog.js'

export const NEED = ['Thumb', 'EyeIcon', 'api']

export function LayerStackRows(props) {
  const S = props.S
  const keeps = props.keeps || []
  const displayRows = props.displayRows || []
  const hiddenKeys = props.hiddenKeys || []
  const layerAbs = props.layerAbs || new Map()
  const layerMeta = props.layerMeta || new Map()
  const stackSelect = props.stackSelect === true
  const stackPicked = props.stackPicked || []
  const filter = props.filter || 'all'
  const Thumb = props.Thumb
  const EyeIcon = props.EyeIcon
  const bg = props.bg === 'checker' ? S.checkerSmall : S.bg
  const api = props.api
  const [assetShas, setAssetShas] = React.useState([])
  const [assetRefs, setAssetRefs] = React.useState({})
  const [moreKey, setMoreKey] = React.useState('')
  const moreRef = React.useRef(null)
  const refreshAssetShas = async () => {
    if (!api || !props.session) return
    try {
      const body = await api.post('assets', { session: props.session })
      const shas = []
      const refs = {}
      for (const asset of (body && body.assets) || []) {
        for (const row of asset.versionShas || []) if (row.sha256) refs[row.sha256] = asset.id + '@v' + row.version
        for (const sha of asset.shas || []) { if (sha) shas.push(sha); if (sha && !refs[sha]) refs[sha] = asset.id }
      }
      setAssetShas(shas)
      setAssetRefs(refs)
    } catch (error) { /* 资产列表不可用时不影响层栈 */ }
  }
  React.useEffect(() => { void refreshAssetShas() }, [props.session, props.version])
  React.useEffect(() => {
    if (!moreKey) return undefined
    const onDown = (event) => { if (moreRef.current && !moreRef.current.contains(event.target)) setMoreKey('') }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [moreKey])
  const [shareItem, setShareItem] = React.useState(null)
  const [shareTasks, setShareTasks] = React.useState([])
  const [shareBusy, setShareBusy] = React.useState(false)
  const [shareMsg, setShareMsg] = React.useState('')
  const openShare = async (item) => {
    if (!api || !props.session) return
    setShareItem(item); setShareTasks([]); setShareMsg(''); setShareBusy(true)
    try {
      const body = await api.workspace(props.session)
      setShareTasks((body && body.tasks ? body.tasks : []).filter((task) => task.id !== props.taskId))
    } catch (failure) { setShareMsg(String((failure && failure.message) || failure)) } finally { setShareBusy(false) }
  }
  const doShare = async (targetId) => {
    if (!shareItem || !api) return
    setShareBusy(true); setShareMsg('')
    try {
      const body = await api.post('input', { session: props.session, taskId: targetId, action: 'add', from: { taskId: props.taskId, resultId: shareItem.resultId, index: shareItem.index }, role: 'ref' })
      if (body && body.error) throw new Error(body.error)
      setShareMsg(body.created ? '已加入 ' + targetId + ' · ' + body.input.id : '目标已有同文件，复用 ' + body.input.id)
      if (props.onShared) props.onShared(body)
    } catch (failure) { setShareMsg(String((failure && failure.message) || failure)) } finally { setShareBusy(false) }
  }

  const [dragOrder, setDragOrder] = React.useState(-1)
  const [dragDelta, setDragDelta] = React.useState(0)
  const [dragOver, setDragOver] = React.useState(-1)
  const dragOverRef = React.useRef(-1)
  const [renamingKey, setRenamingKey] = React.useState('')
  const [renameValue, setRenameValue] = React.useState('')

  const rows = displayRows.map(({ item, order }, displayIndex) => {
    const key = item.resultId + '#' + item.index
    const abs = layerAbs.get(key)
    const sha256 = (layerMeta.get(key) || {}).sha256 || ''
    const deposited = sha256 !== '' && assetShas.includes(sha256)
    const depositedRef = deposited ? (assetRefs[sha256] || '') : ''
    const moreOpen = moreKey === key
    const on = !hiddenKeys.includes(key)
    const isTop = order === keeps.length - 1
    const isBottom = order === 0
    const lastDisplay = displayIndex === displayRows.length - 1
    const showBefore = dragOrder !== -1 && dragOver === displayIndex
    const showAfter = dragOrder !== -1 && lastDisplay && dragOver === displayRows.length
    const orderLine = showBefore
      ? h('div', { key: 'line-' + key, style: { height: 2, background: S.keepAccent, margin: '1px 0', borderRadius: 999 } })
      : null

    const rowNode = h('div', {
      key,
      'data-order': order,
      'data-display': displayIndex,
      onContextMenu: (event) => { event.preventDefault(); void openShare(item) },
    onPointerDown: (event) => {
        const el = event.target
        if (el && el.closest && el.closest('[data-probe], button, input, label')) return
        if (stackSelect) return
        if (filter !== 'all') return
        if (event.button !== 0) return
        const startOrder = order
        const startY = event.clientY
        setDragOrder(startOrder)
        setDragDelta(0)
        const onMove = (moveEvent) => {
          moveEvent.preventDefault()
          setDragDelta(moveEvent.clientY - startY)
          const rows = Array.from(document.querySelectorAll('[data-display]'))
          let slot = 0
          for (const element of rows) {
            const rect = element.getBoundingClientRect()
            if (moveEvent.clientY > rect.top + rect.height / 2) slot += 1
          }
          dragOverRef.current = slot
          setDragOver(slot)
        }
        const onUp = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          setDragOrder(-1)
          setDragDelta(0)
          setDragOver(-1)
          const slot = dragOverRef.current
          dragOverRef.current = -1
          const below = keeps.filter((row, index) => index !== startOrder).filter((row) => {
            const stackIndex = keeps.indexOf(row)
            const rowDisplay = keeps.length - 1 - stackIndex
            return rowDisplay >= slot
          }).length
          const target = slot >= 0 ? Math.max(0, Math.min(keeps.length - 1, below)) : startOrder
          mark('stack-drop', String(startOrder) + '->' + String(target))
          if (Number.isInteger(target) && target !== startOrder && props.onMove) void props.onMove(startOrder, target)
        }
        window.addEventListener('pointermove', onMove, { passive: false })
        window.addEventListener('pointerup', onUp)
      },
      title: '按住拖动可调整叠放顺序',
      style: {
        display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', minHeight: 42,
        borderRadius: S.radiusXs, cursor: 'grab',
        background: isTop ? S.keepSoft : 'transparent',
        opacity: dragOrder === order ? 0.9 : (on ? 1 : 0.45),
        userSelect: 'none',
        position: 'relative',
        zIndex: dragOrder === order ? 6 : 'auto',
        transform: dragOrder === order ? 'translateY(' + dragDelta + 'px)' : 'none',
        pointerEvents: dragOrder === order ? 'none' : 'auto',
        boxShadow: dragOrder === order ? S.elevationSoft : 'none',
      },
    }, [
      stackSelect
        ? h(Checkbox, {
          key: 'ck', S, checked: stackPicked.includes(key), 'data-probe': 'stack-check',
          onChange: () => { if (props.onTogglePick) props.onTogglePick(key) },
        })
        : h('span', { key: 'grip', style: { cursor: 'grab', display: 'inline-flex', color: S.muted } }, h(Icon, { S, name: 'grip', size: S.icon.sm })),
      h('span', {
        key: 'eye', 'data-probe': 'stack-eye', title: on ? '预览里隐藏这一层（不影响导出）' : '在预览里显示这一层',
        style: { cursor: 'pointer', display: 'inline-flex', flex: '0 0 auto' },
        onClick: (event) => {
          event.stopPropagation()
          if (props.onToggleHidden) props.onToggleHidden(key, !on)
          mark('stack-eye', key + (on ? ' off' : ' on'))
        },
      }, h(EyeIcon, { open: on, S })),
      abs ? h(Thumb, {
        key: 'th', abs, S, version: props.version || '', style: { width: 24, height: 24, flex: '0 0 24px', objectFit: 'contain', borderRadius: S.radiusXs, background: bg },
      }) : h('span', { key: 'th', style: { width: 24, flex: '0 0 24px' } }),
      renamingKey === key
        ? h(Field, {
          key: 'k', S, style: { width: 110, fontSize: S.fontXs }, value: renameValue,
          'data-probe': 'stack-rename-input',
          onChange: (event) => setRenameValue(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter') { if (props.onRename) void props.onRename(item, renameValue.trim()); setRenamingKey('') }
            if (event.key === 'Escape') setRenamingKey('')
          },
          onBlur: () => {
            if (renamingKey === key) {
              if (props.onRename) void props.onRename(item, renameValue.trim())
              setRenamingKey('')
            }
          },
        })
        : h('span', {
          key: 'k', 'data-probe': 'stack-rename',
          title: '点击改名（不参与确认 digest）',
          style: { fontFamily: S.fontCode, fontSize: S.fontXs, cursor: 'pointer', borderBottom: S.borderWidth + ' dashed ' + S.line },
          onClick: (event) => {
            event.stopPropagation()
            setRenamingKey(key)
            setRenameValue(item.name || (layerMeta.get(key) || {}).name || '')
          },
        }, item.name || (layerMeta.get(key) || {}).name || key),
      (() => {
        const meta = layerMeta.get(key) || {}
        return typeof meta.alphaMax === 'number' && meta.alphaMax < 60
          ? h('span', { key: 'empty', style: { ...S.type.hint, color: S.warn }, title: '这层 alpha 最大值 < 60，几乎全是透明的；保留它通常没有意义' }, '可能空层')
          : null
      })(),
      isTop ? h('span', { key: 'tp', style: { ...S.type.hint, color: S.muted } }, '顶') : null,
      isBottom ? h('span', { key: 'bt', style: { ...S.type.hint, color: S.muted } }, '底') : null,
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h('span', {
        key: 'l', 'data-probe': 'stack-move', title: '往底层移', style: { cursor: 'pointer', opacity: isBottom ? 0.25 : 0.7 },
        onClick: (event) => { event.stopPropagation(); if (props.onMove) void props.onMove(order, order - 1) },
        }, h(Icon, { S, name: 'left', size: S.icon.sm })),
      h('span', {
        key: 'r', 'data-probe': 'stack-move-up', title: '往顶层移', style: { cursor: 'pointer', opacity: isTop ? 0.25 : 0.7 },
        onClick: (event) => { event.stopPropagation(); if (props.onMove) void props.onMove(order, order + 1) },
        }, h(Icon, { S, name: 'right', size: S.icon.sm })),
      deposited
        ? h('span', { key: 'dep', title: '这一层的文件已在资产池', style: { ...S.type.hint, color: S.keepAccent, whiteSpace: 'nowrap' } }, '已入库' + (depositedRef ? ' · ' + depositedRef : ''))
        : h(Btn, {
          key: 'dep', 'data-probe': 'stack-deposit', tone: 'quiet', size: 'sm',
          title: '登记为工作区资产（只复制这张图，不带位置/层序）',
          onClick: (event) => {
            if (event) event.stopPropagation()
            void (async () => {
              try {
                const body = await api.post('asset', { session: props.session, action: 'register', taskId: props.taskId, resultId: item.resultId, index: item.index, role: 'ref' })
                if (body && body.error) throw new Error(body.error)
                if (props.onMessage) props.onMessage('已入库 ' + body.asset.id + (body.created ? '' : '（复用已有资产）'))
                void refreshAssetShas()
              } catch (failure) {
                if (props.onMessage) props.onMessage('入库失败：' + String((failure && failure.message) || failure))
              }
            })()
          },
        }, '入库'),
      h(Btn, {
        key: 'loc', 'data-probe': 'stack-locate', tone: 'quiet', size: 'sm',
        title: '在画布上定位这一层（写 keeps.bbox）',
        onClick: (event) => { if (event) event.stopPropagation(); if (props.onPosition) props.onPosition(item) },
      }, '定位'),
      h('div', { key: 'more', ref: moreOpen ? moreRef : null, style: { position: 'relative', flex: '0 0 auto' } }, [
        h(Btn, {
          key: 'more-btn', tone: 'quiet', size: 'sm', 'data-probe': 'stack-more', title: '更多层动作',
          onClick: (event) => { if (event) event.stopPropagation(); setMoreKey(moreOpen ? '' : key) },
        }, '更多'),
        moreOpen ? h('div', {
          key: 'menu',
          style: {
            position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 30,
            minWidth: 120, padding: S.space4, display: 'flex', flexDirection: 'column', gap: S.space4,
            background: S.float, border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm,
            boxShadow: S.elevationPanel,
          },
          onClick: (event) => event.stopPropagation(),
        }, [
          h(Btn, {
            key: 'ag', 'data-probe': 'stack-handoff', tone: 'quiet', size: 'sm', style: { justifyContent: 'flex-start', width: '100%' },
            title: '复制交接引用（这一层的定位 + sha）；在聊天里接着写需求',
            onClick: (event) => { if (event) event.stopPropagation(); if (props.onCopyHandoff) props.onCopyHandoff(item); setMoreKey('') },
          }, '引用'),
          h(Btn, {
            key: 'rm', 'data-probe': 'stack-remove', tone: 'quiet', size: 'sm', style: { justifyContent: 'flex-start', width: '100%' },
            title: '只移出保留清单，层文件仍在历史里',
            onClick: (event) => { if (event) event.stopPropagation(); if (props.onRemove) props.onRemove(item); setMoreKey('') },
          }, '移出'),
        ]) : null,
      ]),
    ].filter(Boolean))

    return [
      orderLine,
      rowNode,
      showAfter ? h('div', { key: 'line-end-' + key, style: { height: 2, background: S.keepAccent, margin: '1px 0', borderRadius: 999 } }) : null,
    ].filter(Boolean)
  })
  return rows.concat([h(ShareInputDialog, { key: 'share-input', S, open: shareItem !== null, tasks: shareTasks, busy: shareBusy, msg: shareMsg, onPick: doShare, onClose: () => setShareItem(null) })])
}
