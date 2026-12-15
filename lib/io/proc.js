/**
 * 外部进程调用（唯一入口）。
 *
 * 之前 `doctor.js` 与 `setup.js` 各写了一份一模一样的 `run()`；统一到这里，
 * 统一超时/编码/输出裁剪，避免两处行为漂移。
 */
import { execFile } from 'node:child_process'

/**
 * 跑一个外部命令，**不抛异常**。
 * @returns {Promise<{ok:boolean, stdout:string, stderr:string, error:string|null}>}
 */
export function runCommand(bin, args, { timeoutMs = 120000, maxBuffer = 8 * 1024 * 1024 } = {}) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: timeoutMs, windowsHide: true, maxBuffer }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        stdout: String(stdout || '').trim(),
        stderr: String(stderr || '').trim(),
        error: error ? String(error.message || error) : null,
      })
    })
  })
}
