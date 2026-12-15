/**
 * 拆层画布（从 app.js 抽出）：本轮合成图 / 图层列表 / 勾选保留 / 定位 / 派生。
 * Thumb 与 Lightbox 由外层传入（取图与全屏查看仍走 app）。
 */
import { React, h } from '../react.js'
import { Btn, Icon, Modal, useStoredSize } from '../controls.js'
import { mark } from '../log.js'
import { PreviewToolbar } from './PreviewToolbar.js'
import { refreshGitState } from '../git-state.js'
import { debug, info } from '../trace.js'
import { usePersistedState } from '../persist.js'

export const NEED = ['api', 'fill', 't', 'refreshBus', 'EyeIcon', 'Thumb', 'Lightbox']

export function ReviewView(props) {
  const api = props.api
  const fill = props.fill
  const t = props.t
  const Thumb = props.Thumb
  const Lightbox = props.Lightbox
  const EyeIcon = props.EyeIcon
  const refreshBus = props.refreshBus
      // 「原始」是覆盖性操作：先点一次变成「确认恢复」，3 秒后再点才执行
      const [pendingOriginal, setPendingOriginal] = React.useState('')
      const S = props.S
      const [stackSize, setStackSize] = useStoredSize('stack', { w: 340, h: 0 })
      const session = props.session
      const taskId = props.taskId
      const result = props.result
      const layerList = result.layers || []
  React.useEffect(() => {
    debug('review-result', result.id + ' differs=[' + layerList.filter((layer) => layer.originalDiffers === true).map((layer) => layer.index).join(',') + '] dirty=[' + (props.dirty || []).join(',') + '] count=' + layerList.length)
  }, [result])

      const [images, setImages] = React.useState(null)
      const uiKey = String(props.taskId || '') + ':' + String(result.id || '')
  const [visibility, setVisibility] = usePersistedState('review:' + uiKey + ':visibility', {})
      const [note, setNote] = React.useState((result.review && result.review.note) || '')
      const [message, setMessage] = React.useState('')
      const [error, setError] = React.useState('')
      // 默认收起：展开轮次只是看结果，图层面板按需打开（点「图层栈」或按 L）
      const [stackOpen, setStackOpen] = usePersistedState('review:' + uiKey + ':stackOpen', false)
      const [zoom, setZoom] = React.useState(null)
      // 预览画框：内容（裁到可见层并集）vs 画布（任务 canvas 坐标）
      const [frame, setFrame] = React.useState(() => {
        try { return localStorage.getItem('ls-preview-frame') === 'canvas' ? 'canvas' : 'content' } catch (error) { return 'content' }
      })
      const frameMode = props.frameLock || frame
      const [frameView, setFrameView] = React.useState(null)

      const canvasRef = React.useRef(null)

      React.useEffect(() => {
        let live = true
        const urls = []
        void (async () => {
          try {
            const loaded = []
            for (const layer of layerList) {
              const response = await fetch(api.image(layer.abs), { cache: 'no-store' })
              if (!response.ok) throw new Error('HTTP ' + String(response.status))
              const blob = await response.blob()
              const url = URL.createObjectURL(blob)
              urls.push(url)
              const image = await new Promise((resolve, reject) => {
                const element = new Image()
                element.onload = () => resolve(element)
                element.onerror = () => reject(new Error('decode failed: ' + layer.path))
                element.src = url
              })
              // 整份 layer 展开：hasOriginal / missing 等标记不能在这里被挑字段挑掉
              loaded.push({ ...layer, url, image })
            }
            if (!live) return
            setImages(loaded)
            const picked = (result.review && result.review.selected) || []
            const initial = {}
            for (const layer of loaded) {
              const empty = typeof layer.alpha_max === 'number' && layer.alpha_max < 60
              initial[layer.index] = picked.length === 0 ? !empty : picked.includes(layer.index)
            }
            setVisibility(initial)
            mark('review-open', taskId + ' ' + result.id)
          } catch (failure) {
            mark('review-fail', failure)
            if (live) setError(String((failure && failure.message) || failure))
          }
        })()
        return () => {
          live = false
          for (const url of urls) URL.revokeObjectURL(url)
        }
      }, [result.id])

      React.useEffect(() => {
        const canvas = canvasRef.current
        if (canvas === null || images === null || images.length === 0) return
        const base = images[0].image
        // P3 之后层文件是裁剪过的：画布用 task.canvas，每层按 trim 摆回原位（不能再拉伸到画布）
        const canvasSize = props.canvas || { w: base.naturalWidth || 1, h: base.naturalHeight || 1 }
        // 可见层的并集（内容框）；没有 trim 的层按自身像素尺寸放在 (0,0)
        let view = { x: 0, y: 0, w: canvasSize.w || 1, h: canvasSize.h || 1 }
        if (frameMode === 'content') {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
          for (const layer of images) {
            if (visibility[layer.index] !== true) continue
            const box = layer.trim && layer.trim.w && layer.trim.h
              ? layer.trim
              : { x: 0, y: 0, w: layer.image.naturalWidth || 1, h: layer.image.naturalHeight || 1 }
            minX = Math.min(minX, box.x); minY = Math.min(minY, box.y)
            maxX = Math.max(maxX, box.x + box.w); maxY = Math.max(maxY, box.y + box.h)
          }
          if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
            view = { x: Math.round(minX), y: Math.round(minY), w: Math.round(maxX - minX), h: Math.round(maxY - minY) }
          }
        }
        canvas.width = view.w
        canvas.height = view.h
        const ctx = canvas.getContext('2d')
        if (ctx === null) return
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        for (const layer of images) {
          if (visibility[layer.index] !== true) continue
          const box = layer.trim && layer.trim.w && layer.trim.h
            ? layer.trim
            : { x: 0, y: 0, w: canvas.width, h: canvas.height }
          ctx.drawImage(layer.image, box.x, box.y, box.w, box.h)
        }
        setFrameView(view)
      }, [images, visibility, props.canvas, frameMode])

      React.useEffect(() => {
        if (!stackOpen) return undefined
        const onKey = (event) => { if (event.key === 'Escape') setStackOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [stackOpen])

      const visibleIndices = (images || []).filter((layer) => visibility[layer.index] === true).map((layer) => layer.index)
      const visibleCount = visibleIndices.length

      const showAll = (value) => {
        const next = {}
        for (const layer of images || []) next[layer.index] = value
        setVisibility(next)
      }

      const metaParts = []
      metaParts.push(h('span', { key: 'id', style: { font: '12px ui-monospace,monospace' } }, result.id))
      metaParts.push(h('span', { key: 'layers', style: S.badge }, fill(t('layers'), { count: layerList.length })))
      if (result.elapsedMs) metaParts.push(h('span', { key: 'el', style: S.hint }, fill(t('sec'), { sec: Math.round(result.elapsedMs / 1000) })))
      if (result.reconstruction && result.reconstruction.mean_abs_diff !== undefined) {
        metaParts.push(h('span', { key: 're', style: S.hint }, fill(t('recon'), { value: result.reconstruction.mean_abs_diff })))
      }
      if (result.workbenchOrigin) {
        const wo = result.workbenchOrigin
        const label = wo.kind === 'pipeline' ? '管线 ' + (wo.pipelineId || '') : (wo.kind === 'session' ? '会话 ' + (wo.sessionKey || '') : '')
        metaParts.push(h('span', { key: 'wb', style: S.hint, title: '来自工作台过程层（已复制进正式轮次）' },
          '来源：工作台' + (label ? ' / ' + label : '') + ' · ' + String(wo.relative || '')))
      }

      const stackRows = (images === null ? [] : images.slice().reverse()).map((layer) => {
        const on = visibility[layer.index] === true
        const empty = typeof layer.alpha_max === 'number' && layer.alpha_max < 60
        const eye = h(Btn, {
          key: 'eye', type: 'button', style: S.eye, variant: 'icon', 'aria-pressed': on ? 'true' : 'false',
          onClick: () => setVisibility((current) => ({ ...current, [layer.index]: current[layer.index] !== true })),
        }, h(EyeIcon, { open: on }))
        const thumb = h(Thumb, {
          key: 'th', src: layer.url, S, style: S.layerThumb, version: [layer.sha256, layer.mtimeMs, layer.size].filter((part) => part !== undefined && part !== '' && part !== 0).join(':') || props.imgVersion || '',
          onZoom: (url, abs) => setZoom({ src: abs ? '' : url, abs: abs || '', version: props.imgVersion || '', title: 'layer_' + String(layer.index).padStart(2, '0') }),
        })
        const layerMissing = layer.missing === true
        const layerDirty = (props.dirty || []).indexOf(layer.path) >= 0
        const name = h('span', { key: 'nm', style: { ...S.layerName, color: layerDirty ? S.warn : undefined } },
          'layer_' + String(layer.index).padStart(2, '0')
            + (layerMissing ? ' · 文件缺失' : layerDirty ? ' · 未提交' : ''))
        const editBtn = h(Btn, {
          key: 'ed', variant: 'mini', disabled: layerMissing, title: layerMissing ? '文件不在磁盘上，先恢复或重跑这一轮' : undefined,
          onClick: () => { void api.post('osopen', { path: layer.abs, mode: 'editor' }).then((body) => { if (body && body.error) setError(body.error) }) },
        }, '编辑')
        const deriveBtn = typeof props.onDerive === 'function'
          ? h(Btn, {
            key: 'dr', variant: 'mini',
            'data-probe': 'layer-derive',
            title: '以此层再生成新轮次（clean：用自身 alpha 当 mask）',
            onClick: () => props.onDerive(result.id, layer.index),
          }, '再生成')
          : null
        // 更新/回退只在「未提交」时出现：没改动就没有可提交/可回退的东西
        const note2 = (text) => {
          if (typeof props.onMessage === 'function') props.onMessage(text)
          else setError(text)
        }
        const originalKey = String(layer.index)
        const originalPending = pendingOriginal === originalKey
        const originalBtn = layer.originalDiffers === true && !layerMissing
          ? h(Btn, {
            key: 'og', variant: originalPending ? 'primary' : 'mini', 'data-probe': 'layer-original',
            title: originalPending
              ? '再点一次确认：用原始版本覆盖当前内容（确认会失效）'
              : '恢复为这层刚产出时的内容（原始快照）',
            onPointerDown: (event) => { if (event) event.stopPropagation() },
            onClick: () => {
              mark('original-click', originalKey + (originalPending ? ' confirm' : ' first'))
              if (!originalPending) {
                setPendingOriginal(originalKey)
                if (typeof props.onMessage === 'function') props.onMessage('再点一次「确认恢复」才会用原始版本覆盖这一层')
                return
              }
              setPendingOriginal('')
              void api.post('original', { session, path: layer.abs }).then((body) => {
                if (body && body.error) {
                  if (typeof props.onMessage === 'function') props.onMessage(body.error)
                  return
                }
                if (typeof props.onMessage === 'function') props.onMessage(body.message || '已恢复原始版本；确认已失效，请重新确认这版')
                refreshBus.emit()
                if (typeof props.onChanged === 'function') props.onChanged()
                info('review-original', result.id + '#' + layer.index)
                refreshGitState()
              })
            },
          }, originalPending ? '确认恢复' : '原始')
          : null

        const revertBtn = layerDirty && !layerMissing
          ? h(Btn, {
            key: 'rv', variant: 'mini', 'data-probe': 'layer-revert',
            title: '丢弃这一层未提交的改动（git checkout）',
            onClick: () => { void api.post('revert', { session, path: layer.abs }).then((body) => {
              if (body && body.error) { note2(body.error); return }
              note2('已回退到已提交版本')
              refreshBus.emit()
              if (typeof props.onChanged === 'function') props.onChanged()
              info('review-revert', result.id + '#' + layer.index)
              refreshGitState()
            }) },
          }, '回退')
          : null
        const updateBtn = layerDirty ? h(Btn, {
          key: 'up', variant: 'mini',
          onClick: () => { void api.post('update', { session, path: layer.abs, by: 'user' }).then((body) => {
            if (body && body.error) {
              if (typeof props.onMessage === 'function') props.onMessage(body.error)
              else setError(body.error)
              return
            }
            const note = body.confirmInvalidated
              ? '已提交；层内容变了，确认已失效，请重新确认这版'
              : body.layersTouched
                ? '已提交；层哈希已刷新'
                : (body.message || '已更新')
            if (typeof props.onMessage === 'function') props.onMessage(note)
            refreshBus.emit()
            if (typeof props.onChanged === 'function') props.onChanged()
            info('review-update', result.id + '#' + layer.index)
            refreshGitState()
          }) },
        }, '更新') : null
        const noteText = layerMissing ? '' : on ? '' : '· '
        const trimText = layer.trim && layer.trim.w && layer.trim.h ? (' · ' + layer.trim.w + '×' + layer.trim.h + ' @(' + layer.trim.x + ',' + layer.trim.y + ')') : ''
        const note = h('span', { key: 'nt', style: layerMissing ? { ...S.layerNote, color: S.danger } : S.layerNote }, layerMissing ? '文件不在磁盘上（外部删除或移动了）' : noteText + (empty ? t('emptyLayer') : fill(t('alpha'), { min: layer.alpha_min ?? '?', max: layer.alpha_max ?? '?' })) + trimText)
        const kept = (props.keeps || []).some((item) => item.resultId === result.id && item.index === layer.index)
        const keepBtn = h(Btn, {
          key: 'keep', variant: kept ? 'keepOn' : 'mini', 'aria-pressed': kept ? 'true' : 'false',
          disabled: layerDirty || layerMissing,
          title: layerMissing ? '这层文件缺失，不能保留' : layerDirty ? '这层有未提交改动：先「更新」提交或「回退」丢弃，再保留' : kept
            ? '已保留：评审通过后它就是导出物；评审不通过时这份选择会留着，和下一轮对比后再定'
            : '保留这一层：评审通过后作为导出物；不通过时也会留存，供与下一轮对比',
          onClick: () => { if (props.onKeep) props.onKeep(result.id, layer.index, !kept) },
        }, kept ? '已保留' : '保留')
        return h('div', { key: layer.index, style: on ? S.layerRow : { ...S.layerRow, opacity: 0.45 } }, [eye, thumb, name, editBtn, originalBtn, updateBtn, revertBtn, deriveBtn, keepBtn, note].filter(Boolean))
      })

      // B1：一次提交本任务所有未提交改动（外部编辑常一次改多层）
      const dirtyCount = (props.dirty || []).length
      const commitAllBtn = dirtyCount > 0
        ? h(Btn, {
          key: 'ca', variant: 'mini', 'data-probe': 'commit-all',
          title: '提交全部 ' + dirtyCount + ' 个未提交文件（git commit）',
          onClick: () => {
            void api.post('commit', { session, message: 'manual: 面板提交全部改动' }).then((body) => {
              if (body && body.error) {
                if (typeof props.onMessage === 'function') props.onMessage(body.error)
                return
              }
              if (typeof props.onMessage === 'function') props.onMessage('已提交 ' + dirtyCount + ' 个文件：' + (body.message || ''))
              refreshBus.emit()
              info('review-commit', String(dirtyCount))
              refreshGitState()
              if (typeof props.onChanged === 'function') props.onChanged()
            })
          },
        }, '提交全部 ' + dirtyCount)
        : null
      const headParts = [
        h('span', { key: 'tt', style: S.ddTitle }, t('stack') + ' · ' + visibleCount + '/' + (images || []).length),
        h('span', {
          key: 'keepsum', style: { ...S.hint, flex: '0 0 auto', color: (props.keeps || []).length ? S.keepAccent : S.muted },
        }, '本轮保留 ' + (props.keeps || []).filter((item) => item.resultId === result.id).length + ' · 全局 ' + (props.keeps || []).length),
        h('span', {
          key: 'lg', style: { ...S.hint, flex: '1 1 auto', minWidth: 0, textAlign: 'left' },
          title: '「保留」= 导出候选，可跨轮；「眼睛」只控制看不看',
        }, '保留=导出候选'),
        commitAllBtn,
        h(Btn, { key: 'all', type: 'button', style: S.mini, variant: 'mini', onClick: () => showAll(true) }, t('showAll')),
        h(Btn, { key: 'none', type: 'button', style: S.mini, variant: 'mini', onClick: () => showAll(false) }, t('hideAll')),
      ]
      // 浮层不再做磨砂：直接用 elevation 实心表面（磨砂在深色主题下永远偏暗，见 spec/30-ui.md §5）

      const stackHandle = h('div', {
        key: 'rz', title: '拖动调整宽度',
        onPointerDown: (event) => {
          try { event.preventDefault() } catch (error) { /* 忽略 */ }
          const startX = event.clientX
          const startW = stackSize.w || 340
          const move = (moveEvent) => {
            const next = Math.min(720, Math.max(240, startW - (moveEvent.clientX - startX)))
            setStackSize({ w: next, h: 0 })
          }
          const up = () => {
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', up)
          }
          window.addEventListener('pointermove', move)
          window.addEventListener('pointerup', up)
        },
        style: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', zIndex: 2 },
      })
      const dropdown = h('div', {
        key: 'dd',
        style: { ...S.dropdown, width: 'min(' + (stackSize.w || 340) + 'px, calc(100% - 16px))' },
      }, [

        stackHandle,
        h('div', { key: 'inner', style: S.dropdownInner }, [
          h('div', { key: 'head', style: S.ddHead }, headParts),
          h('div', { key: 'body', className: 'dshas-scroll', style: S.ddBody }, stackRows),
        ]),
      ])

      // 右上工具条：分段控件（内容/画布）+ 图层栈；对比时锁定画布，不显示分段
      const previewBar = h(PreviewToolbar, {
        S, frame, frameLock: props.frameLock,
        stackOpen,
        onToggleStack: () => setStackOpen(!stackOpen),
        visibleCount,
        total: (images || []).length,
        onFrame: (value) => {
          setFrame(value)
          try { localStorage.setItem('ls-preview-frame', value) } catch (error) { /* 忽略 */ }
        },
      })
      const stageChildren = [
        h('canvas', {
          key: 'cv', ref: canvasRef, style: { ...S.canvas, cursor: 'zoom-in' }, 'data-role': 'composite',
          title: '点击查看大图',
          onClick: () => {
            const node = canvasRef.current
            if (node === null) return
            try { setZoom({ src: node.toDataURL('image/png'), title: '合成预览' }) } catch (error) { mark('zoom-fail', error) }
          },
        }),
        previewBar,
        stackOpen ? h('div', { key: 'bd', style: S.backdrop, onClick: () => setStackOpen(false) }) : null,
        stackOpen ? dropdown : null,
      ]

      if (frameView) {
    metaParts.push(h('span', { key: 'fv', style: S.hint }, (frameMode === 'content' ? '内容 ' : '画布 ') + frameView.w + '×' + frameView.h + ' @ (' + frameView.x + ',' + frameView.y + ')'))
  }
  const stage = h('div', { key: 'stage', style: S.stage }, stageChildren)
      // 评审结论统一在「评审段」落笔；这里只负责看图与勾选保留
      const selectedText = visibleIndices.length === 0
        ? '已选：无（等于这轮全不要）'
        : '已选 ' + visibleIndices.length + ' 层：' + visibleIndices.slice().sort((x, y) => x - y).join(', ')
      const actions = h('div', { key: 'act', style: S.actions }, [
        h('span', { key: 'c', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, '勾选「保留」= 这一层要；眼睛只控制看不看'),
        props.onClose ? h(Btn, { key: 'close', type: 'button', style: S.btn, onClick: props.onClose }, t('close')) : null,
      ])

      const children = [
        h('div', { key: 'meta', style: S.resultLine }, metaParts),
        images === null ? h('div', { key: 'ld', style: S.empty }, t('loading')) : stage,
        actions,
        result.reviewStale
          ? h('div', { key: 'stale', style: S.warnLine }, '⚠ 评审之后这些层被外部程序改过：' + ((result.reviewStaleFiles || []).join('、') || '未知') + '，建议重新确认结论')
          : null,
        error !== '' ? h('div', { key: 'err', style: S.error }, fill(t('failed'), { message: error })) : null,
      ]
      children.push(h(Lightbox, {
        key: 'lightbox', S, open: zoom !== null, api,
        src: zoom && zoom.src ? zoom.src : '', abs: zoom && zoom.abs ? zoom.abs : '', version: zoom && zoom.version ? zoom.version : '', title: zoom && zoom.title ? zoom.title : '',
        onClose: () => setZoom(null),
      }))
      return h('div', { style: S.detail }, children)
    }
