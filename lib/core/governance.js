/**
 * 闭环治理（P4）：哪些阶段的产物能进入「确认 → 导出 → 交付」这条闭环。
 *
 * 规则（pm/plans/pipeline-framework.md §5、spec/70-stage-contracts.md）：
 *   - 只有 closedLoop:true 的 kind（layers / export / deliver）参与闭环；
 *   - 脚本段（kind:script）产物是"素材或结论"，要交付必须先进入层栈；
 *   - 保留清单只能引用 layers 段的结果轮次，否则拒绝。
 */
import { STAGE_KINDS } from './stages.js'

export const CLOSED_LOOP_KINDS = Object.keys(STAGE_KINDS).filter((kind) => STAGE_KINDS[kind].closedLoop === true)

/** 该 kind 是否参与闭环。 */
export function isClosedLoopKind(kind) {
  return STAGE_KINDS[kind] !== undefined && STAGE_KINDS[kind].closedLoop === true
}

/**
 * 校验保留清单：每一项都必须指向 layers 段里存在的轮次。
 * 这条同时挡住了"把脚本段产物当层保留"的路径。
 */
export function assertKeeps(task) {
  const keeps = Array.isArray(task.keeps) ? task.keeps : []
  const rounds = ((task.stages || []).find((stage) => stage.id === 'layers') || {}).results || []
  const byId = new Map(rounds.map((row) => [row.id, row]))
  for (const item of keeps) {
    const round = byId.get(String(item.resultId || ''))
    if (!round) {
      throw new Error('保留清单引用了不在 layers 段的结果：' + item.resultId + '（只有拆层/派生轮次能进层栈）')
    }
  }
  return keeps
}

/** 给面板/工具用的治理摘要。 */
