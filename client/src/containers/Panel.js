/**
 * 工作台面板容器：任务列表、任务详情、流程弹窗和面板级弹窗编排。
 * 具体任务渲染由 TaskDetail 容器负责；这里只保留面板壳。
 */
import { React, h } from '../react.js'
import { BUILD } from '../version.js'
import { PANEL_CSS } from '../styles.gen.js'
import { EN, t, fill } from '../i18n.js'
import { V, R, MIXED, TOKENS, makeStyles, getStyles } from '../tokens.js'
import { ROUTE, TRACE, mark } from '../log.js'
import { setDirectoryPicker, getDirectoryPicker } from '../dir-picker.js'
import { useGitState, gitSignature, startGitState, refreshGitState } from '../git-state.js'
import { useTaskData } from '../task/useTaskData.js'
import { useTaskUi } from '../task/useTaskUi.js'
import { useTaskFlow } from '../task/useTaskFlow.js'
import { debug, info, warn } from '../trace.js'
import { PreviewToolbar } from '../views/PreviewToolbar.js'
import { NewTaskDialog } from '../views/NewTaskDialog.js'
import { ExportSection } from '../views/ExportSection.js'
import { DeliverSection } from '../views/DeliverSection.js'
import { InputPool } from '../views/InputPool.js'
import { PositionModal } from '../views/PositionModal.js'
import { StackPreview } from '../views/StackPreview.js'
import { LayerStackRows } from '../views/LayerStackRows.js'
import { Lightbox } from '../views/Lightbox.js'
import { AssetLibrary } from '../views/AssetLibrary.js'
import { FlowBoard } from '../views/FlowBoard.js'
import { TaskSearchPanel, taskMatchesSearch, taskSearchActiveCount } from '../views/TaskSearchPanel.js'
import { TaskBulkBar } from '../views/TaskBulkBar.js'
import { TaskCard } from '../views/TaskCard.js'
import { ProjectBoard } from '../views/ProjectBoard.js'
import { VirtualList } from '../views/VirtualList.js'
import { TaskHeader } from '../views/TaskHeader.js'
import { StackToolbar } from '../views/StackToolbar.js'
import { CanvasDialog } from '../views/CanvasDialog.js'
import { EnvModal } from '../views/EnvModal.js'
import { TextViewer } from '../views/TextViewer.js'
import { DeliverModal } from '../views/DeliverModal.js'
import { DeriveDialog } from '../views/DeriveDialog.js'
import { PublishDialog } from '../views/PublishDialog.js'
import { FlowModal, flowNodes, flowDetailRows } from '../views/FlowModal.js'
import { ResourcePicker } from '../views/ResourcePicker.js'
import { HistoryCardHeader } from '../views/HistoryCardHeader.js'
import { StackView } from '../views/StackView.js'
import { ReviewView } from '../views/ReviewView.js'
import { Field, useStoredSize, Modal, Select, fmtTime, Icon, useModality, Btn, Tip, Segmented, Checkbox, Spinner, TabStrip, DisclosureButton } from '../controls.js'

export function createPanel(deps) {
  const { api, Thumb, Boundary, dotColor, TaskDetail } = deps
  function Panel(props) {
    const S = React.useMemo(() => makeStyles(), [])
    const session = props && props.sessionId ? String(props.sessionId) : ''
    const [data, setData] = React.useState(null)
    const [taskFilter, setTaskFilter] = React.useState('active')
    const [searchOpen, setSearchOpen] = React.useState(false)
    const [searchQuery, setSearchQuery] = React.useState('')
    const [searchKind, setSearchKind] = React.useState('all')
    const [searchProgress, setSearchProgress] = React.useState('all')
    const [bulkMode, setBulkMode] = React.useState(false)
    const [selectedTaskIds, setSelectedTaskIds] = React.useState([])
    const [bulkNotice, setBulkNotice] = React.useState('')
    const [error, setError] = React.useState('')
    const [openTask, setOpenTask] = React.useState('')
    const [pathInput, setPathInput] = React.useState('')
    const [busy, setBusy] = React.useState('')
    const [newTitle, setNewTitle] = React.useState('')
    const [newPath, setNewPath] = React.useState('')
    const [newKind, setNewKind] = React.useState('layer-stack')
    const [spriteAssetId, setSpriteAssetId] = React.useState('')
    const [spriteAssets, setSpriteAssets] = React.useState([])
    const [pickedFiles, setPickedFiles] = React.useState([])
    const [busyNew, setBusyNew] = React.useState(false)
    const [newMsg, setNewMsg] = React.useState('')
    const [newPickerOpen, setNewPickerOpen] = React.useState(false)
  const [newOpen, setNewOpen] = React.useState(false)
  const [newCanvasMode, setNewCanvasMode] = React.useState('auto')
    const [newCanvasW, setNewCanvasW] = React.useState('1024')
    const [newCanvasH, setNewCanvasH] = React.useState('1024')
    const [newSceneFps, setNewSceneFps] = React.useState('24')
    const [newSceneSeconds, setNewSceneSeconds] = React.useState('5')
    const [env, setEnv] = React.useState(null)
    const [templates, setTemplates] = React.useState([])
    const [templateId, setTemplateId] = React.useState('')
    const [deliverableTypes, setDeliverableTypes] = React.useState([])
    const [editorOpen, setEditorOpen] = React.useState(false)
    const [envOpen, setEnvOpen] = React.useState(false)
    const [editorPath, setEditorPath] = React.useState('')
    const [editorArgs, setEditorArgs] = React.useState('{file}')
    const [editorMsg, setEditorMsg] = React.useState('')
    const [editorChoices, setEditorChoices] = React.useState([])
    const git = useGitState()
    const flow = useTaskFlow({ api, session, onOpenTask: setOpenTask })

    const load = React.useCallback(async () => {
      if (session === '') { setError('no-session'); return }
      try {
        const body = await api.workspace(session)
        if (body.error && !body.workspace) throw new Error(body.error)
        setData(body)
        setError('')
        mark('workspace-ok', (body.workspace ? body.workspace.name : 'none') + ' :: ' + (body.tasks || []).length + ' tasks')
      } catch (failure) {
        mark('workspace-fail', failure)
        setError(String((failure && failure.message) || failure))
      }
    }, [session])

    React.useEffect(() => { void load() }, [load])
    React.useEffect(() => { setSearchOpen(false); setSearchQuery(''); setSearchKind('all'); setSearchProgress('all'); setBulkMode(false); setSelectedTaskIds([]); setBulkNotice('') }, [session])
    const filterKey = [taskFilter, searchQuery, searchKind, searchProgress].join('\u0001')
    const filterKeyRef = React.useRef(filterKey)
    React.useEffect(() => {
      if (filterKeyRef.current === filterKey) return
      filterKeyRef.current = filterKey
      if (selectedTaskIds.length > 0) setBulkNotice('筛选条件已变化，已清空之前已选的 ' + selectedTaskIds.length + ' 项')
      setSelectedTaskIds([])
    }, [filterKey])
    React.useEffect(() => {
      if (!data || !Array.isArray(data.tasks)) return
      const liveIds = new Set(data.tasks.map((task) => task.id))
      setSelectedTaskIds((previous) => { const next = previous.filter((id) => liveIds.has(id)); return next.length === previous.length ? previous : next })
    }, [data])

    const loadSpriteAssets = React.useCallback(async () => {
      if (session === '') return
      try {
        const body = await api.post('assets', { session, assetType: 'sprite' })
        if (body && body.error) throw new Error(body.error)
        setSpriteAssets(Array.isArray(body && body.assets) ? body.assets : [])
      } catch (failure) {
        mark('sprite-assets-fail', failure)
        setSpriteAssets([])
      }
    }, [api, session])

    React.useEffect(() => {
      const timer = setInterval(() => {
        if (document.visibilityState !== 'visible') return
        if (busy !== '' || busyNew) return
        void load()
      }, 5000)
      return () => clearInterval(timer)
    }, [load, busy, busyNew])

    React.useEffect(() => startGitState({ session, route: ROUTE }), [session])

    // 面板把 git 的 porcelain 行解析成相对路径，供任务/文件级标记使用
    const dirtyPaths = git && Array.isArray(git.files) ? git.files.map((file) => file.path) : []
    const dirty = git ? { count: git.count, files: git.files } : null

    const commitDirty = async () => {
      try {
        const body = await api.post('commit', { session, message: 'manual: 外部编辑后提交' })
        mark('commit-dirty', body.message || '')
    refreshGitState()
    await load()
  } catch (failure) {
    mark('commit-dirty-fail', String((failure && failure.message) || failure))
    refreshGitState()
  }
    }

    const loadEditor = React.useCallback(async () => {
      try {
        const body = await api.editor()
        if (body.error) throw new Error(body.error)
        setEditorPath(body.editorPath || '')
        setEditorArgs(body.editorArgs || '{file}')
          setEditorMsg('')
      } catch (failure) { setEditorMsg(String((failure && failure.message) || failure)) }
    }, [])

    const loadEditorChoices = async () => {
      try {
        const response = await fetch(ROUTE + '?op=editors', { cache: 'no-store' })
        const body = await response.json()
        setEditorChoices(body.editors || [])
      } catch (failure) { setEditorChoices([]) }
    }

    const saveEditor = async () => {
      try {
        const body = await api.post('editor', { editorPath, editorArgs })
        if (body.error) throw new Error(body.error)
        setEditorMsg('已保存')
        mark('editor-save', editorPath)
      } catch (failure) { setEditorMsg(String((failure && failure.message) || failure)) }
    }

    const loadEnv = React.useCallback(async () => {
      try {
        // 带上 session：doctor 要靠它找到当前工作区，否则路线一律显示“未登记”
        const body = await fetch(ROUTE + '?op=doctor&session=' + encodeURIComponent(session), { cache: 'no-store' }).then((response) => response.json())
        setEnv(body)
        mark('doctor', String(body.level || 'unknown'))
      } catch (failure) {
        mark('doctor-fail', failure)
      }
    }, [])

    React.useEffect(() => { void loadEnv() }, [loadEnv])

    // 滚动探针：样式标签在不在、容器到底滚不滚（写进 client.log 供排查）
    React.useEffect(() => {
      if (TRACE !== true) return undefined
      const timer = setTimeout(() => {
        try {
          const tag = document.querySelector('style[data-dsh]')
          const nodes = document.querySelectorAll('.dshas-scroll')
          const rootEl = document.querySelector('[data-ls-root]')
          const hostEl = rootEl === null ? null : rootEl.parentElement
          const lines = ['styleTag=' + (tag ? 'yes' : 'no') + ' containers=' + nodes.length, 'root=' + (rootEl === null ? '?' : rootEl.clientHeight) + '/' + (rootEl === null ? '?' : String(rootEl.style.height || '(no inline)')), 'host=' + (hostEl === null ? '?' : hostEl.clientHeight), 'innerH=' + window.innerHeight, 'top=' + (rootEl === null ? '?' : Math.round(rootEl.getBoundingClientRect().top))]
          for (let i = 0; i < Math.min(nodes.length, 3); i += 1) {
            const node = nodes[i]
            lines.push('#' + i + ' ' + node.clientHeight + '/' + node.scrollHeight + ' ov=' + getComputedStyle(node).overflowY)
          }
          mark('scroll-probe', lines.join(' | '))
        } catch (error) { mark('scroll-probe-fail', error) }
      }, 700)
      return () => clearTimeout(timer)
    }, [])

    // 实测：字段/下拉的**有效高度**（不是样式表里写的值），用来核对 calc 是否真的生效
    React.useEffect(() => {
      if (TRACE !== true) return undefined
      const timer = setTimeout(() => {
        try {
          const fields = document.querySelectorAll('[data-ls-field]')
          if (fields.length > 0) {
            const rect = fields[0].getBoundingClientRect()
            mark('field-h', Math.round(rect.height) + 'px (n=' + fields.length + ')')
          }
        } catch (error) { /* 量不到就算了 */ }
      }, 400)
      return () => clearTimeout(timer)
    }, [openTask, newPickerOpen])

    React.useEffect(() => {
      let live = true
      void (async () => {
        try {
          const body = await fetch(ROUTE + '?op=templates', { cache: 'no-store' }).then((response) => response.json())
          if (!live) return
          setTemplates(body.templates || [])
          if (templateId === '' && body.defaultTemplate) setTemplateId(body.defaultTemplate)
        } catch (failure) { mark('templates-fail', failure) }
      })()
      return () => { live = false }
    }, [])

    React.useEffect(() => {
      let live = true
      void (async () => {
        try {
          const body = await fetch(ROUTE + '?op=deliverabletypes', { cache: 'no-store' }).then((response) => response.json())
          if (!live) return
          setDeliverableTypes(Array.isArray(body.types) ? body.types : [])
        } catch (failure) {
          mark('deliverable-types-fail', failure)
          if (live) setDeliverableTypes([])
        }
      })()
      return () => { live = false }
    }, [])

    const doOpen = async () => {
      if (pathInput.trim() === '') return
      setBusy('open')
      try {
        const body = await api.post('open', { session, dir: pathInput.trim(), note: '面板填路径' })
        if (body.error) throw new Error(body.error)
        setPathInput('')
        await load()
      } catch (failure) { setError(String((failure && failure.message) || failure)) } finally { setBusy('') }
    }

    const doCreate = async () => {
      setBusy('create')
      try {
        const body = await api.post('create', { session, name: pathInput.trim() || undefined })
        if (body.error) throw new Error(body.error)
        setPathInput('')
        await load()
      } catch (failure) { setError(String((failure && failure.message) || failure)) } finally { setBusy('') }
    }

    const doSwitch = async (dir) => {
      setBusy('open')
      try {
        const body = await api.post('open', { session, dir, note: '面板登记册切换' })
        if (body.error) throw new Error(body.error)
        await load()
      } catch (failure) { setError(String((failure && failure.message) || failure)) } finally { setBusy('') }
    }

    const doPickOpen = async () => {
      if (getDirectoryPicker() === null) return
      setBusy('pick')
      setError('')
      try {
        const dir = await getDirectoryPicker()()
        if (!dir) return
        const body = await api.post('open', { session, dir, note: '面板选目录打开' })
        if (body.error) throw new Error('这个目录还不是工作区（缺清单）。要把它变成工作区，用「新建/接管…」。')
        await load()
      } catch (failure) {
        mark('pick-open-fail', failure)
        setError(String((failure && failure.message) || failure))
      } finally { setBusy('') }
    }

    const doPickCreate = async () => {
      if (getDirectoryPicker() === null) return
      setBusy('pick')
      setError('')
      try {
        const dir = await getDirectoryPicker()()
        if (!dir) return
        // 空目录 → 新建；已有内容 → 接管（只登记，不搬文件）
        let body = await api.post('create', { session, dir, name: dir.split(/[\\/]/).filter(Boolean).pop() })
        if (body.error) {
          body = await api.post('adopt', { session, dir })
        }
        if (body.error) throw new Error(body.error)
        await load()
      } catch (failure) {
        mark('pick-create-fail', failure)
        setError(String((failure && failure.message) || failure))
      } finally { setBusy('') }
    }

    const doPick = async () => {
      if (typeof getDirectoryPicker() !== 'function') return
      try {
        const dir = await getDirectoryPicker()()
        if (!dir) return
        const response = await fetch(ROUTE + '?op=ls&dir=' + encodeURIComponent(dir), { cache: 'no-store' })
        const listed = await response.json()
        if (listed.error) throw new Error(listed.error)
        const files = listed.files || []
        setPickedFiles(files)
        setNewPath(files.length > 0 ? files[0].abs : '')
        setNewMsg('已选目录：' + dir + '（' + files.length + ' 张图）')
        mark('pickdir-ls', dir + ' :: ' + files.length)
      } catch (failure) {
        mark('pickdir-ls-fail', failure)
        setNewMsg(String((failure && failure.message) || failure))
      }
    }

    const openNewTask = () => {
      setNewMsg('')
      setNewTitle('')
      setNewPath('')
      setNewKind('layer-stack')
      setSpriteAssetId('')
      setNewCanvasMode('auto')
      setNewSceneFps('24')
      setNewSceneSeconds('5')
      setNewOpen(true)
      void loadSpriteAssets()
    }

    const openNewSpriteTask = (asset) => {
      if (!asset) return
      setNewMsg('')
      setNewTitle('精灵动画 · ' + String(asset.alias || asset.name || asset.id))
      setNewPath('')
      setNewKind('sprite')
      setSpriteAssetId(String(asset.id))
      setNewOpen(true)
      void loadSpriteAssets()
    }

    const importSpriteForNewTask = async () => {
      if (getDirectoryPicker() === null) {
      setNewMsg('当前环境没有系统目录选择器；可让智能体导入规范精灵包')
        return
      }
      try {
        const dir = await getDirectoryPicker()()
        if (!dir) return
        setBusyNew(true)
        setNewMsg('')
        const body = await api.post('asset', { session, action: 'importsprite', path: dir })
        if (body && body.error) throw new Error(body.error)
        await loadSpriteAssets()
        setNewKind('sprite')
        setSpriteAssetId(String(body.asset.id))
        if (newTitle.trim() === '') setNewTitle('精灵动画 · ' + String(body.asset.alias || body.asset.name || body.asset.id))
      setNewMsg(body.created ? '已导入精灵 ' + body.asset.id : (body.versionCreated ? '已追加精灵版本 ' + body.asset.id + ' · 第 ' + body.version.version + ' 版' : '同内容已是精灵 ' + body.asset.id))
        await load()
      } catch (failure) {
        setNewMsg(String((failure && failure.message) || failure))
      } finally { setBusyNew(false) }
    }

    const doCreateTask = async () => {
      if (newTitle.trim() === '') return
      let canvas
      if (newCanvasMode === 'custom') {
        const w = Number(newCanvasW); const h = Number(newCanvasH)
        if (!Number.isFinite(w) || !Number.isFinite(h) || w < 16 || h < 16 || w > 8192 || h > 8192) {
          setNewMsg('画布宽高要是 16–8192 的整数')
          return
        }
        canvas = { w: Math.round(w), h: Math.round(h) }
      } else if (newCanvasMode !== 'auto') {
        canvas = { w: Number(newCanvasMode), h: Number(newCanvasMode) }
      }
      if (newKind === 'sprite') {
        if (!spriteAssetId) { setNewMsg('请先选择一个精灵资产'); return }
        setBusyNew(true)
        setNewMsg('')
        try {
          const body = await api.post('task-create', { session, title: newTitle.trim(), deliverableKind: 'sprite', spriteAssetId })
          if (body && body.error) throw new Error(body.error)
          setNewMsg('已创建 ' + body.taskId)
          setNewTitle('')
          setSpriteAssetId('')
          setNewKind('layer-stack')
          setNewOpen(false)
          mark('task-create-ok', body.taskId)
          await load()
          setOpenTask(body.taskId)
        } catch (failure) {
          mark('task-create-fail', failure)
          setNewMsg(String((failure && failure.message) || failure))
        } finally { setBusyNew(false) }
        return
      }
      if (newKind === 'scene') {
        const fps = Number(newSceneFps)
        const seconds = Number(newSceneSeconds)
    if (!Number.isFinite(fps) || fps < 1 || fps > 120) { setNewMsg('场景帧率要是 1–120 的整数'); return }
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 100000 / fps) { setNewMsg('场景时长要是正数秒（最多 100000 帧）'); return }
        setBusyNew(true)
        setNewMsg('')
        try {
          const body = await api.post('task-create', { session, title: newTitle.trim(), deliverableKind: 'scene', canvas, sceneFps: Math.round(fps), sceneDurationFrames: Math.max(1, Math.round(seconds * fps)) })
          if (body.error) throw new Error(body.error)
          setNewMsg('已创建 ' + body.taskId)
          setNewTitle('')
          setNewOpen(false)
          mark('task-create-ok', body.taskId)
          await load()
          setOpenTask(body.taskId)
        } catch (failure) {
          mark('task-create-fail', failure)
          setNewMsg(String((failure && failure.message) || failure))
        } finally { setBusyNew(false) }
        return
      }
      if (newKind === 'audio') {
        setBusyNew(true)
        setNewMsg('')
        try {
          const body = await api.post('task-create', { session, title: newTitle.trim(), deliverableKind: 'audio' })
          if (body.error) throw new Error(body.error)
          setNewMsg('已创建 ' + body.taskId)
          setNewTitle('')
          setNewOpen(false)
          mark('task-create-ok', body.taskId)
          await load()
          setOpenTask(body.taskId)
        } catch (failure) {
          mark('task-create-fail', failure)
          setNewMsg(String((failure && failure.message) || failure))
        } finally { setBusyNew(false) }
        return
      }
      setBusyNew(true)
      setNewMsg('')
      try {
        const body = await api.post('task-create', { session, title: newTitle.trim(), referencePath: newPath || undefined, template: templateId || undefined, canvas, deliverableKind: newKind === 'layer-stack' ? undefined : newKind })
        if (body.error) throw new Error(body.error)
        setNewMsg('已创建 ' + body.taskId + (body.reference ? ' · ' + body.reference.path : '（未挂参考图）') + (body.commit ? ' · ' + body.commit : ''))
        setNewTitle('')
        setNewPath('')
        setNewOpen(false) // 创建成功后关闭弹窗（失败保持打开，能看到错误）
        mark('task-create-ok', body.taskId)
        await load()
      } catch (failure) {
        mark('task-create-fail', failure)
        setNewMsg(String((failure && failure.message) || failure))
      } finally { setBusyNew(false) }
    }

    const envLevel = env ? String(env.level || 'unknown') : 'unknown'
    const envColor = envLevel === 'ready' ? S.ok : envLevel === 'degraded' ? S.warn : envLevel === 'missing' ? S.danger : S.muted
const envText = envLevel === 'ready' ? '环境就绪' : envLevel === 'degraded' ? '环境待就绪' : envLevel === 'missing' ? '环境缺失' : '环境…'
    const envTitle = env && env.checks
      ? (env.checks.filter((item) => item.level !== 'ok').map((item) => item.title + '：' + item.detail).join('\n') || env.summary || '')
      : '还没自检'
    const head = h('div', { style: S.container.header }, [
      h('span', { key: 't', style: { ...S.type.pageTitle, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('title')),
      h('span', {
        key: 'env', title: envTitle, role: 'status', 'aria-label': '环境状态：' + envText,
        style: { ...S.type.label, padding: '0 6px', borderRadius: 999, border: S.borderWidth + ' solid ' + envColor, color: envColor, flex: '0 0 auto' },
      }, envText),
      h(Btn, {
        key: 'new', type: 'button', tone: 'primary', size: 'md',
        'data-probe': 'new-task-open', onClick: openNewTask,
      }, busyNew ? '创建中…' : '新建任务…'),
      h(Btn, { key: 'chk', type: 'button', tone: 'quiet', size: 'sm', 'data-probe': 'env-check', onClick: () => { setEnvOpen(true); void loadEnv() } }, '体检'),
      h(Btn, { key: 'set', type: 'button', tone: 'quiet', size: 'sm', onClick: () => { setEditorOpen(true); void loadEditor(); void loadEditorChoices() } }, '设置'),
      h(Btn, { key: 'r', type: 'button', tone: 'quiet', size: 'sm', onClick: () => { void load() } }, t('refresh')),
    ])

    if (error === 'no-session') {
      return h('div', { style: S.root }, [head, h('div', { key: 'm', style: S.empty }, t('noSession'))])
    }
    if (data === null) {
      return h('div', { style: S.root }, [head, h('div', { key: 'm', style: S.empty }, error !== '' ? fill(t('failed'), { message: error }) : t('loading'))])
    }

    const workspace = data.workspace
    const tasks = data.tasks || []
    const searchState = { query: searchQuery, kind: searchKind, progress: searchProgress }
    const searchActive = taskSearchActiveCount(searchState)
    const visibleTasks = tasks.filter((task) => (taskFilter === 'all' ? true : (taskFilter === 'archived' ? task.archived === true : task.archived !== true)))
      .filter((task) => taskMatchesSearch(task, searchState))
    const selectedSet = new Set(selectedTaskIds)
    const selectedTasks = visibleTasks.filter((task) => selectedSet.has(task.id))
    const selectedCount = selectedTasks.length
    const archiveEligible = selectedTasks.filter((task) => task.archived !== true).length
    const restoreEligible = selectedCount - archiveEligible
    const allSelected = visibleTasks.length > 0 && selectedCount === visibleTasks.length
    const someSelected = selectedCount > 0 && !allSelected
    const toggleTaskSelection = (taskId) => { setBulkNotice(''); setSelectedTaskIds((previous) => previous.includes(taskId) ? previous.filter((id) => id !== taskId) : previous.concat([taskId])) }
    const setAllVisible = (on) => { setBulkNotice(''); setSelectedTaskIds(on ? visibleTasks.map((task) => task.id) : []) }
    const applyBulkArchive = async (archived) => {
      try {
        setBulkNotice('')
        const ids = selectedTasks.filter((task) => archived ? task.archived !== true : task.archived === true).map((task) => task.id)
        if (ids.length === 0) return { text: '没有可' + (archived ? '归档' : '恢复') + '的任务' }
        const resp = await api.post('taskarchive', { session, taskIds: ids, archived })
        if (resp && resp.error) throw new Error(resp.error)
        if (!resp || !Array.isArray(resp.results)) throw new Error('批量归档没有返回逐项结果')
        const failed = resp.results.filter((item) => !item.ok)
        setSelectedTaskIds(failed.map((item) => item.taskId))
        await load()
        let text = (archived ? '已归档 ' : '已恢复 ') + String(resp.changed || 0) + ' 个'
        if (resp.unchanged) text += ' · 跳过 ' + resp.unchanged + ' 个'
        if (resp.failed) text += ' · 失败 ' + resp.failed + ' 个：' + failed.slice(0, 2).map((item) => item.taskId + ' ' + String(item.error || '')).join('；')
        return { text }
      } catch (failure) {
        mark('task-bulk-fail', failure)
        return { text: '批量' + (archived ? '归档' : '恢复') + '失败：' + String((failure && failure.message) || failure) }
      }
    }

    const registry = (data.registry || []).filter((entry) => !workspace || entry.path !== workspace.path)

    const barChildren = [h('span', { key: 'l', style: S.type.label }, t('workspace') + '：')]
    if (registry.length > 0) {
      const options = [{ value: '', label: t('recent') }]
      for (const entry of registry) options.push({ value: entry.path, label: entry.name || entry.path, description: entry.path })
      barChildren.push(h(Select, {
        key: 'sel', style: { maxWidth: 220, flex: '0 0 auto' }, options, value: '', popupMinWidth: 360, popupMaxWidth: 520,
        placeholder: t('recent'),
        onChange: (value) => { if (value !== '') void doSwitch(value) },
      }))
    }
    barChildren.push(h('span', {
      key: 'cur',
      title: workspace ? workspace.path : '',
      style: { ...S.type.body, flex: '1 1 200px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    }, workspace ? workspace.name : '（未选择工作区）'))
    if (getDirectoryPicker() === null) {
      barChildren.push(h(Field, {
        key: 'path', style: { flex: '1 1 160px' }, placeholder: t('pathPlaceholder'),
        value: pathInput, onChange: (event) => setPathInput(event.target.value),
      }))
      barChildren.push(h(Btn, { key: 'open', type: 'button', tone: 'quiet', size: 'sm', disabled: busy !== '', onClick: () => { void doOpen() } }, t('open')))
      barChildren.push(h(Btn, { key: 'create', type: 'button', tone: 'quiet', size: 'sm', disabled: busy !== '', onClick: () => { void doCreate() } }, t('create')))
    } else {
      barChildren.push(h(Btn, {
        key: 'sw', type: 'button', tone: 'quiet', size: 'sm', disabled: busy !== '',
        onClick: () => { void doPickOpen() },
      }, '切换目录…'))
      barChildren.push(h(Btn, {
        key: 'cr', type: 'button', tone: 'quiet', size: 'sm', disabled: busy !== '',
        onClick: () => { void doPickCreate() },
      }, '新建/接管…'))
    }
    const bar = h('div', { style: S.bar }, barChildren)

    const setterLabel = workspace ? (workspace.setBy === 'agent' ? '智能体' : workspace.setBy === 'user' ? '用户' : String(workspace.setBy)) : ''
    const metaText = workspace
      ? workspace.path + ' · 版本号 ' + workspace.revision + ' · Git ' + (workspace.git && workspace.git.enabled ? '已启用' : '未启用') + ' · 由' + setterLabel + '切换'
      : t('noWorkspace')
    const dirtyNote = dirty && dirty.count > 0
      ? h('span', {
        key: 'dirty',
        title: (dirty.files || []).map((file) => (file && file.path) || file).join('\n'),
        style: { ...S.type.bodyStrong, color: S.warn },
      }, '未提交 ' + dirty.count + ' 个文件')
      : null
    const meta = h('div', { style: S.meta }, [
      h('span', { key: 't' }, metaText),
      newMsg !== '' ? h('span', { key: 'new-msg', style: S.type.hint }, newMsg) : null,
      dirtyNote,
      dirty && dirty.count > 0
        ? h(Btn, {
        key: 'cm', tone: 'quiet', size: 'sm',
        title: '把这 ' + dirty.count + ' 个文件一起提交（含外部编辑器改动）',
        onClick: () => { void commitDirty() },
      }, '提交全部')
        : null,
    ])

    let body
    const archivedCount = tasks.filter((task) => task.archived === true).length
    const statusTabs = [
      { value: 'all', label: '全部 ' + tasks.length, probe: 'task-filter-all' },
      { value: 'active', label: '未归档 ' + (tasks.length - archivedCount), probe: 'task-filter-active' },
      { value: 'archived', label: '已归档 ' + archivedCount, probe: 'task-filter-archived' },
    ]
    const filterBar = h('div', { key: 'task-filter', style: { ...S.actions, marginBottom: 8, flexWrap: 'wrap', flex: '0 0 auto' } }, [
      h(TabStrip, { key: 'status-tabs', S, label: '任务状态', options: statusTabs, value: taskFilter, onChange: setTaskFilter }),
      h(DisclosureButton, { key: 'search', S, open: searchOpen, 'aria-controls': 'task-search-panel', 'data-probe': 'task-search-toggle', onClick: () => setSearchOpen(!searchOpen) }, searchActive > 0 ? '检索 · ' + searchActive : '检索'),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'bulk', tone: 'quiet', size: 'sm', selected: bulkMode, title: '进入任务多选模式', 'data-probe': 'task-bulk-toggle', onClick: () => { setBulkNotice(''); setBulkMode(!bulkMode); setSelectedTaskIds([]) } }, [
        h(Icon, { key: 'i', S, name: 'check-square', size: S.icon.sm }),
        h('span', { key: 't' }, '批量选择'),
      ]),
      h('span', { key: 'entry-sep', 'aria-hidden': 'true', style: { width: 1, height: 16, background: S.line2, margin: '0 2px' } }),
      h(FlowBoard, { key: 'flow-board', S, api, session, disabled: busy !== '', onOpenTask: (nextTaskId) => setOpenTask(nextTaskId) }),
      h(AssetLibrary, { key: 'lib', S, api, session, taskId: openTask, Thumb, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId), onNewSpriteTask: openNewSpriteTask }),
    ])
    if (tasks.length === 0) {
      body = h('div', { className: 'dshas-scroll', style: S.body }, [
        h(ProjectBoard, { key: 'project-board', S, board: data && data.projectBoard, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId) }),
        h('div', { key: 'empty', style: S.empty }, workspace ? t('noTasks') : t('noWorkspace')),
      ])
    } else {
      const taskNode = (task) => h(TaskCard, {
        key: task.id, S, task, selected: openTask === task.id, dirtyPaths, dotColor,
        selectMode: bulkMode, bulkSelected: selectedSet.has(task.id), onToggleSelect: toggleTaskSelection,
        onOpen: () => setOpenTask(task.id),
        onFlow: (row) => { void flow.openFlow(row.id) },
        onArchive: async (row) => {
          const body = await api.post('taskarchive', { session, taskId: row.id, archived: row.archived !== true })
          if (body && body.error) setError(body.error)
          else await load()
        },
      })
      const openTaskObj = tasks.find((item) => item.id === openTask) || null
      if (openTaskObj) {
        const back = h('div', { style: { ...S.bar, gap: 8 } }, [
          h(Btn, { key: 'back', tone: 'quiet', size: 'sm', 'data-probe': 'task-back', onClick: () => setOpenTask('') }, [
            h(Icon, { key: 'i', S, name: 'left', size: S.icon.sm }),
            h('span', { key: 't' }, '任务列表'),
          ]),
        ])
        body = h('div', { className: 'dshas-scroll', style: S.body }, [
          back,
          h(Boundary, { key: 'detail', where: 'task ' + openTask, S },
            h(TaskDetail, { key: 'd', session, taskId: openTask, S, dirty: dirtyPaths, config: data && data.config, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId), onChanged: () => { void load() } })),
        ])
      } else {
        const bulkBar = bulkMode ? h(TaskBulkBar, {
          key: 'task-bulk-bar', S, embedded: searchOpen, notice: bulkNotice,
          visibleCount: visibleTasks.length, selectedCount, allSelected, indeterminate: someSelected,
          archiveEligible, restoreEligible, onToggleAll: setAllVisible, onApply: applyBulkArchive,
          onCancel: () => { setBulkMode(false); setSelectedTaskIds([]); setBulkNotice('') },
        }) : null
        const taskListBody = visibleTasks.length
          ? h(VirtualList, {
              key: 'task-virtual-list', S, items: visibleTasks, overscan: 6, resetKey: JSON.stringify([taskFilter, searchQuery, searchKind, searchProgress]),
              rowHeight: (task) => (task.archived === true && String(task.archivedReason || '').trim() !== '' ? 84 : 56),
              className: 'dshas-scroll', style: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto' },
              listName: 'task', renderItem: (task) => taskNode(task),
            })
          : h('div', { key: 'none', style: { ...S.empty, flex: '0 0 auto' } }, searchActive > 0 ? '没有匹配的任务，调整条件或点「清空条件」' : '没有匹配的任务')
        body = h('div', { style: { ...S.body, overflow: 'hidden' } }, [
          h(ProjectBoard, { key: 'project-board', S, board: data && data.projectBoard, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId) }),
          filterBar,
          h(TaskSearchPanel, {
            key: 'task-search-panel', S, open: searchOpen, query: searchQuery, kind: searchKind, progress: searchProgress,
            count: visibleTasks.length, total: tasks.length,
            onQuery: setSearchQuery, onKind: setSearchKind, onProgress: setSearchProgress,
            onClear: () => { setSearchQuery(''); setSearchKind('all'); setSearchProgress('all') },
            onClose: () => setSearchOpen(false),
            footer: searchOpen ? bulkBar : null,
          }),
          !searchOpen ? bulkBar : null,
          taskListBody,
        ])
      }
    }

    const errorBar = error !== '' && error !== 'no-session'
      ? h('div', { key: 'err', style: { ...S.error, margin: '0 12px 8px' } }, fill(t('failed'), { message: error }))
      : null
    const picker = h(ResourcePicker, {
      key: 'picker', open: newPickerOpen, S, session, api, title: '选参考图',
      onClose: () => setNewPickerOpen(false),
      onPick: (abs) => { setNewPickerOpen(false); setNewPath(abs); setNewMsg('已选：' + abs) },
    })
    const newTaskModal = h(NewTaskDialog, {
    key: 'new-task-modal', S,
    open: newOpen, busy: busyNew, message: newMsg,
    title: newTitle, path: newPath,
    canvasMode: newCanvasMode, canvasW: newCanvasW, canvasH: newCanvasH,
    templates, templateId, pickedFiles,
    api, session, spriteAssets, spriteAssetId: spriteAssetId, deliverableKind: newKind,
    sceneFps: newSceneFps, sceneSeconds: newSceneSeconds,
    deliverableTypes,
    onClose: () => setNewOpen(false),
    onCreate: () => { void doCreateTask() },
    onTitle: setNewTitle,
    onPath: setNewPath,
    onCanvasMode: setNewCanvasMode,
    onCanvasW: setNewCanvasW,
    onCanvasH: setNewCanvasH,
    onSceneFps: setNewSceneFps,
    onSceneSeconds: setNewSceneSeconds,
    onTemplate: setTemplateId,
    onSelectPicked: setNewPath,
    onOpenPicker: () => setNewPickerOpen(true),
    onKind: (kind) => { setNewKind(kind); setNewMsg('') },
    onSpriteAsset: (assetId) => {
      setSpriteAssetId(String(assetId || ''))
      const picked = spriteAssets.find((row) => row.id === assetId)
      if (picked && newTitle.trim() === '') setNewTitle('精灵动画 · ' + String(picked.alias || picked.name || picked.id))
    },
    onImportSprite: () => { void importSpriteForNewTask() },
    onSpriteCapabilityImported: async () => { await loadSpriteAssets() },
  })

  const envModal = h(EnvModal, {
      key: 'env-modal', S, open: envOpen, env, onRefresh: () => { void loadEnv() }, onClose: () => setEnvOpen(false),
    })

    const editorModal = h(Modal, {
      open: editorOpen, S, size: 'detail', title: '打开方式', onClose: () => setEditorOpen(false),
      footer: [
        h(Btn, { key: 'save', tone: 'primary', size: 'md', 'data-probe': 'editor-save', onClick: () => { void saveEditor() } }, '保存'),
        ],
    }, [
      h('div', { key: 'tip', style: S.type.hint }, '打开图层时用什么程序。默认交给系统；也可以指定编辑器，参数模板里的 {file} 会替换成文件路径。'),
      (() => {
        const useSystem = editorPath.trim() === ''
        const items = [
          { key: 'sys', label: '系统默认', detail: '交给操作系统的关联程序', active: useSystem, onClick: () => { setEditorPath(''); setEditorArgs('{file}') } },
          ...editorChoices.map((item) => ({
            key: item.path,
            label: item.name,
            detail: item.path,
            active: editorPath === item.path,
            onClick: () => { setEditorPath(item.path); setEditorArgs(item.args || '{file}') },
          })),
        ]
        return h('div', { key: 'list', style: { marginTop: 8 } }, items.map((item) => h('div', {
          key: item.key,
          'data-probe': 'editor-option',
          onClick: item.onClick,
          style: {
            display: 'flex', gap: 8, alignItems: 'baseline', padding: '6px 8px', marginBottom: 4,
            borderRadius: S.radiusSm, cursor: 'pointer',
            border: S.borderWidth + ' solid ' + (item.active ? S.accent : S.line2),
            background: item.active ? S.keepSoft : 'transparent',
          },
        }, [
          h('span', { key: 'dot', style: { display: 'inline-flex', color: item.active ? S.accent : S.muted, flex: '0 0 auto' } }, item.active
            ? h('svg', { width: 12, height: 12, viewBox: '0 0 12 12' }, h('circle', { cx: 6, cy: 6, r: 4, fill: 'currentColor' }))
            : h('svg', { width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }, h('circle', { cx: 6, cy: 6, r: 4 }))),
          h('span', { key: 'l', style: item.active ? { ...S.type.bodyStrong, flex: '0 0 auto' } : { ...S.type.body, flex: '0 0 auto' } }, item.label),
          h('span', { key: 'd', style: { ...S.type.hint, wordBreak: 'break-all' } }, item.detail),
        ])))
      })(),
      h('div', { key: 'custom', style: { ...S.actions, marginTop: 8 } }, [
        h('span', { key: 'l1', style: { ...S.type.label, flex: '0 0 auto' } }, '自定义'),
        h(Field, { key: 'i1', style: { flex: '1 1 260px' }, placeholder: '编辑器 exe 的绝对路径（留空 = 系统默认）', value: editorPath, onChange: (event) => setEditorPath(event.target.value) }),
      ]),
      h('div', { key: 'a', style: S.actions }, [
        h('span', { key: 'l2', style: { ...S.type.label, flex: '0 0 auto' } }, '参数'),
        h(Field, { key: 'i2', style: { flex: '1 1 260px' }, placeholder: '{file}', value: editorArgs, onChange: (event) => setEditorArgs(event.target.value) }),
      ]),
      editorMsg !== '' ? h('div', { key: 'm', style: { ...S.type.hint, marginTop: 6 } }, editorMsg) : null,
    ])

    const flowModal = h(FlowModal, {
      key: 'flow', S, open: flow.flowOpen !== '', task: flow.flowTask,
      onClose: flow.closeFlow,
      onJump: flow.jumpToStage,
    })
    const guardedBody = h(Boundary, { key: 'body-wrap', where: 'panel-body', S }, body)
    const guardedFlow = h(Boundary, { key: 'flow-wrap', where: 'flow-modal', S }, flowModal)
    return h('div', { 'data-ls-root': '', style: S.root }, [head, bar, meta, errorBar, guardedBody, picker, newTaskModal, envModal, editorModal, guardedFlow])
  }

  return Panel
}
