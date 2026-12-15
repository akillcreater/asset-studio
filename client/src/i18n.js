/** 文案表（zh/en）。拆自 app.js。 */
const EN = String((typeof navigator !== 'undefined' && navigator.language) || 'zh').toLowerCase().startsWith('en')

const DEV = typeof __VARIANT_ID__ === 'string' && __VARIANT_ID__ === 'dev'

const zh = {
  title: DEV ? '资产工作台-开发版' : '资产工作台', desc: '工作区里的任务、链路与产物', refresh: '刷新', loading: '读取中…',
  noWorkspace: '这个会话还没有工作区。选一个已有目录，或新建一个。', workspace: '工作区',
  open: '打开', create: '新建', pathPlaceholder: '绝对路径（例：盘符:\\目录）', recent: '最近工作区…',
  noTasks: '工作区里还没有任务。让智能体用 task_create 建一个。',
  stageInput: '输入', stageLayers: '产出', stageConfirm: '确认', stageReview: '评审', stageExport: '导出', stageDeliver: '交付',
  pending: '待处理', accepted: '已通过', rejected: '已作废', unreviewed: '未评审',
  review: '评审', export: '导出', exporting: '导出中…', exported: '已导出 {count} 个文件',
  save: '保存评审', saving: '保存中…', saved: '已保存',
  showAll: '全显示', hideAll: '全隐藏', stack: '图层（上 → 下）', stackBtn: '图层',
  emptyLayer: '空层', alpha: 'alpha {min}–{max}', files: '{count} 个文件', layers: '{count} 层',
  failed: '出错了：{message}', pick: '选层', close: '收起', noRef: '这个任务没有参考图',
  sec: '{sec}s', recon: '还原 {value}', layersTitle: '拆层结果', exportTitle: '导出结果',
  noSession: '面板没有拿到 sessionId，无法确定工作区。', none: '—',
}
const en = {
  title: DEV ? 'Asset Studio (Dev)' : 'Asset studio', desc: 'Tasks, pipeline and artifacts inside a workspace', refresh: 'Refresh', loading: 'Loading…',
  noWorkspace: 'This session has no workspace yet. Pick a folder or create one.', workspace: 'Workspace',
  open: 'Open', create: 'Create', pathPlaceholder: 'Absolute path (e.g. /data/assets/project)', recent: 'Recent…',
  noTasks: 'No tasks yet. Ask the agent to call task_create.',
  stageInput: 'Input', stageLayers: 'Output', stageConfirm: 'Confirm', stageReview: 'Review', stageExport: 'Export', stageDeliver: 'Deliver',
  pending: 'pending', accepted: 'accepted', rejected: 'rejected', unreviewed: 'not reviewed',
  review: 'Review', export: 'Export', exporting: 'Exporting…', exported: 'Exported {count} files',
  save: 'Save review', saving: 'Saving…', saved: 'Saved',
  showAll: 'Show all', hideAll: 'Hide all', stack: 'Layers (top → bottom)', stackBtn: 'Layers',
  emptyLayer: 'empty', alpha: 'alpha {min}–{max}', files: '{count} files', layers: '{count} layers',
  failed: 'Failed: {message}', pick: 'Pick', close: 'Collapse', noRef: 'No reference image',
  sec: '{sec}s', recon: 'recon {value}', layersTitle: 'Layer results', exportTitle: 'Export results',
  noSession: 'The panel received no sessionId, so it cannot resolve a workspace.', none: '—',
}
const dict = EN ? en : zh
const t = (key) => (dict[key] === undefined ? key : dict[key])
const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (whole, key) => (values && key in values ? String(values[key]) : whole))

export { EN, zh, en, dict, t, fill }
