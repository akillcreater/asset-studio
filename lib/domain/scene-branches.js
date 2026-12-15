/**
 * 导演台分支摘要（5.40.65）：8 条常驻分支各自有固定宽度 count/detail/digest。
 * 只用于读取层级与变更定位；渲染仍按 scene snapshot 的原有顺序做。
 */
import { createHash } from 'node:crypto'

export const SCENE_BRANCH_IDS = ['clips', 'audioClips', 'codeLayers', 'actors', 'actorClips', 'events', 'lipTracks', 'cues', 'groups']

const LABELS = {
  clips: '视觉', audioClips: '音频', codeLayers: '代码层', actors: 'actor 定义', actorClips: 'actor 实例',
  events: '事件', lipTracks: '口型轨', cues: 'cues', groups: '分组',
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key])
    return out
  }
  return value
}

function branchDigest(value) {
  return 'sha256:' + createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
}

function detailsOf(id, items, snapshot) {
  if (id === 'clips') return {
    motionClipCount: items.filter((clip) => clip.motion).length,
    hiddenClipCount: items.filter((clip) => clip.visible === false).length,
  }
  if (id === 'audioClips') return { totalDurationFrames: items.reduce((sum, clip) => sum + (Number(clip.durationFrames) || 0), 0) }
  if (id === 'lipTracks') return { labeledTracks: items.filter((track) => Array.isArray(track.labels) && track.labels.length > 0).length }
  if (id === 'groups') return { rootCount: items.filter((group) => !group.parentId || !items.some((parent) => parent.groupId === group.parentId)).length }
  return {}
}

/** 给 view / 工具 / diff 使用的分支摘要。digest 仅 hash 该分支在 snapshot 里的内容。 */
export function sceneBranchSummaries(snapshot) {
  return SCENE_BRANCH_IDS.map((id) => {
    const items = Array.isArray(snapshot[id]) ? snapshot[id] : []
    return {
      id, label: LABELS[id], count: items.length, digest: branchDigest(items),
      detail: detailsOf(id, items, snapshot),
    }
  })
}

export function sceneBranchText(branches) {
  return branches.map((branch) => {
    const extras = []
    if (branch.id === 'clips') {
      if (branch.detail.motionClipCount) extras.push('动作脚本 ' + branch.detail.motionClipCount)
      if (branch.detail.hiddenClipCount) extras.push('隐藏 ' + branch.detail.hiddenClipCount)
    }
    if (branch.id === 'audioClips' && branch.count) extras.push('总时长 ' + branch.detail.totalDurationFrames + ' 帧')
    if (branch.id === 'lipTracks' && branch.detail.labeledTracks) extras.push('labels ' + branch.detail.labeledTracks)
    if (branch.id === 'groups' && branch.count) extras.push('顶层 ' + branch.detail.rootCount)
    return branch.label + ' ' + branch.count + (extras.length ? '（' + extras.join(' · ') + '）' : '')
  }).join(' · ')
}

export function diffSceneBranches(before, after) {
  const byId = new Map((before || []).map((branch) => [branch.id, branch]))
  return (after || []).filter((branch) => {
    const old = byId.get(branch.id)
    return !old || old.digest !== branch.digest
  })
}

/** 分支变化的短说明（给 scene_apply 回执/调试用）。 */
export function describeBranchChanges(before, after) {
  const old = new Map((before || []).map((branch) => [branch.id, branch]))
  return diffSceneBranches(before, after).map((branch) => {
    const prev = old.get(branch.id)
    return branch.id + '（' + branch.label + ' ' + (prev ? prev.count : 0) + '→' + branch.count + '）'
  }).join(' · ')
}
