/**
 * ops 类工具定义（拆自 index.js，P2）。
 *
 * 每个对象的字段与原来完全一致（name / description / parameters / output / execute），
 * 只是从 apply() 闭包里搬出来；用到的 helper 由 createOpsToolDefs(deps) 注入。
 */
export function createOpsToolDefs(deps) {
  const { adoptComfy, comfyInstallEvidence, comfyLifecycleStatus, apply, applySetup, discoverComfy, doctor, ensureComfy, getConfig, name, planSetup, preflight, resolveWorkspace, sessionOf, setConfig, stopComfy, text } = deps

  return [
      {
        name: 'assets_comfy',
        description: 'ComfyUI 发现、采纳、生命周期与安装前探测：discover 探测配置地址 + 常见端口 + 常见安装目录；adopt 把候选写进配置；status 看三态（ready / stopped 已安装未启动 / missing）；ensure 用配置中的 comfyDir/comfyPython 静默启动并等 /system_stats 就绪；stop 队列空时释放显存并停止本插件拉起的服务；preflight 装之前探 GPU/驱动/磁盘/网络与所需体积（只读）。插件只做确定性探测，采纳与安装由智能体/人决定。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', enum: ['discover', 'adopt', 'status', 'ensure', 'stop', 'preflight'], description: 'discover / adopt / status / ensure / stop / preflight（装 ComfyUI 前的硬件·磁盘·网络探测）。' },
            url: { type: 'string', description: 'adopt：要采纳的地址，如 http://127.0.0.1:8188。' },
            dir: { type: 'string', description: 'adopt：ComfyUI 安装目录（可选，写进 comfyDir）。' },
            installRoot: { type: 'string', description: 'preflight：打算安装到哪个目录（用于判断该盘剩余空间）。' },
            timeoutMs: { type: 'integer', description: 'ensure：等 /system_stats 就绪的最长毫秒数（默认用 comfyStartTimeoutMs）。' },
            force: { type: 'boolean', description: 'stop：队列非空也强停（只在明确要关闭时用）。' },
          },
          required: ['action'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.ok === false
            ? '出错：' + (v.error || '未知')
            : v.note || ('当前 ComfyUI：' + (v.probed ? v.probed.url || '' : v.configured || '未配置'))),
        },
        async execute(args) {
          const cfg = getConfig()
          if (args.action === 'adopt') {
            const result = await adoptComfy({ cfg, url: String(args.url || ''), dir: String(args.dir || '') })
            if (result.ok !== true) return result
            setConfig(result.patch)
            return { ok: true, ...result, note: '已采纳：' + result.patch.comfyUrl + (result.patch.comfyDir ? ' · ' + result.patch.comfyDir : '') }
          }
          if (args.action === 'preflight') {
            const report = await preflight({ cfg, installRoot: String(args.installRoot || '') })
            const gpu = (report.gpu || []).map((item) => item.name + ' 驱动 ' + item.driver + ' · ' + item.memory).join('；')
            return {
              ok: report.ok,
              ...report,
              note: [
                gpu ? 'GPU：' + gpu : 'GPU：未探测到 NVIDIA（可能走 CPU）',
                '磁盘：' + (report.disk || []).map((item) => item.dir + ' 剩 ' + item.freeGB + 'GB').join('、'),
                '需要约 ' + report.requiredGB + ' GB',
                (report.notes || []).join('；'),
              ].filter(Boolean).join(' | '),
            }
          }
          if (args.action === 'status') {
            const probe = await discoverComfy({ cfg })
            const current = probe.candidates.find((item) => item.url === probe.configured) || null
            const install = comfyInstallEvidence(cfg)
            const comfyState = current ? 'ready' : install.installed && install.startable ? 'stopped' : 'missing'
            return {
              ok: true, configured: probe.configured, probed: current, comfyState, installEvidence: install, lifecycle: comfyLifecycleStatus(),
              note: current ? 'ready：当前地址可用（节点/模型完整就绪仍需 assets_doctor 核对）'
                : comfyState === 'stopped' ? 'stopped：ComfyUI 已安装但未启动 · ' + install.dir + (install.python ? ' · Python ' + install.python : '')
                  : 'missing：未发现可启动的 ComfyUI 安装，当前地址连不上',
            }
          }
          if (args.action === 'ensure') {
            const result = await ensureComfy({ cfg, manual: true, ...(args.timeoutMs ? { timeoutMs: Number(args.timeoutMs) } : {}) })
            if (result.ok !== true) return { ok: false, ...result, action: 'ensure' }
            return {
              ...result, action: 'ensure', comfyState: 'ready',
              note: result.started
                ? '已静默启动 ComfyUI：' + result.url + '（' + Math.round((result.waitedMs || 0) / 100) / 10 + 's）'
                : 'ComfyUI 已在线：' + result.url,
            }
          }
          if (args.action === 'stop') {
            const result = await stopComfy({ cfg, force: args.force === true })
            if (result.ok !== true) return { ok: false, ...result, action: 'stop' }
            return { ...result, action: 'stop', comfyState: 'stopped', note: 'ComfyUI 已停止' + (result.pid ? '（pid ' + result.pid + '）' : '') }
          }
          const found = await discoverComfy({ cfg })
          return { ok: true, ...found }
        },
      },

      {
        name: 'assets_doctor',
        description: '环境自检：① 机器事实（Python/git/磁盘/工作区根/数据目录）；② 引擎声明（<engineDir>/capability.json：脚本·运行时·服务·节点·模型）；③ 能力矩阵（每个能力走哪份实现——工作区路线 plugin-default 或工作区脚本——以及缺什么）。插件不硬编码加载器/模型名。返回 ready / degraded（待就绪，如 ComfyUI 已安装未启动）/ missing。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(
            `环境：${v.level === 'ready' ? 'ready（就绪）' : v.level === 'degraded' ? 'degraded（待就绪）' : 'missing（跑不了）'} — ${v.summary}\n` +
            v.checks.map((item) => `  ${item.level === 'ok' ? '✓' : item.level === 'warn' ? '!' : '✗'} ${item.title}：${item.detail}${item.fix ? `\n      修复：${item.fix}` : ''}`).join('\n'),
          ),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          let workspaceDir = ''
          try { workspaceDir = resolveWorkspace(sessionId).workspaceDir || '' } catch (error) { workspaceDir = '' }
          return await doctor({ workspaceDir })
        },
      },

      {
        name: 'assets_setup',
        description: '检查并补齐依赖。action=plan 只列出要做什么（不改任何东西）；action=apply 才执行。下载模型权重大且需要 confirm + allowDownload 两个开关同时为真。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', description: 'plan 只打印计划；apply 执行。默认 plan。' },
            confirm: { type: 'boolean', description: '确认执行需要确认的动作（改全局 git 配置、下载权重）。' },
            allowDownload: { type: 'boolean', description: '允许下载模型权重（体积见 plan 输出）。' },
          },
          required: ['action'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => {
            if (v.action === 'plan') {
              const lines = [`环境：${v.level} — ${v.summary}`, v.actions.length === 0 ? '没有需要做的。' : '计划：']
              for (const item of v.actions) {
                lines.push(`  [${item.kind}] ${item.title}：${item.detail}`)
                if (item.items) for (const file of item.items) lines.push(`      - ${file.file}  ${file.gb} GB  →  ${file.target}`)
              }
              return text(lines.join('\n'))
            }
            const lines = [`执行结果（之后环境：${v.after.level} — ${v.after.summary}）`]
            for (const item of v.results) lines.push(`  ${item.status === 'done' ? '✓' : item.status === 'skipped' ? '·' : item.status === 'manual' ? '→' : '✗'} ${item.id}：${item.detail}`)
            return text(lines.join('\n'))
          },
        },
        timeoutMs: 60 * 60 * 1000,
        async execute(args) {
          const action = String(args.action || 'plan')
          if (action === 'plan') {
            const planned = await planSetup()
            return { action: 'plan', level: planned.level, summary: planned.summary, actions: planned.actions }
          }
          const applied = await applySetup({ confirm: args.confirm === true, allowDownload: args.allowDownload === true })
          return { action: 'apply', results: applied.results, after: applied.after }
        },
      },
  ]
}
