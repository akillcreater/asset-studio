/**
 * workspace 类工具定义（拆自 index.js，P2）。
 *
 * 每个对象的字段与原来完全一致（name / description / parameters / output / execute），
 * 只是从 apply() 闭包里搬出来；用到的 helper 由 createWorkspaceToolDefs(deps) 注入。
 */
import { ensureWorkbench } from '../core/workspace/workbench.js'
import { listGlobalCapabilities, removeGlobalCapability, capabilityLibraryDir } from '../core/capability-library.js'
import { bindGlobalCapability, publishGlobalCapability } from '../core/capabilities.js'
import { readProjectBoard, updateProjectBoard, boardView, renderProjectBoard } from '../domain/project-board.js'

export function createWorkspaceToolDefs(deps) {
  const { adoptWorkspace, commitWorkspace, createWorkspace, getConfig, name, openWorkspace, path, readManifest, readOpenLog, readPointer, readRegistry, readRouting, registerCapability, removeCapability, resolveWorkspace, sessionOf, setRoute, slug, stamp, text, workspaceStatus, writePointer } = deps

  return [
      {
        name: 'workspace_create',
        description: '新建一个工作区目录并把当前会话切过去。工作区是任务与产物的容器，目录为空才会创建；会初始化 git（png/psd 等大文件走 LFS），并建好 workbench 会话工作台目录。省略 dir 则建在默认根目录下。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            dir: { type: 'string', description: '工作区的绝对路径。省略则建在默认根（配置项 workspaceRoot）下的 <name> 目录。' },
            name: { type: 'string', description: '工作区名字，用于展示和默认目录名。' },
            git: { type: 'boolean', description: '是否 git init 并做首次提交，默认 true。目录已在别的仓库内时会自动跳过。' },
          },
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(`工作区已创建：${v.workspaceDir}\nid=${v.workspaceId} · revision=${v.revision}\ngit：${v.git?.enabled ? `已启用（${v.git.branch}）` : `未启用（${v.git?.reason || '未指定'}）`}${v.git?.enabled && v.git?.longpaths === false ? ' · 建议开 core.longpaths' : ''}${v.workbench ? `\n工作台：${v.workbench.sessionDir}` : ''}`),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const cfg = getConfig()
          const name = String(args.name || '').trim()
          const dir = args.dir
            ? path.resolve(String(args.dir))
            : path.join(cfg.workspaceRoot, slug(name || `workspace-${Date.now().toString(36)}`, 'workspace'))
          const created = await createWorkspace({ dir, name, setBy: 'agent', useGit: args.git !== false })
          writePointer(sessionId, created.workspaceDir, { workspaceId: created.manifest.workspaceId, setBy: 'agent', note: 'workspace_create' })
          const workbench = ensureWorkbench(created.workspaceDir, sessionId)
          return {
            workspaceDir: created.workspaceDir,
            workspaceId: created.manifest.workspaceId,
            revision: created.manifest.revision,
            git: created.git,
            workbench,
          }
        },
      },

      {
        name: 'workspace_open',
        description: '把当前会话切到一个已存在的工作区（目录里必须有 .assetstudio/workspace.json）。切换会留痕：谁切的、什么时候、为什么。返回当前会话的 workbench 过程目录（临时脚本/笔记/中间产物）。用户给了目录就用这个。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            dir: { type: 'string', description: '工作区目录的绝对路径。' },
            note: { type: 'string', description: '为什么切过来（例如"用户指定在本目录做"），会写进会话指针。' },
          },
          required: ['dir'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(`已切换到工作区：${v.workspaceDir}\nname=${v.name} · revision=${v.revision} · 任务 ${v.taskCount} 个${v.workbench ? `\n工作台：${v.workbench.sessionDir}` : ''}`),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const opened = openWorkspace({ dir: String(args.dir), setBy: 'agent' })
          writePointer(sessionId, opened.workspaceDir, { workspaceId: opened.manifest.workspaceId, setBy: 'agent', note: args.note || 'workspace_open' })
          const workbench = ensureWorkbench(opened.workspaceDir, sessionId)
          return {
            workspaceDir: opened.workspaceDir,
            workspaceId: opened.manifest.workspaceId,
            name: opened.manifest.name,
            revision: opened.manifest.revision,
            taskCount: (opened.manifest.tasks || []).length,
            workbench,
          }
        },
      },

      {
        name: 'workspace_current',
        description: '查看当前会话指向哪个工作区（含是谁切的、什么时候）、当前会话的 workbench 过程目录（临时脚本/笔记/中间产物；非第二事实源），以及全局最近工作区列表。没指定工作区时也会明确告诉你。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.summary) },
        async execute(_args, exec) {
          const sessionId = sessionOf(exec)
          const pointer = readPointer(sessionId)
          const registry = readRegistry()
          if (pointer === null) {
            const hint = registry.recent.length > 0
              ? `最近打开过：${registry.recent.slice(0, 3).map((r) => r.path).join(' | ')}`
              : '还没有任何工作区'
            return { sessionId, pointer: null, summary: `本会话还没有指定工作区。${hint}` }
          }
          const manifest = readManifest(pointer.path)
          const workbench = ensureWorkbench(pointer.path, sessionId)
          const lines = [
            `工作区：${pointer.path}`,
            `name=${manifest ? manifest.name : '(清单缺失)'} · id=${manifest ? manifest.workspaceId : '?'} · revision=${manifest ? manifest.revision : '?'}`,
            `由 ${pointer.setBy} 于 ${pointer.at} 设定${pointer.note ? `：${pointer.note}` : ''}`,
            `任务 ${manifest ? (manifest.tasks || []).length : 0} 个 · git=${manifest && manifest.git && manifest.git.enabled ? 'on' : 'off'}`,
            `工作台：${workbench.sessionDir}（过程层；临时脚本/笔记/中间产物放这里，正式状态仍以清单为准）`,
          ]
          return { sessionId, pointer, workbench, summary: lines.join('\n') }
        },
      },

      {
        name: 'workspace_list',
        description: '列出最近打开过的工作区（跨会话共享的登记册，最多 10 条）。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.recent.length === 0 ? '还没有打开过任何工作区' : v.recent.map((r) => `${r.at.slice(0, 19)} · ${r.name} · ${r.path}`).join('\n')),
        },
        async execute() {
          return readRegistry()
        },
      },

      {
        name: 'workspace_adopt',
        description: '接管一个已有内容的目录当工作区：写清单并登记，不搬动、不删除任何既有文件。不是 git 仓库时会初始化，但只提交清单，用户既有文件保持未跟踪。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            dir: { type: 'string', description: '已有目录的绝对路径。' },
            name: { type: 'string', description: '工作区名字，省略用目录名。' },
          },
          required: ['dir'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(`已接管：${v.workspaceDir}\nid=${v.workspaceId} · revision=${v.revision}\ngit：${v.git?.enabled ? `已启用（${v.git.branch}，只提交了清单）` : `未启用（${v.git?.reason || '-'}）`}\n既有文件未做任何移动或删除。`),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const adopted = await adoptWorkspace({ dir: String(args.dir), name: args.name, setBy: 'agent' })
          writePointer(sessionId, adopted.workspaceDir, { workspaceId: adopted.manifest.workspaceId, setBy: 'agent', note: 'workspace_adopt' })
          return {
            workspaceDir: adopted.workspaceDir,
            workspaceId: adopted.manifest.workspaceId,
            revision: adopted.manifest.revision,
            git: adopted.git,
          }
        },
      },

      {
        name: 'workspace_status',
        description: '看当前工作区有没有未提交的改动：外部编辑器（GIMP/PS）改过的 png、面板操作留下的改动都会出现在这里。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.count === 0
            ? '工作区干净（没有未提交改动）'
            : String(v.count) + ' 个文件未提交：\n' + (v.files || []).slice(0, 20).join('\n')),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const status = await workspaceStatus(workspaceDir)
          return { ...status, workspaceDir }
        },
      },

      {
        name: 'workspace_commit',
        description: '把当前工作区的改动提交到 git（外部编辑器改过的文件、面板操作留下的改动）。智能体与人有同等提交权限；建议 message 写清改了什么。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            message: { type: 'string', description: '提交说明；省略时按 path/by 自动生成格式化信息。' },
            path: { type: 'string', description: '只提交这一个文件（外部编辑器改过的那个）；省略则提交全部改动。' },
            by: { type: 'string', enum: ['user', 'agent'], description: '谁保存的，写进提交信息；省略按 agent 记。' },
          },
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text(v.ok
            ? '已提交 ' + (v.hash || '') + (v.message && v.message !== '已提交' ? '（' + v.message + '）' : '')
            : '提交失败：' + v.message),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          let message = args.message && String(args.message).trim() !== '' ? String(args.message).trim() : ''
          let paths = ['.']
          if (args.path) {
            const abs = path.resolve(String(args.path))
            const relative = path.relative(workspaceDir, abs).split(path.sep).join('/')
            if (relative.startsWith('..')) throw new Error('文件不在当前工作区里：' + abs)
            paths = [relative, '.assetstudio/open-log.json']
            if (message === '') {
              const recent = readOpenLog(workspaceDir).find((item) => path.resolve(item.abs || path.join(workspaceDir, item.path)) === abs) || null
              const now = new Date()
              const stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') +
                ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
              message = ['update ' + relative, '', '时间: ' + stamp, '编辑器: ' + ((recent && recent.editor) || '未记录'), '保存者: ' + (args.by === 'user' ? '用户' : '智能体')].join('\n')
            }
          } else if (message === '') {
            message = 'manual: 提交工作区改动'
          }
          const commit = await commitWorkspace(workspaceDir, message, paths)
          return { ...commit, workspaceDir, message }
        },
      },

      {
        name: 'assets_capability',
        description: '能力路线（工作区 + 全局能力库）：list 看工作区路线与全局能力库；use 改内置/工作区路线，或 use="global:<id>@<version>" 把全局能力 pin 到当前工作区；register 默认注册工作区脚本，scope=global 时复制脚本发布到本机全局能力库；remove 可撤销工作区路线（scope=global + version 可摘除全局版本）。脚本不能来自 workbench 过程层（会被忽略）——先复制到 scripts/ 再注册。工作区路线写在 <工作区>/.assetstudio/capabilities.json，全局库在 DSH 数据目录，显式使用，不隐式兜底。**音频资产 vs 音频管线 vs 音频算子**：asset_import 入池的 audio 是资产；音频生产管线（如 scripts/audio-pipeline/manifest.json）用 kind="audio-pipeline" 工作区注册，只做发现/说明、不走 task_capability 的 layers 契约（仅 workspace）；可执行音频算子用 kind="audio-op" 注册，由音频任务的 audio_run 调用（输出多音频轮次）。',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            action: { type: 'string', enum: ['list', 'use', 'register', 'remove'], description: 'list / use（内置能力换实现）/ register（注册新能力）/ remove。' },
            capability: { type: 'string', description: '能力名。内置：split/merge/export/trim/clean；注册的用小写字母开头（a-z0-9-）。' },
            use: { type: 'string', description: 'use：plugin-default、脚本路径（相对工作区），或全局能力 pin：global:<id>@<version>。' },
            script: { type: 'string', description: 'register：脚本路径（相对工作区，如 ./scripts/upscale.py）；kind=audio-pipeline 时可指向 manifest.json / 管线入口清单。' },
            label: { type: 'string', description: 'register：展示名。' },
            input: { type: 'string', description: 'register：layer-op 的输入类型（layer / image），默认 layer；其他 kind 忽略。' },
            outputType: { type: 'string', description: 'register：layer-op 的产物类型，当前只支持 layers；其他 kind 忽略。' },
            kind: { type: 'string', enum: ['layer-op', 'sprite-import', 'sprite-export', 'audio-pipeline', 'audio-op'], description: 'register：能力 kind（默认 layer-op）。sprite-import / sprite-export 是资产池层 I/O 适配器；audio-pipeline 是工作区音频管线清单（script 指向 manifest/入口，仅工作区 scope，供发现；不通过 task_capability 执行、不使用 input/outputType）；audio-op 是可执行音频算子（audio_run 调用，--out dir --params json，输出多音频轮次）。' },
            paramsHint: { type: 'object', description: 'register：参数提示（给智能体看的说明，原样保存）。' },
            scope: { type: 'string', enum: ['workspace', 'global'], description: 'register/remove 的作用域：默认 workspace；global 表示本机全局能力库（跨工作区）。' },
            version: { type: 'integer', description: 'scope=global、action=remove 时指定要摘除的全局版本。' },
          },
          required: ['action'],
        },
        output: {
          schema: { type: 'object', additionalProperties: true, properties: {} },
          render: (_a, v) => text([
            ...Object.entries(v.capabilities || {}).map(([id, entry]) => id + ' → ' + (entry.use || entry.script || '?') + (entry.kind && entry.kind !== 'layer-op' ? ' [' + entry.kind + ']' : '') + (entry.kind && entry.kind !== 'layer-op' && entry.label ? ' · ' + entry.label : '')),
            ...(v.globalCapabilities && v.globalCapabilities.length
              ? ['全局能力库：', ...v.globalCapabilities.map((g) => g.ref + ' [' + g.kind + '] ' + g.label)]
              : []),
          ].join('\n') || '（没有路线）'),
        },
        async execute(args, exec) {
          const sessionId = sessionOf(exec)
          const { workspaceDir } = resolveWorkspace(sessionId)
          const scope = String(args.scope || 'workspace')
          if (args.action === 'use') {
            if (String(args.use || '').startsWith('global:')) {
              const bound = bindGlobalCapability(workspaceDir, String(args.capability || ''), String(args.use || ''))
              return { ok: true, scope: 'global', ...bound, capabilities: readRouting(workspaceDir).routing }
            }
            const routing = setRoute(workspaceDir, String(args.capability || ''), String(args.use || 'plugin-default'))
            return { ok: true, capabilities: routing }
          }
          if (args.action === 'register') {
            const decl = {
              kind: String(args.kind || 'layer-op'),
              script: String(args.script || ''),
              label: String(args.label || ''),
              input: String(args.input || 'layer'),
              outputType: String(args.outputType || 'layers'),
              paramsHint: args.paramsHint,
            }
            if (scope === 'global') {
              const pushed = publishGlobalCapability(workspaceDir, String(args.capability || ''), decl)
              return { ok: true, scope: 'global', capability: pushed, globalCapabilities: listGlobalCapabilities(), globalLibraryDir: capabilityLibraryDir() }
            }
            const capability = registerCapability(workspaceDir, String(args.capability || ''), decl)
            return { ok: true, capability, capabilities: readRouting(workspaceDir).routing }
          }
          if (args.action === 'remove') {
            if (scope === 'global') {
              if (args.version === undefined) throw new Error('摘除全局能力版本需要 version（全局库按版本不可变，避免误删）')
              const removed = removeGlobalCapability(String(args.capability || ''), Number(args.version))
              return { ok: true, scope: 'global', ...removed, globalCapabilities: listGlobalCapabilities() }
            }
            const removed = removeCapability(workspaceDir, String(args.capability || ''))
            return { ok: true, ...removed, capabilities: readRouting(workspaceDir).routing }
          }
          const { routing, exists } = readRouting(workspaceDir)
          return { ok: true, exists, capabilities: routing, globalCapabilities: listGlobalCapabilities(), globalLibraryDir: capabilityLibraryDir() }
        },
      },
      {
        name: 'workspace_board_get',
        description: '读 workspace 级项目看板（跨会话 handoff）：NOW（WIP=1）/ WAITING / BACKLOG / DONE（completedAt+evidence）。只回答「现在在哪、下一步只做什么、在等谁」；规范/复盘/决策不要搬进看板，todo_write 仍只管本轮。只读；返回 board.revision 给 update 的 baseRevision。',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(renderProjectBoard(v.board)) },
        async execute(_args, exec) {
          const { workspaceDir } = resolveWorkspace(sessionOf(exec))
          return { board: boardView(readProjectBoard(workspaceDir)) }
        },
      },
      {
        name: 'workspace_board_update',
        description: '更新 workspace 级项目看板。必须给 baseRevision（上一次 workspace_board_get 的 board.revision，防覆盖）。action: add {bucket:waiting|backlog|done,text,...} / update {id,text?,taskId?,resultId?,path?,evidence?} / set_now {id? 或 text,...} / move {id,bucket,evidence?} / complete {id,evidence} / remove {id}。NOW 只能一条：先 complete/move/remove 当前 NOW 才能设新；进入 DONE 必须有 evidence（自动 completedAt）。每条可带 taskId/resultId/path。写入后自动提交 workspace。',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            baseRevision: { type: 'integer', description: 'workspace_board_get 返回的 board.revision。' },
            action: { type: 'string', enum: ['add', 'update', 'set_now', 'move', 'complete', 'remove'] },
            bucket: { type: 'string', enum: ['waiting', 'backlog', 'done'], description: 'add/move 的目标格（NOW 用 set_now）。' },
            id: { type: 'string', description: '条目 id（pb-NNNN），update/move/complete/remove/set_now 可带。' },
            text: { type: 'string' },
            taskId: { type: 'string', description: '可选关联 taskId。' },
            resultId: { type: 'string', description: '可选关联 resultId。' },
            path: { type: 'string', description: '可选关联文件路径。' },
            evidence: { type: 'string', description: 'DONE 必须：完成证据/链接/验证结论。' },
          },
          required: ['baseRevision', 'action'],
        },
        output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
        async execute(args, exec) {
          const { workspaceDir } = resolveWorkspace(sessionOf(exec))
          const result = updateProjectBoard({ workspaceDir, baseRevision: args.baseRevision, action: String(args.action || ''), args, by: 'agent' })
          let commitText = ''
          if (result.changed) {
            const commit = await commitWorkspace(workspaceDir, 'project board ' + result.changed)
            commitText = commit && commit.ok ? String(commit.message || '已提交') : String(commit && commit.message || '')
          }
          return { ...result, commit: commitText, text: renderProjectBoard(result.board) + (result.changed ? '\n\n变更：' + result.changed + (commitText ? '\n提交：' + commitText : '') : '\n\n（无变更）') }
        },
      },
  ]
}
