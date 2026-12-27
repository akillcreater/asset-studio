/**
 * 资产池工具（P1）：资产导入 / 层登记 / 查询 / 更新 / 追加版本 / 弃用。
 *
 * 输入池引用、轮次快照属于 P2；这里先把资产的长期身份立起来。
 */
import { addAssetVersion, archiveAsset, getAsset, importAsset, listAssets, registerAssetFromLayer, updateAsset } from '../core/assets.js'
import { importSpriteBundle } from '../core/sprite-assets.js'
import { getTask } from '../core/workspace.js'
import { spriteFrameHistory, spriteFrameHistorySummary, spriteSubject } from '../domain/sprite-deliverable.js'
import { restoreSpriteFrameRevision } from '../domain/sprite-frame-edit.js'
import { runSpriteImportCapability } from '../domain/sprite-import-runner.js'
import { runSpriteExportCapability } from '../domain/sprite-export-runner.js'
import {
  addAssetCollectionItems, createAssetCollection, deleteAssetCollection, getAssetCollection,
  listAssetCollections, removeAssetCollectionItems, updateAssetCollection,
} from '../domain/asset-collections.js'

export function createAssetToolDefs(deps) {
  const { commitWorkspace, resolveWorkspace, sessionOf, text } = deps

  return [
    {
      name: 'asset_import',
      description: '把外部图片、音频、视频或字体导入工作区资产池（图片 png/jpg/webp/bmp；音频 wav/mp3/m4a/aac/ogg/flac/webm；视频 mp4/mov/m4v/mkv/avi；字体 ttf/otf；按 sha256 去重，已有同内容复用）。字体作为 assetType=font 的资产；audio/video 自动探测事实，font 只验 TTF/OTF 文件头。资产可带 alias/tags/role/status/notes；从 workbench 过程层导入会记录 source.workbench；文件复制进资产池。video 资产可用 scene_apply add_clip 加入视觉轨（sourceInMs/speed/loop）。字体资产可在 code layer text op 用 font:"asset:as-0001@v1" 引用。多个文件用 asset_import_many 批量导入。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', description: '图片 / 音频 / 视频 / TTF-OTF 字体绝对路径。' },
          alias: { type: 'string', description: '别名（唯一）；省略取文件名。' },
          name: { type: 'string', description: '展示名。' },
          role: { type: 'string', description: '角色/类型（character/background/prop/ref…）。' },
          tags: { type: 'array', items: { type: 'string' }, description: '标签数组。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: '状态，默认 draft。' },
          notes: { type: 'string', description: '资产笔记。' },
        },
        required: ['path'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产：' + v.asset.id + ' · ' + v.asset.alias + (v.asset.assetType === 'audio' && v.version ? ' · 音频 ' + Number(v.version.durationMs || 0) / 1000 + 's' : '') + (v.asset.assetType === 'video' && v.version ? ' · 视频 ' + Number(v.version.durationMs || 0) / 1000 + 's · ' + v.version.fps + 'fps' : '') + (v.created ? '（新建）' : '（复用已有同内容）')) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const result = importAsset(workspaceDir, String(args.path || ''), {
          alias: args.alias, name: args.name, role: args.role, tags: args.tags, status: args.status, notes: args.notes,
          source: { kind: 'import' },
        })
        const commit = result.created ? await commitWorkspace(workspaceDir, 'asset import ' + result.asset.id) : { ok: true, message: '已有同内容，复用' }
        return { asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'asset_import_many',
      description: '批量把多个外部文件导入资产池（图片/音频/视频/TTF-OTF 字体，类型自动识别；逐项 sha256 去重）。items 可以是 path 字符串或 {path, alias, name, role, tags, status, notes}；也可用 paths 简写 + 公共 role/tags/status/notes。按条返回 assetId / created / error；同一批只做一次 git 提交。部分失败不拖累其他文件，重试幂等（同 sha 复用已有资产）。返回的 assetId 可直接用于 scene_apply 批量 add_clip；字体资产可用于 code layer 的 font 引用。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          items: {
            type: 'array', minItems: 1, maxItems: 100,
            items: {
              anyOf: [
                { type: 'string' },
                {
                  type: 'object', additionalProperties: false,
                  properties: {
                    path: { type: 'string' }, alias: { type: 'string' }, name: { type: 'string' },
                    role: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } },
                    status: { type: 'string', enum: ['draft', 'approved', 'deprecated'] }, notes: { type: 'string' },
                  },
                  required: ['path'],
                },
              ],
            },
            description: '逐项文件；字符串按 path 处理，对象可带各自的元数据。',
          },
          paths: { type: 'array', items: { type: 'string' }, maxItems: 100, description: '简写：路径数组；与 items 二选一。' },
          role: { type: 'string', description: '公共 role（item.role 覆盖；例如 audio 可给 bgm / sfx / voice）。' },
          tags: { type: 'array', items: { type: 'string' }, description: '公共 tags（item.tags 覆盖）。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: '公共 status（item.status 覆盖）；默认 draft。' },
          notes: { type: 'string', description: '公共 notes（item.notes 覆盖）。' },
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text(
          '批量导入 ' + v.requested + '：新建 ' + v.created + ' · 复用 ' + v.reused + ' · 失败 ' + v.failed
          + (v.commit ? '\n提交：' + v.commit : '')
          + '\n' + (v.items || []).map((item) => item.ok
            ? '  ✓ ' + item.path + ' → ' + item.assetId + ' · v' + item.version + ' · ' + item.assetType + (item.durationMs ? ' ' + Math.round(Number(item.durationMs) / 10) / 100 + 's' : '') + (item.created ? '' : '（复用）')
            : '  ✗ ' + item.path + ' — ' + item.error).join('\n'),
        ),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const rawItems = Array.isArray(args.items) ? args.items : []
        const rawPaths = Array.isArray(args.paths) ? args.paths : []
        if (rawItems.length && rawPaths.length) throw new Error('asset_import_many: items 与 paths 只能给一个')
        if (!rawItems.length && !rawPaths.length) throw new Error('asset_import_many 需要非空 items 或 paths')
        const entries = rawItems.length ? rawItems : rawPaths
        if (entries.length > 100) throw new Error('asset_import_many 单次最多 100 个文件（当前 ' + entries.length + '）；请分批')
        const items = []
        let created = 0
        let reused = 0
        let failed = 0
        for (let index = 0; index < entries.length; index += 1) {
          const raw = entries[index]
          const item = typeof raw === 'string' ? { path: raw } : (raw && typeof raw === 'object' ? raw : {})
          const filePath = String(item.path || '').trim()
          if (!filePath) {
            failed += 1
            items.push({ index, ok: false, path: '', error: '缺少 path' })
            continue
          }
          try {
            const result = importAsset(workspaceDir, filePath, {
              alias: item.alias !== undefined ? item.alias : undefined,
              name: item.name !== undefined ? item.name : undefined,
              role: item.role !== undefined ? item.role : args.role,
              tags: item.tags !== undefined ? item.tags : args.tags,
              status: item.status !== undefined ? item.status : args.status,
              notes: item.notes !== undefined ? item.notes : args.notes,
              source: { kind: 'import' },
            })
            if (result.created) created += 1
            else reused += 1
            const version = result.version || {}
            const asset = result.asset || {}
            items.push({
              index, ok: true, path: filePath, assetId: asset.id, assetType: asset.assetType,
              alias: asset.alias, version: Number(version.version) || Number(asset.currentVersion) || 1,
              created: Boolean(result.created), ...(version.durationMs !== undefined ? { durationMs: Number(version.durationMs) } : {}),
            })
          } catch (error) {
            failed += 1
            items.push({ index, ok: false, path: filePath, error: String((error && error.message) || error).slice(0, 500) })
          }
        }
        let commit = ''
        if (created > 0) {
          try {
            const c = await commitWorkspace(workspaceDir, 'asset import batch ' + created + ' new')
            commit = c.ok ? (c.message || '已提交') : c.message
          } catch (error) { commit = '提交失败：' + String((error && error.message) || error) }
        }
        return { ok: failed === 0, requested: entries.length, created, reused, failed, items, commit }
      },
    },
    {
      name: 'asset_import_sprite',
      description: '导入规范精灵包目录（manifest.json + 同画布 RGBA PNG 帧序列）为 sprite 资产；帧成为图片资产（frame），精灵引用有序帧版本。只接受规范包，不解析 GIF/Aseprite；外部格式转换由智能体负责。同 sourceKey + 新 digest 给同一精灵追版本，同 digest 复用。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', description: '规范精灵包目录绝对路径（含 manifest.json 和 frames/）。' },
          alias: { type: 'string', description: '别名；省略取 manifest.name 或目录名。' },
          name: { type: 'string', description: '展示名；省略取 manifest.name。' },
          role: { type: 'string', description: '角色标签，默认 sprite。' },
          tags: { type: 'array', items: { type: 'string' }, description: '标签数组。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: '状态，默认 draft。' },
          notes: { type: 'string', description: '资产笔记。' },
          sourceKey: { type: 'string', description: '外部稳定来源标识；同 sourceKey 再次导入时追版本。' },
        },
        required: ['path'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('精灵资产：' + v.asset.id + ' · ' + v.asset.alias + ' · v' + v.version.version + ' · ' + v.version.frames.length + ' 帧' + (v.versionCreated ? (v.created ? '（新建）' : '（追加版本）') : '（复用已有同内容）')) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const opts = {}
        for (const key of ['alias', 'name', 'role', 'tags', 'status', 'notes', 'sourceKey']) if (args[key] !== undefined) opts[key] = args[key]
        const result = importSpriteBundle(workspaceDir, String(args.path || ''), opts)
        const commit = result.versionCreated ? await commitWorkspace(workspaceDir, 'asset sprite import ' + result.asset.id + ' v' + result.version.version) : { ok: true, message: '同内容，复用' }
        return { ...result, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'sprite_import',
      description: '通过工作区注册的 sprite-import 能力导入外部精灵包（如 Cadenza sprite-skin）。能力脚本负责把外部格式转成规范精灵包；插件校验、导入资产并记 sprite-import 记录（能力/脚本 sha/输入 digest/参数）。先 assets_capability register kind=sprite-import。资产池层，不走 task_capability/task 轮次。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          capability: { type: 'string', description: '已注册的 sprite-import 能力名（如 cadenza-sprite-skin）。' },
          input: { type: 'string', description: '外部精灵包路径（目录或文件绝对路径）。' },
          params: { type: 'object', description: '传给能力脚本的参数（按该能力 paramsHint）。' },
        },
        required: ['capability', 'input'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('精灵导入 ' + v.record.id + ' · ' + v.record.capability + ' · ' + v.record.outputs.length + ' 个输出 · ' + v.record.outputs.filter((row) => row.versionCreated).length + ' 个新版本') },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const { record } = await runSpriteImportCapability({
          workspaceDir, capability: String(args.capability || ''), input: String(args.input || ''), params: args.params || {},
        })
        const commit = await commitWorkspace(workspaceDir, 'asset sprite capability import ' + record.id)
        return { record, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'sprite_export',
      description: '用工作区注册的 sprite-export 能力导出一个已确认的精灵资产版本（默认 currentVersion）。插件把版本复制成只读规范快照交给脚本，校验输出文件并写 sprite-exports/<id>/ + 导出记录（.assetstudio/sprite-exports.json）；格式知识全在能力脚本。需先 assets_capability register kind=sprite-export。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          capability: { type: 'string', description: '已注册的 sprite-export 能力名。' },
          assetId: { type: 'string', description: '已确认的精灵资产 id（status 必须为 approved）。' },
          version: { type: 'number', description: '要导出的版本号；省略用 currentVersion。' },
          params: { type: 'object', description: '传给导出能力脚本的参数（按 paramsHint）。' },
        },
        required: ['capability', 'assetId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('精灵导出 ' + v.record.id + ' · ' + v.record.assetId + ' v' + v.record.assetVersion + ' · ' + v.record.files.length + ' 个文件 · ' + v.record.dir) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const { record } = await runSpriteExportCapability({
          workspaceDir, capability: String(args.capability || ''), assetId: String(args.assetId || ''),
          version: args.version === undefined ? null : Number(args.version), params: args.params || {},
        })
        const commit = await commitWorkspace(workspaceDir, 'asset sprite export ' + record.id)
        return { record, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'sprite_frame_history',
      description: '读精灵任务某一帧的版本历史（只读）。不给 frameIndex：只返回有多个版本的帧摘要（changedFrames: frameIndex/revisionCount/currentRevision/currentSha256）。给 frameIndex（0 起）：返回该帧全部 frameRevision，含 sha、帧资产、引入/最后出现 spriteVersion、是否当前、source 等。用 frameRevision + expectedSpriteVersion 调 sprite_frame_restore。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: 'sprite 任务 id，如 t-012。' },
          frameIndex: { type: 'integer', description: '帧 index（0 起）；省略只返回有历史的帧摘要。' },
        },
        required: ['taskId'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => {
          if (v.revisions) {
            return text('精灵帧历史 ' + v.taskId + ' · index ' + v.frameIndex + ' · ' + v.revisions.map((row) => 'R' + row.frameRevision + (row.isCurrent ? '(当前)' : '') + ' ' + String(row.sha256 || '').slice(0, 8)).join(' → '))
          }
          const changed = ((v.frameHistory && v.frameHistory.changedFrames) || []).map((item) => 'index ' + item.frameIndex + ' ' + item.revisionCount + '版(当前R' + item.currentRevision + ')').join('、')
          return text('精灵帧历史 ' + v.taskId + ' · 有历史的帧：' + (changed || '无（都只有 1 版）'))
        },
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const task = getTask(workspaceDir, String(args.taskId || ''))
        if (task.deliverableKind !== 'sprite') throw new Error('这个任务不是精灵交付任务：' + task.id)
        const subject = spriteSubject(workspaceDir, task.spriteAssetId)
        const base = { taskId: task.id, assetId: subject.asset.id, spriteVersion: Number(subject.version.version) }
        if (args.frameIndex === undefined) {
          return { ...base, frameHistory: spriteFrameHistorySummary(task, workspaceDir) }
        }
        const index = Number(args.frameIndex)
        if (!Number.isInteger(index) || index < 0) throw new Error('frameIndex 必须是非负整数')
        const revisions = spriteFrameHistory(task, workspaceDir)[index]
        if (!revisions) throw new Error('这个精灵没有 index ' + index + ' 帧')
        return {
          ...base, frameIndex: index,
          revisions: revisions.map((row) => ({
            frameRevision: Number(row.revision), frameIndex: Number(row.index), isCurrent: row.isCurrent === true,
            sha256: String(row.sha256 || ''), frameAssetId: String(row.assetId || ''), frameAssetVersion: Number(row.assetVersion),
            introducedInSpriteVersion: Number(row.introducedInSpriteVersion), lastSeenInSpriteVersion: Number(row.lastSeenInSpriteVersion),
            source: row.source || null, createdAt: String(row.createdAt || ''), exists: row.exists === true,
            ...(row.repeatsRevision ? { repeatsFrameRevision: Number(row.repeatsRevision) } : {}),
          })),
        }
      },
    },
    {
      name: 'sprite_frame_restore',
      description: '用精灵任务某一帧的历史 frameRevision 生成新的 spriteVersion（不 rollback、不改旧版和旧文件；旧确认失效，需要重新确认）。要求当前没有待保存工作副本，所选帧内容与当前不同；expectedSpriteVersion 必须等于当前 spriteVersion，否则拒绝并要求重读。先用 sprite_frame_history 查 frameRevision。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: 'sprite 任务 id，如 t-012。' },
          frameIndex: { type: 'integer', description: '帧 index（0 起）。' },
          frameRevision: { type: 'integer', description: 'sprite_frame_history 返回的该帧 frameRevision（R1=1）。' },
          expectedSpriteVersion: { type: 'integer', description: '读历史时 task_get.deliverable.spriteVersion；不匹配则拒绝，防并发改动。' },
        },
        required: ['taskId', 'frameIndex', 'frameRevision', 'expectedSpriteVersion'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text('已用 R' + v.frameRevision + ' 生成 ' + v.assetId + ' v' + v.spriteVersion + '（新版本仍需重新确认）'),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        return await restoreSpriteFrameRevision({
          workspaceDir, taskId: String(args.taskId || ''), frameIndex: args.frameIndex,
          revision: args.frameRevision, expectedSpriteVersion: args.expectedSpriteVersion, by: 'agent',
        })
      },
    },
    {
      name: 'asset_register',
      description: '把当前任务某一轮的某一层登记为资产（只复制图片字节，不带 bbox/trim/层序）。同一文件按 sha256 复用已有资产。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          taskId: { type: 'string', description: '任务 id。' },
          resultId: { type: 'string', description: '轮次 id，如 sr-0014。' },
          index: { type: 'integer', description: '层号。' },
          alias: { type: 'string', description: '别名；省略取层名或 sr-xxxx#n。' },
          name: { type: 'string', description: '展示名。' },
          role: { type: 'string', description: '角色/类型。' },
          tags: { type: 'array', items: { type: 'string' }, description: '标签数组。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: '状态，默认 draft。' },
          notes: { type: 'string', description: '资产笔记。' },
        },
        required: ['taskId', 'resultId', 'index'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产：' + v.asset.id + ' · ' + v.asset.alias + (v.created ? '（新建）' : '（复用已有同内容）')) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const result = registerAssetFromLayer(workspaceDir, String(args.taskId), String(args.resultId), Number(args.index), {
          alias: args.alias, name: args.name, role: args.role, tags: args.tags, status: args.status, notes: args.notes,
        })
        const commit = result.created ? await commitWorkspace(workspaceDir, 'asset register ' + result.asset.id) : { ok: true, message: '已有同内容，复用' }
        return { asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'asset_list',
      description: '列出工作区资产池（可按 status / role / tag / query / assetType / collection 过滤；assetType 可用 image/sprite/audio/video/font）。collection 传 collectionId 或 name，只列该组内 pin 的资产并给 collectionVersion / collectionVersionOutdated；按 collection 过滤时默认保留组内已弃用资产（显式 status 可再滤）。默认不包含已弃用资产；回收站请显式传 status:"deprecated"。只返回摘要（id/alias/状态/标签/尺寸/sha），不返回全部版本和轮次；精灵显示帧数/fps/loop/digest；音频显示 durationMs/sampleRate/channels/codec/mime/bitRate；视频显示 durationMs/fps/frameCount/codec/container/hasAudio。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          query: { type: 'string', description: '按 id/别名/名字/角色/标签搜索。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: '按状态过滤。' },
          role: { type: 'string', description: '按角色过滤。' },
          tag: { type: 'string', description: '按标签过滤。' },
        assetType: { type: 'string', enum: ['image', 'sprite', 'audio', 'video', 'font'], description: '按资产类型过滤（image / sprite / audio / video / font）。' },
          collection: { type: 'string', description: '可选：Collection 的 collectionId 或 name；只列其成员（pin 版本见 collectionVersion）。' },
        },
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产 ' + v.assets.length + ' 个：' + v.assets.map((asset) => asset.id + '·' + asset.alias + '[' + asset.status + ']' + (asset.assetType === 'audio' && asset.durationMs ? '·' + asset.durationMs + 'ms' : '')).join('、')) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const collectionRef = String(args.collection || '').trim()
        const collectionView = collectionRef ? getAssetCollection(workspaceDir, collectionRef) : null
        const filter = { ...args }
        delete filter.collection
        if (collectionView && args.status === undefined) filter.includeDeprecated = true
        let assets = listAssets(workspaceDir, filter).map((asset) => {
          const current = (asset.versions || []).find((v) => Number(v.version) === Number(asset.currentVersion)) || {}
          return {
            id: asset.id, assetType: asset.assetType || 'image', alias: asset.alias, name: asset.name, role: asset.role, status: asset.status,
            tags: asset.tags || [], currentVersion: asset.currentVersion, w: current.w, h: current.h, sha256: current.sha256, file: current.file || '',
            ...((asset.assetType || 'image') === 'sprite' ? { frameCount: (current.frames || []).length, fps: current.fps, loop: current.loop, digest: current.digest || '' } : {}),
            ...((asset.assetType || 'image') === 'audio' ? { durationMs: current.durationMs, sampleRate: current.sampleRate, channels: current.channels, codec: current.codec || '', container: current.container || '', bitRate: current.bitRate || null, mime: current.mime || '' } : {}),
            ...((asset.assetType || 'image') === 'video' ? { durationMs: current.durationMs, fps: current.fps, fpsRational: current.fpsRational || '', frameCount: current.frameCount, rotation: current.rotation || 0, codec: current.codec || '', audioCodec: current.audioCodec || '', hasAudio: Boolean(current.hasAudio), sampleRate: current.sampleRate || null, channels: current.channels || null, container: current.container || '', bitRate: current.bitRate || null, mime: current.mime || '' } : {}),
            source: asset.source || null, updatedAt: asset.updatedAt,
          }
        })
        if (collectionView) {
          const pinned = new Map(collectionView.items.map((item) => [String(item.assetId), item]))
          assets = assets.filter((asset) => pinned.has(String(asset.id))).map((asset) => ({
            ...asset,
            collectionVersion: pinned.get(String(asset.id)).assetVersion,
            collectionVersionOutdated: pinned.get(String(asset.id)).versionOutdated === true,
          }))
        }
        return { assets, count: assets.length, ...(collectionView ? { collection: { collectionId: collectionView.collectionId, name: collectionView.name, status: collectionView.status, itemCount: collectionView.itemCount, warnings: collectionView.warnings } } : {}) }
      },
    },
    {
      name: 'asset_collection',
      description: '资产 Collection（组）管理：workspace 级命名资产包，成员 pin 到 assetId@assetVersion；同一资产可进多个组。action: list/get/create/update/add_items/remove_items/delete。用来表达「EP02 · 说话场基准包」「EP02 · 当前成片用」「EP02 · 作废」等明确成员关系，不靠 approved/draft 猜。数据存 .assetstudio/collections.json。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['list', 'get', 'create', 'update', 'add_items', 'remove_items', 'delete'], description: 'list/get 只读；其余写。' },
          collection: { type: 'string', description: 'collectionId 或 name；get/update/add_items/remove_items/delete 需要。' },
          collectionId: { type: 'string', description: 'create 可选自定义 id（字母数字开头，1–80 位）；省略自动 col-0001。' },
          name: { type: 'string', description: 'create 必填；update 可改名。' },
          note: { type: 'string', description: '可选说明。' },
          status: { type: 'string', enum: ['active', 'reference', 'deprecated'], description: '显式集合状态，默认 active；不改变资产本身 status。' },
          query: { type: 'string', description: 'list 可选：按 id/name/note 搜索。' },
          items: { type: 'array', description: 'create/add_items：字符串 assetId，或 {assetId,assetVersion?,note?}；未给版本则 pin currentVersion。同一 assetId 在一个 collection 只保留一条（再加同 id 更新版本）。', items: { anyOf: [{ type: 'string' }, { type: 'object', additionalProperties: true }] } },
          assetIds: { type: 'array', items: { type: 'string' }, description: 'remove_items：要移除的 assetId 数组（可带 @vN，只按 assetId）。' },
        },
        required: ['action'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: {} },
        render: (_a, v) => text(v.text || ''),
      },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const action = String(args.action || '')
        const linesOf = (view) => {
          const lines = [view.collectionId + '「' + view.name + '」 · ' + view.status + ' · ' + view.itemCount + ' 项' + ((view.warnings || []).length ? ' · ⚠ ' + view.warnings.join('；') : '') + (view.note ? '\n  ' + view.note : '')]
          for (const item of view.items || []) lines.push('  - ' + item.assetId + '@v' + item.assetVersion + (item.alias ? ' ' + item.alias : '') + (item.note ? ' · ' + item.note : '') + (item.versionOutdated ? '（当前 v' + item.currentVersion + '）' : '') + (!item.exists ? ' ⚠ 资产不存在' : (!item.versionExists ? ' ⚠ 版本不存在' : '')))
          return lines.join('\n')
        }
        const commitText = (commit) => commit && commit.ok ? (commit.message || '已提交') : String(commit && commit.message || '')
        if (action === 'list') {
          const collections = listAssetCollections(workspaceDir, { status: args.status, query: args.query })
          const txt = collections.length ? collections.map(linesOf).join('\n') : '没有 Collection。用 asset_collection({action:"create",name:"...",items:[...]}) 建一个。'
          return { action, count: collections.length, collections, text: '资产 Collection ' + collections.length + ' 个：\n' + txt }
        }
        if (action === 'get') {
          const collection = getAssetCollection(workspaceDir, String(args.collection || ''))
          return { action, collection, text: linesOf(collection) }
        }
        if (action === 'create') {
          const collection = createAssetCollection({ workspaceDir, collectionId: args.collectionId, name: args.name, note: args.note, status: args.status, items: args.items, by: 'agent' })
          const commit = await commitWorkspace(workspaceDir, 'asset collection create ' + collection.collectionId)
          return { action, collection, commit: commitText(commit), text: '已创建 Collection ' + collection.collectionId + '「' + collection.name + '」：\n' + linesOf(collection) + '\n' + commitText(commit) }
        }
        if (action === 'update') {
          const collection = updateAssetCollection({ workspaceDir, collection: String(args.collection || ''), patch: { name: args.name, note: args.note, status: args.status } })
          const commit = await commitWorkspace(workspaceDir, 'asset collection update ' + collection.collectionId)
          return { action, collection, commit: commitText(commit), text: '已更新 Collection：\n' + linesOf(collection) + '\n' + commitText(commit) }
        }
        if (action === 'add_items') {
          const collection = addAssetCollectionItems({ workspaceDir, collection: String(args.collection || ''), items: args.items })
          const commit = await commitWorkspace(workspaceDir, 'asset collection add_items ' + collection.collectionId)
          return { action, collection, commit: commitText(commit), text: '已加入资产：\n' + linesOf(collection) + '\n' + commitText(commit) }
        }
        if (action === 'remove_items') {
          const collection = removeAssetCollectionItems({ workspaceDir, collection: String(args.collection || ''), assetIds: args.assetIds })
          const commit = await commitWorkspace(workspaceDir, 'asset collection remove_items ' + collection.collectionId)
          return { action, collection, commit: commitText(commit), text: '已移除资产：\n' + linesOf(collection) + '\n' + commitText(commit) }
        }
        if (action === 'delete') {
          const removed = deleteAssetCollection({ workspaceDir, collection: String(args.collection || '') })
          const commit = await commitWorkspace(workspaceDir, 'asset collection delete ' + removed.collectionId)
          return { action, ...removed, commit: commitText(commit), text: '已删除 Collection ' + removed.collectionId + '「' + removed.name + '」\n' + commitText(commit) }
        }
        throw new Error('asset_collection action 只能是 list/get/create/update/add_items/remove_items/delete')
      },
    },
    {
      name: 'asset_get',
      description: '读一个资产：版本、来源、文件路径、被哪些任务输入引用。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: { assetId: { type: 'string', description: '资产 id，如 as-0007。' } },
        required: ['assetId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产：' + v.asset.id + ' · ' + v.asset.alias + ' · v' + v.asset.currentVersion) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const info = getAsset(workspaceDir, String(args.assetId))
        return { asset: info.asset, versions: info.versions, usedBy: info.usedBy }
      },
    },
    {
      name: 'asset_update',
      description: '更新资产元数据：alias / name / role / tags / status / notes。不修改文件，不追加版本。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          assetId: { type: 'string', description: '资产 id。' },
          alias: { type: 'string' }, name: { type: 'string' }, role: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'] },
          notes: { type: 'string' },
        },
        required: ['assetId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产已更新：' + v.asset.id + ' · ' + v.asset.alias + '[' + v.asset.status + ']') },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const patch = {}
        for (const key of ['alias', 'name', 'role', 'tags', 'status', 'notes']) if (args[key] !== undefined) patch[key] = args[key]
        const asset = updateAsset(workspaceDir, String(args.assetId), patch)
        const commit = await commitWorkspace(workspaceDir, 'asset update ' + asset.id)
        return { asset, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'asset_archive',
      description: '弃用资产（status=deprecated）。文件与历史版本保留，已有引用仍可解析。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: { assetId: { type: 'string' } },
        required: ['assetId'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产已弃用：' + v.asset.id + ' · ' + v.asset.alias) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const asset = archiveAsset(workspaceDir, String(args.assetId))
        const commit = await commitWorkspace(workspaceDir, 'asset archive ' + asset.id)
        return { asset, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
    {
      name: 'asset_add_version',
      description: '给已有资产追加一个版本（旧版本文件与输入引用保留；同 sha 不重复追加）。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          assetId: { type: 'string' },
          path: { type: 'string', description: '新版本图片/音频/视频绝对路径（类型须与现有资产一致）。' },
          notes: { type: 'string' },
        },
        required: ['assetId', 'path'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text('资产 ' + v.asset.id + ' → v' + v.version.version + (v.created ? '' : '（同 sha，复用）')) },
      async execute(args, exec) {
        const sessionId = sessionOf(exec)
        const { workspaceDir } = resolveWorkspace(sessionId)
        const result = addAssetVersion(workspaceDir, String(args.assetId), String(args.path || ''), { notes: args.notes, source: { kind: 'version' } })
        const commit = result.created ? await commitWorkspace(workspaceDir, 'asset version ' + result.asset.id + ' v' + result.version.version) : { ok: true, message: '同内容，复用' }
        return { asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message }
      },
    },
  ]
}
