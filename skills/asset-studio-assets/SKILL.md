---
name: asset-studio-assets
description: asset-studio 的工作区资产池管理——资产 ID、版本、别名/标签/状态、输入池资产引用、任务确认后自动入库、迁移与归档。适用于"资产管理"、"资产改名/打标/弃用"、"查某层是否已入库"；资产生成流程见 asset-studio。
---

# 资产池管理（工作区级）

生成看 `asset-studio`；这里只讲资产身份与管理。

## 身份模型

```
assets.js / assets.json     资产台账
assets/as-0007/v1.png       文件（版本只追加）
assets/as-0007/asset.json   单资产文档
```

优先级：

```
assetId（as-0007） > sha256（内容） > 来源（t-003/sr-0014#0） > 路径
```

- **assetId** 是长期身份
- **sha256** 是内容去重/“是否已入库”的依据
- **alias** 可选；默认空，没有 alias 时显示 `as-0007`
- **source** 只做溯源，不产生依赖
- 宽高恒为文件真实像素；不复制 bbox/trim/层序/确认状态

## 自动入库

`task_confirm` 成功后，Host 自动把 keeps 里的层登记为资产：

```
as-xxxx · status=draft · alias='' · name=''
```

- 同 sha256 复用已有资产，不重复建
- 不自动改名、不打标签、不自动 approved
- 生成主流程**不需要**再调 `asset_register` 管理 action

需要额外资产（不在 keeps 里的层、外部图片）再显式调用（低频管理走 `assetstudio_admin`）：

```
asset_import     外部图片/音频 → 资产池
assetstudio_admin({action:"asset_register",params:{...}})    某任务某轮某层 → 资产
assetstudio_admin({action:"asset_add_version",params:{...}}) 给已有资产追加版本
```

## 生命周期

```
draft → approved → deprecated
           deprecated → draft
```

- 人和智能体都可以确认（`assetstudio_admin({action:"asset_update",params:{assetId:"...",status:"approved"}})`）；没有 note 门槛
- 弃用后恢复为 `draft`（重新审核，不直接回 approved）
- 草稿可以加入输入池；弃用资产不能新建输入引用（已有引用保持）
- 面板详情可编辑 alias / tags / role / notes，执行确认/弃用/恢复

## 输入池引用

`task_input add`：

```
assetId=as-0007              当前版本
assetId=as-0007 version=1    固定旧版本
```

- 输入池条目不复制文件，pin `assetId + assetVersion`
- 跑轮次时 Host 复制快照到 `tasks/<task>/inputs/<resultId>/`
- 源资产以后加 v2/弃用，不影响已跑轮次

## 工具（直接可用的读/导入）

| 工具 | 作用 |
|---|---|
| `asset_list` | 按 status / role / tag / query / assetType / **collection** 过滤 |
| `asset_get` | 版本、来源、被哪些输入引用 |
| `asset_import` | 外部文件入库（sha256 去重） |
| `asset_import_many` | 批量导入多个文件：items/paths → 逐项 assetId（逐项成功/失败，一次提交；同 sha 幂等） |
| `asset_collection` | Collection（组）：list/get/create/update/add_items/remove_items/delete；成员 pin 到 assetId@version |

### Collections（5.41.20）

- workspace 级集合存 `.assetstudio/collections.json`；`asset_collection({action:"create", name:"EP02 · 说话场基准包", items:[{assetId:"as-0039",assetVersion:1,note:"底图"}, "as-0068@v7"]})`
- 不用猜 approved：比如「EP02 · 当前成片用」「EP02 · 说话场基准包」「EP02 · 作废」各是一个 Collection/status；同一资产可入多组，成员 pin `assetId@version`
- `asset_collection({action:"get",collection:"col-0001"})` 看成员/warnings；`asset_list({collection:"EP02 · 说话场基准包"})` 只看该组（返回 collectionVersion、collectionVersionOutdated）
- `asset_collection` 写操作（create/update/add_items/remove_items/delete）自动提交 workspace；`status: active|reference|deprecated` 是集合状态，不改资产

以下管理 action 统一走 `assetstudio_admin({action, params})`（`assetstudio_help({topic:"admin"})` 可看详情）：

| action | 作用 |
|---|---|
| `asset_register` | 任务层登记为资产 |
| `asset_update` | alias / name / role / tags / status / notes |
| `asset_add_version` | 追加版本，旧版本保留 |
| `asset_archive` | status=deprecated；文件与引用保留 |

### 音频资产（5.40.51）

`asset_import({path:"...\\click.wav"})` 也接受音频：wav / mp3 / m4a / aac / ogg / flac / webm。资产 `assetType:"audio"`，默认 `role:"audio"`；版本自动带 `durationMs / sampleRate / channels / codec / container / bitRate / mime`（ffprobe；WAV 有内置兜底）。`asset_list({assetType:"audio"})` 返回这些摘要字段；`asset_get` 返回完整版本事实。

多个同批文件用 `asset_import_many({items:[{path, alias, role, tags, ...}]})`（或 `paths:[...]`）；返回每项的 `assetId`、`created`、`durationMs`。逐项可独立设置 `role`（bgm/sfx/voice）、`alias`、`tags`；部分失败不阻塞其他文件，重试时同 sha 复用已有资产。

- 音频**不能**加入 layer-stack / sprite 任务的输入池（会明确拒绝）；场景任务的输入不走输入池，用 `scene_apply({taskId,ops:[{op:"add_clip",assetId:"as-..."}]})` 把它放进音频轨（pin assetVersion）
- 面板：资产库 →「音频」筛选 →「导入音频」；详情里有音频预览播放器和时长/采样率/声道事实
- 资产版本与图片同规则：sha 去重、版本只追加、旧版保留

### 音频管线能力（5.41.4）

- **音频资产**（`asset_import`）和**音频管线能力**（`assets_capability`）是两件事：前者是入池的 wav/mp3 文件；后者是工作区里可发现的脚本/管线清单
- 音频生产管线用 `assets_capability({action:"register", capability:"...", kind:"audio-pipeline", script:"scripts/audio-pipeline/manifest.json", label:"...", paramsHint:{...}})` 注册；`assets_capability list` 会显示 `[audio-pipeline]`，`paramsHint` 放入口/用法提示
- `audio-pipeline` 只做工作区发现/说明（例如 manifest 里多个 entrypoints）；**不套 `task_capability` 的 layers 输出契约**，也不发全局能力库（v1 多文件清单只支持工作区注册）
- 插件不内置音频生成能力；TTS/句级拼装等由智能体自己注册/调用脚本。**audio-op**（5.41.5）是可执行音频算子，由音频任务的 `audio_run` 调用（`--out`/`--params`，输出多音频轮次）；`audio-pipeline` 只做 manifest 发现，两者分开
- 音频任务的「轮次 + 多音频」见 `asset-studio` skill 的 `references/audio.md`

状态：

```
draft / approved / deprecated
```

弃用不删文件；已有资产引用继续可解析。

## 面板

- 层栈行「入库」：登记当前层；已入库显示静态「已入库」
- 层栈标题栏「资产库」：浏览资产、加入当前任务输入池
- 任务列表工具栏「资产库」：无当前任务时只浏览（不出现加入按钮）
- 输入池显示 `as-xxxx@vN`
- 任务归档：`assetstudio_admin({action:"task_archive",params:{...}})` / 面板「归档/恢复」；归档只加标记

## 迁移

旧工作区 `task.inputs` / `task.reference` → 资产池：

```powershell
node tools/migrate-assets.mjs <workspace>            # dry-run
node tools/migrate-assets.mjs <workspace> --apply    # 备份后写盘
```

- 按 sha256 去重
- 输入改为 `assetId + assetVersion` 引用
- 旧 `refs/` 保留
- 幂等；真实工作区当前已迁移（`看片也做片-资产`，16 个资产）

## 历史确认层补登记

5.39.24 之前的任务，确认时不会自动入库；用一次性脚本补齐（只扫 decisions[].snapshot，ID-only、sha 去重、幂等）：

```powershell
node tools/backfill-confirmed-assets.mjs <workspace>            # dry-run
node tools/backfill-confirmed-assets.mjs <workspace> --apply    # 备份 assets.json 后写盘
```

## 规矩

- 不手改 `.assetstudio/assets.json`；用工具/面板
- 不在资产里塞 bbox/层序/确认信息
- 版本只追加；要改内容用 `assetstudio_admin({action:"asset_add_version",params:{...}})`
- alias 冲突会拒绝；不静默覆盖
- 不把每轮每层自动登记成资产；默认只由 `task_confirm` 或显式登记触发
