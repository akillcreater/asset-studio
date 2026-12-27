/**
 * B-88 / 5.41.34 轻量性能观测环（per-process memory；不落盘、不引外部 APM）。
 * 采样本：route wrapper 的 {source:'server',kind:'request'}、workspace 的分段 {kind:'detail'}、
 * 客户端 workspace fetch {source:'client',kind:'fetch'}（经 clientlog）。
 */
const MAX_SAMPLES = 600
let seq = 0
let samples = []

export function recordPerf(sample) {
  if (!sample || typeof sample !== 'object') return
  const ms = Number(sample.ms)
  if (!Number.isFinite(ms) || ms < 0) return
  samples.push({
    seq: seq++, at: Number(sample.at) || Date.now(), source: String(sample.source || 'server'),
    op: String(sample.op || ''), kind: String(sample.kind || 'request'), ms: Math.round(ms * 10) / 10,
    bytes: Math.max(0, Number(sample.bytes) || 0), ok: sample.ok !== false,
    status: Number(sample.status) || 0, method: String(sample.method || ''), ...(sample.detail ? { detail: sample.detail } : {}),
  })
  if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES)
}

export function clearPerf() { samples = [] }
export function perfSamples() { return samples.slice() }

function pct(sorted, p) {
  if (!sorted.length) return 0
  const at = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))
  return sorted[at]
}
function avg(values) { return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0 }

export function perfSnapshot({ windowMinutes = 15, top = 15 } = {}) {
  const now = Date.now()
  const cutoff = now - Math.max(1, Number(windowMinutes) || 15) * 60000
  const inWindow = samples.filter((sample) => sample.at >= cutoff)
  const groups = new Map()
  for (const sample of inWindow) {
    const key = [sample.source, sample.kind, sample.op].join('|')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(sample)
  }
  const byOp = Array.from(groups.values()).map((list) => {
    const ms = list.map((sample) => sample.ms).sort((a, b) => a - b)
    return {
      source: list[0].source, kind: list[0].kind, op: list[0].op, count: list.length,
      p50: Math.round(pct(ms, 0.5) * 10) / 10, p95: Math.round(pct(ms, 0.95) * 10) / 10, max: Math.round(ms[ms.length - 1] * 10) / 10,
      avg: Math.round(avg(ms) * 10) / 10, avgBytes: Math.round(avg(list.map((sample) => sample.bytes))),
      errors: list.filter((sample) => !sample.ok).length,
    }
  }).sort((a, b) => b.p95 - a.p95 || b.max - a.max)
  const slowest = inWindow.slice().sort((a, b) => b.ms - a.ms).slice(0, Math.max(1, Number(top) || 15)).map((sample) => ({
    at: new Date(sample.at).toISOString(), source: sample.source, op: sample.op, kind: sample.kind,
    ms: sample.ms, bytes: sample.bytes, ok: sample.ok, method: sample.method, detail: sample.detail || null,
  }))
  const details = inWindow.filter((sample) => sample.kind === 'detail' && sample.detail).slice(-8).map((sample) => ({ ...sample, at: new Date(sample.at).toISOString() }))
  return {
    generatedAt: new Date(now).toISOString(), windowMinutes: Number(windowMinutes) || 15,
    samplesTotal: samples.length, samplesInWindow: inWindow.length, maxSamples: MAX_SAMPLES, byOp, slowest, details,
    note: '轻量内存环；路由耗时包含写队列等待，bytes=JSON Content-Length（无 Content-Length 的响应为 0）。',
  }
}

export function renderPerfSnapshot(snapshot) {
  const lines = ['性能观测 · 最近 ' + snapshot.windowMinutes + ' 分钟 · 样本 ' + snapshot.samplesInWindow + '/' + snapshot.samplesTotal + ' 条（内存环上限 ' + snapshot.maxSamples + '）']
  if (!snapshot.byOp.length) lines.push('还没有样本：先打开一次资产工作台，让 workspace 请求发生。')
  for (const row of snapshot.byOp.slice(0, 20)) {
    lines.push(row.source + ' ' + row.kind + ' ' + row.op + ' · n=' + row.count + ' p50=' + row.p50 + 'ms p95=' + row.p95 + 'ms max=' + row.max + 'ms avg=' + row.avg + 'ms' + (row.avgBytes ? ' avgBytes=' + row.avgBytes : '') + (row.errors ? ' errors=' + row.errors : ''))
  }
  if (snapshot.slowest.length) {
    lines.push('最慢请求：')
    for (const item of snapshot.slowest.slice(0, 8)) lines.push('  ' + item.at.slice(11, 23) + ' ' + item.source + ' ' + item.op + ' ' + item.ms + 'ms' + (item.bytes ? ' ' + item.bytes + 'B' : '') + (item.detail ? ' ' + JSON.stringify(item.detail) : ''))
  }
  if (snapshot.details.length) {
    lines.push('workspace 分段（最近）：')
    for (const item of snapshot.details) lines.push('  ' + item.at.slice(11, 23) + ' total=' + item.ms + 'ms ' + JSON.stringify(item.detail))
  }
  lines.push('说明：' + snapshot.note)
  return lines.join('\n')
}
