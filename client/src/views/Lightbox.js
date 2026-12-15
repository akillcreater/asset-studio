/**
 * 全屏看图（从 app.js 抽出）：等比铺满 / Esc / 点遮罩关闭。
 */
import { React, h } from '../react.js'
import { getStyles } from '../tokens.js'
import { Btn, Icon, useModalStackLayer } from '../controls.js'
import { mark } from '../log.js'

export const NEED = ['api']

export function Lightbox(props) {

      const api = props.api
  const S = props.S || getStyles()
      const [resolved, setResolved] = React.useState('')
      const [alpha, setAlpha] = React.useState('')
      const [bg, setBg] = React.useState(() => {
        try { return window.localStorage.getItem('dshas.lightboxBg') || 'theme' } catch (error) { return 'theme' }
      })
      const pickBg = (next) => {
        setBg(next)
        try { window.localStorage.setItem('dshas.lightboxBg', next) } catch (error) { /* 存不住就算了 */ }
      }
      const open = props.open === true
  const stackTop = useModalStackLayer(open)

      React.useEffect(() => {
        if (!open) return undefined
        let live = true
        // abs 优先：用路径 + 版本号重新取，避免显示点开缩略图时缓存的旧图
        if (props.src && !props.abs) { setResolved(props.src); return () => { live = false } }
        setResolved('')
        if (!props.abs) return () => { live = false }
        void fetch(api.image(props.abs, props.version), { cache: 'no-store' }).then(async (response) => {
          if (!response.ok) throw new Error('HTTP ' + String(response.status))
          const blob = await response.blob()
          if (live) setResolved(URL.createObjectURL(blob))
        }).catch((error) => { mark('lightbox-fail', error) })
        return () => { live = false }
      }, [open, props.src, props.abs, props.version])

      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape' && props.onClose) props.onClose()
          else if (event.key === 'ArrowLeft' && props.onPrev) { event.preventDefault(); props.onPrev() }
          else if (event.key === 'ArrowRight' && props.onNext) { event.preventDefault(); props.onNext() }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open, props.onClose, props.onPrev, props.onNext])

      // 检测这张图到底有没有透明通道（缩到 256 宽采样，够快也够准）
      React.useEffect(() => {
        if (!open || !resolved) { setAlpha(''); return undefined }
        let live = true
        const image = new Image()
        image.onload = () => {
          try {
            const width = Math.min(image.naturalWidth || 256, 256)
            const height = Math.max(1, Math.round((image.naturalHeight || 256) * (width / (image.naturalWidth || 256))))
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const context = canvas.getContext('2d')
            context.drawImage(image, 0, 0, width, height)
            const data = context.getImageData(0, 0, width, height).data
            let transparent = 0
            for (let i = 3; i < data.length; i += 4) if (data[i] < 250) transparent += 1
            const total = data.length / 4
            if (live) setAlpha(transparent === 0 ? '不透明' : '含透明 ' + Math.round((transparent * 100) / total) + '%')
          } catch (error) { if (live) setAlpha('') }
        }
        image.onerror = () => { if (live) setAlpha('') }
        image.src = resolved
        return () => { live = false }
      }, [open, resolved])

      if (!open || !stackTop) return null
      const overlay = { position: 'fixed', inset: 0, zIndex: 10000, background: S.mask, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'zoom-out' }
      const figure = { maxWidth: '92vw', maxHeight: '92vh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }
      const fitStyle = props.fit ? { width: '90vw', height: '80vh', imageRendering: 'pixelated' } : {}
      const children = [h('img', {
        key: 'img', src: resolved, alt: props.title || '',
        style: {
          maxWidth: '90vw', maxHeight: '84vh', objectFit: 'contain', borderRadius: S.radiusSm,
          background: bg === 'theme' ? S.bg : bg === 'white' ? S.reviewWhite : bg === 'black' ? S.reviewBlack : bg === 'magenta' ? S.reviewMagenta : S.checker,
          ...fitStyle,
        },
      })]
      const caption = [props.title || '', props.caption || '']
      if (alpha !== '') caption.push(alpha)
      {
        const bgOptions = [['theme', '主题'], ['checker', '棋盘'], ['white', '白'], ['black', '黑'], ['magenta', '检漏']]
        children.push(h('div', { key: 'bar', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center', background: S.float, borderRadius: 999, padding: '5px 10px' } }, [
          ...(props.onPrev || props.onNext ? [
            h(Btn, { key: 'prev', variant: 'mini', 'data-probe': 'lightbox-prev', disabled: !props.onPrev, onClick: props.onPrev }, '← 上一帧'),
            h('span', { key: 'nav', style: { color: S.text, fontSize: S.fontSm, whiteSpace: 'nowrap' } }, props.navLabel || ''),
            h(Btn, { key: 'next', variant: 'mini', 'data-probe': 'lightbox-next', disabled: !props.onNext, onClick: props.onNext }, '下一帧 →'),
          ] : []),
          h('span', {
            key: 't',
            style: { color: S.text, fontSize: S.fontSm, background: S.float, padding: '2px 10px', borderRadius: 999 },
          }, caption.filter(Boolean).join(' · ')),
          ...bgOptions.map(([id, label]) => h(Btn, {
            key: id, variant: 'mini', selected: bg === id,
            // 未选中：去掉基础描边与焦点环——点过/没点过必须长得一样，只有选中项有框
            style: bg === id ? undefined : { border: 'none', outline: 'none' },
            // 点完失焦，避免"点过但没选中"留下第二圈框
            onClick: () => pickBg(id),
          }, label)),
        ]))
      }
      return h('div', { style: overlay, onClick: props.onClose, role: 'dialog', 'aria-modal': true, 'aria-label': props.title || '查看大图', 'data-probe': 'lightbox' }, h('div', { style: figure, onClick: (event) => event.stopPropagation() }, children))
    }
