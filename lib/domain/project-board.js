/**
 * Workspace 级项目看板（B-79 / 5.41.21）。
 *
 * 一张跨会话的「现在在哪」卡：NOW（WIP=1） / WAITING / BACKLOG / DONE（completedAt + evidence）。
 * 存在 .assetstudio/project-board.json（workspace git 管理），不属于任何 task，不替代 todo_write，
 * 也不搬规范/复盘/决策内容。只回答当前下一步是什么、在等什么、接下来做什么、做完有什么证据。
 */
import fs from 'node:fs'
import path from 'node:path'

import { nowIso } from '../core/workspace/shared.js'

export const BOARD_BUCKETS = ['waiting', 'backlog', 'done']

function boardFile(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'project-board.json')
}

function emptyBoard() {
  return { schemaVersion: 1, revision: 0, nextId: 1, updatedAt: '', updatedBy: '', now: null, waiting: [], backlog: [], done: [] }
}

function clean(value, max = 1000) {
  return String(value === undefined || value === null ? '' : value).trim().slice(0, max)
}

function cleanItem(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null
  const text = clean(raw.text, 1000)
  if (!text) return null
  const out = { id: String(raw.id || ('pb-' + String(index + 1).padStart(4, '0'))), text }
  for (const key of ['taskId', 'resultId', 'path', 'evidence', 'completedAt']) {
    const value = clean(raw[key], key === 'path' ? 400 : 2000)
    if (value) out[key] = value
  }
  return out
}

function normalizeBoard(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const base = emptyBoard()
  const waiting = Array.isArray(source.waiting) ? source.waiting.map(cleanItem).filter(Boolean) : []
  const backlog = Array.isArray(source.backlog) ? source.backlog.map(cleanItem).filter(Boolean) : []
  const done = Array.isArray(source.done) ? source.done.map(cleanItem).filter(Boolean) : []
  let max = Number(source.nextId) || 1
  for (const item of waiting.concat(backlog, done, source.now ? [source.now] : [])) {
    const match = /^pb-(\d+)$/.exec(String(item.id || ''))
    if (match) max = Math.max(max, Number(match[1]) + 1)
  }
  return {
    ...base,
    schemaVersion: Number(source.schemaVersion) || 1,
    revision: Number(source.revision) || 0,
    nextId: max,
    updatedAt: String(source.updatedAt || ''), updatedBy: String(source.updatedBy || ''),
    now: cleanItem(source.now) || null, waiting, backlog, done,
  }
}

export function boardFileOf(workspaceDir) { return boardFile(workspaceDir) }

export function readProjectBoard(workspaceDir) {
  const file = boardFile(workspaceDir)
  if (!fs.existsSync(file)) return emptyBoard()
  let parsed
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (failure) { throw new Error('project-board.json 内容不是有效 JSON：' + String((failure && failure.message) || failure)) }
  return normalizeBoard(parsed)
}

function writeProjectBoard(workspaceDir, board) {
  const file = boardFile(workspaceDir)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(board, null, 2) + '\n', 'utf8')
}

export function boardView(board) {
  const source = board && typeof board === 'object' ? board : emptyBoard()
  return JSON.parse(JSON.stringify({
    revision: Number(source.revision) || 0, updatedAt: String(source.updatedAt || ''), updatedBy: String(source.updatedBy || ''),
    now: source.now || null, waiting: source.waiting || [], backlog: source.backlog || [], done: source.done || [],
  }))
}

function findItem(board, id) {
  const needle = String(id || '').trim()
  if (!needle) throw new Error('需要 item id（如 pb-0001）')
  if (board.now && String(board.now.id) === needle) return { bucket: 'now', index: 0, item: board.now }
  for (const bucket of BOARD_BUCKETS) {
    const index = board[bucket].findIndex((item) => String(item.id) === needle)
    if (index >= 0) return { bucket, index, item: board[bucket][index] }
  }
  throw new Error('看板条目不存在：' + needle + '（先 workspace_board_get 看全部条目）')
}

function newId(board) {
  let n = Number(board.nextId) || 1
  const used = new Set([board.now && board.now.id, ...board.waiting.map((i) => i.id), ...board.backlog.map((i) => i.id), ...board.done.map((i) => i.id)].filter(Boolean))
  let id = 'pb-' + String(n).padStart(4, '0')
  while (used.has(id)) { n += 1; id = 'pb-' + String(n).padStart(4, '0') }
  board.nextId = n + 1
  return id
}

function makeItem(board, args) {
  const text = clean(args.text, 1000)
  if (!text) throw new Error('看板条目需要非空 text')
  const item = { id: newId(board), text }
  for (const key of ['taskId', 'resultId', 'path']) {
    const value = clean(args[key], key === 'path' ? 400 : 2000)
    if (value) item[key] = value
  }
  if (clean(args.evidence, 2000)) item.evidence = clean(args.evidence, 2000)
  return item
}

function attachEvidenceForDone(item, args, wasDone = false) {
  const evidence = clean(args.evidence, 2000) || clean(item.evidence, 2000)
  if (!evidence) throw new Error('移动到 DONE 需要 evidence（完成证据/链接/验证结论）')
  item.evidence = evidence
  if (!item.completedAt) item.completedAt = nowIso()
  return item
}

function clearDoneFields(item) {
  delete item.completedAt
  return item
}

function commitShape(board) {
  board.revision = (Number(board.revision) || 0) + 1
  board.updatedAt = nowIso()
  return board
}

/**
 * 看板写入。所有 action 都要求 baseRevision 与当前 board.revision 一致。
 * action:
 *   add {bucket:'waiting'|'backlog'|'done', text,...}
 *   update {id, text?, taskId?, resultId?, path?, evidence?}
 *   set_now {id? , text?,...}  （有现有 now 时先显式 complete/move/remove 再设新 NOW）
 *   move {id, bucket:'waiting'|'backlog'|'done', evidence?}  （bucket=done 必须有 evidence）
 *   complete {id, evidence}  （把当前/某条条目移入 done）
 *   remove {id}
 */
export function updateProjectBoard({ workspaceDir, baseRevision, action, args = {}, by = 'agent' }) {
  const board = readProjectBoard(workspaceDir)
  const expected = Number(baseRevision)
  if (!Number.isInteger(expected)) throw new Error('workspace_board_update 需要 baseRevision（先 workspace_board_get 的 board.revision）')
  if (expected !== Number(board.revision)) throw new Error('看板 revision 不一致：期望 ' + expected + '，当前 ' + board.revision + '（先重新 get）')
  let changed = ''
  if (action === 'add') {
    const bucket = String(args.bucket || '').trim()
    if (bucket === 'now' || bucket === 'done') {
      if (bucket === 'done') {
        const item = makeItem(board, args)
        attachEvidenceForDone(item, args)
        board.done.push(item)
        changed = 'add done ' + item.id
      } else throw new Error('添加 NOW 请用 action:"set_now"（NOW 只能一条）')
    } else if (BOARD_BUCKETS.includes(bucket)) {
      const item = makeItem(board, args)
      board[bucket].push(item)
      changed = 'add ' + bucket + ' ' + item.id
    } else throw new Error('add 的 bucket 只能是 waiting / backlog / done')
  } else if (action === 'update') {
    const found = findItem(board, args.id)
    const item = found.item
    const patch = {}
    for (const key of ['text', 'taskId', 'resultId', 'path', 'evidence']) if (args[key] !== undefined) patch[key] = clean(args[key], key === 'path' ? 400 : 2000)
    if (patch.text !== undefined && patch.text === '') throw new Error('看板条目 text 不能为空')
    for (const [key, value] of Object.entries(patch)) {
      if (value === '') delete item[key]
      else item[key] = value
    }
    if (found.bucket === 'done' && !clean(item.evidence, 2000)) throw new Error('DONE 条目必须有 evidence')
    changed = 'update ' + item.id
  } else if (action === 'set_now') {
    const existing = board.now
    let item
    if (args.id !== undefined) {
      const found = findItem(board, args.id)
      if (found.bucket === 'now') return { board: boardView(board), revision: board.revision, changed: '', commit: null }
      if (existing) throw new Error('NOW 只能一条：当前是 ' + existing.id + '「' + existing.text + '」；先 complete/move/remove 再设新 NOW')
      item = found.item
      if (found.bucket === 'done') item = clearDoneFields(item)
      found.bucket === 'waiting' ? board.waiting.splice(found.index, 1) : found.bucket === 'backlog' ? board.backlog.splice(found.index, 1) : board.done.splice(found.index, 1)
    } else {
      if (existing) throw new Error('NOW 只能一条：当前是 ' + existing.id + '「' + existing.text + '」；先 complete/move/remove 再设新 NOW')
      item = makeItem(board, args)
    }
    board.now = { ...item, ...(args.text !== undefined ? { text: clean(args.text, 1000) } : {}) }
    changed = 'set_now ' + board.now.id
  } else if (action === 'move' || action === 'complete') {
    const found = findItem(board, args.id)
    const bucket = action === 'complete' ? 'done' : String(args.bucket || '').trim()
    if (!['waiting', 'backlog', 'done'].includes(bucket)) throw new Error('move 的 bucket 只能是 waiting / backlog / done；要设为 NOW 用 set_now')
    if (found.bucket === bucket) throw new Error('条目已在 ' + bucket + '：' + found.item.id)
    const item = { ...found.item }
    if (bucket === 'done') attachEvidenceForDone(item, args)
    else clearDoneFields(item)
    if (found.bucket === 'now') board.now = null
    else board[found.bucket].splice(found.index, 1)
    board[bucket].push(item)
    changed = (action === 'complete' ? 'complete ' : 'move ') + item.id + ' → ' + bucket
  } else if (action === 'remove') {
    const found = findItem(board, args.id)
    if (found.bucket === 'now') board.now = null
    else board[found.bucket].splice(found.index, 1)
    changed = 'remove ' + found.item.id
  } else throw new Error('workspace_board_update action 只能是 add / update / set_now / move / complete / remove')
  commitShape(board)
  board.updatedBy = String(by || 'agent')
  writeProjectBoard(workspaceDir, board)
  return { board: boardView(board), revision: board.revision, changed, commit: null }
}

export function renderProjectBoard(board) {
  const view = boardView(board)
  const itemText = (item) => item.id + ' · ' + item.text
    + (item.taskId ? ' · task ' + item.taskId : '') + (item.resultId ? ' · ' + item.resultId : '') + (item.path ? ' · ' + item.path : '')
    + (item.evidence ? ' · evidence: ' + item.evidence : '') + (item.completedAt ? ' · ' + item.completedAt : '')
  const lines = ['项目看板 · revision ' + view.revision + (view.updatedAt ? ' · ' + view.updatedAt : '') + (view.updatedBy ? ' · ' + view.updatedBy : '')]
  lines.push('NOW（1）' + (view.now ? '\n  ' + itemText(view.now) : '\n  （空）'))
  lines.push('WAITING（' + view.waiting.length + '）' + (view.waiting.length ? '\n' + view.waiting.map((item) => '  ' + itemText(item)).join('\n') : '\n  （空）'))
  lines.push('BACKLOG（' + view.backlog.length + '）' + (view.backlog.length ? '\n' + view.backlog.map((item) => '  ' + itemText(item)).join('\n') : '\n  （空）'))
  lines.push('DONE（' + view.done.length + '）' + (view.done.length ? '\n' + view.done.map((item) => '  ' + itemText(item)).join('\n') : '\n  （空）'))
  lines.push('只回答「现在在哪」：规范/复盘/决策不进看板；todo_write 只管本轮。用 workspace_board_update 写入（baseRevision=' + view.revision + '）。')
  return lines.join('\n')
}
