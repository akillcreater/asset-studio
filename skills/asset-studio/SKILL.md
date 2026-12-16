---
name: asset-studio
description: 资产工作台（图层 / 精灵 / 导演台场景）的生成协议与路由：先用 task_status / task_get 看当前任务，按 deliverableKind 只读对应参考。覆盖图层拆层/生成/导入/合并与确认导出、精灵帧审阅/修改/确认、导演台 scene 编辑/动效/评审/checkpoint。适用于"拆参考图层"、"按参考生成新层/多图合成"、"精灵逐帧审阅与交付"、"导演台 scene 编排与导出"。
---

# 资产工作台 · 路由

**先判断任务属于哪种 deliverableKind，只读对应参考，不要一次加载三份。**

1. `task_status({taskId})`：统一决策卡，先看 completion / checks / nextAction。
2. `task_get({taskId})` 或 `task_get({taskId, detail:"work"})`：卡不够时读任务摘要/轮次；`task_context` 查输入引用与能力清单。
3. 按下表读对应参考（相对本 skill 目录）——只读适用的那一份：

| deliverableKind | 必读 | 用来处理 |
|---|---|---|
| `layer-stack`（默认） | `references/layer-stack.md` | 拆层 / 导入 / 生图 / 合并 / task_keep / task_audit / 图层轮次 |
| `sprite` | `references/sprite.md` | 帧结构 / sprite_get / sprite_review / frame history / restore |
| `scene`（导演台） | `references/scene.md` | scene_get/apply、clip、code layer、motion、review、checkpoint |

- scene 遇到 code ops、文字坐标、alpha、motion `args.*` 等细节时，再读 [`references/scene-cookbook.md`](references/scene-cookbook.md)（约 4.6k 字契约速查；不要读渲染器源码）。
- 不要把三份 reference 全部预加载。哪份没用到就不读。

## 通用协议（三流共享）

- **默认读面**：`task_status` → `task_get(card)` → 只在需要时 `task_get(detail:"work"/"full")` 或 flow 的 overview/list/item。不要先读完整 scene / 全层清单 / 全部帧。
- **读取与确认不是审美**：`task_status` / `scene_status` / `*_review` / probe 返回的是交付 gate / 事实；画面是否好看、节奏是否成立仍需人看或专门 review。
- **写目标**：`task_brief` 写预期目标与验收；后续 `task_status` 只回显 100 字摘要，不重复长文。
- **确认闭环**：`task_confirm` → `task_export` → `task_deliver`。确认必须写有依据的 `note`；内容变了旧确认/导出会过期，按 `nextAction` 走。
- **过程验收**：scene 的 group goal/status/acceptance 只作过程 gate，不计入内容 digest；改验收不会让确认/导出过期，但未通过时 `nextAction` 会先给 `review-groups`。
- **轮次/版本不复写**：重跑是新轮次，旧轮次与旧版本保留；需要回滚看 flow 的 restore/checkpoint。
- **资产池由 Host 维护**：`task_confirm` 后保留层自动入库；改名/标签/版本/迁移看 `asset-studio-assets` skill。`asset_*` 资产池工具不在本页展开。
- **低频管理入口**：`assetstudio_admin({action, params})`；`assetstudio_help({topic:"admin"})` 看 action，`assetstudio_help({topic:"工具名"})` 查完整参数。
- **异常反馈**：写 feedback 目录，不改插件包。见 `feedback/README.md` / `feedback/TEMPLATE.md`，写入 `feedback/inbox/YYYYMMDD-HHMM-<slug>.md`（附 version / session / workspace / 证据），一个文件一个问题。
- **权限**：智能体可自主走完 task_create → 输入/生成 → 选层/编排 → 评审 → confirm → export → deliver；只有在缺关键输入/明确目标/成本分叉很大时停。不要问用户"用哪种生产方式"，能推断就做并说明。

## 工具速查（通用）

| 用途 | 工具 |
|---|---|
| 工作区 | `workspace_*` |
| 任务卡 / 目标 / 输入 | `task_list` / `task_get` / `task_status` / `task_brief` / `task_input` / `task_context` |
| 素材入池 | `asset_import`（单个）/ `asset_import_many`（批量，返回 assetId+durationMs） |
| 秒 ↔ 帧 | `scene_time`（只读）；scene_apply 的 `add_clip` / `update_clip.patch` 也可直接给 startSec/durationSec/endSec/inSec |
| 生成 / 图层生产 | `task_run` / `task_import` / `task_capability` / `task_derive` / `task_merge` / `assetstudio_admin(task_stage_run)` |
| 选层 | `task_keep`；检查 `task_audit` |
| 确认/导出/交付 | `task_confirm` / `task_export` / `task_deliver`；散文件到目录 `task_export_to_dir`；zip 单文件包 `assetstudio_admin(task_publish)` |
| 归档 | `assetstudio_admin(task_archive)`（可选 reason） |

## 面板移交

复制块若带 `[asset-studio] t-…` 与 `[asset-studio] t-…/sr-…`，先 `task_context(taskId, refs)`，核对 `targets[].sha256` 前 8 位一致后再操作；按「需求：」后的句子处理。更多格式见对应 flow reference。
