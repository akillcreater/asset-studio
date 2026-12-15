// Client-side 2.5D projection for Canvas preview (export uses the same math in Python).
// Canvas 2D cannot draw a projective quad directly, so a 10x10 triangle mesh maps
// the source pixels. Export uses the equivalent exact homography.
const DEFAULT_PERSPECTIVE = 1200

export function has25DTransform(t) {
  return Boolean(t) && (Math.abs(Number(t.z) || 0) > 1e-9 || Math.abs(Number(t.rotationX) || 0) > 1e-9 || Math.abs(Number(t.rotationY) || 0) > 1e-9)
}

function projectPoint(localX, localY, t, cw, ch) {
  const scale = t.scale === undefined ? 1 : Number(t.scale)
  const rad = (value) => (Number(value) || 0) * Math.PI / 180
  const zr = rad(t.rotation); const xr = rad(t.rotationX); const yr = rad(t.rotationY)
  const x = localX * scale; const y = localY * scale
  const x1 = x * Math.cos(zr) - y * Math.sin(zr)
  const y1 = x * Math.sin(zr) + y * Math.cos(zr)
  const x2 = x1 * Math.cos(yr)
  const z2 = -x1 * Math.sin(yr)
  const y3 = y1 * Math.cos(xr) - z2 * Math.sin(xr)
  const z3 = y1 * Math.sin(xr) + z2 * Math.cos(xr)
  const perspective = t.perspective === undefined ? DEFAULT_PERSPECTIVE : Number(t.perspective)
  const depth = perspective - (z3 + (Number(t.z) || 0))
  if (!(depth > 1e-9)) return null
  const k = perspective / depth
  return [cw / 2 + (x2 + (Number(t.x) || 0)) * k, ch / 2 + (y3 + (Number(t.y) || 0)) * k]
}

function drawTriangle(ctx, img, s0, s1, s2, d0, d1, d2) {
  const du1 = s1[0] - s0[0]; const dv1 = s1[1] - s0[1]
  const du2 = s2[0] - s0[0]; const dv2 = s2[1] - s0[1]
  const det = du1 * dv2 - du2 * dv1
  if (Math.abs(det) < 1e-7) return
  const dx1 = d1[0] - d0[0]; const dy1 = d1[1] - d0[1]
  const dx2 = d2[0] - d0[0]; const dy2 = d2[1] - d0[1]
  const a = (dx1 * dv2 - dx2 * dv1) / det
  const c = (du1 * dx2 - du2 * dx1) / det
  const b = (dy1 * dv2 - dy2 * dv1) / det
  const d = (du1 * dy2 - du2 * dy1) / det
  const e = d0[0] - a * s0[0] - c * s0[1]
  const f = d0[1] - b * s0[0] - d * s0[1]
  if (![a, b, c, d, e, f].every(Number.isFinite)) return
  ctx.save()
  ctx.beginPath(); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.lineTo(d2[0], d2[1]); ctx.closePath(); ctx.clip()
  ctx.transform(a, b, c, d, e, f)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

/** Draw an image whose clip transform has z/rotationX/rotationY (non-zero). */
export function drawProjectedImage(ctx, img, t, cw, ch, smooth) {
  const w = img.width; const h = img.height
  if (!(w > 0) || !(h > 0)) return
  ctx.imageSmoothingEnabled = smooth
  const nx = 10; const ny = 10
  const grid = []
  for (let j = 0; j <= ny; j += 1) {
    const row = []
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx * w; const v = j / ny * h
      row.push(projectPoint(u - w / 2, v - h / 2, t, cw, ch))
    }
    grid.push(row)
  }
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const s00 = [i / nx * w, j / ny * h]; const s10 = [(i + 1) / nx * w, j / ny * h]
      const s11 = [(i + 1) / nx * w, (j + 1) / ny * h]; const s01 = [i / nx * w, (j + 1) / ny * h]
      const d00 = grid[j][i]; const d10 = grid[j][i + 1]; const d11 = grid[j + 1][i + 1]; const d01 = grid[j + 1][i]
      if (!d00 || !d10 || !d11 || !d01) continue
      drawTriangle(ctx, img, s00, s10, s11, d00, d10, d11)
      drawTriangle(ctx, img, s00, s11, s01, d00, d11, d01)
    }
  }
}
