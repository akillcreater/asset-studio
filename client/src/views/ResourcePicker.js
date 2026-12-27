/**
 * 资源选择弹窗（从 app.js 抽出）。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal } from '../controls.js'
import { mark, ROUTE } from '../log.js'
import { getDirectoryPicker } from '../dir-picker.js'

export const NEED = ['api']

function PickCell(props) {
  const S = props.S
  const url = props.abs && props.api && props.api.image ? props.api.image(props.abs, '') : ''
  return h(Btn, {
    type: 'button',
    tone: 'quiet', size: 'sm', className: 'dshas-resource-pickcell',
    style: {
      display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: S.radiusSm,
      border: '0.5px solid ' + S.line2, background: S.card, color: S.text,
      font: 'inherit', minWidth: 0, overflow: 'hidden',
      '--resource-pick-bg': S.card, '--resource-pick-border': S.line2, '--resource-pick-fg': S.text,
      '--resource-pick-active-bg': S.keepSoft, '--resource-pick-active-border': S.keepAccent,
    },
    selected: props.active === true,
    onClick: () => props.onPick(props.abs),
  }, [
    props.kind === 'audio'
      ? h('div', { key: 'audio-mark', style: { width: '100%', height: 76, display: 'grid', placeItems: 'center', borderRadius: S.radiusSm, background: S.card, color: S.accent, fontSize: 30 } }, '♪')
      : props.kind === 'font'
        ? h('div', { key: 'font-mark', style: { width: '100%', height: 76, display: 'grid', placeItems: 'center', borderRadius: S.radiusSm, background: S.card, color: S.accent, ...S.type.sectionTitle } }, 'Aa')
        : h('img', { key: 'img', src: url, alt: props.name || '', style: { width: '100%', height: 76, objectFit: 'contain', borderRadius: S.radiusSm, background: S.checkerSmall } }),
    h('span', {
      key: 'nm', title: props.name || '',
      style: { ...S.type.hint, color: 'inherit', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    }, props.name || ''),
  ])
}

export function ResourcePicker(props) {
  const api = props.api
  const S = props.S
  const open = props.open === true
  const [dir, setDir] = React.useState('')
  const [files, setFiles] = React.useState([])
  const [recent, setRecent] = React.useState([])
  const [pending, setPending] = React.useState([])
  const [manual, setManual] = React.useState('')
  const [dragActive, setDragActive] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const [error, setError] = React.useState('')
  const taskId = String(props.taskId || '')
  const audio = props.kind === 'audio'
  const font = props.kind === 'font'
  const EXT_RE = audio ? /\.(wav|mp3|m4a|aac|ogg|flac|webm)$/i : font ? /\.(ttf|otf)$/i : /\.(png|jpe?g|webp|bmp)$/i
  const MEDIA_TYPE_RE = audio ? /^audio\// : font ? /^font\// : /^image\//
  const kindName = font ? '字体' : audio ? '音频' : '图片'
  const countUnit = audio ? '个' : '张'

  React.useEffect(() => {
    if (!open) return undefined
    setPending([])
    setManual('')
    setError('')
    setMessage('')
    let live = true
    if (audio || font) setRecent([])
    else {
      void (async () => {
        try {
          const query = ROUTE + '?op=recent' + (props.session ? '&session=' + encodeURIComponent(props.session) : '')
          const body = await fetch(query, { cache: 'no-store' }).then((response) => response.json())
          if (live) setRecent(body.files || [])
        } catch (failure) { /* 最近列表失败不影响选图 */ }
      })()
    }
    return () => { live = false }
  }, [open, audio, font])

  if (!open) return null

  const addPending = (abs, name) => {
    const path = String(abs || '').trim()
    if (path === '') return
    setPending((prev) => (prev.some((item) => item.abs === path) ? prev : prev.concat([{ abs: path, name: String(name || path.split(/[\\/]/).pop() || path) }])))
    setError('')
  }
  const removePending = (abs) => setPending((prev) => prev.filter((item) => item.abs !== abs))

  /** 从拖拽事件里取绝对路径：资源管理器会给 text/uri-list（file:///D:/x.png）。 */
  const pathsFromDrop = (event) => {
    const dt = event.dataTransfer
    if (!dt) return []
    const raw = dt.getData('text/uri-list') || dt.getData('text/plain') || ''
    const paths = []
    for (const line of String(raw).split(/\r?\n/)) {
      const text = line.trim()
      if (text === '' || text.startsWith('#')) continue
      let path = text
      if (text.startsWith('file://')) {
        try { path = decodeURIComponent(new URL(text).pathname) } catch (failure) { path = decodeURIComponent(text.replace('file://', '')) }
        if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1)
      }
      if (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith('/')) {
        if (EXT_RE.test(path)) paths.push(path)
      }
    }
    return paths
  }

  /** 拿不到绝对路径时：读字节传到工作区 refs/，再把返回的相对路径当候选。 */
  const uploadDroppedFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((file) => MEDIA_TYPE_RE.test(String(file.type || '')) || EXT_RE.test(String(file.name || '')))
    if (files.length === 0) return []
    const saved = []
    for (const file of files) {
      try {
        const rawDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || ''))
          reader.onerror = () => reject(new Error('读取文件失败：' + file.name))
          reader.readAsDataURL(file)
        })
        const dataUrl = font && !/^data:font\//.test(rawDataUrl)
          ? rawDataUrl.replace(/^data:[^;]+/, 'data:font/' + (/\.otf$/i.test(String(file.name || '')) ? 'otf' : 'ttf')) : rawDataUrl
        const body = await api.post('upload', { session: props.session, taskId: taskId || 'misc', name: file.name || (font ? 'upload.ttf' : audio ? 'upload.wav' : 'upload.png'), dataUrl })
        if (body && body.error) throw new Error(body.error)
        saved.push({ abs: String(body.abs || ''), rel: String(body.path || ''), name: file.name || body.path })
      } catch (failure) {
        setError(String((failure && failure.message) || failure))
      }
    }
    return saved
  }

  const onDrop = async (event) => {
    event.preventDefault()
    setDragActive(false)
    const dt = event.dataTransfer
    const types = dt ? Array.from(dt.types || []).join(',') : ''
    const fileCount = dt && dt.files ? dt.files.length : 0
    const paths = pathsFromDrop(event)
    mark('picker-drop', 'types=' + types + ' files=' + fileCount + ' paths=' + paths.length)
    if (paths.length > 0) {
      for (const path of paths) addPending(path)
      setMessage('已加入 ' + paths.length + ' ' + countUnit + '待添加')
      return
    }
    // Electron 里拖入常常拿不到路径（text/uri-list 为空、File.path 已被移除）→ 读字节上传
    if (fileCount > 0) {
      setBusy(true)
      try {
        const saved = await uploadDroppedFiles(dt.files)
        for (const item of saved) addPending(item.abs, item.name)
        if (saved.length > 0) setMessage('已上传 ' + saved.length + ' ' + countUnit + '到工作区 refs/，等待添加')
        else setError('拖入的文件不是' + kindName + '，或上传失败')
      } finally { setBusy(false) }
      return
    }
    setError('没认出' + kindName + '路径：请从资源管理器拖入' + (font ? ' .ttf/.otf' : audio ? ' .wav/.mp3/.m4a/.ogg/.flac' : ' .png/.jpg/.webp/.bmp') + '，或点右上角「选目录…」')
  }

  const loadDir = async (target) => {
    setBusy(true)
    setError('')
    try {
      const body = await fetch(ROUTE + '?op=ls&dir=' + encodeURIComponent(target) + (audio ? '&kind=audio' : font ? '&kind=font' : ''), { cache: 'no-store' }).then((response) => response.json())
      if (body.error) throw new Error(body.error)
      setDir(body.dir)
      setFiles(body.files || [])
      setMessage(body.dir + ' · ' + (body.files || []).length + ' ' + countUnit + kindName)
      mark('picker-ls', body.dir + ' :: ' + (body.files || []).length)
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  const pickDir = async () => {
    if (getDirectoryPicker() === null) {
      setMessage('当前环境没有原生目录选择器，可直接在下面粘路径')
      return
    }
    try {
      const picked = await getDirectoryPicker()()
      if (picked) await loadDir(picked)
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    }
  }

  /** 交给智能体：复制一条可直接执行的命令（含 taskId / path）。 */
  const copyForAgent = (abs) => {
    const lines = []
    if (audio) lines.push('请把音频导入资产池：asset_import path=' + abs)
    else if (font) lines.push('请把字体导入资产池：asset_import path=' + abs + ' status=approved')
    else if (taskId) lines.push('task_input add taskId=' + taskId + ' path=' + abs)
    else lines.push('用这张图作参考：' + abs)
    if (taskId && !audio && !font) lines.push('（加入后用返回的 in-x）task_run taskId=' + taskId + ' inputId=<in-x>')
    const text = lines.join('\n')
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) void navigator.clipboard.writeText(text)
      setMessage('已复制命令：' + lines[0])
    } catch (failure) {
      setMessage(text)
    }
  }

  /** 加入层栈：复制成一个新轮次（op=import），随后可在层栈里勾选/定位/导出。 */
  const importToStack = async (abs) => {
    if (!taskId) { setError('这个入口没有任务上下文，无法加入层栈'); return }
    try {
      const body = await api.post('import-layer', { session: props.session, taskId, path: abs, name: '', place: props.importCenter === true ? 'center' : 'origin' })
      if (body && body.error) { setError(body.error); return }
      setMessage('已导入轮次 ' + body.resultId + '：可在层栈里勾选')
      refreshBus.emit()
    } catch (failure) {
      setError(String((failure && failure.message) || failure))
    }
  }

  const list = files.length > 0 ? files : recent
  const listTitle = files.length > 0
    ? '目录里的' + kindName + '（' + files.length + '）'
        : audio ? '已选目录里的音频' : font ? '已选目录里的字体' : '最近参考图文件（' + recent.length + '）'
  const cells = list.slice(0, 60).map((file) => h(PickCell, {
    key: file.abs, api, abs: file.abs, name: file.name || file.abs, S, kind: audio ? 'audio' : font ? 'font' : 'image',
    active: pending.some((item) => item.abs === file.abs),
    onPick: (abs) => addPending(abs, file.name),
  }))

  const dropZone = h('div', {
    key: 'drop',
    onDragOver: (event) => { event.preventDefault(); setDragActive(true) },
    onDragLeave: () => setDragActive(false),
    onDrop,
    style: {
      ...S.type.body,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
      padding: '18px 12px', borderRadius: S.radiusSm, cursor: 'copy', textAlign: 'center',
      border: '1px dashed ' + (dragActive ? S.accent : S.line3),
      background: dragActive ? S.keepSoft : S.card,
      color: dragActive ? S.keepAccent : S.muted,
    },
  }, [
    h('span', { key: 't', style: { ...S.type.bodyStrong, color: dragActive ? S.keepAccent : S.text } }, font ? '把字体拖到这里（可多个）' : audio ? '把音频拖到这里（可多个）' : '把图片拖到这里（可多张）'),
    h('span', { key: 'h', style: S.type.hint }, font ? '从资源管理器拖入 .ttf / .otf，或点右上角「选目录…」、下面粘路径' : audio ? '从资源管理器拖入 .wav / .mp3 / .m4a / .ogg / .flac，或点右上角「选目录…」、下面粘路径' : '从资源管理器拖入 .png / .jpg / .webp，或点右上角「选目录…」、下面粘路径'),
  ])

  const pendingRow = pending.length === 0 ? null : h('div', {
    key: 'pending',
    style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 10 },
  }, [
    h('span', { key: 'l', style: S.type.bodyStrong }, '待添加（' + pending.length + '）'),
    ...pending.map((item, index) => h('span', {
      key: 'p' + index,
      style: {
        ...S.type.label,
        display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 6px', borderRadius: 999,
        background: S.keepSoft, color: S.keepAccent, border: S.borderWidth + ' solid ' + S.keepAccent,
        maxWidth: 220,
      },
    }, [
      h('span', { key: 'n', title: item.abs, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, item.name),
      h('span', { key: 'x', role: 'button', title: '移除', style: { cursor: 'pointer', padding: '0 2px' }, onClick: (event) => { event.stopPropagation(); removePending(item.abs) } }, '×'),
    ])),
  ])

  const pathRow = h('div', { key: 'p', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 } }, [
    h(Field, {
      key: 'm', style: { flex: '1 1 auto' }, placeholder: font ? '直接粘 TTF/OTF 绝对路径（回车加入待添加）' : audio ? '直接粘音频绝对路径（回车加入待添加）' : '直接粘图片绝对路径（回车加入待添加）',
      value: manual,
      onChange: (event) => setManual(event.target.value),
      onKeyDown: (event) => { if (event.key === 'Enter' && manual.trim() !== '') { addPending(manual.trim()); setManual('') } },
    }),
    h(Btn, {
      key: 'add', tone: 'quiet', size: 'sm', disabled: manual.trim() === '',
      onClick: () => { addPending(manual.trim()); setManual('') },
    }, '加入待添加'),
    h(Btn, {
      key: 'l', tone: 'quiet', size: 'sm', disabled: manual.trim() === '',
      onClick: () => { void loadDir(manual.trim().replace(/[\\/][^\\/]*$/, '')) },
    }, '看这个目录'),
  ])

  const listHead = h('div', { key: 'lh', style: { ...S.type.hint, margin: '14px 0 0' } }, listTitle + (message !== '' ? ' · ' + message : ''))
  const grid = h('div', {
    key: 'g',
    className: 'dshas-scroll',
    style: { ...S.scrollBox, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(132px,1fr))', alignContent: 'start', alignItems: 'start', gap: 10, marginTop: 8, maxHeight: '34vh' },
  }, cells.length > 0 ? cells : [h('div', { key: 'empty', style: S.type.hint }, font ? '这个目录里没有字体' : audio ? '这个目录里没有音频' : '这个目录里没有图片，或还没有最近记录')])

  const actionRow = pending.length === 0 ? null : h('div', {
    key: 'acts',
    style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingTop: 8, borderTop: S.borderWidth + ' solid ' + S.line2 },
  }, [
    h('span', { key: 'l', style: S.type.hint }, font ? '对最后一个：' : audio ? '对最后一个：' : '对最后一张：'),
    h(Btn, { key: 'ag', tone: 'quiet', size: 'sm', onClick: () => copyForAgent(pending[pending.length - 1].abs) }, '交给智能体'),
    taskId ? h(Btn, { key: 'im', tone: 'quiet', size: 'sm', onClick: () => { void importToStack(pending[pending.length - 1].abs) } }, '加入层栈') : null,
  ].filter(Boolean))

  const total = pending.length
  const footer = [
    h('span', { key: 's', style: { ...S.type.hint, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
      total > 0 ? '已选 ' + total + ' ' + countUnit : '（还没选）'),
    h(Btn, {
      key: 'ok', tone: 'primary', size: 'md', disabled: total === 0,
      onClick: () => {
        if (typeof props.onAdd === 'function') props.onAdd(pending.map((item) => item.abs))
        else props.onPick(pending[0].abs)
      },
    }, total > 1 ? '添加 ' + total + ' ' + countUnit : (typeof props.onAdd === 'function' ? '添加' : (props.confirmLabel || (audio || font ? '用这个' : '用这张')))),
  ]

  const children = [dropZone, pathRow]
  if (pendingRow) children.push(pendingRow)
  children.push(listHead, grid)
  if (actionRow) children.push(actionRow)
  if (error !== '') children.push(h('div', { key: 'err', style: S.error }, error))
  if (props.hint) children.push(h('div', { key: 'hint', style: S.type.hint }, props.hint))
  return h(Modal, {
    open: true, S, size: 'wide', title: props.title || '添加素材', onClose: props.onClose,
    headerExtra: h(Btn, { tone: 'quiet', size: 'sm', disabled: busy, onClick: () => { void pickDir() } }, '选目录…'),
    footer,
  }, children)
}
