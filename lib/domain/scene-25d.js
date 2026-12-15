/**
 * 导演台 2.5D 透视层（5.40.74）：视觉 clip 的平面卡片投影。
 * 模型：clip 局部矩形 → scale → rotation(Z) → rotationY → rotationX →
 *       translate(x,y,z) → 固定透视 d/(d-z) → scene canvas。
 * 不引入相机、网格、光照或 z 排序；z 只参与投影，不改变 clip 的叠放顺序。
 */

export const DEFAULT_PERSPECTIVE = 1200
export const DEPTH_FIELDS = ['z', 'rotationX', 'rotationY', 'perspective']

export function hasDepthTransform(transform) {
  return Boolean(transform) && DEPTH_FIELDS.some((key) => transform[key] !== undefined)
}

export function validateDepthTransform(transform) {
  if (!hasDepthTransform(transform)) return
  const z = transform.z === undefined ? 0 : Number(transform.z)
  const perspective = transform.perspective === undefined ? DEFAULT_PERSPECTIVE : Number(transform.perspective)
  for (const key of ['z', 'rotationX', 'rotationY', 'perspective']) {
    if (transform[key] !== undefined && !Number.isFinite(Number(transform[key]))) {
      throw new Error('transform.' + key + ' 必须是有限数字：' + String(transform[key]))
    }
  }
  if (z < -10000 || z > 10000) throw new Error('transform.z 要在 -10000–10000')
  if (!(perspective >= 200 && perspective <= 20000)) throw new Error('transform.perspective 要在 200–20000')
  if (!(perspective > z + 1)) throw new Error('transform.perspective 必须大于 z + 1（镜头不能在平面后方）')
}

/** 把 clip 本地像素坐标（中心为原点）投影到 scene canvas 像素。 */
export function projectClipPoint(localX, localY, transform, canvasWidth, canvasHeight) {
  const t = transform || {}
  const scale = t.scale === undefined ? 1 : Number(t.scale)
  const rad = (value) => (Number(value) || 0) * Math.PI / 180
  const zr = rad(t.rotation)
  const xr = rad(t.rotationX)
  const yr = rad(t.rotationY)
  const x = Number(localX) * scale
  const y = Number(localY) * scale
  // rotation (Z) first, then tilt around Y, then X. y grows downward like Canvas.
  const x1 = x * Math.cos(zr) - y * Math.sin(zr)
  const y1 = x * Math.sin(zr) + y * Math.cos(zr)
  const x2 = x1 * Math.cos(yr)
  const z2 = -x1 * Math.sin(yr)
  const y3 = y1 * Math.cos(xr) - z2 * Math.sin(xr)
  const z3 = y1 * Math.sin(xr) + z2 * Math.cos(xr)
  const worldX = x2 + (Number(t.x) || 0)
  const worldY = y3 + (Number(t.y) || 0)
  const worldZ = z3 + (Number(t.z) || 0)
  const perspective = t.perspective === undefined ? DEFAULT_PERSPECTIVE : Number(t.perspective)
  const depth = perspective - worldZ
  if (!(depth > 1e-9)) return [NaN, NaN]
  const k = perspective / depth
  return [Number(canvasWidth) / 2 + worldX * k, Number(canvasHeight) / 2 + worldY * k]
}

/** 返回 TL, TR, BR, BL 四个投影角点。 */
export function projectClipQuad({ width, height, transform, canvasWidth, canvasHeight }) {
  const hw = Number(width) / 2
  const hh = Number(height) / 2
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]
    .map(([x, y]) => projectClipPoint(x, y, transform, canvasWidth, canvasHeight))
}

/** 投影后 AABB（用于探针和简单裁切判断）。 */
export function projectedClipBBox({ width, height, transform, canvasWidth, canvasHeight }) {
  const points = projectClipQuad({ width, height, transform, canvasWidth, canvasHeight })
  if (points.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return null
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
