/**
 * schema 迁移：只前向、幂等、每次变更一个条目。
 *
 * 规则：
 * - 读到 schemaVersion > SCHEMA_VERSION 直接**拒绝**（不"尽力而为"地写）。
 * - 迁移只加字段/补阶段，不动产物引用；写盘前由调用方保证已备份。
 * - 迁移不自动 commit：下一次关键动作的提交会把它一起带进去（见 spec/10-workspace.md）。
 */
import { TEMPLATES } from './templates.js'

export const SCHEMA_VERSION = 9

export const MIGRATIONS = [
  { from: 1, to: 2, id: '002-template-fields', note: '补 templateId/templateVersion 与模板阶段' },
  { from: 2, to: 3, id: '003-task-keeps', note: '补 task.keeps（跨轮保留清单）' },
  { from: 3, to: 4, id: '004-keep-order', note: '保留清单按轮次先后→层号升序重排（= 层栈自底向上顺序）' },
  { from: 4, to: 5, id: '005-confirm', note: '评审降级为确认：layers.review → task.decisions；阶段去掉 review（4 段）' },
  { from: 8, to: 9, id: '009-input-roles', note: '去掉“主图”语义：inputs[].role primary → ref（role 只是标签）' },
  { from: 7, to: 8, id: '008-inputs', note: '输入池：task.reference → task.inputs[{id,path,sha256,role}]' },
  { from: 6, to: 7, id: '007-canvas-bbox', note: '舞台与编排：补 task.canvas、keeps[].bbox（默认全画布）；确认 digest 纳入 bbox' },
  { from: 5, to: 6, id: '006-drop-generate', note: '整图生成移出插件：去 generate 段 / prompts / adopted.generate；gen-layers 降级 direct' },
]

/** 任务是否都带模板字段（v2 的实质判据，不只比版本号）。 */
export function tasksMigrated(manifest) {
  const tasks = (manifest && manifest.tasks) || []
  return tasks.every((task) => task && task.templateId && task.templateVersion)
}

export function keepsMigrated(manifest) {
  const tasks = (manifest && manifest.tasks) || []
  return tasks.every((task) => task && Array.isArray(task.keeps))
}

/** 层栈默认顺序：轮次先后 → 轮内层号升序。 */
function orderKeeps(task) {
  const rounds = (task.stages || []).find((stage) => stage.id === 'layers')?.results || []
  const rank = (item) => {
    const round = rounds.findIndex((row) => row.id === item.resultId)
    return [round < 0 ? 999 : round, item.index]
  }
  return (task.keeps || []).slice().sort((a, b) => {
    const [ra, ia] = rank(a)
    const [rb, ib] = rank(b)
    return ra === rb ? ia - ib : ra - rb
  })
}

/** 保留清单是否已按层栈顺序排好（v4 的实质判据）。 */
export function keepsOrdered(manifest) {
  const tasks = (manifest && manifest.tasks) || []
  return tasks.every((task) => {
    const keeps = task && Array.isArray(task.keeps) ? task.keeps : []
    if (keeps.length < 2) return true
    const ordered = orderKeeps(task)
    return keeps.every((item, i) => item.resultId === ordered[i].resultId && item.index === ordered[i].index)
  })
}

export function needsMigration(manifest) {
  const version = Number(manifest && manifest.schemaVersion || 1)
  if (version < SCHEMA_VERSION) return true
  // 版本号到了但任务还没补字段（曾被半迁移过）→ 仍要迁移
  // 注意：keepsOrdered 只能用于"从旧版本升上来"的一次性迁移，不能进 needsMigration——
  // 否则用户手动拖过的顺序会被当成"未迁移"，每次读清单都被重排回去。
  return !tasksMigrated(manifest) || !keepsMigrated(manifest)
}

/** 拒绝打开比插件更新的工作区。 */
export function assertReadable(manifest) {
  const version = Number(manifest && manifest.schemaVersion || 1)
  if (version > SCHEMA_VERSION) {
    throw new Error(`工作区 schemaVersion=${version}，比当前插件支持的 ${SCHEMA_VERSION} 新；拒绝写入，请升级插件。`)
  }
}

/**
 * 把清单升到当前 schema。纯函数：返回新清单 + 是否变化。
 * @returns {{manifest:object, changed:boolean, from:number, to:number, notes:string[]}}
 */
export function migrateManifest(manifest) {
  const from = Number(manifest && manifest.schemaVersion || 1)
  const needsV2 = from < 2 || !tasksMigrated(manifest)
  const needsV3 = from < 3 || !keepsMigrated(manifest)
  const needsV5 = from < 5
  const needsV6 = from < 6
  const needsV7 = from < 7
  const needsV8 = from < 8
  const needsV9 = from < 9
  const needsV4 = from < 4
  if (from >= SCHEMA_VERSION && !needsV2 && !needsV3 && !needsV4 && !needsV5 && !needsV6 && !needsV7 && !needsV8 && !needsV9) return { manifest, changed: false, from, to: from, notes: [] }

  let doc = { ...manifest }
  const notes = []

  if (needsV2) {
    doc.schemaVersion = 2
    doc.tasks = (doc.tasks || []).map((task) => {
      const templateId = task.templateId || 'direct'
      const templateVersion = task.templateVersion || 1
      const tpl = TEMPLATES[templateId] || TEMPLATES.direct
      // 按模板顺序重建阶段数组：已有阶段保留（含结果），缺的补空段
      const existing = new Map((task.stages || []).map((stage) => [stage.id, stage]))
      const tplIds = tpl.stages.map((item) => (typeof item === 'string' ? item : item.id))
      const stages = tplIds.map((id) => existing.get(id) || ({ id, status: 'pending', results: [] }))
      // 模板里没有、但任务里存在的阶段（历史遗留）放到末尾，不丢数据
      for (const stage of task.stages || []) {
        if (!tplIds.includes(stage.id)) stages.push(stage)
      }
      return { ...task, templateId, templateVersion, stages }
    })
    notes.push('002-template-fields: 补 templateId/templateVersion 与模板阶段')
  }

  if (needsV3) {
    doc.schemaVersion = 3
    doc.tasks = (doc.tasks || []).map((task) => ({ ...task, keeps: Array.isArray(task.keeps) ? task.keeps : [] }))
    notes.push('003-task-keeps: 补 task.keeps（跨轮保留清单）')
  }

  if (needsV4) {
    doc.schemaVersion = 4
    doc.tasks = (doc.tasks || []).map((task) => ({ ...task, keeps: orderKeeps(task) }))
    notes.push('004-keep-order')
  }

  if (needsV5) {
    doc.schemaVersion = 5
    doc.tasks = (doc.tasks || []).map((task) => {
      const tpl = TEMPLATES[task.templateId] || TEMPLATES.direct
      const decisions = Array.isArray(task.decisions) ? task.decisions.slice() : []
      const stages = (task.stages || []).map((stage) => {
        if (stage.id !== 'layers') return stage
        const results = (stage.results || []).map((result) => {
          const review = result.review
          if (review && review.status === 'accepted') {
            decisions.push({
              id: 'dc-m' + String(decisions.length + 1).padStart(4, '0'),
              digest: '',
              stack: (review.selected || []).map((index) => ({ resultId: result.id, index })),
              note: review.note || '（迁移自评审结论）',
              by: review.decidedBy || 'user',
              at: review.at || new Date().toISOString(),
              migrated: true,
            })
          }
          const rest = { ...result }
          delete rest.review
          return rest
        })
        return { ...stage, results }
      })
      const keepIds = new Set(tpl.stages.map((item) => (typeof item === 'string' ? item : item.id)))
      const byId = new Map(stages.map((stage) => [stage.id, stage]))
      const rebuilt = tpl.stages.map((item) => { const id = typeof item === 'string' ? item : item.id; return byId.get(id) || { id, status: 'pending', results: [] } })
      return { ...task, stages: rebuilt, decisions }
    })
    notes.push('005-confirm')
  }

  if (needsV6) {
    doc.schemaVersion = 6
    doc.tasks = (doc.tasks || []).map((task) => {
      const next = { ...task }
      // 整图生成移出插件：模板降级、阶段移除、相关字段清掉（产物仍在磁盘，历史可从 git 找回）
      if (next.templateId === 'gen-layers') next.templateId = 'direct'
      next.stages = (next.stages || []).filter((stage) => stage.id !== 'generate')
      delete next.prompts
      if (next.adopted && next.adopted.generate) {
        const adopted = { ...next.adopted }
        delete adopted.generate
        if (Object.keys(adopted).length) next.adopted = adopted
        else delete next.adopted
      }
      return next
    })
    notes.push('006-drop-generate')
  }


  if (needsV7) {
    doc.schemaVersion = 7
    doc.tasks = (doc.tasks || []).map((task) => {
      const canvas = task.canvas && task.canvas.w ? task.canvas : { w: 512, h: 512, source: 'migrated' }
      const keeps = (task.keeps || []).map((item) => (item.bbox ? item : { ...item, bbox: { x: 0, y: 0, w: canvas.w, h: canvas.h } }))
      return { ...task, canvas, keeps }
    })
    notes.push('007-canvas-bbox')
  }

  if (needsV8) {
    doc.schemaVersion = 8
    doc.tasks = (doc.tasks || []).map((task) => {
      if (Array.isArray(task.inputs) && task.inputs.length) return task
      const ref = task.reference
      if (!ref || !ref.path) return { ...task, inputs: [] }
      return {
        ...task,
        inputs: [{
          id: 'in-1', path: ref.path, sha256: ref.sha256, role: 'primary',
          name: String(ref.path).split('/').pop(), addedAt: ref.addedAt || new Date().toISOString(),
          addedBy: ref.addedBy || 'agent', supersededBy: null, removedAt: null,
        }],
      }
    })
    notes.push('008-inputs')
  }

  if (needsV9) {
    doc.schemaVersion = 9
    doc.tasks = (doc.tasks || []).map((task) => ({
      ...task,
      inputs: (task.inputs || []).map((item) => (item.role === 'primary' ? { ...item, role: 'ref' } : item)),
    }))
    notes.push('009-input-roles')
  }

  return { manifest: doc, changed: true, from, to: SCHEMA_VERSION, notes }
}
