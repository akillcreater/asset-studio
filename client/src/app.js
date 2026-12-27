/**
 * 面板主体（真 ES 模块；i18n / tokens / log 已拆出）。
 */
import { React, h } from './react.js'
import { BUILD } from './version.js'
import { PANEL_CSS } from './styles.gen.js'
import { EN, t, fill } from './i18n.js'
import { V, R, MIXED, TOKENS, makeStyles, getStyles } from './tokens.js'
import { ROUTE, TRACE, mark } from './log.js'
import { setDirectoryPicker, getDirectoryPicker } from './dir-picker.js'
import { setSessionOpener } from './session-nav.js'
import { useGitState, gitSignature, startGitState, refreshGitState } from './git-state.js'
import { useTaskData } from './task/useTaskData.js'
import { useTaskUi } from './task/useTaskUi.js'
import { useTaskFlow } from './task/useTaskFlow.js'
import { createTaskActions } from './task/taskActions.js'
import { createTaskDetail } from './containers/TaskDetail.js'
import { createPanel } from './containers/Panel.js'
import { debug, info, warn } from './trace.js'
import { PreviewToolbar } from './views/PreviewToolbar.js'
import { NewTaskDialog } from './views/NewTaskDialog.js'
import { SpriteImportCapabilityDialog } from './views/SpriteImportCapabilityDialog.js'
import { ExportSection } from './views/ExportSection.js'
import { DeliverSection } from './views/DeliverSection.js'
import { InputPool } from './views/InputPool.js'
import { PositionModal } from './views/PositionModal.js'
import { StackPreview } from './views/StackPreview.js'
import { LayerStackRows } from './views/LayerStackRows.js'
import { Lightbox } from './views/Lightbox.js'
import { AssetLibrary } from './views/AssetLibrary.js'
import { TaskCard } from './views/TaskCard.js'
import { TaskHeader } from './views/TaskHeader.js'
import { StageSection } from './views/StageSection.js'
import { SpriteTaskView } from './views/SpriteTaskView.js'
import { AudioTaskView } from './views/AudioTaskView.js'
import { ProjectBoard } from './views/ProjectBoard.js'
import { VirtualList } from './views/VirtualList.js'
import { SceneCodeLayers } from './views/SceneCodeLayers.js'
import { SceneMaterialLibrary } from './views/SceneMaterialLibrary.js'
import { SceneMaterialCreateDialog } from './views/SceneMaterialCreateDialog.js'
import { SceneActorPanel } from './views/SceneActorPanel.js'
import { SceneClipsPanel, SceneContentTabs, SceneGroupsPanel } from './views/SceneContentTabs.js'
import { FlowBoard } from './views/FlowBoard.js'
import { TaskSearchPanel } from './views/TaskSearchPanel.js'
import { TaskBulkBar } from './views/TaskBulkBar.js'
import { formatJavaScriptPreview } from './views/code-format.js'
import { SceneSettingsForm } from './views/SceneSettingsForm.js'
import { InputAssetPicker } from './views/InputAssetPicker.js'
import { StackToolbar } from './views/StackToolbar.js'
import { CanvasDialog } from './views/CanvasDialog.js'
import { EnvModal } from './views/EnvModal.js'
import { TextViewer } from './views/TextViewer.js'
import { DeliverModal } from './views/DeliverModal.js'
import { DeriveDialog } from './views/DeriveDialog.js'
import { PublishDialog } from './views/PublishDialog.js'
import { ExportDirControl, ExportDirHistory } from './views/ExportDirControl.js'
import { ExportHistoryPanel } from './views/ExportHistoryPanel.js'
import { FlowModal, flowNodes, flowDetailRows } from './views/FlowModal.js'
import { ResourcePicker } from './views/ResourcePicker.js'
import { HistoryCardHeader } from './views/HistoryCardHeader.js'
import { StackView } from './views/StackView.js'
import { ReviewView } from './views/ReviewView.js'
import { Field, useStoredSize, Modal, Select, fmtTime, Icon, useModality, Btn, Tip, Segmented, Checkbox, Spinner, TabStrip, RadioGroup, DisclosureButton, EntryLink } from './controls.js'
export function createPluginBody() {
    // 包名由构建注入（改包名只需改 package.json + cordis.patch.yml）
  const VARIANT = typeof __VARIANT__ === 'object' && __VARIANT__ !== null ? __VARIANT__ : { id: 'stable', kind: 'asset-studio', singletonKey: '__dsh_asset_studio__' }
  const TAB_ID = __PKG_NAME__
  const KIND = VARIANT.kind
    const CSS_TAG = __PKG_NAME__ + '/panel.css'
  // 子组件（图层行、输入段）提交后，通知面板重新拉 workspace/status
  const refreshBus = {
    emit: () => { try { window.dispatchEvent(new Event('dshas:refresh')) } catch (error) { /* 无所谓 */ } },
    on: (handler) => { window.addEventListener('dshas:refresh', handler); return () => window.removeEventListener('dshas:refresh', handler) },
  }
    mark('module-load', 'lang=' + (EN ? 'en' : 'zh') + ' ' + VARIANT.id)
    /** 复制到剪贴板：优先 Clipboard API，失败退回 execCommand。 */
    async function copyText(text) {
      try {
        if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch (error) { /* 落到下面的兜底 */ }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        return ok
      } catch (error) { return false }
    }
    function ensureStyle() {
      try {
        // 注意：样式表必须"已存在就更新内容"。以前直接 return，
        // 结果插件热更新后旧 CSS 一直挂在页面上（4.30.16 的 outline 归零就没生效）。
        const existing = document.querySelector('style[data-dsh="' + CSS_TAG + '"]')
        const tag = existing || document.createElement('style')
        tag.setAttribute('data-dsh', CSS_TAG)
        // 交互态由 Btn 组件用 React 状态实现（inline 样式写不了 :hover），这里只留占位标签
        tag.textContent = PANEL_CSS
        if (!existing) document.head.appendChild(tag)
        // 运行中旋转指示器（SVG + CSS 动画，不额外引依赖）
        if (!document.querySelector('style[data-dsh="' + CSS_TAG + '-anim"]')) {
          const anim = document.createElement('style')
          anim.setAttribute('data-dsh', CSS_TAG + '-anim')
          anim.textContent = '@keyframes dshas-spin{to{transform:rotate(360deg)}}'
          document.head.appendChild(anim)
        }
      } catch (error) { mark('css-fail', error) }
    }

    /* ---------------- 数据 ---------------- */

    const api = {
      workspace: async (session) => {
        const started = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
        const response = await fetch(ROUTE + '?op=workspace&session=' + encodeURIComponent(session), { cache: 'no-store' })
        const body = await response.json()
        try {
          const ms = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) - started
          mark('perf:workspace', JSON.stringify({ kind: 'fetch', ms: Math.round(ms * 10) / 10, bytes: Number(response.headers.get('content-length') || 0), http: response.status, ok: response.ok }))
        } catch (failure) { /* 观测不影响响应 */ }
        return body
      },
      task: (session, taskId) => fetch(ROUTE + '?op=task&session=' + encodeURIComponent(session) + '&taskId=' + encodeURIComponent(taskId), { cache: 'no-store' }).then((r) => r.json()),
      post: (op, payload) => fetch(ROUTE + '?op=' + op, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
      }).then((r) => r.json()),
      image: (abs, version) => ROUTE + '?op=image&path=' + encodeURIComponent(abs) + (version ? '&v=' + encodeURIComponent(version) : ''),
      osopen: (target, mode) => fetch(ROUTE + '?op=osopen', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: target, mode }),
      }).then((r) => r.json()),
      editor: () => fetch(ROUTE + '?op=editor', { cache: 'no-store' }).then((r) => r.json()),
      fileinfo: (session, abs) => fetch(ROUTE + '?op=fileinfo&session=' + encodeURIComponent(session) + '&path=' + encodeURIComponent(abs), { cache: 'no-store' }).then((r) => r.json()),
      textfile: (abs) => fetch(ROUTE + '?op=textfile&path=' + encodeURIComponent(abs), { cache: 'no-store' }).then((r) => r.json()),
      keep: (session, taskId, resultId, index, on) => fetch(ROUTE + '?op=keep', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session, taskId, resultId, index, on }),
      }).then((r) => r.json()),
    }

    function useImageUrl(abs, version) {
      const [url, setUrl] = React.useState('')
      React.useEffect(() => {
        if (typeof abs !== 'string' || abs === '') {
          setUrl('')
          return undefined
        }
        let live = true
        let created = ''
        void (async () => {
          try {
            const response = await fetch(api.image(abs, version), { cache: 'no-store' })
            if (!response.ok) throw new Error('HTTP ' + String(response.status))
            const blob = await response.blob()
            if (!live) return
            created = URL.createObjectURL(blob)
            setUrl(created)
          } catch (error) {
            mark('image-fail', abs + ' :: ' + String(error && error.message))
            if (live) setUrl('')
          }
        })()
        return () => {
          live = false
          if (created !== '') URL.revokeObjectURL(created)
        }
      }, [abs, version])
      return url
    }
    /**
     * 统一缩略图：传 abs 自己取图，或直接传 src（已有 URL）。
     * 取不到时给棋盘格占位（保持布局稳定，不留空洞）。
     */
    function Thumb(props) {
      const S = props.S
      const fetched = useImageUrl(props.abs || '', props.version || '')
      const url = props.src ? props.src : fetched
      const style = props.style || (props.big ? S.fileThumb : S.thumb)
      const zoomable = typeof props.onZoom === 'function' && url !== ''
      const imgStyle = zoomable ? { ...style, cursor: 'zoom-in' } : style
      if (!url) return h('div', { style: { ...style, background: S.checkerSmall } })
      return h('img', {
        src: url, alt: props.alt || '', title: zoomable ? '点击查看大图' : undefined,
        style: imgStyle,
        onClick: zoomable ? () => props.onZoom(url, props.abs) : undefined,
      })
    }

/**
     * 大图查看：点缩略图/合成图打开，全屏遮罩 + 等比铺满。
     * 点任意位置、按 Esc、点 × 都能关。zIndex 高于弹窗（10000）。
     */
    /** 复选：原生 input 只在这里出现一次（主题化外观 + 整行可点）。 */

    

    function EyeIcon(props) {
      const open = props.open
      const paths = open
        ? ['M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z']
        : ['M4 4l16 16', 'M9.9 5.2A10.4 10.4 0 0 1 12 5c6.4 0 10 6 10 6a17 17 0 0 1-3.3 3.7', 'M6.2 7.4A17 17 0 0 0 2 11s3.6 6 10 6a10 10 0 0 0 3.4-.6']
      const children = paths.map((d, index) => h('path', { key: index, d }))
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      }, children)
    }

    /* ---------------- 评审视图 ---------------- */

    

    /**
     * 流程状态图（SVG 版）：节点、箭头、回环都在同一张 SVG 里算坐标，
     * 不再用文本箭头拼接 —— 窄面板自动切成竖排。
     * 左键节点 = 跳到该段；右键 = 在下方展开详情卡（参数/耗时/结果/操作记录）。
     */
    
    // 阶段类型（kind）→ 中文名：自定义模板按 kind 解释

    

    /** 节点详情：把"这里发生过什么"摊平成键值对。 */
    

/** 交付详情弹窗：概要 / 保留清单 / 评审依据 / 文件清单（sha256）/ 预览。 */
    /** 环境体检：把 assets_doctor 的逐项结果摊开（用户能看到缺什么、怎么补）。 */
    

    /** 定位弹窗：在画布上拖动某层，确认相对位置（P2）。用 div+img 叠放，不新建 canvas。 */

    /** 只读：把层栈按顺序合成一张图（不参与勾选，不写数据）。 */

    /** 只读文本查看：JSON 自动格式化、可复制、可拖拽调尺寸。 */
    

    

    

    /** SVG 旋转指示器：运行中状态用（不引第三方动画库）。 */

/**
     * 资源选择弹窗：选目录 → 网格预览 → 点一张确认；也能直接粘路径，或从"最近用过"里挑。
     */
    

/**
     * 渲染错误边界：任何一段面板渲染抛异常时，显示错误文本并写进 client.log，
     * 而不是让整块面板白屏（白屏时连"哪里错了"都拿不到）。
     */
    const Boundary = typeof React.Component === 'function'
      ? class BoundaryClass extends React.Component {
        constructor(props) {
          super(props)
          this.state = { error: null }
        }
        static getDerivedStateFromError(error) {
          return { error }
        }
        componentDidCatch(error, info) {
          mark('render-crash', String(this.props.where || '') + ' :: ' + String((error && error.stack) || error).slice(0, 400))
        }
        render() {
          if (this.state.error) {
            const S = this.props.S || getStyles()
            return h('div', { style: { padding: 12, color: S.danger, fontFamily: S.fontCode, fontSize: S.fontSm, whiteSpace: 'pre-wrap' } },
              '渲染出错（已写进 client.log）：\n' + String((this.state.error && this.state.error.message) || this.state.error))
          }
          return this.props.children
        }
      }
      : (props) => props.children

    /**
     * 展示行的文本：**按可用宽度自适应**——CSS 两行截断（不是按字符数硬切）。
     * 面板变窄/变宽时行数不变、可见内容随宽度变化；完整内容用主题化 Tip 悬停查看。
     * 参数 JSON 里全是绝对路径，直接铺开会把整行撑爆。
     */
    const ROW_TEXT_TIP_MIN = 80
    function displayRowText(S, row) {
      const full = String(row.value === undefined || row.value === null ? '' : row.value)
      const head = row.label ? row.label + ' ' : ''
      const text = head + full
      const clamp = {
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        wordBreak: 'break-all',
        lineHeight: S.lhBody,
        maxWidth: '100%',
      }
      const body = h('span', { style: clamp }, text)
      if (full.length < ROW_TEXT_TIP_MIN) return body
      return h(Tip, { S, text }, h('span', { style: { display: 'block', minWidth: 0, maxWidth: '100%', cursor: 'help' } }, body))
    }

    /** 列表里的"可展开卡片"：同一时间只展开一条，展开态用 railW 竖条 + 加深描边。 */
    function listCardStyle(S, expanded) {
      return {
        background: S.card,
        border: S.borderWidth + ' solid ' + (expanded ? S.line3 : S.line2),
        borderLeft: expanded ? S.railW + ' solid ' + S.keepAccent : S.borderWidth + ' solid ' + S.line2,
        borderRadius: S.radiusMd,
        padding: expanded ? '8px 10px 8px 7px' : '8px 10px',
        marginBottom: 6,
      }
    }

    function stageRow(S, label, body, stageId) {
      return h('div', { key: label, style: S.row, 'data-ls-stage': stageId || label }, [
        h('div', { key: 'n', style: S.stageName }, label),
        h('div', { key: 'b', style: S.stageBody }, body),
      ])
    }

    const TaskDetail = createTaskDetail({ api, refreshBus, Thumb, EyeIcon, copyText, displayRowText, listCardStyle, stageRow, dotColor })

    function dotColor(status, S) {
      if (status === 'done') return S ? S.ok : 'var(--dsw-alias-state-success-primary)'
      if (status === 'needs-fix' || status === 'blocked' || status === 'expired') return S ? S.warn : 'var(--dsw-alias-state-warn-primary)'
      if (status === 'running') return S ? S.accent : 'var(--dsw-alias-button-primary-fill)'
      if (status === 'active') return S ? S.accent : 'var(--dsw-alias-button-primary-fill)'
      return S ? S.muted : 'currentColor'
    }

    const Panel = createPanel({ api, Thumb, Boundary, dotColor, TaskDetail })

    function PanelGlyph(props) {
      const size = (props && props.size) || 16
      const paths = ['M12 3 21 8l-9 5-9-5 9-5Z', 'm3 12 9 5 9-5', 'm3 16 9 5 9-5']
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round', 'aria-hidden': 'true',
      }, paths.map((d, index) => h('path', { key: index, d })))
    }

    function PaneBody(props) {
      // 渲染打点：确认宿主到底有没有把正文槽交给本插件
      const [logged] = React.useState(() => {
        const sid = props && props.sessionId ? String(props.sessionId) : '(no-session)'
        mark('pane-render', sid)
        return true
      })
      return h(Panel, props)
    }

    // 供离线渲染冒烟使用（tmp/render_probe.cjs）：不参与插件运行时
const __internals = { Btn, Boundary, EnvModal, Field, FlowModal, flowDetailRows, flowNodes, Icon, Lightbox, Modal, Panel, PaneBody, ResourcePicker, ReviewView, EyeIcon, Select, TaskDetail, Thumb, ExportDirControl, ExportDirHistory, ExportHistoryPanel, StageSection, SpriteTaskView, AudioTaskView, ProjectBoard, VirtualList, SceneCodeLayers, SceneMaterialLibrary, SceneMaterialCreateDialog, SceneActorPanel, SceneClipsPanel, SceneContentTabs, SceneGroupsPanel, FlowBoard, TaskSearchPanel, TaskBulkBar, TabStrip, RadioGroup, DisclosureButton, EntryLink, formatJavaScriptPreview, SceneSettingsForm, InputAssetPicker, SpriteImportCapabilityDialog, makeStyles, TOKENS }

    return {
      __internals,
      inject: ['slots', 'sidebarRightTabs'],
      apply(ctx) {
        const KEY = VARIANT.singletonKey
        const scope = typeof globalThis === 'undefined' ? {} : globalThis
        const previous = scope[KEY]
        if (previous !== undefined && previous.build === BUILD) {
          mark('skip-same-build', BUILD)
          return
        }
        if (previous !== undefined && typeof previous.dispose === 'function') {
          try { previous.dispose(); mark('dispose-previous', previous.build) } catch (error) { mark('dispose-failed', error) }
        }
        mark('apply-start', BUILD + ' ' + VARIANT.id)
        ensureStyle()
        // 自检：确认样式表真的被写进页面（否则热更新后 CSS 不生效，白排查半天）
        try {
          const cssTag = document.querySelector('style[data-dsh="' + CSS_TAG + '"]')
          const cssText = (cssTag && cssTag.textContent) || ''
          mark('css-check', cssTag === null
            ? 'missing'
            : cssText.length + ' ' + (cssText.indexOf('outline:0!important') >= 0 ? 'has-outline0' : 'NO-outline0'))
        } catch (error) { mark('css-check-fail', error) }

        // 资源加载失败探针：把 404 的具体 URL 记进 client.log（控制台只给一句话，看不出是谁）
        try {
          if (scope.__lsResWatch !== true) {
            scope.__lsResWatch = true
            window.addEventListener('error', (event) => {
              const target = event && event.target
              const url = target && (target.currentSrc || target.src || target.href || '')
              if (typeof url === 'string' && url !== '') {
                mark('res-error', (target.tagName || '?') + ' ' + url.slice(0, 300))
              }
            }, true)
          }
        } catch (error) { mark('res-watch-fail', error) }

        try {
          const nav = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
          if (nav && typeof nav.pickDirectory === 'function') {
            setDirectoryPicker(() => nav.pickDirectory())
            mark('pickdir-ok', 'native')
          } else {
            mark('pickdir-missing', typeof nav)
          }
          // uiWorkspace 可能在插件 apply 之后才就绪；点击时再向 ctx 取，别固化作废的 nav。
          setSessionOpener((sessionId) => {
            const liveNav = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
            if (!liveNav || typeof liveNav.openSession !== 'function') return false
            liveNav.openSession(sessionId)
            return true
          })
          mark('session-open-hook', 'lazy-uiWorkspace')
        } catch (error) { mark('session-open-fail', error) }

        const disposers = []
        const keep = (disposable) => { if (disposable) disposers.push(disposable) }
        try {
          keep(ctx.sidebarRightTabs.register({
            id: TAB_ID,
            kind: KIND,
            priority: 'extension',
            title: () => t('title'),
            guide: [{ id: KIND, title: () => t('title'), description: () => t('desc'), icon: PanelGlyph, order: 20 }],
          }))
          mark('tabs-ok', KIND)
        } catch (error) { mark('tabs-fail', error) }

        try {
          keep(ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, PaneBody)))
          mark('pane-ok', TAB_ID)
        } catch (error) { mark('pane-fail', error) }

        // 兜底：宿主解析正文时用 definition.id，取不到该类型时退化成 tab.kind。
        // 两个 key 都登记一份，避免"类型在、正文却显示不可用"。
        try {
          keep(ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({ name: 'sidebar.right.pane.tab', key: KIND }, PaneBody)))
          mark('pane-ok-kind', KIND)
        } catch (error) { mark('pane-fail-kind', error) }

        try {
          keep(ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
            name: 'sidebar.right.pane.tab.title', key: TAB_ID,
          }, () => h('span', null, t('title')))))
          mark('title-ok', TAB_ID)
        } catch (error) { mark('title-fail', error) }

        scope[KEY] = {
          build: BUILD,
          dispose: () => {
            for (const disposable of disposers) {
              try {
                if (typeof disposable.dispose === 'function') disposable.dispose()
                else if (typeof disposable === 'function') disposable()
              } catch (error) { /* 撤销失败不影响新注册 */ }
            }
          },
        }
        mark('apply-done', BUILD + ' ' + VARIANT.id)
      },
      App: Panel,
    }
}
