/**
 * 阶段产物协议（P2）：每个结果目录落一份 result.json。
 *
 * 用途：让阶段之间、以及跨进程脚本，通过"可 diff 的文件"交互，而不是靠内存结构。
 * 原则（pm/plans/pipeline-framework.md §5）：
 *   - 先给派生（derive）与脚本段写；内置段仍以 manifest 为单一真相
 *   - result.json 只登记"这一段产出了什么"，不替代 manifest 的状态机
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const RESULT_SCHEMA = 1

const SHA_CACHE = new Map()

/** 文件 sha256（按 mtime+size 缓存）；读不到返回空串（不抛，避免一处缺文件拖垮整次写入）。 */
export function sha256File(abs) {
  try {
    const stat = fs.statSync(abs)
    const key = abs + '|' + stat.mtimeMs + '|' + stat.size
    const hit = SHA_CACHE.get(key)
    if (hit) return hit
    const hash = createHash('sha256').update(fs.readFileSync(abs)).digest('hex')
    SHA_CACHE.set(key, hash)
    if (SHA_CACHE.size > 1024) SHA_CACHE.clear()
    return hash
  } catch (error) {
    return ''
  }
}

/** 把清单里的相对路径解析成绝对路径（两种合法形态，见 spec/10-workspace.md）。 */
export function resolveArtifactPath(workspaceDir, rel) {
  const value = String(rel || '')
  if (path.isAbsolute(value)) return value
  if (value.split('/')[0] === 'tasks') return path.join(workspaceDir, value)
  return path.join(workspaceDir, value)
}

/** 构造一份 result 文档（字段全部可选，除了 stage/resultId/status）。 */
export function buildResultDoc(fields) {
  const doc = {
    schema: RESULT_SCHEMA,
    stage: String(fields.stage || ''),
    resultId: String(fields.resultId || ''),
    kind: fields.kind ? String(fields.kind) : undefined,
    op: fields.op ? String(fields.op) : undefined,
    status: String(fields.status || 'ok'),
    at: fields.at || new Date().toISOString(),
    inputs: Array.isArray(fields.inputs) ? fields.inputs : [],
    outputs: Array.isArray(fields.outputs) ? fields.outputs : [],
    params: fields.params && typeof fields.params === 'object' ? fields.params : undefined,
    metrics: fields.metrics && typeof fields.metrics === 'object' ? fields.metrics : undefined,
    display: fields.display && typeof fields.display === 'object' ? fields.display : undefined,
    blockedReason: fields.blockedReason ? String(fields.blockedReason) : undefined,
  }
  for (const key of Object.keys(doc)) if (doc[key] === undefined) delete doc[key]
  return doc
}

/** 写入 <dir>/result.json（dir 为绝对路径）。 */
export function writeResultJson(dirAbs, doc) {
  const target = path.join(dirAbs, 'result.json')
  fs.mkdirSync(dirAbs, { recursive: true })
  fs.writeFileSync(target, JSON.stringify(doc, null, 2), 'utf8')
  return target
}

/** 原始层快照目录名（放在结果目录里，随工作区一起被 git 管）。 */
export const ORIGINAL_DIR = '.original'

/** 某层对应的原始快照绝对路径。 */
export function originalOf(roundAbsDir, fileAbs) {
  return path.join(roundAbsDir, ORIGINAL_DIR, path.basename(fileAbs))
}

/**
 * 为这一层留一份"原始版本"（产出时的内容）。
 * 只在快照不存在时写入——原始版本一旦定下就不再改，用户编辑多少次都能回到它。
 */
export function snapshotOriginal(roundAbsDir, fileAbs) {
  const dest = originalOf(roundAbsDir, fileAbs)
  if (fs.existsSync(dest)) return dest
  if (!fs.existsSync(fileAbs)) return ''
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(fileAbs, dest)
  return dest
}

/** 读 PNG 的宽高（IHDR）；不是 PNG 或读不到返回 null。 */
export function pngSize(abs) {
  try {
    const fd = fs.openSync(abs, 'r')
    const head = Buffer.alloc(24)
    fs.readSync(fd, head, 0, 24, 0)
    fs.closeSync(fd)
    if (head.readUInt32BE(0) !== 0x89504e47) return null
    return { w: head.readUInt32BE(16), h: head.readUInt32BE(20) }
  } catch (error) {
    return null
  }
}

/** 读图片真实像素尺寸（PNG/JPEG/BMP/WebP VP8X/VP8L）；读不出返回 null。 */
export function imageSizeBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24) return null
  if (buffer.readUInt32BE(0) === 0x89504e47 && buffer.toString('ascii', 12, 16) === 'IHDR') {
    return { w: buffer.readUInt32BE(16), h: buffer.readUInt32BE(20) }
  }
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return { w: Math.abs(buffer.readInt32LE(18)), h: Math.abs(buffer.readInt32LE(22)) }
  }
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buffer.toString('ascii', 12, 16)
    if (chunk === 'VP8X') {
      return { w: 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)), h: 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)) }
    }
    if (chunk === 'VP8L') {
      const b = buffer.readUInt32LE(21)
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }
    }
    return null
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let i = 2
    while (i + 9 < buffer.length) {
      if (buffer[i] !== 0xff) { i += 1; continue }
      const marker = buffer[i + 1]
      if (marker >= 0xc0 && marker <= 0xc3) return { h: buffer.readUInt16BE(i + 5), w: buffer.readUInt16BE(i + 7) }
      const len = buffer.readUInt16BE(i + 2)
      if (len <= 0) return null
      i += 2 + len
    }
  }
  return null
}

/** 读文件尺寸（读不出返回 null）。 */
export function imageSizeFile(abs) {
  try { return imageSizeBuffer(fs.readFileSync(abs)) } catch (error) { return null }
}

/** 默认画布（读不到参考图尺寸时兜底）。 */
export const DEFAULT_CANVAS = { w: 512, h: 512 }

/**
 * 层文件的绝对路径（唯一实现）。之前 derive / capability-run / confirm / audit 各写了一份。
 * 规则：绝对路径原样返回；以 tasks/ 开头的按工作区解析；否则相对该轮次的 dir。
 */
export function layerAbsPath(workspaceDir, result, layer) {
  const rel = String((layer && layer.path) || '')
  if (rel === '') return ''
  if (path.isAbsolute(rel)) return rel
  if (rel.split('/')[0] === 'tasks') return path.join(workspaceDir, rel)
  return path.join(workspaceDir, (result && result.dir) || '', rel)
}
