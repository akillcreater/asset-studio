/** 字体资产的字样预览：把资产版本作为 FontFace 载入后，用真实字体绘一行示例。 */
import { React, h } from '../react.js'
import { loadSceneFontAssets, sceneFontFamily } from './scene-fonts.js'

export function FontGlyphPreview(props) {
  const S = props.S
  const api = props.api
  const [tick, setTick] = React.useState(0)
  const [failed, setFailed] = React.useState(false)
  const family = sceneFontFamily('asset:' + props.fontId + '@v' + props.version)
  React.useEffect(() => {
    setFailed(false)
    if (!api || !props.fileAbs) return undefined
    return loadSceneFontAssets(api, [{ family, fileAbs: props.fileAbs, sha256: props.sha256 || '' }], () => setTick((value) => value + 1), () => setFailed(true))
  }, [api, family, props.fileAbs, props.sha256])
  return h('div', {
    'data-probe': props.probe || 'font-glyph-preview', 'data-font-ready': tick > 0 ? '1' : '0',
    title: failed ? '字体加载失败' : String(props.title || props.sample || ''),
    style: { display: 'grid', placeItems: 'center', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', ...S.type.sectionTitle, fontFamily: family, opacity: failed ? 0.45 : 1, ...(props.style || {}) },
  }, props.sample || '字月 Aa')
}
