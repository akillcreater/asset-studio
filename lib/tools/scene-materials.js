/**
 * 导演台素材库工具（B-82 / v0 纯代码素材，B-110 / v1 资产型素材）。
 * scene_material：列出 / 查看 / 从 scene codeLayers 或 clips 创建 / 确认 / 更新元数据 / 发新版 / 下架 / 引入
 * scene_material_group：素材库分类群组（不是 scene.groups）
 */
import {
  addSceneMaterialVersion, confirmSceneMaterial, createSceneMaterialFromTask, createSceneMaterialGroup,
  deleteSceneMaterialGroup, deprecateSceneMaterial, getSceneMaterial, insertSceneMaterial, listSceneMaterialGroups,
  listSceneMaterials, updateSceneMaterialGroup, updateSceneMaterialMeta,
} from '../domain/scene-materials.js'

function compactMaterial(m) {
  return m.materialId + '@v' + m.currentVersion + ' · ' + m.name + ' [' + m.status + (m.versionStatus && m.versionStatus !== m.status ? '/' + m.versionStatus : '') + ']'
    + ' · ' + (m.canvas ? m.canvas.w + '×' + m.canvas.h : '?')
    + ' · ' + (m.kind === 'asset' ? '资产型' : '纯代码') + ' · ' + m.itemCount + ' 项 · ' + m.durationFrames + ' 帧'
    + (m.groupNames && m.groupNames.length ? ' · 群组 ' + m.groupNames.join('/') : '')
    + (m.tags && m.tags.length ? ' · 标签 ' + m.tags.join('/') : '')
    + (m.compatibility ? (m.compatibility.ok ? ' · 当前画布适用' : ' · ⚠ ' + m.compatibility.reasons.map((r) => r.message).join('；')) : '')
}

function renderMaterialList(materials) {
  if (!materials.length) return '导演台素材 0 个（scene_material create：layerIds 建纯代码素材，clipIds 建资产型素材）'
  return ['导演台素材 ' + materials.length + ' 个（纯代码 / 资产型；group/tags：scene_material_group；确认后才可引入）']
    .concat(materials.map((m) => '· ' + compactMaterial(m))).join('\n')
}

export function createSceneMaterialToolDefs(deps) {
  const { commitWorkspace, resolveWorkspace, sessionOf, text } = deps
  const wsOf = (exec) => resolveWorkspace(sessionOf(exec)).workspaceDir

  return [
    {
      name: 'scene_material',
      description: '导演台素材库（workspace 级）：纯代码素材（layerIds，v0）与资产型素材（clipIds，v1）。流程：create 建 draft → confirm（必须写 note）→ 同画布场景 insert 当前帧；改素材用 new_version 出新 draft 再确认；deprecate 下架。资产型素材从 visual/audio clips 快照：assetId@version 必为 approved，记录 clip 的放置与帧参数，引入时以 add_clip 新 clipId 还原并带 material provenance；不改 scene.durationFrames、不裁剪；超界返回 overflowFrames。被未下架素材引用的资产不能弃用/移入回收站（先下架素材）。list/get 只读；其它 action 自动提交 workspace。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['list', 'get', 'create', 'update', 'confirm', 'new_version', 'deprecate', 'insert'] },
          materialId: { type: 'string', description: '素材 id（如 sm-0001）或 name；insert/get 需要。' },
          taskId: { type: 'string', description: 'create/new_version 的源场景（取 codeLayers 或 clips）；insert 的目标场景；list/get 可选：给 list/get 时附当前画布兼容评估。' },
          layerIds: { type: 'array', items: { type: 'string' }, description: 'create/new_version：纯代码素材的 codeLayer id 列表；顺序即绘制顺序；省略且未给 clipIds =该场景全部代码层。' },
          clipIds: { type: 'array', items: { type: 'string' }, description: 'create/new_version：资产型素材的 visual/audio clipId 列表，与 layerIds 二选一；引用的资产及版本必须 approved。' },
          name: { type: 'string', description: 'create 必填；update 可改名。' },
          note: { type: 'string', description: 'note；confirm 时必填作为确认依据；new_version 可附版本说明。' },
          tags: { type: 'array', items: { type: 'string' }, description: 'update/create 可选；自由标签。' },
          groupIds: { type: 'array', items: { type: 'string' }, description: 'create/update 可选：素材库分类群组 id（先用 scene_material_group list/create）；传 [] 清空。' },
          status: { type: 'string', enum: ['draft', 'approved', 'deprecated'], description: 'list 过滤用；缺省全部。' },
          groupId: { type: 'string', description: 'list 过滤用：群组 id 或 name。' },
          tag: { type: 'string', description: 'list 过滤用：标签。' },
          query: { type: 'string', description: 'list 过滤用：id/name/note/标签/群组名。' },
          version: { type: 'integer', minimum: 1, description: 'confirm/insert 可选：指定版本（默认 currentVersion）。' },
          atFrame: { type: 'integer', minimum: 0, description: 'insert：起始播放头帧（默认 0）；素材内相对 startFrame 会加到这个帧。' },
          expectedSceneRevision: { type: 'integer', minimum: 0, description: 'insert 可选：乐观锁，scene_get/task_get 的当前 scene revision。' },
          includeCode: { type: 'boolean', description: 'get 可选（默认 true）：false 时 items 不带源码。' },
        },
        required: ['action'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const workspaceDir = wsOf(exec)
        const action = String(args.action || '')
        const by = 'agent'
        if (action === 'list') {
          const materials = listSceneMaterials(workspaceDir, {
            status: args.status, tag: args.tag, groupId: args.groupId, query: args.query,
            ...(args.taskId ? { taskId: args.taskId } : {}),
          })
          return { action, materials, count: materials.length, text: renderMaterialList(materials) }
        }
        if (action === 'get') {
          const material = getSceneMaterial(workspaceDir, String(args.materialId || ''), { taskId: args.taskId, includeCode: args.includeCode !== false })
          const lines = ['导演台素材：' + compactMaterial(material)]
          if (material.note) lines.push('说明：' + material.note)
          for (const version of material.versions || []) {
            lines.push('v' + version.version + ' [' + version.status + '] · ' + (version.kind === 'asset' ? '资产型' : '纯代码') + ' · ' + version.items.length + ' 项 · ' + version.durationFrames + ' 帧 · 来自 ' + String(version.source && version.source.taskId || '?') + ' r' + String((version.source && version.source.sceneRevision) ?? '?') + (version.approveNote ? ' · 确认依据：' + version.approveNote : ''))
            for (const item of version.items || []) {
              if (item.assetId) lines.push('  ' + item.itemId + ' ← ' + String(item.sourceClipId || '?') + ' · ' + item.track + ' · ' + item.assetId + '@v' + item.assetVersion + ' · 相对帧 ' + item.startFrame + '–' + (item.startFrame + item.durationFrames - 1))
              else lines.push('  ' + item.itemId + ' ← ' + item.sourceLayerId + ' · 相对帧 ' + item.startFrame + '–' + (item.startFrame + item.durationFrames - 1) + ' · 参数 ' + Object.keys(item.params || {}).length + ' 键' + (item.code === undefined ? '' : ' · 源码 ' + item.code.length + ' 字符'))
            }
          }
          if (material.compatibility) lines.push(material.compatibility.ok ? '当前画布：适用' : '当前画布：⚠ ' + material.compatibility.reasons.map((r) => r.message).join('；'))
          return { action, material, text: lines.join('\n') }
        }
        if (action === 'create') {
          const material = createSceneMaterialFromTask({ workspaceDir, taskId: String(args.taskId || ''), layerIds: args.layerIds, clipIds: args.clipIds, name: args.name, note: args.note, tags: args.tags, groupIds: args.groupIds, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material create ' + material.materialId)
          return { action, material, commit, text: '已创建导演台素材（draft，尚未进可用库）：' + compactMaterial(material) + '\n下一步：scene_material({action:"confirm", materialId:"' + material.materialId + '", note:"确认依据"})\n提交：' + commit.message }
        }
        if (action === 'update') {
          const patch = {}
          for (const key of ['name', 'note', 'tags', 'groupIds']) if (args[key] !== undefined) patch[key] = args[key]
          const material = updateSceneMaterialMeta({ workspaceDir, materialId: String(args.materialId || ''), patch, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material update ' + material.materialId)
          return { action, material, commit, text: '已更新导演台素材元数据：' + compactMaterial(material) + '\n提交：' + commit.message }
        }
        if (action === 'confirm') {
          const material = confirmSceneMaterial({ workspaceDir, materialId: String(args.materialId || ''), version: args.version, note: args.note, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material confirm ' + material.materialId + '@v' + material.currentVersion)
          return { action, material, commit, text: '已确认导演台素材 ' + compactMaterial(material) + '\n可用：同画布场景 scene_material({action:"insert", materialId:"' + material.materialId + '", taskId:"...", atFrame:...})\n提交：' + commit.message }
        }
        if (action === 'new_version') {
          const material = addSceneMaterialVersion({ workspaceDir, materialId: String(args.materialId || ''), taskId: String(args.taskId || ''), layerIds: args.layerIds, clipIds: args.clipIds, note: args.note, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material new version ' + material.materialId + '@v' + material.currentVersion)
          return { action, material, commit, text: '已创建新版本（draft，需重新确认）：' + compactMaterial(material) + '\n提交：' + commit.message }
        }
        if (action === 'deprecate') {
          const material = deprecateSceneMaterial({ workspaceDir, materialId: String(args.materialId || ''), note: args.note, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material deprecate ' + material.materialId)
          return { action, material, commit, text: '已下架导演台素材：' + compactMaterial(material) + '（已引入场景的实例不动）\n提交：' + commit.message }
        }
        if (action === 'insert') {
          const result = await insertSceneMaterial({ workspaceDir, taskId: String(args.taskId || ''), materialId: String(args.materialId || ''), version: args.version, atFrame: args.atFrame, expectedSceneRevision: args.expectedSceneRevision, by })
          const insertedIds = result.materialKind === 'asset' ? result.insertedClipIds : result.insertedLayerIds
          const lines = ['已引入素材 ' + result.materialId + '@v' + result.materialVersion + ' → scene r' + result.sceneRevision + '（' + insertedIds.length + (result.materialKind === 'asset' ? ' 个 clip：' : ' 个代码层：') + insertedIds.join('、') + '）',
            '原素材起点 ' + result.atFrame + ' 帧 → 结束 ' + result.endFrame + '（排他）· 场景总帧数保持 ' + result.sceneDurationFrames]
          if (result.overflowFrames > 0) lines.push('⚠ 超出场景结尾 ' + result.overflowFrames + ' 帧：未自动延长/未裁剪定义；如需完整显示请显式把场景时长调到至少 ' + (result.endFrame + 1) + ' 帧')
          lines.push('提交：' + (result.commit || ''))
          return { ...result, text: lines.join('\n') }
        }
        throw new Error('scene_material action 只能是 list/get/create/update/confirm/new_version/deprecate/insert')
      },
    },
    {
      name: 'scene_material_group',
      description: '导演台素材库分类群组（不是 scene.groups）：list/create/update/delete。群组只是分类；一个素材可属多组（在 scene_material create/update 的 groupIds 里设置）；改名/删除群组不动素材版本、不删素材。',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['list', 'create', 'update', 'delete'] },
          groupId: { type: 'string', description: 'update/delete 需要：mg-NNNN（群组 id 或 name 也可）。' },
          name: { type: 'string', description: 'create 必填；update 可改名。' },
          note: { type: 'string', description: '可选说明。' },
        },
        required: ['action'],
      },
      output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
      async execute(args, exec) {
        const workspaceDir = wsOf(exec)
        const action = String(args.action || '')
        const by = 'agent'
        if (action === 'list') {
          const groups = listSceneMaterialGroups(workspaceDir)
          const textOut = groups.length ? ['素材库群组 ' + groups.length + ' 个'].concat(groups.map((g) => '· ' + g.groupId + ' · ' + g.name + ' · ' + g.materialCount + ' 素材' + (g.note ? ' · ' + g.note : ''))).join('\n') : '素材库群组 0 个'
          return { action, groups, count: groups.length, text: textOut }
        }
        if (action === 'create') {
          const group = createSceneMaterialGroup({ workspaceDir, name: args.name, note: args.note, by })
          const commit = await commitWorkspace(workspaceDir, 'scene material group create ' + group.groupId)
          return { action, group, commit, text: '已创建素材库群组 ' + group.groupId + ' · ' + group.name + '\n提交：' + commit.message }
        }
        if (action === 'update') {
          const group = updateSceneMaterialGroup({ workspaceDir, group: String(args.groupId || args.name || ''), patch: { name: args.name, note: args.note } })
          const commit = await commitWorkspace(workspaceDir, 'scene material group update ' + group.groupId)
          return { action, group, commit, text: '已更新素材库群组 ' + group.groupId + ' · ' + group.name + '\n提交：' + commit.message }
        }
        if (action === 'delete') {
          const removed = deleteSceneMaterialGroup({ workspaceDir, group: String(args.groupId || args.name || '') })
          const commit = await commitWorkspace(workspaceDir, 'scene material group delete ' + removed.groupId)
          return { action, ...removed, commit, text: '已删除素材库群组 ' + removed.groupId + ' · ' + removed.name + (removed.affectedMaterialIds.length ? '（从 ' + removed.affectedMaterialIds.length + ' 个素材移除成员）' : '') + '\n提交：' + commit.message }
        }
        throw new Error('scene_material_group action 只能是 list/create/update/delete')
      },
    },
  ]
}
