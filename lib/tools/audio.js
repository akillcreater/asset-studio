/**
 * 音频任务工具（B-72 / 2A，5.41.5）。
 * 通用轮次 + 多音频：不出现 line/take/gap/sentence 等配音语义词。
 */
import { getTask } from '../core/workspace.js'
import { audioRead, renderAudioRead } from '../domain/audio-read.js'
import { importAudioRound, runAudioCapability, updateAudioRoundContext } from '../domain/audio-rounds.js'

function fmtMs(ms) {
  const n = Number(ms) || 0
  return n >= 1000 ? (Math.round(n / 100) / 10) + 's' : n + 'ms'
}

function audioListText(v, audios) {
  return (audios || []).map((audio) => '#' + audio.index + (audio.name ? ' · ' + audio.name : '') + ' · ' + fmtMs(audio.durationMs) + ' · ' + (audio.sampleRate || '?') + 'Hz/' + (audio.channels || '?') + 'ch').join('\n')
}

export function createAudioToolDefs(deps) {
  const { resolveWorkspace, sessionOf, text } = deps
  return [
    {
      name: 'audio_get',
      description: '音频任务读面（只读）：默认 outline 给轮次骨架（最近12轮 id/op/条数/kept）+ keeps；detail:"round" + resultId? 看单轮多音频（name/label/note、时长/采样率/声道/告警、sha/存在/kept）+ 轮次 context（title/note/fields/refs 解析后事实）；detail:"item" + resultId? + index 看一条音频。音频任务 = 轮次 + 多音频；不解释业务含义，不定义句子/take/gap。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          detail: { type: 'string', enum: ['outline', 'round', 'item'], description: '默认 outline。' },
          resultId: { type: 'string', description: 'round/item 指定轮次；省略用最新轮。' },
          index: { type: 'integer', minimum: 0, description: 'detail:item 的音频项 index。' },
        },
        required: ['taskId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(renderAudioRead(v)) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return audioRead(getTask(workspaceDir, String(args.taskId || '')), workspaceDir, args)
      },
    },
    {
      name: 'audio_import',
      description: '把已有音频文件导入成一个音频轮次（多条音频 → 一轮，不自动 keep）——给「只接已有 wav」的音频任务用；不内置 TTS。每项 path 可为绝对路径或相对工作区；可选 name/label/group/meta 原样记录（插件不解释）。导入后得到 resultId，用 audio_get detail:"round" 看、task_keep 选择。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '音频任务 id（deliverableKind=audio）。' },
          items: {
            type: 'array', minItems: 1, description: '音频文件列表；一项 = 一个音频项。',
            items: {
              type: 'object', additionalProperties: false,
              properties: {
                path: { type: 'string', description: '音频文件绝对路径，或相对工作区的路径。' },
                name: { type: 'string', description: '可选音频名（如 s01-take1）；不参与 digest。' },
                label: { type: 'string', description: '可选自由标签。' },
                group: { type: 'string', description: '可选分组字符串。' },
                meta: { type: 'object', description: '可选任意 JSON 元数据（插件原样记录）。' },
                warnings: { type: 'array', items: { type: 'string' }, description: '可选告警事实（来源的检查结果）。' },
                note: { type: 'string', description: '可选这条音频的说明（长文本，UI 显示；不进 digest）。' },
              },
              required: ['path'],
            },
          },
          context: { type: 'object', description: '可选轮次上下文：{title?, note?, fields?:[{label,value}], refs?:[{kind:"asset",assetId,version?,label?}|{kind:"audio",resultId,index,label?}]}；纯文本说明+参考音频，不进 digest。' },
        },
        required: ['taskId', 'items'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text('已导入音频轮次：' + v.taskId + ' / ' + v.resultId + '\n' + v.audioCount + ' 条音频：\n' + audioListText(v, v.audios) + '\n同时导出/提交：' + (v.commit || '') + '\n下一步：audio_get detail:"round" resultId:' + v.resultId + '；task_keep 选音频'),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return importAudioRound({ workspaceDir, taskId: String(args.taskId || ''), items: args.items || [], context: args.context || null, by: 'agent' })
      },
    },
    {
      name: 'audio_run',
      description: '调用工作区注册的 audio-op 能力，产出一个音频轮次（可多音频）。ABI：脚本 --out <输出目录> --params <json>；stdout 最后一行 JSON {ok:true, outputs:[{path, name?, label?, group?, note?, meta?, warnings?}]}；产物必须在 --out 目录内且为支持的音频格式。可执行 .py/.js/.mjs/.cjs；插件只负责调用并记录 capability/script sha/params/音频事实，不内置 TTS。可用 context 写轮次说明/参考音频（不进 digest）。同步调用，可能较久。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '音频任务 id。' },
          capability: { type: 'string', description: '已注册的 audio-op 能力名。可用能力在 task_context capabilities 或 assets_capability list 看。' },
          params: { type: 'object', description: '透传给脚本的参数（原样 JSON）。' },
          context: { type: 'object', description: '可选轮次上下文：{title?, note?, fields?:[{label,value}], refs?:[{kind:"asset",assetId,version?,label?}|{kind:"audio",resultId,index,label?}]}；纯文本说明+参考音频，不进 digest。' },
        },
        required: ['taskId', 'capability'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text('audio_run 完成：' + v.taskId + ' / ' + v.resultId + ' · 能力 ' + v.capability + '\n' + v.audioCount + ' 条音频：\n' + audioListText(v, v.audios) + '\n下一步：audio_get detail:"round" resultId:' + v.resultId + '；task_keep 选音频'),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return runAudioCapability({
          workspaceDir, taskId: String(args.taskId || ''), capability: String(args.capability || ''),
          params: args.params && typeof args.params === 'object' ? args.params : {}, context: args.context || null,
          by: 'agent', signal: exec.signal || null,
        })
      },
    },
    {
      name: 'audio_update_round',
      description: '更新音频轮次的 context（说明/参考音频）：只改 metadata，不改音频文件、keeps 或 digest；旧确认/旧导出不会因此过期。context 传 {} 清除。refs 必须指向现有 audio asset@version 或已有轮次音频（kind=asset|audio）。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          resultId: { type: 'string', description: '轮次 id，如 sr-0001。' },
          context: {
            type: 'object', description: '新的 context：{title?, note?, fields?:[{label,value}], refs?:[{kind:"asset",assetId,version?,label?}|{kind:"audio",resultId,index,label?}]}；{} 清除。',
            additionalProperties: true,
          },
        },
        required: ['taskId', 'resultId', 'context'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text('已更新轮次上下文：' + v.taskId + ' / ' + v.resultId + (v.context ? '\n' + String(v.context.title || '') + (v.context.note ? '\n' + String(v.context.note).slice(0, 120) + (String(v.context.note).length > 120 ? '…' : '') : '') : '\n（已清除）') + '\n提交：' + (v.commit || '')),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return updateAudioRoundContext({
          workspaceDir, taskId: String(args.taskId || ''), resultId: String(args.resultId || ''),
          context: args.context === undefined ? null : args.context, by: 'agent',
        })
      },
    },
  ]
}
