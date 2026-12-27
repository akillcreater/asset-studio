/**
 * 只读源码预览的 JS 格式化（B-81 / 5.41.25）。
 *
 * 代码层内容是一段「函数体」（允许顶层 return），不是完整 program：
 * 先包一层临时函数让 Prettier 解析，再把包装首尾剥掉。结果仅用于 TextViewer 显示，
 * 不写文件、不回写 scene.codeLayers——原文与 sha 永远保持原样。
 */
import * as prettier from 'prettier/standalone'
import * as babelPlugin from 'prettier/plugins/babel'
import * as estreePlugin from 'prettier/plugins/estree'

const PREVIEW_WRAP_NAME = '__assetStudioPreview'

export function isJavaScriptPreviewPath(filePath) {
  const raw = String(filePath || '').split(/[?#]/)[0]
  return /\.(?:js|mjs|cjs)$/i.test(raw)
}

function dedentPreviewBody(text) {
  const lines = String(text).split(/\r?\n/)
  let min = Infinity
  for (const line of lines) {
    if (line.trim() === '') continue
    const lead = /^[ \t]*/.exec(line)[0].length
    if (lead < min) min = lead
  }
  if (!Number.isFinite(min) || min === 0) return lines.join('\n').trimEnd()
  return lines.map((line) => (line.trim() === '' ? '' : line.slice(min))).join('\n').trimEnd()
}

export function unwrapFormattedPreview(formatted) {
  const source = String(formatted || '')
  const wrapperStart = 'function ' + PREVIEW_WRAP_NAME + '(args) {\n'
  if (!source.startsWith(wrapperStart)) return null
  const rest = source.slice(wrapperStart.length)
  // 不同运行环境可能让 Prettier 给整段结果多留一层基础缩进（实测 web bundle child indent 4）。
  // 以最后一个 } 为包装尾，不限它前面的缩进；再只读地按最小公共缩进 dedent，不猜固定值。
  const tail = rest.lastIndexOf('}')
  if (tail < 0) return null
  const body = rest.slice(0, tail).replace(/\r?\n[ \t]*$/, '')
  return dedentPreviewBody(body)
}

export async function formatJavaScriptPreview(source) {
  const original = String(source === undefined || source === null ? '' : source)
  if (original.trim() === '') return { ok: true, text: original, changed: false }
  const wrapperStart = 'function ' + PREVIEW_WRAP_NAME + '(args) {\n'
  const wrapped = wrapperStart + original + '\n}\n'
  try {
    const formatted = await prettier.format(wrapped, {
      parser: 'babel', plugins: [babelPlugin, estreePlugin],
      printWidth: 100, tabWidth: 2, semi: false, singleQuote: true, endOfLine: 'lf',
    })
    if (!formatted.startsWith(wrapperStart)) return { ok: false, text: original, error: '格式化结果缺少预览包装头' }
    const text = unwrapFormattedPreview(formatted)
    if (text === null) return { ok: false, text: original, error: '格式化结果缺少预览包装尾' }
    return { ok: true, text, changed: text !== original }
  } catch (failure) {
    return { ok: false, text: original, error: String((failure && failure.message) || failure) }
  }
}
