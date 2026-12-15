/**
 * 导演台 shot/group 数据树（5.40.66）：scene.groups 的成员引用 + parentId 树 + 摘要。
 * 不改变渲染/导出顺序；只给读取层与编辑回执提供可下钻的层级。
 */
import { createHash } from 'node:crypto'

export const GROUP_MEMBER_KINDS = ['clips', 'audioClips', 'codeLayers', 'actors', 'actorClips', 'events', 'lipTracks', 'cues']
export const GROUP_STATUSES = ['planned', 'in_progress', 'review', 'done', 'blocked']
export const GROUP_STATUS_LABELS = { planned: '计划', in_progress: '进行中', review: '待验收', done: '已完成', blocked: '阻塞' }
export const GROUP_ACCEPTANCE_STATES = ['pending', 'pass', 'fail']

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key])
    return out
  }
  return value
}

function digest(value) {
  return 'sha256:' + createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
}

function memberId(item, kind) {
  if (kind === 'cues') return String(item.id || '')
  if (kind === 'actors') return String(item.actorId || '')
  if (kind === 'actorClips') return String(item.actorClipId || '')
  if (kind === 'codeLayers') return String(item.layerId || '')
  if (kind === 'events') return String(item.eventId || '')
  if (kind === 'lipTracks') return String(item.trackId || '')
  return String(item.clipId || '')
}

function groupLabel(group) {
  return group.name ? group.groupId + '「' + group.name + '」' : group.groupId
}

/** 对 snapshot.groups 做完整摘要：byKind / children / subtree count / content digest。 */
export function sceneGroupSummaries(snapshot) {
  const groups = Array.isArray(snapshot && snapshot.groups) ? snapshot.groups : []
  const ids = new Map()
  for (const kind of GROUP_MEMBER_KINDS) for (const item of snapshot[kind] || []) {
    const id = memberId(item, kind)
    if (id && !ids.has(id)) ids.set(id, { kind, item })
  }
  const children = new Map(groups.map((group) => [group.groupId, []]))
  for (const group of groups) if (group.parentId && children.has(group.parentId)) children.get(group.parentId).push(group.groupId)
  const memo = new Map()
  const digestOf = (group, stack = new Set()) => {
    if (memo.has(group.groupId)) return memo.get(group.groupId)
    if (stack.has(group.groupId)) return 'sha256:cycle-' + group.groupId
    stack.add(group.groupId)
    const memberParts = group.members.map((id) => {
      const entry = ids.get(id)
      return entry ? id + ':' + digest(entry.item) : id + ':missing'
    })
    const childParts = (children.get(group.groupId) || []).map((id) => {
      const child = groups.find((candidate) => candidate.groupId === id)
      return id + ':' + (child ? digestOf(child, new Set(stack)) : 'missing')
    })
    const out = digest({ ...group, memberParts, childParts })
    stack.delete(group.groupId)
    memo.set(group.groupId, out)
    return out
  }
  const byId = new Map(groups.map((group) => [group.groupId, group]))
  const subtree = new Map()
  const countSubtree = (groupId, stack = new Set()) => {
    if (subtree.has(groupId)) return subtree.get(groupId)
    if (stack.has(groupId)) return { members: 0, groups: 0 }
    const group = byId.get(groupId)
    if (!group) return { members: 0, groups: 0 }
    stack = new Set(stack); stack.add(groupId)
    let members = group.members.length
    let groupCount = 1
    for (const childId of children.get(groupId) || []) {
      const child = countSubtree(childId, stack)
      members += child.members; groupCount += child.groups
    }
    const result = { members, groups: groupCount }
    subtree.set(groupId, result)
    return result
  }
  return groups.map((group) => {
    const acceptance = { total: 0, passed: 0, pending: 0, failed: 0 }
    for (const item of Array.isArray(group.acceptance) ? group.acceptance : []) {
      acceptance.total += 1
      if (item.state === 'pass') acceptance.passed += 1
      else if (item.state === 'fail') acceptance.failed += 1
      else acceptance.pending += 1
    }
    const byKind = {}
    const missingMembers = []
    for (const id of group.members) {
      const entry = ids.get(id)
      if (!entry) { missingMembers.push(id); continue }
      byKind[entry.kind] = (byKind[entry.kind] || 0) + 1
    }
    const sub = countSubtree(group.groupId)
    return {
      groupId: group.groupId, name: group.name || '', parentId: group.parentId || '',
      memberCount: group.members.length, byKind, missingMembers,
      childGroupIds: children.get(group.groupId) || [],
      subtreeMemberCount: sub.members, subtreeGroupCount: sub.groups - 1,
      digest: digestOf(group),
      label: groupLabel(group),
      goal: group.goal || '', status: group.status || 'planned', statusLabel: GROUP_STATUS_LABELS[group.status || 'planned'] || '计划',
      acceptance,
    }
  })
}

/** 只描述变化的分组；不再向模型返回全树。 */
export function describeGroupChanges(before, after) {
  const old = new Map((before || []).map((group) => [group.groupId, group]))
  const changed = []
  for (const group of after || []) {
    const prev = old.get(group.groupId)
    if (!prev || prev.digest !== group.digest) changed.push(group.groupId)
  }
  for (const group of before || []) if (!after.some((item) => item.groupId === group.groupId)) changed.push(group.groupId + '（已删除）')
  return changed.join(' · ')
}

export function groupSummaryLine(group) {
  const kinds = Object.entries(group.byKind || {}).map(([kind, count]) => kind + ' ' + count).join(' · ')
  const children = group.childGroupIds && group.childGroupIds.length ? ' · 子组 ' + group.childGroupIds.join(',') : ''
  const acceptance = group.acceptance
    ? ' · 验收 ' + group.acceptance.passed + '/' + group.acceptance.total + (group.acceptance.failed ? '（fail ' + group.acceptance.failed + '）' : '')
    : ''
  return group.label + ' · ' + (group.statusLabel || GROUP_STATUS_LABELS[group.status || 'planned'] || '计划') + (group.goal ? ' · 目标:' + String(group.goal).slice(0, 80) : '')
    + ' · ' + group.memberCount + ' 项' + (kinds ? '（' + kinds + '）' : '') + children + acceptance
    + ' · 子树 ' + group.subtreeMemberCount + ' 项/' + group.subtreeGroupCount + ' 子组'
    + (group.missingMembers.length ? ' · ⚠ 无此成员：' + group.missingMembers.join(',') : '')
}
