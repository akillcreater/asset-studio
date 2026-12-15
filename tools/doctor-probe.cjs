// doctor 回执自检：工具的返回值必须是"无损 JSON"——带 undefined 的字段会被宿主判非法
// （3.26.x 踩过：assets_doctor 报 `invalid output: value is not lossless JSON`，根因是 check() 写了 fix: undefined）
// 用法：node tools/doctor-probe.cjs
const { pathToFileURL } = require('node:url')
const path = require('node:path')

const entry = pathToFileURL(path.join(__dirname, '..', 'lib', 'ops', 'doctor.js')).href

async function main() {
  const { doctor } = await import(entry)
  const result = await doctor()

  const problems = []
  const walk = (value, where, depth) => {
    if (depth > 8) return
    if (value === undefined) { problems.push(where + ' = undefined'); return }
    if (typeof value === 'function') { problems.push(where + ' = function'); return }
    if (typeof value === 'bigint') { problems.push(where + ' = bigint'); return }
    if (value instanceof Error) { problems.push(where + ' = Error'); return }
    if (value === null || typeof value !== 'object') return
    if (Array.isArray(value)) { value.forEach((item, index) => walk(item, where + '[' + index + ']', depth + 1)); return }
    for (const key of Object.keys(value)) walk(value[key], where + '.' + key, depth + 1)
  }
  walk(result, 'doctor', 0)

  if (problems.length > 0) {
    console.log('DOCTOR FAIL：返回值不是无损 JSON')
    for (const line of problems.slice(0, 12)) console.log('  ' + line)
    process.exit(1)
  }

  // 再做一次 JSON 往返，确保宿主能原样序列化
  let roundTrip = null
  try {
    roundTrip = JSON.parse(JSON.stringify(result))
  } catch (error) {
    console.log('DOCTOR FAIL：JSON 往返失败 -> ' + error.message)
    process.exit(1)
  }

  const checkCount = Array.isArray(roundTrip.checks) ? roundTrip.checks.length : 0
  const withFix = (roundTrip.checks || []).filter((item) => typeof item.fix === 'string' && item.fix !== '').length
  console.log('  ✓ doctor 回执可无损序列化（' + checkCount + ' 项检查，' + withFix + ' 项带修复建议）')
  console.log('  ✓ level=' + roundTrip.level + ' · ' + roundTrip.summary)
  console.log('DOCTOR OK')
}

main().catch((error) => {
  console.log('DOCTOR FAIL：' + (error && error.message))
  process.exit(1)
})
