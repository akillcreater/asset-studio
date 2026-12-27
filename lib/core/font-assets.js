/**
 * 字体资产文件形状检查（B-111）。
 * 只接受安全的 TTF / OTF（含 TTC）；不注册系统字体、不读字体路径。
 */
export const FONT_EXT = new Set(['.ttf', '.otf'])

export function fontBytesValid(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return false
  const tag = bytes.subarray(0, 4).toString('latin1')
  if (tag === 'OTTO' || tag === 'true' || tag === 'typ1' || tag === 'ttcf') return true
  return bytes.readUInt32BE(0) === 0x00010000
}
