/**
 * 轻量 UI 状态持久化：只存"用户偏好/面板展开"这类可恢复状态，
 * 不存 zoom、拖拽、确认中间态这些瞬态。
 *
 * key 统一加前缀 `asset-studio:ui:`，避免污染宿主 localStorage。
 */
import { React } from './react.js'

const PREFIX = 'asset-studio:ui:'

export function readPersisted(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    return JSON.parse(raw)
  } catch (error) {
    return fallback
  }
}

export function writePersisted(key, value) {
  try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch (error) { /* 存不下就算了 */ }
}

export function usePersistedState(key, initial) {
  const [value, setValue] = React.useState(() => readPersisted(key, initial))
  const set = (next) => {
    setValue((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next
      writePersisted(key, resolved)
      return resolved
    })
  }
  return [value, set]
}
