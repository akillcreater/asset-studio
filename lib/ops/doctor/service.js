/**
 * 服务类检查：ComfyUI 服务 / 工作流节点 / 模型文件。
 *
 * 只在引擎声明里有能力需要服务时才查；节点名与模型文件名全部来自声明，插件不硬编码。
 */
import { httpJson, missingModels, check } from './shared.js'
import { route } from '../../core/capabilities.js'
import { comfyInstallEvidence } from '../comfy.js'

/**
 * @returns {{ checks: object[], comfyOk: boolean, objectInfo: object|null }}
 */
export async function collectServiceChecks({ cfg, workspaceDir, manifest, declaredCaps, comfyUrl }) {
  const checks = []
  const COMFY = comfyUrl
  const needService = declaredCaps.some((id) => manifest.capabilities[id].service)
  let comfyOk = false
  let objectInfo = null
  let comfyState = needService ? 'missing' : 'not-needed'
  let comfyInstall = null

  if (!needService) return { checks, comfyOk, objectInfo, comfyState, comfyInstall }

  const stats = await httpJson(COMFY + '/system_stats', 4000)
  if (!stats.ok) {
    const evidence = comfyInstallEvidence(cfg)
    comfyInstall = evidence
    if (evidence.installed && evidence.startable) {
      comfyState = 'stopped'
      checks.push(check('comfy', 'warn', 'ComfyUI 服务（已安装未启动）',
        '已安装：' + evidence.dir + ' · ' + COMFY + ' 尚未监听：' + stats.error,
        '启动 ComfyUI 后重新检测（后续可用 assets_comfy ensure 静默启动）'))
    } else {
      checks.push(check('comfy', 'fail', 'ComfyUI 服务',
        evidence.installed
          ? '找到安装目录 ' + evidence.dir + '，但没有可用的 Python（comfyPython）'
          : '未发现可启动的 ComfyUI 安装；连接 ' + COMFY + ' 失败：' + stats.error,
        '用 assets_comfy discover/adopt 定位并采纳，或设置 ASSET_STUDIO_COMFY_DIR / comfyDir'))
    }
  } else {
    comfyOk = true
    comfyState = 'ready'
    const version = String((stats.body.system || {}).comfyui_version || '').trim()
    const device = ((stats.body.devices || [])[0] || {})
    const deviceText = device.name ? String(device.name) + (device.vram_total ? ' · ' + Math.round(Number(device.vram_total) / 1024 / 1024 / 1024) + 'GB' : '') : ''
    checks.push(check('comfy', 'ok', 'ComfyUI 服务', [COMFY, version ? 'v' + version : '', deviceText].filter(Boolean).join(' · ')))
    const info = await httpJson(COMFY + '/object_info', 8000)
    if (!info.ok) checks.push(check('models', 'warn', '模型 / 节点', '拿不到 object_info：' + info.error, '服务在但接口异常，重启 ComfyUI'))
    else objectInfo = info.body
  }

  if (objectInfo) {
    const pick = (node, field) => { try { return objectInfo[node].input.required[field][0] || [] } catch (error) { return [] } }
    const lists = { unets: pick('UnetLoaderGGUF', 'unet_name').concat(pick('UNETLoader', 'unet_name')), clips: pick('CLIPLoader', 'clip_name'), vaes: pick('VAELoader', 'vae_name') }

    // 节点：声明里的名字必须出现在 object_info
    const wantedNodes = [...new Set(declaredCaps.flatMap((id) => manifest.capabilities[id].nodes || []))]
    if (wantedNodes.length) {
      const missingNodes = wantedNodes.filter((name) => !objectInfo[name])
      checks.push(missingNodes.length
        ? check('nodes', 'fail', '工作流节点', '缺：' + missingNodes.join('、'), '按引擎声明装上对应自定义节点后重启 ComfyUI；或换一个不需要它的引擎')
        : check('nodes', 'ok', '工作流节点', wantedNodes.join('、') + ' 就绪'))
    }

    // 模型：声明里的文件必须在 ComfyUI 列表里
    const routedCaps = declaredCaps.filter((id) => route(cfg, workspaceDir, id, { file: (manifest.capabilities[id].scripts || [{}])[0].file }).mode !== 'unregistered')
    const wantedModels = routedCaps.flatMap((id) => manifest.capabilities[id].models || [])
    if (wantedModels.length) {
      const missing = missingModels(wantedModels, lists)
      checks.push(missing.length
        ? check('models', 'fail', '模型文件', '引擎要的在 ComfyUI 里没有：' + missing.join('、'), '把模型放进 ComfyUI/models（或改引擎声明里的 file/dir）')
        : check('models', 'ok', '模型文件', wantedModels.map((item) => item.kind + ':' + String(item.file).split('/').pop()).join(' · ')))
    }
  }

  return { checks, comfyOk, objectInfo, comfyState, comfyInstall }
}
