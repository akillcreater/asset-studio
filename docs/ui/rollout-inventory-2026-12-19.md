# B-109 第 0 步：UI 规范全站只读盘点

- 日期：2026-12-19
- 状态：只读盘点完成；**未改 UI 代码、未更换控件**
- 关联：`pm/plans/ui-visual-system-rollout.md` · B-109 · D-152
- 依据：`DESIGN.md`、`CONTROL-ROLES.md`、`VISUAL-HIERARCHY.md`、`BUTTON-STYLE.md`、`FIELD-STYLE.md`、`COPY-LANGUAGE.md`

## 1. 结论

```text
任务列表 / 项目看板已经是新的角色、tone/size、type/surface 试点
其余画面主要是旧 variant、旧文字层级、旧 filter 角色；没有逐屏迁移
先清掉规范文档里残留的旧口径，再从共享控件 + 任务详情/输入池试点
```

本文件是**盘点**，不是通过报告。计数是迁移工作量指针，不是 bug 数；未做本轮的真机截图/状态验收。

## 2. 全局事实

扫描范围：`client/src/views` 54 个 JS + `client/src/containers` 4 个 JS（纯静态读取）。

| 项 | 现状 | 说明 |
|---|---|---|
| 新文字/表面角色 | `S.type.*` 只在 5 个文件出现：`Panel`、`TaskBulkBar`、`TaskCard`、`TaskSearchPanel`、`ProjectBoard`；`S.surface.*` 只有 `TaskCard`、`TaskSearchPanel` | 其余画面仍是旧字号/样式写法 |
| 按钮新 API | 主路径（任务列表/看板）已部分用 `tone`/`size` | 其它画面仍大量走旧 `variant` |
| 旧 `variant` | **199 次 / 46 个界面文件**（`mini` 138 次 / 38 文件） | 含 `mini/default/primary/ghost/bare/icon`；这是迁移对象，不等于每个都错 |
| 文字层级 | 非任务列表画面没有 `S.type.*` 角色 | 先把 roles 作为共享默认，再逐屏删字面量 |
| 控件角色 | 资产库仍是 `Btn selected` 当筛选项 | 这是 B-91 明确的旧模式，不是“待审美判断” |
| 文案 | B-108 已覆盖主路径；高级参数/说明仍有 `clip`、`digest`、`sha` 等候选 | `startFrame` / `scale` 等字段名不硬翻 |
| 状态证据 | 旧文档有状态表（workbench / asset-library / deliver-detail / dialogs），但早于新规 | 不能当新规范覆盖；缺 hover / focus / 复位 / 真实截图矩阵 |

### 2.1 旧 `variant` 负载最高的文件（含所有旧 variant）

```text
AssetLibrary 18         SceneMaterialLibrary 15     SpriteTaskView 10
SceneTaskView 9         ReviewView 7                DeliverSection 5
LayerStackRows 5        StackToolbar 5              InputPool 4
SceneCodeLayers 4       SpritePlayer 4              TaskDetail 4
AssetDetail 3           AudioTaskView 3             ExportDirControl 3
FlowBoard 3             Lightbox 3                  PositionModal 3
SceneClipInspector 3    HandoffDialog 2             InputAssetPicker 2
JobQueue 2              PublishDialog 2             ResourcePicker 2
TaskHeader 2            TaskJobs 2                  TaskBatchDialog 2
（其余单文件 1 个的未逐条列出）
```

## 3. 逐屏矩阵

优先级：P0 = 先修规范/共享层，P1 = 第一试点（任务详情 + 输入池），P2 = 其后画面。

| 画面 / 包 | 代码范围 | 现状（盘点证据） | 主要缺口 | 特例 / 风险 | 优先 |
|---|---|---|---|---|---:|
| **任务列表 / 项目看板** | `Panel` 任务列表区、`TaskCard`、`TaskBulkBar`、`TaskSearchPanel`、`ProjectBoard` | `S.type.*` / `tone` / `size` 已在主路径；无旧 `mini`；ProjectBoard 的弹窗标题/说明/四格已中文化；data-probe key 保留旧英文常量 | 无新增 UI 必改项；不要把可选旧 `ghost` 行打开主点一并清掉；保持基线不能回归 | `Panel` 的“编辑器设置”弹窗仍有一个 `variant:'primary'`，它属于设置、不在本题点范围 | — |
| **共享文档口径** | `DESIGN.md`、`patterns.md`、`workbench.md` | `DESIGN §4` 仍把 `default/mini/ghost` 当按钮类型；`patterns §1` 仍说用 mini/default，§2 仍写过滤按钮用 selected，§5 仍写 13px medium；`workbench 状态矩阵` 仍写「全部/进行中/已归档」；`DESIGN §3` 还有 `fontTitle 16` | 与 `VISUAL-HIERARCHY`（pageTitle20 / sectionTitle15）、`BUTTON-STYLE`（tone/size，legacy 不是默认）、`CONTROL-ROLES` 和 B95「未归档」冲突 | **先改文档旧口径，否则其它人照旧规范做新 UI**；历史“试点范围”章节可保留但必须标历史 | **P0** |
| **任务详情** | `TaskDetail`、`TaskHeader`、`StageSection`、`TaskStackSection`、`StackToolbar`、`LayerStackRows`、`ReviewView`、`DeliverSection`、`DeliverModal`、`ExportDirControl`、`ExportHistoryPanel`、`ExportSection`、`CanvasDialog`、`PositionModal`、`Lightbox`、`ReferenceHistory`、`HandoffDialog`、`TextViewer` | `TaskDetail`：4 mini / 1 default / 1 primary；`TaskHeader`：2 mini / 1 primary；`StageSection`：1 mini；`StackToolbar`：5 mini；`LayerStackRows`：5 mini；`ReviewView`：7 mini + 1 icon；`DeliverSection`：5 mini；其余为 `S.type.*` 0 | 基本未迁 tone/size + type roles；共享头/阶段是四条任务类型共用入口，任何换法会影响 Layer/Sprite/Scene/Audio；状态表/截图证据需补 | `TaskHeader` 和 `StageSection` 是跨四种任务类型的共享件，应作为首批共享层，而不是四个页面各改一遍；先确认主操作唯一性 | **P1** |
| **输入池** | `InputPool`、`InputAssetPicker`、`ResourcePicker`、`ShareInputDialog` | `InputPool` 4 mini；`InputAssetPicker` 2 mini + 1 primary；`ResourcePicker` 2 mini + 3 ghost + 1 primary + 1 bare；无 `S.type.*` | 旧按钮；未统一层级；按钮角色须按「选择/导入/移除/分享」逐个定；共享弹窗文件也会影响其它画面 | 资产编号/版本/路径保留；不要改输入池数据语义 | **P1** |
| **资产库** | `AssetLibrary` | **18 mini / 8 个 selected**；状态筛选、类型筛选、未使用/未命名全是 `Btn selected`；无 `S.type.*`；首屏 filter 由旧按钮组成 | 角色最明确：状态 → `TabStrip`；类型 → `RadioGroup`；未使用/未命名 → Checkbox；刷新/导入/回收站/行操作 → tone/size；层级未迁 | 先保持现有筛选状态和结果计数，不改变数据语义；asset library 有旧状态矩阵文档但术语/状态仍是旧版本 | **P2 首位** |
| **资产详情** | `AssetDetail` | 旧 variant：3 mini / 5 default / 3 primary / 1 bare；无 `S.type.*`；表单仍复用 Field/Select | 按钮语法 + 层级 + 文字角色；底部状态动作/保存的 primary 主次需逐项确认；有数处 `v`/`sha` 文案 | `Field`/`Select` 的边界已由共享件保留，不能因迁移去框；`v` 前缀、校验值是否全改看 COPY-LANGUAGE 二期 | **P2** |
| **音频任务** | `AudioTaskView` | 3 mini / 2 default / 1 primary；无 `S.type.*`；大部分逻辑块独立 | 按钮/文字角色；还剩 `digest`、`kept`、`sha`、`wav` 等混排候选（`wav` 文件格式保留）；确认/导出/交付主操作层次需重新对表 | 轮次/音频项不是普通卡片；`manifest.json` 是文件名例外，不能翻译；首轮本地化已改部分说明 | **P3** |
| **精灵任务** | `SpriteTaskView`、`SpritePlayer` | 10 mini / 1 primary / 2 default；`SpritePlayer` 4 mini；无 `S.type.*`；状态很多（历史/对照/编辑） | 旧按钮/层级的最大文件之一；大量 sprite/v/index/sha/workbench/digest 说明需要术语表第二期；状态矩阵需独立 | 逐帧操作与比较是特例；不能把帧缩略控件当普通 Btn 直接换 | **P3** |
| **导演台 / 场景** | `SceneTaskView`、`SceneClipInspector`、`SceneContentTabs`、`SceneCodeLayers`、`SceneActorPanel`、`SceneSettingsForm`、`SceneMaterialLibrary`、`SceneMaterialCreateDialog`、scene helpers | `SceneTaskView` 9 mini /1 primary /2 default /2 bare；`SceneMaterialLibrary` 15 mini /2 primary；各场景子件也大量 mini；无 `S.type.*` | 最重、角色最复杂：工具栏、片段行、参数字段、素材库、时间轴/舞台按钮；`clip`、`scale`、`opacity`、`workbench` 等说明未全改 | 高级参数/字段名如 `startFrame`、`scale`、`sceneRevision` 保留（技术标识）；舞台/时间轴不同角色不能统一变大按钮；必须最后做 | **P4** |
| **流程 / 作业** | `FlowBoard`、`FlowModal`、`JobQueue`、`TaskJobs` | FlowBoard 3 mini +1 bare，FlowModal 1 primary；JobQueue 2 mini，TaskJobs 2 mini；无 `S.type.*` | 旧按钮/层级；Flow 的 `flowRevision` /状态说明仍有英文候选；队列状态标签与主操作待过表 | Flow 只读图/弹窗是领域界面，不改语义；`job`→作业已在 B108 改部分 | **P4** |
| **新建 / 环境 / 弹窗杂项** | `NewTaskDialog`、`EnvModal`、`DeriveDialog`、`PublishDialog`、`CanvasDialog`、`HandoffDialog`、`DeliverModal`、`Lightbox` 等 | `NewTaskDialog` 1 mini+1 primary+1 ghost+bare；`EnvModal` 1 primary；`PublishDialog` 1 primary+2 mini；`DeriveDialog` primary；无 `S.type.*` | 旧按钮与文字角色；上次 B108 只改高频说明，弹窗里的技术词/表单 layer/确认层级还要逐项过 | 弹窗基本复用 Modal footer 边界，先迁移共享按钮即可覆盖一部分；文件路径、文件名保留 | **P3/P4** |
| **其它既有画面** | 素材库、图层评审、历史、发布/导出历史等（多数挂在上面的包内） | `SceneMaterialLibrary` 是子屏重灾区；`ReviewView`、`ExportHistoryPanel`、`SceneCodeLayers` 等剩余旧 variant | 需要按所属任务的试点顺序夹带迁移；没有独立预算不单独开大改 | 后续不得通过一个全局 CSS 覆写偷偷迁移 | 随所属屏 |

## 4. 关键判断

### 4.1 共享件优先，不能按页面复制

- `TaskHeader` 被 Layer/Sprite/Scene/Audio 四种任务详情复用；`StageSection` 同样。先迁这一个头和阶段，就能同时为四个屏幕打好基础。
- `Btn`、`Field`、`Select`、`TabStrip` 已有共享实现；迁移优先改使用角色和 API，**不要在 view 里新增样式变体**。
- `TaskCard` 的 `ghost` 打开主区属于行的特殊 owner 处理（B-101）；不要机械迁成普通 quiet 按钮。

### 4.2 资产库是角色错误的第一个硬例子

`AssetLibrary` 现状：

```text
状态筛选 = Btn variant:mini selected   → 应为 TabStrip（视图切换）
类型筛选 = Btn variant:mini selected   → 应为 RadioGroup（互斥）
未使用 / 未命名 = Btn mini selected    → 应为 Checkbox（多选）
刷新 / 导入 / 回收站 / 行操作 = Btn mini → 各自按 quiet sm / primary 判断
```

先在任务详情 + 输入池试点，等按钮/状态的共享用法稳定后，资产库再做第一批明确的角色迁移。

### 4.3 文档旧口径必须先清

当前强制文档之间存在可直接照错的冲突：

```text
DESIGN §4：按钮类型 default / mini / ghost
patterns §1：工具按钮用 mini/default
patterns §2：过滤按钮用 selected 态
DESIGN §3：标题字号 fontTitle 16
workbench 状态矩阵：全部 / 进行中 / 已归档
```

对应新口径：

```text
BUTTON-STYLE：tone primary/quiet/icon/danger + size sm/md；旧 variant 只是 legacy
CONTROL-ROLES：视图切换 TabStrip / 互斥 RadioGroup / 多选 Checkbox / 入口 EntryLink
VISUAL-HIERARCHY：pageTitle 20 / sectionTitle 15
TASK-LIST-BASELINE：全部 / 未归档 / 已归档
```

在迁移代码前先改这些文档句子（保留历史试点章节时标成历史），否则“规范全站迁移”会把两套规则一起扩散。

### 4.4 Copy-language 仍有第二轮

B-108 收口了主路径；下列仍是候选，不是全部要删：

```text
导演台：clip / scale / opacity / workbench 等说明 → 用「片段」等中文，字段名保留
精灵：sprite v / index / digest / sha / workbench 等 → 按 COPY-LANGUAGE 术语表
音频：digest / kept / sha → 确认摘要 / 保留 / 校验值
资产库：pin v / fps 等 → 画面文案；fps 为允许单位
```

## 5. 建议的落地顺序

1. **先改文档旧口径**（无 UI 行为改动）：DESIGN、patterns、workbench 状态矩阵等。
2. **共享件**：`TaskHeader`、`StageSection` → 用新 tone/size/type；再处理 `TaskDetail` 和 `InputPool`。
3. 每个试点画面附：迁移前/后截图、状态矩阵（含 hover/focus/disabled/reset）、build/unit/gates。
4. 通过后才做资产库角色迁移 → 音频/精灵 → 导演台 → 流程/作业等。

## 6. 本轮未验证（不计通过）

- 没有逐屏真机截图/状态转移验收；只读源码不能宣称视觉合规。
- 静态计数不包含 CSS 和 `controls.js` 的默认值，不等于缺陷数量。
- 高级参数说明的字段名按要求保留；哪些 `clip`/`digest` 是 UI 说明、哪些是字段，需第二轮逐句判。
- 本轮未改产品 UI，也未改 PM 之外的其他文件。

## 7. 同日执行记录（盘点后）

第 0 步报告保留为盘点时点快照；同日已开始第一批实施，数量/旧口径以本节之后的状态为准：

- 文档旧口径已修正：`DESIGN.md`、`patterns.md`、`workbench.md`、`CONTROL-ROLES.md`、`deliver-detail.md`、`README.md`。
- 共享 `TaskHeader` / `StageSection` 与 `TaskDetail` 主文件 / `InputPool` / `InputAssetPicker` 已切到 tone+size / `S.type.*` / `S.surface.*`（见 `CHANGELOG.md` 5.41.55）。
- 新增 `tests/ui-rollout-b109.test.mjs`；build29125、unit233/102、gates21、CI11、prepack 通过。
- CUA 5.41.55 重载后实际打开 t-012「大肥鱼-131-透明底」并展开「输入」段：确认 TaskHeader 大标题、StageSection、InputPool 头部/行内动作/更多菜单入口正常渲染；未在本轮另拍迁移前截图。
- 仍未验证：hover / focus-visible / disabled / 复位状态整矩阵；层栈评审、导出、交付等子面板仍为旧 variant。B-109 继续 active，不宣称整页迁移完成。
