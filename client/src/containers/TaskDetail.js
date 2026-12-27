/**
 * 任务详情容器：状态、布局和子组件编排。
 * 操作函数走 taskActions；状态 hook 走 task/useTaskData + useTaskUi。
 */
import { React, h } from '../react.js'
import { EN, t, fill } from '../i18n.js'
import { ROUTE, TRACE, mark } from '../log.js'
import { useGitState, gitSignature, startGitState, refreshGitState } from '../git-state.js'
import { useTaskData } from '../task/useTaskData.js'
import { useTaskUi } from '../task/useTaskUi.js'
import { createTaskActions } from '../task/taskActions.js'
import { debug, info, warn } from '../trace.js'
import { ExportSection } from '../views/ExportSection.js'
import { DeliverSection } from '../views/DeliverSection.js'
import { InputPool } from '../views/InputPool.js'
import { PositionModal } from '../views/PositionModal.js'
import { Lightbox } from '../views/Lightbox.js'
import { TaskHeader } from '../views/TaskHeader.js'
import { StageSection } from '../views/StageSection.js'
import { HandoffDialog } from '../views/HandoffDialog.js'
import { ReferenceHistory } from '../views/ReferenceHistory.js'
import { TaskStackSection } from '../views/TaskStackSection.js'
import { SpriteTaskView } from '../views/SpriteTaskView.js'
import { SceneTaskView } from '../views/SceneTaskView.js'
import { AudioTaskView } from '../views/AudioTaskView.js'
import { TaskJobsPanel } from './TaskJobsPanel.js'
import { CanvasDialog } from '../views/CanvasDialog.js'
import { TextViewer } from '../views/TextViewer.js'
import { DeliverModal } from '../views/DeliverModal.js'
import { DeriveDialog } from '../views/DeriveDialog.js'
import { PublishDialog } from '../views/PublishDialog.js'
import { ExportDirControl, ExportDirHistory } from '../views/ExportDirControl.js'
import { ResourcePicker } from '../views/ResourcePicker.js'
import { InputAssetPicker } from '../views/InputAssetPicker.js'
import { HistoryCardHeader } from '../views/HistoryCardHeader.js'
import { StackView } from '../views/StackView.js'
import { ReviewView } from '../views/ReviewView.js'
import { Field, useStoredSize, Modal, Select, fmtTime, Icon, useModality, Btn, Tip, Segmented, Checkbox, DisclosureButton, Spinner } from '../controls.js'

const KIND_LABELS = { input: '输入', generate: '生成', layers: '拆层', script: '脚本段', export: '导出', deliver: '交付' }

export function createTaskDetail(deps) {
  const { api, refreshBus, EyeIcon, copyText, displayRowText, listCardStyle, stageRow, dotColor } = deps
  const Thumb = deps.Thumb
  function TaskDetail(props) {
    const S = props.S
    const session = props.session
    const taskId = props.taskId
                    const [deliverOpen, setDeliverOpen] = React.useState(false)
    const [deliverExportId, setDeliverExportId] = React.useState('')
    const [publishOpen, setPublishOpen] = React.useState(false)
              const [viewerPath, setViewerPath] = React.useState('')
                        const [positionTarget, setPositionTarget] = React.useState(null)
    const [positionOpen, setPositionOpen] = React.useState(false)
                          const [auditData, setAuditData] = React.useState(null)
    const [auditBusy, setAuditBusy] = React.useState(false)
const [canvasOpen, setCanvasOpen] = React.useState(false)
    const [handoffOpen, setHandoffOpen] = React.useState(false)
                                                          const [chipDrag, setChipDrag] = React.useState(-1)
    const [chipOver, setChipOver] = React.useState(-1)
    const chipOverRef = React.useRef(-1)
        const [deriveTarget, setDeriveTarget] = React.useState(null)
                const stackCache = React.useRef({ key: '', url: '' })
            // 缩略图缓存破局：git 快照（head/revision/dirty 文件）+ 层 sha/mtime/size
    const git = useGitState()
    const gitSig = gitSignature(git)
    const dirtyPaths = git && Array.isArray(git.files) ? git.files.map((file) => file.path) : []
    const data = useTaskData({ session, taskId, api, refreshBus, dirtyPaths })
const { detail, detailWs, refFile, keeps, setKeeps, error, setError, message, setMessage, exporting, setExporting, revisionTick, bumpRevision, load, runTick } = data
const ui = useTaskUi()
const { openSections, setOpenSections, capsOpen, setCapsOpen, openLayerId, setOpenLayerId, openExportId, setOpenExportId, compareMode, setCompareMode, compareWide, compareRef, stackSelect, setStackSelect, stackFilter, setStackFilter, stackPicked, setStackPicked, hiddenKeys, setHiddenKeys, formatPng, setFormatPng, formatAtlas, setFormatAtlas, importCenter, setImportCenter, copyMsg, setCopyMsg, refMsg, setRefMsg } = ui
const [imageTick, setImageTick] = React.useState(0)
const [stackBg, setStackBg] = React.useState(() => { try { return window.localStorage.getItem('dshas.stackBg') === 'checker' ? 'checker' : 'theme' } catch (error) { return 'theme' } })
const layerSig = detail ? (detail.stages || []).flatMap((s) => (s.results || []).flatMap((r) => (r.layers || []).map((l) => [l.sha256 || '', l.mtimeMs || 0, l.size || 0].join(':')))).join(',') : ''
    const imgBust = gitSig + '|' + layerSig + '|' + imageTick
                        const [zoom, setZoom] = React.useState(null)
    const [pickerOpen, setPickerOpen] = React.useState(false)
    const [assetPickerOpen, setAssetPickerOpen] = React.useState(false)
  // 导入层初始位置：默认 origin(0,0)；勾选后显式 center（不改默认策略）

    // git 快照变化才重拉详情（首个快照只记录，不重复加载）
const gitSigRef = React.useRef('')
React.useEffect(() => {
  if (gitSig === '') return
  if (gitSigRef.current === '') { gitSigRef.current = gitSig; return }
  if (gitSigRef.current !== gitSig) { gitSigRef.current = gitSig; info('gitstate-reload', gitSig.slice(0, 100)); setImageTick((n) => n + 1); void load() }
}, [gitSig, load])
React.useEffect(() => { debug('img-bust', imgBust.slice(0, 140)) }, [imgBust])
    if (detail === null && error !== '') {
      return h('div', { style: S.detail }, h('div', { style: S.error }, fill(t('failed'), { message: error })))
    }
    if (detail === null) {
      return h('div', { style: S.detail }, h('div', { style: S.empty }, t('loading')))
    }
    if (detail.deliverableKind === 'sprite') {
      return h(SpriteTaskView, { key: 'sprite-task', S, api, session, taskId, detail, reload: load, onChanged: props.onChanged, workspaceDir: detailWs, copyText })
    }
    if (detail.deliverableKind === 'scene') {
      return h(SceneTaskView, { key: 'scene-task', S, api, session, taskId, detail, reload: load, onChanged: props.onChanged, workspaceDir: detailWs, copyText })
    }
    if (detail.deliverableKind === 'audio') {
      return h(AudioTaskView, { key: 'audio-task', S, api, session, taskId, detail, reload: load, onChanged: props.onChanged, workspaceDir: detailWs, copyText })
    }
    const stageOf = (id) => (detail.stages || []).filter((stage) => stage.id === id)[0] || { id, status: 'pending', results: [] }
    const layers = stageOf('layers')
    const exported = stageOf('export')
    const actions = createTaskActions({
      api, session, taskId, keeps, stackPicked, deliverExportId, formatPng, formatAtlas,
      setMessage, setError, setExporting, setKeeps, setImageTick, setStackPicked, setStackSelect,
      setChipDrag, setChipOver, chipOverRef, setAuditBusy, setAuditData, setRefMsg,
      refreshBus, load, mark, fill, t, onChanged: props.onChanged, onMessage: props.onMessage,
    })
    const { runStage, submitConfirm, mergePicked, startChipDrag, moveKeep, toggleKeep, submitDeliver, doExport, postInput, commitKeepMeta, runAudit, openWith } = actions
    
    /** 复制交接引用：一行定位 + 一行取细节的调用；需求在聊天里写，不再弹输入框。 */
  const copyHandoff = (ref, detail) => {
    void copyCommand('[asset-studio] ' + taskId + '/' + ref + (detail ? ' · ' + detail : '') + '\n需求：', 'handoff')
  }

  // 发布目录按工作区记住（本机 UI 偏好，不写进工作区清单/git）
  const publishStoreKey = 'asset-studio:publish-dir:' + String(detailWs || '').toLowerCase()
  const lastPublishDir = () => {
    try {
      const saved = localStorage.getItem(publishStoreKey)
      if (saved) return saved
    } catch (error) { /* 忽略 */ }
    const last = (detail && detail.publishes || []).slice(-1)[0]
    const zip = last && last.zip ? String(last.zip) : ''
    return zip ? zip.replace(/[\\/][^\\/]+$/, '') : ''
  }

  /** 导出到目录：把选中的那次导出打成 zip 写到目标目录（publish）。 */
  

  // 工作区相对路径 → 绝对路径（当前任务详情里有 workspaceDir）
    const pathToAbs = (relative) => {
      if (!relative) return ''
      if (/^[a-zA-Z]:[\\/]/.test(relative)) return relative
      const base = detailWs || ''
      return base ? base.replace(/[\\/]$/, '') + '\\' + String(relative).replace(/\//g, '\\') : relative
    }
    const goStage = (stageId) => {
      try {
        const node = document.querySelector('[data-ls-stage="' + stageId + '"]')
        if (node && node.scrollIntoView) node.scrollIntoView({ block: 'start', behavior: 'smooth' })
      } catch (error) { mark('go-stage-fail', error) }
    }
    // 输入段：参考图（带版本）+ 换图
    // 常驻徽标：git LFS 已提交 / 未提交（鼠标悬停看提交哈希与时间）
    const refState = refFile && refFile.state ? refFile.state : ''
    const refKind = refFile && refFile.tracked ? (refFile.lfs ? 'git LFS' : 'git') : 'git'
    const refStateText = refState === 'committed' ? '已提交' : refState === 'modified' ? '未提交' : refState === 'untracked' ? '未跟踪' : '检查中'
    const refColor = refState === 'committed' ? S.ok : S.warn
    const refTitle = refFile && refFile.head
      ? refFile.head.hash + ' · ' + new Date(refFile.head.at).toLocaleString('zh-CN', { hour12: false }) + ' · ' + refFile.head.subject
      : '还没有提交记录'
    const refInfoChildren = []
    if (detail.reference) {
      refInfoChildren.push(h(Thumb, {
        key: 't', abs: detail.reference.abs, S, version: imgBust,
        onZoom: (url, abs) => setZoom({ src: abs ? '' : url, abs: abs || '', version: imgBust, title: detail.reference.path }),
      }))
      refInfoChildren.push(h('div', { key: 'i', style: { minWidth: 0 } }, [
        h('div', { key: 'p', style: { font: '11px ui-monospace,monospace', wordBreak: 'break-all' } }, detail.reference.path + '  (v' + (detail.reference.revision || 1) + ')'),
        h('div', {
          key: 'git', title: refTitle,
          style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: S.fontXs, fontWeight: S.weightMedium, color: refColor, marginTop: 2 },
        }, [
          h('span', { key: 'dot', style: { width: 6, height: 6, borderRadius: '50%', background: refColor, flex: '0 0 auto' } }),
          h('span', { key: 't' }, refKind + ' · ' + refStateText),
        ]),
        h('div', { key: 'h', style: S.type.hint }, 'sha256 ' + String(detail.reference.sha256 || '').slice(0, 12) + '…'),
        h('div', { key: 's', style: S.type.hint }, '来源：' + String(detail.reference.sourcePath || '')),
      ]))
    } else {
      refInfoChildren.push(h('div', { key: 'none', style: S.type.hint }, t('noRef')))
    }
    const refRow = h('div', { key: 'row', style: { display: 'flex', gap: 8, alignItems: 'flex-start' } }, refInfoChildren)
    // 输入池：多张素材（role 只是用途标签；哪张被拆由 task_run 的 inputId 指定）
    const inputList = (detail.inputs || []).filter((item) => !item.removedAt)
  // task_run 省略 inputId 时取"最后添加的一张"：在列表里标出来，避免多输入时拆错
  const defaultInputId = inputList.length ? inputList[inputList.length - 1].id : ''
    const inputPoolView = h(InputPool, {
      S, t, taskId, Thumb,
      inputs: detail.inputs || [],
      dirty: dirtyPaths,
      version: imgBust,
      importCenter,
      message: refMsg,
      onToggleImportCenter: () => setImportCenter(!importCenter),
      onAdd: () => setAssetPickerOpen(true),
      onCopy: (text) => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) void navigator.clipboard.writeText(text)
          setRefMsg('已复制交接引用')
        } catch (failure) { setRefMsg(text) }
      },
      onImport: (item) => { void (async () => {
        try {
          const body = await api.post('import-layer', { session, taskId, inputId: item.id, name: item.name, place: importCenter ? 'center' : 'origin' })
          if (body.error) throw new Error(body.error)
          setRefMsg('已导入轮次 ' + body.resultId + '：可在层栈里勾选')
          refreshBus.emit()
          await load()
        } catch (failure) { setRefMsg(String((failure && failure.message) || failure)) }
      })() },
      onOpenWith: (abs, mode) => { void openWith(abs, mode) },
      onUpdate: (item) => { void (async () => {
        try {
          const body = await api.post('update', { session, path: item.abs, by: 'user' })
          if (body.error) throw new Error(body.error)
          setRefMsg(body.hash ? '已提交 ' + body.hash : (body.message || '已更新'))
          refreshBus.emit()
          await load()
        } catch (failure) { setRefMsg(String((failure && failure.message) || failure)) }
      })() },
      onRemove: (item) => { void postInput('remove', item.id) },
      onZoom: (item) => setZoom({ src: '', abs: item.abs, version: imgBust, title: item.name + '（' + item.id + '）' }),
    })
    const refHistory = (detail && Array.isArray(detail.referenceHistory)) ? detail.referenceHistory : []
    const inputBody = h('div', { key: 'input-body', style: { display: 'flex', flexDirection: 'column' } }, [
      h(ReferenceHistory, {
        key: 'ref-history', S, Thumb, history: refHistory,
        onOpen: (v) => setZoom({ src: '', abs: v.abs, version: v.sha256 || imgBust, title: '参考图 v' + v.revision + ' · ' + v.path }),
      }),
      inputPoolView,
    ].filter(Boolean))
    // 拆层段
    const layerResults = (layers.results || []).slice().reverse()
    const briefText = detail && detail.brief ? String(detail.brief) : ''
    const runStartedAt = layers.startedAt ? Date.parse(layers.startedAt) : 0
    const runSeconds = runStartedAt ? Math.max(0, Math.round((runTick - runStartedAt) / 1000)) : 0
    const runElapsedText = runStartedAt
      ? (Math.floor(runSeconds / 60) > 0 ? Math.floor(runSeconds / 60) + ' 分 ' : '') + (runSeconds % 60) + ' 秒'
      : '计时中'
    const runningLine = layers.status === 'running'
      ? h('div', { key: 'run', style: { ...S.warnLine, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
        h(Spinner, { key: 'sp', S }),
        h('span', { key: 't' }, '拆层中 · 已耗时 ' + runElapsedText),
        h('span', { key: 'e', style: S.type.hint }, '（768² 约 3 分钟 / 1024² 约 8 分钟）'),
        h(Tip, {
          key: 'tip', S,
    text: '引擎在本机跑，面板每 5 秒自动刷新；跑完新轮次会自己出现。可以切走或关掉面板，不影响后台执行。长时间无变化时可以先做一次环境体检，或查看客户端日志。',
        }, h('span', { key: 'q', style: { ...S.type.hint, cursor: 'help', borderBottom: S.borderWidth + ' dashed ' + S.line3 } }, '说明')),
      ])
      : null
    const briefLine = h('div', { key: 'brief', style: { ...S.type.hint, marginBottom: 6, color: briefText ? S.text : S.muted } },
      briefText
        ? '预期目标：' + briefText
        : '预期目标：未填写（智能体可用 task_brief 写：这次要拆成什么、按什么判定满意）')
    const layerAbs = new Map()
    const layerMeta = new Map()
    for (const row of (layers.results || [])) {
      for (const layer of (row.layers || [])) {
        layerAbs.set(row.id + '#' + layer.index, layer.abs)
        layerMeta.set(row.id + '#' + layer.index, { name: layer.name || '', group: layer.group || '', alphaMax: layer.alpha_max, sha256: layer.actualSha256 || layer.sha256 || '' })
      }
    }
    const confirmInfo = (detail && detail.confirm) || { digest: '', confirmed: false, decision: null }
    const confirmedNow = Boolean(confirmInfo.confirmed)
    const stackBlock = keeps.length === 0 ? null : h(TaskStackSection, {
      key: 'stack', S, keeps, layers, hiddenKeys, layerAbs, layerMeta, imgBust, stackBg, api, session, taskId, Thumb, EyeIcon,
      stackFilter, setStackFilter, stackSelect, setStackSelect, stackPicked, setStackPicked, setHiddenKeys,
      auditBusy, runAudit, mergePicked, moveKeep, toggleKeep, commitKeepMeta, copyHandoff,
      setMessage, setZoom, setPositionTarget, setPositionOpen, listCardStyle,
      canvas: (detail && detail.canvas) || { w: 512, h: 512 }, onOpenTask: props.onOpenTask,
      onToggleBg: () => setStackBg((prev) => { const next = prev === 'checker' ? 'theme' : 'checker'; try { localStorage.setItem('dshas.stackBg', next) } catch (error) { /* 忽略 */ } return next }),
    })
    let layersBody = h('div', { style: S.type.hint }, t('pending'))
    if (layerResults.length > 0) {
      const blocks = layerResults.map((result, resultIndex) => {
        const expanded = openLayerId === result.id
      const header = h(HistoryCardHeader, {
        S, t, fill, result, resultIndex, layerResults, keeps,
        openLayerId, compareMode,
        onCompare: setCompareMode,
        onToggle: setOpenLayerId,
        mark, displayRowText,
      })
    const children = [header]
        const compareSide = (opts) => h('div', {
          key: opts.key,
          style: { flex: compareWide ? '1 1 0' : '1 1 auto', minWidth: 0, width: compareWide ? 'auto' : '100%', border: S.borderWidth + ' solid ' + S.line2, borderRadius: S.radiusSm, padding: 6 },
        }, [
          h('div', { key: 'h', style: { ...S.type.hint, color: opts.accent ? S.keepAccent : S.muted, marginBottom: 4 } }, opts.title),
          opts.body,
        ])
        const effectiveBar = h('div', {
          key: 'eff',
          style: { flex: '1 1 100%', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 2 },
        }, [
          h('span', { key: 'l', style: { ...S.type.hint, color: S.text, flex: '0 0 auto' } },
            '有效图层 ' + keeps.length + ' 项（自底向上，按住拖动调整叠放顺序）' + (keeps.length ? '' : '（两边勾选都算）')),
          ...keeps.flatMap((item, order) => {
            const chip = h('span', {
              key: item.resultId + '#' + item.index,
              'data-chip': order,
              title: '第 ' + (order + 1) + ' 层（自底向上）— 按住拖动改叠放顺序',
              onPointerDown: (event) => startChipDrag(event, order),
              style: {
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '1px 6px', borderRadius: 999,
                background: S.keepSoft, color: S.keepAccent, border: S.borderWidth + ' solid ' + S.keepAccent,
                fontSize: S.fontXs, fontWeight: S.weightMedium,
                cursor: chipDrag === order ? 'grabbing' : 'grab',
                opacity: chipDrag === order ? 0.6 : 1,
                pointerEvents: chipDrag === order ? 'none' : 'auto',
                touchAction: 'none',
              },
            }, [
              h('span', { key: 'n', style: { opacity: 0.65 } }, String(order + 1)),
              h('span', { key: 'k' }, item.resultId + '#' + item.index),
          h('span', { key: 'x', title: '取消保留', style: { cursor: 'pointer', opacity: 0.75, display: 'inline-flex' }, onClick: (event) => { event.stopPropagation(); void toggleKeep(item.resultId, item.index, false) } }, h(Icon, { S, name: 'close', size: S.icon.xs })),
            ])
            const marker = chipOver === order
              ? h('span', { key: 'mk-' + order, style: { width: 2, alignSelf: 'stretch', background: S.keepAccent, borderRadius: 999 } })
              : null
            return marker ? [marker, chip] : [chip]
          }),
          chipOver === keeps.length
            ? h('span', { key: 'mk-end', style: { width: 2, alignSelf: 'stretch', background: S.keepAccent, borderRadius: 999 } })
            : null,
        ])
        if (expanded && compareMode !== '') {
          const roundSide = compareSide({
            key: 'cur', basis: compareMode === 'stack' ? 45 : 50, accent: true,
            title: '本轮 ' + result.id,
            body: h(ReviewView, { key: 'rv-a-' + String(imgBust).slice(-40), session, taskId, result, api, fill, t, refreshBus, EyeIcon, Thumb, Lightbox, S, dirty: dirtyPaths, keeps, onKeep: toggleKeep, imgVersion: imgBust, frameLock: 'canvas', onMessage: (text) => setMessage(text), onChanged: () => { bumpRevision(); void load() }, onPosition: (resultId, index) => setPositionTarget({ resultId, index }), canvas: detail.canvas }),
          })
          const otherSide = compareMode === 'stack'
            ? compareSide({
              key: 'stack', basis: 55, accent: false,
              title: '层栈（' + keeps.length + ' 层' + (keeps.some((item) => item.resultId === result.id) ? '，含本轮' : '') + '）',
              body: h(StackView, {
                key: 'sv-' + keeps.map((item) => item.resultId + '#' + item.index).join('_') + '-' + hiddenKeys.join('_'),
                S, keeps, hiddenKeys, layerAbs, version: imgBust, canvas: detail.canvas, api, Thumb,
                onZoom: (src, title) => setZoom({ src, title, caption: '自顶向下：' + keeps.slice().reverse().map((item) => item.resultId + '#' + item.index).join(' → ') }),
              }),
            })
            : compareSide({
              key: 'prev', basis: 50, accent: false,
              title: '上一轮 ' + (layerResults[resultIndex + 1] || {}).id,
              body: h(ReviewView, { key: 'rv-b-' + String(imgBust).slice(-40), session, taskId, result: layerResults[resultIndex + 1], api, fill, t, refreshBus, EyeIcon, Thumb, Lightbox, S, dirty: dirtyPaths, keeps, onKeep: toggleKeep, imgVersion: imgBust, onChanged: () => { void load() }, onMessage: (text) => setMessage(text), onPosition: (resultId, index) => setPositionTarget({ resultId, index }), canvas: detail.canvas }),
            })
          // 有效图层条必须留在栏容器之外：它 flex-basis 100%，放进 nowrap 行会把两栏挤没
          children.push(h('div', {
            key: 'cmp-outer',
            ref: compareRef,
            style: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 },
          }, [
            effectiveBar,
            h('div', {
              key: 'cmp-cols',
              style: {
                display: 'flex', gap: 10, alignItems: 'stretch',
                flexDirection: compareWide ? 'row' : 'column',
              },
            }, [roundSide, otherSide]),
          ]))
        }
        if (expanded && compareMode === '') {
          children.push(h(ReviewView, {
            key: 'rv-' + revisionTick, session, taskId, result, api, fill, t, refreshBus, EyeIcon, Thumb, Lightbox, S, dirty: dirtyPaths, keeps, onKeep: toggleKeep, imgVersion: imgBust,
            onPosition: (resultId, index) => setPositionTarget({ resultId, index }),
          canvas: detail.canvas,
            onChanged: () => { bumpRevision(); void load(); if (props.onChanged) props.onChanged() },
            onDerive: (resultId, index) => setDeriveTarget({ resultId, index }),
          }))
        }
        return h('div', { key: result.id, style: listCardStyle(S, expanded) }, children)
      })
      const rejected = layerResults.find((item) => item.review && item.review.status === 'rejected') || null
      const backToLayers = rejected
        ? h('div', { key: 'back', style: { ...S.warnLine, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 } }, [
          h('span', { key: 't' }, '评审未通过（' + rejected.id + '）：需要重新拆层'),
          h(Btn, {
            key: 'hand', tone: 'quiet', size: 'sm',
            onClick: () => { void copyCommand('重新拆 ' + taskId + '：layers=' + ((rejected.params && rejected.params.layers) || 4) + ' steps=16 max_side=1024' +
              (briefText ? '\n目标：' + briefText : '') +
              (rejected.review && rejected.review.note ? '\n上一轮不通过原因：' + rejected.review.note : '')) },
          }, '交给智能体'),
        ])
        : null
      const histHead = h('div', { key: 'hist', style: { ...S.type.hint, color: S.text, marginTop: 2, marginBottom: 4 } }, '历史轮次（' + layerResults.length + '）')
      layersBody = h('div', null, [backToLayers, runningLine, briefLine, stackBlock, keeps.length ? histHead : null].concat(blocks).filter(Boolean))
    }
    const latestLayerResult = layerResults.length > 0 ? layerResults[0] : null
    const acceptedResult = (layers.results || []).slice().reverse().filter((item) => item.review && item.review.status === 'accepted')[0] || null
    // 评审段
    if (layerResults.length > 0) {
      const review = layerResults[0].review || {}
    }
    const keepsTotal = keeps.length
    const keepsRounds = new Set(keeps.map((item) => item.resultId)).size
    const latestId = layerResults.length > 0 ? layerResults[0].id : ''
    const pickedLatest = keeps.filter((item) => item.resultId === latestId).map((item) => item.index).sort((a, b) => a - b)
    const keepsLine = keepsTotal === 0
      ? h('div', { key: 'k', style: S.type.hint }, '还没有保留层：在「拆层」里勾选「保留」')
      : h('div', { key: 'k', style: { ...S.type.hint, color: S.text } },
        '保留 ' + keepsTotal + ' 项（跨 ' + keepsRounds + ' 轮，顺序见层栈）：' +
        keeps.map((item) => item.resultId + '#' + item.index).join('、'))

    // 导出段
    const exportResults = (exported.results || []).slice().reverse()
    const nameOf = (item) => String(item.path || '').split('/').pop()
    const thumbOf = (item, size) => h(Thumb, {
      key: item.path, abs: item.abs, S, version: imgBust,
      style: { width: size, height: size, objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall, flex: '0 0 ' + size + 'px' },
      onZoom: (url, abs) => setZoom({ src: abs ? '' : url, abs: abs || '', version: imgBust, title: nameOf(item) }),
    })
    const isImage = (item) => /\.(png|jpe?g|webp|bmp|gif)$/i.test(item.path || '')
    const fileChip = (item) => {
      const ext = (String(item.path || '').split('.').pop() || '?').toUpperCase().slice(0, 4)
      return h('div', {
        key: 'chip', title: nameOf(item),
        style: {
          width: 44, height: 44, flex: '0 0 44px', borderRadius: S.radiusXs,
          border: S.borderWidth + ' solid ' + S.line2, background: S.card,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: S.fontXs, fontWeight: S.weightMedium, color: S.muted, letterSpacing: 0.5,
        },
      }, ext)
    }
    const fileRow = (item) => h('div', {
      key: item.path,
      style: { display: 'flex', gap: 8, alignItems: 'center', padding: '3px 0', borderTop: S.borderWidth + ' solid ' + S.line, fontSize: S.fontSm },
    }, [
      isImage(item) ? thumbOf(item, 44) : fileChip(item),
      isImage(item)
        ? h('span', { key: 'n', style: { flex: '1 1 auto', minWidth: 0, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: 'break-all' } }, nameOf(item))
        : h('span', {
          key: 'n', title: '点击查看内容',
          style: { flex: '1 1 auto', minWidth: 0, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: 'break-all', cursor: 'pointer', color: S.keepAccent, textDecoration: 'underline' },
          onClick: () => { setViewerPath(item.abs); mark('view-text', nameOf(item)) },
        }, nameOf(item)),
      h('span', { key: 'b', style: { color: S.muted, flex: '0 0 auto' } }, Math.round((item.bytes || 0) / 1024) + ' KB'),
    ])
    const exportBody = h(ExportSection, {
      key: 'export-body', S,
      results: exportResults, keeps, keepsTotal, confirmedNow, primaryAction: false,
      formatPng, formatAtlas,
      onFormatPng: setFormatPng,
      onFormatAtlas: setFormatAtlas,
      exporting, message, openExportId,
      onToggleExport: setOpenExportId,
      onExport: doExport,
      t, fill, fileRow,
    })

    // 「交给智能体」：复制一句能直接粘贴的结构化指令
    const copyCommand = async (text, stage) => {
      const ok = await copyText(text)
      const next = { stage: stage || '', text: ok ? '指令已复制，去对话里粘贴' : '复制失败，请手动复制文本' }
      setCopyMsg(next)
      // 三秒后只清自己那条，别把别的段的反馈一起抹掉
      setTimeout(() => {
        setCopyMsg((current) => (current.stage === next.stage && current.text === next.text ? { stage: '', text: '' } : current))
      }, 3000)
    }

    const refText = (() => {
    const live = (detail.inputs || []).filter((item) => !item.removedAt)
    if (live.length === 0) return '（输入池为空，请先添加输入）'
    return live.map((item) => item.id + ' · ' + item.path + '（sha ' + String(item.sha256 || '').slice(0, 8) + '）').join('；')
  })()
  const capsText = ((detail.capabilities || []).map((item) => item.name).join(' / ')) || '（无）'
  const confirmedText = detail.confirm && detail.confirm.confirmed ? '已确认' : '未确认'
  const keepsCount = (keeps || []).length
  const instructionOf = (stage) => {
    const mark = '[asset-studio] ' + taskId
    const lines = []
    lines.push('工作区：' + (detailWs || '?'))
    lines.push('任务：' + taskId)
    if (stage === 'input') {
      lines.push('输入池：' + refText)
      lines.push('可用能力：' + capsText)
      return mark + ' · 输入段\n' + lines.join('\n') + '\n需求：'
    }
    if (stage === 'layers') {
      lines.push('输入池：' + refText)
      lines.push('当前层栈：' + keepsCount + ' 层 · ' + confirmedText)
      lines.push('可用能力：' + capsText)
      return mark + ' · 拆层段\n' + lines.join('\n') + '\n需求：'
    }
    if (stage === 'export') {
      lines.push('当前层栈：' + keepsCount + ' 层 · ' + confirmedText)
      return mark + ' · 导出段\n' + lines.join('\n') + '\n需求：'
    }
    if (stage === 'deliver') {
      return mark + ' · 交付段\n' + lines.join('\n') + '\n需求：'
    }
    lines.push('可用能力：' + capsText)
    return mark + ' · 任务\n' + lines.join('\n') + '\n需求：'
  }
    const copyButton = (stage) => h(Btn, {
      key: 'bot', type: 'button', tone: 'quiet', size: 'sm',
      onClick: () => { void copyCommand(instructionOf(stage), stage) },
    }, '交给智能体')
    const withCopy = (body, stage) => h('div', null, [
      body,
      h('div', { key: 'copy', style: S.actions }, [
        copyButton(stage),
        copyMsg.stage === stage && copyMsg.text !== '' ? h('span', { key: 'm', style: S.type.hint }, copyMsg.text) : null,
      ]),
    ])

    // 五步：输入 → 产出 → 确认 → 导出 → 交付；确认是独立阶段区块
    const SECTION_ORDER = ['input', 'layers', 'confirm', 'export', 'deliver']
    const stageOrderIndex = (id) => { const at = SECTION_ORDER.indexOf(id); return at < 0 ? 99 : at }
    // B：折叠段不用"行内控件"——行首只放阶段名（可点），展开/收起是右下角按钮
    const collapsibleStage = (id, label, summary, body) => h(StageSection, {
      key: id, S, id, label, summary, open: openSections[id] === true,
      onToggle: () => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) })),
    }, body)
    const layersOpen = openSections.layers !== false
    const layersSummary = layerResults.length
      ? layerResults.length + ' 轮 · 保留 ' + keeps.length + ' 层'
      : '还没有产出'
    const layersStage = h(StageSection, {
      key: 'layers', S, id: 'layers', label: t('stageLayers'), summary: layersSummary, open: layersOpen,
      onToggle: () => setOpenSections((prev) => ({ ...prev, layers: !(prev.layers !== false) })),
    }, withCopy(layersBody, 'layers'))
    const confirmDecision = confirmInfo.decision || null
    const confirmSummary = confirmedNow
      ? '已确认 ' + (confirmDecision ? confirmDecision.id : '') + '（可导出）'
      : (keeps.length ? '待确认：确认后导出才认这一版' : '待确认：先保留至少一层')
    const confirmBody = h('div', null, [
      h('div', { key: 'state', style: { ...S.type.hint, color: confirmedNow ? S.keepAccent : S.muted } },
        confirmedNow ? '已确认 ' + (confirmDecision ? confirmDecision.id : '') + '（可导出）' : (keeps.length ? '待确认：确认后导出才认这一版' : '还没有保留层：先在「产出」里勾选保留')),
      confirmedNow && confirmDecision
        ? h('div', { key: 'meta', style: { ...S.type.hint, marginTop: 4, lineHeight: S.lhBody } },
          [confirmDecision.by || '', confirmDecision.at ? fmtTime(confirmDecision.at) : '', confirmDecision.note ? '：' + confirmDecision.note : ''].filter(Boolean).join(' · '))
        : null,
      !confirmedNow && keeps.length
        ? h('div', { key: 'act', style: { ...S.actions, marginTop: 6 } }, [
          h(Btn, { key: 'c', tone: 'quiet', size: 'sm', 'data-probe': 'stack-confirm', onClick: () => { void submitConfirm() } }, '确认这版'),
        ])
        : null,
    ].filter(Boolean))
    const confirmRow = collapsibleStage('confirm', t('stageConfirm'), confirmSummary, confirmBody)
    const progress = detail.progress || { doneCount: 0, total: 5, stateLabel: '', steps: [], next: null }
    const nextAction = progress.next || null
    let taskNext = null
    if (nextAction) {
    if (nextAction.id === 'input') taskNext = { label: nextAction.label, onClick: () => setAssetPickerOpen(true) }
      else if (nextAction.id === 'layers') taskNext = { label: nextAction.label, onClick: () => goStage('layers') }
      else if (nextAction.id === 'confirm') taskNext = { label: nextAction.label, onClick: () => { void submitConfirm() } }
      else if (nextAction.id === 'export') taskNext = { label: nextAction.label, onClick: () => { void doExport() } }
      else if (nextAction.id === 'deliver') taskNext = { label: nextAction.label, onClick: () => { void submitDeliver() } }
    }
    const taskRunning = (detail.stages || []).some((stage) => stage.status === 'running')
const headerBlock = h(TaskHeader, { S, taskId, title: detail.title || '', progress, next: taskNext, archived: Boolean(detail.archivedAt), canvas: detail.canvas || { w: 0, h: 0 }, running: taskRunning, onEditCanvas: () => setCanvasOpen(true), onHandoff: () => setHandoffOpen(true), dotColor })

    const stageList = (detail.stages || []).slice()
    if (!stageList.some((stage) => stage.id === 'confirm')) stageList.push({ id: 'confirm', kind: 'confirm' })
    const rows = stageList.sort((a, b) => stageOrderIndex(a.id) - stageOrderIndex(b.id)).map((stage) => {
      const id = stage.id
      if (id === 'input') return collapsibleStage(id, t('stageInput'), inputList.length + ' 张输入' + (inputList.length === 0 ? '（还没加）' : ''), inputBody)
      if (id === 'layers') return layersStage
      if (id === 'confirm') return confirmRow
      if (id === 'export') return collapsibleStage(id, t('stageExport'), ((exported && exported.results) || []).length + ' 份导出', withCopy(exportBody, 'export'))
      if (id === 'deliver') {
      const deliveredStage = stageOf('deliver')
      const delivered = (deliveredStage.results || []).slice(-1)[0] || null
      const exportList = exported.results || []
      const chosenExportId = deliverExportId || (exportList.length ? exportList[exportList.length - 1].id : '')
      const chosenExport = exportList.find((item) => item.id === chosenExportId) || null
      const chosenExportCurrent = Boolean(chosenExport && detail.confirm && detail.confirm.confirmed && String(chosenExport.deliverableDigest || chosenExport.keepsDigest || '') === String(detail.confirm.digest || ''))
      const body = h('div', null, [h(DeliverSection, {
        S, t, taskId, delivered, primaryAction: false,
        exportResults: exportList,
        deliverExportId,
        publishes: detail.publishes || [],
        onChooseExport: setDeliverExportId,
        onDeliver: () => { void submitDeliver() },
        onOpenPublish: () => {
          setPublishOpen(true)
        },
        onCopy: (text) => { void copyCommand(text, 'deliver') },
        onOpenDetail: () => { setDeliverOpen(true); mark('deliver-detail', delivered.id) },
        onOpenFolder: (item) => { void api.post('osopen', { path: pathToAbs(item.dir), mode: 'folder' }) },
        onOpenPublishFolder: (item) => { void api.post('osopen', { path: item.zip, mode: 'folder' }) },
        fileExportAction: h(ExportDirControl, { key: 'file-export', S, api, session, taskId, workspaceDir: detailWs, exportId: chosenExportId, exportCurrent: chosenExportCurrent, onDone: load }),
      }), h(ExportDirHistory, { key: 'export-dir-history', S, api, records: detail.fileExports || [] })])
      return collapsibleStage(id, t('stageDeliver'), delivered ? '已交付 ' + delivered.id : '未交付', withCopy(body, 'deliver'))
    }
      // 非内置阶段（自定义模板）：按 kind 解释，不猜语义
      const kind = stage.kind || id
      const kindLabel = KIND_LABELS[kind] || kind
      const label = id === kind ? kindLabel : kindLabel + '（' + id + '）'
      const list = stage.results || []
      const lastResult = list.length ? list[list.length - 1] : null
      const shown = lastResult && lastResult.display
      const detailText = list.length > 0
        ? (stage.status || 'pending') + ' · ' + list.length + ' 轮 · 最新 ' + lastResult.id
        : (stage.status || 'pending')
      const genericBody = h('div', null, [
        h('div', { key: 's', style: { ...S.type.hint, color: S.text } }, detailText),
        shown && shown.title ? h('div', { key: 'd', style: { ...S.type.hint, marginTop: 2 } }, shown.title) : null,
        shown && Array.isArray(shown.rows) && shown.rows.length
          ? h('div', { key: 'r', style: { ...S.type.hint, marginTop: 2, display: 'flex', gap: 12, flexWrap: 'wrap' } },
            shown.rows.map((row, i) => h('span', { key: 'x' + i }, displayRowText(S, row))))
          : null,
        lastResult && lastResult.blockedReason
          ? h('div', { key: 'br', style: { ...S.warnLine, marginTop: 2 } }, '未通过：' + String(lastResult.blockedReason))
          : null,
        h('div', { key: 'a', style: { ...S.actions, marginTop: 4 } }, [
          kind === 'script' && lastResult && lastResult.dir
            ? h(Btn, { key: 'rj', tone: 'quiet', size: 'sm', onClick: () => { setViewerPath(pathToAbs(lastResult.dir + '/result.json')); } }, '看结果')
            : null,
          kind === 'script'
            ? h(Btn, {
              key: 'run', tone: 'primary', size: 'md', 'data-probe': 'stage-run',
    title: '按模板里的脚本执行这一段（阻塞阶段未通过会阻止导出）',
              onClick: () => { void runStage(id) },
            }, '运行此段')
            : null,
          lastResult && lastResult.dir
            ? h(Btn, { key: 'f', tone: 'quiet', size: 'sm', onClick: () => { void api.post('osopen', { path: pathToAbs(lastResult.dir), mode: 'folder' }) } }, '打开产物目录')
            : null,
        ].filter(Boolean)),
      ].filter(Boolean))
      return collapsibleStage(id, label, detailText, withCopy(genericBody, id))
    })
    if (error !== '') rows.push(h('div', { key: 'err', style: S.error }, fill(t('failed'), { message: error })))
    rows.push(h(Modal, {
      key: 'audit-report', S, open: auditBusy || auditData !== null, size: 'standard', title: '偏移检查',
      onClose: () => { setAuditData(null); setAuditBusy(false) },
            }, [
      h('div', { key: 'sum', style: { ...S.type.hint, marginBottom: 8, color: auditData && auditData.level === 'ok' ? S.keepAccent : S.text } },
        auditData ? (auditData.summary + (auditData.decisionId ? '（基线 ' + auditData.decisionId + '）' : '')) : '检查中…'),
      h('div', { key: 'list', style: { maxHeight: 360, overflow: 'auto' } }, ((auditData && auditData.items) || []).map((item, index) => h('div', {
        key: 'it-' + index,
        style: { padding: '6px 0', borderTop: S.borderWidth + ' solid ' + S.line },
      }, [
        h('div', { key: 'h', style: { display: 'flex', gap: 8, alignItems: 'center' } }, [
          h('span', { key: 'lv', style: { ...S.badge, color: item.level === 'error' ? S.danger : item.level === 'warn' ? S.warn : S.muted } }, item.level),
          h('span', { key: 't', style: { fontFamily: S.fontCode, fontSize: S.fontXs } }, item.type + ' · ' + item.object),
        ]),
        h('div', { key: 'b', style: { ...S.type.hint, marginTop: 2 } }, '期望：' + item.expected + ' ｜ 实际：' + item.actual),
        h('div', { key: 'hint', style: S.type.hint }, item.hint),
      ]))),
    ]))

    rows.push(h(PositionModal, {
      key: 'position-modal', S, open: positionOpen, api, Thumb, session, taskId,
      canvas: detail.canvas || { w: 512, h: 512 },
      keeps, layerAbs, target: positionTarget,
      onClose: () => { setPositionOpen(false); setPositionTarget(null) },
      onSaved: () => { void load(); if (props.onChanged) props.onChanged() },
    }))
    rows.push(h(TextViewer, {
      key: 'text-viewer', S, open: viewerPath !== '', path: viewerPath, api,
      onClose: () => setViewerPath(''),
      onCopy: (text) => { void copyText(text).then((ok) => setMessage(ok ? '内容已复制' : '复制失败')) },
    }))
    rows.push(h(DeriveDialog, {
  key: 'derive-dialog', S, api, session, taskId, target: deriveTarget,
  onClose: () => setDeriveTarget(null),
  onDone: (resultId) => {
      mark('derive', resultId)
    setMessage('已生成 ' + resultId + '（清理），去「历史轮次」里勾选')
      void load()
      if (props.onChanged) props.onChanged()
  },
}))
rows.push(h(PublishDialog, {
  key: 'publish-dialog', S, api, session, taskId, exportId: deliverExportId,
  open: publishOpen, initialDir: lastPublishDir(),
  onClose: () => setPublishOpen(false),
  onSavedDir: (dir) => { try { localStorage.setItem(publishStoreKey, dir) } catch (error) { /* 忽略 */ } },
  onCopy: (text) => { void copyCommand(text, 'deliver') },
  onPublished: (body) => { mark('publish-ok', body.id + ' ' + body.zip); refreshBus.emit(); void load() },
}))
rows.push(h(DeliverModal, {
      key: 'deliver-modal', S, open: deliverOpen, Thumb, api,
      session, taskId, deliverId: '',
      onClose: () => setDeliverOpen(false),
      onCopy: (text) => { void copyCommand(text, 'deliver') },
      onZoom: (url) => setZoom({ src: url, title: '交付封面' }),
      onView: (abs, name) => { setViewerPath(abs) },
    }))
    rows.push(h(Lightbox, {
      caption: zoom && zoom.caption ? zoom.caption : '',
      key: 'lightbox', S, open: zoom !== null, api,
      src: zoom && zoom.src ? zoom.src : '', abs: zoom && zoom.abs ? zoom.abs : '', version: zoom && zoom.version ? zoom.version : '', title: zoom && zoom.title ? zoom.title : '',
      onClose: () => setZoom(null),
    }))
    rows.push(h(InputAssetPicker, {
      key: 'input-asset-picker', S, api, session, taskId, Thumb,
      open: assetPickerOpen,
      inputs: detail.inputs || [],
      onClose: () => setAssetPickerOpen(false),
      onOpenFiles: () => { setAssetPickerOpen(false); setPickerOpen(true) },
      onReload: async () => { await load(); if (props.onChanged) props.onChanged() },
      onResult: (text) => setRefMsg(text),
    }))
    rows.push(h(ResourcePicker, {
      key: 'picker', open: pickerOpen, S, session, taskId, importCenter, api, title: '从文件导入输入素材',
      hint: '文件会先进入资产池再加入输入池；按顺序添加，最后一张为默认拆图',
      onClose: () => setPickerOpen(false),
      onPick: (abs) => { setPickerOpen(false); void postInput('add', '', { path: abs, role: 'ref', name: '' }) },
      onAdd: (paths) => {
        setPickerOpen(false)
        // 顺序 await：最后一个才是 task_run 的默认输入，避免并发 POST 到达顺序漂移
        void (async () => { for (const abs of paths) await postInput('add', '', { path: abs, role: 'ref', name: '' }) })()
      },
    }))
    // 工作区能力清单：纯文本参考，不选、不交互
    const caps = detail.capabilities || []
    const capRow = (cap) => h('div', {
      key: cap.name,
      style: { display: 'flex', gap: 8, alignItems: 'baseline', padding: '2px 0', borderTop: S.borderWidth + ' solid ' + S.line },
    }, [
      h('span', { key: 'n', style: { ...S.type.code, minWidth: 104, flex: '0 0 auto', color: S.text } }, cap.name),
      h('span', { key: 'k', style: { ...S.type.hint, flex: '0 0 auto' } }, cap.kind === 'builtin' ? '内置' : '注册'),
      h('span', { key: 'i', style: { ...S.type.hint, flex: '0 0 auto' } }, ({ layer: '图层', image: '图片' }[cap.input || 'layer'] || String(cap.input || 'layer'))),
      h('span', { key: 'p', style: { ...S.type.hint, flex: '1 1 auto', wordBreak: 'break-all' } }, '参数：' + (((cap.params || []).join(' / ')) || '—')),
      cap.scriptName ? h('span', { key: 's', style: { ...S.type.hint, fontFamily: S.fontCode, flex: '0 0 auto' } }, cap.scriptName) : null,
    ])
    // 不用 S.row / S.stageName：那两个带固定 56px 宽，会把标题挤成竖排
    const capsBlock = h('div', {
      key: 'caps',
      style: { padding: '8px 0', borderBottom: S.borderWidth + ' solid ' + S.line2 },
    }, [
      h(DisclosureButton, {
        key: 'n', title: capsOpen ? '收起' : '展开', 'data-probe': 'caps-toggle',
        S, open: capsOpen,
        style: { ...S.type.sectionTitle, padding: 0, gap: 8, userSelect: 'none' },
        onMouseDown: (event) => event.preventDefault(),
        onClick: () => setCapsOpen(!capsOpen),
      }, [
        h('span', { key: 't' }, '工作区能力（' + caps.length + '）'),
        h('span', { key: 'k', style: { ...S.type.hint } },
          '内置 ' + caps.filter((item) => item.kind === 'builtin').length + ' · 注册 ' + caps.filter((item) => item.kind !== 'builtin').length),
      ]),
      capsOpen ? h('div', { key: 'b', style: { ...S.stageBody, paddingTop: 4 } }, caps.map(capRow)) : null,
    ])
    // 展开区限高 + 内部滚动：长内容不把整张卡撑长
    rows.push(canvasOpen ? h(CanvasDialog, { key: 'canvas-dialog', S, api, session, taskId, canvas: detail.canvas || { w: 0, h: 0 }, keeps, running: taskRunning, onClose: () => setCanvasOpen(false), onSaved: () => { void load(); if (props.onChanged) props.onChanged() } }) : null)
 return h('div', { className: 'dshas-scroll', style: { ...S.detail, ...S.detailScroll } }, [headerBlock, h(TaskJobsPanel, { key: 'jobs', S, api, session, taskId, jobs: detail.jobs || [], inputs: detail.inputs || [], refreshBus }), capsBlock].concat(rows).concat([
   handoffOpen ? h(HandoffDialog, { key: 'handoff-dialog', S, api, session, taskId, onClose: () => setHandoffOpen(false) }) : null,
 ]).filter(Boolean))
  }

  /* ---------------- 主面板 ---------------- */

  return TaskDetail
}
