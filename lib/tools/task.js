/**
 * task 类工具定义（拆自 index.js，P2）。
 *
 * 每个对象的字段与原来完全一致（name / description / parameters / output / execute），
 * 只是从 apply() 闭包里搬出来；用到的 helper 由 createTaskToolDefs(deps) 注入。
 */
import { acquireLock } from '../core/lock.js'
import { addAssetInput, addInputFromLayer, removeStageResult } from '../core/workspace.js'
import { snapshotRoundInputs } from '../core/round-inputs.js'
import { setTaskCanvas } from '../domain/tasks.js'
import { jobSummary, openJobs } from '../domain/job-ledger.js'
import { taskProgress } from '../domain/progress.js'
import { computeTaskStatus, renderTaskStatus } from '../domain/task-status.js'
import { flowContextForTaskSafe } from '../domain/flows.js'
import { spriteRead, renderSpriteRead } from '../domain/sprite-read.js'
import { runSpriteReview, renderSpriteReviewText } from '../domain/sprite-review.js'
import { layerRead, renderLayerRead } from '../domain/layer-read.js'
import { runLayerReview, renderLayerReviewText } from '../domain/layer-review.js'
import { createJobToolDefs, jobLine } from './job-tools.js'
import { submitSplitJob } from '../domain/split-jobs.js'
import { runSplitTask } from '../domain/split-run.js'
import { ensureJobWorkspace } from '../domain/job-runtime.js'
import { submitCapabilityJob } from '../domain/capability-jobs.js'
import { submitScriptStageJob } from '../domain/stage-jobs.js'
import { ensureWorkbench } from '../core/workspace/workbench.js'
import { spriteFrameHistorySummary, spriteSubject } from '../domain/sprite-deliverable.js'
import { spritePendingEdits as listSpritePendingEdits } from '../domain/sprite-frame-edit.js'
import { spriteSpecOf } from '../core/sprite-assets.js'
import { initialScene } from '../domain/scene-deliverable.js'
import { setAudioKeep } from '../domain/audio-deliverable.js'

export function createTaskToolDefs(deps) {
  const { addInput, addStageResult, adoptResult, auditTask, cleanLayer, commitWorkspace, confirmStack, createTaskWithReference, fs, getConfig, getTask, isConfirmed, listTasks, mergeLayers, name, nextResultId, path, python, removeInput, resolveWorkspace, reviewStale, route, runCapability, runDeliver, runExport, runScriptStage, sessionOf, setKeep, setStageStatus, sha256File, snapshotOriginal, text, trimLayerFile, updateTask } = deps

  return [
      ...createJobToolDefs(deps),

      {
        name: 'task_create',
        description: '在当前工作区里建一个任务。默认 deliverableKind=layer-stack（四段：输入/产出/导出/交付；产出方式可用 task_run(split)、task_import、task_capability）。也可建 deliverableKind=sprite + spriteAssetId 的精灵交付任务，deliverableKind=scene 的导演台场景任务（用 scene_get / scene_apply 编排图片·精灵·音频），或 deliverableKind=audio 的音频任务（通用「轮次 + 多音频」：audio_import 导入已有 wav / audio_run 调 audio-op → audio_get → task_keep → task_confirm/export/deliver；不含 line/take/gap）。给了参考图会复制进工作区 refs/ 并记录 sha256。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string', description: '任务标题。' },
            referenceImage: { type: 'string', description: '参考图的绝对路径（可选）。会被复制进工作区，不引用原路径。' },
            template: { type: 'string', description: '流程模板：direct = 单主体拆层模板（默认）。模板只是阶段骨架，不代表只能拆层；其他生产方式用 task_import / task_capability。' },
        canvas: {
          type: 'object', additionalProperties: false,
          description: '手动画布（可选）：{w,h}。省略时按参考图尺寸；给了参考图也以手动为准。',
          properties: { w: { type: 'integer', description: '宽（16–8192）。' }, h: { type: 'integer', description: '高（16–8192）。' } },
        },
            revision: { type: 'integer', description: '可选乐观锁：清单当前 revision，不匹配则拒绝写入。' },
            deliverableKind: { type: 'string', enum: ['layer-stack', 'sprite', 'scene', 'audio'], description: '交付物类型：默认 layer-stack；sprite 需 spriteAssetId；scene=导演台场景（用 scene_get/scene_apply 编辑）；audio=音频任务（通用轮次 + 多音频，用 audio_import/audio_run 产出、audio_get 读、task_keep 选择）。' },
            spriteAssetId: { type: 'string', description: 'deliverableKind=sprite：资产池里的精灵资产 id，如 as-0001。' },
            sceneFps: { type: 'integer', description: 'deliverableKind=scene：场景帧率，默认 24（1–120）。' },
            sceneDurationFrames: { type: 'integer', description: 'deliverableKind=scene：场景总帧数，默认 120。' },
            sceneBackground: { type: 'string', description: 'deliverableKind=scene：背景色 transparent 或 #rrggbb，默认 transparent。' },
          },
          required: ['title'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(`任务已创建：${v.taskId}「${v.title}」\n工作区 ${v.workspaceDir} · revision=${v.revision}${v.deliverableKind === 'scene' ? '\n导演台场景已建立：用 scene_get / scene_apply 编排素材' : v.deliverableKind === 'audio' ? '\n音频任务已建立：用 audio_import 导入已有 wav，或 audio_run 调已注册 audio-op（轮次 + 多音频；不建句/take 表）' : v.reference ? `\n参考图：${v.reference.path}（sha256 ${v.reference.sha256.slice(0, 12)}…）` : '\n未提供参考图，输入段仍待处理'}${v.commit ? `\n提交：${v.commit}` : ''}`),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const deliverableKind = String(args.deliverableKind || 'layer-stack')
          let spriteAssetId = ''
          let scene = undefined
          if (deliverableKind === 'sprite') {
            if (!args.spriteAssetId) throw new Error('deliverableKind=sprite 需要 spriteAssetId（先用 asset_import_sprite 导入精灵，不要用 referenceImage）')
            if (args.referenceImage) throw new Error('sprite 交付任务不能用 referenceImage；它直接引用 spriteAssetId')
            spriteAssetId = spriteSubject(workspaceDir, String(args.spriteAssetId)).asset.id
          } else if (deliverableKind === 'scene') {
            if (args.referenceImage) throw new Error('scene 任务不用 referenceImage；素材通过 scene_apply 从资产池添加 clip')
            scene = initialScene({ fps: args.sceneFps, durationFrames: args.sceneDurationFrames, background: args.sceneBackground })
          } else if (deliverableKind === 'audio') {
            if (args.referenceImage) throw new Error('audio 任务不用 referenceImage；用 audio_import 导入已有 wav，或 audio_run 调已注册 audio-op')
          } else if (deliverableKind !== 'layer-stack') {
            throw new Error('deliverableKind 只支持 layer-stack / sprite / scene / audio：' + deliverableKind)
          }
          const created = createTaskWithReference(workspaceDir, {
            title: String(args.title),
            referencePath: args.referenceImage ? String(args.referenceImage) : '',
            createdBy: 'agent',
            expectedRevision: args.revision,
            templateId: args.template ? String(args.template) : undefined,
            canvas: args.canvas || null,
            deliverableKind: deliverableKind === 'layer-stack' ? undefined : deliverableKind,
            spriteAssetId: spriteAssetId || undefined,
            scene,
          })
          // 关键动作后自动提交（refs 里的参考图也要进版本）
          const commit = await commitWorkspace(workspaceDir, `task ${created.taskId}: ${created.title}`)
          return {
            workspaceDir,
            taskId: created.taskId,
            title: created.title,
            revision: created.revision,
            reference: created.reference,
            deliverableKind: created.deliverableKind,
            spriteAssetId: created.spriteAssetId,
            ...(scene ? { sceneRevision: 0 } : {}),
            commit: commit.ok ? '已提交' : commit.message,
          }
        },
      },

      {
        name: 'task_list',
        description: '列出当前工作区的任务及四段状态（输入/产出/导出/交付）。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text((v.tasks.length === 0
            ? `工作区 ${v.workspaceDir} 还没有任务`
            : v.tasks.map((task) => `${task.id}「${task.title}」 ${task.stages.map((s) => `${s.id}:${s.status}`).join(' ')}`).join('\n'))
            + ((v.jobs && v.jobs.length) ? '\nopen jobs：\n' + v.jobs.map(jobLine).join('\n') : '')),
        },
        async execute(_args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          return { workspaceDir, ...listTasks(workspaceDir), jobs: openJobs(workspaceDir) }
        },
      },

      {
        name: 'task_get',
        description: '读任务卡片（默认轻量）：summary、next、必要的 deliverable 状态（sprite 的 spriteVersion / spec / pendingCount / frameHistory 变化帧摘要）；不返回完整阶段清单与层明细。要完整四段结果清单传 detail:"work"（可配 positions=true）；要完整+层位置明细传 detail:"full"。sprite 每帧全部 revision 用 sprite_frame_history。统一 gates + 结构化 nextAction 用 task_status（三流同形）。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id，如 t-001。' },
            detail: { type: 'string', enum: ['card', 'work', 'full'], description: 'card（默认）=轻量决策卡；work=完整 task/stages 结果清单；full=work+层位置明细。' },
            positions: { type: 'boolean', description: '兼容旧用法：true 表示要层位置明细（等同 detail:"full"）。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => {
            const stages = v.stageSummary || (v.task && v.task.stages) || []
            const lines = []
            if (v.summary) lines.push(v.summary)
            if (v.task) lines.push(v.task.id + '「' + v.task.title + '」 ' + v.task.status)
            for (const stage of stages) {
              const count = stage.resultCount !== undefined ? Number(stage.resultCount || 0) : (stage.results ? stage.results.length : 0)
              lines.push('  ' + stage.id + ': ' + stage.status + (stage.statusLabel ? ' · ' + stage.statusLabel : '') + (count ? '（' + count + ' 次结果）' : ''))
            }
            if (v.next) lines.push('下一步：' + String(v.next.label || v.next.id || v.next))
            if (v.stale) lines.push('⚠ 评审后被外部修改：' + v.stale.join('；') + '——结论需重新确认')
            if (v.jobs && v.jobs.length) lines.push('open jobs：\n' + v.jobs.map(jobLine).join('\n'))
            if (v.hint) lines.push(v.hint)
            if (v.flows && v.flows.length) for (const flow of v.flows) lines.push('Flow ' + flow.flowId + '「' + flow.title + '」 · ' + flow.nodeState + ' · ' + flow.stateReason)
            if (v.flowContextError) lines.push('⚠ Flow 上下文不可读（不影响任务本身）：' + v.flowContextError)
            return text(lines.join('\n'))
          },
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const flowProbe = flowContextForTaskSafe(workspaceDir, task.id)
          const flowLinks = flowProbe.flows
          // 评审之后层文件被外部编辑器改过 → 标出来，别让智能体以为是评审过的那版
          const stale = []
          for (const stage of task.stages || []) {
            for (const result of stage.results || []) {
              if (stage.id !== 'layers' || task.deliverableKind === 'audio') continue
              const state = reviewStale(workspaceDir, result)
              result.reviewStale = state.stale
              result.reviewStaleFiles = state.changed
              if (state.stale) stale.push(result.id + '：' + state.changed.join(', '))
            }
          }
    const detail = { workspaceDir, task, stale: stale.length > 0 ? stale : null, jobs: openJobs(workspaceDir, { taskId: task.id }), flows: flowLinks, ...(flowProbe.error ? { flowContextError: flowProbe.error } : {}) }
    
          // 摘要：一行说清"现在该不该动手"
          const stageOf = (id) => (task.stages || []).find((stage) => stage.id === id) || { results: [] }
          const rounds = stageOf('layers').results || []
          const keeps = task.keeps || []
          const positionsAdjusted = keeps.filter((item) => {
            const round = rounds.find((row) => row.id === item.resultId)
            const layer = (round && (round.layers || []).find((row) => row.index === item.index)) || null
            const trim = layer && layer.trim
            const box = item.bbox
            return Boolean(box && trim) && (box.x !== trim.x || box.y !== trim.y || box.w !== trim.w || box.h !== trim.h)
          }).length
          const confirmState = isConfirmed(task, workspaceDir)
          if (task.deliverableKind === 'sprite') {
            const subject = spriteSubject(workspaceDir, task.spriteAssetId)
            const pendingEdits = listSpritePendingEdits(workspaceDir, task).map((row) => ({
              frameIndex: row.frameIndex, state: row.state, baseVersion: row.baseVersion,
            }))
            const frameHistory = spriteFrameHistorySummary(task, workspaceDir)
            detail.deliverable = {
              kind: 'sprite', assetId: subject.asset.id,
              spriteVersion: Number(subject.version.version), spriteDigest: String(subject.version.digest || ''),
              spec: spriteSpecOf(subject.version),
              derivedFrom: subject.asset.derivedFrom || null,
              versionRule: 'same-spec-content-only',
              pendingCount: pendingEdits.length, pendingEdits, frameHistory,
            }
          }
          if (task.deliverableKind === 'scene') {
            const sceneState = confirmState.scene || {}
            detail.deliverable = { kind: 'scene', ...sceneState }
          }
          const exportsList = stageOf('export').results || []
          const lastExport = exportsList.length ? exportsList[exportsList.length - 1] : null
          const exportStale = Boolean(lastExport && lastExport.keepsDigest && lastExport.keepsDigest !== confirmState.digest)
          detail.summary = [
            task.id,
            '输入' + (() => { const live = (task.inputs || []).filter((x) => !x.removedAt); return live.length ? live.length + '张' : (task.reference ? '1张' : '无') })(),
            '拆层' + rounds.length + '轮(' + rounds.map((row) => (row.layers || []).length).join('/') + ')',
            '保留' + keeps.length + (positionsAdjusted ? '(位置已调' + positionsAdjusted + ')' : ''),
            '确认' + (confirmState.confirmed ? confirmState.decision.id : '未确认/过期'),
            '导出' + (lastExport ? lastExport.id + (exportStale ? '(过期)' : '') : '无'),
            '交付' + ((stageOf('deliver').results || []).length || '无'),
          ].join(' | ')
          if (task.deliverableKind === 'sprite') {
            const historyWithEdits = Number((detail.deliverable.frameHistory || {}).changedFrameCount || 0)
            detail.summary = [
              task.id,
              '精灵 ' + String(task.spriteAssetId || '?'),
              '规格 ' + (detail.deliverable ? detail.deliverable.spec.canvas.w + '×' + detail.deliverable.spec.canvas.h + ' / ' + detail.deliverable.spec.fps + 'fps / ' + detail.deliverable.spec.frameCount + '帧' : '?'),
              detail.deliverable && detail.deliverable.pendingCount ? '待保存 ' + detail.deliverable.pendingCount + ' 帧' : '待保存无',
              historyWithEdits ? '帧历史 ' + historyWithEdits + ' 帧' : '帧历史无',
              '确认' + (confirmState.confirmed ? confirmState.decision.id : '未确认/过期'),
              '导出' + (lastExport ? lastExport.id + (exportStale ? '(过期)' : '') : '无'),
              '交付' + ((stageOf('deliver').results || []).length || '无'),
            ].join(' | ')
          }
          if (task.deliverableKind === 'scene') {
            const sceneState = confirmState.scene || {}
            detail.summary = [
              task.id,
              '场景 ' + String(sceneState.canvas ? sceneState.canvas.w + '×' + sceneState.canvas.h : '?') + ' / ' + String(sceneState.fps || '?') + 'fps / ' + String(sceneState.durationFrames || '?') + '帧',
              'clip ' + String(sceneState.clipCount || 0) + ' + 音频 ' + String(sceneState.audioClipCount || 0) + (sceneState.codeLayerCount ? ' + 代码层 ' + sceneState.codeLayerCount : '') + (sceneState.actorClipCount ? ' + actor ' + sceneState.actorClipCount : ''),
              sceneState.missingReferenceCount ? '缺失 ' + sceneState.missingReferenceCount : '引用完整',
              '确认' + (confirmState.confirmed ? confirmState.decision.id : '未确认/过期'),
              '导出' + (lastExport ? lastExport.id + (exportStale ? '(过期)' : '') : '无'),
              '交付' + ((stageOf('deliver').results || []).length || '无'),
            ].join(' | ')
          }
          if (task.deliverableKind === 'audio') {
            const audioState = confirmState.audio || {}
            detail.deliverable = { kind: 'audio', ...audioState }
            detail.summary = [
              task.id,
              '音频任务 ' + String(audioState.roundCount || 0) + ' 轮 / ' + String(audioState.audioCount || 0) + ' 条',
              '已选 ' + String(audioState.keptCount || 0) + (audioState.totalKeptDurationMs ? '（' + Math.round(audioState.totalKeptDurationMs / 100) / 10 + 's）' : ''),
              '确认' + (confirmState.confirmed ? confirmState.decision.id : '未确认/过期'),
              '导出' + (lastExport ? lastExport.id + (exportStale ? '(过期)' : '') : '无'),
              '交付' + ((stageOf('deliver').results || []).length || '无'),
            ].join(' | ')
          }
          const level = args.detail === 'work' || args.detail === 'full' ? args.detail : 'card'
          if (level === 'card') {
            const progress = taskProgress(task, confirmState)
            return {
              mode: 'card', workspaceDir,
              task: {
                id: task.id, title: task.title, status: task.status,
                deliverableKind: task.deliverableKind || 'layer-stack',
                ...(task.spriteAssetId ? { spriteAssetId: task.spriteAssetId } : {}),
                ...(task.deliverableKind === 'scene' && confirmState.scene ? { sceneRevision: confirmState.scene.revision } : {}),
              },
              summary: detail.summary,
              next: progress.next || null,
              progress: { stateLabel: progress.stateLabel, doneCount: progress.doneCount, total: progress.total },
              stageSummary: task.deliverableKind === 'scene'
                ? progress.steps.map((step) => ({ id: step.label, status: step.status, statusLabel: step.statusLabel, resultCount: 0 }))
                : (task.stages || []).map((stage) => ({ id: stage.id, status: stage.status, resultCount: (stage.results || []).length })),
              stale: detail.stale,
              jobs: detail.jobs,
              ...(detail.deliverable ? { deliverable: detail.deliverable } : {}),
              flows: flowLinks,
              ...(flowProbe.error ? { flowContextError: flowProbe.error } : {}),
              hint: task.deliverableKind === 'scene'
                ? '统一决策卡：task_status({taskId})；读导演台：scene_get({taskId}) 看 overview；scene_get({taskId, detail:"item", id:"clip-1"}) 看单项。编辑：scene_apply({taskId, ops, expectedSceneRevision}) 批量改；动效断言：scene_motion_probe；离完成差什么看 scene_status({taskId})。确认/导出/交付：task_confirm / task_export / task_deliver'
                : task.deliverableKind === 'audio'
                  ? '统一决策卡：task_status({taskId})；读轮次/多音频：audio_get({taskId}) + detail:"round"/"item"；产出：audio_import（已有 wav）/ audio_run（已注册 audio-op）；选择：task_keep；确认/导出/交付：task_confirm / task_export / task_deliver。只处理轮次+多音频，不要假造 layer/take 字段。'
                  : '统一决策卡：task_status({taskId})；完整阶段/结果/层明细：task_get({taskId, detail:"work"})；某帧全部 revision：sprite_frame_history({taskId,frameIndex})',
            }
          }
          if (level !== 'full' && args.positions !== true) {
            for (const stage of task.stages || []) {
              for (const result of stage.results || []) {
                for (const layer of result.layers || []) { delete layer.trim; delete layer.width; delete layer.height }
              }
            }
            for (const item of (task.keeps || [])) delete item.bbox
          }
          return detail
        },
      },

      {
        name: 'task_status',
        description: '三流统一决策卡（只读，5.40.75）：图层 / 精灵 / 导演台返回同一结构：当前 digest、completion gates、checks（label/ok/detail）、唯一 nextAction{tool,args,why} 与少量 facts。scene 委托 scene_status（含分组验收）；layer-stack/sprite 用 taskProgress 的 gates 并映射到 task_confirm/task_export/task_deliver 等。默认先读这个；结构细节再用 task_get / scene_get。只是交付闭环，不是创意验收。',
        parameters: { type: 'object', additionalProperties: false, properties: { taskId: { type: 'string', description: '任务 id，如 t-013。' } }, required: ['taskId'] },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text || renderTaskStatus(v)) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const status = computeTaskStatus(getTask(workspaceDir, String(args.taskId || '')), workspaceDir)
          const flowProbe = flowContextForTaskSafe(workspaceDir, status.taskId)
          const flows = flowProbe.flows
          const lines = [renderTaskStatus(status)]
          for (const flow of flows) lines.push('Flow ' + flow.flowId + '「' + flow.title + '」 · ' + flow.nodeState + ' · ' + flow.stateReason)
          if (flowProbe.error) lines.push('⚠ Flow 上下文不可读（不影响任务本身）：' + flowProbe.error)
          return { ...status, flows, ...(flowProbe.error ? { flowContextError: flowProbe.error } : {}), text: lines.join('\n') }
        },
      },

      {
        name: 'sprite_get',
        description: '精灵流中层读面（只读）：默认 overview 给规格/版本/digest、缺失/dirty/待保存/变化帧计数与变化区间预览；detail:"list" + kind:"ranges"（默认，连续变化帧区间）或 kind:"frames"（分页逐帧摘要，offset/limit 1–50）下钻；detail:"item" + frameIndex 看单帧 size/exists/dirty/sha/revision/pending。不改帧，不写版本。完整 revision 用 sprite_frame_history。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            taskId: { type: 'string' },
            detail: { type: 'string', enum: ['overview', 'list', 'item'], description: '默认 overview。' },
            kind: { type: 'string', enum: ['ranges', 'frames'], description: 'detail:list 用；ranges 默认，frames 分页。' },
            offset: { type: 'integer', minimum: 0, description: 'list 的起始偏移，默认 0。' },
            limit: { type: 'integer', minimum: 1, maximum: 50, description: 'list 页大，默认 12，最大 50。' },
            frameIndex: { type: 'integer', minimum: 0, description: 'detail:item 的单帧号（0 起）。' },
          },
          required: ['taskId'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(renderSpriteRead(v)) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          return spriteRead(getTask(workspaceDir, String(args.taskId || '')), workspaceDir, args)
        },
      },

      {
        name: 'sprite_review',
        description: '精灵低成本评审（只读、不改帧、不写版本）：用 Pillow 生成 contact sheet（≤12 采样帧；默认 0/25/50/75/末帧 + 变化/待保存帧；可选 frames/cols/tileWidth）并返回结构事实：唯一帧/变化帧/待保存/缺失/空帧、alpha 覆盖率、bbox 波动、首尾接缝差值。写 tasks/<t>/sprite/review/sheet-*.png，同 digest/采样/列/宽度缓存。结果是事实不是审美通过，需结合图/skill/人判。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            taskId: { type: 'string' },
            frames: { type: 'array', items: { type: 'integer' }, maxItems: 12, description: '可选采样帧号（0–frameCount-1）；默认含 0/25/50/75/末帧+变化/待保存帧。' },
            cols: { type: 'integer', minimum: 1, maximum: 6, description: '拼图列数，默认 min(4,帧数)。' },
            tileWidth: { type: 'integer', minimum: 16, maximum: 960, description: '单格宽，默认原 canvas 宽（1× 实尺寸，封顶 960）。' },
            force: { type: 'boolean', description: '忽略缓存重新渲染。' },
          },
          required: ['taskId'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId || ''))
          if (task.deliverableKind !== 'sprite') throw new Error('不是精灵交付任务：' + task.id)
          const result = await runSpriteReview({ workspaceDir, task, cfg: getConfig(), frames: args.frames, cols: args.cols, tileWidth: args.tileWidth, force: args.force === true })
          return { ...result, text: renderSpriteReviewText(result) }
        },
      },

      {
        name: 'layer_get',
        description: '图层流轮次读面（只读）：默认 outline 给轮次骨架（最近12轮 id/kind/层数/kept数）+ keeps；detail:"round" + resultId? 看单轮 layer 摘要（存在/sha/尺寸/kept）；detail:"item" + resultId? + index 看单层；detail:"diff" + from?/to?（默认前一轮→最新）看 added/removed/changed/unchanged。细节仍可 task_get detail:work/full。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            taskId: { type: 'string' },
            detail: { type: 'string', enum: ['outline', 'round', 'item', 'diff'], description: '默认 outline。' },
            resultId: { type: 'string', description: 'round/item 指定轮次；省略用最新轮。' },
            index: { type: 'integer', minimum: 0, description: 'detail:item 的层号。' },
            from: { type: 'string', description: 'diff 基准 resultId；省略则用 to 的上一轮。' },
            to: { type: 'string', description: 'diff 目标 resultId；省略用最新轮。' },
          },
          required: ['taskId'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(renderLayerRead(v)) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          return layerRead(getTask(workspaceDir, String(args.taskId || '')), workspaceDir, args)
        },
      },

      {
        name: 'layer_review',
        description: '图层轮次低成本评审（只读、不改 keeps/版本）：选 resultId（默认最新轮）生成 checker 底 layer contact sheet（最多24层，可选 indexes/cols/tileWidth/force）并返回结构事实：层数/可读/缺失/空层/kept/alpha覆盖/bytes + task_audit 偏移摘要。写 tasks/<t>/layers/review/sheet-*，同 digest/层 sha/列/宽缓存。事实不是审美通过。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            taskId: { type: 'string' },
            resultId: { type: 'string', description: '要评审的 layers 轮次；省略用最新轮。' },
            indexes: { type: 'array', items: { type: 'integer' }, maxItems: 24, description: '可选要评审的层号（≤24）；省略则默认整轮，轮次 >24 层时必须指定。' },
            cols: { type: 'integer', minimum: 1, maximum: 6, description: '拼图列数，默认 min(3,层数)。' },
            tileWidth: { type: 'integer', minimum: 64, maximum: 960, description: '单格边长（px），默认 240。' },
            force: { type: 'boolean', description: '忽略缓存重新渲染。' },
          },
          required: ['taskId'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId || ''))
          if (String(task.deliverableKind || 'layer-stack') !== 'layer-stack') throw new Error('不是图层交付任务：' + task.id)
          const result = await runLayerReview({ workspaceDir, task, cfg: getConfig(), resultId: args.resultId, indexes: args.indexes, cols: args.cols, tileWidth: args.tileWidth, force: args.force === true })
          return { ...result, text: renderLayerReviewText(result) }
        },
      },

      {
        name: 'task_brief',
        description: '写任务的「预期目标 / 验收标准」——这一轮要产出什么、用户按什么判断满意。面板会显示在产出段。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            brief: { type: 'string', description: '预期目标，越具体越好（如"拆出背景/角色/道具三层，角色边缘无白边"）。' },
            revision: { type: 'integer', description: '可选乐观锁：清单当前 revision。' },
          },
          required: ['taskId', 'brief'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.taskId + ' 的预期目标已写入（' + String(v.brief || '').length + ' 字；不重印全文）' + (v.commit ? '\n提交：' + v.commit : '')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir, manifest } = resolveWorkspace(sessionId)
          const taskId = String(args.taskId)
          const brief = String(args.brief || '')
          const updated = updateTask(workspaceDir, taskId, { brief }, args.revision ?? manifest.revision)
          const commit = await commitWorkspace(workspaceDir, `brief ${taskId}: ${brief.slice(0, 40)}`)
          return {
            taskId,
            brief: (updated && updated.task && typeof updated.task.brief === 'string') ? updated.task.brief : brief,
            commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
          }
        },
      },

      {
        name: 'task_adopt',
        description: '标记采用哪一轮 layers 结果作为后续生产输入（例如重拆/重生成时指定某轮）；resultId 传空串表示取消采用。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            resultId: { type: 'string', description: '结果 id，如 sr-0008；空串取消。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.taskId + ' 采用情况：' + (Object.keys(v.adopted).length ? Object.entries(v.adopted).map(([k, val]) => k + '=' + val).join('、') : '（未采用）')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const adopted = adoptResult(workspaceDir, String(args.taskId), 'layers', String(args.resultId || ''))
          const commit = await commitWorkspace(workspaceDir, 'adopt ' + String(args.taskId) + ' ' + 'layers' + ' ' + String(args.resultId || '(none)'))
          return { taskId: String(args.taskId), adopted, commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || '') }
        },
      },

      {
        name: 'task_unlist',
        description: '【内部维护】把某一轮结果从任务清单中移除（磁盘文件保留，git 历史可找回）。正常四段流程不需要；仅在轮次错误/多余、需要清理时使用。',
        parameters: {
            type: 'object',
            additionalProperties: false,
            properties: {
                taskId: { type: 'string', description: '任务 id。' },
                stage: { type: 'string', enum: ['layers', 'export'], description: '要清理的阶段（目前只支持 layers/export）。' },
                resultId: { type: 'string', description: '要移除的结果 id，如 sr-0008。' },
            },
            required: ['taskId', 'stage', 'resultId'],
        },
        output: {
            schema: { type: 'object', additionalProperties: true, properties: {} },
            render: (_a, v) => text('已从 ' + v.stage + ' 移出 ' + v.resultId + '（磁盘文件保留；' + v.before + ' → ' + v.after + ' 轮）'),
        },
        async execute(args, exec) {
            const sessionId = sessionOf(exec)
            const { workspaceDir } = resolveWorkspace(sessionId)
            const taskId = String(args.taskId)
            const stageId = String(args.stage)
            const resultId = String(args.resultId)
            const task = getTask(workspaceDir, taskId)
            const stage = (task.stages || []).find((item) => item.id === stageId)
            if (!stage) throw new Error('任务 ' + taskId + ' 没有这一段：' + stageId)
            const before = (stage.results || []).length
            if (!(stage.results || []).some((item) => item.id === resultId)) throw new Error(stageId + ' 段没有这个结果：' + resultId)
            const result = removeStageResult(workspaceDir, taskId, stageId, resultId)
            const commit = await commitWorkspace(workspaceDir, 'unlist ' + taskId + ' ' + stageId + ' ' + resultId)
            return {
                taskId, stage: stageId, resultId,
                before, after: before - 1,
                revision: result.revision,
                commit: commit.ok ? '已提交 ' + String(commit.hash || '') : String(commit.message || ''),
            }
        },
    },

    {
        name: 'task_audit',
        description: '偏移检查：把"产物是否偏移"的事实聚合成一份清单（内容 sha / 位置 bbox / 数量 / 顺序 / 血缘（导出是否过期）/ 文件缺失）。只给事实与建议，不做判断——由人或智能体决定怎么处理。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: { taskId: { type: 'string', description: '任务 id。' } },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.summary + (v.items.length
            ? '\n' + v.items.map((item) => '  [' + item.level + '] ' + item.type + ' · ' + item.object + '：' + item.actual + '（' + item.hint + '）').join('\n')
            : '')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          return auditTask({ workspaceDir, task })
        },
      },

      {
        name: 'task_input',
        description: '任务的输入池（多张素材）：add 加一个资产引用（assetId + 可选 version，pin 版本）、list 列出、remove 标记移除（文件保留）。推荐 assetId；path 是兼容入口（先导入资产池再引用）；from={taskId,resultId,index} 会把另一个任务的层登记为资产并引用（不带 bbox）。同内容默认复用已有输入。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', enum: ['add', 'list', 'remove'], description: 'add / list / remove。' },
            taskId: { type: 'string', description: '任务 id。' },
            assetId: { type: 'string', description: 'add：资产 id（推荐，引用资产池版本）；与 path/from 三选一。' },
            version: { type: 'integer', description: 'add：资产版本；省略用当前版本。' },
            path: { type: 'string', description: 'add：图片绝对路径（兼容入口，会先导入资产池再引用）。' },
            from: { type: 'object', additionalProperties: false, description: 'add：跨任务复制层；与 path 二选一。', properties: { taskId: { type: 'string' }, resultId: { type: 'string' }, index: { type: 'integer' } }, required: ['taskId', 'resultId', 'index'] },
            allowDuplicate: { type: 'boolean', description: 'add：同 sha256 也新建一份（默认 false，复用已有）。' },
            role: { type: 'string', description: 'add：用途标签（ref/style/mask/prop），默认 ref——只是标签，不决定拆哪张。' },
            name: { type: 'string', description: 'add：展示名，默认文件名。' },
            inputId: { type: 'string', description: 'remove：要移除的输入 id。' },
          },
          required: ['action', 'taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text('输入池（' + v.inputs.length + '）：' + (v.inputs.map((item) => item.id + '[' + item.role + ']' + (item.removedAt ? '(已移除)' : '') + (item.supersededBy ? '(已替换)' : '')).join('、') || '（空）')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const taskId = String(args.taskId)
          if (args.action === 'add') {
            const opts = { role: String(args.role || 'ref'), name: String(args.name || ''), createdBy: 'agent', allowDuplicate: args.allowDuplicate === true }
            const added = args.assetId
              ? addAssetInput(workspaceDir, taskId, String(args.assetId), { ...opts, version: args.version })
              : (args.from ? addInputFromLayer(workspaceDir, taskId, args.from, opts) : addInput(workspaceDir, taskId, String(args.path || ''), opts))
            const commit = added.created ? await commitWorkspace(workspaceDir, 'input add ' + taskId + ' ' + added.input.id) : { ok: true, message: '已有同文件，复用' }
            return { taskId, inputs: added.inputs, input: added.input, created: added.created, duplicate: added.duplicate === true, commit: commit.ok ? (commit.message || '已提交') : commit.message }
          }
          if (args.action === 'remove') {
            const removed = removeInput(workspaceDir, taskId, String(args.inputId || ''))
            const commit = await commitWorkspace(workspaceDir, 'input remove ' + taskId + ' ' + String(args.inputId || ''))
            return { taskId, inputs: removed.inputs, commit: commit.ok ? '已提交' : commit.message }
          }
          const task = getTask(workspaceDir, taskId)
          return { taskId, inputs: (task.inputs || []).slice() }
        },
      },

      {
        name: 'task_run',
        description: '只跑 split 原子能力：把输入池的一张图拆成多层，产物写进 tasks/<任务>/layers/<结果id>/ 并记一条轮次。长时运行建议传 async:true：只入队并返回 jobId，之后用 task_job 查询/等待；默认同步。一次 768² 约 3 分钟、1024² 约 8 分钟。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id，如 t-001。' },
            inputId: { type: 'string', description: '用输入池里的哪张图（in-1/in-2…）；省略用最近添加的一张。' },
            layers: { type: 'integer', description: '层数上限（含底板层），4-6 更容易拆出零件。默认取配置值。' },
            steps: { type: 'integer', description: '采样步数，12 草稿 / 16-20 定稿。默认取配置值。' },
            max_side: { type: 'integer', description: '长边像素上限，1024 质量最好、768 约快 2.6 倍。默认取配置值。' },
            seed: { type: 'integer', description: '固定种子以便复现。' },
            prompt: { type: 'string', description: '点名要拆成哪几块，如"背景、木质底座、铜喇叭、唱片"。' },
            async: { type: 'boolean', description: 'true 时只创建 job 并返回 jobId；默认 false 同步执行。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.async && v.jobId
            ? '已提交拆层 job：' + v.jobId + '（' + String((v.job && v.job.status) || 'queued') + '）\n下一步：task_job action=wait jobId=' + v.jobId + '（或 status/list）'
            : `拆层完成：${v.taskId} / ${v.resultId}\n目录：${v.dir}\n${v.layerCount} 层 · ${Math.round(v.elapsedMs / 1000)}s · 还原误差 ${v.reconstruction?.mean_abs_diff ?? '?'}\n产物：${v.artifactCount} 个文件（${Math.round(v.bytes / 1024)} KB）${v.commit ? `\n提交：${v.commit}` : ''}\n下一步：task_keep 保留层 → task_confirm 确认层栈`),
        },
        timeoutMs: 45 * 60 * 1000,
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          if (args.async === true) {
            const job = submitSplitJob({ workspaceDir, taskId: String(args.taskId), inputId: args.inputId || '', args, by: 'agent', sessionId })
            ensureJobWorkspace(workspaceDir)
            return { taskId: job.taskId, async: true, jobId: job.id, job: jobSummary(job) }
          }
          return runSplitTask({ workspaceDir, taskId: String(args.taskId), inputId: args.inputId || '', args, signal: exec.signal || null })
        },
      },

      {
        name: 'task_canvas',
        description: '调整任务画布尺寸：只改画布，不改层/位置/资产；旧确认与旧导出会失效，需要重新确认、导出、交付；阶段运行中禁止。画布由新建时初值改为可调整。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            canvas: {
              type: 'object', additionalProperties: false,
              properties: { w: { type: 'integer', description: '宽（16–8192）。' }, h: { type: 'integer', description: '高（16–8192）。' } },
              required: ['w', 'h'],
            },
          },
          required: ['taskId', 'canvas'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.changed ? '画布已改为 ' + v.canvas.w + '×' + v.canvas.h + '；旧确认/导出已失效' : '画布未变化：' + v.canvas.w + '×' + v.canvas.h) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const outcome = setTaskCanvas({ workspaceDir, task, canvas: args.canvas })
          const commit = outcome.changed ? await commitWorkspace(workspaceDir, 'canvas ' + task.id + ' ' + outcome.canvas.w + 'x' + outcome.canvas.h) : { ok: true, message: '未变化' }
          return { taskId: task.id, changed: outcome.changed, canvas: outcome.canvas, canvasChangedAt: outcome.canvasChangedAt, commit: commit.ok ? (commit.message || '已提交') : commit.message }
        },
      },

      {
        name: 'task_archive',
        description: '归档/恢复任务：归档后默认从活动任务视图隐藏，资产与文件保留；归档时建议写 reason。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            archived: { type: 'boolean', description: 'true 归档（默认），false 恢复。' },
            reason: { type: 'string', description: '归档原因（写入 archivedReason，便于日后恢复时判断）' },
          },
          required: ['taskId'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.archived ? '任务已归档：' + v.taskId : '任务已恢复：' + v.taskId) },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const taskId = String(args.taskId)
          const archived = args.archived !== false
          updateTask(workspaceDir, taskId, { archivedAt: archived ? new Date().toISOString() : null, archivedBy: archived ? 'agent' : '', archivedReason: archived ? String(args.reason || '') : '' })
          const commit = await commitWorkspace(workspaceDir, (archived ? 'task archive ' : 'task restore ') + taskId)
          return { taskId, archived, commit: commit.ok ? (commit.message || '已提交') : commit.message }
        },
      },

      {
        name: 'task_keep',
        description: '把某轮的某一层加入/移出「保留清单」（keeps，可跨轮，导出按它来）。AI 可代选，但确认 note 要写依据；人也能在面板勾选。**音频任务**也用这个工具：resultId + index 是 audio_get 返回的音频项；keeps 是最终保留对象，未选候选不参与 digest。位置规则（bbox/居中）只对图层生效。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            resultId: { type: 'string', description: '哪一轮，如 sr-0006。' },
            index: { type: 'integer', description: '层号。' },
            on: { type: 'boolean', description: 'true 保留，false 移除；省略则切换。' },
            name: { type: 'string', description: '保留时给这一层起个场景里的名字（不参与确认 digest）。' },
            group: { type: 'string', description: '保留时给这一组分（bg/mid/prop/light/fx）。' },
          },
          required: ['taskId', 'resultId', 'index'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => v.kind === 'audio'
            ? text((v.on ? '已保留音频 ' : '已移除音频 ') + v.resultId + ' #' + v.index
              + '\n当前保留 ' + v.keeps.length + ' 项：' + (v.keeps.map((item) => item.resultId + '#' + item.index).join('、') || '（空）'))
            : text((v.on ? '已保留 ' : '已移除 ') + v.resultId + ' 的第 ' + v.index + ' 层'
              + (v.on && v.bbox ? '\n位置：(' + v.bbox.x + ',' + v.bbox.y + ') ' + v.bbox.w + '×' + v.bbox.h + '（默认取该层原位）' : '')
              + (v.on ? '' : '\n位置已随移出清除；再保留会回到该层原位')
              + '\n当前保留 ' + v.keeps.length + ' 项：' + (v.keeps.map((item) => item.resultId + '#' + item.index).join('、') || '（空）')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          if (task.deliverableKind === 'audio') {
            const outcome = setAudioKeep({
              workspaceDir, task, resultId: String(args.resultId), index: Number(args.index),
              on: args.on === undefined ? undefined : args.on === true, by: 'agent',
            })
            return { taskId: task.id, kind: 'audio', resultId: outcome.resultId, index: outcome.index, on: outcome.on, bbox: null, keeps: outcome.keeps }
          }
          const outcome = setKeep({
            workspaceDir, task, resultId: args.resultId,
            index: Number(args.index), on: args.on === undefined ? undefined : args.on === true, by: 'agent',
            name: String(args.name || ''), group: String(args.group || ''),
          })
          const mine = outcome.keeps.find((item) => item.resultId === outcome.resultId && Number(item.index) === Number(outcome.index)) || null
          return {
            taskId: task.id, resultId: outcome.resultId, index: outcome.index, on: outcome.on,
            bbox: mine ? mine.bbox || null : null,
            keeps: outcome.keeps,
          }
        },
      },

      {
        name: 'task_capability',
        description: '跑一个工作区注册的原子能力，产出一个新轮次（kind:derive，op=能力名）。能力不限于拆层：生图/多图参考/合成/放大/clean 都走这里；调用前先 task_context 看 capabilities[].paramsHint。v1 只支持产物为图层的能力。长时任务可传 async:true，返回 jobId 后用 task_job 查询；默认同步。脚本 ABI：--in <源层> --out <目录> --params <json>，末行输出 { ok, outputs: [{ path, placement?: {x,y} }] }（placement 只定位置，宽高恒取真图尺寸）。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            capability: { type: 'string', description: '注册的能力名（如 qwen-gen / compose-stand / upscale）；先看 paramsHint。' },
            resultId: { type: 'string', description: '源层所在轮次。' },
            index: { type: 'integer', description: '源层层号。' },
            params: { type: 'object', description: '透传给脚本的参数（原样 JSON）。' },
            async: { type: 'boolean', description: 'true 时只创建 job 并返回 jobId；默认 false 同步执行。' },
          },
          required: ['taskId', 'capability', 'resultId', 'index'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.async && v.jobId
            ? '已提交能力 job：' + v.jobId + '（' + String((v.job && v.job.status) || 'queued') + '）\n下一步：task_job action=wait jobId=' + v.jobId
            : '新轮次 ' + v.resultId + ' · ' + (v.layers || []).length + ' 项'),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          if (args.async === true) {
            const job = submitCapabilityJob({
              workspaceDir, taskId: String(args.taskId), capability: String(args.capability || ''),
              resultId: String(args.resultId || ''), index: Number(args.index), params: args.params || {},
              by: 'agent', sessionId,
            })
            ensureJobWorkspace(workspaceDir)
            return { taskId: job.taskId, async: true, jobId: job.id, job: jobSummary(job) }
          }
          const task = getTask(workspaceDir, String(args.taskId))
          return runCapability({
            workspaceDir, task,
            capability: String(args.capability || ''),
            resultId: String(args.resultId || ''),
            index: Number(args.index),
            params: args.params || {},
          })
        },
      },

      {
        name: 'task_derive',
        description: '对某一层做再生成（当前支持 op=clean：用该层自身 alpha 当 mask，生成不含主体的干净底），产出新轮次（kind:derive），不自动进层栈。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            resultId: { type: 'string', description: '源层所在轮次，如 sr-0001。' },
            index: { type: 'integer', description: '源层层号。' },
            op: { type: 'string', enum: ['clean'], description: '操作类型，当前只有 clean。' },
            prompt: { type: 'string', description: '给脚本的提示词（如"干净室内背景，无角色"）。' },
            seed: { type: 'integer', description: '固定种子便于复现。' },
            name: { type: 'string', description: '这一层的别名（省略则继承源层）。' },
            group: { type: 'string', description: '分组标签（bg/mid/prop/light/fx；省略则继承源层）。' },
            script: { type: 'string', description: '脚本绝对路径；省略用配置 layerOpScript，再省略用内置 stub。' },
          },
          required: ['taskId', 'resultId', 'index'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text('已生成 ' + v.resultId + '（clean ← ' + v.sources[0].resultId + '#' + v.sources[0].index + '）\n下一步：task_keep 把它加进层栈' + (v.commit ? '\n提交：' + v.commit : '')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const op = String(args.op || 'clean')
          if (op !== 'clean') throw new Error('暂不支持 op=' + op)
          return await cleanLayer({
            workspaceDir, task, resultId: args.resultId, index: Number(args.index),
            prompt: String(args.prompt || ''), seed: args.seed, script: String(args.script || ''), cfg: getConfig(),
            name: String(args.name || ''), group: String(args.group || ''),
          })
        },
      },

      {
        name: 'task_confirm',
        description: '确认当前交付物（默认层栈；sprite 确认当前精灵版本并标 approved；scene 确认当前场景快照 digest；audio 确认 kept 音频的 sha+顺序 digest）。AI 可自主执行，但 note 必须写清依据；写 decisions 记录（digest + 备注 + 谁/何时）。导出前置会认它；内容或版本一变，旧确认自动过期。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            note: { type: 'string', description: '为什么确认这版（可选）。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => {
            const decision = v.decision || {}
            const subject = decision.kind === 'scene'
              ? String(((decision.scene || {}).clips || []).length) + ' 视觉 clip + ' + String(((decision.scene || {}).audioClips || []).length) + ' 音频 clip'
              : decision.kind === 'sprite'
              ? '精灵 v' + String((decision.sprite && decision.sprite.version) || '?') + '（' + String((decision.sprite && decision.sprite.frames) || 0) + ' 帧）'
              : decision.kind === 'audio'
              ? '音频 ' + String((decision.audio && decision.audio.keptCount) || 0) + ' 条'
              : (decision.stack || []).length + ' 层'
            return text('已确认 ' + decision.id + '（' + subject + '）' + ((v.assets && v.assets.length) ? '\n自动入库：' + v.assets.map((asset) => asset.id).join(', ') : '') + '\ndigest：' + String(decision.digest || '').slice(0, 24) + '…' + (decision.note ? '\n备注已记录（' + String(decision.note).length + ' 字）' : '') + (v.commit ? '\n提交：' + v.commit : ''))
          },
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const outcome = await confirmStack({ workspaceDir, task, note: String(args.note || ''), by: 'agent' })
          return { taskId: task.id, decision: outcome.decision, commit: outcome.commit, assets: outcome.assets || [], warnings: outcome.warnings || [] }
        },
      },

      {
        name: 'task_stage_run',
        description: '跑一个「脚本阶段」（模板里 kind=script 的阶段）：插件准备输入/输出目录，脚本自己算，末行返回 JSON。blocked=true 时该段记 needs-fix；模板里 blocking:true 的段未通过会阻塞导出。长时任务可传 async:true，返回 jobId 后用 task_job 查询；默认同步。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            stageId: { type: 'string', description: '阶段 id（模板里那个，如 qa）。' },
            async: { type: 'boolean', description: 'true 时只创建 job 并返回 jobId；默认 false 同步执行。' },
          },
          required: ['taskId', 'stageId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.async && v.jobId
            ? '已提交脚本阶段 job：' + v.jobId + '（' + String((v.job && v.job.status) || 'queued') + '）\n下一步：task_job action=wait jobId=' + v.jobId
            : (v.blocked ? '未通过：' : '已通过：') + v.stageId + ' / ' + v.resultId
              + (v.blocked && v.blockReason ? '\n原因：' + v.blockReason : '')
              + (v.outputs && v.outputs.length ? '\n产物：' + v.outputs.length + ' 个' : '')
              + (v.commit ? '\n提交：' + v.commit : '')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          if (args.async === true) {
            const job = submitScriptStageJob({ workspaceDir, taskId: String(args.taskId), stageId: String(args.stageId), by: 'agent', sessionId })
            ensureJobWorkspace(workspaceDir)
            return { taskId: job.taskId, async: true, jobId: job.id, job: jobSummary(job) }
          }
          const task = getTask(workspaceDir, String(args.taskId))
          return await runScriptStage({ workspaceDir, task, stageId: String(args.stageId), cfg: getConfig() })
        },
      },

      {
        name: 'task_merge',
        description: '把若干层按给定顺序（自底向上）合并成一个新轮次（kind:derive / op:merge），不自动进层栈。可跨轮合并。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            layers: {
              type: 'array',
              description: '要合并的层，顺序即自底向上（先底后顶）。',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  resultId: { type: 'string', description: '哪一轮，如 sr-0001。' },
                  index: { type: 'integer', description: '层号。' },
                },
                required: ['resultId', 'index'],
              },
            },
            name: { type: 'string', description: '这一层的别名（merge 默认留空：来源不唯一）。' },
            group: { type: 'string', description: '分组标签（bg/mid/prop/light/fx）。' },
            flatten: { type: 'boolean', description: 'true = 拍平到白底并丢弃 alpha；默认保留 alpha。' },
          },
          required: ['taskId', 'layers'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text('已合并 → ' + v.resultId + '（' + v.label + '）\n来源：' + v.sources.map((row) => row.resultId + '#' + row.index).join(' + ') + '\n下一步：task_keep 把它加进层栈' + (v.commit ? '\n提交：' + v.commit : '')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          return await mergeLayers({
            workspaceDir, task, cfg: getConfig(),
            layers: args.layers || [], name: String(args.name || ''), group: String(args.group || ''), flatten: args.flatten === true,
          })
        },
      },

      {
        name: 'task_export',
        description: '默认导出层栈素材包；deliverableKind=sprite 时走已注册 sprite-export 能力；deliverableKind=scene 时把已确认场景渲染为 final.mp4（H.264/AAC）+ audio.wav（PCM16/48k 立体声）+ scene.json + manifest.json；deliverableKind=audio 时把 kept 音频导出成 bundle + manifest.json，并把导出文件登记为 audio asset（供 scene add_clip）。导出落盘并记 export 阶段结果，之后可 task_deliver。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            formats: { type: 'string', description: 'png / atlas / both；省略用配置默认。' },
            name: { type: 'string', description: '素材包目录名，省略为 export。' },
            resultId: { type: 'string', description: '已弃用：四段流程下没有保留清单会直接报错（先 task_keep + task_confirm）；保留该参数只为兼容旧调用。' },
            capability: { type: 'string', description: 'sprite 任务：已注册的 sprite-export 能力名（如 sprite-sheet）。' },
            params: { type: 'object', description: 'sprite 任务：传给 sprite-export 能力的参数。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.kind === 'scene-export'
            ? '场景导出完成：' + v.taskId + ' / ' + v.exportId
              + '\n视频：' + (v.video ? v.video.width + '×' + v.video.height + ' · ' + v.video.fps + 'fps · ' + v.video.frameCount + ' 帧 · ' + v.video.codec + '/' + v.video.audioCodec : 'final.mp4')
              + '\n音频：audio.wav · ' + (v.audio ? v.audio.sampleRate + 'Hz · ' + v.audio.channels + 'ch · ' + v.audio.durationMs + 'ms' : '')
              + '\n文件：' + v.fileCount + ' 个（' + Math.round(v.bytes / 1024 * 10) / 10 + ' KB）\n目录：' + v.dir + '\n提交：' + v.commit
            : v.kind === 'sprite-export'
            ? '精灵导出完成：' + v.taskId + ' / ' + v.exportId + '（sprite-export ' + v.spriteExportId + '）\n能力：' + v.capability + ' · 资产 ' + v.assetId + ' v' + v.assetVersion + '\n文件：' + v.fileCount + ' 个（' + Math.round(v.bytes / 1024) + ' KB）\n目录：' + v.dir + '\n提交：' + v.commit
            : v.kind === 'audio-export'
            ? '音频导出完成：' + v.taskId + ' / ' + v.exportId
              + '\n音频：' + String(v.audioCount || 0) + ' 条 · ' + String(v.totalDurationMs || 0) + 'ms'
              + '\n资产：' + ((v.audioAssets || []).map((asset) => asset.assetId + '@v' + asset.version).join(', ') || '无')
              + '\n文件：' + v.fileCount + ' 个（' + Math.round(v.bytes / 1024 * 10) / 10 + ' KB）\n目录：' + v.dir + '\n提交：' + v.commit
            : '导出完成：' + v.taskId + ' / ' + v.exportId + '\n' +
              '来源：' + v.sources.map((item) => item.resultId + '#' + item.indices.join(',')).join(' + ') + '\n' +
              '文件：' + v.fileCount + ' 个（' + Math.round(v.bytes / 1024) + ' KB）\n目录：' + v.dir + '\n提交：' + v.commit),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const result = await runExport({
            workspaceDir,
            task,
            cfg: getConfig(),
            formats: String(args.formats || ''),
            name: String(args.name || ''),
            resultId: String(args.resultId || ''),
            capability: String(args.capability || ''),
            params: args.params && typeof args.params === 'object' ? args.params : {},
          })
          const bytes = (result.files || []).reduce((sum, item) => sum + (item.bytes || 0), 0)
          return { taskId: task.id, ...result, bytes }
        },
      },

      {
        name: 'task_deliver',
        description: '交付：把最新导出包登记成一份可追溯的交付单（tasks/<任务>/deliver/<id>/deliver.json，含每个文件 sha256、确认记录、交付人与时间），并把「交付」段标为完成。层栈任务对应 layer-stack；sprite 任务对应精灵版本；scene 任务对应场景快照；audio 任务对应 kept 音频导出。前置：导出已存在、当前交付物已确认、所选导出包未过期；否则拒绝并要求重新确认/导出。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            taskId: { type: 'string', description: '任务 id。' },
            note: { type: 'string', description: '交付备注（给下游的一句话）。' },
            exportId: { type: 'string', description: '要交付哪一份导出（如 sr-0008）；省略用最新一份。' },
          },
          required: ['taskId'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text('已交付：' + v.taskId + ' / ' + v.id + '\n引用导出：' + v.exportId + '\n文件：' + v.fileCount + ' 个（' + Math.round(v.bytes / 1024) + ' KB）\n交付单：' + v.dir + '/deliver.json\n提交：' + v.commit),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const task = getTask(workspaceDir, String(args.taskId))
          const result = await runDeliver({ workspaceDir, task, note: String(args.note || ''), by: 'agent', exportId: String(args.exportId || '') })
          return { taskId: task.id, ...result }
        },
      },
      {
        name: 'task_import',
    description: '把一张图片**导入成一个轮次**（op=import，一层）——和拆层/合并/能力产物同一套语义：出现在轮次列表、可保留、可导出、有 sha 溯源。来源可以是输入池（inputId）、任务参考图，或允许范围内的绝对路径（path）。从 workbench 过程层导入会记录结构化 workbenchOrigin（kind / sessionKey 或 pipelineId / relative）；文件会复制进正式轮次。适合把外部素材/迭代产物混进层栈。导入后不会自动进保留清单。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        taskId: { type: 'string', description: '任务 id。' },
        path: { type: 'string', description: '图片绝对路径（与 inputId 二选一）。' },
        inputId: { type: 'string', description: '输入池里的输入 id（与 path 二选一）。' },
        name: { type: 'string', description: '这一层的场景名（不参与确认 digest）。' },
        group: { type: 'string', description: '分组标签（bg/mid/prop/light/fx）。' },
        place: { type: 'string', enum: ['origin', 'center'], description: '初始位置：origin=(0,0) 默认；center=居中。只是初值，之后可拖动。' },
      },
      required: ['taskId'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (_a, v) => text('已导入：' + v.taskId + ' / ' + v.resultId + '\n文件：' + v.file + '\n提交：' + (v.commit && v.commit.ok ? '已提交' : (v.commit && v.commit.message) || '未提交') + '\n下一步：task_keep 把它勾进层栈'),
    },
    async execute(args, exec) {
      const sessionId = sessionOf(exec)
      const { workspaceDir } = resolveWorkspace(sessionId)
      const { importForTask } = await import('../domain/import-layer.js')
      const imported = await importForTask({
        workspaceDir, taskId: String(args.taskId),
        source: { path: args.path ? String(args.path) : '', inputId: args.inputId ? String(args.inputId) : '' },
        name: String(args.name || ''), group: String(args.group || ''), by: 'agent',
        place: args.place === 'center' ? 'center' : 'origin',
      })
      return { taskId: String(args.taskId), ...imported }
        },
      },
      {
        name: 'task_export_to_dir',
        description: '交付导出（files 模式）：把某次导出的实际文件按原相对路径直接写到指定目录（不 zip），并写一份 deliver.json 回执。无状态接口：显式传 workspaceDir + exportId 即可，不依赖当前选中项或“最新导出”，也不修改 task / 确认 / 发布历史；适合管线。前置：当前交付物已确认、导出未过期。dir 必须是绝对路径且不存在或为空；同一导出重试到同一目录会幂等复用。UI 的“导出到目录…”会自动新建子目录，本工具则精确输出到传入目录。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            workspaceDir: { type: 'string', description: '工作区绝对路径。管线/无状态调用显式给；省略时用当前会话工作区。' },
            taskId: { type: 'string', description: '任务 id。' },
            exportId: { type: 'string', description: '要导出哪一份导出（如 sr-0008）。管线建议必填；省略用最新一份。' },
            dir: { type: 'string', description: '目标目录绝对路径（精确目录，不自动新建子目录）；须不存在或为空。' },
          },
          required: ['taskId', 'dir'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text('已导出到目录：' + v.dir
            + '\n任务：' + v.taskId + ' / ' + v.exportId + ' · ' + v.deliverableKind + ' · ' + v.fileCount + ' 个文件（' + Math.round(v.bytes / 1024) + ' KB）'
            + (v.reused ? ' · 已有同内容，复用' : '')
            + '\n回执：' + v.dir + '\\' + v.receipt
            + '\n已确认 digest：' + String(v.deliverableDigest || '')),
        },
        async execute(args, exec) {
          const rawWorkspace = String(args.workspaceDir || '').trim()
          let workspaceDir
          if (rawWorkspace) {
            workspaceDir = path.resolve(rawWorkspace)
            if (!fs.existsSync(path.join(workspaceDir, '.assetstudio', 'workspace.json'))) throw new Error('workspaceDir 不是资产工作区：' + workspaceDir)
          } else {
            const sessionId = sessionOf(exec)
            workspaceDir = resolveWorkspace(sessionId).workspaceDir
          }
          const task = getTask(workspaceDir, String(args.taskId))
          const { exportToExactDirectory } = await import('../domain/export-dir.js')
          const lock = acquireLock(workspaceDir, task.id + '-publish', { label: '这个任务的导出到目录', by: 'agent' })
          try {
            return await exportToExactDirectory({
              workspaceDir, task, exportId: String(args.exportId || ''), dir: String(args.dir || ''), by: 'agent',
            })
          } finally { lock.release() }
        },
      },
      {
        name: 'task_publish',
    description: '把某次导出打成 zip 写到指定目录（交付物一个文件）。前置：层栈已确认、导出未过期。工作区只记 publish.json（zip 路径/sha256/文件清单），不复制素材。同名默认不覆盖（自动加 -2）。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        taskId: { type: 'string', description: '任务 id。' },
        dir: { type: 'string', description: '目标目录（绝对路径，必须显式给）。' },
        exportId: { type: 'string', description: '哪次导出；省略用最新。' },
        name: { type: 'string', description: 'zip 名（不含扩展名）；省略为 <task>-<exportId>。' },
        includePreview: { type: 'boolean', description: '是否把预览图也打进 zip，默认 false。' },
        overwrite: { type: 'boolean', description: '目标同名时是否覆盖，默认 false（自动加序号）。' },
      },
      required: ['taskId', 'dir'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (_a, v) => text('已发布：' + v.zip + '\n' + v.files + ' 个文件 · ' + Math.round(v.bytes / 1024) + ' KB · sha256 ' + v.sha256.slice(0, 16) + '…\n引用导出：' + v.exportId),
    },
    async execute(args, exec) {
      const sessionId = sessionOf(exec)
      const { workspaceDir } = resolveWorkspace(sessionId)
      const task = getTask(workspaceDir, String(args.taskId))
      const { runPublish } = await import('../domain/publish.js')
      const { acquireLock } = await import('../core/lock.js')
      const publishLock = acquireLock(workspaceDir, task.id + '-publish', { label: '这个任务的发布', by: 'agent' })
      try {
        return await runPublish({
        workspaceDir, task, exportId: String(args.exportId || ''), dir: String(args.dir || ''),
        name: String(args.name || ''), includePreview: args.includePreview === true,
          overwrite: args.overwrite === true, by: 'agent',
        })
      } finally { publishLock.release() }
    },
  },
  {
    name: 'task_context',
      description: '交接上下文：给定 ref（sr-0001#0 / sr-0001#0,1,3 / in-1；省略=当前保留清单），返回 workspace、任务摘要、targets（路径/绝对路径/sha256/尺寸/trim/名称/来源/上次签收 sha）、keeps、inputs、确认状态、open jobs、能力清单摘要与当前会话 workbench 目录（过程层，临时脚本/笔记放这里）。能力清单默认只有 name/kind/label/input/scope；要 paramsHint / script 等详情传 capabilityDetails:true。sprite 任务的 deliverable 含 spriteVersion / pendingCount / pendingEdits / frameHistory 变化帧摘要；单帧明细用 sprite_frame_history。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        taskId: { type: 'string', description: '任务 id。' },
        refs: { type: 'array', items: { type: 'string' }, description: '引用列表，如 ["sr-0028#0"]、["sr-0028#0,1,3"]、["in-2"]；省略=保留清单。' },
        includeCapabilities: { type: 'boolean', description: '是否带能力清单，默认 true。' },
        capabilityDetails: { type: 'boolean', description: '默认 false：能力清单只给 name/kind/label/input/scope 摘要。true：返回 paramsHint / script 等完整字段（准备调用自定义能力时用）。' },
      },
      required: ['taskId'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true, properties: {} },
      render: (_a, v) => {
        const lines = ['交接上下文：' + v.task.id + '「' + v.task.title + '」']
        for (const x of v.targets || []) {
          lines.push(x.ref + (x.name ? '「' + x.name + '」' : '') + ' · ' + (x.op || x.kind) + ' · ' + (x.size ? x.size.w + '×' + x.size.h : '?') + ' · sha ' + String(x.sha256 || '').slice(0, 8) + (x.signedSha256 && x.signedSha256 !== String(x.sha256 || '') ? ' · 签收 sha ' + x.signedSha256.slice(0, 8) + '（不一致）' : '') + (x.exists === false ? ' · 文件缺失' : ''))
        }
        if (v.deliverable && v.deliverable.kind === 'sprite') lines.push('精灵 ' + v.deliverable.assetId + ' v' + v.deliverable.spriteVersion + ' · 待保存 ' + ((v.deliverable.pendingEdits || []).length ? v.deliverable.pendingCount + ' 帧（' + v.deliverable.pendingEdits.map((p) => 'index ' + p.frameIndex + ' ' + p.state).join('、') + '）' : '无') + ' · 有帧历史 ' + Number((v.deliverable.frameHistory || {}).changedFrameCount || 0) + ' 帧')
        if (v.deliverable && v.deliverable.kind === 'audio') lines.push('音频：' + String(v.deliverable.roundCount || 0) + ' 轮 / ' + String(v.deliverable.audioCount || 0) + ' 条 · 已选 ' + String(v.deliverable.keptCount || 0) + ' · ' + (v.confirm && v.confirm.confirmed ? '已确认' : '未确认/过期'))
        if (v.jobs && v.jobs.length) lines.push('open jobs：\n' + v.jobs.map(jobLine).join('\n'))
        const caps = v.capabilities || []
        lines.push('能力：' + (caps.map((c) => c.name).join(', ') || '（无）'))
        if (caps.some((c) => c.paramsHint || c.script || c.capabilityKind)) {
          lines.push('能力详情：')
          for (const c of caps) {
            if (!c.paramsHint && !c.script && !c.capabilityKind) continue
            lines.push('  ' + c.name + (c.capabilityKind ? ' [' + c.capabilityKind + ']' : '') + (c.script ? ' · script ' + c.script : '') + (c.paramsHint ? ' · paramsHint ' + JSON.stringify(c.paramsHint) : ''))
          }
        }
        if (v.workbench) lines.push('工作台：' + v.workbench.sessionDir)
        return text(lines.join('\n'))
      },
    },
    async execute(args, exec) {
      const sessionId = sessionOf(exec)
      const { workspaceDir } = resolveWorkspace(sessionId)
      const task = getTask(workspaceDir, String(args.taskId))
      ensureWorkbench(workspaceDir, sessionId)
      const { buildTaskContext } = await import('../domain/context.js')
      return buildTaskContext({
        workspaceDir, task,
        refs: Array.isArray(args.refs) ? args.refs.map(String) : [],
        includeCapabilities: args.includeCapabilities !== false,
        capabilityDetails: args.capabilityDetails === true,
        sessionId,
      })
    },
  },
  ]
}
