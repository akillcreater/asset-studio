/**
 * B-5：哪些工具/面板 POST 是工作区写操作。读操作不进队列，保持可随时读取。
 */
const WRITE_TOOLS = new Set([
  'asset_add_version', 'asset_archive', 'asset_import', 'asset_import_sprite', 'asset_register', 'asset_update',
  'scene_apply', 'scene_clone', 'scene_restore',
  'sprite_export', 'sprite_frame_restore', 'sprite_import',
  'task_adopt', 'task_archive', 'task_brief', 'task_canvas', 'task_capability',
  'task_confirm', 'task_create', 'task_deliver', 'task_derive', 'task_export', 'task_export_to_dir', 'task_import',
  'task_keep', 'task_merge', 'task_publish', 'task_run', 'task_stage_run', 'task_unlist',
  'workspace_commit', 'workspace_board_update',
  'flow_apply',
])

export function shouldQueueToolCall(name, args = {}) {
  const n = String(name || '')
  const a = String((args && args.action) || '')
  if (n === 'scene_checkpoint') return a !== 'list'
  if (n === 'asset_collection') return !['list', 'get'].includes(a)
  if (n === 'scene_material') return !['list', 'get'].includes(a)
  if (n === 'scene_material_group') return a !== 'list'
  if (n === 'task_job') return a === 'cancel' || a === 'retry'
  if (n === 'assets_capability') return a === 'use' || a === 'register' || a === 'remove'
  if (n === 'task_input') return a !== 'list'
  if (n === 'task_batch') return a !== 'plan'
  return WRITE_TOOLS.has(n)
}

// 这些 route op 是只读、日志、指针切换、或本身是只读/会话管理；其余 POST 都是写。
// 注意：handoff(preview/send) 不改工作区清单，也不应阻塞写队列。
const NON_WRITE_ROUTE_OPS = new Set([
  'audit', 'assets', 'clientlog', 'create', 'deliverinfo', 'doctor', 'editor', 'editors',
  'fileinfo', 'gitstate', 'handoff', 'image', 'ls', 'open', 'original', 'osopen', 'recent',
  'status', 'templates', 'textfile', 'workspace', 'adopt', 'setup', 'comfy',
  'flows',
])

export function shouldQueueRoute(op, method = 'POST', body = {}) {
  if (String(method || '').toUpperCase() !== 'POST') return false
  const name = String(op || '')
  // job 的 list/status/wait 是读；batch 的 plan 是 dry-run 读。只把真正的写入 action 入队。
  if (name === 'job') return ['cancel', 'retry'].includes(String((body && body.action) || ''))
  if (name === 'batch') return String((body && body.action) || 'plan') === 'enqueue'
  if (name === 'scene-materials') return !['list', 'get'].includes(String((body && body.action) || 'list'))
  return !NON_WRITE_ROUTE_OPS.has(name)
}
