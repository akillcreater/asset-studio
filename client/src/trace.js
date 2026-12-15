/**
 * 分级日志：debug / info / warn / error。
 * 默认 debug（本次诊断构建），可用 localStorage 覆盖：
 *   localStorage.setItem('asset-studio:log', 'info')
 * 所有日志仍然走 mark()，落到 client.log，stage 形如 `debug:gitstate-poll`。
 */
import { mark } from './log.js'

export const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 }

function initialLevel() {
  try {
    const saved = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('asset-studio:log') : ''
    if (saved && LEVELS[saved]) return LEVELS[saved]
  } catch (error) { /* 读不到就用默认 */ }
  return LEVELS.debug
}

let threshold = initialLevel()

export function setLogLevel(name) {
  if (LEVELS[name]) threshold = LEVELS[name]
}

export function logAt(level, stage, message) {
  if (!LEVELS[level] || LEVELS[level] < threshold) return
  try { mark(level + ':' + stage, String(message === undefined ? '' : message).slice(0, 300)) } catch (error) { /* 日志失败不影响业务 */ }
}

export const debug = (stage, message) => logAt('debug', stage, message)
export const info = (stage, message) => logAt('info', stage, message)
export const warn = (stage, message) => logAt('warn', stage, message)
export const error = (stage, message) => logAt('error', stage, message)
