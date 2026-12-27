/**
 * 导演台内容区 Tabs（B-85 / 5.41.30）：片段 / 代码层 / 演员 / 分组。
 * 屏幕与时间轴始终在 Tabs 之上；这里只承载对象清单，选择/播放头状态仍由 SceneTaskView 持有。
 */
import { React, h } from '../react.js'
import { Btn, DisclosureButton, TabStrip } from '../controls.js'
import { clipLabel } from './SceneClipInspector.js'

function Fold(props) {
  const S = props.S
  const [open, setOpen] = React.useState(props.defaultOpen !== false)
  return h('div', { key: props.id, style: { border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, padding: 6 } }, [
    h(DisclosureButton, {
      key: 'head', S, open, 'data-probe': props.probe,
      style: { width: '100%', justifyContent: 'flex-start', ...S.type.bodyStrong },
      onClick: () => setOpen(!open),
    }, props.title + ' · ' + String(props.count)),
    open ? h('div', { key: 'body', style: { display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 } }, props.children) : null,
  ])
}

export function clipRangeInfo(clip, totalFrames, fps) {
  const total = Math.max(1, Number(totalFrames) || 1)
  const start = Math.max(0, Number(clip && clip.startFrame) || 0)
  const frames = Math.max(0, Number(clip && clip.durationFrames) || 0)
  const leftPct = Math.min(100, Math.max(0, start / total * 100))
  const rightPct = Math.min(100, Math.max(0, (start + frames) / total * 100))
  return {
    startFrame: start,
    endFrame: start + frames - 1,
    frames,
    leftPct,
    widthPct: Math.max(0, rightPct - leftPct),
    durationText: Number(fps) > 0 ? (Math.round(frames / Number(fps) * 10) / 10).toFixed(1) + ' 秒' : '',
  }
}

export const CLIP_LIST_MAX_VISIBLE = 4

export function clipRowNo(index) { return '#' + String(index + 1).padStart(2, '0') }

export function clipListWindow(rows, selectedId, expanded, max = CLIP_LIST_MAX_VISIBLE) {
  const limit = Math.max(1, Number(max) || CLIP_LIST_MAX_VISIBLE)
  if (expanded || rows.length <= limit) return { visible: rows, hiddenCount: 0, pinned: false }
  const selectedIndex = rows.findIndex(({ clip }) => clip && clip.clipId === selectedId)
  if (selectedIndex >= limit) {
    return {
      visible: [rows[selectedIndex]].concat(rows.slice(0, limit - 1)),
      hiddenCount: rows.length - limit,
      pinned: true,
    }
  }
  return { visible: rows.slice(0, limit), hiddenCount: rows.length - limit, pinned: false }
}

function ClipList(props) {
  const S = props.S
  const [expanded, setExpanded] = React.useState(false)
  const items = props.clips || []
  if (!items.length) return h('div', { style: S.type.hint }, props.empty || '（空）')
  const totalFrames = Math.max(1, Number(props.totalFrames) || 1)
  const rows = items.map((clip, index) => ({ clip, index }))
  if (props.reverse) rows.reverse()
  const windowed = clipListWindow(rows, props.selectedId, expanded)
  const overflow = rows.length > CLIP_LIST_MAX_VISIBLE
  const list = h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } }, windowed.visible.map(({ clip, index }) => {
    const selected = clip.clipId === props.selectedId
    const hidden = clip.visible === false
    const range = clipRangeInfo(clip, totalFrames, props.fps)
    const rowNo = clipRowNo(index)
    const rangeTitle = rowNo + ' · ' + clip.clipId + ' · 第 ' + range.startFrame + '–' + range.endFrame + ' 帧（含两端）· 共 ' + range.frames + ' 帧'
      + (range.durationText ? ' · ' + range.durationText : '') + ' · 场景共 ' + totalFrames + ' 帧'
    return h(Btn, {
      key: clip.clipId, tone: 'quiet', size: 'sm', selected, 'data-probe': 'scene-clip-list-' + clip.clipId,
      style: { width: '100%', height: 'auto', minHeight: 30, minWidth: 0, justifyContent: 'space-between', alignItems: 'center', gap: 8, textAlign: 'left', padding: '4px 5px', ...S.type.body },
      onClick: () => { if (typeof props.onSelect === 'function') props.onSelect(clip) },
    }, [
      h('span', { key: 'label', style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: '1 1 auto' } }, [
        h('span', { key: 'no', style: { ...S.type.code, color: S.keepAccent, fontWeight: S.weightMedium, flex: '0 0 auto' } }, (props.audio ? '♪ ' : '') + rowNo),
        windowed.pinned && selected ? h('span', { key: 'pin', style: { ...S.type.label, color: S.keepAccent, flex: '0 0 auto' } }, '当前') : null,
        h('span', { key: 'name', style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, clipLabel(clip) + (hidden ? ' · 隐藏' : '')),
      ]),
      h('span', { key: 'range', className: 'dshas-scene-cliprange', title: rangeTitle, style: { display: 'flex', alignItems: 'center', gap: 6, flex: '0 0 auto', marginLeft: 'auto' } }, [
        h('span', { key: 'bar', className: 'dshas-scene-rangebar', 'aria-hidden': true, style: { '--dshas-range-left': range.leftPct + '%', '--dshas-range-width': range.widthPct + '%', '--dshas-range-rail': S.line2, '--dshas-range-fill': S.keepAccent } },
          h('span', { key: 'fill', className: 'dshas-scene-rangebar__fill' })),
        h('span', { key: 'txt', style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0 } }, [
          h('span', { key: 'line', style: { display: 'flex', alignItems: 'baseline', gap: 5, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }, [
            h('span', { key: 'frames', style: S.type.body }, range.startFrame + '–' + range.endFrame + ' 帧'),
          ]),
          h('span', { key: 'dur', style: { ...S.type.hint, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } },
            range.frames + ' 帧' + (range.durationText ? ' · ' + range.durationText : '')),
        ]),
      ]),
    ])
  }))
  const toggle = overflow ? h(DisclosureButton, {
    key: 'more', S, open: expanded,
    'data-probe': 'scene-clip-list-toggle-' + (props.audio ? 'audio' : 'visual'),
    style: { ...S.type.label, width: 'fit-content' },
    onClick: () => setExpanded(!expanded),
  }, expanded ? '收起 · 共 ' + rows.length + ' 条' : '还有 ' + windowed.hiddenCount + ' 条 · 展开全部（共 ' + rows.length + ' 条）') : null
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } }, [list, toggle])
}

export function SceneClipsPanel(props) {
  const S = props.S
  const clips = Array.isArray(props.clips) ? props.clips : []
  const audioClips = Array.isArray(props.audioClips) ? props.audioClips : []
  const maxEnd = clips.concat(audioClips).reduce((max, clip) => Math.max(max, (Number(clip.startFrame) || 0) + (Number(clip.durationFrames) || 0)), 0)
  const totalFrames = Math.max(1, Number(props.durationFrames) || 0, maxEnd)
  return h('div', { key: 'scene-clips-panel', 'data-scene-clips-panel': 'root', style: { display: 'flex', flexDirection: 'column', gap: S.space8 } }, [
    clips.length || audioClips.length ? h('div', { key: 'range-legend', style: { ...S.type.hint, textAlign: 'right' } }, '占用范围 · 共 ' + totalFrames + ' 帧') : null,
    h(Fold, { key: 'visual', id: 'visual', S, title: '视觉 clip', count: clips.length, defaultOpen: true, probe: 'scene-clips-visual-fold' },
      h(ClipList, { S, clips, selectedId: props.selectedId, reverse: true, totalFrames, fps: props.fps, empty: '还没有视觉 clip。可在上方「素材」区添加。', onSelect: props.onSelect })),
    h(Fold, { key: 'audio', id: 'audio', S, title: '音频 clip', count: audioClips.length, defaultOpen: true, probe: 'scene-clips-audio-fold' },
      h(ClipList, { S, clips: audioClips, audio: true, selectedId: props.selectedId, totalFrames, fps: props.fps, empty: '还没有音频 clip。', onSelect: props.onSelect })),
  ])
}

export function SceneGroupsPanel(props) {
  const S = props.S
  const groups = Array.isArray(props.groups) ? props.groups : []
  if (!groups.length) return h('div', { style: S.type.hint }, '这个场景还没有分组。')
  return h('div', { key: 'scene-groups-panel', 'data-scene-groups-panel': 'root', style: { display: 'flex', flexDirection: 'column', gap: 6 } }, groups.map((group) => {
    const acceptance = group.acceptance && typeof group.acceptance === 'object' && group.acceptance.total !== undefined ? group.acceptance : null
    return h('div', { key: group.groupId, 'data-scene-group-row': group.groupId, style: { border: S.borderWidth + ' solid ' + S.line, borderRadius: S.radiusSm, background: S.card, padding: 6, display: 'flex', flexDirection: 'column', gap: 2 } }, [
      h('div', { key: 'head', style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } }, [
        h('span', { key: 'name', style: S.type.bodyStrong }, String(group.name || group.label || group.groupId)),
        h('span', { key: 'id', style: S.type.code }, group.groupId),
        h('span', { key: 'state', style: { ...S.type.hint, marginLeft: 'auto' } }, String(group.statusLabel || group.status || '') + (group.memberCount !== undefined ? ' · ' + group.memberCount + ' 成员' : '') + (acceptance ? ' · 验收 ' + acceptance.passed + '/' + acceptance.total : '')),
      ]),
      group.goal ? h('div', { key: 'goal', style: S.type.hint }, String(group.goal)) : null,
      (group.missingMembers || []).length ? h('div', { key: 'missing', style: S.warnLine }, '缺失成员：' + group.missingMembers.join('、')) : null,
    ])
  }))
}

export function SceneContentTabs(props) {
  const S = props.S
  const tabs = (Array.isArray(props.tabs) ? props.tabs : []).filter(Boolean)
  if (!tabs.length) return null
  const activeId = tabs.some((tab) => tab.id === props.active) ? props.active : tabs[0].id
  return h('div', { key: 'scene-content-tabs', 'data-scene-content-tabs': 'root', style: { display: 'flex', flexDirection: 'column', gap: S.space8, borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: S.space8 } }, [
    h('div', { key: 'bar', style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } }, h(TabStrip, {
      label: '编排内容对象', value: activeId,
      options: tabs.map((tab) => ({ value: tab.id, label: tab.label + ' ' + String(tab.count || 0) + (tab.warn ? ' · ⚠' + tab.warn : ''), probe: 'scene-content-tab-' + tab.id })),
      onChange: (value) => { if (typeof props.onChange === 'function') props.onChange(value) },
    })),
    ...tabs.map((tab) => h('div', { key: 'panel-' + tab.id, 'data-scene-content-panel': tab.id, style: { display: activeId === tab.id ? 'block' : 'none', minWidth: 0 } }, tab.content)),
  ])
}
