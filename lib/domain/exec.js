/**
 * 域层的执行器入口（P4）：域层不直接 import io/engine。
 *
 * 目的：`derive / export / trim / stage-runner / capability-run` 只依赖这个窄接口，
 * 单元测试可以注入假执行器，不必真的启动 Python 进程。
 *
 * 接口（由 io/engine.js 的 installEngineRunner 注入）：
 *   run(pythonBin, argv, { timeoutMs }) -> { ok, stdout, stderr, error }
 *   paths(engineDir) -> { dir, runner, exporter, ... }
 */

let runner = null

/** 安装执行器（服务端启动时调用；重复调用覆盖）。 */
export function setRunner(next) {
  runner = next
}

/** 是否有执行器（自检/测试用）。 */
export function hasRunner() {
  return runner !== null
}

/** 拿到执行器；没注入就明确报错，而不是偷偷 spawn。 */
export function getRunner() {
  if (runner === null) {
    throw new Error('执行器未注入：服务端启动时应调用 installEngineRunner()（io/engine.js）')
  }
  return runner
}

/** 跑一个外部程序（域层唯一允许的进程入口；argv 里含脚本路径）。 */
export function runBinary(bin, argv, options) {
  return getRunner().run(bin, argv, options)
}

/** 同步跑外部程序（ffmpeg 等逐帧缓存需要同步结果；仍只走注入的 runner）。 */
export function runBinarySync(bin, argv, options) {
  const current = getRunner()
  if (typeof current.runBinarySync !== 'function') throw new Error('执行器不支持同步 runBinarySync')
  return current.runBinarySync(bin, argv, options)
}

/** 跑一个脚本（域层唯一允许的进程入口）。 */
export function runScript(pythonBin, argv, options) {
  return getRunner().run(pythonBin, argv, options)
}

/** 同步跑 node 脚本（域层里少数需要同步结果的路径，例如派生/阶段脚本）。 */
export function runNode(argv, options) {
  return getRunner().runNode(argv, options)
}

/** 异步跑 Node 脚本（可通过 signal 取消；未注入专门实现时回落同步 runNode）。 */
export function runNodeAsync(argv, options) {
  const current = getRunner()
  if (typeof current.runNodeAsync === 'function') return current.runNodeAsync(argv, options)
  return Promise.resolve().then(() => current.runNode(argv, options))
}

/** 引擎路径（脚本/导出器位置），同样由执行器提供。 */
export function enginePath(engineDir) {
  return getRunner().paths(engineDir)
}
