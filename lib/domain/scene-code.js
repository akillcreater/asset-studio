/**
 * 导演台代码层（5.40.53）：一个很小的确定性显示列表。
 *
 * 代码层文件是函数体：拿到 args，返回 draw ops 数组（或 {ops: [...]}）。
 * 浏览器 Canvas 预览与 Host 渲染器消费同一组 ops；不要求用户学习 API 之外的东西。
 */

const HEX_COLOR = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i
const TYPES = new Set(['rect', 'circle', 'line', 'polygon', 'polyline', 'text'])
const FONT_ASSET_REF = /^asset:(as-\d+)@v([1-9]\d*)$/

export function sceneFontRef(value) {
  const match = typeof value === 'string' ? FONT_ASSET_REF.exec(value) : null
  if (!match) return null
  return { assetId: match[1], assetVersion: Number(match[2]), ref: value }
}

export function sceneFontFamily(value) {
  const ref = sceneFontRef(value)
  return ref ? 'asfont-' + ref.assetId + '-v' + ref.assetVersion : String(value || 'sans-serif')
}

function finite(value, label) {
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(label + ' 必须是有限数字：' + String(value))
  return number
}

function checkPoint(points, label) {
  if (!Array.isArray(points) || points.length === 0) throw new Error(label + ' 需要 points: [[x,y], ...]')
  return points.map((point, index) => [finite(point && point[0], label + '[' + index + '].x'), finite(point && point[1], label + '[' + index + '].y')])
}

function checkColor(value, label, required) {
  if (value === undefined) {
    if (required) throw new Error(label + ' 必填')
    return
  }
  if (!HEX_COLOR.test(String(value))) throw new Error(label + ' 只支持 #rrggbb 或 #rrggbbaa：' + String(value))
}

function checkStyle(op, label, paintRequired, strokeRequired) {
  checkColor(op.fill, label + '.fill', false)
  checkColor(op.stroke, label + '.stroke', strokeRequired)
  if (paintRequired && op.fill === undefined && op.stroke === undefined) throw new Error(label + ' 需要 fill 或 stroke 至少一个')
  if (op.strokeWidth !== undefined) {
    if (finite(op.strokeWidth, label + '.strokeWidth') <= 0) throw new Error(label + '.strokeWidth 必须 > 0')
  }
  if (op.alpha !== undefined) {
    const alpha = finite(op.alpha, label + '.alpha')
    if (alpha < 0 || alpha > 1) throw new Error(label + '.alpha 要在 0–1')
  }
}

/** 校验并返回纯 JSON 可序列化的 draw ops。 */
export function validateSceneCodeOps(value) {
  const ops = Array.isArray(value) ? value : (value && Array.isArray(value.ops) ? value.ops : null)
  if (!ops) throw new Error('代码层必须返回 ops 数组，或 {ops:[...]}')
  if (ops.length > 2000) throw new Error('代码层一帧最多 2000 个 draw op')
  return ops.map((raw, index) => {
    const label = 'op[' + index + ']'
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(label + ' 必须是对象')
    const type = String(raw.type || '')
    if (!TYPES.has(type)) throw new Error(label + ' 未知 type：' + type + '（可用 rect / circle / line / polygon / polyline / text）')
    const op = { ...raw, type }
    if (type === 'rect') {
      finite(op.x, label + '.x'); finite(op.y, label + '.y'); finite(op.w, label + '.w'); finite(op.h, label + '.h')
      if (op.w < 0 || op.h < 0) throw new Error(label + ' rect 宽高不能为负')
      checkStyle(op, label, true, false)
    } else if (type === 'circle') {
      finite(op.cx, label + '.cx'); finite(op.cy, label + '.cy'); const r = finite(op.r, label + '.r'); if (r < 0) throw new Error(label + '.r 不能为负')
      checkStyle(op, label, true, false)
    } else if (type === 'line') {
      finite(op.x1, label + '.x1'); finite(op.y1, label + '.y1'); finite(op.x2, label + '.x2'); finite(op.y2, label + '.y2')
      checkStyle(op, label, false, true)
    } else if (type === 'polygon' || type === 'polyline') {
      op.points = checkPoint(op.points, label)
      if (type === 'polygon' && op.points.length < 3) throw new Error(label + ' polygon 至少 3 个点')
      if (type === 'polyline' && op.points.length < 2) throw new Error(label + ' polyline 至少 2 个点')
      checkStyle(op, label, type === 'polygon', type === 'polyline')
    } else if (type === 'text') {
      finite(op.x, label + '.x'); finite(op.y, label + '.y'); finite(op.size, label + '.size'); if (op.size <= 0) throw new Error(label + '.size 必须 > 0')
      if (typeof op.text !== 'string') throw new Error(label + '.text 必须是字符串')
      if (op.align !== undefined && !['left', 'center', 'right'].includes(op.align)) throw new Error(label + '.align 只能是 left / center / right')
      if (op.font !== undefined && !['sans-serif', 'serif', 'monospace'].includes(op.font) && !sceneFontRef(op.font)) throw new Error(label + '.font 只能是 sans-serif / serif / monospace，或 asset:as-0001@v1 字体资产引用')
      if (op.weight !== undefined && !['normal', 'bold'].includes(op.weight)) throw new Error(label + '.weight 只能是 normal / bold')
      checkColor(op.color, label + '.color', true)
      if (op.alpha !== undefined) { const a = finite(op.alpha, label + '.alpha'); if (a < 0 || a > 1) throw new Error(label + '.alpha 要在 0–1') }
    }
    return op
  })
}

const compiled = new Map()

function compile(code) {
  const source = String(code || '')
  if (compiled.has(source)) return compiled.get(source)
  let fn
  try {
    fn = new Function('args', '"use strict";\n' + source)
  } catch (failure) {
    throw new Error('代码层语法错误：' + String((failure && failure.message) || failure))
  }
  if (compiled.size > 200) compiled.clear()
  compiled.set(source, fn)
  return fn
}

/** 执行一层代码，返回校验后的 draw ops。 */
export function evaluateSceneCodeLayer(layer, context) {
  const fn = compile(layer.code)
  const args = {
    frame: context.frame, localFrame: context.localFrame, fps: context.fps,
    width: context.width, height: context.height, durationFrames: context.durationFrames,
    layerId: layer.layerId, params: layer.params || {},
  }
  let value
  try { value = fn(args) } catch (failure) { throw new Error('代码层 ' + layer.layerId + ' 第 ' + context.frame + ' 帧运行错误：' + String((failure && failure.message) || failure)) }
  try { return validateSceneCodeOps(value) } catch (failure) { throw new Error('代码层 ' + layer.layerId + ' 第 ' + context.frame + ' 帧 draw ops 无效：' + String((failure && failure.message) || failure)) }
}
