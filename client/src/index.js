/**
 * 打包入口（esbuild → client.js）。
 *
 * 平台 ABI 是 lazy factory：factory(require) 里拿 React，返回 { inject, apply, App }。
 */
import { setReact } from './react.js'
import { createPluginBody } from './app.js'

export function createFactory(react) {
  setReact(react)
  return createPluginBody()
}
