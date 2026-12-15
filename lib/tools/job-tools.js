/**
 * task_job / task_batch 工具定义（从 tools/task.js 拆出）。
 * 用到的 helper / 依赖由 createJobToolDefs(deps) 注入。
 */
import { jobRequest } from '../domain/job-ledger.js'
import { ensureJobWorkspace } from '../domain/job-runtime.js'
import { planBatch, enqueueBatchAtomic, BATCH_MAX_ITEMS } from '../domain/batch-jobs.js'

function batchItemLine(item) {
  const dup = item.duplicateOf
    ? ' · 重复：' + (item.duplicateOf.kind === 'job' ? item.duplicateOf.jobId : '同批第 ' + item.duplicateOf.index + ' 项')
    : ''
  return `${item.index}. [${item.status}] ${item.summary || ''}${dup}${item.error ? ' · ' + item.error : ''}`
}

export function jobLine(job) {
  if (!job) return ''
  const parts = [job.id, job.status, job.kind || '', job.taskId || '']
  if (job.failure && job.failure.label) parts.push('[' + job.failure.label + ']')
  if (job.resultId) parts.push('→ ' + job.resultId)
  if (job.retryOf) parts.push('← ' + job.retryOf)
  if (job.error && job.error.message) parts.push('· ' + job.error.message)
  return parts.filter(Boolean).join(' ')
}

export function createJobToolDefs(deps) {
  const { resolveWorkspace, sessionOf, text } = deps

  return [
      {
        name: 'task_job',
        description: '查询、等待、取消或手动重试异步 job。job 是工作区运行时记录，不自动保留/确认/导出。action=status/list/cancel/wait/retry；list 可按 taskId/status 过滤；wait 默认 10s、最多 60s；retry 仅对终态 failed/interrupted/cancelled 创建新 job，绝不自动重试。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', enum: ['status', 'list', 'cancel', 'wait', 'retry'], description: '操作。' },
            jobId: { type: 'string', description: 'job id，如 job-0001；status/cancel/wait/retry 需要。' },
            taskId: { type: 'string', description: 'list：按任务过滤。' },
            status: { type: 'string', enum: ['queued', 'running', 'succeeded', 'failed', 'cancelRequested', 'cancelled', 'interrupted'], description: 'list：按状态过滤。' },
            timeoutMs: { type: 'integer', description: 'wait：最长等待毫秒，默认 10000，最大 60000。' },
          },
          required: ['action'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.jobs ? (v.jobs.map(jobLine).join('\n') || '没有匹配的 job') : jobLine(v.job)),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const result = await jobRequest(workspaceDir, { ...args, by: 'agent', sessionId })
          if (args.action === 'retry' && result.job) ensureJobWorkspace(workspaceDir)
          return { workspaceDir, ...result }
        },
      },

      {
        name: 'task_batch',
        description: '批量计划 / 入队（最多 ' + BATCH_MAX_ITEMS + ' 项）：items 按顺序包含 split / capability / stage 请求。action=plan 是 dry-run，只做校验和重复识别，不创建 job；action=enqueue 才真正入队。重复按“同任务+输入内容+参数”识别同批和当前 open job；任一无效项会让整批不入队。不自动保留/确认/导出。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', enum: ['plan', 'enqueue'], description: 'plan = dry-run；enqueue = 入队。' },
            items: {
              type: 'array', minItems: 1, maxItems: BATCH_MAX_ITEMS,
              description: '批量请求；顺序即入队顺序。每项 op=split 用 inputId/layers/steps/max_side/seed/prompt；op=capability 用 capability/resultId/index/params；op=stage 用 stageId。',
              items: {
                type: 'object', additionalProperties: true,
                properties: {
                  op: { type: 'string', enum: ['split', 'capability', 'stage'] },
                  taskId: { type: 'string' },
                  inputId: { type: 'string' },
                  layers: { type: 'integer' },
                  steps: { type: 'integer' },
                  max_side: { type: 'integer' },
                  seed: { type: 'integer' },
                  prompt: { type: 'string' },
                  capability: { type: 'string' },
                  resultId: { type: 'string' },
                  index: { type: 'integer' },
                  params: { type: 'object' },
                  stageId: { type: 'string' },
                },
                required: ['op', 'taskId'],
              },
            },
          },
          required: ['action', 'items'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text([
            (v.dryRun ? '批量计划（dry-run）' : '批量入队结果') + ' · ' + v.total + ' 项 · ready ' + v.counts.ready + ' / duplicate ' + v.counts.duplicate + ' / invalid ' + v.counts.invalid,
            ...v.items.map(batchItemLine),
            ...(v.error ? ['错误：' + v.error] : []),
            ...(v.jobs && v.jobs.length ? ['已创建 job：', ...v.jobs.map(jobLine)] : []),
          ].join('\n')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const action = String(args.action || 'plan')
          if (action === 'plan') return { workspaceDir, ...planBatch(workspaceDir, args.items) }
          if (action === 'enqueue') {
            const result = await enqueueBatchAtomic(workspaceDir, args.items, { by: 'agent', sessionId })
            if (result.jobs && result.jobs.length > 0) ensureJobWorkspace(workspaceDir)
            return { workspaceDir, ...result }
          }
          throw new Error('action 只支持 plan / enqueue')
        },
      },
  ]
}
