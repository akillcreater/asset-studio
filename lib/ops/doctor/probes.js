/**
 * 机器事实探针：Python / 工作区根 / 数据目录 / git / 磁盘。
 *
 * 只看"这台机器现在是什么样"，不涉及引擎声明（那在 service.js / capabilities.js）。
 */
import fs from 'node:fs'
import path from 'node:path'

import { runCommand } from '../../io/proc.js'
import { resolvePythonInfo } from '../../io/engine.js'
import { DATA_DIR } from '../../core/store.js'
import { check } from './shared.js'

/**
 * @returns {{ pythonChecks: object[], machineChecks: object[], pythonOk: boolean }}
 * 顺序有意分开：doctor() 会把引擎声明那一条插在两者之间，保持面板原有的检查顺序。
 */
export async function collectMachineChecks({ cfg, workspaceDir }) {
  const pythonChecks = []
  const machineChecks = []

  // ── Python（机器事实）──
  const pyInfo = resolvePythonInfo(cfg, { workspaceDir })
  let pythonOk = false
  if (pyInfo.path === '') {
    pythonChecks.push(check('python', 'fail', 'Python 解释器', '找不到可用的 Python（配置 python=' + String(cfg.python || '').trim() + '，PATH 里也没有 python/py）',
      '四条路：① 复用 ComfyUI 自带 python_embeded；② winget install Python.Python.3.12；③ uv python install 3.12；④ 写进工作区 .assetstudio/local.json 的 python'))
  } else {
    const probe = await runCommand(pyInfo.path, ['-c', 'import sys,PIL;print(sys.version.split()[0],PIL.__version__)'])
    const [major = 0, minor = 0] = String(pyInfo.version || '0.0').split('.').map((part) => Number(part))
    if (major < 3 || (major === 3 && minor < 9)) {
      pythonChecks.push(check('python', 'fail', 'Python 版本', '当前 ' + pyInfo.version + ' 低于最低要求 3.9（' + pyInfo.path + '）', '升级 Python，或在 local.json 指定另一个解释器'))
    } else if (!probe.ok) {
      pythonChecks.push(check('python', 'fail', 'Python + Pillow', '解释器在（' + pyInfo.path + '），但记不起 PIL：' + probe.stderr.slice(0, 160), 'pip install Pillow'))
    } else {
      pythonOk = true
      pythonChecks.push(check('python', 'ok', 'Python + Pillow', probe.stdout + ' · ' + pyInfo.path + ' · 来源 ' + (pyInfo.source || 'unknown')))
    }
  }

  // ── 机器事实：工作区根 / 数据目录 / git / 磁盘 ──
  const root = cfg.workspaceRoot
  try {
    fs.mkdirSync(root, { recursive: true })
    const probeFile = path.join(root, `.write-probe-${process.pid}`)
    fs.writeFileSync(probeFile, 'ok')
    fs.unlinkSync(probeFile)
    machineChecks.push(check('workspaceRoot', 'ok', '工作区根', root))
  } catch (error) {
    machineChecks.push(check('workspaceRoot', 'fail', '工作区根', '不可写：' + root + '（' + String((error && error.message) || error) + '）', '改 workspaceRoot 或修权限'))
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.accessSync(DATA_DIR, fs.constants.W_OK)
    machineChecks.push(check('dataDir', 'ok', '数据目录', DATA_DIR))
  } catch (error) {
    machineChecks.push(check('dataDir', 'fail', '数据目录', '不可写：' + DATA_DIR, '检查权限或设 ASSET_STUDIO_DIR'))
  }
  const git = await runCommand('git', ['--version'])
  const lfs = await runCommand('git', ['lfs', 'version'])
  if (!git.ok) machineChecks.push(check('git', 'warn', 'git', '找不到 git', '装 git 后可自动提交；没有 git 时插件仍可用，只是不留历史'))
  else machineChecks.push(check('git', git.ok && lfs.ok ? 'ok' : 'warn', 'git', git.stdout + (lfs.ok ? '；' + lfs.stdout.split('(')[0].trim() : '（无 lfs）')))
  try {
    const stat = fs.statfsSync(path.parse(path.resolve(root)).root)
    const freeGB = Math.round((stat.bavail * stat.bsize) / 1024 ** 3)
    machineChecks.push(check('disk', freeGB >= 10 ? 'ok' : 'warn', '磁盘余量', freeGB + ' GB 可用'))
  } catch (error) { /* 忽略 */ }

  return { pythonChecks, machineChecks, pythonOk }
}
