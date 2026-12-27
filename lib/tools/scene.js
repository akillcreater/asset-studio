/**
 * 导演台：scene_get / scene_apply（5.40.52）。
 * 编排是场景快照上的可审计编辑；确认/导出/交付仍复用 task_* 与 deliverable adapter。
 */
import { getTask } from '../core/workspace.js'
import { applySceneOps, buildSceneSnapshot, normalizeScene, sceneDeliverableState, sceneTaskView } from '../domain/scene-deliverable.js'
import { lipLabelsOf } from '../domain/scene-mouth.js'
import { SCENE_LIST_KINDS, sceneList, sceneOverview, sceneOverviewText, renderSceneItem } from '../domain/scene-read.js'
import { probeClipMotion, renderProbeReport } from '../domain/scene-probe.js'
import { buildSceneManifest, chooseSceneDiffBase, diffSceneManifests, readSceneHistory, renderSceneDiff } from '../domain/scene-diff.js'
import { computeSceneStatus, renderSceneStatus } from '../domain/scene-status.js'
import { renderSceneReviewText, runSceneReview } from '../domain/scene-review.js'
import { createSceneCheckpoint, listSceneCheckpoints, renderCheckpointText, restoreSceneCheckpoint } from '../domain/scene-checkpoint.js'
import { cloneSceneTask } from '../domain/scene-clone.js'
import { renderMaterialWarnings } from '../domain/scene-material-warnings.js'
import { expandFrameRange, formatSeconds, formatTimecode, parseTimeSeconds, rangeToFrames, timeToFrame } from '../domain/scene-time.js'

function sceneLine(scene) {
  const seconds = scene.fps > 0 ? (scene.durationFrames / scene.fps).toFixed(2) : '?'
  return '场景 ' + String(scene.canvas ? scene.canvas.w + '×' + scene.canvas.h : '?') + ' · ' + scene.fps + ' fps · ' + scene.durationFrames + ' 帧（' + seconds + 's） · 背景 ' + scene.background + ' · revision ' + scene.revision
}

function clipLine(clip, index, isAudio) {
  const label = clip.asset ? (clip.asset.alias || clip.asset.name || clip.assetId) : clip.assetId
  const video = clip.asset && clip.asset.assetType === 'video'
  const time = String(clip.startFrame) + '–' + String(clip.startFrame + clip.durationFrames - 1) + '（' + clip.durationFrames + ' 帧，' + (video ? 'sourceInMs ' + (clip.sourceInMs || 0) : 'in ' + clip.inFrame) + '）'
  if (isAudio) {
    return '  ♪ ' + clip.clipId + ' · ' + clip.assetId + '@v' + clip.assetVersion + ' ' + label + ' · ' + time + ' · ' + (clip.loop ? '循环' : '单次') + ' · ' + clip.gainDb + 'dB'
  }
  const t = clip.transform || {}
  return '  #' + (index + 1) + ' ' + clip.clipId + ' · ' + clip.assetId + '@v' + clip.assetVersion + ' ' + label + ' · ' + time
    + ' · x' + t.x + ' y' + t.y + ' scale' + t.scale + ' rot' + t.rotation + ' · op' + clip.opacity + ' · ' + clip.loop
    + (clip.visible ? '' : ' · 隐藏') + (clip.locked ? ' · 锁定' : '')
    + (clip.motion ? ' · 动作脚本' : '')
    + (clip.problems && clip.problems.length ? ' · ⚠ ' + clip.problems.join('；') : '')
}

function sceneText(view) {
  const lines = [sceneLine(view)]
  lines.push('视觉轨（' + view.clips.length + '）' + (view.clips.length ? '：' : ''))
  for (const clip of view.clips) {
    lines.push(clipLine(clip, view.clips.indexOf(clip), false))
    if (clip.motion) {
      const motionFrames = Array.isArray(clip.motion.frames) ? clip.motion.frames : []
      lines.push('    动作脚本：' + String(clip.motion.file || '') + ' · ' + motionFrames.length + ' 帧 · sha ' + String(clip.motion.sha256 || '').slice(0, 12))
      if (motionFrames.length) {
        const describe = (item) => 'x' + item.x + ' y' + item.y + ' scale' + item.scale + ' rot' + item.rotation + ' op' + item.opacity
        lines.push('      f0 ' + describe(motionFrames[0]) + ' → f' + String(clip.startFrame + motionFrames.length - 1) + ' ' + describe(motionFrames[motionFrames.length - 1]))
      }
      for (const codeLine of String(clip.motion.code || '').split('\n').slice(0, 80)) lines.push('    │ ' + codeLine)
    }
  }
  lines.push('音频轨（' + view.audioClips.length + '）' + (view.audioClips.length ? '：' : ''))
  for (const clip of view.audioClips) lines.push(clipLine(clip, view.audioClips.indexOf(clip), true))
  const codeLayers = Array.isArray(view.codeLayers) ? view.codeLayers : []
  lines.push('代码层（' + codeLayers.length + '）' + (codeLayers.length ? '：' : ''))
  for (const layer of codeLayers) {
    lines.push('  ✦ ' + layer.layerId + ' · ' + layer.startFrame + '–' + (layer.startFrame + layer.durationFrames - 1) + '（' + layer.durationFrames + ' 帧） · ' + String(layer.file || '') + ' · sha ' + String(layer.sha256 || '').slice(0, 12)
      + (layer.problems && layer.problems.length ? ' · ⚠ ' + layer.problems.join('；') : ''))
    for (const codeLine of String(layer.code || '').split('\n').slice(0, 120)) lines.push('    │ ' + codeLine)
  }
  const actors = Array.isArray(view.actors) ? view.actors : []
  const actorClips = Array.isArray(view.actorClips) ? view.actorClips : []
  const events = Array.isArray(view.events) ? view.events : []
  if (actors.length || actorClips.length) {
    lines.push('演员状态机（' + actors.length + ' 定义 / ' + actorClips.length + ' 实例）')
    for (const actor of actors) {
      lines.push('  🎭 ' + actor.actorId + (actor.name ? '「' + actor.name + '」' : '') + ' · initial=' + actor.initialState + (Object.keys(actor.params || {}).length ? ' · params=' + JSON.stringify(actor.params) : ''))
      for (const [stateName, state] of Object.entries(actor.states || {})) lines.push('    state ' + stateName + ' → ' + state.assetId + '@v' + state.assetVersion + ' · loop=' + (state.loop || 'inherit') + ((state.problems || []).length ? ' ⚠ ' + state.problems.join('；') : ''))
      for (const tr of actor.transitions || []) lines.push('    ' + tr.from + ' --' + tr.event + '--> ' + tr.to + (tr.guard ? ' when ' + tr.guard : ''))
      if (actor.mouth) lines.push('    mouth slot(' + actor.mouth.slot.x + ',' + actor.mouth.slot.y + ') default=' + actor.mouth.default + ' · ' + Object.keys(actor.mouth.shapes || {}).join(' / '))
      if (actor.mouth && Object.keys(actor.mouth.anchors || {}).length) lines.push('    mouth anchor 轨：' + Object.entries(actor.mouth.anchors).map(([stateName, anchor]) => stateName + (Array.isArray(anchor) ? ' [' + anchor.length + ' 帧]' : ' (static)')).join(' / '))
    }
    for (const clip of actorClips) {
      const t = clip.transform || {}
      lines.push('  clip ' + clip.actorClipId + ' · actor ' + clip.actorId + ' · ' + clip.startFrame + '–' + (clip.startFrame + clip.durationFrames - 1) + ' · x' + t.x + ' y' + t.y + ' scale' + t.scale + ' rot' + t.rotation + ' · op' + clip.opacity + (clip.visible ? '' : ' · 隐藏') + (clip.lipTrackId ? ' · lip ' + clip.lipTrackId : ''))
      const lastTransitions = (clip.traceTransitions || []).slice(-5).map((tr) => 'f' + tr.frame + ' ' + tr.from + ' --' + tr.event + '--> ' + tr.to)
      if (lastTransitions.length) lines.push('    转移：' + lastTransitions.join('；'))
      if (clip.mouthKeys && clip.mouthKeys.some((key) => key)) {
        const runs = []
        for (let i = 0; i < clip.mouthKeys.length; i += 1) {
          if (i === 0 || clip.mouthKeys[i] !== clip.mouthKeys[i - 1]) runs.push('f' + (clip.startFrame + i) + ':' + (clip.mouthKeys[i] || '—'))
        }
        lines.push('    口型切换：' + runs.slice(0, 30).join(' ') + (runs.length > 30 ? ' …' : ''))
      }
      if ((clip.problems || []).length) lines.push('    ⚠ ' + clip.problems.join('；'))
    }
  }
  if (events.length) lines.push('事件（' + events.length + '）：' + events.map((event) => event.eventId + '@' + event.atFrame + '→' + event.actorId + ':' + event.event).join('；'))
  const lipTracks = Array.isArray(view.lipTracks) ? view.lipTracks : []
  if (lipTracks.length) lines.push('口型轨（' + lipTracks.length + '）：' + lipTracks.map((track) => {
    const labelNames = track.labels ? track.labels.slice(0, 12).join('/') : [...new Set(lipLabelsOf(track))].join('/')
    const cells = (Array.isArray(track.labels) ? track.labels : track.levels || []).length
    return track.trackId + '→' + track.audioClipId + ' · ' + track.fps + 'Hz · ' + labelNames + ' · ' + cells + ' 格'
      + (Array.isArray(track.labels) ? '' : ' · 阈值 ' + (Array.isArray(track.thresholds) ? track.thresholds.join('/') : '0.12/0.42') + ' · 保持 ' + Number(track.minHoldFrames || 0) + ' 帧')
      + (track.labelMap ? ' · 映射 ' + ['low', 'mid', 'high'].map((key) => key + '→' + track.labelMap[key]).join(' / ') : '')
      + (track.levelsNotice ? ' · ' + track.levelsNotice : '')
      + ((track.problems || []).length ? ' ⚠ ' + track.problems.join('；') : '')
  }).join('；'))
  if (view.actorProblems && view.actorProblems.length) lines.push('actor 状态机问题：' + view.actorProblems.map((item) => item.actorClipId + '：' + item.message).join('；'))
  if (view.problems && view.problems.length) lines.push('引用问题：' + view.problems.map((p) => p.clipId + '：' + p.message).join('；'))
  return lines.join('\n')
}

function sceneApplyReceiptText(v) {
  let out = '场景已更新 → revision ' + v.sceneRevision + '\n' + (v.changed || []).join(' → ')
  out += '\n' + sceneLine(v.scene) + '\n提交：' + String(v.commit || '')
  out += '\n变动分支：' + (v.branchChangeText || '无（内容未变）')
  if (v.changedGroups) out += '\n变动分组：' + v.changedGroups
  if (v.problemCount) {
    out += '\n⚠ ' + v.problemCount + ' 个问题：' + (v.problems || []).slice(0, 3).map((item) => item.clipId + '：' + item.message).join('；')
  }
  if (v.warningCount) out += '\n' + renderMaterialWarnings(v.warnings, 3)
  out += '\n下一步：scene_get({taskId, detail:"overview"}) 看摘要，或 detail:"item", id:"…" 看所选详情；不用重读整 scene。'
  return out
}

export function createSceneToolDefs(deps) {
  const { resolveWorkspace, sessionOf, text, getConfig } = deps
  return [
    {
      name: 'scene_get',
      description: '导演台分级读取（默认只返回 overview 小摘要 + 9 条固定分支摘要(含 digest) + 前 5 个视觉 clip 索引 + 顶层 groups 摘要；不吐全部 clip/逐帧数组/源码）。detail:"list" 按 kind 分页（含 groups，offset/limit≤50）；detail:"item" 用 id 展开单个 clip/actor/codeLayer/group 等，atFrame 可看该帧有效值，动作脚本源码只在这个单项详情里；detail:"diff" 从已记录的 revision manifest 比较（sinceRevision 可选，默认上一个 revision），只返回变更分支/节点/分组；detail:"full" 才是旧的完整文本（慎用）。返回/warnings 为素材引入只读状态检查（不阻断、不入 digest）。scene_apply 后回执是轻量 changed/问题摘要/变动分支；确认/导出/交付仍走 task_confirm / task_export / task_deliver。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '场景任务 id，如 t-013。' },
          detail: { type: 'string', enum: ['overview', 'list', 'item', 'diff', 'full'], description: '默认 overview；list 分页；item 按 id 展开；diff 跨 revision 查询；full 旧完整视图。' },
          kind: { type: 'string', enum: SCENE_LIST_KINDS, description: 'list 的类型，默认 clips；groups 是 shot/group 树。' },
          id: { type: 'string', description: 'item 的 id：clipId / layerId / actorId / actorClipId / eventId / trackId / cue id。' },
          atFrame: { type: 'integer', description: 'item 时可选：对该帧显示有效 transform（motion clip 用 motionFrames）。' },
          sinceRevision: { type: 'integer', minimum: 0, description: 'diff 时可选：与哪个历史 revision 比较；省略取上一个记录。' },
          offset: { type: 'integer', minimum: 0, description: 'list 的起始偏移，默认 0。' },
          limit: { type: 'integer', minimum: 1, maximum: 50, description: 'list 页大，默认 12，最大 50。' },
        },
        required: ['taskId'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text(v.text),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id + '（deliverableKind=' + String(task.deliverableKind || 'layer-stack') + '）')
        const view = sceneTaskView(task, workspaceDir)
        const state = sceneDeliverableState(task, workspaceDir)
        const detail = args.detail || 'overview'
        const decisionCount = (task.decisions || []).filter((item) => item && item.kind === 'scene').length
        const base = {
          taskId: task.id, title: task.title, detail, digest: state.digest,
          confirmed: state.confirmed, decisionId: state.decision ? state.decision.id : '',
          decisionCount, warnings: view.warnings || [], warningCount: (view.warnings || []).length,
        }
        if (detail === 'full') {
          const lines = ['导演台 ' + task.id + (task.title ? '「' + task.title + '」' : ''), sceneText(view)]
          if ((view.warnings || []).length) lines.push(renderMaterialWarnings(view.warnings))
          lines.push('确认：' + (state.confirmed ? String(base.decisionId || '已确认') : (decisionCount ? '确认已过期' : '未确认')) + ' · digest ' + String(state.digest || '').slice(0, 23) + '…')
          lines.push('下一步：编辑用 scene_apply({taskId, ops, expectedSceneRevision})；确认用 task_confirm；导出/交付用 task_export / task_deliver')
          return { ...base, scene: view, text: lines.join('\n') }
        }
        if (detail === 'list') {
          const listed = sceneList(view, args.kind || 'clips', args.offset === undefined ? 0 : Number(args.offset), args.limit === undefined ? 12 : Number(args.limit))
          return {
            ...base, kind: listed.kind, total: listed.total, offset: listed.offset, limit: listed.limit,
            nextOffset: listed.nextOffset, items: listed.items, text: listed.text,
          }
        }
        if (detail === 'item') {
          if (args.atFrame !== undefined && !Number.isInteger(args.atFrame)) throw new Error('atFrame 必须是整数')
          const item = renderSceneItem(view, args.id || '', args.atFrame)
          return { ...base, itemKind: item.kind, itemId: item.id, text: item.text }
        }
        if (detail === 'diff') {
          const history = readSceneHistory(workspaceDir, task.id)
          let baseEntry = null
          if (args.sinceRevision !== undefined) {
            if (!Number.isInteger(args.sinceRevision)) throw new Error('sinceRevision 必须是整数')
            baseEntry = chooseSceneDiffBase(history, view.revision, args.sinceRevision)
            if (!baseEntry) {
              return { ...base, diff: null, text: '导演台 diff：历史里没有 revision ' + args.sinceRevision + '；已记录：' + (history.length ? history.map((item) => item.revision).join(', ') : '无') }
            }
          } else baseEntry = chooseSceneDiffBase(history, view.revision, undefined)
          if (!baseEntry) return { ...base, diff: null, text: '导演台 diff：还没有可对比的历史 manifest；scene_apply 后会自动记录 revision（保留最近 24 个）。' }
          const built = buildSceneSnapshot(task, workspaceDir)
          const current = buildSceneManifest(built.snapshot, { revision: view.revision, digest: state.digest, at: '' })
          const diff = diffSceneManifests(baseEntry, current)
          return { ...base, diff, text: renderSceneDiff(diff) }
        }
        if (detail === 'overview') {
          return {
            ...base, overview: sceneOverview(view),
            text: sceneOverviewText(view, { taskId: task.id, title: task.title, digest: state.digest, confirmed: state.confirmed, decisionId: base.decisionId, decisionCount }),
          }
        }
        throw new Error('未知 scene_get detail：' + String(detail) + '（可用 overview / list / item / full）')
      },
    },
    {
      name: 'scene_apply',
      description: [
        '批量编辑导演台场景，返回新的 sceneRevision。ops（有序）：',
        '• set_scene {fps?, durationFrames?, background?}（background=transparent 或 #rrggbb）',
        '• add_clip {assetId, assetVersion?, startFrame?, durationFrames?, ...}：资产决定加入视觉轨（image/sprite/video）或音频轨（audio）；省略 version 用 currentVersion，duration 按素材自然长度/场景长度给默认。可带 inFrame/speed/loop/transform{x,y,scale,rotation,z?,rotationX?,rotationY?,perspective?}/opacity/visible/locked（音频为 loop/gainDb）。video clip 用 sourceInMs（毫秒源起点）+ speed + loop:once/loop，durationFrames 是场景帧数；视频源按 scene fps 用同源帧缓存渲染，v0 不自动加原声。2.5D：z 正数靠近（透视大）、rotationX/Y 俯仰/偏航、perspective 默认1200 且必须 > z+1；只投影，不改 clip 叠放顺序。add_clip/update_clip patch 还可给 startSec / durationSec / endSec / inSec（秒数或 mm:ss.mmm / hh:mm:ss.mmm；Host 统一四舍五入到最近帧、区间半开）；同时给帧与秒字段时必须一致；可先用 scene_time 换算预览。',
        '• update_clip {clipId, patch:{...}}：只改给定字段；transform 可部分给；换资产版本用 patch.assetVersion / patch.assetId（类型必须一致）。patch 同样接受 startSec / durationSec / endSec / inSec（秒语糖）。',
        '• remove_clip {clipId}；reorder_clip {clipId, toIndex}（仅视觉轨，数组顺序=自底向上）。',
        '• add_code_layer {code, startFrame?, durationFrames?, params?}：把一段 JS 函数体写入 tasks/<task>/scene/code/<layerId>.js 并作为覆盖整个画面的代码层（画在所有视觉 clip 之上）。代码层拿 args:{frame,localFrame,fps,width,height,durationFrames,layerId,params}，返回 draw ops 数组（或 {ops:[...]}）。支持 ops：{type:"rect",x,y,w,h,fill?,stroke?,strokeWidth?,alpha?}、{type:"circle",cx,cy,r,fill?,stroke?,...}、{type:"line",x1,y1,x2,y2,stroke,...}、{type:"polygon"|"polyline",points:[[x,y],...],fill?,stroke?,...}、{type:"text",x,y,text,size,color,font?"sans-serif|serif|monospace|asset:as-0001@v1",weight?"normal|bold",align?"left|center|right",alpha?}。颜色只支持 #rrggbb / #rrggbbaa。shape 至少需 fill 或 stroke 之一（stroke-only 合法）；add/update 会按生效帧立即执行并校验 ops，错误在 scene_apply 就拒绝且不改 revision/旧文件。alpha（颜色 alpha × op alpha）在 Canvas 与 Pillow 都是 source-over 混合。',
        '• update_code_layer {layerId, code?, startFrame?, durationFrames?, params?}：替换代码文本或调整起止/参数；改代码会改 digest → 旧确认过期。',
        '• remove_code_layer {layerId}。',
        '代码层应只用 args 的帧号和 params 做确定性绘制；不要用 Math.random()/Date.now()，也不要依赖网络。绘制顺序：按 clips 数组自底向上，然后按 codeLayers 顺序叠加。',
        '• set_clip_motion {clipId, code, params?}：给视觉 clip 写逐帧动作脚本（tasks/<task>/scene/motion/<clipId>.js，函数体）。args:{frame,localFrame,startFrame,durationFrames,sceneDurationFrames,fps,width,height,clipId,params,base:{x,y,scale,rotation,opacity,z?,rotationX?,rotationY?,perspective?}}；return {x?,y?,scale?,rotation?,opacity?,z?,rotationX?,rotationY?,perspective?}，未返回的字段沿用 base；x/y 相对画布中心，scale 0–20（0 可用来「从无到有」），opacity 0–1；z -10000–10000、perspective 200–20000 且 > z+1。2.5D 字段可选，旧脚本不受影响。代码/返回值由 Host 逐帧求值，写入 scene snapshot clip.motion.frames，Canvas 预览与导出共用。仅确定性地用帧号/参数；不要用 Math.random()/Date.now()，异常/非法值会进入 problems 并阻止确认。remove_clip_motion {clipId}。',
        '• set_group {groupId, name?, parentId?, members?, goal?, status?, acceptance?} / remove_group {groupId}：shot/group 数据树，不改渲染顺序。groupId 约束为字母数字开头+._- 至多80；parentId 必须已是另一个 group（无环）；members 是现有 scene item id 的数组（clips/audioClips/codeLayers/actors/actorClips/events/lipTracks/cues），同一成员只能属于一个 group。goal 是 ≤500 字目标；status ∈ planned / in_progress / review / done / blocked；acceptance = [{id?,text,state?:"pending"|"pass"|"fail",note?}]（≤24 条，id 自动 ac-N；传整个数组替换）。set_group 只改传入字段，members 传 [] 可清空；remove_group 会清空该 group，子组 reparent 到其 parentId。scene_get overview 有顶层分组摘要；detail:"list",kind:"groups" 分页；detail:"item",id:"shot-a" 展开 goal/status/验收项/members；scene_status 在存在验收项或 blocked group 时增加分组 gate 并把 nextAction 指向 review-groups；scene_apply 回执 changedBranches 会包含 groups。**goal/status/acceptance 是过程验收元数据，不计入 scene 内容 digest；只改它们不会让旧 confirm/export 过期**（验证 status 可能仍显示待验）。',
        '• set_actor {actorId, name?, initialState?, states?:{stateName:{assetId,assetVersion?,loop?}}, transitions?:[{from,event,to,guard?}], params?, mouth?:{slot:{x,y},default?,shapes:{shapeName:{assetId,assetVersion?}},anchors?:{stateName:{x,y}|[[x,y],...]}}}：定义/更新演员状态机（局部更新；states 只能是 sprite 资产，from 可为 "*" 全局转移；guard 为 JS 表达式，可用 ctx:{frame,localFrame,stateFrame,state,from,actorId,event,params}）。ANIM_END 是非循环状态播完后的自动事件。mouth.shapes 是透明 image patch（如 closed/half/open），slot 是嘴位相对 body 中心的像素偏移，anchors 可按 state 覆写：{x,y} 全状态固定，数组按 sprite 源帧 index 每帧一个（长度=frameCount）。mouth 传 null 可移除。',
        '• remove_actor {actorId}（级联移除该 actor 的 actorClip 与事件）、add_actor_clip {actorId,startFrame?,durationFrames?,transform?,opacity?,visible?,lipTrackId?}、update_actor_clip {actorClipId,patch}、remove_actor_clip {actorClipId}',
        '• add_event {atFrame,actorId,event}；remove_event {eventId}。时间线事件在指定整数帧发给对应 actorClip 的 actor。',
        '• add_actor_clip/update_actor_clip 可带 lipTrackId；update patch 传 lipTrackId:null 解除。',
        '• analyze_lips {audioClipId, trackId?, fps?, thresholds?:[low,high], minHoldFrames?, labelMap?:{low,mid,high}, labelKeys?:[low,mid,high]}：跑本地 ffmpeg+Python 音量包络（normalized levels）自动建/替换 lip track。fps 默认 60（1–240；改频需重跑，levels 重采样）；thresholds 默认 [0.12,0.42]（0≤low<high≤1，默认 low→closed / mid→half / high→open）。若 actor.mouth.shapes 用 c/s/m/o 等自定义 key，传 labelMap:{low:"c",mid:"s",high:"o"} 或 labelKeys:["c","s","o"]（三档；省略沿用旧 track 的映射，null 清回默认）；否则 labels 与 mouth.shapes 无交集时会被 lint 报 problem（不再静默回退 default）。只影响口型状态，不改音频。',
        '• update_lip_track {trackId, thresholds?, minHoldFrames?}：不重跑音频，调已有自动 levels 口型轨的阈值/最短保持；改 fps 需 analyze_lips 重跑。',
        '• set_lip_track {trackId?,audioClipId,fps?,labels:[...]}：手动给音频 clip 一条 labels 轨（如 closed/half/open 或 A/E/O/closed）；remove_lip_track {trackId}。actor.mouth.shapes 的 key 与 labels 对齐；缺失 label 回退 mouth.default。手动 labels 轨不受 thresholds/minHoldFrames 影响。',
        'actor 在视觉 clips 之后、代码层之前合成；每次 scene_apply 后按帧重算状态轨迹，导出与预览用同一轨迹。',
        'expectedSceneRevision 不匹配会拒绝。clip 引用 pin assetId@assetVersion；修改场景不会改资产。',
        '回执含 changedBranches（9 固定分支：clips/audioClips/codeLayers/actors/actorClips/events/lipTracks/cues/groups）与 branchChangeText；同输入 snapshot / 未变 clip 的 motionFrames 走进程内缓存，不读整 scene。',
        '回执还有 warnings（素材引入只读状态检查）：空数组=无；warning 不阻断确认、不进入 digest。',
      ].join('\n'),
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '场景任务 id。' },
          ops: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: true }, description: '按顺序执行的操作数组。' },
          expectedSceneRevision: { type: 'integer', description: '可选乐观锁：上次 scene_get 返回的 revision；不一致就拒绝。' },
        },
        required: ['taskId', 'ops'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text(sceneApplyReceiptText(v)),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id + '（deliverableKind=' + String(task.deliverableKind || 'layer-stack') + '）')
        return await applySceneOps({
          workspaceDir, task, ops: args.ops,
          expectedSceneRevision: args.expectedSceneRevision === undefined ? undefined : Number(args.expectedSceneRevision),
          by: 'agent', cfg: getConfig(),
        })
      },
    },
    {
      name: 'scene_time',
      description: '把人类时间换算成导演台整数帧（只读、不改 scene）。接受秒数、秒字符串或时间码 mm:ss.mmm / hh:mm:ss.mmm；区间用半开 [startFrame, endFrameExclusive)。有 taskId 时用场景 fps/duration 并校验不超场景；也可直接给 fps。四舍五入到最近帧（.5 向上）；改帧请直接 scene_apply，或 add_clip/update_clip 传 startSec/durationSec/endSec/inSec。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '场景任务 id；给了就用场景的 fps 与 durationFrames。' },
          fps: { type: 'integer', minimum: 1, maximum: 120, description: '无 taskId 时直接指定 fps。' },
          durationFrames: { type: 'integer', minimum: 1, maximum: 100000, description: '无 taskId 时可选的场景总帧数；用于越界检查。' },
          times: { type: 'array', items: { anyOf: [{ type: 'number' }, { type: 'string' }] }, description: '要换算成单个帧号的时间（秒或时间码）。' },
          ranges: {
            type: 'array', maxItems: 100,
            items: { type: 'object', additionalProperties: false, properties: { id: { type: 'string' }, start: { anyOf: [{ type: 'number' }, { type: 'string' }] }, end: { anyOf: [{ type: 'number' }, { type: 'string' }] } }, required: ['start', 'end'] },
            description: '时间区间列表；start/end 为秒或时间码，end 为排他终点。',
          },
          expand: { type: 'boolean', description: 'true 时小范围区间附带 frames 数组；默认只给 startFrame/endFrameExclusive/durationFrames。' },
        },
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        let fps = Number(args.fps)
        let limit = args.durationFrames === undefined ? null : Number(args.durationFrames)
        if (args.taskId !== undefined) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
          const scene = normalizeScene(task)
          if (args.fps !== undefined && Number(args.fps) !== scene.fps) throw new Error('fps 与场景不一致：场景 ' + scene.fps + '，参数 ' + args.fps)
          if (args.durationFrames !== undefined && Number(args.durationFrames) !== scene.durationFrames) throw new Error('durationFrames 与场景不一致：场景 ' + scene.durationFrames + '，参数 ' + args.durationFrames)
          fps = scene.fps
          limit = scene.durationFrames
        }
        if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new Error('scene_time 需要 taskId 或 1–120 的 fps')
        if (limit !== null && (!Number.isInteger(limit) || limit < 1)) throw new Error('durationFrames 必须是正整数')
        const times = Array.isArray(args.times) ? args.times : []
        const ranges = Array.isArray(args.ranges) ? args.ranges : []
        if (!times.length && !ranges.length) throw new Error('scene_time 需要 times 或 ranges 至少一项')
        const problems = []
        const outTimes = []
        for (let i = 0; i < times.length; i += 1) {
          try {
            const input = times[i]
            const seconds = parseTimeSeconds(input, 'times[' + i + ']')
            const frame = timeToFrame(input, fps, 'times[' + i + ']')
            const item = { input, sec: seconds, frame }
            if (limit !== null && (frame < 0 || frame > limit)) item.inRange = false
            outTimes.push(item)
          } catch (error) { problems.push(String((error && error.message) || error)) }
        }
        const outRanges = []
        for (let i = 0; i < ranges.length; i += 1) {
          try {
            const input = ranges[i] || {}
            const converted = rangeToFrames(input.start, input.end, fps, 'ranges[' + i + ']')
            const item = {
              id: String(input.id || ('range-' + (i + 1))),
              ...converted,
              startTimecode: formatTimecode(converted.startSec),
              endTimecode: formatTimecode(converted.endSec),
            }
            if (limit !== null) {
              item.inRange = converted.endFrameExclusive <= limit && converted.startFrame >= 0
              if (!item.inRange) problems.push(item.id + ' 超出场景时长：endFrameExclusive=' + converted.endFrameExclusive + ' / durationFrames=' + limit)
            }
            if (args.expand === true) {
              const frames = expandFrameRange(converted.startFrame, converted.durationFrames)
              if (frames) item.frames = frames
              else item.framesOmitted = '范围超过 2000 帧；用 startFrame + durationFrames'
            }
            outRanges.push(item)
          } catch (error) { problems.push(String((error && error.message) || error)) }
        }
        const lines = ['scene_time · ' + fps + ' fps' + (limit !== null ? ' · 场景 ' + limit + ' 帧' : '')]
        for (const item of outTimes) lines.push(String(JSON.stringify(item.input)) + ' → f' + item.frame + '（' + formatSeconds(item.sec) + 's）')
        for (const item of outRanges) lines.push(item.id + '：f' + item.startFrame + '–' + (item.endFrameExclusive - 1) + '（' + item.durationFrames + ' 帧）· ' + item.startTimecode + ' → ' + item.endTimecode + (item.inRange === false ? ' · 超界' : ''))
        if (problems.length) lines.push('问题（' + problems.length + '）：' + problems.join('；'))
        return { fps, durationFrames: limit, times: outTimes, ranges: outRanges, problems, text: lines.join('\n') }
      },
    },
    {
      name: 'scene_motion_probe',
      description: '快速确定性验证一个视觉 clip 的动效（只读、不打开 UI、不导出、不改 scene）：给首个/最后可见帧、可见帧数、scale/opacity 极值、末帧状态、采样帧 state/center/bbox。可带 expect 断言 {visibleAt?,invisibleAt?,fullyOutAt?,nonDecreasing?:字段[],minScale?,maxScale?,minOpacity?,maxOpacity?}；只列失败断言。2D 几何按旋转后 AABB，2.5D 按投影四角的 AABB；不判 alpha，不判好不好看。写完 set_clip_motion 后调用它，不合格再改，不要靠截图试。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          clipId: { type: 'string' },
          samples: { type: 'array', items: { type: 'integer' }, maxItems: 32, description: '可选：绝对场景帧，最多 32；默认首/25%/50%/75%/末帧。' },
          expect: {
            type: 'object', additionalProperties: false,
            properties: {
              visibleAt: { type: 'array', items: { type: 'integer' } },
              invisibleAt: { type: 'array', items: { type: 'integer' } },
              fullyOutAt: { type: 'array', items: { type: 'integer' } },
        nonDecreasing: { type: 'array', items: { type: 'string', enum: ['x', 'y', 'scale', 'rotation', 'opacity', 'z', 'rotationX', 'rotationY', 'perspective'] } },
              minScale: { type: 'number' }, maxScale: { type: 'number' },
              minOpacity: { type: 'number' }, maxOpacity: { type: 'number' },
            },
          },
        },
        required: ['taskId', 'clipId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
        const view = sceneTaskView(task, workspaceDir)
        const report = probeClipMotion(view, String(args.clipId), { samples: args.samples, expect: args.expect })
        return { ...report, text: renderProbeReport(report) }
      },
    },
    {
      name: 'scene_status',
      description: '导演台「交付闭环」只读状态（不渲染、不导出、不改 scene）：当前 revision/digest、目标 brief、5 个 gate（有内容/无引用问题/当前 digest 已确认/已导出/已交付对应最新导出）+ 唯一 nextAction（confirm/export/deliver/done 或先修问题）。另有 warnings = 素材引入状态检查（画布不符/越界/缺失/本地改过等；不阻断确认、不计 digest）。不是创意验收：画面和节奏仍需 scene_motion_probe 或人审；不要把未验证当通过。',
      parameters: { type: 'object', additionalProperties: false, properties: { taskId: { type: 'string' } }, required: ['taskId'] },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
        const status = computeSceneStatus(task, workspaceDir)
        return { ...status, text: renderSceneStatus(status) }
      },
    },
    {
      name: 'scene_review',
      description: '导演台全片低成本评审：用导出同款 Pillow 绘制少量采样帧，拼成一张 contact sheet（≤12 帧，默认 0/25/50/75/末帧），附只读 QA 事实（画面/音频覆盖、空帧区间、problems、motion 摘要）。返回 sheetPath，可直接 read_image 看拼图；不需要确认、不编 MP4、不改 scene。新生成图写 tasks/<t>/scene/review/sheet-*.png，同 digest/帧/列/宽度命中缓存。这是模型预审，不是最终验收。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          frames: { type: 'array', items: { type: 'integer' }, maxItems: 12, description: '可选采样帧（0–duration-1），默认 0/25/50/75/末帧。' },
          cols: { type: 'integer', minimum: 1, maximum: 6, description: '拼图列数，默认 min(3,帧数)。' },
          tileWidth: { type: 'integer', minimum: 160, maximum: 960, description: '单格宽，默认 480。' },
          force: { type: 'boolean', description: '忽略缓存重新渲染。' },
        },
        required: ['taskId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
        const result = await runSceneReview({
          workspaceDir, task, cfg: getConfig(), frames: args.frames, cols: args.cols, tileWidth: args.tileWidth, force: args.force === true,
        })
        return { ...result, text: renderSceneReviewText(result) }
      },
    },
    {
      name: 'scene_checkpoint',
      description: '导演台 checkpoint：action:"create" 把当前 scene 的规范化来源（含动作脚本/代码层源文件文本）存为 cp-NNNN，可用于以后 append-only restore；action:"list" 只读列最近 checkpoint。只保存来源文件文本 + 场景定义，不存 motionFrames；不改 scene revision，不确认。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          action: { type: 'string', enum: ['create', 'list'] },
          name: { type: 'string', description: 'create 的可读名字，如 第一幕完成。' },
          note: { type: 'string', description: 'create 的备注。' },
        },
        required: ['taskId', 'action'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
        if (args.action === 'list') {
          const all = listSceneCheckpoints(workspaceDir, task.id)
          const items = all.slice(-30)
          const lines = ['导演台 checkpoints ' + task.id + '：' + all.length + ' 个' + (all.length > 30 ? '（显示最近 30）' : '')]
          for (const item of items) lines.push(renderCheckpointText(item))
          if (!items.length) lines.push('还没有 checkpoint；先 scene_checkpoint({taskId,action:"create"})。')
          return { taskId: task.id, count: all.length, items, text: lines.join('\n') }
        }
        if (args.action !== 'create') throw new Error('scene_checkpoint action 只能是 create 或 list')
        const item = createSceneCheckpoint({ workspaceDir, task, name: args.name, note: args.note, by: 'agent' })
        return { ...item, taskId: task.id, action: 'create', text: '已创建 checkpoint：' + renderCheckpointText(item) + '\nrestore 用 scene_restore({taskId:"' + task.id + '", checkpointId:"' + item.checkpointId + '"})' }
      },
    },
    {
      name: 'scene_restore',
      description: '导演台 append-only restore：从 scene_checkpoint 的 cp-nnnn 还原 scene 定义和动作脚本/代码层源文件，然后生成一个新的 scene revision（不倒退也不重写历史）。restore 前会自动为当前状态新建 pre-restore checkpoint。不能恢复被删资产本身（仍由 asset 版本引用）。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: { taskId: { type: 'string' }, checkpointId: { type: 'string', description: 'cp-nnnn，可先 scene_checkpoint({taskId,action:"list"}) 查。' } },
        required: ['taskId', 'checkpointId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId))
        if (task.deliverableKind !== 'scene') throw new Error('不是导演台场景任务：' + task.id)
        const result = await restoreSceneCheckpoint({ workspaceDir, task, checkpointId: String(args.checkpointId || ''), by: 'agent' })
        const text = '已恢复 checkpoint ' + result.checkpointId + ' → 新 revision ' + result.sceneRevision + '（append-only）'
          + '\n来源 r' + result.restoredFromRevision + ' · digest ' + String(result.restoredDigest || '').slice(0, 23) + '…'
          + '\n当前状态已存为安全 checkpoint ' + result.safetyCheckpointId
          + '\n变动分支：' + (result.branchChangeText || '无内容差异')
          + (result.changedGroups ? '\n变动分组：' + result.changedGroups : '')
          + (result.problemCount ? '\n⚠ ' + result.problemCount + ' 个问题，请检查' : '')
          + '\n提交：' + result.commit
        return { ...result, text }
      },
    },
    {
      name: 'scene_clone',
      description: '从已有导演台 scene task 的当前 scene 完整克隆出一个全新的独立 task：复制 clips / audioClips / codeLayers / actors / actorClips / events / lipTracks / cues / groups，并把 code layer 与 motion 源文件复制到新 task 目录（不共享可变文件）。asset 引用保留 assetId@version，不复制资产；新 task scene revision=0，无确认/导出/交付记录，源 task 不变。默认继承源 canvas/fps/durationFrames/background，可显式覆盖（不自动裁剪已有 clip）。v0 只做整场景克隆；不支持只拷部分 branches、模板继承或模板库。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          fromTaskId: { type: 'string', description: '源导演台 task id，如 t-019。' },
          title: { type: 'string', description: '新 task 标题；省略用「源标题 · 副本」。' },
          durationFrames: { type: 'integer', minimum: 1, maximum: 100000, description: '可选：新 scene 总帧数（默认沿用源）。只改数值，不自动改 clips。' },
          fps: { type: 'integer', minimum: 1, maximum: 120, description: '可选：新 scene fps（默认沿用源）。' },
          background: { type: 'string', description: '可选：transparent 或 #rrggbb（默认沿用源）。' },
        },
        required: ['fromTaskId'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text('已克隆 scene：' + v.fromTaskId + ' → ' + v.taskId + '「' + v.title + '」'
          + '\n源 scene r' + v.fromSceneRevision + ' → 新 scene r' + v.sceneRevision + ' · ' + v.fps + 'fps · ' + v.durationFrames + ' 帧 · ' + String(v.background || '') + ' · ' + (v.canvas ? v.canvas.w + '×' + v.canvas.h : '?')
          + '\n克隆：视觉 ' + v.counts.clips + ' · 音频 ' + v.counts.audioClips + ' · code ' + v.counts.codeLayers + ' · actor ' + v.counts.actors + '/' + v.counts.actorClips + ' · events ' + v.counts.events + ' · lipTracks ' + v.counts.lipTracks + ' · cues ' + v.counts.cues + ' · groups ' + v.counts.groups
          + '\n复制源文件 ' + v.copiedFiles.length + ' 个；源 ' + v.fromTaskId + ' 未改；新 task 无确认/导出/交付状态。'
          + '\n提交：' + (v.commit || '') + '\n下一步：scene_get({taskId:"' + v.taskId + '"}) 看摘要；用 scene_apply 在新 task 上改内容。'),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return cloneSceneTask({
          workspaceDir, fromTaskId: String(args.fromTaskId || ''), title: args.title,
          durationFrames: args.durationFrames, fps: args.fps, background: args.background, by: 'agent',
        })
      },
    },
  ]
}
