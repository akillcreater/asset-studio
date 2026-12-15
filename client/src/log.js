/** 诊断与路由常量（拆自 app.js）。 */
const VARIANT = typeof __VARIANT__ === 'object' && __VARIANT__ !== null ? __VARIANT__ : { id: 'stable' }
const ROUTE = typeof __VARIANT__ === 'object' && __VARIANT__ !== null && __VARIANT__.route ? __VARIANT__.route : '/api/asset-studio'
const TRACE = (() => { try { return window.localStorage.getItem('dshas.trace') === '1' } catch (error) { return false } })()

function mark(stage, message) {
  try {
    fetch(ROUTE + '?op=clientlog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stage, message: message === undefined ? '' : String(message && message.stack ? message.stack : message).slice(0, 500), source: VARIANT.id, port: String((typeof location !== 'undefined' && location.port) || '') }),
    }).catch(() => {})
  } catch (error) { /* 自检失败不影响加载 */ }
}

export { ROUTE, TRACE, mark }
