/**
 * 宿主会话导航共享槽：app 装配时注入 uiWorkspace.openSession。
 * 未注入时调用方退回提示用户从侧栏打开新会话。
 */
let opener = null

export function setSessionOpener(fn) {
  opener = typeof fn === 'function' ? fn : null
}

export function openSessionById(sessionId) {
  if (typeof opener !== 'function' || !sessionId) return false
  try {
    return opener(String(sessionId)) !== false
  } catch (error) {
    return false
  }
}
