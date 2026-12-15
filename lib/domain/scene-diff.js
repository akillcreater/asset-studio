/**
 * 导演台跨 revision diff（5.40.67）：只存小 manifest（branches/groups/每节点 digest），
 * 不存完整 snapshot；按 id 比较 added/modified/removed，给模型只读查询。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { sceneBranchSummaries } from './scene-branches.js'
import { GROUP_MEMBER_KINDS, sceneGroupSummaries } from './scene-groups.js'

export const SCENE_HISTORY_LIMIT = 24

function stable(value) {
  if (Array.isArray(value)) return value.map(stable)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = stable(value[key])
    return out
  }
  return value
}

function hashOf(value) {
  return 'sha256:' + createHash('sha256').update(JSON.stringify(stable(value))).digest('hex')
}

export function sceneNodeId(kind, item) {
  if (kind === 'cues') return String(item.id || '')
  if (kind === 'actors') return String(item.actorId || '')
  if (kind === 'actorClips') return String(item.actorClipId || '')
  if (kind === 'codeLayers') return String(item.layerId || '')
  if (kind === 'events') return String(item.eventId || '')
  if (kind === 'lipTracks') return String(item.trackId || '')
  return String(item.clipId || '')
}

function sceneNodes(snapshot) {
  const nodes = {}
  for (const kind of GROUP_MEMBER_KINDS) {
    nodes[kind] = (snapshot[kind] || []).map((item) => ({ id: sceneNodeId(kind, item), digest: hashOf(item) }))
  }
  return nodes
}

/** manifest 只含 h/摘要，不含完整 snapshot 或 frames。 */
export function buildSceneManifest(snapshot, meta = {}) {
  return {
    version: 1,
    revision: Number(meta.revision) || 0,
    digest: String(meta.digest || ''),
    at: String(meta.at || ''),
    branches: sceneBranchSummaries(snapshot).map((branch) => ({ id: branch.id, count: branch.count, digest: branch.digest })),
    groups: sceneGroupSummaries(snapshot).map((group) => ({ groupId: group.groupId, name: group.name, digest: group.digest, memberCount: group.memberCount })),
    nodes: sceneNodes(snapshot),
  }
}

function historyPath(workspaceDir, taskId) {
  return path.join(workspaceDir, 'tasks', String(taskId), 'scene', 'revisions.json')
}

export function readSceneHistory(workspaceDir, taskId) {
  try {
    const parsed = JSON.parse(fs.readFileSync(historyPath(workspaceDir, taskId), 'utf8'))
    return Array.isArray(parsed && parsed.entries) ? parsed.entries : []
  } catch (failure) { return [] }
}

export function writeSceneHistory(workspaceDir, taskId, entries) {
  const file = historyPath(workspaceDir, taskId)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ version: 1, entries }) + '\n', 'utf8')
}

export function mergeSceneHistory(entries, manifest, limit = SCENE_HISTORY_LIMIT) {
  const next = (entries || []).filter((entry) => Number(entry.revision) !== Number(manifest.revision))
  next.push(manifest)
  next.sort((a, b) => Number(a.revision) - Number(b.revision))
  return next.slice(-limit)
}

function idsChanged(beforeItems, afterItems) {
  const old = new Map((beforeItems || []).map((item) => [item.id, item.digest]))
  const current = new Map((afterItems || []).map((item) => [item.id, item.digest]))
  const added = [], modified = [], removed = []
  for (const [id, digest] of current) {
    if (!old.has(id)) added.push(id)
    else if (old.get(id) !== digest) modified.push(id)
  }
  for (const id of old.keys()) if (!current.has(id)) removed.push(id)
  return { added, modified, removed }
}

/** 比较两个 manifest，只返回有差异的 node/branch/group。 */
export function diffSceneManifests(before, after) {
  if (!before || !after) throw new Error('diff 需要两个 manifest')
  const branchOld = new Map((before.branches || []).map((b) => [b.id, b]))
  const branchChanges = (after.branches || []).filter((b) => { const old = branchOld.get(b.id); return !old || old.digest !== b.digest }).map((b) => ({ id: b.id, beforeCount: branchOld.get(b.id)?.count ?? null, afterCount: b.count }))
  const nodes = {}
  for (const kind of GROUP_MEMBER_KINDS) nodes[kind] = idsChanged(before.nodes && before.nodes[kind], after.nodes && after.nodes[kind])
  const oldGroups = new Map((before.groups || []).map((g) => [g.groupId, g]))
  const newGroups = new Map((after.groups || []).map((g) => [g.groupId, g]))
  const groups = { added: [], modified: [], removed: [] }
  for (const [id, group] of newGroups) { if (!oldGroups.has(id)) groups.added.push(id); else if (oldGroups.get(id).digest !== group.digest) groups.modified.push(id) }
  for (const id of oldGroups.keys()) if (!newGroups.has(id)) groups.removed.push(id)
  return { fromRevision: before.revision, toRevision: after.revision, fromDigest: before.digest, toDigest: after.digest, branchChanges, nodes, groups }
}

export function diffHasChanges(diff) {
  if (diff.branchChanges.length) return true
  if (diff.groups.added.length || diff.groups.modified.length || diff.groups.removed.length) return true
  return Object.values(diff.nodes).some((kinds) => kinds.added.length || kinds.modified.length || kinds.removed.length)
}

export function renderSceneDiff(diff) {
  if (!diffHasChanges(diff)) return '导演台 diff r' + diff.fromRevision + ' → r' + diff.toRevision + '：无差异（digest 相同）'
  const lines = ['导演台 diff r' + diff.fromRevision + ' → r' + diff.toRevision + (diff.fromDigest === diff.toDigest ? '' : ' · digest 变')]
  if (diff.branchChanges.length) lines.push('分支：' + diff.branchChanges.map((branch) => branch.id + ' ' + branch.beforeCount + '→' + branch.afterCount).join(' · '))
  for (const kind of GROUP_MEMBER_KINDS) {
    const change = diff.nodes[kind]
    if (!change.added.length && !change.modified.length && !change.removed.length) continue
    const parts = []
    if (change.added.length) parts.push('+' + change.added.join(','))
    if (change.modified.length) parts.push('~' + change.modified.join(','))
    if (change.removed.length) parts.push('-' + change.removed.join(','))
    lines.push(kind + '：' + parts.join(' '))
  }
  if (diff.groups.added.length) lines.push('分组新增：' + diff.groups.added.join('、'))
  if (diff.groups.modified.length) lines.push('分组修改：' + diff.groups.modified.join('、'))
  if (diff.groups.removed.length) lines.push('分组删除：' + diff.groups.removed.join('、'))
  return lines.join('\n')
}

export function chooseSceneDiffBase(history, currentRevision, sinceRevision) {
  const entries = Array.isArray(history) ? history : []
  if (sinceRevision !== undefined && sinceRevision !== null) {
    return entries.find((entry) => Number(entry.revision) === Number(sinceRevision)) || null
  }
  const earlier = entries.filter((entry) => Number(entry.revision) < Number(currentRevision))
  return earlier.length ? earlier[earlier.length - 1] : null
}
