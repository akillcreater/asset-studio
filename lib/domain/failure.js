/**
 * Job/runner 失败的可分类错误码（B-19）。
 *
 * 约定 code 的第一段是分类：input / route / conflict / timeout / engine；
 * classifyJobFailure 优先认前缀，message 只用于旧记录与兜底，不再作为新错误的唯一依据。
 */
export const FAILURE_CATEGORIES = ['input', 'route', 'conflict', 'timeout', 'engine']

export function codedError(code, message, options = {}) {
  const error = new Error(String(message))
  error.code = String(code)
  error.retryable = options.retryable === true
  return error
}
