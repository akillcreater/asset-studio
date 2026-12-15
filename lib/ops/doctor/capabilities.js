/**
 * 能力矩阵：路线（工作区登记）+ 引擎声明 → 每个能力"可用 / 缺什么"。
 *
 * 两类来源分开算：
 *   1. 引擎声明的能力（route 决定走内置默认还是工作区脚本）
 *   2. 工作区自己注册的能力
 */
import fs from 'node:fs'
import path from 'node:path'

import { registeredCapabilities, route } from '../../core/capabilities.js'
import { sha256Short } from './shared.js'

/**
 * @returns {object[]} capabilities
 */
export function collectCapabilities({ cfg, workspaceDir, manifest, declaredCaps, pythonOk, comfyOk, objectInfo, comfyUrl, comfyState = 'missing' }) {
  const capabilities = []
  const COMFY = comfyUrl

  for (const id of declaredCaps) {
    const def = manifest.capabilities[id]
    const primary = (def.scripts || [{}])[0].file || ''
    const resolved = route(cfg, workspaceDir, id, { file: primary })
    const needs = []
    if (resolved.mode === 'unregistered') {
      capabilities.push({ id, label: def.label || id, status: 'unregistered', route: '未登记', needs: [], missing: [resolved.error || '工作区没有登记这个能力的路线'] })
      continue
    }
    const scriptOk = resolved.script !== '' && fs.existsSync(resolved.script)
    needs.push({
      kind: 'script', id: path.basename(resolved.script), status: scriptOk ? 'ok' : 'fail',
      source: resolved.mode,
      detail: scriptOk ? (resolved.mode === 'workspace' ? '工作区脚本 · ' : '内置默认 · ') + resolved.script + ' · ' + sha256Short(resolved.script) : '缺 ' + resolved.script,
    })
    const isPy = /\.py$/i.test(resolved.script)
    needs.push({ kind: 'runtime', id: isPy ? 'python' : 'node', status: isPy ? (pythonOk ? 'ok' : 'fail') : 'ok', detail: isPy ? (pythonOk ? '可用' : '缺 Python+Pillow') : 'node 可用' })
    if (def.service) {
      const stopped = !comfyOk && comfyState === 'stopped'
      needs.push({
        kind: 'service', id: def.service.kind || 'comfyui',
        status: comfyOk ? 'ok' : stopped ? 'warn' : 'fail',
        detail: comfyOk ? COMFY : stopped ? 'ComfyUI 已安装，未启动（可 ensure）' : '连不上 ' + COMFY,
      })
    }
    if ((def.nodes || []).length) needs.push({ kind: 'nodes', id: (def.nodes || []).join('+'), status: objectInfo && Object.keys(objectInfo).length ? 'ok' : 'skip', detail: objectInfo ? '已声明并检查' : '未检查' })
    if ((def.models || []).length) needs.push({ kind: 'models', id: (def.models || []).length + ' 个模型', status: objectInfo ? 'ok' : 'skip', detail: objectInfo ? '与 ComfyUI 列表核对' : '未检查' })
    const failed = needs.filter((item) => item.status === 'fail')
    const warned = needs.filter((item) => item.status === 'warn')
    capabilities.push({
      id, label: def.label || id,
      status: failed.length ? 'fail' : warned.length ? 'warn' : 'ok',
      route: resolved.mode === 'plugin-default' ? '内置默认' : '工作区脚本',
      needs,
      missing: failed.map((item) => item.detail),
      ...(warned.length ? { pending: warned.map((item) => item.detail) } : {}),
    })
  }

  // 工作区注册的能力：脚本存在 + 运行时可用
  for (const [id, decl] of Object.entries(registeredCapabilities(workspaceDir))) {
    const abs = path.isAbsolute(String(decl.script)) ? String(decl.script) : path.join(workspaceDir, String(decl.script))
    const exists = fs.existsSync(abs)
    const isPy = /\.py$/i.test(abs)
    const needs = [
      { kind: 'script', id: path.basename(abs), status: exists ? 'ok' : 'fail', source: 'workspace', detail: exists ? abs + ' · ' + sha256Short(abs) : '缺 ' + abs },
      { kind: 'runtime', id: isPy ? 'python' : 'node', status: isPy ? (pythonOk ? 'ok' : 'fail') : 'ok', detail: isPy ? (pythonOk ? '可用' : '缺 Python') : 'node 可用' },
    ]
    const failed = needs.filter((item) => item.status === 'fail')
    capabilities.push({
      id, label: decl.label || id, status: failed.length ? 'fail' : 'ok',
      route: '工作区注册',
      needs,
      missing: failed.map((item) => item.detail),
    })
  }

  return capabilities
}
