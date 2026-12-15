/**
 * 阶段类型注册表。
 *
 * 模板只是把这里的 kind 组合起来；加新能力 = 注册一个 kind + 放进模板，
 * 核心（命令、路由、面板）按 kind 的定义取值，不写 if/else 分支。
 */
export const STAGE_KINDS = {
  input: {
    closedLoop: false,
    id: 'input',
    label: '输入',
    requires: [],
    produces: ['reference'],
    commands: ['task_create', 'ref'],
    // 输入段永远存在，且由建任务时确定
    required: true,
  },
  layers: {
    closedLoop: true,
    id: 'layers',
    label: '拆层',
    // 有 generate 就拆目标图，没有就拆参考图——由模板的最后一个上游决定
    requires: ['image-or-reference'],
    produces: ['layers'],
    commands: ['task_run'],
  },
  script: {
    closedLoop: false,
    id: 'script',
    label: '脚本段',
    // 输入/输出由脚本自己声明（P3 契约）；插件只负责喂目录与登记产物
    requires: [],
    produces: ['artifact'],
    commands: ['task_stage_run'],
  },
  export: {
    closedLoop: true,
    id: 'export',
    label: '导出',
    requires: ['layers'],
    produces: ['package'],
    commands: ['task_export'],
  },
  deliver: {
    closedLoop: true,
    id: 'deliver',
    label: '交付',
    requires: ['package'],
    produces: ['artifact'],
    commands: [],
  },
}

export function isKnownStage(id) {
  return Object.prototype.hasOwnProperty.call(STAGE_KINDS, id)
}
