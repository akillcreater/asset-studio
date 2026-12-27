# 任务工作台

## 任务列表

```text
┌────────────────────────────────────┐
│ 资产工作台     新建任务…  环境 体检 设置 刷新 │
│ 工作区：▼ verify-workspace   切换目录… 新建/接管… │
│ 路径 · 版本号 · Git   项目看板 当前重点：… 展开四格› │
│ 全部 39  未归档 29  已归档 10   检索▾   流程› 资产库› │
├────────────────────────────────────┤
│ t-001 P2 定位验证    2/5·待确认 ●●●●○  流程   ⋯ │
│ t-002 P3 裁剪验证    5/5·已交付 ●●●●●  流程   ⋯ │
└────────────────────────────────────┘
```

- 任务行主身份：`t-xxx + 标题`。
- 进度：`已完成有效步骤数/5 · 当前状态`，圆点仅辅助；只算当前有效的确认/导出/交付。
- 未归档 tab 包含已交付但未归档的任务（不是“正在进行”）；筛选 tab 显示 `全部/未归档/已归档` 数量，旧“进行中”一词只保留在进度检索里。
- Header 是页面唯一 chrome header：`新建任务…`（唯一 primary）与`体检/设置/刷新`在同行；环境徽标是只读 `role=status`，点击体检看明细；工作区路径只在 meta 行出现一次。
- 项目看板默认单行摘要（`当前重点：…` / 空态「尚未设置当前重点」，省略+tooltip；仅非零计数、`展开四格›` 入口）；版本号与旧第二行当前重点全文只在弹窗内看；不显示 `r0` / `NOW：NOW 为空`。
- 任务行主打开区（ID+标题+进度+装饰圆点）与「流程」EntryLink、更多 icon button 并列，不在按钮里嵌套点击；圆点 `aria-hidden`。归档/恢复移入「更多操作」弹窗（`aria-haspopup=dialog`），不常驻每行，且归档不删除文件/资产。
- 归档任务在「已归档」筛选里显示 `已归档`，有 `archivedReason` 时显示原因。
- 筛选为空时说明「没有匹配的任务」并提供「清除筛选」；无任务时说明「还没有任务」。
- 状态筛选是 TabStrip（下划线）；「检索」是 DisclosureButton；检索面板内类型/进度是 RadioGroup（圆点）；流程/资产库是 EntryLink（箭头），清空/收起仍是动作按钮。详见 CONTROL-ROLES.md。
- B-36 sprite-import 能力面板（5.41.91）：新建精灵任务的精灵来源区加「用导入能力… (N)」；资产库加「能力导入…(N)」；共享 `SpriteImportCapabilityDialog` 选择已注册 sprite-import 能力、填输入绝对路径、看 paramsHint、编辑 JSON 参数（可空）→ `asset action=spriteimportcap` → 自动选中导入精灵。原「导入规范精灵包…」「导入精灵」入口保留。
- 任务列表试点用 VISUAL-HIERARCHY.md 的语义角色：页标题 type.pageTitle、任务标题 type.cardTitle、ID type.code、进度 hint，任务卡 surface.card（flat，无阴影），检索面板 surface.card + type.sectionTitle/hint/label。
- 图标/容器试点（B-93）：图标尺寸走 S.icon.xs/sm/md/lg（12/14/16/20）与 currentColor；检索/入口的 chevron 用 Icon；Panel chrome 用 container.header，检索面板的标题行是 container.groupHeader，任务卡 body-only。

- 批量：筛选条右侧动作组「☑ 批量选择」（quiet sm，分隔线前）→ 每行自绘 Checkbox → `TaskBulkBar`（全选当前结果 / 已选N/当前M / 批量归档 / 批量恢复 / 取消）；批量动作只对可见已选且状态匹配者生效，确认弹窗后一次 taskarchive POST。详见 TASK-BULK-ACTIONS.md。
- 检索 + 批量可同时开：检索面板展开时 BulkBar 嵌入面板 footer（同卡内分隔线 + 批量处理标题，不叠第二个蓝框）；检索收起时 BulkBar 独立贴在列表上方。改筛选清空已选时显示「筛选条件已变化，已清空之前已选的 N 项」notice。

## 任务详情

```text
┌────────────────────────────────────┐
│ ← 任务列表                          │
│ t-003 起居室场景 · 猫               │
│ 进度 2/5 · 待确认          [确认这版] │
│ 画布 1536×1024  [调整画布]           │
├────────────────────────────────────┤
│ 输入池                              │
│ 预览 / 层栈                         │
│ 检查 / 确认                         │
│ 导出 / 交付                         │
└────────────────────────────────────┘
```

- 顶部对象摘要固定为：任务 ID、标题、5 步进度、当前主操作。
- 画布是任务属性，独立一行，不混在进度/下一步里。
- 阶段区块保持可折叠；区块内主按钮只留给该阶段当前动作。
- 历史轮次头部的「展开 / 收起」是唯一的轮次折叠入口（`DisclosureButton`，有 aria-expanded）；ReviewView 内不再重复底部「收起」按钮，普通态和对比态共用头部入口。
- 工作区能力块是只读清单：标题用 `DisclosureButton` + `sectionTitle`（内置/注册数量为 hint）；行名 `type.code`、说明 `type.hint`；内置 / 注册与输入类型用中文（layer → 图层，image → 图片，未知值 fallback 原值）。
- 异步任务块：标题 `type.sectionTitle`，`队列面板` / `批量计划…` → quiet sm；队列弹窗的取消 / 重试 → quiet sm；批量计划的关闭 / 生成计划 → quiet md，加入队列 → primary md，全选 / 清空 → quiet sm。
- 音频任务：轮次卡片标题用 `bodyStrong + fontCode`，音频名用 `bodyStrong`；能力详情 / 查看上下文 → quiet sm，确认这版 → primary md（已确认后 disabled），导出音频 / 交付 → quiet md；轮次的展开 / 收起 → `DisclosureButton`；说明、事实、校验值用 `type.hint` / `type.code`。
- 精灵任务：帧缩略图、历史版本项、洋葱皮仍用 Btn 的 `selected` 表示当前选中状态，但统一切到 quiet sm；预览 / 上一帧 / 下一帧 → quiet sm，确认这版 → primary md（其余次动作 quiet md），恢复历史版本 → primary md；right-rail 标题 → bodyStrong，ID / sha / digest → code，字阶不再写裸 `fontSize`。
- SpritePlayer 的播放 / 上一帧 / 下一帧 / 帧号选帧 → quiet sm（帧号用 `selected`）；提示 / 加载 / 缺失态 → type.hint，sha → type.code。
- 导演台主视图 `SceneTaskView`：大窗预览主播放 → primary md；主预览/大窗播放/上一帧/下一帧/大窗预览/空帧跳转/加进场景 → quiet sm；确认这版 → primary md（confirmed 后 quiet），导出 MP4 + WAV / 交付 → quiet md；时间轴 clip 名称与条用 quiet sm + selected，条填充走单独 `.dshas-scene-clipbar` CSS 变量保留原状态色（Btn 的 color/background 不再靠内联）。
- 导演台子组件：`SceneContentTabs` 的片段/代码层/演员/分组 → `TabStrip`，折叠 → `DisclosureButton`；`SceneMaterialLibrary` 的待确认/可用/已下架 → `TabStrip`，群组展开 → `DisclosureButton`，素材群组多选 → `Checkbox`（`SceneMaterialCreateDialog` 同）；其余删除/移动/源码/刷新等 → quiet sm，适用主操作 primary md。
- 共享资源选择器 `ResourcePicker`：候选项 tile 用 quiet sm + selected，边框/底色走 `.dshas-resource-pickcell` CSS 变量；加入待添加 / 看这个目录 / 交给智能体 / 加入层栈 / 选目录 → quiet sm；确认添加 → primary md；加入面板文字/状态迁 type.hint、bodyStrong。
- 交付相关弹窗：`DeliverModal` 的复制交付说明 → quiet md，打开目录 → primary md，文件行打开 → quiet sm；`PublishDialog` 的导出 → primary md，打开文件夹 / 复制发布说明 → quiet sm；`CanvasDialog` 的比例预设 → quiet sm，应用 → primary md；标题 / 字段标签 / 提示迁 sectionTitle·cardTitle·label·body·code。
- 共享弹窗续：`HandoffDialog` 取消 → quiet md，打开新会话并发送 → primary md，快捷写法 → quiet sm；`NewTaskDialog` 精灵项 quiet sm+selected，选图 / 导入规范精灵包 → quiet sm，创建 → primary md；`PositionModal` 保存位置 → primary md，居中 / 整组居中 / 重置到左上 → quiet sm；`NewTaskDialog` 精灵项边框/选中态走 `.dshas-newtask-sprite` CSS 变量。
- 小件与灯箱（5.41.72）：`Lightbox` 上一帧 / 下一帧 / 背景选择 → quiet sm（selected）且继续 `selected` 表达；`TaskCard` 整行打开区 quiet md；`TextViewer` 复制内容 primary md、格式化切换 quiet sm、关闭 quiet md；`ShareInputDialog` 加入 quiet sm；`ReferenceHistory` 对比当前 quiet sm；`DeriveDialog` 生成（清理）primary md；`EnvModal` 重新检测 primary md；`FlowModal` 下一步 primary md；`Panel` 编辑器保存 primary md；`HistoryCardHeader` / `ProjectBoard` / `StackView` 的旧 hint 补漏；FlowModal SVG 坐标字号保留。
- FlowBoard 收尾（5.41.73）：刷新 / 查看流程表 / 返回流程列表 / 节点任务链接 → quiet sm；Modal 自带关闭按钮 → `tone:'icon'`；流程名/节点标题/节点列表标题/依赖边标题 → `bodyStrong` / `sectionTitle`，flow id / task id / edge id → `type.code`，状态/计数 → `type.hint`；全仓旧 `variant` 调用与 `S.hint` 清零，全仓 `h(Btn` 都有显式 tone。
- 导演台播放条与播放头（5.41.74）：主播放条 / 大窗播放条都走 `.dshas-scene-scrub`（4px 轨道、交互强调色进度、12px 强调色 thumb、onAccent 描边、24px 命中区、focus-visible）；播放头从每行 1px 改为轨道区一根连续 overlay，2px `keepAccent` + 1px onAccent 外晕 + 顶部三角 tip，避免和深色 clip 条融在一起。
- 导演台片段清单范围可视化（5.41.75；5.41.76 标识修正）：`SceneContentTabs` 里每个视觉/音频 clip 行都带统一 0–场景总帧数基线的迷你范围条，范围文案改成「120–299 帧」并补「180 帧 · 7.5 秒」；可见主标识是 `#03`（用 keepAccent 的 type.code 编号，后接 clip 名），`clipId`（clip-4）只留在 title 里供调试，不再出现在主行上；标题行写「占用范围 · 共 300 帧」；条 aria-hidden，完整说明放 title，范围/时长用 tabular-nums。
- 导演台片段整行可点（5.41.77）：clip 的 `#编号 + 名称 + 范围条 + 帧/时长` 全部包进同一个全宽 `Btn`；`width:100%、height:auto、justify-content:space-between`，hover / selected 浅底和 focus 框包住整行（包含范围条和时长），点范围区也能选中 clip。
- 导演台片段清单折叠摘要（5.41.78）：视觉/音频各自默认最多 4 条；超出时显示 `还有 N 条 · 展开全部（共 M 条）` 的 DisclosureButton，展开后 `收起 · 共 M 条`。当前选中项在前 4 之外时自动置顶并标「当前」，只占用可见 4 个名额（总数/编号不变）；没有溢出时不显示展开入口。
- 导演台时间轴视口（5.41.79）：`dshas-scene-timeline` 固定 288px（16px 刻度尺 + 4px 间距 + 8×30px clip 行 + 7×4px 行距），超过 8 条只在这个区域纵向滚动；刻度尺 `position:sticky; top:0` 且背景遮住滚动内容；细滚动条、`overscroll-behavior:contain`；选中 clip 用 `scrollIntoView({block:'nearest'})` 滚入视口，不改变轨道上下顺序。
- 导演台时间轴文本对齐（5.41.80）：左侧与片段清单共用 `clipRowNo` 的两位编号（`#06`，音频 `♪ #01`）；左列只留「编号 + 名称」，长名称用 ellipsis 截断，`title` 给完整名称/时长/clipId/asset 版本；bar 内不再重复名称，只显示 `#06 · 170 帧`（音频 `♪ #01 · 795 帧`），bar 的 title 给名称 + 含两端的帧范围。
- 导演台 clipbar 文字基线（5.41.81）：bar 从 `display:block` 改回 flex（`display:flex; alignItems:center; justifyContent:flex-start`），`#06 · 170 帧` 在 24px 高条内垂直居中且仍左对齐；audio bar 同样适用。
- 导演台素材库 v1 P1（5.41.82）：`scene_material create/new_version` 支持 `clipIds`（与 `layerIds` 二选一）生成 `kind:"asset"` 的快照：assetId@version 必须 approved；item 保留 track + 相对时间 + transform/opacity/speed/loop（音频 gainDb 等）；`insert` 用 add_clip 还原并带 material provenance。被未下架素材引用的资产拒绝 deprecated / 回收站，先下架素材后放行。纯代码 v0 仍兼容；UI 仅同步「纯代码 / 资产型」「项」文案与 item 行，clip 多选创建与 asset warnings 属于 P2。
- 导演台自定义字体（5.41.83，B-111）：TTF/OTF 用 asset_import 入池（assetType:font）；code layer text op 的 `font` 可写 `asset:as-0001@v1`（必带版本）与 sans-serif/serif/monospace 并存；sceneTaskView.fontAssets 供浏览器 FontFace 加载，sceneRenderPlan.fontFiles 给 Pillow 同源文件；写入校验拒缺字体/错类型/弃用。预览首帧等字体加载后重绘，加载失败显示 codeError。
- 导演台资产素材 warnings（5.41.85，B-110 P2a）：`clips/audioClips[].material.instanceId` 也参与素材实例 warnings；新增 `material-dependency-missing` / `material-dependency-deprecated` / `material-dependency-not-approved` / `material-dependency-version-missing`；asset 实例超界 target/detail 用 clipIds，原 code layer 的 layerIds 形状不变。motion 快照留待 P2b。
- 导演台资产素材 motion（5.41.86，B-110 P2b）：`create/new_version clipIds` 可快照视觉 clip 的 motion（item.motion={code,params}）；`scene_material insert` 在 add_clip 同一 apply 内调用 setClipMotion，把脚本写入目标 task 的 scene/motion/<clipId>.js；`material-motion-modified` 在 clip 动效 sha 偏离快照时警告。仍不支持素材 P3 UI。
- 字体资产管理 UI（5.41.87，B-112）：资产库类型筛选/导入字体入口；字体卡显示 FontFace 实字体 `Aa` 与 TTF/OTF+sha；字体详情有「字体预览」与「字体引用」反查（scene codeLayers 扫码）；不提供加入输入池、不拿图片缩略图替代。`op=ls&kind=font`、font 上传 dataUrl、`asset get.fontUsage` 同步。
- 导演台素材库剪辑素材 UI（5.41.88，B-110 P3）：素材库「从场景 clip 建素材」进入 assetMode 对话框（列 visual/audio clip；只有引用的 asset approved 可勾，否则 disabled+原因）；提交 clipIds 建 draft；详情发新版本按 kind 走 clip 模式；详情列依赖资产及 可用/缺失/已弃用/未确认/版本缺失 状态；onInserted 支持 asset 的 insertedClipIds 并切回 clips tab。
- 产出也使用共享 `StageSection`（与输入/确认/导出/交付同级）；为保留首屏看产出的体验默认展开，可收起。非内置自定义阶段同样走 StageSection。
- 整个任务只显示一个主按钮，按钮直接用动作名（确认这版/导出/交付）；不再重复「下一步：」。
- 已交付后不显示主按钮；旧确认/旧导出/旧交付不算当前有效进度。
- 输入/层栈/导出/交付的具体按钮文案沿用实际结果，不编造状态。

## 输入池

- 列表行：缩略图、资产 ID@版本或名称、角色/来源、默认输入标记。
- 行内只保留 `加入层栈` + `更多`。
- 更多菜单：智能体交接、编辑、文件夹、更新、移除。
- 头部：输入数量、默认输入提示、添加素材。

## 层栈

```text
层栈 · 3 层 · 来自 2 轮        已确认
[资产库][检查][背景][摆放][更多]
```

- 工具条按「查看 / 操作 / 更多」分组；不再把 8 个按钮平铺。
- 「查看」是视图切换 → `TabStrip`（全部 / 派生 / 拆层），不用 `Btn selected`；动作走 quiet sm，菜单走 `surface.floating`。
- 行：眼睛、缩略图、名称、来源/尺寸、顺序、行内动作。
- 已入库显示 `已入库 · as-0007@v1`；未入库显示 `入库`。
- 行内动作最多显示定位、引用；其余进「更多」。

## 确认 / 导出 / 交付

- 目标是一条第进链：
  ```
  输入 → 产出 → 确认 → 导出 → 交付
  ```
- 可见工作链 5 步：输入 → 产出 → 确认 → 导出 → 交付；确认是 gate，计入 5 步。
- 下一步按钮由 Host task.progress.next 给出并指向该阶段。
- 已确认后不再显示确认主按钮；导出后显示交付。

## 流程弹窗

- 5 个节点与顶部进度同源：输入 / 产出 / 确认 / 导出 / 交付。
- 节点状态：完成 / 进行中 / 阻塞 / 已过期 / 待处理；已过期用警示色。
- 产出节点不再叫「拆层」；方法/轮次放节点详情。
- 底部只保留当前下一步主按钮；不再写死「去交付」，也不放底部关闭按钮，关闭用右上 X。
- 「确认」节点可跳转到层栈确认区；节点右键看详情。
- 审计是检查动作，不是主操作。

## 画布调整

- 新建任务时给画布初值（参考图 / 自动 / 手动）；创建后可调整。
- 任务头部显示当前画布尺寸和「调整画布」，独立属性行。
- 调整只改画布，不自动缩放层的像素坐标。
- 阶段运行中禁止调整。
- 改画布后当前确认失效，旧导出过期；已有交付保持历史，需要重新确认、导出、交付。
- 超出的保留层提示导出时会被裁剪。
- 画布调整属于编排变更，不改变资产池、层文件、输入池。

## 状态矩阵

| 元素 | 默认 | 禁用 | 空 | 异常 |
|---|---|---|---|---|
| 任务行进度 | `2/5 · 待确认` | — | 0/5 · 待输入 | 加载失败提示 |
| 归档筛选 | 全部/未归档/已归档 | — | 没有匹配的任务 | 加载失败提示 |
| 输入池更多 | 可展开 | 处理中 | 无输入时显示空态 | 行内错误 |
| 层栈工具条 | 可见 | 运行中禁用 | 空层栈提示 | 审计错误 |
| 下一步 | 指向下一阶段 | 原因提示 | 5/5 已交付时隐藏 | 失败保留状态 |

## 验收

1. 任务列表：进度文字、归档原因、筛选空态。
2. 任务详情：对象摘要、当前下一步。
3. 输入池：动作折叠且默认输入可识别。
4. 层栈：工具条分组、已入库带资产 ID。
5. 全链：确认 → 导出 → 交付只出现一个主操作。

## 导演台播放诊断（B-114 / 5.41.93）

- 大窗预览底部有 `scene-big-diagnostics`，主舞台进度条下有 `scene-playback-diagnostics`，一行显示：播放状态、实测/目标 fps、本帧素材 loaded/total、未就绪/失败 clipId、预载队列、缓存已载/失败/平均加载 ms、跳帧/等待素材。
- 播放用 requestAnimationFrame 时间驱动 + 1.25s 预载窗口；目标帧素材还没加载好时停在当前帧等 `onload`（error 不无限等），不显示空白素材帧。细节见 `docs/SCENE-PLAYBACK.md`。
- 5.41.94：暂停/拖动后恢复若音频 `<audio>.seekable` 不覆盖目标秒数，会 `load()` 重载并等 `loadedmetadata` 后重试（最多2次）；`seekable.end=Infinity` 视为可 seek。此前 t-023 的声床 seekable 掉成 0，导致恢复时声床从 0 秒重播、配音在 19.5 秒。
