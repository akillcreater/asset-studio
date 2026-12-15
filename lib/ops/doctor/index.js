/**
 * 环境自检（D-021）：**插件只读声明，不硬编码实现细节**。
 *
 * 数据来源：
 *   1. 机器事实   python / git / 磁盘 / 工作区根 / 数据目录（probes.js）
 *   2. 引擎声明   <engineDir>/capability.json —— 脚本、运行时、服务、节点、模型
 *   3. 工作区路线 <workspace>/.assetstudio/capabilities.json —— 用哪份实现
 *
 * 输出：checks（逐项事实）+ capabilities（每个能力 ok/fail/unregistered）
 *
 * P3 拆分：机器探针在 probes.js，服务/节点/模型在 service.js，能力矩阵在 capabilities.js；
 * 这里只负责"按面板原有顺序组装 + 算总级别"。
 */
import { readEngineManifest } from '../../core/capabilities.js'
import { enginePaths } from '../../io/engine.js'
import { getConfig } from '../../core/store.js'
import { collectMachineChecks } from './probes.js'
import { collectServiceChecks } from './service.js'
import { collectCapabilities } from './capabilities.js'
import { DEFAULT_COMFY, KIND_OF, check } from './shared.js'
import { comfyUrlOf } from '../comfy.js'

export async function doctor({ workspaceDir = '' } = {}) {
  const cfg = getConfig()
  const engine = enginePaths(cfg.engineDir)
  const COMFY = comfyUrlOf(cfg) || DEFAULT_COMFY

  // 1) 机器事实（Python）
  const { pythonChecks, machineChecks, pythonOk } = await collectMachineChecks({ cfg, workspaceDir })

  // 2) 引擎声明
  const engineChecks = []
  const declared = readEngineManifest(engine.dir)
  const manifest = declared.ok ? declared.manifest : { capabilities: {} }
  const declaredCaps = Object.keys(manifest.capabilities || {})
  if (!declared.ok) {
    engineChecks.push(check('engine', 'fail', '引擎声明', declared.error, '插件安装不完整（缺 capability.json），重装插件'))
  } else {
    engineChecks.push(check('engine', 'ok', '引擎声明', (manifest.label || engine.dir) + ' · 声明 ' + declaredCaps.length + ' 个能力'))
  }

  // 3) 服务 / 节点 / 模型
  const service = await collectServiceChecks({ cfg, workspaceDir, manifest, declaredCaps, comfyUrl: COMFY })

  // 4) 能力矩阵
  const capabilities = collectCapabilities({ cfg, workspaceDir, manifest, declaredCaps, pythonOk, comfyOk: service.comfyOk, objectInfo: service.objectInfo, comfyUrl: COMFY, comfyState: service.comfyState })

  // 组装顺序与拆分前一致：python → 引擎声明 → 服务/节点/模型 → 机器事实
  const checks = [...pythonChecks, ...engineChecks, ...service.checks, ...machineChecks]

  const level = checks.some((item) => item.level === 'fail') ? 'missing'
    : checks.some((item) => item.level === 'warn') || capabilities.some((item) => item.status !== 'ok') ? 'degraded'
      : 'ready'
  const failedChecks = checks.filter((item) => item.level === 'fail')
  const warnedChecks = checks.filter((item) => item.level === 'warn')
  const summary = level === 'ready' ? '环境就绪'
    : level === 'degraded' ? (warnedChecks.map((item) => item.title).join('、') || '有缺项')
      : failedChecks.map((item) => item.title).join('、')
  const requiredBy = (predicate) => declaredCaps.filter((id) => predicate(manifest.capabilities[id])).map((id) => manifest.capabilities[id].label || id)
  const scoped = checks.map((item) => {
    const base = { ...item, kind: KIND_OF[item.id] || 'tool' }
    if (item.id === 'comfy') base.requiredBy = requiredBy((def) => Boolean(def.service))
    if (item.id === 'nodes') base.requiredBy = requiredBy((def) => (def.nodes || []).length > 0)
    if (item.id === 'models') base.requiredBy = requiredBy((def) => (def.models || []).length > 0)
    if (item.id === 'python') base.requiredBy = requiredBy((def) => def.runtime === 'python' || !def.runtimeFrom)
    return base
  })
  return { level, checks: scoped, capabilities, summary, engineDir: engine.dir, comfyState: service.comfyState || '' }
}
