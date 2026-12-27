/**
 * B-113 P1a：assetstudio_surface —— 让当前 agent 自己按能力包装配顶层工具面。
 *
 * - 只影响当前 agent：用 agent.ctx.tools.restrict({ deny })，不写全局配置。
 * - core 永远保留（包含本工具、help/admin、任务主线读取与确认交付）；可选包由 bundles 选定。
 * - 不删注册、不改 execute 权限；只是 DSH per-agent 可见性 mask，dispose 后可恢复 full。
 */

export const SURFACE_TOOL_NAME = 'assetstudio_surface'

export const SURFACE_BUNDLES = {
  core: [
    'workspace_current', 'workspace_open', 'workspace_board_get',
    'task_list', 'task_status', 'task_get', 'task_context',
    'task_confirm', 'task_export', 'task_deliver',
    'assetstudio_admin', 'assetstudio_help', 'assetstudio_surface',
  ],
  task: [
    'workspace_board_update', 'task_create', 'task_brief', 'task_input', 'task_job', 'task_canvas',
    'task_keep', 'task_audit', 'task_run', 'task_capability', 'task_derive', 'task_merge',
    'task_import', 'task_export_to_dir',
  ],
  assets: ['assets_capability', 'asset_import', 'asset_import_many', 'asset_list', 'asset_collection', 'asset_get'],
  scene: [
    'scene_get', 'scene_apply', 'scene_time', 'scene_motion_probe', 'scene_status', 'scene_review',
    'scene_checkpoint', 'scene_restore', 'scene_clone', 'scene_material', 'scene_material_group',
  ],
  sprite: [
    'asset_import_sprite', 'sprite_import', 'sprite_export', 'sprite_get', 'sprite_review',
    'sprite_frame_history', 'sprite_frame_restore',
  ],
  audio: ['audio_get', 'audio_import', 'audio_run', 'audio_update_round'],
  layer: ['layer_get', 'layer_review'],
  flow: ['flow_get', 'flow_apply'],
}

export const SURFACE_SELECTABLE = Object.freeze(Object.keys(SURFACE_BUNDLES).filter((name) => name !== 'core'))
export const SURFACE_ACTIONS = Object.freeze(['status', 'set', 'add', 'remove', 'reset'])

function bundleNames(input) {
  if (!Array.isArray(input)) throw new Error('action=' + 'set/add/remove 需要 bundles（字符串数组；可用：' + SURFACE_SELECTABLE.join(', ') + '）')
  const out = []
  for (const raw of input) {
    const name = String(raw || '')
    if (name === 'core') throw new Error('core 是永远保留的基础包，不要放进 bundles；直接省略即可')
    if (!SURFACE_SELECTABLE.includes(name)) throw new Error('未知能力包 "' + name + '"。可用：' + SURFACE_SELECTABLE.join(', '))
    if (!out.includes(name)) out.push(name)
  }
  return out
}

function canonical(names) {
  const set = new Set(names)
  return SURFACE_SELECTABLE.filter((name) => set.has(name))
}

/**
 * Per-plugin instance runtime. Caller owns ctx.effect cleanup and agent/disposed listener.
 * @param {{ allToolNames: string[], toolPrefix?: string }} options
 */
export function createSurfaceRuntime(options) {
  const allToolNames = Array.from(new Set((options && options.allToolNames) || []))
  const toolPrefix = String((options && options.toolPrefix) || '')
  const known = new Set(Object.values(SURFACE_BUNDLES).flat())
  const missing = allToolNames.filter((name) => !known.has(name))
  const extra = [...known].filter((name) => !allToolNames.includes(name))
  if (missing.length || extra.length) {
    throw new Error('assetstudio_surface 能力包与已注册工具不一致：未归类 [' + missing.join(', ') + ']，未注册 [' + extra.join(', ') + ']')
  }
  const full = SURFACE_SELECTABLE.slice()
  const states = new Map() // Agent object -> { bundles: string[], dispose: () => void }

  const visibleBase = (bundles) => {
    const allowed = new Set([...SURFACE_BUNDLES.core, ...bundles.flatMap((name) => SURFACE_BUNDLES[name])])
    return allToolNames.filter((name) => allowed.has(name))
  }
  const snapshot = (agent, action) => {
    const state = states.get(agent)
    const bundles = state ? state.bundles : full
    const visible = visibleBase(bundles).map((name) => toolPrefix + name)
    return {
      action: action || 'status',
      mode: state ? 'custom' : 'full',
      activeBundles: ['core', ...bundles],
      visibleTools: visible,
      visibleCount: visible.length,
      hiddenCount: allToolNames.length - visible.length,
      totalTools: allToolNames.length,
      availableBundles: SURFACE_SELECTABLE.slice(),
      bundleSizes: Object.fromEntries(SURFACE_SELECTABLE.map((name) => [name, SURFACE_BUNDLES[name].length])),
    }
  }
  const disposeAgent = (agent) => {
    const state = states.get(agent)
    if (!state) return false
    states.delete(agent)
    try { state.dispose() } catch (error) { /* agent 已 disposed 时 disposer 可以失败 */ }
    return true
  }
  const disposeAll = () => {
    for (const agent of Array.from(states.keys())) disposeAgent(agent)
  }
  const commit = (agent, next, action) => {
    if (next.length === full.length) {
      disposeAgent(agent)
      return snapshot(agent, action)
    }
    const tools = agent && agent.ctx && agent.ctx.tools
    if (!tools || typeof tools.restrict !== 'function') throw new Error('当前 agent 没有可用的 tools scope，无法切换工具面')
    const allowed = new Set([...SURFACE_BUNDLES.core, ...next.flatMap((name) => SURFACE_BUNDLES[name])])
    const deny = allToolNames.filter((name) => !allowed.has(name)).map((name) => toolPrefix + name)
    let dispose
    try {
      dispose = tools.restrict({ deny })
    } catch (error) {
      throw new Error('切换工具面失败：' + String((error && error.message) || error))
    }
    const old = states.get(agent)
    if (old) { try { old.dispose() } catch (error) { /* 旧 mask 已失效也不阻塞新 mask */ } }
    states.set(agent, { bundles: next, dispose })
    return snapshot(agent, action)
  }
  const apply = (agent, action = 'status', bundles) => {
    const act = String(action || 'status')
    if (!SURFACE_ACTIONS.includes(act)) throw new Error('未知 action "' + act + '"。可用：' + SURFACE_ACTIONS.join(', '))
    if (act === 'status') return snapshot(agent, act)
    if (act === 'reset') { disposeAgent(agent); return snapshot(agent, act) }
    const requested = bundleNames(bundles)
    if (act !== 'set' && requested.length === 0) throw new Error('action=' + act + ' 需要至少一个 bundles 名称')
    const current = states.get(agent) ? states.get(agent).bundles : full
    let next = requested
    if (act === 'add') next = canonical([...current, ...requested])
    else if (act === 'remove') next = canonical(current.filter((name) => !requested.includes(name)))
    else next = canonical(requested)
    return commit(agent, next, act)
  }
  return { apply, snapshot, disposeAgent, disposeAll, clear: disposeAgent }
}

export function renderSurfaceSnapshot(value) {
  const head = value.mode === 'full'
    ? '工具面 full · 全部 ' + value.visibleCount + '/' + value.totalTools + ' 个工具可见'
    : '工具面 custom · ' + value.activeBundles.join(' + ') + ' · 可见 ' + value.visibleCount + '/' + value.totalTools + ' · 隐藏 ' + value.hiddenCount
  const sizes = SURFACE_SELECTABLE.map((name) => name + '(' + SURFACE_BUNDLES[name].length + ')').join(' / ')
  const hint = value.mode === 'full'
    ? '可用 ' + SURFACE_TOOL_NAME + '({action:"set",bundles:["scene","assets"]}) 或 {action:"remove",bundles:["flow"]} 收窄；core 永远保留。'
    : '下一轮模型侧只声明这 ' + value.visibleCount + ' 个；本工具仍在，可 add/remove/set 微调，reset 恢复 full。'
  return [head, '可选包：' + sizes, hint, '当前可见工具：' + value.visibleTools.join(', ')].join('\n')
}

export function createSurfaceToolDef(options = {}) {
  const getRuntime = typeof options.getRuntime === 'function' ? options.getRuntime : () => null
  return {
    name: SURFACE_TOOL_NAME,
    description: 'B-113：给当前 agent 自己装配下一步可见的插件工具面（只影响本 agent，不写盘、不改变权限）。action 默认 status；action=set 用 bundles 精确装配，add/remove 微调，reset 恢复 full。bundles 是能力包名：' + SURFACE_SELECTABLE.join(' / ') + '；core 永远保留（工作区/任务主线读取、task_confirm/export/deliver、assetstudio_admin/help 和本工具），不要写进 bundles。例：{action:"set",bundles:["scene","assets"]} 只留核心+场景+资产工具；{action:"add",bundles:["sprite"]}；{action:"remove",bundles:["flow","layer"]}；{action:"reset"}。它只隐藏本插件自己的顶层工具；不让其他插件或资产权限变化。切换后用返回的 visibleTools 核对。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        action: { type: 'string', enum: SURFACE_ACTIONS.slice(), description: '默认 status。set/add/remove 需要 bundles；reset 恢复 full。' },
        bundles: { type: 'array', items: { type: 'string', enum: SURFACE_SELECTABLE.slice() }, description: '要装配/添加/移除的能力包（不含 core）。' },
      },
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (_args, value) => [{ type: 'text', text: String((value && value.text) || '') }],
    },
    async execute(args, exec) {
      const runtime = getRuntime()
      if (!runtime) throw new Error('工具面运行时尚未就绪，请稍后重试')
      const agent = exec && exec.agent
      if (!agent || !agent.ctx || !agent.ctx.tools) throw new Error('assetstudio_surface 只能在有 agent scope 的工具调用里切换当前 agent 的工具面')
      const result = runtime.apply(agent, args && args.action, args && args.bundles)
      return { ...result, text: renderSurfaceSnapshot(result) }
    },
  }
}
