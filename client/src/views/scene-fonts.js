/** 把 scene.fontAssets 载入浏览器 FontFace，让 code layer 的文字预览和导出用同一套字体。 */
const loadedFontFaces = new Map()

export function sceneFontFamily(value) {
  const match = /^asset:(as-\d+)@v(\d+)$/.exec(String(value || ''))
  return match ? 'asfont-' + match[1] + '-v' + match[2] : String(value || 'sans-serif')
}

export function loadSceneFontAssets(api, fonts, onReady, onError) {
  let cancelled = false
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return () => {}
  const image = api && typeof api['image'] === 'function' ? api['image'] : null
  if (!image) return () => {}
  for (const font of Array.isArray(fonts) ? fonts : []) {
    if (!font || !font.family || !font.fileAbs) continue
    const key = font.family + '|' + String(font.sha256 || '')
    let task = loadedFontFaces.get(key)
    if (!task) {
      try {
        const url = image(font.fileAbs, font.sha256 || '')
        const face = new FontFace(font.family, 'url("' + String(url).replace(/"/g, '%22') + '")')
        task = face.load().then((loaded) => document.fonts.add(loaded))
      } catch (error) { task = Promise.reject(error) }
      loadedFontFaces.set(key, task)
    }
    task.then(() => { if (!cancelled && onReady) onReady() }, (error) => { if (!cancelled && onError) onError('自定义字体加载失败：' + font.family + ' · ' + String(error && error.message || error)) })
  }
  return () => { cancelled = true }
}
