/**
 * 导演台「演员」Tab 内容（B-85 / 5.41.30）。
 * 只负责当前帧状态、最近状态转移和事件按钮；帧/选中状态仍由 SceneTaskView 持有。
 */
import { h } from '../react.js'
import { Btn } from '../controls.js'

export function SceneActorPanel(props) {
  const S = props.S
  const actorClips = Array.isArray(props.actorClips) ? props.actorClips : []
  const actors = Array.isArray(props.actors) ? props.actors : []
  const lipTracks = Array.isArray(props.lipTracks) ? props.lipTracks : []
  const safeFrame = Number(props.safeFrame) || 0
  if (!actorClips.length) return h('div', { style: S.type.hint }, '这个场景还没有上场演员（actorClip）。')

  return h('div', { key: 'scene-actors', 'data-probe': 'scene-actors', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
    lipTracks.length ? h('span', { key: 'lip-params', 'data-probe': 'scene-lip-track-params', style: S.type.hint }, '口型轨参数：' + lipTracks.map((track) => track.trackId + ' · ' + track.fps + 'Hz · 阈值 ' + (Array.isArray(track.thresholds) ? track.thresholds.join('/') : '0.12/0.42') + ' · 保持 ' + Number(track.minHoldFrames || 0) + ' 帧').join('；')) : null,
    ...actorClips.map((actorClip) => {
      const actor = actors.find((item) => item.actorId === actorClip.actorId)
      const local = safeFrame - Number(actorClip.startFrame)
      const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null
      const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : ''
      const mouthAnchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null
      const transitions = Array.isArray(actorClip.traceTransitions) ? actorClip.traceTransitions : []
      const last = transitions.filter((item) => item.frame <= safeFrame).slice(-1)[0] || null
      const events = actor ? [...new Set((actor.transitions || []).map((item) => item.event).filter((event) => event && event !== 'ANIM_END'))] : []
      return h('div', { key: 'actor-' + actorClip.actorClipId, 'data-probe': 'scene-actor-' + actorClip.actorClipId, style: { display: 'flex', flexDirection: 'column', gap: 4, padding: '4px 0', borderTop: S.borderWidth + ' solid ' + S.line } }, [
        h('div', { key: 'line', style: S.type.hint }, '🎭 ' + String((actor && actor.name) || actorClip.actorId) + ' · ' + actorClip.actorClipId + ' · ' + (safeFrame >= actorClip.startFrame && safeFrame < actorClip.startFrame + actorClip.durationFrames
          ? (step ? step.state + ' (s' + step.stateFrame + ')' : '状态未算出')
          : '未上场')
          + (actor && actor.mouth ? ' · mouth ' + (mouthKey || '—') + (actorClip.lipTrackId ? ' · ' + actorClip.lipTrackId : '') + (mouthAnchor ? ' · anchor(' + mouthAnchor.x + ',' + mouthAnchor.y + ')' : '') : '')),
        last ? h('div', { key: 'last', style: S.type.hint }, '最近转移：f' + last.frame + ' ' + last.from + ' --' + last.event + '--> ' + last.to) : null,
        events.length ? h('div', { key: 'events', style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } }, [
          h('span', { key: 'l', style: S.type.hint }, '发事件 @ 帧 ' + safeFrame + '：'),
          ...events.map((event) => h(Btn, { key: event, tone: 'quiet', size: 'sm', disabled: props.busy === true, 'data-probe': 'scene-actor-event-' + actorClip.actorClipId + '-' + event, onClick: () => { if (typeof props.onEvent === 'function') props.onEvent(actorClip.actorId, event) } }, event)),
        ]) : null,
      ])
    }),
  ])
}
