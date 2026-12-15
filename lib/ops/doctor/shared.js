/**
 * doctor 的公共小工具（拆自 lib/ops/doctor.js，P3）。
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'

export const DEFAULT_COMFY = 'http://127.0.0.1:8188'

/** 这一项"是什么"：runtime/service/node/model/tool/storage/declaration */
export const KIND_OF = {
  python: 'runtime', comfy: 'service', nodes: 'node', models: 'model',
  git: 'tool', disk: 'storage', workspaceRoot: 'storage', dataDir: 'storage',
  engine: 'declaration',
}

export function check(id, level, title, detail, fix) {
  const item = { id, level, title, detail: String(detail === undefined ? '' : detail) }
  if (fix) item.fix = fix
  return item
}

export async function httpJson(url, timeoutMs = 4000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) return { ok: false, error: 'HTTP ' + response.status }
    return { ok: true, body: await response.json() }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  } finally {
    clearTimeout(timer)
  }
}

export function sha256Short(file) {
  try { return createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8) } catch (error) { return '' }
}

/** 把声明里的模型文件与 ComfyUI 返回的候选列表对一下（只看 basename，目录由 ComfyUI 自己组织）。 */
export function missingModels(declared, lists) {
  const missing = []
  for (const item of declared || []) {
    const base = String(item.file || item.name || '').split('/').pop().split('\\').pop()
    const pool = item.kind === 'unet' ? lists.unets : item.kind === 'clip' ? lists.clips : item.kind === 'vae' ? lists.vaes : null
    if (!pool) continue
    const hit = item.kind === 'vae' ? pool.includes(String(item.file || '')) : pool.some((name) => String(name).endsWith(base))
    if (!hit) missing.push(item.kind + ': ' + (item.file || item.name))
  }
  return missing
}
