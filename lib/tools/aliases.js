/**
 * 5.40.49：工具面瘦身，旧别名不再注册（former aliases）：
 *   task_split → task_run
 *   capability_route → assets_capability
 *   capability_run → task_capability
 *
 * 只保留规范名。withAliases 保留为无操作兼容入口，避免构建/文档脚本同步断裂。
 */
export const TOOL_ALIASES = []

export function withAliases(defs) {
  return defs.slice()
}

/**
 * 5.40.50：低频/管理工具不单独暴露，统一走 assetstudio_admin。
 * action = 原工具名，params = 原工具参数。
 */
export const ADMIN_TOOL_NAMES = [
  'assets_comfy', 'assets_doctor', 'assets_setup',
  'workspace_create', 'workspace_list', 'workspace_adopt', 'workspace_status', 'workspace_commit',
  'asset_update', 'asset_archive', 'asset_add_version', 'asset_register',
  'task_adopt', 'task_archive', 'task_batch', 'task_stage_run', 'task_unlist', 'task_publish',
  'perf_snapshot',
]

const ADMIN_SET = new Set(ADMIN_TOOL_NAMES)

export function buildToolSurface(defs, text) {
  const list = withAliases(defs)
  const makeText = typeof text === 'function' ? text : (value) => [{ type: 'text', text: String(value) }]
  const byName = new Map(list.map((def) => [def.name, def]))
  const adminActions = ADMIN_TOOL_NAMES.filter((name) => byName.has(name))
  const adminDef = {
    name: 'assetstudio_admin',
    description: '低频管理入口：环境体检/依赖/comfy、工作区管理、资产元数据维护、任务归档/批量/阶段/发布等。用 action=原工具名，params=原工具参数（原样传）；例：{action:"assets_doctor"}、{action:"task_batch",params:{action:"plan",...}}。先调 assetstudio_help({topic:"admin"}) 看 action 清单；日常生成/确认/交付主流程不需要它。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        action: { type: 'string', enum: adminActions, description: '被收进管理面的原工具名。' },
        params: { type: 'object', description: '原工具参数，原样传；不要重复外层 action。', additionalProperties: true },
      },
      required: ['action'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (args, value) => {
        const inner = byName.get(String((args && args.action) || ''))
        if (inner && inner.output && typeof inner.output.render === 'function') {
          try { return inner.output.render((args && args.params) || {}, value) } catch (error) { /* fall through */ }
        }
        return makeText(JSON.stringify(value, null, 2))
      },
    },
    async execute(args, exec) {
      const name = String((args && args.action) || '')
      const inner = byName.get(name)
      if (!inner || !ADMIN_SET.has(name)) throw new Error('assetstudio_admin 没有这个 action：' + name + '。可用：' + adminActions.join(', '))
      return await inner.execute((args && args.params) || {}, exec)
    },
  }
  const lookup = new Map(byName)
  lookup.set('assetstudio_admin', adminDef)

  const overviewText = [
    '工具面 59 个（含 assetstudio_admin/help/surface；日常工具 56）——不要逐个试。可用 assetstudio_surface 给当前 agent 按能力包（scene/assets/task/…）临时装配可见工具：core 永远保留，add/remove 微调，reset 恢复 full。按当前任务只走一条主线：task_status → task_get（默认轻量 card，不够再 detail）→ 需要时 task_context。task_list 只用于找任务；task_audit / scene_status / 各 probe 只在需要时用；schema 用 assetstudio_help({topic})。',
    '导演台主线：task_status → scene_get(overview) → 一次 scene_apply(ops[]) 批量做 → scene_review 抽看 → task_confirm；不要拆成逐工具试探。若没用到 layer / sprite / audio / flow，不要加载对应 reference。',
    '精灵：task_get.deliverable（spriteVersion / spec / pendingCount / frameHistory 变化帧）→ sprite_frame_history(taskId, frameIndex) → sprite_frame_restore({taskId, frameIndex, frameRevision, expectedSpriteVersion})。',
    '低频管理：assetstudio_admin({action, params})；action 清单看 assetstudio_help({topic:"admin"})；某个工具的完整参数看 assetstudio_help({topic:"工具名"})。',
    'task_get 加深：detail:"work" 返回完整阶段/结果；detail:"full" 再加层位置明细。',
  ].join('\n')
  const adminText = adminActions.map((name) => {
    const desc = String((byName.get(name) || {}).description || '').split(/[。\n]/)[0]
    return name + (desc ? ' — ' + desc : '')
  }).join('\n')
  const helpDef = {
    name: 'assetstudio_help',
    description: '按需查工具用法（只读、不执行）：省略 topic=常用入口/三步流程；topic="admin"=低频管理 action 清单；topic=任意工具名（含被收进管理面的）查看完整 description 与参数 schema。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { topic: { type: 'string', description: '省略=overview；admin=管理面 action；或工具名如 task_get / sprite_frame_restore / task_batch。' } },
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (_args, value) => makeText(value && value.text ? value.text : JSON.stringify(value, null, 2)),
    },
    async execute(args) {
      const topic = String((args && args.topic) || '').trim()
      if (topic === '' || topic === 'overview') return { topic: 'overview', text: overviewText }
      if (topic === 'admin') {
        return { topic: 'admin', actions: adminActions, text: '低频管理入口 assetstudio_admin，action 列表：\n' + adminText + '\n完整参数：assetstudio_help({topic:"<action>"})' }
      }
      const def = lookup.get(topic)
      if (def) {
        return { topic, name: def.name, description: def.description, parameters: def.parameters, text: def.name + '\n' + String(def.description || '') + '\n参数：' + JSON.stringify(def.parameters || {}) }
      }
      return { topic, error: '未知 topic', text: '没有这个主题：' + topic + '。可用：admin 或任意工具名。' }
    },
  }
  lookup.set('assetstudio_help', helpDef)
  return [...list.filter((def) => !ADMIN_SET.has(def.name)), adminDef, helpDef]
}
