/**
 * Deliverable adapter seam (v0, 5.40.32)。
 *
 * 目标是让「被确认/导出/交付的东西」不再只能是图层栈：
 *   task.deliverableKind 缺省 = 'layer-stack'
 *   adapter = { kind, label, state, digest, snapshot, confirm, export, deliver, staleForExport }
 *
 * 目前只有 layer-stack 一个 adapter（完全委托原有 confirm/export/deliver，行为不变）。
 * 第二个垂类接入时实现同一接口即可；不把 kind 写进核心开关。
 */
import { canvasStaleForExport, confirmStack, digestOfStack, isConfirmed, stackSnapshot } from './confirm.js'
import { runExport } from './export.js'
import { runDeliver } from './deliver.js'
import { confirmSpriteDeliverable, deliverSpriteDeliverable, exportSpriteDeliverable, spriteDeliverableState } from './sprite-deliverable.js'
import { buildSceneSnapshot, confirmSceneDeliverable, deliverSceneDeliverable, exportSceneDeliverable, sceneDeliverableState } from './scene-deliverable.js'
import { audioDeliverableState, confirmAudioDeliverable, deliverAudioDeliverable, exportAudioDeliverable } from './audio-deliverable.js'

const ADAPTERS = new Map()

export function registerDeliverableAdapter(kind, adapter) {
  const key = String(kind || '').trim()
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(key)) throw new Error('deliverableKind 要小写字母开头（a-z0-9-，2–32 位）：' + key)
  if (!adapter || typeof adapter !== 'object') throw new Error('deliverable adapter 必须是对象：' + key)
  for (const fn of ['state', 'digest', 'snapshot', 'confirm', 'export', 'deliver']) {
    if (typeof adapter[fn] !== 'function') throw new Error('deliverable adapter 缺少 ' + fn + '：' + key)
  }
  ADAPTERS.set(key, { ...adapter, kind: key })
  return ADAPTERS.get(key)
}

export function unregisterDeliverableAdapter(kind) {
  return ADAPTERS.delete(String(kind || '').trim())
}

export function listDeliverableAdapters() {
  return Array.from(ADAPTERS.values()).map((adapter) => ({ kind: adapter.kind, label: String(adapter.label || adapter.kind) }))
}

/** UI-safe catalog for the unified new-task type selector (only creatable adapters opt in). */
export function listDeliverableTypes() {
  return Array.from(ADAPTERS.values())
    .filter((adapter) => adapter.create && typeof adapter.create === 'object' && String(adapter.create.label || '').trim() !== '')
    .map((adapter) => ({
      kind: adapter.kind,
      group: String(adapter.create.group || ''),
      label: String(adapter.create.label),
      description: String(adapter.create.description || ''),
      form: String(adapter.create.form || ''),
      order: Number(adapter.create.order) || 100,
    }))
    .sort((left, right) => left.order - right.order || left.kind.localeCompare(right.kind))
    .map(({ order, ...type }) => type)
}

export function deliverableKindOf(task) {
  return String((task && task.deliverableKind) || 'layer-stack')
}

export function getDeliverableAdapter(task) {
  const kind = deliverableKindOf(task)
  const adapter = ADAPTERS.get(kind)
  if (!adapter) throw new Error('没有这个 deliverableKind 的适配器：' + kind + '（已注册：' + Array.from(ADAPTERS.keys()).join(' / ') + '）')
  return adapter
}

export function deliverableState(task, workspaceDir = '') {
  return getDeliverableAdapter(task).state(task, workspaceDir)
}

export function deliverableSnapshot(task, workspaceDir = '') {
  return getDeliverableAdapter(task).snapshot(task, workspaceDir)
}

export function deliverableExportDigest(result) {
  return String((result && (result.deliverableDigest || result.keepsDigest)) || '')
}

/**
 * 导出是否仍对应当前已确认的交付物。
 * 旧 layer 导出没有 digest 字段时维持旧语义（不因缺字段误报过期）。
 */
export function isDeliverableExportCurrent(task, result, workspaceDir) {
  if (!result) return false
  const adapter = getDeliverableAdapter(task)
  const digest = deliverableExportDigest(result)
  if (digest !== '' && digest !== adapter.digest(task, workspaceDir)) return false
  if (typeof adapter.exportStale === 'function' && adapter.exportStale(task, result, workspaceDir)) return false
  return true
}

export async function confirmDeliverable(input) {
  return getDeliverableAdapter(input && input.task).confirm(input)
}

export async function exportDeliverable(input) {
  return getDeliverableAdapter(input && input.task).export(input)
}

export async function deliverDeliverable(input) {
  return getDeliverableAdapter(input && input.task).deliver(input)
}

registerDeliverableAdapter('layer-stack', {
  label: '图层栈',
  create: { group: '图像', label: '图层素材', description: '从参考图拆层 / 导入图层；预览、确认、导出、交付。', form: 'layer-stack', order: 10 },
  state: (task, workspaceDir) => isConfirmed(task, workspaceDir),
  digest: (task, workspaceDir) => digestOfStack(task, workspaceDir),
  snapshot: (task, workspaceDir) => stackSnapshot(task, workspaceDir),
  confirm: (input) => confirmStack(input),
  export: (input) => runExport(input),
  deliver: (input) => runDeliver(input),
  staleForExport: (task, result) => canvasStaleForExport(task, result),
  exportStale: (task, result) => canvasStaleForExport(task, result),
})

registerDeliverableAdapter('sprite', {
  label: '精灵资产',
  create: { group: '动画', label: '精灵动画', description: '选一个已有精灵，逐帧检查、改帧、确认、导出、交付。', form: 'sprite', order: 20 },
  state: (task, workspaceDir) => spriteDeliverableState(task, workspaceDir),
  digest: (task, workspaceDir) => spriteDeliverableState(task, workspaceDir).digest,
  snapshot: (task, workspaceDir) => {
    const state = spriteDeliverableState(task, workspaceDir)
    return [{ kind: 'sprite', ...state.sprite }]
  },
  confirm: (input) => confirmSpriteDeliverable(input),
  export: (input) => exportSpriteDeliverable(input),
  deliver: (input) => deliverSpriteDeliverable(input),
})

registerDeliverableAdapter('scene', {
  label: '场景',
  create: { group: '场景', label: '导演台 · 场景', description: '用图片、精灵和音频在时间线上编排一个可预览场景。', form: 'scene', order: 30 },
  state: (task, workspaceDir) => sceneDeliverableState(task, workspaceDir),
  digest: (task, workspaceDir) => sceneDeliverableState(task, workspaceDir).digest,
  snapshot: (task, workspaceDir) => [buildSceneSnapshot(task, workspaceDir).snapshot],
  confirm: (input) => confirmSceneDeliverable(input),
  export: (input) => exportSceneDeliverable(input),
  deliver: (input) => deliverSceneDeliverable(input),
})

registerDeliverableAdapter('audio', {
  label: '音频',
  create: { group: '音频', label: '音频任务', description: '轮次 + 多音频：导入已有 wav 或用注册的 audio-op 产轮次，试听、保留、确认、导出；导出音频自动成为导演台素材。', form: 'audio', order: 40 },
  state: (task, workspaceDir) => audioDeliverableState(task, workspaceDir),
  digest: (task, workspaceDir) => audioDeliverableState(task, workspaceDir).digest,
  snapshot: (task, workspaceDir) => {
    const state = audioDeliverableState(task, workspaceDir)
    return [{ kind: 'audio', digest: state.digest, keeps: state.audio.keeps }]
  },
  confirm: (input) => confirmAudioDeliverable(input),
  export: (input) => exportAudioDeliverable(input),
  deliver: (input) => deliverAudioDeliverable(input),
})
