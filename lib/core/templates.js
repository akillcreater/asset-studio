/**
 * 流程模板：内置 JSON + 工作区覆盖。
 *
 * - 内置：<plugin>/templates/*.json（随插件发版）
 * - 覆盖：<workspace>/.assetstudio/templates/*.json（同名 id 覆盖）
 * - 阶段形状：[{ id, kind }]；旧格式（字符串数组）读入时补 kind = id
 *
 * 任务只引用 templateId@version，不重解释；加流程 = 加 JSON，不改代码。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { isKnownStage } from './stages.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BUILT_IN_DIR = path.join(HERE, '..', '..', 'templates')

export const DEFAULT_TEMPLATE = 'direct'

/** 归一化：字符串数组 → {id, kind}；对象缺 kind 时回落 id。 */
function normalizeStages(stages) {
  return (stages || []).map((item) => {
    if (typeof item === 'string') return { id: item, kind: item }
    const id = String(item.id || item.kind || '')
    const out = { id, kind: String(item.kind || id) }
    if (item.script) out.script = String(item.script)
    if (item.blocking === true) out.blocking = true
    if (item.params && typeof item.params === 'object') out.params = item.params
    return out
  })
}

function readDir(dir) {
  const out = {}
  if (!fs.existsSync(dir)) return out
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue
    try {
      const doc = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
      if (!doc || !doc.id) continue
      out[String(doc.id)] = {
        id: String(doc.id),
        version: Number(doc.version || 1),
        name: String(doc.name || doc.id),
        stages: normalizeStages(doc.stages),
        source: dir === BUILT_IN_DIR ? 'builtin' : 'workspace',
      }
    } catch (error) {
      // 单个模板坏了不该拖垮全部：跳过并留痕
      console.error('[asset-studio] 模板读取失败：' + file + ' :: ' + String((error && error.message) || error))
    }
  }
  return out
}

const BUILT_INS = readDir(BUILT_IN_DIR)

/** 内置模板（面板/工具默认看到的就是这些）。 */
export const TEMPLATES = BUILT_INS

function workspaceTemplates(workspaceDir) {
  if (!workspaceDir) return {}
  return readDir(path.join(String(workspaceDir), '.assetstudio', 'templates'))
}

/** 取模板：工作区覆盖优先，其次内置，最后回落默认。 */
export function templateOf(templateId, workspaceDir = '') {
  const id = String(templateId || '')
  const fromWs = workspaceTemplates(workspaceDir)
  const found = fromWs[id] || BUILT_INS[id]
  return found || BUILT_INS[DEFAULT_TEMPLATE]
}

export function listTemplates(workspaceDir = '') {
  const merged = { ...BUILT_INS, ...workspaceTemplates(workspaceDir) }
  return Object.values(merged).map((item) => ({
    id: item.id,
    version: item.version,
    name: item.name,
    source: item.source || 'builtin',
    stages: item.stages.map((stage) => stage.id),
  }))
}

/** 把模板展开成任务里的阶段数组（含状态与空结果）。 */
export function buildStages(templateId, { reference = null, workspaceDir = '' } = {}) {
  const tpl = templateOf(templateId, workspaceDir)
  return tpl.stages.map((stage) => {
    if (!isKnownStage(stage.kind)) {
      throw new Error('模板 ' + tpl.id + ' 引用了未知阶段类型：' + stage.kind + '（该阶段 id：' + stage.id + '）')
    }
    let status = 'pending'
    if (stage.kind === 'input' && reference) status = 'done'
    const built = { id: stage.id, kind: stage.kind, status, results: [] }
    if (stage.script) built.script = stage.script
    if (stage.blocking === true) built.blocking = true
    if (stage.params) built.params = stage.params
    return built
  })
}

/** 校验外部传入的模板 id，非法就明确报错而不是静默退回默认。 */
export function assertTemplate(templateId, workspaceDir = '') {
  const id = String(templateId || '')
  if (id === '') return DEFAULT_TEMPLATE
  const merged = { ...BUILT_INS, ...workspaceTemplates(workspaceDir) }
  if (merged[id] === undefined) {
    const names = Object.keys(merged).join(' / ')
    throw new Error('未知模板：' + id + '（可用 ' + names + '）')
  }
  return id
}
