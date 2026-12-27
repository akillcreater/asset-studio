/**
 * 导演台 / scene deliverable（5.40.52）
 *
 * 场景是「带时间的层栈快照」：canvas/fps/durationFrames + 视觉 cllip + 音频 clip。
 * 剪辑只能引用资产池里已存在的 assetId@assetVersion；不复制文件、不改资产。
 * 当前编排存在 task.scene，digest 由规范快照决定；确认/导出/交付都走既有 adapter seam。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { getAsset, listAssets, readAssetIndex } from '../core/assets.js'
import { resolveSpriteFrames } from '../core/sprite-assets.js'
import { addStageResult, commitWorkspace, getTask, hashFile, nextResultId, readManifest, setStageStatus, updateTask } from '../core/workspace.js'
import { nowIso } from '../core/workspace/shared.js'
import { runBinary } from './exec.js'
import { evaluateSceneCodeLayer, sceneFontFamily, sceneFontRef } from './scene-code.js'
import { actorSpriteFrame, simulateSceneActors, validateActorGuard } from './scene-actors.js'
import {
  actorMouthKeyAt, LIP_DEFAULT_FPS, LIP_DEFAULT_THRESHOLDS, LIP_MAX_MIN_HOLD_FRAMES, lipLabelsOf, mouthAnchorAt, mouthSlotOffset, normalizeLipLabelMap,
} from './scene-mouth.js'
import { evaluateClipMotionFrames } from './scene-motion.js'
import { describeBranchChanges, diffSceneBranches, sceneBranchSummaries } from './scene-branches.js'
import { GROUP_ACCEPTANCE_STATES, GROUP_STATUSES, describeGroupChanges, sceneGroupSummaries } from './scene-groups.js'
import { buildSceneManifest, mergeSceneHistory, readSceneHistory, writeSceneHistory } from './scene-diff.js'
import { ensureVideoClipFrames } from './scene-video-frames.js'
import { validateDepthTransform } from './scene-25d.js'
import { normalizeClipTimeFields } from './scene-time.js'
import { computeMaterialWarnings } from './scene-material-warnings.js'

const SCENE_RENDERER = fileURLToPath(new URL('../../engines/scene-render/render_scene.py', import.meta.url))
const AUDIO_LEVELS = fileURLToPath(new URL('../../engines/scene-render/audio_levels.py', import.meta.url))

export const SCENE_DEFAULT_FPS = 24
export const SCENE_DEFAULT_DURATION_FRAMES = 120
const VISUAL_TYPES = new Set(['image', 'sprite', 'video'])
const LOOP_MODES = new Set(['inherit', 'loop', 'once'])
const CLIP_FIELDS = ['clipId', 'assetId', 'assetVersion', 'startFrame', 'durationFrames', 'inFrame', 'sourceInMs', 'speed', 'loop', 'transform', 'opacity', 'visible', 'locked']

function intOr(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.round(number) : fallback
}

function numOr(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)) }

function normalizeBackground(value) {
  return value === 'transparent' || /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : 'transparent'
}

function defaultVisualClip(index) {
  return {
    clipId: 'clip-v' + (index + 1), assetId: '', assetVersion: 1,
    startFrame: 0, durationFrames: 1, inFrame: 0, speed: 1, loop: 'inherit',
    transform: { x: 0, y: 0, scale: 1, rotation: 0 }, opacity: 1, visible: true, locked: false,
  }
}

function defaultAudioClip(index) {
  return {
    clipId: 'clip-a' + (index + 1), assetId: '', assetVersion: 1,
    startFrame: 0, durationFrames: 1, inFrame: 0, loop: false, gainDb: 0,
  }
}

function normalizeVisualClip(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const t = source.transform && typeof source.transform === 'object' ? source.transform : {}
  const base = defaultVisualClip(index)
  const material = normalizeCodeMaterialRef(source.material)
  const depth = {}
  if (t.z !== undefined) depth.z = clamp(numOr(t.z, 0), -10000, 10000)
  if (t.rotationX !== undefined) depth.rotationX = numOr(t.rotationX, 0)
  if (t.rotationY !== undefined) depth.rotationY = numOr(t.rotationY, 0)
  if (t.perspective !== undefined) depth.perspective = clamp(numOr(t.perspective, 1200), 200, 20000)
  const motion = source.motion && typeof source.motion === 'object' && !Array.isArray(source.motion) && source.motion.file
    ? {
      file: String(source.motion.file),
      params: source.motion.params && typeof source.motion.params === 'object' && !Array.isArray(source.motion.params) ? source.motion.params : {},
    }
    : null
  return {
    clipId: String(source.clipId || base.clipId),
    assetId: String(source.assetId || ''),
    assetVersion: Math.max(1, intOr(source.assetVersion, 1)),
    startFrame: Math.max(0, intOr(source.startFrame, 0)),
    durationFrames: Math.max(1, intOr(source.durationFrames, 1)),
    inFrame: Math.max(0, intOr(source.inFrame, 0)),
    speed: clamp(numOr(source.speed, 1), 0.05, 20),
    loop: LOOP_MODES.has(source.loop) ? source.loop : 'inherit',
    transform: {
      x: numOr(t.x, 0), y: numOr(t.y, 0),
      scale: clamp(numOr(t.scale, 1), 0.01, 20),
      rotation: numOr(t.rotation, 0),
      ...depth,
    },
    opacity: clamp(numOr(source.opacity, 1), 0, 1),
    visible: source.visible !== false,
    locked: source.locked === true,
    ...(motion ? { motion } : {}),
    ...(material ? { material } : {}),
    ...(source.sourceInMs !== undefined ? { sourceInMs: Math.max(0, numOr(source.sourceInMs, 0)) } : {}),
  }
}

function normalizeAudioClip(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const base = defaultAudioClip(index)
  const material = normalizeCodeMaterialRef(source.material)
  return {
    clipId: String(source.clipId || base.clipId),
    assetId: String(source.assetId || ''),
    assetVersion: Math.max(1, intOr(source.assetVersion, 1)),
    startFrame: Math.max(0, intOr(source.startFrame, 0)),
    durationFrames: Math.max(1, intOr(source.durationFrames, 1)),
    inFrame: Math.max(0, intOr(source.inFrame, 0)),
    loop: source.loop === true,
    gainDb: clamp(numOr(source.gainDb, 0), -60, 24),
    ...(material ? { material } : {}),
  }
}

function normalizeCodeMaterialRef(raw) {
  if (!raw || typeof raw !== 'object') return null
  const materialId = String(raw.materialId || '')
  const materialVersion = Number(raw.materialVersion)
  const itemId = String(raw.itemId || '')
  const instanceId = String(raw.instanceId || '')
  if (!materialId || !Number.isInteger(materialVersion) || materialVersion < 1 || !itemId || !instanceId) return null
  return {
    materialId, materialVersion, itemId, instanceId,
    ...(raw.codeSha256 ? { codeSha256: String(raw.codeSha256) } : {}),
  }
}

function normalizeCodeLayer(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const params = source.params && typeof source.params === 'object' && !Array.isArray(source.params) ? source.params : {}
  const material = normalizeCodeMaterialRef(source.material)
  return {
    layerId: String(source.layerId || ('code-' + (index + 1))),
    file: String(source.file || ''),
    startFrame: Math.max(0, intOr(source.startFrame, 0)),
    durationFrames: Math.max(1, intOr(source.durationFrames, 1)),
    params,
    ...(material ? { material } : {}),
  }
}

function normalizeActorState(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const loop = ['inherit', 'loop', 'once'].includes(source.loop) ? source.loop : 'inherit'
  return { assetId: String(source.assetId || ''), assetVersion: Math.max(1, intOr(source.assetVersion, 1)), loop }
}

function normalizeActorDefinition(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const rawStates = source.states && typeof source.states === 'object' && !Array.isArray(source.states) ? source.states : {}
  const states = {}
  for (const key of Object.keys(rawStates)) states[String(key)] = normalizeActorState(rawStates[key])
  const transitions = Array.isArray(source.transitions) ? source.transitions.map((item) => ({
    from: String((item && item.from) || ''),
    event: String((item && item.event) || ''),
    to: String((item && item.to) || ''),
    ...(item && item.guard !== undefined && item.guard !== null && String(item.guard).trim() !== '' ? { guard: String(item.guard) } : {}),
  })) : []
  return {
    actorId: String(source.actorId || ('actor-' + (index + 1))),
    name: String(source.name || ''),
    initialState: String(source.initialState || ''),
    states,
    transitions,
    params: source.params && typeof source.params === 'object' && !Array.isArray(source.params) ? source.params : {},
    mouth: normalizeActorMouth(source.mouth),
  }
}

function normalizeActorMouth(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rawShapes = raw.shapes && typeof raw.shapes === 'object' && !Array.isArray(raw.shapes) ? raw.shapes : {}
  const shapes = {}
  for (const [name, shape] of Object.entries(rawShapes)) {
    const source = shape && typeof shape === 'object' ? shape : {}
    shapes[String(name)] = { assetId: String(source.assetId || ''), assetVersion: Math.max(1, intOr(source.assetVersion, 1)) }
  }
  if (Object.keys(shapes).length === 0) return null
  const slot = raw.slot && typeof raw.slot === 'object' ? raw.slot : {}
  const anchors = {}
  if (raw.anchors && typeof raw.anchors === 'object' && !Array.isArray(raw.anchors)) {
    for (const [stateName, anchor] of Object.entries(raw.anchors)) {
      if (Array.isArray(anchor)) anchors[String(stateName)] = anchor.map((point) => normalizeMouthPoint(point))
      else if (anchor && typeof anchor === 'object') anchors[String(stateName)] = normalizeMouthPoint(anchor)
    }
  }
  return {
    slot: { x: numOr(slot.x, 0), y: numOr(slot.y, 0) },
    shapes,
    default: String(raw.default || (shapes.closed ? 'closed' : Object.keys(shapes)[0])),
    anchors,
  }
}

function normalizeMouthPoint(raw) {
  if (Array.isArray(raw)) return { x: numOr(raw[0], 0), y: numOr(raw[1], 0) }
  const point = raw && typeof raw === 'object' ? raw : {}
  return { x: numOr(point.x, 0), y: numOr(point.y, 0) }
}

function normalizeActorClip(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const t = source.transform && typeof source.transform === 'object' ? source.transform : {}
  return {
    actorClipId: String(source.actorClipId || ('actorclip-' + (index + 1))),
    actorId: String(source.actorId || ''),
    startFrame: Math.max(0, intOr(source.startFrame, 0)),
    durationFrames: Math.max(1, intOr(source.durationFrames, 1)),
    transform: {
      x: numOr(t.x, 0), y: numOr(t.y, 0),
      scale: clamp(numOr(t.scale, 1), 0.01, 20), rotation: numOr(t.rotation, 0),
    },
    opacity: clamp(numOr(source.opacity, 1), 0, 1),
    visible: source.visible !== false,
    lipTrackId: String(source.lipTrackId || ''),
  }
}

function normalizeSceneEvent(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  return {
    eventId: String(source.eventId || ('ev-' + (index + 1))),
    atFrame: Math.max(0, intOr(source.atFrame, 0)),
    actorId: String(source.actorId || ''),
    event: String(source.event || ''),
  }
}

function normalizeLipTrack(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const levels = Array.isArray(source.levels) ? source.levels.map((value) => clamp(Number(value) || 0, 0, 1)) : []
  const labels = Array.isArray(source.labels) ? source.labels.map((value) => String(value)) : []
  const labelMap = source.labelMap === undefined || source.labelMap === null ? null : normalizeLipLabelMap(source.labelMap)
  const rawThresholds = Array.isArray(source.thresholds) ? source.thresholds.map((value) => Number(value)) : []
  const hold = Math.round(Number(source.minHoldFrames))
  return {
    trackId: String(source.trackId || ('lip-' + (index + 1))),
    audioClipId: String(source.audioClipId || ''),
    fps: Math.max(1, Math.min(240, numOr(source.fps, LIP_DEFAULT_FPS))),
    ...(labels.length ? { labels } : {}),
    ...(levels.length ? { levels } : {}),
    ...(labels.length ? {} : (labelMap ? { labelMap } : {})),
    thresholds: rawThresholds.length >= 2 && Number.isFinite(rawThresholds[0]) && Number.isFinite(rawThresholds[1])
      ? [rawThresholds[0], rawThresholds[1]] : [...LIP_DEFAULT_THRESHOLDS],
    ...(Number.isFinite(hold) && hold > 0 ? { minHoldFrames: Math.min(LIP_MAX_MIN_HOLD_FRAMES, hold) } : {}),
    ...(source.audioSha256 ? { audioSha256: String(source.audioSha256) } : {}),
    ...(source.audioAssetId ? { audioAssetId: String(source.audioAssetId) } : {}),
    ...(source.audioAssetVersion ? { audioAssetVersion: Number(source.audioAssetVersion) } : {}),
  }
}

function normalizeGroupAcceptance(raw, index) {
  if (typeof raw === 'string') return raw.trim() ? { id: 'ac-' + (index + 1), text: raw.trim().slice(0, 300), state: 'pending' } : null
  const source = raw && typeof raw === 'object' ? raw : {}
  const text = String(source.text || '').trim()
  if (!text) return null
  const state = GROUP_ACCEPTANCE_STATES.includes(source.state) ? source.state : 'pending'
  return {
    id: String(source.id || ('ac-' + (index + 1))).trim(),
    text: text.slice(0, 300), state,
    ...(source.note && String(source.note).trim() ? { note: String(source.note).trim().slice(0, 300) } : {}),
  }
}

function normalizeSceneGroup(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const goal = String(source.goal || '').trim()
  const acceptance = Array.isArray(source.acceptance) ? source.acceptance.map(normalizeGroupAcceptance).filter(Boolean) : []
  return {
    groupId: String(source.groupId || ('group-' + (index + 1))),
    name: String(source.name || ''),
    parentId: String(source.parentId || ''),
    members: Array.from(new Set((Array.isArray(source.members) ? source.members : []).map(String).filter(Boolean))),
    ...(goal ? { goal: goal.slice(0, 500) } : {}),
    ...(GROUP_STATUSES.includes(source.status) ? { status: source.status } : {}),
    ...(acceptance.length ? { acceptance } : {}),
  }
}

export function defaultScene() {
  return {
    revision: 0, fps: SCENE_DEFAULT_FPS, durationFrames: SCENE_DEFAULT_DURATION_FRAMES,
    background: 'transparent', clips: [], audioClips: [], codeLayers: [], actors: [], actorClips: [], events: [], lipTracks: [], cues: [], groups: [],
  }
}

/** task_create 用：只接收少量初始设置并做明确校验。 */
export function initialScene({ fps, durationFrames, background } = {}) {
  const scene = defaultScene()
  if (fps !== undefined) scene.fps = requireNumber(fps, 'sceneFps', { min: 1, max: 120 })
  if (durationFrames !== undefined) scene.durationFrames = requireNumber(durationFrames, 'sceneDurationFrames', { min: 1, max: 100000 })
  if (background !== undefined) scene.background = parseBackground(background)
  return scene
}

/** 读取 task.scene（缺省给默认）并规整；不写盘。 */
export function normalizeScene(task) {
  const raw = task && task.scene && typeof task.scene === 'object' ? task.scene : {}
  return {
    revision: Math.max(0, intOr(raw.revision, 0)),
    fps: clamp(intOr(raw.fps, SCENE_DEFAULT_FPS), 1, 120),
    durationFrames: Math.max(1, intOr(raw.durationFrames, SCENE_DEFAULT_DURATION_FRAMES)),
    background: normalizeBackground(raw.background),
    clips: Array.isArray(raw.clips) ? raw.clips.map(normalizeVisualClip) : [],
    audioClips: Array.isArray(raw.audioClips) ? raw.audioClips.map(normalizeAudioClip) : [],
    codeLayers: Array.isArray(raw.codeLayers) ? raw.codeLayers.map(normalizeCodeLayer) : [],
    actors: Array.isArray(raw.actors) ? raw.actors.map(normalizeActorDefinition) : [],
    actorClips: Array.isArray(raw.actorClips) ? raw.actorClips.map(normalizeActorClip) : [],
    events: Array.isArray(raw.events) ? raw.events.map(normalizeSceneEvent) : [],
    lipTracks: Array.isArray(raw.lipTracks) ? raw.lipTracks.map(normalizeLipTrack) : [],
    cues: Array.isArray(raw.cues) ? raw.cues.map((cue, index) => ({
      id: String((cue && cue.id) || ('cue-' + (index + 1))),
      atFrame: Math.max(0, intOr(cue && cue.atFrame, 0)),
      label: String((cue && cue.label) || ''),
    })) : [],
    groups: Array.isArray(raw.groups) ? raw.groups.map(normalizeSceneGroup) : [],
  }
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = stableValue(value[key])
    return out
  }
  return value
}

export function sceneDigestOf(snapshot) {
  // 分组 goal/status/acceptance 是过程验收信息，不改变可渲染内容，不能让它使确认/导出过期。
  const { groups, ...content } = snapshot || {}
  return 'sha256:' + createHash('sha256').update(JSON.stringify(stableValue(content))).digest('hex')
}

/** 5.40.75 及更早版本把 groups 纳入 digest 的 legacy 哈希；只用于匹配旧确认/旧 checkpoint。 */
export function sceneLegacyDigestOf(snapshot) {
  return 'sha256:' + createHash('sha256').update(JSON.stringify(stableValue(snapshot))).digest('hex')
}

function codeLayerAbs(workspaceDir, file) {
  const relative = String(file || '').replace(/\\/g, '/')
  if (relative === '') throw new Error('代码层缺少 file')
  const root = path.resolve(workspaceDir)
  const abs = path.resolve(root, relative)
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('代码层文件必须位于当前工作区内：' + relative)
  return abs
}

function motionScriptAbs(workspaceDir, file) {
  const relative = String(file || '').replace(/\\/g, '/')
  if (relative === '') throw new Error('动作脚本缺少 file')
  const root = path.resolve(workspaceDir)
  const abs = path.resolve(root, relative)
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('动作脚本文件必须位于当前工作区内：' + relative)
  return abs
}

function checkMotionCodeText(code) {
  const text = String(code === undefined || code === null ? '' : code)
  if (text.trim() === '') throw new Error('动作脚本代码不能为空')
  if (Buffer.byteLength(text, 'utf8') > 64 * 1024) throw new Error('动作脚本单文件不能超过 64 KB')
  return text
}

function writeClipMotionFile(workspaceDir, taskId, clipId, code) {
  const rel = 'tasks/' + taskId + '/scene/motion/' + clipId + '.js'
  const abs = motionScriptAbs(workspaceDir, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, code, 'utf8')
  return rel
}

function findAssetVersion(workspaceDir, assetId, assetVersion) {
  // 快照解析只要 asset+versions；不要走 getAsset（它会为了 usedBy 每次重读数 MB 的 workspace.json）。
  let asset = null
  try { asset = (readAssetIndex(workspaceDir).assets || []).find((item) => item.id === String(assetId || '')) || null } catch (error) { asset = null }
  if (!asset) return { asset: null, version: null, versions: [], error: '资产不存在：' + String(assetId || '') }
  const versions = asset.versions || []
  const version = versions.find((row) => Number(row.version) === Number(assetVersion)) || null
  if (!version) return { asset, version: null, versions, error: '资产版本不存在：' + asset.id + '@v' + String(assetVersion) }
  return { asset, version, versions }
}

function resolvedRef(workspaceDir, clip, kind) {
  const info = findAssetVersion(workspaceDir, clip.assetId, clip.assetVersion)
  const asset = info.asset
  const version = info.version
  const problems = []
  if (info.error) problems.push(info.error)
  const assetType = asset ? String(asset.assetType || 'image') : ''
  const allowed = kind === 'audio' ? ['audio'] : Array.from(VISUAL_TYPES)
  if (asset && !allowed.includes(assetType)) problems.push('类型不适用：' + asset.id + ' 是 ' + assetType + '，不能放进' + (kind === 'audio' ? '音频轨' : '视觉轨'))
  if (!version) {
    return { asset, version, assetType, problems, fileAbs: '', sha256: '', frames: [] }
  }
  const fileAbs = version.file ? path.join(workspaceDir, String(version.file)) : ''
  let frames = []
  if (assetType === 'sprite') {
    frames = resolveSpriteFrames(workspaceDir, version).map((frame) => ({
      index: frame.index, assetId: frame.assetId, assetVersion: frame.assetVersion,
      sha256: frame.sha256, abs: frame.abs, w: frame.w, h: frame.h, exists: frame.exists,
    }))
    if (frames.length === 0) problems.push('精灵没有帧数据：' + asset.id + '@v' + version.version)
    if (frames.some((frame) => !frame.exists)) problems.push('精灵有缺失帧：' + asset.id + '@v' + version.version)
  } else if (!fileAbs || !fs.existsSync(fileAbs)) {
    problems.push('文件不存在：' + String(version.file || '(无文件)'))
  }
  return { asset, version, assetType, problems, fileAbs, sha256: String(version.sha256 || version.digest || ''), frames }
}

function snapshotClip(clip, resolved) {
  const out = { ...clip, resolved: null, problems: resolved.problems.slice() }
  if (!resolved.version) return out
  const v = resolved.version
  out.resolved = {
    assetId: clip.assetId, assetVersion: Number(clip.assetVersion), assetType: resolved.assetType,
    sha256: resolved.sha256, exists: !resolved.problems.length,
    ...(resolved.assetType === 'sprite' ? {
      fps: Number(v.fps) || 0, frameCount: Array.isArray(v.frames) ? v.frames.length : 0,
      loop: v.loop !== false, canvas: v.canvas || { w: v.w, h: v.h },
      frames: resolved.frames.map((frame) => ({ index: frame.index, sha256: frame.sha256, exists: frame.exists })),
    } : {}),
    ...(resolved.assetType === 'audio' ? {
      durationMs: Number(v.durationMs) || 0, sampleRate: v.sampleRate || null, channels: v.channels || null,
      codec: v.codec || '', mime: v.mime || '',
    } : {}),
    ...(resolved.assetType === 'image' ? { w: v.w || null, h: v.h || null } : {}),
    ...(resolved.assetType === 'video' ? {
      w: v.w || null, h: v.h || null, durationMs: Number(v.durationMs) || 0, fps: Number(v.fps) || 0,
      frameCount: Number(v.frameCount) || 0, hasAudio: Boolean(v.hasAudio), codec: v.codec || '', audioCodec: v.audioCodec || '',
    } : {}),
  }
  return out
}

const sceneSnapshotCache = new Map()
const sceneMotionFramesCache = new Map()
const sceneClipSnapshotCache = new Map()
const sceneActorTraceCache = new Map()
const sceneSnapshotCacheStats = { hits: 0, misses: 0, motionHits: 0, motionMisses: 0, clipHits: 0, clipMisses: 0, actorTraceHits: 0, actorTraceMisses: 0 }

export function sceneSnapshotCacheInfo() {
  return { ...sceneSnapshotCacheStats, snapshotSize: sceneSnapshotCache.size, motionFrameSize: sceneMotionFramesCache.size, clipSnapshotSize: sceneClipSnapshotCache.size }
}

export function clearSceneSnapshotCache() {
  sceneSnapshotCache.clear()
  sceneMotionFramesCache.clear()
  sceneClipSnapshotCache.clear()
  sceneActorTraceCache.clear()
  for (const key of Object.keys(sceneSnapshotCacheStats)) sceneSnapshotCacheStats[key] = 0
}

function simulateSceneActorsCached(snapshot) {
  const key = createHash('sha256').update(JSON.stringify(stableValue({
    fps: snapshot.fps, durationFrames: snapshot.durationFrames,
    actors: snapshot.actors || [], actorClips: snapshot.actorClips || [], events: snapshot.events || [],
  }))).digest('hex')
  if (sceneActorTraceCache.has(key)) {
    sceneSnapshotCacheStats.actorTraceHits += 1
    return sceneActorTraceCache.get(key)
  }
  sceneSnapshotCacheStats.actorTraceMisses += 1
  const traces = simulateSceneActors(snapshot)
  if (sceneActorTraceCache.size >= 100) sceneActorTraceCache.clear()
  sceneActorTraceCache.set(key, traces)
  return traces
}

function sceneAssetsStamp(workspaceDir) {
  const assetTree = []
  const walkAssets = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) walkAssets(abs)
      else {
        const stat = fs.statSync(abs)
        assetTree.push(path.relative(workspaceDir, abs).replace(/\\/g, '/') + ':' + stat.size + ':' + stat.mtimeMs)
      }
    }
  }
  try { walkAssets(path.join(workspaceDir, 'assets')) } catch (failure) { assetTree.push('assets-unreadable') }
  return createHash('sha256').update(assetTree.join('\n')).digest('hex')
}

function sceneSnapshotKey(task, scene, workspaceDir) {
  const hash = createHash('sha256')
  hash.update(JSON.stringify(stableValue({ taskId: task.id, canvas: task.canvas || null, scene })))
  hash.update('\nworkspace:' + path.resolve(String(workspaceDir || '')))
  hash.update('\nassets:' + sceneAssetsStamp(workspaceDir))
  for (const clip of scene.clips) {
    if (!clip.motion) continue
    try {
      const abs = motionScriptAbs(workspaceDir, clip.motion.file)
      hash.update('\nmotion:' + clip.motion.file + ':')
      hash.update(fs.readFileSync(abs))
    } catch (failure) { hash.update('\nmotion-missing:' + String(clip.motion.file || '')) }
  }
  for (const layer of scene.codeLayers) {
    try {
      hash.update('\ncode:' + layer.file + ':')
      hash.update(fs.readFileSync(codeLayerAbs(workspaceDir, layer.file)))
    } catch (failure) { hash.update('\ncode-missing:' + String(layer.file || '')) }
  }
  return hash.digest('hex')
}

function sceneClipSnapshotKey(kind, clip, scene, canvas, workspaceDir, assetsStamp) {
  const hash = createHash('sha256')
  hash.update(kind + '\n' + JSON.stringify(stableValue(clip)))
  hash.update('\ncontext:' + JSON.stringify([scene.fps, scene.durationFrames, Number(canvas.w) || 0, Number(canvas.h) || 0, assetsStamp, path.resolve(String(workspaceDir || ''))]))
  if (kind === 'visual' && clip.motion && clip.motion.file) {
    try { hash.update('\nmotion:' + fs.readFileSync(motionScriptAbs(workspaceDir, clip.motion.file))) }
    catch (failure) { hash.update('\nmotion-missing') }
  }
  return hash.digest('hex')
}

/** 同输入/同脚本的 snapshot 不重复求值；motion frames 按 clip 内容键单独复用。 */
export function buildSceneSnapshot(task, workspaceDir) {
  const scene = normalizeScene(task)
  const key = sceneSnapshotKey(task, scene, workspaceDir)
  if (sceneSnapshotCache.has(key)) {
    sceneSnapshotCacheStats.hits += 1
    return sceneSnapshotCache.get(key)
  }
  sceneSnapshotCacheStats.misses += 1
  const built = buildSceneSnapshotUncached(task, workspaceDir)
  // 之前上限 8：16 个 scene 任务按序轮询会刚好把整轮快照全部顶掉（每轮 0 命中）。
  // 64 足以容纳当前整份任务列表并留余量；实测 16 个 snapshot 合计仅 ~200KB。
  if (sceneSnapshotCache.size >= 64) sceneSnapshotCache.delete(sceneSnapshotCache.keys().next().value)
  sceneSnapshotCache.set(key, built)
  return built
}

function buildSceneSnapshotUncached(task, workspaceDir) {
  const scene = normalizeScene(task)
  const canvas = task.canvas ? { w: Number(task.canvas.w) || 0, h: Number(task.canvas.h) || 0 } : { w: 0, h: 0 }
  const assetsStamp = sceneAssetsStamp(workspaceDir)
  const clips = scene.clips.map((clip) => {
    const clipCacheKey = sceneClipSnapshotKey('visual', clip, scene, canvas, workspaceDir, assetsStamp)
    if (sceneClipSnapshotCache.has(clipCacheKey)) {
      sceneSnapshotCacheStats.clipHits += 1
      return sceneClipSnapshotCache.get(clipCacheKey)
    }
    sceneSnapshotCacheStats.clipMisses += 1
    const resolved = resolvedRef(workspaceDir, clip, 'visual')
    const out = snapshotClip(clip, resolved)
    if (clip.motion) {
      const motionProblems = []
      let sha256 = ''
      let frames = []
      try {
        const abs = motionScriptAbs(workspaceDir, clip.motion.file)
        if (!fs.existsSync(abs)) throw new Error('动作脚本文件不存在：' + clip.motion.file)
        const code = fs.readFileSync(abs, 'utf8')
        sha256 = createHash('sha256').update(code).digest('hex')
        const evalContext = {
          width: Number(canvas.w) || 0, height: Number(canvas.h) || 0,
          fps: scene.fps, sceneDurationFrames: scene.durationFrames,
        }
        const evalKey = JSON.stringify([
          sha256, clip.clipId, clip.startFrame, clip.durationFrames, clip.inFrame, clip.speed, clip.loop,
          clip.transform || {}, clip.opacity, clip.motion.params || {}, evalContext,
        ])
        if (sceneMotionFramesCache.has(evalKey)) {
          frames = sceneMotionFramesCache.get(evalKey)
          sceneSnapshotCacheStats.motionHits += 1
        } else {
          frames = evaluateClipMotionFrames(clip, code, evalContext)
          sceneSnapshotCacheStats.motionMisses += 1
          if (sceneMotionFramesCache.size >= 300) sceneMotionFramesCache.clear()
          sceneMotionFramesCache.set(evalKey, frames)
        }
      } catch (failure) {
        motionProblems.push(String((failure && failure.message) || failure))
      }
      out.motion = { ...clip.motion, sha256, frames, problems: motionProblems }
      out.problems = (out.problems || []).concat(motionProblems)
    }
    if (sceneClipSnapshotCache.size >= 800) sceneClipSnapshotCache.clear()
    sceneClipSnapshotCache.set(clipCacheKey, out)
    return out
  })
  const audioClips = scene.audioClips.map((clip) => {
    const clipCacheKey = sceneClipSnapshotKey('audio', clip, scene, canvas, workspaceDir, assetsStamp)
    if (sceneClipSnapshotCache.has(clipCacheKey)) {
      sceneSnapshotCacheStats.clipHits += 1
      return sceneClipSnapshotCache.get(clipCacheKey)
    }
    sceneSnapshotCacheStats.clipMisses += 1
    const resolved = resolvedRef(workspaceDir, clip, 'audio')
    const out = snapshotClip(clip, resolved)
    if (sceneClipSnapshotCache.size >= 800) sceneClipSnapshotCache.clear()
    sceneClipSnapshotCache.set(clipCacheKey, out)
    return out
  })
  const codeLayers = scene.codeLayers.map((layer) => {
    const problems = []
    let sha256 = ''
    try {
      const abs = codeLayerAbs(workspaceDir, layer.file)
      if (!fs.existsSync(abs)) problems.push('代码层文件不存在：' + layer.file)
      else sha256 = createHash('sha256').update(fs.readFileSync(abs)).digest('hex')
    } catch (failure) {
      problems.push(String((failure && failure.message) || failure))
    }
    return { ...layer, sha256, problems }
  })
  const actors = scene.actors.map((actor) => {
    const states = {}
    for (const [stateName, state] of Object.entries(actor.states || {})) {
      const resolved = resolvedRef(workspaceDir, { assetId: state.assetId, assetVersion: state.assetVersion }, 'visual')
      const stateProblems = resolved.problems.slice()
      if (resolved.asset && resolved.assetType !== 'sprite') stateProblems.push('actor state 只能引用 sprite 资产：' + resolved.asset.id + ' 是 ' + resolved.assetType)
      const stateResolved = resolved.version && resolved.assetType === 'sprite' ? {
        assetType: 'sprite', sha256: resolved.sha256, exists: stateProblems.length === 0,
        fps: Number(resolved.version.fps) || 0, frameCount: Array.isArray(resolved.frames) ? resolved.frames.length : 0,
        loop: resolved.version.loop !== false,
        frames: resolved.frames.map((frame) => ({ index: frame.index, sha256: frame.sha256, exists: frame.exists })),
      } : null
      states[stateName] = { ...state, resolved: stateResolved, problems: stateProblems }
    }
    let mouth = null
    if (actor.mouth) {
      const shapes = {}
      for (const [shapeName, shape] of Object.entries(actor.mouth.shapes || {})) {
        const resolved = resolvedRef(workspaceDir, shape, 'visual')
        const shapeProblems = resolved.problems.slice()
        if (resolved.asset && resolved.assetType !== 'image') shapeProblems.push('mouth shape 只能引用 image 资产：' + resolved.asset.id + ' 是 ' + resolved.assetType)
        const shapeResolved = resolved.version && resolved.assetType === 'image' ? {
          assetType: 'image', sha256: resolved.sha256, exists: shapeProblems.length === 0,
          w: Number(resolved.version.w) || 0, h: Number(resolved.version.h) || 0,
        } : null
        shapes[shapeName] = { ...shape, resolved: shapeResolved, problems: shapeProblems }
      }
      mouth = { ...actor.mouth, shapes }
      if (!shapes[actor.mouth.default]) mouth.defaultProblem = 'mouth.default 不存在：' + String(actor.mouth.default || '')
      if (!mouth.defaultProblem && actor.mouth.default && shapes[actor.mouth.default].problems && shapes[actor.mouth.default].problems.length) mouth.defaultProblem = 'mouth.default 资产有问题：' + actor.mouth.default
      const anchorProblems = []
      for (const [stateName, anchor] of Object.entries(actor.mouth.anchors || {})) {
        const state = states[stateName]
        if (!state) anchorProblems.push('mouth anchor 的 state 不存在：' + stateName)
        else if (Array.isArray(anchor) && anchor.length !== Number(state.resolved && state.resolved.frameCount)) anchorProblems.push('mouth anchor 帧数不匹配：' + stateName + ' anchors=' + anchor.length + ' frameCount=' + Number(state.resolved && state.resolved.frameCount))
      }
      if (anchorProblems.length) mouth.anchorProblems = anchorProblems
    }
    return { ...actor, states, mouth }
  })
  const lipTracks = scene.lipTracks.map((track) => {
    const trackProblems = []
    if (!scene.audioClips.some((clip) => clip.clipId === track.audioClipId)) trackProblems.push('口型轨引用的音频 clip 不存在：' + track.audioClipId)
    if (lipLabelsOf(track).length === 0) trackProblems.push('口型轨没有 labels 或 levels')
    return { ...track, problems: trackProblems }
  })
  const lipLintProblems = []
  for (const track of scene.lipTracks) {
    const labels = Array.from(new Set(lipLabelsOf(track)))
    if (labels.length === 0) continue
    const bound = scene.actorClips.filter((clip) => String(clip.lipTrackId || '') === track.trackId)
    if (bound.length === 0) continue
    const withMouth = bound.map((clip) => actors.find((actor) => actor.actorId === clip.actorId)).filter((actor) => actor && actor.mouth && actor.mouth.shapes)
    if (withMouth.length === 0) continue
    const usable = withMouth.some((actor) => labels.some((label) => Object.prototype.hasOwnProperty.call(actor.mouth.shapes, label)))
    if (!usable) {
      const shapes = Array.from(new Set(withMouth.flatMap((actor) => Object.keys(actor.mouth.shapes)))).slice(0, 12).join('/')
      lipLintProblems.push({
        clipId: track.trackId,
        message: '口型轨 labels（' + labels.slice(0, 12).join('/') + '）与挂载 actor 的 mouth.shapes（' + shapes + '）无交集，会全部回退 mouth.default；analyze_lips 可传 labelMap:{low,mid,high}',
      })
    }
  }
  const problems = []
  for (const clip of clips.concat(audioClips)) {
    for (const message of clip.problems || []) problems.push({ clipId: clip.clipId, message })
  }
  for (const layer of codeLayers) for (const message of layer.problems || []) problems.push({ clipId: layer.layerId, message })
  for (const actor of actors) for (const [stateName, state] of Object.entries(actor.states || {})) for (const message of state.problems || []) problems.push({ clipId: actor.actorId + '/' + stateName, message })
  for (const actor of actors) for (const [shapeName, shape] of Object.entries(actor.mouth && actor.mouth.shapes || {})) for (const message of shape.problems || []) problems.push({ clipId: actor.actorId + '/mouth:' + shapeName, message })
  for (const actor of actors) if (actor.mouth && actor.mouth.defaultProblem) problems.push({ clipId: actor.actorId + '/mouth', message: actor.mouth.defaultProblem })
  for (const actor of actors) for (const message of (actor.mouth && actor.mouth.anchorProblems) || []) problems.push({ clipId: actor.actorId + '/mouth', message })
  for (const track of lipTracks) for (const message of track.problems || []) problems.push({ clipId: track.trackId, message })
  for (const item of lipLintProblems) problems.push(item)
  const snapshot = {
    schemaVersion: 1, kind: 'scene', taskId: task.id, canvas,
    fps: scene.fps, durationFrames: scene.durationFrames, background: scene.background,
    clips, audioClips, codeLayers, actors,
    actorClips: scene.actorClips, events: scene.events, lipTracks, cues: scene.cues,
    ...(scene.groups.length ? { groups: scene.groups } : {}),
  }
  return { scene, snapshot, problems }
}

function sceneCounts(scene) {
  return {
    clipCount: scene.clips.length, audioClipCount: scene.audioClips.length, codeLayerCount: scene.codeLayers.length,
    actorCount: scene.actors.length, actorClipCount: scene.actorClips.length, eventCount: scene.events.length, cueCount: scene.cues.length,
    lipTrackCount: scene.lipTracks.length,
    groupCount: scene.groups.length,
  }
}

function sceneSummaryOf(task, scene, problems = []) {
  const canvas = task.canvas ? { w: Number(task.canvas.w) || 0, h: Number(task.canvas.h) || 0 } : null
  return {
    revision: scene.revision, fps: scene.fps, durationFrames: scene.durationFrames, background: scene.background,
    canvas, ...sceneCounts(scene), missingReferenceCount: problems.length, problems: problems.slice(0, 20),
  }
}

/** 场景交付态：匹配签收 digest 且没有缺失引用才算 confirmed。 */
export function sceneDeliverableState(task, workspaceDir) {
  const built = buildSceneSnapshot(task, workspaceDir)
  const digest = sceneDigestOf(built.snapshot)
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  const latest = decisions.slice().reverse().find((item) => item && item.kind === 'scene' && item.deliverableKind === 'scene'
    && (item.digest === digest || (item.scene && sceneDigestOf(item.scene) === digest)))
  const totalClips = built.snapshot.clips.length + built.snapshot.audioClips.length + built.snapshot.codeLayers.length + built.snapshot.actorClips.length
  const actorProblems = []
  try {
    for (const trace of simulateSceneActorsCached(built.snapshot)) for (const message of trace.problems || []) actorProblems.push(trace.actorClipId + '：' + message)
  } catch (failure) { actorProblems.push(String((failure && failure.message) || failure)) }
  const valid = built.problems.length === 0 && totalClips > 0 && actorProblems.length === 0
  const summary = sceneSummaryOf(task, built.scene, built.problems)
  return {
    confirmed: Boolean(latest) && valid, digest, decision: latest && valid ? latest : null,
    actorProblems, scene: { ...summary, actorProblems: actorProblems.slice(0, 20) },
  }
}

function clipView(clip, workspaceDir, kind) {
  const resolved = resolvedRef(workspaceDir, clip, kind)
  const view = { ...clip, kind, problems: resolved.problems.slice() }
  if (resolved.asset) {
    view.asset = {
      id: resolved.asset.id, assetType: resolved.assetType, alias: resolved.asset.alias || '',
      name: resolved.asset.name || '', status: resolved.asset.status || '', currentVersion: Number(resolved.asset.currentVersion) || 0,
    }
  }
  if (resolved.version) {
    const v = resolved.version
    view.version = {
      version: Number(v.version), sha256: resolved.sha256, file: v.file || '',
      ...(resolved.assetType === 'sprite' ? { fps: Number(v.fps) || 0, frameCount: Array.isArray(v.frames) ? v.frames.length : 0, loop: v.loop !== false } : {}),
      ...(resolved.assetType === 'audio' ? { durationMs: Number(v.durationMs) || 0, sampleRate: v.sampleRate || null, channels: v.channels || null, codec: v.codec || '', mime: v.mime || '' } : {}),
      ...(resolved.assetType === 'image' ? { w: v.w || null, h: v.h || null } : {}),
      ...(resolved.assetType === 'video' ? { w: v.w || null, h: v.h || null, durationMs: Number(v.durationMs) || 0, fps: Number(v.fps) || 0, frameCount: Number(v.frameCount) || 0, hasAudio: Boolean(v.hasAudio), codec: v.codec || '', audioCodec: v.audioCodec || '' } : {}),
    }
    view.fileAbs = resolved.fileAbs
    if (resolved.assetType === 'sprite') view.frames = resolved.frames
  }
  return view
}

function assetChoices(workspaceDir) {
  return listAssets(workspaceDir, {}).filter((asset) => {
    const type = asset.assetType || 'image'
    return asset.status !== 'deprecated' && (VISUAL_TYPES.has(type) || type === 'audio')
  }).map((asset) => {
    const current = (asset.versions || []).find((v) => Number(v.version) === Number(asset.currentVersion)) || (asset.versions || [])[0] || {}
    return {
      id: asset.id, assetType: asset.assetType || 'image', alias: asset.alias || '', name: asset.name || '',
      role: asset.role || '', status: asset.status || '', currentVersion: Number(asset.currentVersion) || 0,
      w: current.w || null, h: current.h || null,
      ...(asset.assetType === 'sprite' ? { fps: current.fps || 0, frameCount: Array.isArray(current.frames) ? current.frames.length : 0 } : {}),
      ...(asset.assetType === 'audio' ? { durationMs: current.durationMs || 0, sampleRate: current.sampleRate || null, channels: current.channels || null } : {}),
      ...(asset.assetType === 'video' ? { durationMs: current.durationMs || 0, fps: current.fps || 0, frameCount: current.frameCount || 0, hasAudio: Boolean(current.hasAudio) } : {}),
    }
  }).sort((a, b) => String(a.alias || a.name || a.id).localeCompare(String(b.alias || b.name || b.id)))
}

function fontAssetChoices(workspaceDir) {
  const out = []
  for (const asset of listAssets(workspaceDir, {})) {
    if (String(asset.assetType || '') !== 'font') continue
    for (const version of asset.versions || []) {
      const ref = 'asset:' + asset.id + '@v' + version.version
      out.push({
        assetId: asset.id, assetVersion: Number(version.version), family: sceneFontFamily(ref),
        sha256: String(version.sha256 || ''), fileAbs: path.join(workspaceDir, String(version.file || '')),
        alias: asset.alias || '', name: asset.name || '', status: asset.status || '',
      })
    }
  }
  return out
}

function sceneCodeFontFile(workspaceDir, ref) {
  const facts = getAsset(workspaceDir, ref.assetId)
  const asset = facts.asset
  if (String(asset.assetType || '') !== 'font') throw new Error('自定义字体引用不是 font 资产：' + ref.ref)
  if (String(asset.status || '') === 'deprecated') throw new Error('自定义字体资产已弃用：' + ref.ref)
  const version = (facts.versions || []).find((item) => Number(item.version) === ref.assetVersion)
  if (!version) throw new Error('自定义字体资产版本不存在：' + ref.ref)
  const fileAbs = path.join(workspaceDir, String(version.file || ''))
  if (!fs.existsSync(fileAbs)) throw new Error('自定义字体文件不存在：' + ref.ref)
  return fileAbs
}

function sceneCodeFontFiles(ops, workspaceDir) {
  const out = {}
  for (const op of ops) {
    if (!op || op.type !== 'text') continue
    const ref = sceneFontRef(op.font)
    if (ref && !out[ref.ref]) out[ref.ref] = sceneCodeFontFile(workspaceDir, ref)
  }
  return out
}

/** 给导演台 UI 的只读视图（绝对路径补全，帧按 asset version 解析）。 */
export function sceneTaskView(task, workspaceDir) {
  const scene = normalizeScene(task)
  const clips = scene.clips.map((clip) => clipView(clip, workspaceDir, 'visual'))
  const audioClips = scene.audioClips.map((clip) => clipView(clip, workspaceDir, 'audio'))
  const built = buildSceneSnapshot(task, workspaceDir)
  const snapshotClipById = new Map(built.snapshot.clips.map((clip) => [clip.clipId, clip]))
  for (const clip of clips) {
    const snapshot = snapshotClipById.get(clip.clipId)
    if (!snapshot || !snapshot.motion) continue
    let code = ''
    if (!snapshot.motion.problems || snapshot.motion.problems.length === 0) {
      try { code = fs.readFileSync(motionScriptAbs(workspaceDir, snapshot.motion.file), 'utf8') } catch (failure) { code = '' }
    }
    clip.motion = { ...snapshot.motion, code }
    if (snapshot.motion.problems && snapshot.motion.problems.length) clip.problems = (clip.problems || []).concat(snapshot.motion.problems)
  }
  for (const clip of clips) {
    if (!clip.asset || clip.asset.assetType !== 'video' || !clip.fileAbs) continue
    try {
      const vf = ensureVideoClipFrames({ workspaceDir, taskId: task.id, clip, version: { ...clip.version, fileAbs: clip.fileAbs }, sceneFps: scene.fps })
      clip.videoFrames = vf.frames
    } catch (failure) {
      clip.videoFrames = []
      clip.videoPreviewProblem = String((failure && failure.message) || failure)
    }
  }
  const codeLayers = built.snapshot.codeLayers.map((layer) => {
    let code = ''
    if (!(layer.problems || []).length) {
      try { code = fs.readFileSync(codeLayerAbs(workspaceDir, layer.file), 'utf8') }
      catch (failure) { code = '' }
    }
    return { ...layer, code }
  })
  const actors = built.snapshot.actors.map((actor) => {
    const raw = scene.actors.find((item) => item.actorId === actor.actorId) || { states: {} }
    const states = {}
    for (const [name, state] of Object.entries(actor.states || {})) {
      const resolved = state.resolved ? resolvedRef(workspaceDir, raw.states[name], 'visual') : null
      states[name] = { ...state, ...(resolved ? { resolved: { ...state.resolved, frames: resolved.frames } } : {}) }
    }
    let mouth = null
    if (actor.mouth && raw.mouth) {
      const shapes = {}
      for (const [name, shape] of Object.entries(actor.mouth.shapes || {})) {
        const rawShape = raw.mouth.shapes && raw.mouth.shapes[name]
        const resolved = rawShape ? resolvedRef(workspaceDir, rawShape, 'visual') : null
        shapes[name] = { ...shape, ...(shape.resolved && resolved ? { resolved: { ...shape.resolved, fileAbs: resolved.fileAbs, sha256: resolved.sha256, assetId: rawShape.assetId, assetVersion: rawShape.assetVersion } } : {}) }
      }
      mouth = { ...actor.mouth, shapes }
    }
    return { ...actor, states, mouth }
  })
  const traces = simulateSceneActorsCached(built.snapshot)
  const traceById = new Map(traces.map((trace) => [trace.actorClipId, trace]))
  const actorClips = built.snapshot.actorClips.map((clip) => {
    const trace = traceById.get(clip.actorClipId) || { frames: [], transitions: [], problems: [] }
    const actor = actors.find((item) => item.actorId === clip.actorId)
    const mouthKeys = actor && actor.mouth ? trace.frames.map((_, index) => actorMouthKeyAt(scene, actor, clip, clip.startFrame + index)) : []
    const mouthAnchors = actor && actor.mouth ? trace.frames.map((step) => mouthAnchorAt(actor, step.state, actorSpriteFrame(actor.states[step.state], step.stateFrame, scene.fps))) : []
    return { ...clip, trace: trace.frames, traceTransitions: trace.transitions, problems: trace.problems, mouthKeys, mouthAnchors }
  })
  const actorProblems = traces.flatMap((trace) => (trace.problems || []).map((message) => ({ actorClipId: trace.actorClipId, message })))
  // 只给读面派生提示，不进 built.snapshot / digest：levels 是整条源音频算的，clip 只播其中一段。
  const lipTrackViews = built.snapshot.lipTracks.map((track) => {
    const labels = Array.from(new Set(lipLabelsOf(track)))
    if (Array.isArray(track.labels) && track.labels.length) return { ...track, labelsSummary: labels }
    const audioClip = scene.audioClips.find((clip) => clip.clipId === track.audioClipId)
    if (!audioClip || !Array.isArray(track.levels) || track.levels.length === 0) return { ...track, labelsSummary: labels }
    const sceneFps = Number(scene.fps) || 24
    const trackFps = Number(track.fps) || sceneFps
    const start = Number(audioClip.inFrame) || 0
    const end = start + (Number(audioClip.durationFrames) || 0)
    const expectedStart = Math.floor(start * trackFps / sceneFps)
    const expectedEnd = Math.ceil(end * trackFps / sceneFps)
    let levelsNotice = ''
    if (track.levels.length !== expectedEnd) {
      levelsNotice = 'levels ' + track.levels.length + ' 格（源音频采样）；当前 clip 可听窗口约 ' + expectedStart + '–' + expectedEnd + ' 格'
        + (track.levels.length > expectedEnd ? '，超出部分不会被播放' : '，尾部可能没口型') + '（不是错误）'
    }
    return { ...track, labelsSummary: labels, ...(levelsNotice ? { levelsNotice } : {}) }
  })
  const view = {
    ...sceneSummaryOf(task, scene, built.problems),
    clips, audioClips, codeLayers, actors, actorClips, events: built.snapshot.events, lipTracks: lipTrackViews, actorProblems,
    cues: scene.cues, availableAssets: assetChoices(workspaceDir), fontAssets: fontAssetChoices(workspaceDir), branchSummaries: sceneBranchSummaries(built.snapshot),
    groups: built.snapshot.groups || [], groupSummaries: sceneGroupSummaries(built.snapshot),
  }
  return { ...view, warnings: computeMaterialWarnings(view, workspaceDir) }
}

/** Host 渲染器与预览共用的当前 scene 求值：把每个 clip 解析为本地文件和取帧参数。 */
export function sceneRenderPlan(task, workspaceDir) {
  const built = buildSceneSnapshot(task, workspaceDir)
  if (built.problems.length) {
    throw new Error('场景有缺失/无效引用：' + built.problems.slice(0, 4).map((item) => item.clipId + '：' + item.message).join('；'))
  }
  const canvas = built.snapshot.canvas
  const snapshotClipById = new Map(built.snapshot.clips.map((clip) => [clip.clipId, clip]))
  const clips = built.scene.clips.map((clip) => {
    const resolved = resolvedRef(workspaceDir, clip, 'visual')
    if (resolved.problems.length) throw new Error('场景 clip 无法解析：' + clip.clipId + '：' + resolved.problems.join('；'))
    const snapshot = snapshotClipById.get(clip.clipId)
    const motionFrames = snapshot && snapshot.motion && Array.isArray(snapshot.motion.frames) && snapshot.motion.frames.length ? snapshot.motion.frames : null
    let videoFrames = null
    if (resolved.assetType === 'video') {
      videoFrames = ensureVideoClipFrames({
        workspaceDir, taskId: task.id, clip, version: { ...resolved.version, fileAbs: resolved.fileAbs }, sceneFps: built.scene.fps,
      }).frames
    }
    return {
      clipId: clip.clipId, assetType: resolved.assetType,
      startFrame: clip.startFrame, durationFrames: clip.durationFrames, inFrame: clip.inFrame,
      speed: clip.speed, loop: clip.loop,
      assetLoop: resolved.assetType === 'sprite' ? resolved.version.loop !== false : false,
      sourceFps: resolved.assetType === 'sprite' ? Number(resolved.version.fps) || 0 : 0,
      transform: clip.transform, opacity: clip.opacity, visible: clip.visible,
      file: resolved.assetType === 'sprite' ? '' : resolved.fileAbs,
      frames: resolved.assetType === 'sprite' ? resolved.frames.map((frame) => frame.abs) : [],
      ...(videoFrames ? { videoFrames, sourceInMs: Number(clip.sourceInMs) || 0 } : {}),
      ...(motionFrames ? { motionFrames } : {}),
    }
  })
  const audioClips = built.scene.audioClips.map((clip) => {
    const resolved = resolvedRef(workspaceDir, clip, 'audio')
    if (resolved.problems.length) throw new Error('场景音频 clip 无法解析：' + clip.clipId + '：' + resolved.problems.join('；'))
    return {
      clipId: clip.clipId, assetType: 'audio', file: resolved.fileAbs,
      startFrame: clip.startFrame, durationFrames: clip.durationFrames, inFrame: clip.inFrame,
      loop: clip.loop, gainDb: clip.gainDb,
    }
  })
  const actorTraces = simulateSceneActorsCached(built.snapshot)
  const actorClipById = new Map((built.scene.actorClips || []).map((clip) => [clip.actorClipId, clip]))
  const actorById = new Map((built.scene.actors || []).map((actor) => [actor.actorId, actor]))
  const snapshotActorById = new Map((built.snapshot.actors || []).map((actor) => [actor.actorId, actor]))
  for (const trace of actorTraces) {
    if ((trace.problems || []).length) throw new Error('actor 状态机有问题：' + trace.problems.join('；'))
    const actorClip = actorClipById.get(trace.actorClipId)
    const actor = snapshotActorById.get(trace.actorId)
    const rawActor = actorById.get(trace.actorId)
    if (!actorClip || !actor || !rawActor) continue
    for (let index = 0; index < trace.frames.length; index += 1) {
      const at = trace.frames[index]
      const stateDef = actor.states[at.state]
      const rawState = rawActor.states[at.state]
      if (!stateDef || !rawState) throw new Error('actor 状态缺失：' + trace.actorId + '/' + at.state)
      const frameIndex = actorSpriteFrame(stateDef, at.stateFrame, built.scene.fps)
      const resolved = resolvedRef(workspaceDir, rawState, 'visual')
      const frame = resolved.frames[frameIndex]
      if (!frame || !frame.abs) throw new Error('actor 帧缺失：' + trace.actorId + '/' + at.state + '#' + frameIndex)
      const sceneFrame = Number(actorClip.startFrame) + index
      clips.push({
        clipId: 'actor:' + actorClip.actorClipId + ':' + sceneFrame,
        assetType: 'image', pixelArt: true,
        startFrame: sceneFrame, durationFrames: 1, inFrame: 0, speed: 1, loop: 'once', assetLoop: false, sourceFps: built.scene.fps,
        transform: actorClip.transform, opacity: actorClip.opacity, visible: actorClip.visible,
        file: frame.abs, frames: [],
      })
      if (rawActor.mouth && rawActor.mouth.shapes) {
        const mouthKey = actorMouthKeyAt(built.scene, rawActor, actorClip, sceneFrame)
        const rawMouth = mouthKey ? rawActor.mouth.shapes[mouthKey] : null
        if (rawMouth) {
          const mouthResolved = resolvedRef(workspaceDir, rawMouth, 'visual')
          if (!mouthResolved.fileAbs || mouthResolved.problems.length) throw new Error('mouth patch 无法解析：' + trace.actorId + '/' + mouthKey + '：' + mouthResolved.problems.join('；'))
          const offset = mouthSlotOffset(rawActor.mouth, actorClip.transform, mouthAnchorAt(rawActor, at.state, frameIndex))
          clips.push({
            clipId: 'actor-mouth:' + actorClip.actorClipId + ':' + sceneFrame,
            assetType: 'image',
            startFrame: sceneFrame, durationFrames: 1, inFrame: 0, speed: 1, loop: 'once', assetLoop: false, sourceFps: built.scene.fps,
            transform: { ...actorClip.transform, x: offset.x, y: offset.y },
            opacity: actorClip.opacity, visible: actorClip.visible,
            file: mouthResolved.fileAbs, frames: [],
          })
        }
      }
    }
  }
  const width = Number(canvas.w) || 0
  const height = Number(canvas.h) || 0
  const codeLayers = built.snapshot.codeLayers.map((layer) => ({
    ...layer, code: fs.readFileSync(codeLayerAbs(workspaceDir, layer.file), 'utf8'),
  }))
  const codeDraws = Array.from({ length: built.scene.durationFrames }, () => [])
  for (const layer of codeLayers) {
    const from = Math.max(0, layer.startFrame)
    const to = Math.min(built.scene.durationFrames, layer.startFrame + layer.durationFrames)
    for (let frame = from; frame < to; frame += 1) {
      const ops = evaluateSceneCodeLayer(layer, {
        frame, localFrame: frame - layer.startFrame, fps: built.scene.fps,
        width, height, durationFrames: built.scene.durationFrames,
      })
      codeDraws[frame].push(...ops)
    }
  }
  const fontFiles = sceneCodeFontFiles(codeDraws.flat(), workspaceDir)
  return {
    width, height,
    fps: built.scene.fps, durationFrames: built.scene.durationFrames, background: built.scene.background,
    clips, audioClips, codeLayers: codeLayers.map((layer) => ({ layerId: layer.layerId, file: layer.file, sha256: layer.sha256, startFrame: layer.startFrame, durationFrames: layer.durationFrames, params: layer.params })),
    codeDraws, fontFiles,
  }
}

function decisionId(task) { return 'dc-' + String(((Array.isArray(task.decisions) ? task.decisions : []).length) + 1).padStart(4, '0') }

export async function confirmSceneDeliverable({ workspaceDir, task, note = '', by = 'agent' }) {
  if (!task || task.deliverableKind !== 'scene') throw new Error('不是场景交付任务：' + String(task && task.id || ''))
  const built = buildSceneSnapshot(task, workspaceDir)
  if (built.problems.length) throw new Error('场景有缺失/无效引用：' + built.problems.slice(0, 4).map((item) => item.clipId + '：' + item.message).join('；'))
  if (built.snapshot.clips.length + built.snapshot.audioClips.length + built.snapshot.codeLayers.length + built.snapshot.actorClips.length === 0) throw new Error('场景为空：先加至少一个 clip 再确认')
  const actorProblems = []
  try {
    for (const trace of simulateSceneActorsCached(built.snapshot)) for (const message of trace.problems || []) actorProblems.push(trace.actorClipId + '：' + message)
  } catch (failure) { actorProblems.push(String((failure && failure.message) || failure)) }
  if (actorProblems.length) throw new Error('actor 状态机有问题：' + actorProblems.slice(0, 4).join('；'))
  const record = {
    id: decisionId(task), kind: 'scene', deliverableKind: 'scene', digest: sceneDigestOf(built.snapshot),
    scene: built.snapshot, stack: [], note: String(note || ''), by, at: nowIso(),
  }
  const decisions = (Array.isArray(task.decisions) ? task.decisions : []).slice().concat([record])
  updateTask(workspaceDir, task.id, { decisions })
  const commit = await commitWorkspace(workspaceDir, 'confirm ' + task.id + ' ' + record.id + ' (scene)')
  return { decision: record, confirmed: true, commit: commit.ok ? '已提交' : commit.message, task: getTask(workspaceDir, task.id), assets: [], warnings: [] }
}

export async function exportSceneDeliverable({ workspaceDir, task, by = 'agent', cfg = {}, signal = null }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const state = sceneDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('场景还没有确认（或确认已过期）：先 task_confirm 再导出')
  const built = buildSceneSnapshot(task, workspaceDir)
  const plan = sceneRenderPlan(task, workspaceDir)
  if (plan.width % 2 !== 0 || plan.height % 2 !== 0) throw new Error('MP4 H.264/yuv420p 需要偶数画布：当前 ' + plan.width + '×' + plan.height)
  const exportId = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'export', exportId)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const exportedAt = nowIso()
  const doc = {
    schemaVersion: 1, kind: 'scene', taskId: task.id, title: task.title,
    exportedAt, digest: state.digest, scene: built.snapshot,
  }
  fs.writeFileSync(path.join(outDir, 'scene.json'), JSON.stringify(doc, null, 2) + '\n', 'utf8')
  const renderPlanPath = path.join(outDir, '.scene-render-plan.json')
  fs.writeFileSync(renderPlanPath, JSON.stringify(plan, null, 2) + '\n', 'utf8')
  let rendered = null
  try {
    rendered = await runBinary(String(cfg && cfg.python || '').trim() || 'python', [SCENE_RENDERER, '--plan', renderPlanPath], {
      timeoutMs: 20 * 60 * 1000, ...(signal ? { signal } : {}),
    })
  } catch (failure) {
    fs.rmSync(renderPlanPath, { force: true })
    fs.rmSync(outDir, { recursive: true, force: true })
    throw new Error('启动场景渲染器失败（需要 Python + Pillow 与 ffmpeg）：' + String((failure && failure.message) || failure))
  }
  fs.rmSync(renderPlanPath, { force: true })
  if (!rendered || !rendered.ok || !rendered.parsed || !rendered.parsed.video || !rendered.parsed.audio) {
    fs.rmSync(outDir, { recursive: true, force: true })
    const detail = rendered && (rendered.parsed && rendered.parsed.error || rendered.error || rendered.stderr || '')
    throw new Error('场景渲染失败：' + String(detail || '未知错误').trim().slice(0, 2000))
  }
  const videoInfo = rendered.parsed.video
  const audioInfo = rendered.parsed.audio
  const renderTimings = rendered.parsed.timings && typeof rendered.parsed.timings === 'object' ? rendered.parsed.timings : null
  const mediaNames = ['scene.json', 'final.mp4', 'audio.wav']
  const mediaFiles = mediaNames.map((name) => {
    const abs = path.join(outDir, name)
    return { path: relDir + '/' + name, bytes: fs.statSync(abs).size, sha256: hashFile(abs) }
  })
  for (const [name, info] of [['final.mp4', videoInfo], ['audio.wav', audioInfo]]) {
    const measured = mediaFiles.find((file) => file.path === relDir + '/' + name)
    if (info.sha256 && measured && info.sha256 !== measured.sha256) throw new Error('渲染产物 sha256 校验失败：' + name)
  }
  const manifestDoc = {
    schemaVersion: 1, kind: 'scene-export', taskId: task.id, title: task.title, exportedAt,
    digest: state.digest,
    canvas: { w: plan.width, h: plan.height }, fps: plan.fps, durationFrames: plan.durationFrames,
    background: plan.background, flattenedBackground: rendered.parsed.backgroundFlattened || null,
    clipCount: built.snapshot.clips.length, audioClipCount: built.snapshot.audioClips.length,
    codeLayerCount: built.snapshot.codeLayers.length, actorCount: built.snapshot.actors.length,
    actorClipCount: built.snapshot.actorClips.length, eventCount: built.snapshot.events.length,
    video: videoInfo, audio: audioInfo, files: mediaFiles,
    ...(renderTimings ? { renderTimings } : {}),
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifestDoc, null, 2) + '\n', 'utf8')
  const files = mediaNames.concat(['manifest.json']).map((name) => {
    const abs = path.join(outDir, name)
    return { path: relDir + '/' + name, bytes: fs.statSync(abs).size, sha256: hashFile(abs) }
  })
  const bytes = files.reduce((sum, file) => sum + Number(file.bytes || 0), 0)
  addStageResult(workspaceDir, task.id, 'export', {
    id: exportId, createdBy: String(by || 'agent'), status: 'done', kind: 'scene-export', op: 'scene-export',
    deliverableKind: 'scene', deliverableDigest: state.digest, keepsDigest: state.digest,
    dir: relDir, files, fileCount: files.length, bytes,
    clipCount: built.snapshot.clips.length, audioClipCount: built.snapshot.audioClips.length,
    codeLayerCount: built.snapshot.codeLayers.length, actorCount: built.snapshot.actors.length,
    actorClipCount: built.snapshot.actorClips.length, eventCount: built.snapshot.events.length,
    video: videoInfo, audio: audioInfo,
    ...(renderTimings ? { renderTimings } : {}),
  })
  setStageStatus(workspaceDir, task.id, 'export', 'done')
  const commit = await commitWorkspace(workspaceDir, 'scene export ' + task.id + ' ' + exportId + ' (mp4+wav)')
  return {
    kind: 'scene-export', exportId, dir: relDir, fileCount: files.length, bytes, files, sources: [],
    video: videoInfo, audio: audioInfo,
    ...(renderTimings ? { renderTimings } : {}),
    commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
  }
}

export async function deliverSceneDeliverable({ workspaceDir, task, note = '', by = 'agent', exportId = '' }) {
  const manifest = readManifest(workspaceDir)
  if (manifest === null) throw new Error('不是工作区：' + workspaceDir)
  const state = sceneDeliverableState(task, workspaceDir)
  if (!state.confirmed) throw new Error('场景还没有确认（或确认已过期）：先 task_confirm 再交付')
  const exportStage = (task.stages || []).find((stage) => stage.id === 'export') || { results: [] }
  const exportResults = exportStage.results || []
  const wanted = String(exportId || '')
  const lastExport = wanted ? exportResults.find((item) => item.id === wanted) || null : (exportResults[exportResults.length - 1] || null)
  if (wanted && !lastExport) throw new Error('没有这次导出：' + wanted)
  if (!lastExport) throw new Error('还没有导出结果：先 task_export')
  if (lastExport.kind !== 'scene-export') throw new Error('最新导出不是场景导出：' + lastExport.id)
  const acceptedDigests = [state.digest, state.decision && state.decision.digest].filter(Boolean).map(String)
  if (!acceptedDigests.includes(String(lastExport.deliverableDigest || lastExport.keepsDigest || ''))) throw new Error('导出包已过期：导出之后场景变过，请重新 task_export 再交付')
  const files = []
  for (const file of lastExport.files || []) {
    const abs = path.join(workspaceDir, String(file.path || ''))
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error('导出文件不存在：' + String(file.path || ''))
    const sha256 = hashFile(abs)
    if (file.sha256 && sha256 !== file.sha256) throw new Error('导出文件内容已变化：' + String(file.path || ''))
    files.push({ path: String(file.path), bytes: fs.statSync(abs).size, sha256 })
  }
  if (files.length === 0) throw new Error('导出结果没有文件：' + lastExport.id)
  const id = nextResultId(manifest)
  const relDir = path.posix.join('tasks', task.id, 'deliver', id)
  const outDir = path.join(workspaceDir, relDir)
  fs.mkdirSync(outDir, { recursive: true })
  const decision = state.decision || {}
  const doc = {
    schemaVersion: 1, kind: 'scene-deliverable', deliverableKind: 'scene', task: task.id, title: task.title,
    deliverable: { kind: 'scene', ...state.scene },
    exportId: lastExport.id, exportDir: lastExport.dir, files,
    confirmation: { decisionId: String(decision.id || ''), digest: state.digest, by: String(decision.by || ''), at: String(decision.at || ''), note: String(decision.note || '') },
    note: String(note || ''), deliveredBy: String(by || 'agent'), at: nowIso(),
  }
  fs.writeFileSync(path.join(outDir, 'deliver.json'), JSON.stringify(doc, null, 2) + '\n', 'utf8')
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0)
  addStageResult(workspaceDir, task.id, 'deliver', {
    id, createdBy: String(by || 'agent'), status: 'done', dir: relDir, exportId: lastExport.id,
    kind: 'scene-deliver', deliverableKind: 'scene', fileCount: files.length, bytes, note: String(note || ''),
  })
  setStageStatus(workspaceDir, task.id, 'deliver', 'done')
  const commit = await commitWorkspace(workspaceDir, 'scene deliver ' + task.id + ' ' + id + ' (export ' + lastExport.id + ')')
  return { id, dir: relDir, exportId: lastExport.id, fileCount: files.length, bytes, commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || '') }
}

/* ------------------------------------------------------------------ */
/* 编辑（scene_apply）                                                   */
/* ------------------------------------------------------------------ */

function usedClipIds(scene) {
  return new Set(scene.clips.concat(scene.audioClips).map((clip) => clip.clipId))
}

function nextClipId(scene) {
  const used = usedClipIds(scene)
  let max = 0
  for (const id of used) { const m = /^clip-(\d+)$/.exec(id); if (m) max = Math.max(max, Number(m[1])) }
  let n = max + 1
  while (used.has('clip-' + n)) n += 1
  return 'clip-' + n
}

function nextCodeLayerId(scene) {
  const used = new Set(scene.codeLayers.map((layer) => layer.layerId))
  let max = 0
  for (const id of used) { const m = /^code-(\d+)$/.exec(id); if (m) max = Math.max(max, Number(m[1])) }
  let n = max + 1
  while (used.has('code-' + n)) n += 1
  return 'code-' + n
}

function requireNumber(value, label, opts = {}) {
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(label + ' 必须是数字：' + String(value))
  const out = opts.integer === false ? number : Math.round(number)
  if (opts.integer !== false && number !== out) throw new Error(label + ' 必须是整数：' + String(value))
  if (opts.min !== undefined && out < opts.min) throw new Error(label + ' 不能小于 ' + opts.min + '：' + out)
  if (opts.max !== undefined && out > opts.max) throw new Error(label + ' 不能大于 ' + opts.max + '：' + out)
  return out
}

function parseBackground(value) {
  const text = String(value || '')
  if (text === 'transparent' || /^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase()
  throw new Error('background 只能是 transparent 或 #rrggbb：' + text)
}

function checkVisualAsset(workspaceDir, assetId, version) {
  const info = findAssetVersion(workspaceDir, assetId, version)
  if (!info.asset) throw new Error(info.error)
  if (!VISUAL_TYPES.has(String(info.asset.assetType || 'image'))) throw new Error('视觉轨只能引用 image / sprite / video 资产：' + info.asset.id)
  if (!info.version) throw new Error(info.error)
  return info
}

function checkAudioAsset(workspaceDir, assetId, version) {
  const info = findAssetVersion(workspaceDir, assetId, version)
  if (!info.asset) throw new Error(info.error)
  if (String(info.asset.assetType || 'image') !== 'audio') throw new Error('音频轨只能引用 audio 资产：' + info.asset.id)
  if (!info.version) throw new Error(info.error)
  return info
}

function assetTypeOf(asset) { return String(asset.assetType || 'image') }

function addClip(scene, op, workspaceDir) {
  const assetId = String(op.assetId || '').trim()
  if (!assetId) throw new Error('add_clip 需要 assetId')
  const probe = findAssetVersion(workspaceDir, assetId, op.assetVersion === undefined ? undefined : Number(op.assetVersion))
  if (!probe.asset) throw new Error(probe.error)
  const asset = probe.asset
  const versionNumber = op.assetVersion === undefined ? Number(asset.currentVersion) : Number(op.assetVersion)
  const info = findAssetVersion(workspaceDir, assetId, versionNumber)
  if (!info.version) throw new Error(info.error)
  const version = info.version
  const type = assetTypeOf(asset)
  op = normalizeClipTimeFields(op, { fps: scene.fps, sceneDurationFrames: scene.durationFrames, label: 'add_clip', inSecField: type === 'video' ? 'sourceInMs' : 'inFrame' })
  const startFrame = op.startFrame === undefined ? 0 : requireNumber(op.startFrame, 'startFrame', { min: 0 })
  const clipId = nextClipId(scene)
  if (type === 'audio') {
    checkAudioAsset(workspaceDir, assetId, versionNumber)
    const natural = Math.max(1, Math.ceil((Number(version.durationMs) || 0) / 1000 * scene.fps))
    const clip = normalizeAudioClip({
      clipId, assetId, assetVersion: versionNumber, startFrame,
      durationFrames: op.durationFrames === undefined ? Math.max(1, Math.min(natural, Math.max(1, scene.durationFrames - startFrame))) : op.durationFrames,
      inFrame: op.inFrame, loop: op.loop === true, gainDb: op.gainDb, material: op.material,
    }, scene.audioClips.length)
    if (!clip.loop && clip.durationFrames > Math.max(1, Math.ceil((Number(version.durationMs) || 0) / 1000 * scene.fps))) {
      clip.durationFrames = Math.max(1, Math.ceil((Number(version.durationMs) || 0) / 1000 * scene.fps))
    }
    scene.audioClips.push(clip)
    return clip
  }
  if (!VISUAL_TYPES.has(type)) throw new Error('不能把 ' + type + ' 当作视觉 clip：' + asset.id)
  if (type === 'video') {
    const sourceInMs = op.sourceInMs === undefined ? 0 : requireNumber(op.sourceInMs, 'sourceInMs', { min: 0 })
    const durationMs = Number(version.durationMs) || 0
    if (!(durationMs > 0)) throw new Error('视频资产缺少时长：' + asset.id)
    if (sourceInMs >= durationMs) throw new Error('sourceInMs 超过视频时长：' + sourceInMs + ' ≥ ' + durationMs)
    const speed = op.speed === undefined ? 1 : requireNumber(op.speed, 'speed', { integer: false, min: 0.05, max: 20 })
    const natural = Math.max(1, Math.ceil((durationMs - sourceInMs) / 1000 * scene.fps / speed))
    const clip = normalizeVisualClip({
      clipId, assetId, assetVersion: versionNumber, startFrame,
      durationFrames: op.durationFrames === undefined ? Math.min(natural, Math.max(1, scene.durationFrames - startFrame)) : op.durationFrames,
      sourceInMs, speed, loop: op.loop === undefined ? 'once' : op.loop, transform: op.transform,
      opacity: op.opacity, visible: op.visible, locked: op.locked, material: op.material,
    }, scene.clips.length)
    validateDepthTransform(clip.transform)
    scene.clips.push(clip)
    return clip
  }
  const natural = type === 'sprite' ? Math.max(1, Math.ceil((Array.isArray(version.frames) ? version.frames.length : 1) / Math.max(1, Number(version.fps) || scene.fps) * scene.fps)) : Math.max(1, scene.durationFrames - startFrame)
  const clip = normalizeVisualClip({
    clipId, assetId, assetVersion: versionNumber, startFrame,
    durationFrames: op.durationFrames === undefined ? Math.min(natural, Math.max(1, scene.durationFrames - startFrame)) : op.durationFrames,
    inFrame: op.inFrame, speed: op.speed, loop: op.loop, transform: op.transform,
    opacity: op.opacity, visible: op.visible, locked: op.locked, material: op.material,
  }, scene.clips.length)
  validateDepthTransform(clip.transform)
  scene.clips.push(clip)
  return clip
}

function clipById(scene, clipId) {
  const id = String(clipId || '')
  const vi = scene.clips.findIndex((clip) => clip.clipId === id)
  if (vi >= 0) return { arr: scene.clips, index: vi, clip: scene.clips[vi], kind: 'visual' }
  const ai = scene.audioClips.findIndex((clip) => clip.clipId === id)
  if (ai >= 0) return { arr: scene.audioClips, index: ai, clip: scene.audioClips[ai], kind: 'audio' }
  throw new Error('没有这个 clipId：' + id)
}

function updateClip(scene, op, workspaceDir) {
  const found = clipById(scene, op.clipId)
  let patch = op.patch && typeof op.patch === 'object' ? op.patch : {}
  if (Array.isArray(op.patch) || typeof op.patch !== 'object') throw new Error('update_clip 的 patch 必须是对象')
  if (Object.keys(patch).length === 0) throw new Error('update_clip 的 patch 至少给一个字段')
  const inSecField = (found.kind === 'visual' && (found.clip.sourceInMs !== undefined || patch.sourceInMs !== undefined)) ? 'sourceInMs' : 'inFrame'
  patch = normalizeClipTimeFields(patch, { fps: scene.fps, sceneDurationFrames: scene.durationFrames, base: found.clip, label: 'update_clip', inSecField })
  if (found.kind === 'visual') {
    const next = { ...found.clip, transform: { ...found.clip.transform } }
    if (patch.assetId !== undefined || patch.assetVersion !== undefined) {
      const assetId = patch.assetId !== undefined ? String(patch.assetId) : next.assetId
      let currentVersion = next.assetVersion
      if (patch.assetVersion !== undefined) currentVersion = requireNumber(patch.assetVersion, 'assetVersion', { min: 1 })
      else if (patch.assetId !== undefined && patch.assetId !== next.assetId) {
        let info = null; try { info = getAsset(workspaceDir, assetId) } catch { info = null }
        if (!info) throw new Error('资产不存在：' + assetId)
        currentVersion = Number(info.asset.currentVersion)
      }
      checkVisualAsset(workspaceDir, assetId, currentVersion)
      next.assetId = assetId; next.assetVersion = currentVersion
    }
    for (const key of ['startFrame', 'durationFrames', 'inFrame', 'sourceInMs']) if (patch[key] !== undefined) next[key] = requireNumber(patch[key], key, { min: key === 'durationFrames' ? 1 : 0 })
    if (patch.opacity !== undefined) next.opacity = clamp(requireNumber(patch.opacity, 'opacity', { integer: false, min: 0, max: 1 }), 0, 1)
    if (patch.speed !== undefined) next.speed = requireNumber(patch.speed, 'speed', { integer: false, min: 0.05, max: 20 })
    if (patch.loop !== undefined) { if (!LOOP_MODES.has(patch.loop)) throw new Error('loop 只能是 inherit / loop / once'); next.loop = patch.loop }
    if (patch.visible !== undefined) { if (typeof patch.visible !== 'boolean') throw new Error('visible 必须是 boolean'); next.visible = patch.visible }
    if (patch.locked !== undefined) { if (typeof patch.locked !== 'boolean') throw new Error('locked 必须是 boolean'); next.locked = patch.locked }
    if (patch.transform !== undefined) {
      if (!patch.transform || typeof patch.transform !== 'object' || Array.isArray(patch.transform)) throw new Error('transform 必须是对象')
      for (const key of ['x', 'y', 'rotation']) if (patch.transform[key] !== undefined) next.transform[key] = requireNumber(patch.transform[key], 'transform.' + key, { integer: false })
      if (patch.transform.scale !== undefined) next.transform.scale = requireNumber(patch.transform.scale, 'transform.scale', { integer: false, min: 0.01, max: 20 })
      if (patch.transform.z !== undefined) next.transform.z = requireNumber(patch.transform.z, 'transform.z', { integer: false, min: -10000, max: 10000 })
      for (const key of ['rotationX', 'rotationY']) if (patch.transform[key] !== undefined) next.transform[key] = requireNumber(patch.transform[key], 'transform.' + key, { integer: false })
      if (patch.transform.perspective !== undefined) next.transform.perspective = requireNumber(patch.transform.perspective, 'transform.perspective', { integer: false, min: 200, max: 20000 })
      validateDepthTransform(next.transform)
    }
    found.arr[found.index] = normalizeVisualClip(next, found.index)
    return found.arr[found.index]
  }
  const next = { ...found.clip }
  if (patch.assetId !== undefined || patch.assetVersion !== undefined) {
    const assetId = patch.assetId !== undefined ? String(patch.assetId) : next.assetId
    let currentVersion = next.assetVersion
    if (patch.assetVersion !== undefined) currentVersion = requireNumber(patch.assetVersion, 'assetVersion', { min: 1 })
    else if (patch.assetId !== undefined && patch.assetId !== next.assetId) {
      let info = null; try { info = getAsset(workspaceDir, assetId) } catch { info = null }
      if (!info) throw new Error('资产不存在：' + assetId)
      currentVersion = Number(info.asset.currentVersion)
    }
    checkAudioAsset(workspaceDir, assetId, currentVersion)
    next.assetId = assetId; next.assetVersion = currentVersion
  }
  for (const key of ['startFrame', 'durationFrames', 'inFrame']) if (patch[key] !== undefined) next[key] = requireNumber(patch[key], key, { min: key === 'durationFrames' ? 1 : 0 })
  if (patch.loop !== undefined) { if (typeof patch.loop !== 'boolean') throw new Error('音频 clip 的 loop 必须是 boolean'); next.loop = patch.loop }
  if (patch.gainDb !== undefined) next.gainDb = clamp(requireNumber(patch.gainDb, 'gainDb', { integer: false, min: -60, max: 24 }), -60, 24)
  found.arr[found.index] = normalizeAudioClip(next, found.index)
  return found.arr[found.index]
}

function checkCodeText(code) {
  const text = String(code === undefined || code === null ? '' : code)
  if (text.trim() === '') throw new Error('代码层代码不能为空')
  if (Buffer.byteLength(text, 'utf8') > 64 * 1024) throw new Error('代码层单文件不能超过 64 KB')
  return text
}

function validateCodeLayerForScene(scene, layer, code, workspaceDir, taskId) {
  const task = getTask(workspaceDir, taskId)
  const canvas = task.canvas || {}
  const width = Number(canvas.w) || 0
  const height = Number(canvas.h) || 0
  const from = Math.max(0, Number(layer.startFrame) || 0)
  const to = Math.min(Number(scene.durationFrames) || 0, from + (Number(layer.durationFrames) || 1))
  for (let frame = from; frame < to; frame += 1) {
    const ops = evaluateSceneCodeLayer({ ...layer, code }, {
      frame, localFrame: frame - from, fps: Number(scene.fps) || 24,
      width, height, durationFrames: Number(scene.durationFrames) || 0,
    })
    sceneCodeFontFiles(ops, workspaceDir)
  }
}

function codeLayerById(scene, layerId) {
  const index = scene.codeLayers.findIndex((layer) => layer.layerId === String(layerId || ''))
  if (index < 0) throw new Error('没有这个 layerId：' + String(layerId || ''))
  return { index, layer: scene.codeLayers[index] }
}

function writeCodeLayerFile(workspaceDir, taskId, layerId, code) {
  const rel = 'tasks/' + taskId + '/scene/code/' + layerId + '.js'
  const abs = codeLayerAbs(workspaceDir, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, code, 'utf8')
  return rel
}

function addCodeLayer(scene, op, workspaceDir, taskId) {
  const code = checkCodeText(op.code)
  const layerId = nextCodeLayerId(scene)
  const startFrame = op.startFrame === undefined ? 0 : requireNumber(op.startFrame, 'startFrame', { min: 0 })
  const layer = normalizeCodeLayer({
    layerId, file: '', startFrame,
    durationFrames: op.durationFrames === undefined ? Math.max(1, scene.durationFrames - startFrame) : op.durationFrames,
    params: op.params,
    material: op.material,
  }, scene.codeLayers.length)
  validateCodeLayerForScene(scene, layer, code, workspaceDir, taskId)
  layer.file = writeCodeLayerFile(workspaceDir, taskId, layerId, code)
  scene.codeLayers.push(layer)
  return layer
}

function updateCodeLayer(scene, op, workspaceDir, taskId) {
  const found = codeLayerById(scene, op.layerId)
  const next = { ...found.layer, params: found.layer.params || {} }
  if (op.startFrame !== undefined) next.startFrame = requireNumber(op.startFrame, 'startFrame', { min: 0 })
  if (op.durationFrames !== undefined) next.durationFrames = requireNumber(op.durationFrames, 'durationFrames', { min: 1 })
  if (op.params !== undefined) {
    if (!op.params || typeof op.params !== 'object' || Array.isArray(op.params)) throw new Error('params 必须是对象')
    next.params = op.params
  }
  let code = null
  if (op.code !== undefined) code = checkCodeText(op.code)
  if (code === null) {
    try { code = fs.readFileSync(codeLayerAbs(workspaceDir, found.layer.file), 'utf8') } catch (failure) { code = null }
  }
  if (code !== null) {
    validateCodeLayerForScene(scene, next, code, workspaceDir, taskId)
    if (op.code !== undefined) {
      if (!found.layer.file) next.file = writeCodeLayerFile(workspaceDir, taskId, found.layer.layerId, code)
      else fs.writeFileSync(codeLayerAbs(workspaceDir, found.layer.file), code, 'utf8')
    }
  }
  Object.assign(found.layer, next)
  return found.layer
}

function nextId(used, prefix, width = 0) {
  let max = 0
  for (const id of used) { const m = new RegExp('^' + prefix + '-(\\d+)$').exec(id); if (m) max = Math.max(max, Number(m[1])) }
  let n = max + 1
  while (used.has(prefix + '-' + (width ? String(n).padStart(width, '0') : n))) n += 1
  return prefix + '-' + (width ? String(n).padStart(width, '0') : n)
}

function validateActorDefinition(workspaceDir, actor) {
  const names = Object.keys(actor.states || {})
  if (names.length === 0) throw new Error('actor 至少要有一个 state')
  if (!names.includes(actor.initialState)) throw new Error('actor initialState 不存在：' + String(actor.initialState || ''))
  for (const name of names) {
    const state = actor.states[name]
    if (!state.assetId) throw new Error('actor state 缺少 assetId：' + name)
    const resolved = resolvedRef(workspaceDir, state, 'visual')
    if (!resolved.asset) throw new Error('actor state ' + name + '：' + resolved.error)
    if (!resolved.version) throw new Error('actor state ' + name + '：' + resolved.error)
    if (resolved.assetType !== 'sprite') throw new Error('actor state 只能引用 sprite 资产：' + resolved.asset.id + ' 是 ' + resolved.assetType)
    if (resolved.problems.length) throw new Error('actor state ' + name + '：' + resolved.problems.join('；'))
  }
  for (const transition of actor.transitions || []) {
    if (!transition.event || !transition.event.trim()) throw new Error('actor transition 缺少 event')
    if (transition.from !== '*' && !names.includes(transition.from)) throw new Error('actor transition from 不存在：' + transition.from)
    if (!names.includes(transition.to)) throw new Error('actor transition to 不存在：' + transition.to)
    if (transition.guard) validateActorGuard(transition.guard)
  }
  if (actor.mouth) {
    const shapes = actor.mouth.shapes || {}
    const names = Object.keys(shapes)
    if (!names.length) throw new Error('actor mouth 至少要有一个 shape')
    if (!names.includes(actor.mouth.default)) throw new Error('actor mouth.default 不存在：' + String(actor.mouth.default || ''))
    for (const name of names) {
      const shape = shapes[name]
      const resolved = resolvedRef(workspaceDir, shape, 'visual')
      if (!resolved.asset) throw new Error('mouth shape ' + name + '：' + resolved.error)
      if (!resolved.version) throw new Error('mouth shape ' + name + '：' + resolved.error)
      if (resolved.assetType !== 'image') throw new Error('mouth shape 只能引用 image 资产：' + resolved.asset.id + ' 是 ' + resolved.assetType)
      if (resolved.problems.length) throw new Error('mouth shape ' + name + '：' + resolved.problems.join('；'))
    }
    for (const [stateName, anchor] of Object.entries(actor.mouth.anchors || {})) {
      if (!Object.prototype.hasOwnProperty.call(actor.states || {}, stateName)) throw new Error('mouth anchor 的 state 不存在：' + stateName)
      if (Array.isArray(anchor)) {
        const stateResolved = resolvedRef(workspaceDir, actor.states[stateName], 'visual')
        const frameCount = Array.isArray(stateResolved.frames) ? stateResolved.frames.length : 0
        if (anchor.length !== frameCount) throw new Error('mouth anchor 帧数不匹配：' + stateName + ' 有 ' + frameCount + ' 帧，anchors 有 ' + anchor.length + ' 个')
      }
    }
  }
}

function setActor(scene, op, workspaceDir) {
  const actorId = String(op.actorId || '').trim()
  if (!actorId) throw new Error('set_actor 需要 actorId')
  const existing = scene.actors.find((actor) => actor.actorId === actorId) || null
  if (!existing && (!op.states || typeof op.states !== 'object' || Array.isArray(op.states))) throw new Error('新建 actor 需要 states 对象：{stateName:{assetId,assetVersion?,loop?}}')
  const rawStates = op.states !== undefined ? op.states : existing.states
  if (!rawStates || typeof rawStates !== 'object' || Array.isArray(rawStates)) throw new Error('actor states 必须是对象')
  const states = {}
  for (const name of Object.keys(rawStates)) {
    const raw = rawStates[name] && typeof rawStates[name] === 'object' ? rawStates[name] : {}
    let version = raw.assetVersion
    if (version === undefined) {
      const previous = existing && existing.states[name] ? existing.states[name] : null
      if (previous && String(previous.assetId) === String(raw.assetId)) version = previous.assetVersion
      else version = Number(getAsset(workspaceDir, String(raw.assetId || '')).asset.currentVersion)
    }
    states[name] = { ...raw, assetVersion: version }
  }
  let mouth = existing ? existing.mouth || null : null
  if (op.mouth !== undefined) {
    if (op.mouth === null) mouth = null
    else {
      if (!op.mouth || typeof op.mouth !== 'object' || Array.isArray(op.mouth)) throw new Error('actor mouth 必须是对象或 null')
      const rawShapes = op.mouth.shapes && typeof op.mouth.shapes === 'object' && !Array.isArray(op.mouth.shapes) ? op.mouth.shapes : null
      if (!rawShapes) throw new Error('actor mouth 需要 shapes 对象：{shapeName:{assetId,assetVersion?}}')
      const shapes = {}
      for (const name of Object.keys(rawShapes)) {
        const raw = rawShapes[name] && typeof rawShapes[name] === 'object' ? rawShapes[name] : {}
        let version = raw.assetVersion
        if (version === undefined) {
          const previous = existing && existing.mouth && existing.mouth.shapes[name] ? existing.mouth.shapes[name] : null
          if (previous && String(previous.assetId) === String(raw.assetId)) version = previous.assetVersion
          else version = Number(getAsset(workspaceDir, String(raw.assetId || '')).asset.currentVersion)
        }
        shapes[name] = { ...raw, assetId: String(raw.assetId || ''), assetVersion: version }
      }
      mouth = { ...op.mouth, shapes }
    }
  }
  const next = normalizeActorDefinition({
    ...(existing || {}), ...op, actorId, states,
    name: op.name !== undefined ? op.name : (existing ? existing.name : ''),
    initialState: op.initialState !== undefined ? op.initialState : (existing ? existing.initialState : Object.keys(states)[0] || ''),
    transitions: op.transitions !== undefined ? op.transitions : (existing ? existing.transitions : []),
    params: op.params !== undefined ? op.params : (existing ? existing.params : {}),
    mouth,
  }, existing ? scene.actors.indexOf(existing) : scene.actors.length)
  validateActorDefinition(workspaceDir, next)
  if (existing) scene.actors[scene.actors.indexOf(existing)] = next
  else scene.actors.push(next)
  return next
}

function addActorClip(scene, op) {
  const actorId = String(op.actorId || '').trim()
  if (!scene.actors.some((actor) => actor.actorId === actorId)) throw new Error('actor 不存在：' + actorId)
  const startFrame = op.startFrame === undefined ? 0 : requireNumber(op.startFrame, 'startFrame', { min: 0 })
  const actorClipId = nextId(new Set(scene.actorClips.map((clip) => clip.actorClipId)), 'actorclip')
  const clip = normalizeActorClip({
    ...op, actorClipId, actorId, startFrame,
    durationFrames: op.durationFrames === undefined ? Math.max(1, scene.durationFrames - startFrame) : op.durationFrames,
  }, scene.actorClips.length)
  scene.actorClips.push(clip)
  return clip
}

function updateActorClip(scene, op) {
  const index = scene.actorClips.findIndex((clip) => clip.actorClipId === op.actorClipId)
  if (index < 0) throw new Error('没有这个 actorClipId：' + String(op.actorClipId || ''))
  const patch = op.patch && typeof op.patch === 'object' ? op.patch : {}
  if (Array.isArray(patch) || Object.keys(patch).length === 0) throw new Error('update_actor_clip 需要 patch 对象')
  const next = { ...scene.actorClips[index], transform: { ...scene.actorClips[index].transform } }
  if (patch.actorId !== undefined) {
    if (!scene.actors.some((actor) => actor.actorId === String(patch.actorId))) throw new Error('actor 不存在：' + String(patch.actorId))
    next.actorId = String(patch.actorId)
  }
  for (const key of ['startFrame', 'durationFrames']) if (patch[key] !== undefined) next[key] = requireNumber(patch[key], key, { min: key === 'durationFrames' ? 1 : 0 })
  if (patch.opacity !== undefined) next.opacity = clamp(requireNumber(patch.opacity, 'opacity', { integer: false, min: 0, max: 1 }), 0, 1)
  if (patch.visible !== undefined) { if (typeof patch.visible !== 'boolean') throw new Error('visible 必须是 boolean'); next.visible = patch.visible }
  if (patch.lipTrackId !== undefined) next.lipTrackId = patch.lipTrackId === null ? '' : String(patch.lipTrackId)
  if (patch.transform !== undefined) {
    if (!patch.transform || typeof patch.transform !== 'object' || Array.isArray(patch.transform)) throw new Error('transform 必须是对象')
    for (const key of ['x', 'y', 'rotation']) if (patch.transform[key] !== undefined) next.transform[key] = requireNumber(patch.transform[key], 'transform.' + key, { integer: false })
    if (patch.transform.scale !== undefined) next.transform.scale = requireNumber(patch.transform.scale, 'transform.scale', { integer: false, min: 0.01, max: 20 })
  }
  scene.actorClips[index] = normalizeActorClip(next, index)
  return scene.actorClips[index]
}

function addSceneEvent(scene, op) {
  const actorId = String(op.actorId || '')
  if (!scene.actors.some((actor) => actor.actorId === actorId)) throw new Error('actor 不存在：' + actorId)
  const eventName = String(op.event || '').trim()
  if (!eventName) throw new Error('event 不能为空')
  const atFrame = requireNumber(op.atFrame, 'atFrame', { min: 0 })
  const eventId = nextId(new Set(scene.events.map((item) => item.eventId)), 'ev')
  const event = { eventId, atFrame, actorId, event: eventName }
  scene.events.push(event)
  return event
}

function lipThresholdsOf(value) {
  if (!Array.isArray(value) || value.length !== 2) throw new Error('thresholds 必须是 [low, high] 两个数字')
  const low = requireNumber(value[0], 'thresholds[0]', { integer: false, min: 0, max: 1 })
  const high = requireNumber(value[1], 'thresholds[1]', { integer: false, min: 0, max: 1 })
  if (!(low < high)) throw new Error('thresholds 需要 0 ≤ low < high ≤ 1：' + JSON.stringify(value))
  return [low, high]
}

function lipMinHoldOf(value) {
  return requireNumber(value, 'minHoldFrames', { min: 0, max: LIP_MAX_MIN_HOLD_FRAMES })
}

function newLipTrackId(scene) {
  return nextId(new Set(scene.lipTracks.map((track) => track.trackId)), 'lip')
}

function setLipTrack(scene, op) {
  const audioClipId = String(op.audioClipId || '')
  if (!scene.audioClips.some((clip) => clip.clipId === audioClipId)) throw new Error('音频 clip 不存在：' + audioClipId)
  const labels = Array.isArray(op.labels) ? op.labels.map((label) => String(label || '').trim()) : []
  if (!labels.length || labels.some((label) => !label)) throw new Error('set_lip_track 需要非空 labels: string[]')
  const existingIndex = op.trackId ? scene.lipTracks.findIndex((track) => track.trackId === op.trackId) : -1
  const trackId = op.trackId ? String(op.trackId) : newLipTrackId(scene)
  const fps = op.fps === undefined ? scene.fps : requireNumber(op.fps, 'fps', { integer: false, min: 1, max: 240 })
  const track = normalizeLipTrack({ trackId, audioClipId, fps, labels }, existingIndex >= 0 ? existingIndex : scene.lipTracks.length)
  if (existingIndex >= 0) scene.lipTracks[existingIndex] = track
  else scene.lipTracks.push(track)
  return track
}

function updateLipTrack(scene, op) {
  const trackId = String(op.trackId || '')
  const index = scene.lipTracks.findIndex((track) => track.trackId === trackId)
  if (index < 0) throw new Error('没有这个 lipTrackId：' + trackId)
  const existing = scene.lipTracks[index]
  if (op.fps !== undefined) throw new Error('update_lip_track 不能改 fps（levels 要重采样）：请用 analyze_lips 带 fps 重跑')
  if (op.thresholds === undefined && op.minHoldFrames === undefined) throw new Error('update_lip_track 至少要给 thresholds 或 minHoldFrames')
  if (Array.isArray(existing.labels) && existing.labels.length) throw new Error('update_lip_track 只能调自动 levels 口型轨；手动 labels 轨请用 set_lip_track 重设')
  const next = { ...existing }
  if (op.thresholds !== undefined) next.thresholds = lipThresholdsOf(op.thresholds)
  if (op.minHoldFrames !== undefined) next.minHoldFrames = lipMinHoldOf(op.minHoldFrames)
  const track = normalizeLipTrack(next, index)
  scene.lipTracks[index] = track
  return track
}

async function analyzeLipTrack(scene, op, workspaceDir, cfg) {
  const audioClipId = String(op.audioClipId || '')
  const audioClip = scene.audioClips.find((clip) => clip.clipId === audioClipId)
  if (!audioClip) throw new Error('音频 clip 不存在：' + audioClipId)
  const existingIndex = op.trackId ? scene.lipTracks.findIndex((track) => track.trackId === op.trackId) : -1
  const existing = existingIndex >= 0 ? scene.lipTracks[existingIndex] : null
  const trackFps = op.fps === undefined
    ? (existing && Number(existing.fps) ? Number(existing.fps) : LIP_DEFAULT_FPS)
    : requireNumber(op.fps, 'fps', { integer: false, min: 1, max: 240 })
  const thresholds = op.thresholds !== undefined
    ? lipThresholdsOf(op.thresholds)
    : (existing && Array.isArray(existing.thresholds) && existing.thresholds.length >= 2 ? existing.thresholds : null)
  const minHoldFrames = op.minHoldFrames !== undefined
    ? lipMinHoldOf(op.minHoldFrames)
    : (existing && Number(existing.minHoldFrames) > 0 ? Number(existing.minHoldFrames) : 0)
  // labelMap/labelKeys: 把 levels 的三档映射到 actor.mouth.shapes 的实际 key（如 c/s/o）。
  // 省略沿用已有 track 的映射；显式 null 回默认 closed/half/open。
  let labelMap = existing && existing.labelMap ? existing.labelMap : null
  if (op.labelMap !== undefined) labelMap = op.labelMap === null ? null : normalizeLipLabelMap(op.labelMap)
  else if (op.labelKeys !== undefined) labelMap = normalizeLipLabelMap(op.labelKeys)
  const resolved = resolvedRef(workspaceDir, audioClip, 'audio')
  if (resolved.problems.length || !resolved.fileAbs) throw new Error('音频 clip 无法解析：' + resolved.problems.join('；'))
  let result
  try {
    result = await runBinary(String(cfg && cfg.python || '').trim() || 'python', [AUDIO_LEVELS, '--audio', resolved.fileAbs, '--fps', String(trackFps)], { timeoutMs: 5 * 60 * 1000 })
  } catch (failure) {
    throw new Error('启动口型分析失败（需要 Python + ffmpeg）：' + String((failure && failure.message) || failure))
  }
  const lines = String((result && result.stdout) || '').trim().split(/\r?\n/).filter(Boolean)
  let parsed = null
  try { parsed = JSON.parse(lines[lines.length - 1] || '') } catch (failure) { parsed = null }
  if (!result || !result.ok || !parsed || !parsed.ok) {
    const detail = parsed && parsed.error ? parsed.error : String((result && result.stderr) || (result && result.error) || '未知错误')
    throw new Error('口型分析失败：' + String(detail).trim().slice(0, 1200))
  }
  const levels = Array.isArray(parsed.levels) ? parsed.levels : []
  if (!levels.length) throw new Error('口型分析没有产生 levels')
  const trackId = op.trackId ? String(op.trackId) : newLipTrackId(scene)
  const track = normalizeLipTrack({
    trackId, audioClipId, fps: Number(parsed.fps) || 60, levels,
    thresholds: thresholds || (Array.isArray(parsed.suggestedThresholds) ? parsed.suggestedThresholds : undefined),
    ...(minHoldFrames > 0 ? { minHoldFrames } : {}),
    ...(labelMap ? { labelMap } : {}),
    audioSha256: resolved.sha256 || '', audioAssetId: audioClip.assetId, audioAssetVersion: audioClip.assetVersion,
  }, existingIndex >= 0 ? existingIndex : scene.lipTracks.length)
  if (existingIndex >= 0) scene.lipTracks[existingIndex] = track
  else scene.lipTracks.push(track)
  return track
}

function removeActor(scene, op) {
  const actorId = String(op.actorId || '')
  if (!scene.actors.some((actor) => actor.actorId === actorId)) throw new Error('actor 不存在：' + actorId)
  scene.actors = scene.actors.filter((actor) => actor.actorId !== actorId)
  scene.actorClips = scene.actorClips.filter((clip) => clip.actorId !== actorId)
  scene.events = scene.events.filter((event) => event.actorId !== actorId)
  return actorId
}

function setClipMotion(scene, op, workspaceDir, taskId) {
  const clipId = String(op.clipId || '')
  const clip = scene.clips.find((item) => item.clipId === clipId)
  if (!clip) throw new Error('没有这个视觉 clipId：' + clipId)
  const code = checkMotionCodeText(op.code)
  const params = op.params === undefined ? ((clip.motion && clip.motion.params) || {}) : op.params
  if (!params || typeof params !== 'object' || Array.isArray(params)) throw new Error('动作脚本 params 必须是对象')
  const task = getTask(workspaceDir, taskId)
  const canvas = task.canvas || {}
  evaluateClipMotionFrames({ ...clip, motion: { ...(clip.motion || {}), params } }, code, {
    width: Number(canvas.w) || 0, height: Number(canvas.h) || 0,
    fps: scene.fps, sceneDurationFrames: scene.durationFrames,
  })
  const file = writeClipMotionFile(workspaceDir, taskId, clipId, code)
  clip.motion = { file, params }
  return clip
}

function removeClipMotion(scene, op) {
  const clip = scene.clips.find((item) => item.clipId === String(op.clipId || ''))
  if (!clip) throw new Error('没有这个视觉 clipId：' + String(op.clipId || ''))
  if (!clip.motion) throw new Error('clip 没有动作脚本：' + clip.clipId)
  delete clip.motion
  return clip
}

const GROUP_MEMBER_FIELDS = [
  ['clips', 'clipId'], ['audioClips', 'clipId'], ['codeLayers', 'layerId'], ['actors', 'actorId'],
  ['actorClips', 'actorClipId'], ['events', 'eventId'], ['lipTracks', 'trackId'], ['cues', 'id'],
]

function findGroupMember(scene, id) {
  for (const [kind, key] of GROUP_MEMBER_FIELDS) {
    const item = (scene[kind] || []).find((entry) => String(entry[key] || '') === id)
    if (item) return { kind, item }
  }
  return null
}

function setSceneGroup(scene, op) {
  const groupId = String(op.groupId || '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(groupId)) throw new Error('set_group 的 groupId 只能是 1–80 位字母数字下划线点和横线：' + String(op.groupId || ''))
  if (!Array.isArray(scene.groups)) scene.groups = []
  let group = scene.groups.find((item) => item.groupId === groupId)
  if (!group) {
    if (scene.groups.length >= 200) throw new Error('scene 最多 200 个 group')
    group = { groupId, name: '', parentId: '', members: [] }
    scene.groups.push(group)
  }
  if (op.name !== undefined) group.name = String(op.name || '').trim().slice(0, 120)
  if (op.goal !== undefined) {
    const goal = String(op.goal || '').trim().slice(0, 500)
    if (goal) group.goal = goal; else delete group.goal
  }
  if (op.status !== undefined) {
    if (!GROUP_STATUSES.includes(op.status)) throw new Error('group status 只能是 ' + GROUP_STATUSES.join(' / ') + '：' + String(op.status))
    group.status = op.status
  }
  if (op.acceptance !== undefined) {
    if (!Array.isArray(op.acceptance)) throw new Error('set_group 的 acceptance 必须是验收项数组')
    if (op.acceptance.length > 24) throw new Error('每个 group 最多 24 条 acceptance')
    const acceptance = []
    const ids = new Set()
    for (let index = 0; index < op.acceptance.length; index += 1) {
      const raw = op.acceptance[index]
      const source = typeof raw === 'string' ? { text: raw } : (raw && typeof raw === 'object' ? raw : {})
      const text = String(source.text || '').trim()
      if (!text) throw new Error('acceptance[' + index + '] 需要非空 text')
      const id = String(source.id || ('ac-' + (index + 1))).trim()
      if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(id)) throw new Error('acceptance id 格式错误：' + id)
      if (ids.has(id)) throw new Error('acceptance id 重复：' + id)
      ids.add(id)
      const state = source.state === undefined ? 'pending' : String(source.state)
      if (!GROUP_ACCEPTANCE_STATES.includes(state)) throw new Error('acceptance state 只能是 ' + GROUP_ACCEPTANCE_STATES.join(' / ') + '：' + state)
      acceptance.push({ id, text: text.slice(0, 300), state, ...(source.note && String(source.note).trim() ? { note: String(source.note).trim().slice(0, 300) } : {}) })
    }
    if (acceptance.length) group.acceptance = acceptance; else delete group.acceptance
  }
  if (op.parentId !== undefined) {
    const parentId = String(op.parentId || '')
    if (parentId === groupId) throw new Error('group 不能以自己为 parentId：' + groupId)
    if (parentId && !scene.groups.some((item) => item.groupId === parentId)) throw new Error('没有这个父 group：' + parentId)
    let cursor = parentId
    const seen = new Set()
    while (cursor) {
      if (cursor === groupId) throw new Error('group 父子关系成环：' + groupId)
      if (seen.has(cursor)) throw new Error('group 现有父子关系成环：' + cursor)
      seen.add(cursor)
      cursor = (scene.groups.find((item) => item.groupId === cursor) || {}).parentId || ''
    }
    group.parentId = parentId
  }
  if (op.members !== undefined) {
    if (!Array.isArray(op.members)) throw new Error('set_group 的 members 必须是 id 字符串数组')
    const members = Array.from(new Set(op.members.map((id) => String(id)).filter(Boolean)))
    for (const id of members) {
      if (!findGroupMember(scene, id)) throw new Error('group 成员不存在：' + id + '（可用 clips / audioClips / codeLayers / actors / actorClips / events / lipTracks / cues 的 id）')
      const owner = scene.groups.find((item) => item.groupId !== groupId && item.members.includes(id))
      if (owner) throw new Error('成员 ' + id + ' 已属于 group ' + owner.groupId + '；先从原 group 的 members 中移出')
    }
    group.members = members
  }
  return group
}

function removeSceneGroup(scene, op) {
  const groupId = String(op.groupId || '')
  const index = (scene.groups || []).findIndex((item) => item.groupId === groupId)
  if (index < 0) throw new Error('没有这个 groupId：' + groupId)
  const [removed] = scene.groups.splice(index, 1)
  for (const group of scene.groups) if (group.parentId === groupId) group.parentId = removed.parentId || ''
  return removed
}

function applyOp(scene, op, workspaceDir, taskId) {
  if (!op || typeof op !== 'object') throw new Error('scene op 必须是对象')
  const kind = String(op.op || '')
  if (kind === 'set_scene') {
    if (op.fps !== undefined) scene.fps = requireNumber(op.fps, 'fps', { min: 1, max: 120 })
    if (op.durationFrames !== undefined) scene.durationFrames = requireNumber(op.durationFrames, 'durationFrames', { min: 1, max: 100000 })
    if (op.background !== undefined) scene.background = parseBackground(op.background)
    return 'set_scene'
  }
  if (kind === 'add_clip') {
    const clip = addClip(scene, op, workspaceDir)
    if (op.motion) setClipMotion(scene, { clipId: clip.clipId, code: op.motion.code, params: op.motion.params }, workspaceDir, taskId)
    return 'add_clip ' + clip.clipId
  }
  if (kind === 'update_clip') { const clip = updateClip(scene, op, workspaceDir); return 'update_clip ' + clip.clipId }
  if (kind === 'remove_clip') {
    const found = clipById(scene, op.clipId)
    if (found.clip.locked === true) throw new Error('clip 已锁定：' + found.clip.clipId)
    found.arr.splice(found.index, 1)
    return 'remove_clip ' + op.clipId
  }
  if (kind === 'reorder_clip') {
    if (!scene.clips.some((clip) => clip.clipId === op.clipId)) throw new Error('reorder_clip 只支持视觉 clip：' + String(op.clipId))
    const index = scene.clips.findIndex((clip) => clip.clipId === op.clipId)
    const to = requireNumber(op.toIndex, 'toIndex', { min: 0, max: scene.clips.length - 1 })
    const [clip] = scene.clips.splice(index, 1)
    scene.clips.splice(to, 0, clip)
    return 'reorder_clip ' + clip.clipId
  }
  if (kind === 'add_code_layer') { const layer = addCodeLayer(scene, op, workspaceDir, taskId); return 'add_code_layer ' + layer.layerId }
  if (kind === 'update_code_layer') { const layer = updateCodeLayer(scene, op, workspaceDir, taskId); return 'update_code_layer ' + layer.layerId }
  if (kind === 'remove_code_layer') {
    const found = codeLayerById(scene, op.layerId)
    scene.codeLayers.splice(found.index, 1)
    return 'remove_code_layer ' + op.layerId
  }
  if (kind === 'set_actor') { const actor = setActor(scene, op, workspaceDir); return 'set_actor ' + actor.actorId }
  if (kind === 'remove_actor') return 'remove_actor ' + removeActor(scene, op)
  if (kind === 'add_actor_clip') { const clip = addActorClip(scene, op); return 'add_actor_clip ' + clip.actorClipId }
  if (kind === 'update_actor_clip') { const clip = updateActorClip(scene, op); return 'update_actor_clip ' + clip.actorClipId }
  if (kind === 'remove_actor_clip') {
    if (!scene.actorClips.some((clip) => clip.actorClipId === op.actorClipId)) throw new Error('没有这个 actorClipId：' + String(op.actorClipId || ''))
    scene.actorClips = scene.actorClips.filter((clip) => clip.actorClipId !== op.actorClipId)
    return 'remove_actor_clip ' + op.actorClipId
  }
  if (kind === 'add_event') { const event = addSceneEvent(scene, op); return 'add_event ' + event.eventId + ' (' + event.actorId + ' @' + event.atFrame + ' ' + event.event + ')' }
  if (kind === 'remove_event') {
    if (!scene.events.some((event) => event.eventId === op.eventId)) throw new Error('没有这个 eventId：' + String(op.eventId || ''))
    scene.events = scene.events.filter((event) => event.eventId !== op.eventId)
    return 'remove_event ' + op.eventId
  }
  if (kind === 'set_lip_track') { const track = setLipTrack(scene, op); return 'set_lip_track ' + track.trackId }
  if (kind === 'update_lip_track') { const track = updateLipTrack(scene, op); return 'update_lip_track ' + track.trackId }
  if (kind === 'remove_lip_track') {
    if (!scene.lipTracks.some((track) => track.trackId === op.trackId)) throw new Error('没有这个 lipTrackId：' + String(op.trackId || ''))
    scene.lipTracks = scene.lipTracks.filter((track) => track.trackId !== op.trackId)
    return 'remove_lip_track ' + op.trackId
  }
  if (kind === 'set_clip_motion') { const clip = setClipMotion(scene, op, workspaceDir, taskId); return 'set_clip_motion ' + clip.clipId }
  if (kind === 'remove_clip_motion') { const clip = removeClipMotion(scene, op); return 'remove_clip_motion ' + clip.clipId }
  if (kind === 'set_group') { const group = setSceneGroup(scene, op); return 'set_group ' + group.groupId }
  if (kind === 'remove_group') { const group = removeSceneGroup(scene, op); return 'remove_group ' + group.groupId }
  throw new Error('未知 scene op：' + kind + '（可用 set_scene / add_clip / update_clip / remove_clip / reorder_clip / add_code_layer / update_code_layer / remove_code_layer / set_clip_motion / remove_clip_motion / set_group / remove_group / set_actor / remove_actor / add_actor_clip / update_actor_clip / remove_actor_clip / add_event / remove_event / set_lip_track / update_lip_track / remove_lip_track / analyze_lips）')
}

/** 对 task.scene 做一次带 revision 检查的批量编辑。 */
export async function applySceneOps({ workspaceDir, task, ops, expectedSceneRevision, by = 'agent', cfg = {} }) {
  if (!task || task.deliverableKind !== 'scene') throw new Error('不是场景交付任务：' + String(task && task.id || ''))
  if (!Array.isArray(ops) || ops.length === 0) throw new Error('scene_apply 需要非空 ops 数组')
  const current = normalizeScene(task)
  if (expectedSceneRevision !== undefined && expectedSceneRevision !== null && Number(expectedSceneRevision) !== current.revision) {
    throw new Error('场景 revision 已变化：期望 ' + String(expectedSceneRevision) + '，当前 ' + String(current.revision) + '：请重新 task_get / scene_get 后再改')
  }
  const beforeBuilt = buildSceneSnapshot(task, workspaceDir)
  const beforeBranches = sceneBranchSummaries(beforeBuilt.snapshot)
  const beforeGroups = sceneGroupSummaries(beforeBuilt.snapshot)
  const beforeDigest = sceneDigestOf(beforeBuilt.snapshot)
  const next = JSON.parse(JSON.stringify(current))
  const changed = []
  for (const op of ops) {
    if (op && op.op === 'analyze_lips') changed.push('analyze_lips ' + (await analyzeLipTrack(next, op, workspaceDir, cfg)).trackId)
    else changed.push(applyOp(next, op, workspaceDir, task.id))
  }
  next.revision = current.revision + 1
  const built = buildSceneSnapshot({ ...task, scene: next }, workspaceDir)
  const afterBranches = sceneBranchSummaries(built.snapshot)
  const changedBranches = diffSceneBranches(beforeBranches, afterBranches)
  const afterGroups = sceneGroupSummaries(built.snapshot)
  const afterDigest = sceneDigestOf(built.snapshot)
  const warnings = computeMaterialWarnings(built.snapshot, workspaceDir)
  let historyWarning = ''
  try {
    let history = readSceneHistory(workspaceDir, task.id)
    history = mergeSceneHistory(history, buildSceneManifest(beforeBuilt.snapshot, { revision: current.revision, digest: beforeDigest, at: nowIso() }))
    history = mergeSceneHistory(history, buildSceneManifest(built.snapshot, { revision: next.revision, digest: afterDigest, at: nowIso() }))
    writeSceneHistory(workspaceDir, task.id, history)
  } catch (failure) {
    historyWarning = '场景 revision 历史未写入：' + String((failure && failure.message) || failure)
  }
  updateTask(workspaceDir, task.id, { scene: next })
  const commit = await commitWorkspace(workspaceDir, 'scene edit ' + task.id + ' r' + next.revision)
  return {
    taskId: task.id, sceneRevision: next.revision, changed, commit: commit.ok ? '已提交' : commit.message,
    scene: sceneSummaryOf(task, next, built.problems),
    problemCount: built.problems.length, problems: built.problems.slice(0, 5),
    warningCount: warnings.length, warnings,
    changedBranches, branchChangeText: describeBranchChanges(beforeBranches, afterBranches), branches: afterBranches,
    changedGroups: describeGroupChanges(beforeGroups, afterGroups),
    ...(historyWarning ? { historyWarning } : {}),
  }
}
