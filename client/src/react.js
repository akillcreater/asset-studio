/**
 * React 注入点：平台通过 factory(require) 在运行时把 React 交给我们，
 * 而模块在**加载时**就已经求值了，所以这里存一个"当前实例"，
 * 供 h() 与 React.xxx 的代理使用（每个 factory 调用会覆盖一次）。
 */
let instance = null

export function setReact(next) {
  instance = next
}

export function requireReact() {
  if (instance === null) throw new Error('React 未注入：factory 里应先调用 setReact(require("react"))')
  return instance
}

/** h 的等价物（createElement 的简写）。 */
export function h(...args) {
  return requireReact().createElement(...args)
}

/** 让各模块可以继续写 React.useState 等，而不用层层传实例。 */
export const React = new Proxy({}, {
  get(_target, key) { return requireReact()[key] },
  has(_target, key) { return key in requireReact() },
})
