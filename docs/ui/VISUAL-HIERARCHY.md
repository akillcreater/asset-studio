# 文本与表面层级规约（B-92）

适用范围：资产工作台与资产库相关 UI。**先选控件角色（CONTROL-ROLES.md），再选文本/表面角色。**
`fontXs / weightMedium / lhBody` 是底层值，不是可直接随手拼的角色；新增 UI 优先 spread `S.type.*` / `S.surface.*`。

## 1. 文本层级

| 角色 (`S.type.*`) | 用途 | 字号 / 字重 / 行高 / 字距 | 默认色 |
|---|---|---|---|
| `pageTitle` | 面板/页面主标题 | **20** / 600 / lhTight 1.35 / 0 | `S.text` |
| `sectionTitle` | 区块标题（如「检索任务」） | **15** / 600 / 1.35 / 0 | `S.text` |
| `cardTitle` | 任务行/卡片主标题 | 14 / 500 / 1.35 / 0 | `S.text` |
| `body` | 正文段落 | 13 / 400 / lhBody 1.55 / 0 | `S.text` |
| `bodyStrong` | 正文内强调（字重，不放大字号） | 13 / 500 / 1.55 / 0 | `S.text` |
| `hint` | 辅助说明、元信息、空态 | 12 / 400 / 1.55 / 0 | `S.muted` |
| `label` | 字段标签、分组标签 | 12 / 500 / 1.35 / 0 | `S.muted` |
| `micro` | 极小状态、计数、短标记 | 11 / 500 / 1.35 / 0.02em | `S.muted` |
| `code` | ID、技术值、代码路径 | fontCode / 12 / 400 / 1.35 / 0 | `S.muted` |

### 字体家族

- UI 全部走 `fontText`（宿主同源无衬线）；不要引入新字体。
- `fontCode` 只给 ID、技术值、代码、路径；不要拿它当装饰。

### 字体粗细

- **400** 正文 / hint；**500** 卡片标题 / label / 强调 / micro；**600** pageTitle / sectionTitle。
- 强调优先 `bodyStrong`（字重 + 文字主色），不要靠放大字号或把普通正文涂成强调色。
- 禁止新增 700/800 等游离字重；确需新角色先改本表。

### 层级递进（B-94 评审修订）

- **字号阶梯统一为 11 / 12 / 13 / 14 / 15 / 20**：micro → hint/label → body → cardTitle → sectionTitle → pageTitle；不要再出现 16 的正文层级。
- **pageTitle 必须显著大于列表内容**：`20 / body 13 ≈ 1.54×`；同级区块 `sectionTitle 15 > cardTitle 14 ≥ body 13`，不允许倒挂或与列表主文字近似同号。
- 上一版 `pageTitle 16 / sectionTitle 14` 与 `cardTitle 14/500` 仅差 2px（且标题仅 600 vs 列表 500），在密集中文界面里视觉上几乎同层 ≈ 看起来“标题比列表字小”。因此上调 pageTitle→20、sectionTitle→15，评测以**实际屏幕/截图**为准，不只看 token 存在。
- 视觉权重 = 字号 + 字重 + 对比 + 留白；标题栏至少同时有“更大字号 + 更重字重 + 足够上下留白”，不能靠小一号加粗冒充更高层级。
- 层级检查：`pageTitle > sectionTitle > cardTitle ≥ body > hint`，`bodyStrong` 与 body 同号只加字重；`label` 与 hint 同号但更重。

### 字距 / 行距

- 中文正文与标题 `letterSpacing: 0`。
- 只有 `micro` 可用 `0.02em` 字距（英文短标/计数）；code 保持 0。
- 单行标题用 1.35；多行正文/hint 用 1.55；不要给多行文本收紧到 1。

### 颜色角色与强调色

| 角色 | token | 用途 |
|---|---|---|
| 主文本 | `S.text` | 标题、正文、可读值 |
| 次文本 | `S.muted` | hint、label、元信息、代码 ID |
| 主操作填充 | `S.color.action.fill`（legacy `S.accent`） | 仅 primary 按钮实心底；宿主主题下可为深色，不是链接色 |
| 交互强调 | `S.color.interactive.accent`（legacy `S.keepAccent`） | EntryLink、Tab 当前下划线、Radio 圆点、展开箭头；不要整段文字染蓝 |
| 成功 | `S.ok` | 通过、已完成 |
| 警告 | `S.warn` | stale、过期、警示 |
| 错误 | `S.danger` | 错误、缺失、阻断 |
| 反白 | `S.onAccent` | 仅 accent 实心背景上 |

- 状态色必须搭配文字/图标，不能只靠颜色。
- `bodyStrong` 是默认文字强调；交互强调色只给链接/选中指示/强调计数；`S.accent`（主操作填充）不要拿来当链接色或普通强调。`S.color.status.*` 仅状态。
- 背景、悬浮、选中色统一走 `S.surface.*` / `S.state.*`，不在 view 新写 hex/rgba。

## 2. 表面层级（`S.surface.*`）

| 角色 | 用途 | 背景 | 边框 | 阴影 |
|---|---|---|---|---|
| `canvas` | 面板/页面底 | `bg` | 无 | 无 |
| `section` | 页面分区 | transparent | 无 | 无 |
| `card` | 任务卡、检索面板、静态内容卡 | `layer2` | 0.5px `line2` | **none** |
| `cardSelected` | 选中卡片 | `layer2` | 0.5px `selectedBorder` | none |
| `floating` | popover/下拉/浮层 | `float` | 0.5px `line3` | `elevationPanel` |
| `modal` | 弹窗 | `layer2` | 无 | `elevationProminent` |
| `overlay` | 遮罩 | `overlay` | — | — |

### 卡片与阴影规范

- **普通任务卡 / 检索面板 = flat card**：细边框 + 底色，默认无阴影；不靠阴影做装饰。
- 嵌套卡片不再叠阴影；按空间层级嵌套即可。
- 只有浮在内容之上的浮层/弹窗用 elevation；一个界面里最多一层 modal 阴影。
- hover 不改变几何（不跳宽高、不位移）；只变边框/底色。
- selected 要有非颜色指示（字重、下划线、圆点、勾）且边框/底色变化不引起布局变化。

## 3. 状态矩阵（`S.state.*`）

`state = { hover, active, selected, selectedBorder, focus, danger, warning, success }`

| 角色 | hover | active | selected | focus-visible | disabled |
|---|---|---|---|---|---|
| Btn / 普通动作 | `state.hover` 底色 | `state.active` 底色 | `Btn selected` 仅动作开关 | `state.focus` 焦点环 | 降低对比，不可点，保留文案 |
| `TabStrip` | 浅底色 | 浅底色 | `aria-selected` + 下划线 + 500 | 焦点环 | — |
| `RadioGroup` | 浅底色 | — | `aria-checked` + 圆点 | 焦点环 | — |
| `Checkbox` | 边框加深 | — | 自绘方框 + 勾 | 焦点环 | `aria-disabled` |
| 可点击 Card | 边框加深/轻底色，无位移 | 轻底色 | `cardSelected` + 非颜色指示 | 焦点环 | 不可点 |
| Field | 边框加深 | — | — | 焦点环 | 弱化且给出原因 |

焦点规范：`:focus-visible` 用 `state.focus` 单色焦点环；不要移除焦点。
禁用规范：必须有语义说明或直接隐藏，不能只变灰让用户猜。

## 4. 试点范围与边界

- 本版本（5.41.38，B-92）先在**任务列表**使用语义角色：
  - Panel 页标题 → `type.pageTitle`
  - TaskCard 标题/ID/进度/hint/未提交 micro → `type.*`；卡片 → `surface.card`，选中 → `state.selectedBorder`
  - TaskSearchPanel → `surface.card`、`type.sectionTitle`、`type.hint`、`type.label`
  - RadioGroup 的可见标签 → `type.label`
- 旧 `S.hint / S.taskTitle / S.taskId / S.title` 等保留为 legacy alias，其它页不强行批量改名。
- 其它页面与新 modal/卡片下一轮验证后再迁移；在迁移前不新增游离的 `fontSize/fontWeight/letterSpacing` 字面量，确实只能用 legacy 时优先复用已有 role。

### B-109 第一批（5.41.55）

- `TaskHeader`：标题 → `type.pageTitle`，ID → `type.code`，进度 / 归档 hint → `type.hint`；容器 → `surface.card`。
- `StageSection`：阶段名 → `type.sectionTitle`（保持 56px 阶段名栏），摘要 → `type.hint`。
- `TaskDetail` 主文件 / `InputPool` / `InputAssetPicker`：说明文字 → `type.hint`，输入行主名 → `type.bodyStrong`，输入池头部 → `type.sectionTitle`，菜单 → `surface.floating`。
- 本批只覆盖任务详情主骨架和输入池；层栈 / 评审 / 导出 / 交付等子面板未迁，不把本批当全页完成。
- B-109 下一小批（5.41.57）：层栈区 `TaskStackSection` / `StackToolbar` / `LayerStackRows`，标题 `type.bodyStrong` + 摘要 `type.hint`，旧泛 hint 迁 `type.hint`，工具栏的视图切换由按钮组改 `TabStrip`；其余层行/评审/导出/交付仍未迁。
- B-109 再下一小批（5.41.58）：`ReviewView` 的标题/提示迁 `bodyStrong`/`type.hint`；导出/交付相关四文件旧 `S.hint` 迁 `type.hint`；层级角色的其余细节（ReviewView 行布局）暂不动。
- B-109 补漏（5.41.60）：工作区能力块标题 → `type.sectionTitle`，行名 → `type.code`，描述 → `type.hint`；用 `DisclosureButton` 接管展开状态。
- B-109 补漏（5.41.61）：异步任务块标题 → `type.sectionTitle`，任务 ID → `type.code`，说明 → `type.hint`；队列/批量计划弹窗的 hint/标题同批迁移。
- B-109 资产库（5.41.62）：弹窗头部、资产名 / 状态 badge / 说明迁 `body` / `type.code` / `type.hint`；筛选角色按 CONTROL-ROLES 改为 TabStrip / RadioGroup / Checkbox。
- B-109 资产详情（5.41.63）：资产 ID → `pageTitle`（fontCode），基本信息 / 版本与引用 / 精灵预览 / 音频预览 / 导出 → `sectionTitle`，字段标签 → `label`，别名 → body，说明/版本信息 → `type.hint`，StatusBadge → `type.label`；弃用确认正文 body、影响 hint。
- B-109 音频任务（5.41.64）：轮次标题 → `bodyStrong + fontCode`，音频名 → `bodyStrong`，轮次上下文标题 → `cardTitle`，弹窗内参考音频 / 音频说明 / 能力与参数 → `sectionTitle`，事实 / 说明 / 状态 → `type.hint`，编号 / sha / 路径 → `type.code`；预排版 pre → `type.code + 16px 行高`。
- B-109 精灵任务（5.41.65）：空态标题 → `pageTitle`；帧条 / 当前帧 / 这一帧的版本 / 外部编辑这一帧等右栏标题 → `bodyStrong`；上方对比 pane 标题 → bodyStrong；对齐提示 / 状态 badge → label，sha / digest → code，其余说明 / 状态 → hint；删除裸 fontSize / fontWeight / fontFamily。
- B-109 精灵帧预览（5.41.66）：SpritePlayer 的 missing/loading/meta → type.hint，sha → type.code。
- B-109 导演台主视图（5.41.67）：statusBadge → type.label，大窗标题 / 空场标题 → bodyStrong，空场提示 / 无选中提示 → body，刻度 → type.hint，拖动读数 → type.code；主视图裸 `fontSize` 大多清理，clip 条的状态填充由 `.dshas-scene-clipbar` 的 CSS 变量接管。
- B-109 导演台子组件（5.41.68）：clip 检查器字段标签 → label，标题 → bodyStrong；代码层状态 badge → label，标题 → bodyStrong，错误文本去裸字号；素材页签/名称/状态/元数据 → bodyStrong·cardTitle·label·code·hint；设置标题 → bodyStrong。
- B-109 资源选择器（5.41.69）：`ResourcePicker` 的 drop zone 文案 / tile 名 / 状态 → `type.body` / `bodyStrong` / `hint`，待添加 chips → `type.label`。
- B-109 交付弹窗（5.41.70）：`DeliverModal` 区块标题 → sectionTitle、已交付 badge → label、任务标题 → cardTitle、行文字 → body、文件路径 / sha / digest → code；`PublishDialog` 字段标签 → label、勾选行 → body；`CanvasDialog` 字段标签 → label；三文件去裸 fontSize/fontWeight/fontFamily。
- B-109 共享弹窗续（5.41.71）：Handoff 摘要标题→bodyStrong，字段标签→label；NewTaskDialog 各字段 label / 说明 hint / 精灵名 body / 状态 hint / “已选” hint accent；PositionModal 字段 label、图层键→code；全部去裸字体。
- B-109 小件与灯箱（5.41.72）：Lightbox nav/caption→body；TextViewer 正文→code；ShareInput 任务名→bodyStrong；ReferenceHistory 标题→bodyStrong、sha→code；EnvModal 分组标题→bodyStrong、详情→code；FlowModal 详情标题→bodyStrong、行→body；Panel 状态提示→bodyStrong、编辑器选项→body/bodyStrong、字段→label；HistoryCardHeader/ProjectBoard 的 hint/body/bodyStrong 完整；FlowModal SVG 文本坐标字号保留。
- B-109 收尾（5.41.73）：FlowBoard 流程名 / 节点标题 → bodyStrong，流程表标题 / 节点列表标题 / 依赖边标题 → sectionTitle，id / code → type.code，状态与计数 → type.hint；全仓 `S.hint` 清零（FlowModal SVG 图形字号仍保留）。
- 导演台播放条（5.41.74）：播放条轨道与 thumb 改走交互强调色（`keepAccent`）/ line3 / onAccent token，thumb 12px；当前帧播放头为一根 2px `keepAccent` + onAccent 外晕的连续线（不是每行 1px 线），在深色视频条与浅色音频条上都可读。
- 导演台片段范围（5.41.75；5.41.76）：左侧 `#03` 为可见主标识（keepAccent、type.code），后接 clip 名；右侧只留 `120–299 帧` + `180 帧 · 7.5 秒`，不再显示 `clip-4`（内部 clipId 只在 title）；统一 0–300f 基线的 64×6 范围条（keepAccent 78% / line2）直观显示 0–119 的开头段、120–299 的后段和 0–299 的全长。
- 导演台片段交互范围（5.41.77）：整行是一个 `Btn`，hover / selected 浅底和 focus 框完整覆盖左侧编号名称与右侧范围条、时长；范围区与名称同属一个点击目标，不再出现「整行看、半行点」。
- 导演台片段清单折叠摘要（5.41.78）：每组最多 4 条可见行，`视觉 clip · N` 保留总数；选中项在窗外时置顶并带「当前」，其余溢出收成一行可展开 DisclosureButton；不内嵌滚动条，折叠只影响清单展示，不影响时间轴。
- 导演台时间轴视口（5.41.79）：红框时间轴固定 8 条 clip 行，超出后只滚动轨道区（8px 细滚动条），刻度尺 sticky 在顶部；选中项自动滚入视口但不重排，保持轨道上下层序可信。
- 导演台时间轴标签（5.41.80）：左列沿用清单的 `#06` / `♪ #01` 两位编号（keepAccent），名称过长省略号 + title；bar 内只保留短编号 + 帧数，不再重复整段名称；选中态仍按整行。
- 导演台 clipbar 对齐（5.41.81）：bar 文字改走 flex row 垂直居中（align-items:center），不再被 block 布局顶到上边；水平仍左对齐、padding 与选中态不变。
- 导演台素材库 v1 P1（5.41.82）：素材卡/详情标出「纯代码 / 资产型」和「项」；资产型 item 显示源 clipId、track、assetId@v版本与相对帧，不再假称代码层；创建多选 UI 暂仍只收代码层。
