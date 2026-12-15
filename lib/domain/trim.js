/**
 * 层裁剪（P3）：把"整画布层"裁成"道具实际尺寸"，并记录它在画布里的偏移。
 *
 * 产出 layer.trim {x,y,w,h}（相对画布）——属于**来源事实**（这层是从画布的哪块裁出来的）；
 * 编排位置仍记在 keeps[].bbox（人可以再挪）。
 */
import { runBinary } from './exec.js'
import { route } from '../core/capabilities.js'

/** 裁一个层文件（原地覆盖）；返回 {ok, trim} 或 {ok:false, error}。 */
export async function trimLayerFile({ cfg, absPath, workspaceDir = '', pad = 1, alphaThreshold = 8 }) {
  const resolved = route(cfg, workspaceDir, 'trim', { file: 'trim_layer.py' })
  const script = resolved.script || route(cfg, '', 'trim', { file: 'trim_layer.py' }).script
  if (!script) return { ok: false, error: '工作区没有登记 trim 路线' }
  const res = await runBinary(cfg.python, [script, '--in', absPath, '--pad', String(pad), '--alpha-threshold', String(alphaThreshold)], { timeoutMs: 60_000 })
  if (!res.ok || !res.parsed || res.parsed.ok !== true) {
    return { ok: false, error: String((res.parsed && res.parsed.error) || res.stderr || res.error || '裁剪失败').slice(0, 300) }
  }
  return { ok: true, trim: res.parsed.bbox, size: res.parsed.size }
}
