/**
 * workspace/shared —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import { DEFAULT_CANVAS, pngSize } from '../artifacts.js'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from '../store.js'
import { STAGE_KINDS } from '../stages.js'


/** 所有已知阶段类型（用于报错文案；任务的阶段由模板决定）。 */
const STAGES = Object.keys(STAGE_KINDS)

/** 清单放在工作区里的哪个子目录。 */
const MANIFEST_DIR = '.assetstudio'
/** 老版本的工作区元数据目录（读到就自动迁移到 MANIFEST_DIR）。 */
const LEGACY_MANIFEST_DIR = '.layerstudio'

const MANIFEST_NAME = 'workspace.json'


const SESSIONS_DIR = path.join(DATA_DIR, 'sessions')

const REGISTRY_FILE = path.join(DATA_DIR, 'workspaces.json')

const BACKUP_DIR = path.join(DATA_DIR, 'backups')

/* ---------------- 工具 ---------------- */


function nowIso() {
  return new Date().toISOString()
}


function newId(prefix) {
  const rand = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')
  return `${prefix}-${Date.now().toString(36)}${rand}`
}


/** 原子写：先写临时文件再 rename，避免半截 JSON。 */
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Math.floor(Math.random() * 1e6)}`
  fs.writeFileSync(tmp, text, 'utf8')
  try {
    if (fs.existsSync(file)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true })
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      // 多进程/并发测试可能在同一毫秒写同名备份；加 pid + 短随机，避免 Windows copyfile EBUSY。
      const nonce = process.pid + '-' + Math.random().toString(36).slice(2, 8)
      fs.copyFileSync(file, path.join(BACKUP_DIR, `${path.basename(file)}.${stamp}.${nonce}.bak`))
    }
    fs.renameSync(tmp, file)
  } catch (error) {
    try { fs.unlinkSync(tmp) } catch { /* 清理失败无所谓 */ }
    throw error
  }
}


function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}


/** 建任务 + 可选挂参考图（面板与工具共用这一条路径）。 */
/** 画布：建任务时固化（取参考图尺寸，读不到用默认）。 */
function canvasOf(workspaceDir, reference) {
  const rel = reference && reference.path ? String(reference.path) : ''
  const size = rel ? pngSize(path.join(workspaceDir, rel)) : null
  return { w: size ? size.w : DEFAULT_CANVAS.w, h: size ? size.h : DEFAULT_CANVAS.h, source: size ? 'reference' : 'default' }
}


export { BACKUP_DIR, LEGACY_MANIFEST_DIR, MANIFEST_DIR, MANIFEST_NAME, REGISTRY_FILE, SESSIONS_DIR, STAGES, canvasOf, newId, nowIso, readJson, writeAtomic }

/** 手动画布：{w,h} 取整并夹在 16..8192；不合法返回 null。 */
export function normalizeCanvas(value) {
  if (!value || typeof value !== 'object') return null
  const w = Math.round(Number(value.w ?? value.width))
  const h = Math.round(Number(value.h ?? value.height))
  if (!Number.isFinite(w) || !Number.isFinite(h)) return null
  if (w < 16 || h < 16 || w > 8192 || h > 8192) return null
  return { w, h }
}
