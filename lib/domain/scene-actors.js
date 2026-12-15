/**
 * 导演台 actor 状态机（5.40.54）
 *
 * 结构化状态图 + 可选 JS guard，按帧给出确定性的 actor 轨迹。
 * 状态引用 sprite 资产 pin 版本；ANIM_END 是非循环状态播完后的自动事件。
 */
const guardCache = new Map()

function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object || {}, key) }

export function actorEffectiveLoop(state) {
  if (!state) return true
  const mode = state.loop || 'inherit'
  if (mode === 'loop') return true
  if (mode === 'once') return false
  return state.resolved ? state.resolved.loop !== false : true
}

export function actorNaturalFrames(state, sceneFps) {
  if (!state || !state.resolved) return 1
  const fp = Number(state.resolved.fps) || Number(sceneFps) || 24
  const count = Math.max(1, Number(state.resolved.frameCount) || 1)
  return Math.max(1, Math.ceil(count / fp * (Number(sceneFps) || 24)))
}

export function actorSpriteFrame(state, stateFrame, sceneFps) {
  if (!state || !state.resolved) return null
  const count = Math.max(1, Number(state.resolved.frameCount) || 1)
  const srcFps = Number(state.resolved.fps) || Number(sceneFps) || 24
  const looping = actorEffectiveLoop(state)
  let at = Math.floor(Number(stateFrame) * srcFps / (Number(sceneFps) || 24))
  if (looping) at = ((at % count) + count) % count
  else at = Math.max(0, Math.min(count - 1, at))
  return at
}

export function actorSpriteFrameObject(state, stateFrame, sceneFps) {
  if (!state || !state.resolved) return null
  const frames = Array.isArray(state.resolved.frames) ? state.resolved.frames : []
  const at = actorSpriteFrame(state, stateFrame, sceneFps)
  if (at === null) return null
  return frames[at] || null
}

function compileGuard(guard) {
  const source = String(guard || '').trim()
  if (source === '') return null
  if (guardCache.has(source)) return guardCache.get(source)
  let fn
  try {
    fn = new Function('ctx', '"use strict"; return (' + source + ');')
  } catch (failure) {
    throw new Error('guard 语法错误：' + String((failure && failure.message) || failure))
  }
  guardCache.set(source, fn)
  return fn
}

export function validateActorGuard(guard) {
  compileGuard(guard)
  return true
}

function transitionMatches(actor, transition, state, event, context) {
  if (!transition) return false
  if (transition.event !== event) return false
  if (transition.from !== '*' && transition.from !== state) return false
  if (!transition.guard) return true
  const fn = compileGuard(transition.guard)
  try {
    return fn(context) === true
  } catch (failure) {
    throw new Error('guard 运行错误（' + transition.from + ' --' + event + '--> ' + transition.to + '）：' + String((failure && failure.message) || failure))
  }
}

function transitionOf(actor, state, event, context) {
  for (const transition of actor.transitions || []) {
    if (transitionMatches(actor, transition, state, event, context)) return transition
  }
  return null
}

/**
 * 从 clip 起点按帧步进：先发当前帧事件，再处理非循环状态播完的 ANIM_END。
 * 返回 { frames:[{state,stateFrame}], transitions:[{frame,from,event,to}], problems:[] }
 */
export function simulateActorClip({ actor, actorClip, scene, fps }) {
  const problems = []
  const transitions = []
  const frames = []
  if (!actor) return { frames, transitions, problems: ['actor 不存在：' + String(actorClip && actorClip.actorId || '')] }
  const states = actor.states || {}
  if (!hasOwn(states, actor.initialState)) return { frames, transitions, problems: ['initialState 不存在：' + String(actor.initialState || '')] }
  const total = Math.max(0, Math.min(Number(actorClip.durationFrames) || 0, Number(scene.durationFrames) - Number(actorClip.startFrame)))
  const eventsAt = new Map()
  for (const item of scene.events || []) {
    if (item.actorId !== actor.actorId) continue
    if (item.atFrame < actorClip.startFrame || item.atFrame >= actorClip.startFrame + total) continue
    const list = eventsAt.get(item.atFrame) || []
    list.push(item)
    eventsAt.set(item.atFrame, list)
  }
  let stateName = actor.initialState
  let stateFrame = 0
  for (let local = 0; local < total; local += 1) {
    const globalFrame = Number(actorClip.startFrame) + local
    const context = (frame, sf, eventName) => ({
      frame, localFrame: local, stateFrame: sf, state: stateName, from: stateName,
      actorId: actor.actorId, event: eventName, params: actor.params || {},
      durationFrames: total, fps,
    })
    let transitionsThisFrame = 0
    for (const eventItem of eventsAt.get(globalFrame) || []) {
      if (transitionsThisFrame >= 8) { problems.push('事件转移超过 8 次：frame ' + globalFrame); break }
      let matched = null
      try { matched = transitionOf(actor, stateName, eventItem.event, context(globalFrame, stateFrame, eventItem.event)) }
      catch (failure) { problems.push(String((failure && failure.message) || failure)); break }
      if (matched) {
        transitions.push({ frame: globalFrame, from: stateName, event: eventItem.event, to: matched.to })
        stateName = matched.to
        stateFrame = 0
        transitionsThisFrame += 1
      }
    }
    if (!hasOwn(states, stateName)) { problems.push('状态不存在：' + stateName); break }
    let auto = 0
    while (!actorEffectiveLoop(states[stateName]) && stateFrame >= actorNaturalFrames(states[stateName], fps)) {
      if (auto >= 8) { problems.push('ANIM_END 转移超过 8 次：frame ' + globalFrame); break }
      let matched = null
      try { matched = transitionOf(actor, stateName, 'ANIM_END', context(globalFrame, stateFrame, 'ANIM_END')) }
      catch (failure) { problems.push(String((failure && failure.message) || failure)); break }
      if (!matched) break
      transitions.push({ frame: globalFrame, from: stateName, event: 'ANIM_END', to: matched.to })
      stateName = matched.to
      stateFrame = 0
      auto += 1
      if (!hasOwn(states, stateName)) { problems.push('ANIM_END 后状态不存在：' + stateName); break }
    }
    if (!hasOwn(states, stateName)) break
    const stateDef = states[stateName]
    const natural = actorNaturalFrames(stateDef, fps)
    frames.push({ state: stateName, stateFrame: actorEffectiveLoop(stateDef) ? stateFrame : Math.min(stateFrame, natural - 1) })
    stateFrame += 1
  }
  return { frames, transitions, problems }
}

/** 为 scene 上所有 actorClips 算轨迹；actor 快照来自 buildSceneSnapshot。 */
export function simulateSceneActors(snapshot) {
  const byId = new Map((snapshot.actors || []).map((actor) => [actor.actorId, actor]))
  const out = []
  for (const actorClip of snapshot.actorClips || []) {
    const actor = byId.get(actorClip.actorId) || null
    const trace = simulateActorClip({ actor, actorClip, scene: snapshot, fps: snapshot.fps })
    out.push({ actorClipId: actorClip.actorClipId, actorId: actorClip.actorId, ...trace })
  }
  return out
}
