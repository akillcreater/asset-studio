/**
 * 导演台分级读取（5.40.64）：overview 默认只给小摘要，list 分页，item 按 id 展开。
 * 让模型上下文随「被看的节点」增长，而不是随全部 clips / 脚本 / 帧增长。
 */
import { motionProbeBrief } from './scene-probe.js'
import { sceneBranchText } from './scene-branches.js'
import { groupSummaryLine } from './scene-groups.js'

export const SCENE_LIST_KINDS = ['clips', 'audioClips', 'codeLayers', 'actors', 'actorClips', 'events', 'lipTracks', 'cues', 'groups']

function clipLabel(clip) {
  return String((clip.asset && (clip.asset.alias || clip.asset.name)) || clip.assetId || clip.clipId)
}

function clipRange(clip) {
  return clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1)
}

function lipTrackBrief(track) {
  const fromLevels = !(Array.isArray(track.labels) && track.labels.length)
  const shownLabels = fromLevels ? (Array.isArray(track.labelsSummary) ? track.labelsSummary : []) : track.labels.slice(0, 12)
  const cells = fromLevels ? (track.levels || []).length : track.labels.length
  let text = track.trackId + ' → ' + track.audioClipId + ' · ' + track.fps + 'Hz · '
    + (shownLabels.length ? shownLabels.join('/') : '（无 labels）') + ' · ' + cells + ' 格'
  if (fromLevels) {
    text += ' · 阈值 ' + (Array.isArray(track.thresholds) ? track.thresholds.join('/') : '0.12/0.42') + ' · 保持 ' + Number(track.minHoldFrames || 0) + ' 帧'
    if (track.labelMap) text += ' · 映射 ' + ['low', 'mid', 'high'].map((key) => key + '→' + track.labelMap[key]).join(' / ')
  } else {
    text += ' · 手动 labels'
  }
  if (track.levelsNotice) text += ' · ' + track.levelsNotice
  if (track.problems && track.problems.length) text += ' · ⚠ ' + track.problems.join('；')
  return text
}

function fmtNumber(value, digits = 2) {
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  return String(Math.round(number * 10 ** digits) / 10 ** digits)
}

export function sceneIssueLines(view) {
  const lines = []
  for (const problem of view.problems || []) lines.push(String(problem.clipId || 'scene') + '：' + String(problem.message || problem))
  for (const problem of view.actorProblems || []) lines.push(String(problem.actorClipId || 'actor') + '：' + String(problem.message || problem))
  return [...new Set(lines)]
}

export function sceneOverview(view) {
  const groupSummaries = Array.isArray(view.groupSummaries) ? view.groupSummaries : []
  const warnings = Array.isArray(view.warnings) ? view.warnings : []
  const rootGroups = groupSummaries.filter((group) => !group.parentId || !groupSummaries.some((parent) => parent.groupId === group.parentId))
  return {
    revision: view.revision, canvas: view.canvas, fps: view.fps, durationFrames: view.durationFrames, background: view.background,
    counts: {
      clips: view.clips.length, audioClips: view.audioClips.length, codeLayers: view.codeLayers.length,
      actors: view.actors.length, actorClips: view.actorClips.length, events: view.events.length,
      lipTracks: view.lipTracks.length, cues: view.cues.length,
    },
    motionClipCount: view.clips.filter((clip) => clip.motion).length,
    branches: Array.isArray(view.branchSummaries) ? view.branchSummaries : [],
    groupCount: groupSummaries.length,
    groupPreview: rootGroups.slice(0, 3),
    clipPreview: view.clips.slice(0, 5).map((clip, index) => ({
      clipId: clip.clipId, label: clipLabel(clip), startFrame: clip.startFrame, durationFrames: clip.durationFrames,
      index: index + 1, hasMotion: Boolean(clip.motion), hidden: clip.visible === false,
    })),
    problemCount: sceneIssueLines(view).length,
    warningCount: warnings.length,
    warnings,
  }
}

export function sceneOverviewText(view, extra = {}) {
  const summary = sceneOverview(view)
  const c = summary.counts
  const lines = []
  lines.push('导演台 ' + (extra.taskId || '') + (extra.title ? '「' + extra.title + '」' : '') + ' · revision ' + view.revision + ' · overview')
  lines.push('场景 ' + (view.canvas ? view.canvas.w + '×' + view.canvas.h : '?') + ' · ' + view.fps + 'fps · ' + view.durationFrames + ' 帧 · 背景 ' + view.background)
  lines.push(summary.branches.length
    ? '分支摘要：' + sceneBranchText(summary.branches)
    : '数量：视觉 ' + c.clips + '（动作脚本 ' + summary.motionClipCount + '）· 音频 ' + c.audioClips + ' · 代码层 ' + c.codeLayers
      + ' · actor ' + c.actors + ' 定义/' + c.actorClips + ' 实例 · 事件 ' + c.events + ' · 口型轨 ' + c.lipTracks + ' · cues ' + c.cues)
  if (summary.groupCount) {
    const shown = summary.groupPreview.map(groupSummaryLine).join(' · ')
    lines.push('分组 ' + summary.groupCount + '（顶层 ' + (Array.isArray(view.groupSummaries) ? view.groupSummaries.filter((group) => !group.parentId || !view.groupSummaries.some((parent) => parent.groupId === group.parentId)).length : 0) + '）：' + shown + (summary.groupCount > summary.groupPreview.length ? ' … 更多：detail:"list", kind:"groups"' : ''))
  }
  if (summary.clipPreview.length) {
    lines.push('视觉索引（前 ' + summary.clipPreview.length + ' / ' + c.clips + '）：')
    for (const clip of summary.clipPreview) {
      lines.push('  #' + clip.index + ' ' + clip.clipId + ' · ' + clip.label + ' · ' + clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1)
        + '（' + clip.durationFrames + ' 帧）' + (clip.hasMotion ? ' · 动作脚本' : '') + (clip.hidden ? ' · 隐藏' : ''))
    }
  }
  const issues = sceneIssueLines(view)
  if (issues.length) {
    lines.push('问题 ' + issues.length + '（前 ' + Math.min(5, issues.length) + '）：' + issues.slice(0, 5).join('；'))
  } else lines.push('问题：0')
  const warnings = Array.isArray(view.warnings) ? view.warnings : []
  if (warnings.length) {
    lines.push('素材引入警告 ' + warnings.length + '（仅提示，不阻断确认）：' + warnings.slice(0, 5).map((item) => (item.code || 'warning') + '：' + item.message).join('；') + (warnings.length > 5 ? '；… 剩余 ' + (warnings.length - 5) + ' 条见 warnings' : ''))
  }
  lines.push('确认：' + (extra.confirmed ? String(extra.decisionId || '已确认') : (extra.decisionCount ? '确认已过期' : '未确认'))
    + (extra.digest ? ' · digest ' + String(extra.digest).slice(0, 23) + '…' : ''))
  lines.push('读明细：scene_get({taskId:' + JSON.stringify(extra.taskId || '') + ', detail:"item", id:"clip-2"})；列表：detail:"list", kind:"clips" 可带 offset/limit；全量旧视图：detail:"full"')
  return lines.join('\n')
}

function clipBriefLine(clip, index, audio) {
  const label = clipLabel(clip)
  if (audio) {
    return '♪ ' + clip.clipId + ' · ' + label + ' · ' + clipRange(clip) + '（' + clip.durationFrames + ' 帧，in ' + clip.inFrame + '）· ' + (clip.loop ? '循环' : '单次') + ' · ' + clip.gainDb + 'dB'
  }
  const t = clip.transform || {}
  return '#' + (index + 1) + ' ' + clip.clipId + ' · ' + label + ' · ' + clipRange(clip) + '（' + clip.durationFrames + ' 帧）· x' + t.x + ' y' + t.y
    + ' s' + t.scale + ' rot' + t.rotation + ' op' + clip.opacity + (clip.visible === false ? ' · 隐藏' : '') + (clip.locked ? ' · 锁定' : '')
    + (clip.motion ? ' · motion' : '') + (clip.problems && clip.problems.length ? ' · ⚠ ' + clip.problems.join('；') : '')
}

function listItems(view, kind) {
  if (kind === 'clips') return view.clips.map((clip, index) => clipBriefLine(clip, index, false))
  if (kind === 'audioClips') return view.audioClips.map((clip, index) => clipBriefLine(clip, index, true))
  if (kind === 'codeLayers') return view.codeLayers.map((layer) => '✦ ' + layer.layerId + ' · ' + layer.startFrame + '–' + (layer.startFrame + layer.durationFrames - 1) + ' · ' + String(layer.file || '') + ' · sha ' + String(layer.sha256 || '').slice(0, 12) + (layer.problems && layer.problems.length ? ' · ⚠ ' + layer.problems.join('；') : ''))
  if (kind === 'actors') return view.actors.map((actor) => '🎭 ' + actor.actorId + (actor.name ? '「' + actor.name + '」' : '') + ' · initial=' + actor.initialState + ' · states=' + Object.keys(actor.states || {}).join('/') + ' · transitions=' + (actor.transitions || []).length)
  if (kind === 'actorClips') return view.actorClips.map((clip) => 'actorClip ' + clip.actorClipId + ' · actor ' + clip.actorId + ' · ' + clipRange(clip) + ' · x' + (clip.transform && clip.transform.x || 0) + ' y' + (clip.transform && clip.transform.y || 0) + (clip.visible === false ? ' · 隐藏' : '') + ((clip.problems || []).length ? ' · ⚠ ' + clip.problems.join('；') : ''))
  if (kind === 'events') return view.events.map((event) => event.eventId + ' @f' + event.atFrame + ' → ' + event.actorId + ' : ' + event.event)
  if (kind === 'lipTracks') return (view.lipTracks || []).map((track) => 'lip ' + lipTrackBrief(track))
  if (kind === 'cues') return (view.cues || []).map((cue) => 'cue ' + cue.id + ' @f' + cue.atFrame + ' · ' + cue.label)
  if (kind === 'groups') return (view.groupSummaries || []).map(groupSummaryLine)
  throw new Error('未知 scene 列表类型：' + String(kind) + '（可用 ' + SCENE_LIST_KINDS.join(' / ') + '）')
}

/** 分页列表：offset/limit 只影响返回页，绝不返回整张表。 */
export function sceneList(view, kind = 'clips', offset = 0, limit = 12) {
  const items = listItems(view, kind)
  if (!Number.isInteger(offset) || offset < 0) throw new Error('offset 必须是非负整数')
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('limit 必须是 1–50 的整数')
  const page = items.slice(offset, offset + limit)
  return {
    kind, total: items.length, offset, limit, nextOffset: offset + page.length < items.length ? offset + page.length : null,
    items: page,
    text: '导演台列表 · ' + kind + ' · 总计 ' + items.length + ' · 当前 ' + (page.length ? offset + '–' + (offset + page.length - 1) : '空') + ' · 页大 ' + limit + '\n'
      + (page.length ? page.join('\n') : '（无条目）')
      + (offset + page.length < items.length ? '\n下一页：scene_get({taskId, detail:"list", kind:"' + kind + '", offset:' + (offset + page.length) + ', limit:' + limit + '})' : ''),
  }
}

function findSceneItem(view, id) {
  for (const [kind, arr, key] of [
    ['clips', view.clips, 'clipId'], ['audioClips', view.audioClips, 'clipId'], ['codeLayers', view.codeLayers, 'layerId'],
    ['actors', view.actors, 'actorId'], ['actorClips', view.actorClips, 'actorClipId'], ['events', view.events, 'eventId'],
    ['lipTracks', view.lipTracks || [], 'trackId'], ['cues', view.cues || [], 'id'],
    ['groups', view.groups || [], 'groupId'],
  ]) {
    const index = arr.findIndex((item) => item[key] === id)
    if (index >= 0) return { kind, index, item: arr[index] }
  }
  return null
}

function describeClipItem(view, clip, index, atFrame) {
  const lines = [clipBriefLine(clip, index, false)]
  lines.push('资产 ' + clip.assetId + '@v' + clip.assetVersion + (clip.asset ? ' · ' + clip.asset.assetType + ' · ' + clip.asset.status : ''))
  lines.push('时间 startFrame=' + clip.startFrame + ' · durationFrames=' + clip.durationFrames + ' · ' + (clip.asset && clip.asset.assetType === 'video' ? 'sourceInMs=' + (clip.sourceInMs || 0) : 'inFrame=' + clip.inFrame) + ' · speed=' + clip.speed + ' · loop=' + clip.loop + ' · visible=' + (clip.visible !== false) + ' · locked=' + Boolean(clip.locked))
  if (clip.motion) {
    lines.push('动作脚本 · ' + String(clip.motion.file || '') + ' · ' + clip.motion.frames.length + ' 帧 · sha ' + String(clip.motion.sha256 || '').slice(0, 12))
    const probe = motionProbeBrief(view, clip)
    if (probe && probe.text) lines.push(probe.text)
  }
  if (Number.isFinite(atFrame)) {
    const local = atFrame - clip.startFrame
    if (local < 0 || local >= clip.durationFrames) lines.push('atFrame f' + atFrame + ' 不在 clip 有效范围 ' + clipRange(clip))
    else {
      const value = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames[local] : null
      const t = value || clip.transform || {}
      const op = value ? value.opacity : clip.opacity
      lines.push('atFrame f' + atFrame + ' 有效值：x ' + fmtNumber(t.x) + ' · y ' + fmtNumber(t.y) + ' · scale ' + fmtNumber(t.scale) + ' · rotation ' + fmtNumber(t.rotation || 0) + ' · opacity ' + fmtNumber(op) + (value ? '（动作脚本）' : '（静态 transform）'))
    }
  }
  if (clip.motion && clip.motion.code) {
    lines.push('动作脚本源码：')
    for (const codeLine of String(clip.motion.code).split('\n')) lines.push('  │ ' + codeLine)
  }
  if (clip.problems && clip.problems.length) lines.push('问题：' + clip.problems.join('；'))
  return lines.join('\n')
}

export function sceneItem(view, id, atFrame) {
  if (!id) throw new Error('detail:"item" 需要 id')
  const found = findSceneItem(view, String(id))
  if (!found) throw new Error('没有这个 scene item：' + String(id) + '（先 scene_get detail:"list" 查 id）')
  const { kind, index, item } = found
  if (kind === 'clips') return { kind, id: String(id), text: describeClipItem(view, item, index, atFrame) }
  if (kind === 'audioClips') return { kind, id: String(id), text: clipBriefLine(item, index, true) + '\ninFrame=' + item.inFrame + ' · loop=' + item.loop + ' · gainDb=' + item.gainDb + ' · ' + JSON.stringify(item.transform || {}) }
  if (kind === 'codeLayers') {
    return { kind, id: String(id), text: '✦ 代码层 ' + item.layerId + ' · ' + clipRange(item) + ' · ' + String(item.file || '') + ' · sha ' + String(item.sha256 || '').slice(0, 12) + '\nparams: ' + JSON.stringify(item.params || {}) + '\n' + (item.problems && item.problems.length ? '问题：' + item.problems.join('；') + '\n' : '') + '源码：\n' + String(item.code || '').split('\n').map((line) => '  │ ' + line).join('\n') }
  }
  if (kind === 'actors') {
    const lines = ['🎭 ' + item.actorId + (item.name ? '「' + item.name + '」' : '') + ' · initial=' + item.initialState + ' · params=' + JSON.stringify(item.params || {})]
    for (const [name, state] of Object.entries(item.states || {})) lines.push('  state ' + name + ' → ' + state.assetId + '@v' + state.assetVersion + ' · loop=' + (state.loop || 'inherit') + ((state.problems || []).length ? ' ⚠ ' + state.problems.join('；') : ''))
    for (const transition of item.transitions || []) lines.push('  ' + transition.from + ' --' + transition.event + '--> ' + transition.to + (transition.guard ? ' when ' + transition.guard : ''))
    if (item.mouth) lines.push('  mouth slot(' + item.mouth.slot.x + ',' + item.mouth.slot.y + ') default=' + item.mouth.default + ' · ' + Object.keys(item.mouth.shapes || {}).join(' / '))
    return { kind, id: String(id), text: lines.join('\n') }
  }
  if (kind === 'actorClips') return { kind, id: String(id), text: clipBriefLine(item, index, false) + '\nactor=' + item.actorId + ' · lipTrackId=' + String(item.lipTrackId || '') + ' · 转移=' + (item.traceTransitions || []).length }
  if (kind === 'events') return { kind, id: String(id), text: '事件 ' + item.eventId + ' · f' + item.atFrame + ' → ' + item.actorId + ' : ' + item.event }
  if (kind === 'lipTracks') return { kind, id: String(id), text: '口型轨 ' + lipTrackBrief(item) + ((item.problems && item.problems.length) ? '\n问题：' + item.problems.join('；') : '') }
  if (kind === 'groups') {
    const summary = (view.groupSummaries || []).find((group) => group.groupId === item.groupId)
    const shown = item.members.slice(0, 60).join(', ') + (item.members.length > 60 ? ' … (+' + (item.members.length - 60) + ')' : '')
    const acceptance = Array.isArray(item.acceptance) ? item.acceptance.map((entry) => '  [' + String(entry.state || 'pending') + '] ' + String(entry.id || '') + ' · ' + String(entry.text || '') + (entry.note ? ' — ' + entry.note : '')).join('\n') : ''
    return {
      kind, id: String(id),
      text: (summary ? groupSummaryLine(summary) : groupSummaryLine({ ...item, byKind: {}, childGroupIds: [], subtreeMemberCount: item.members.length, subtreeGroupCount: 0, missingMembers: [], label: item.groupId }))
        + '\nmembers: ' + (shown || '（空）') + (acceptance ? '\n验收项：\n' + acceptance : '\n验收项：（无）'),
    }
  }
  return { kind, id: String(id), text: 'cue ' + item.id + ' @f' + item.atFrame + ' · ' + item.label }
}

export function renderSceneItem(view, id, atFrame) {
  const item = sceneItem(view, id, atFrame)
  return { ...item, text: '导演台单项 · ' + item.kind + ' · ' + item.id + '\n' + item.text }
}
