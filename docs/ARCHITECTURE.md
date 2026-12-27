# 架构与文件边界

> 由 `docs/architecture.json` 生成，不要手改；改清单后跑 `node tools/arch-doc.mjs --write`。
> 先看本页，或跑 `node tools/arch-query.mjs --file <path>` 只取需要的条目。

## 1. 分层

| 层 | 路径 | 允许 | 禁止 |
|---|---|---|---|
| entry · 入口 / 组装 | client/src/app.js<br>client/src/index.js | 插件注册；根布局；错误边界 | 业务请求；轮询；直接操作 localStorage 业务数据 |
| containers · 页面容器 | client/src/containers/ | 页面组件；请求编排；组合 hooks 与 views | 宿主注册；直接写工作区文件 |
| task · 任务状态 hook | client/src/task/ | api；React hook；组合 views | 直接渲染 JSX 树；重复轮询 git |
| views · 展示组件 | client/src/views/ | props；controls/tokens；局部 UI state | fetch；轮询；依赖父组件闭包变量 |
| primitives · 控件 / 主题 | client/src/controls.js<br>client/src/tokens.js<br>client/src/react.js | DOM 事件；token | 业务状态 |
| state · 客户端状态基础设施 | client/src/git-state.js<br>client/src/persist.js<br>client/src/trace.js<br>client/src/log.js<br>client/src/i18n.js<br>client/src/version.js | fetch；localStorage；window 事件 | 业务组件 |
| generated · 构建生成 | client/src/styles.gen.js | 被 app 引用 | 手改 |
| host · Host 分层 | lib/core/<br>lib/domain/<br>lib/io/<br>lib/ops/<br>lib/tools/ | core ← domain ← io/ops/tools 单向依赖 | 反向依赖；跨层直接调 UI |
| tooling · 构建 / 发布工具 | tools/ | 生成变体；门禁检查 | 运行时代码；被客户端打包 |

## 2. 文件登记

| 文件 | 层 | 说明 |
|---|---|---|
| `client/src/app.js` | entry | 入口：插件注册、根布局、错误边界 |
| `client/src/containers/Panel.js` | containers | 工作台面板壳：任务列表/详情/流程弹窗编排 |
| `client/src/containers/TaskBatchDialog.js` | containers | B-20 面板批量拆层计划/入队弹窗 |
| `client/src/containers/TaskDetail.js` | containers | 任务详情容器：状态/布局/子组件编排；操作走 taskActions |
| `client/src/containers/TaskJobsPanel.js` | containers | 任务详情 job 入口与队列面板容器（J4） |
| `client/src/controls.js` | primitives | Btn/Field/Modal/Select 等控件 |
| `client/src/dir-picker.js` | state | 宿主目录选择器共享槽（app 注入 / ResourcePicker 读取） |
| `client/src/git-state.js` | state | Git 状态单例：轮询/签名/订阅 |
| `client/src/i18n.js` | state | 文案 |
| `client/src/index.js` | entry | 客户端模块装配 |
| `client/src/log.js` | state | 日志与路由常量 |
| `client/src/persist.js` | state | UI 状态 localStorage 持久化 |
| `client/src/react.js` | primitives | React/h 注入 |
| `client/src/session-nav.js` | state | 宿主会话导航共享槽（uiWorkspace.openSession） |
| `client/src/styles.gen.js` | generated | 构建生成：PANEL_CSS |
| `client/src/task/taskActions.js` | task | 任务操作函数（确认/导出/交付/保留/审计）；状态由容器注入 |
| `client/src/task/useTaskData.js` | task | 任务数据：detail/keeps/refFile/load |
| `client/src/task/useTaskFlow.js` | task | 流程弹窗：取详情/开关/按节点跳段 |
| `client/src/task/useTaskJobs.js` | task | 工作区异步队列数据/显式取消与重试（J4） |
| `client/src/task/useTaskUi.js` | task | 任务 UI 状态：选择/折叠/对比 |
| `client/src/tokens.js` | primitives | 主题 token 与样式 |
| `client/src/trace.js` | state | 分级日志 |
| `client/src/version.js` | state | 构建版本号 |
| `client/src/views/AssetDetail.js` | views | 资产详情弹窗：摘要/基本信息/版本引用/底部动作 |
| `client/src/views/AssetLibrary.js` | views | 面板资产库（P4）：列出资产并加入当前任务输入池 |
| `client/src/views/AudioTaskView.js` | views | 音频任务视图（2C）：轮次折叠 + 多音频试听/保留 + 确认/导出/交付与空态引导 |
| `client/src/views/ProjectBoard.js` | views | Workspace 项目看板：任务列表顶部 NOW 卡 + 四格只读弹窗 |
| `client/src/views/VirtualList.js` | views | 轻量虚拟滚动列表（B-80）：任务列表 + 资产库共用，仅挂可见行+overscan |
| `client/src/views/SceneCodeLayers.js` | views | 导演台代码层卡片列表（B-81）：每层一张只读卡，查看源码/参数/问题，跳转起始帧 |
| `client/src/views/code-format.js` | views | TextViewer 只读 JS 格式化：Prettier standalone 包装函数体预览，不写回源文件 |
| `client/src/views/CanvasDialog.js` | views | 调整任务画布弹窗 |
| `client/src/views/DeliverModal.js` | views | 展示组件（只收 props） |
| `client/src/views/DeliverSection.js` | views | 展示组件（只收 props） |
| `client/src/views/DeriveDialog.js` | views | 展示组件（只收 props） |
| `client/src/views/EnvModal.js` | views | 展示组件（只收 props） |
| `client/src/views/ExportDirControl.js` | views | 交付→导出到目录（files）：父目录+新建子目录、回执与历史 |
| `client/src/views/ExportHistoryPanel.js` | views | 精灵/导演台导出历史版本列表与选择：导出→交付/导出到目录 |
| `client/src/views/ExportSection.js` | views | 展示组件（只收 props） |
| `client/src/views/FlowModal.js` | views | 展示组件（只收 props） |
| `client/src/views/HandoffDialog.js` | views | B-2/C3 交接确认卡视图 |
| `client/src/views/HistoryCardHeader.js` | views | 展示组件（只收 props） |
| `client/src/views/InputPool.js` | views | 展示组件（只收 props） |
| `client/src/views/InputAssetPicker.js` | views | 输入池资产选择弹窗：资产池优先、多选、版本选择、已在输入池标记；文件导入次入口 |
| `client/src/views/JobQueue.js` | views | 异步队列面板：只读状态 + 失败分类 + 取消/重试（J4） |
| `client/src/views/LayerStackRows.js` | views | 展示组件（只收 props） |
| `client/src/views/Lightbox.js` | views | 展示组件（只收 props） |
| `client/src/views/NewTaskDialog.js` | views | 展示组件（只收 props） |
| `client/src/views/PositionModal.js` | views | 展示组件（只收 props） |
| `client/src/views/PreviewToolbar.js` | views | 展示组件（只收 props） |
| `client/src/views/PublishDialog.js` | views | 展示组件（只收 props） |
| `client/src/views/ReferenceHistory.js` | views | B-8 参考图历史版本缩略 + 对比弹窗 |
| `client/src/views/ResourcePicker.js` | views | 展示组件（只收 props） |
| `client/src/views/ReviewView.js` | views | 展示组件（只收 props） |
| `client/src/views/ShareInputDialog.js` | views | 右键层行 → 复制到其他任务输入池 |
| `client/src/views/SpritePlayer.js` | views | 精灵帧动画预览播放器（v0） |
| `client/src/views/SpriteTaskView.js` | views | 精灵交付任务视图：帧条/洋葱皮/确认/导出/交付 |
| `client/src/views/SceneTaskView.js` | views | 导演台场景视图：TaskHeader + 五阶段折叠（素材/编排/确认/导出/交付），舞台/时间轴/检查器常驻编排区 |
| `client/src/views/SceneClipInspector.js` | views | 导演台 clip 检查器（从 SceneTaskView 抽出）：时间/变换/循环/删除 |
| `client/src/views/SceneSettingsForm.js` | views | 导演台素材阶段场景设置：画布宽高 + fps/时长/背景 + 失效提示 |
| `client/src/views/StageSection.js` | views | 任务阶段折叠行：图层/导演台共用阶段名/摘要/展开 |
| `client/src/views/scene-view-helpers.js` | views | 导演台场景视图 helper：字段工具提示 + 逐帧可见性/transform 显示格式化 |
| `client/src/views/scene-25d.js` | views | 导演台 2.5D Canvas 预览 helper：projection 网格三角形绘制（与 Python 导出同公式） |
| `client/src/views/scene-playback.js` | views | B-114 导演台预览播放 helper：stage draws、1.25s 预载窗口、时间驱动时钟、加载/帧率诊断汇总 |
| `client/src/views/StackPreview.js` | views | 展示组件（只收 props） |
| `client/src/views/StackToolbar.js` | views | 层栈工具条：查看过滤/动作/更多菜单 |
| `client/src/views/StackView.js` | views | 展示组件（只收 props） |
| `client/src/views/TaskCard.js` | views | 任务列表行：语义进度、归档原因、归档动作 |
| `client/src/views/TaskHeader.js` | views | 任务详情对象头部：身份/进度/渐进式下一步 |
| `client/src/views/TaskJobs.js` | client | 任务详情异步 job 只读状态 |
| `client/src/views/TaskStackSection.js` | views | 任务详情产出段的层栈区：工具条/预览/层行/合并 |
| `client/src/views/TextViewer.js` | views | 展示组件（只收 props） |
| `docs/ui/asset-library.md` | docs | 资产库/资产详情页面规格、控件与状态矩阵 |
| `docs/ui/CHECKLIST.md` | docs | UI 验收清单 |
| `docs/ui/deliver-detail.md` | docs | 交付详情弹窗规范 |
| `docs/ui/DESIGN.md` | docs | 资产工作台 UI 设计规范 |
| `docs/ui/dialogs.md` | docs | 弹窗与表单规范 |
| `docs/ui/modal-sizing.md` | docs | 弹窗尺寸档位与最大显示区域规范 |
| `docs/ui/patterns.md` | docs | 共享 UI 模式规范 |
| `docs/ui/README.md` | docs | UI 文档地图 |
| `docs/ui/workbench.md` | docs | 任务工作台页面规范 |
| `lib/core/assets.js` | host | 资产池存储（assets.json / assets/<id>/vN） |
| `lib/core/capability-library.js` | host | 全局能力库：外置数据目录、版本发布、pin 解析、摘除 |
| `lib/core/jobs.js` | host | Job 存储路径约定（工作区 .assetstudio/jobs） |
| `lib/core/round-inputs.js` | host | 轮次输入快照（执行时复制） |
| `lib/core/sprite-assets.js` | host | 精灵资产池 v0：规范包校验/导入/帧引用（D-024） |
| `lib/core/workspace/workbench.js` | host | 工作台目录指纹：会话目录、README、路径安全（过程层） |
| `lib/core/workspace/write-queue.js` | host | B-5 同工作区写队列：FIFO + 异步上下文重入 |
| `lib/domain/batch-jobs.js` | host | 批量计划/去重/入队（J3，最多 20 项，dry-run） |
| `lib/domain/capability-jobs.js` | host | 能力异步提交/执行：入队固定源层快照（J2b） |
| `lib/domain/deliverables.js` | host | 多资产交付 adapter registry：layer-stack 首个 adapter，dispatch confirm/export/deliver |
| `lib/domain/failure.js` | host | 失败分类稳定错误码 helper（B-19） |
| `lib/domain/handoff.js` | host | C3 handoff 摘要/意图 prompt（B-2） |
| `lib/domain/job-ledger.js` | host | 工作区 Job 账本：创建/查询/取消/等待/恢复（J1） |
| `lib/domain/job-runtime.js` | host | Host 进程内 job worker：调度器启动/工作区注册 |
| `lib/domain/job-scheduler.js` | host | Host 进程内 Job 调度器：任务串行 / lane 并发（J1） |
| `lib/domain/jobs.js` | host | Job 记录模型与状态机（J0） |
| `lib/domain/progress.js` | host | 5 步任务进度与下一步的唯一来源 |
| `lib/domain/reference-history.js` | host | B-8 参考图版本历史（扫描 refs/<task>@vN 不修改文件） |
| `lib/domain/split-jobs.js` | host | split 异步提交：入队时固定输入快照与参数 |
| `lib/domain/split-run.js` | host | split 执行：同步 task_run 与异步 job runner 共用 |
| `lib/domain/sprite-deliverable.js` | host | 第二个 deliverable adapter：sprite 资产版本确认/导出/交付（复用 sprite-export 能力） |
| `lib/domain/sprite-frame-edit.js` | host | 精灵单帧外部编辑：workbench 工作副本 → 校验 → 新 sprite version |
| `lib/domain/sprite-export-runner.js` | host | sprite-export 能力 runner：确认快照→脚本→校验落盘→导出记录 |
| `lib/domain/sprite-import-runner.js` | host | sprite-import 能力 runner：调工作区脚本→校验规范包→导入+provenance（D-026） |
| `lib/domain/stage-jobs.js` | host | 脚本阶段异步提交/执行：固定 stage 配置（J2b） |
| `lib/domain/write-scope.js` | host | B-5 写工具/写 POST 分类 |
| `lib/io/routes/assets.js` | host | 资产池路由：assets 列表 / asset 更新/弃用 |
| `lib/io/routes/batch.js` | host | B-20 批量计划/入队 route（委托 batch-jobs） |
| `lib/io/routes/handoff.js` | host | C3「让智能体接着做」路由：preview → create session → prompt |
| `lib/tools/assets.js` | host | asset_import/register/list/get/update/archive/add_version |
| `lib/tools/job-tools.js` | host | task_job 与 task_batch 工具定义（拆自 tools/task.js） |
| `lib/variant.js` | host | Host 变体（稳定默认；dev 包生成时覆盖） |
| `tools/client-build.mjs` | tooling | 客户端构建（--variant/--pkg-name/--out） |
| `tools/dev-package.mjs` | tooling | 生成 .dev/package（包名/locale/patch/client） |
| `tools/variants.mjs` | tooling | 变体单一源（stable/dev 标识） |
| `lib/domain/scene-materials.js` | host | 导演台素材库 v0（B-82）：纯代码素材 materialId@version、群组/标签、确认状态、使用条件、引入 |
| `lib/tools/scene-materials.js` | host | scene_material / scene_material_group 工具 |
| `lib/tools/surface.js` | host | B-113 P1a assetstudio_surface：按能力包给当前 agent 装配工具面（per-agent tools.restrict mask） |
| `client/src/views/SceneMaterialLibrary.js` | views | B-84 导演台素材库管理 UI：三态列表、详情元数据/确认/新版本/下架、群组管理、可用素材引入 |
| `lib/domain/scene-material-warnings.js` | host | B-83 导演台素材引入状态检查：派生 warnings（越界/画布不符/缺失/本地修改/下架），只读不进 digest |
| `client/src/views/SceneMaterialCreateDialog.js` | views | B-84 从代码层选择创建素材草稿 / 新版本的弹窗（标签、群组、选层） |
| `client/src/views/SceneContentTabs.js` | views | B-85 导演台内容区 Tabs（片段/代码层/演员/分组）+ 片段/分组折叠清单 |
| `client/src/views/SceneActorPanel.js` | views | B-85 导演台演员 Tab 内容（从 SceneTaskView 抽出的状态机/事件/口型列表） |
| `lib/domain/flows.js` | host | B-86 工作区制作流程 Flow v0：fl-NNNN、taskId 节点、带 digest pin 的边、状态派生、环校验、insert_between/rebind |
| `lib/tools/flows.js` | host | flow_get / flow_apply：agent-first 流程读面（NEXT/attention）与原子 ops |
| `client/src/views/FlowBoard.js` | views | 工作区级 Flow 只读查看：流程列表、拓扑序节点、依赖边与状态 |
| `lib/core/perf.js` | host | B-88 轻量性能观测内存环：route/ client workspace 样本、p50/p95/max 聚合、workspace 分段 |
| `lib/tools/perf.js` | host | perf_snapshot（assetstudio_admin 动作）：读取性能样本、可清空内存环 |
| `client/src/views/TaskSearchPanel.js` | views | B-90 任务列表检索面板：关键词(id/标题 AND)+类型+进度桶(纯客户端)，与状态tab叠加 |
| `client/src/views/TaskBulkBar.js` | views | B-96 任务列表批量选择条：Checkbox 全选/已选计数/批量归档恢复确认弹窗与结果 |
| `client/src/views/scene-fonts.js` | views | B-111 导演台自定义字体加载：FontFace 载入 scene.fontAssets 并映射 asset:as-0001@v1 的 Canvas 字体族 |
| `lib/core/font-assets.js` | host | B-111 字体资产文件头校验：TTF/OTF/TTC 的简单 SFNT 魔数检查 |
| `lib/domain/scene-material-asset-refs.js` | host | B-110 v1 素材资产依赖反查：未下架素材引用中的资产禁止 deprecated/回收 |
| `client/src/views/FontGlyphPreview.js` | views | B-112 字体资产字样预览：FontFace 加载指定资产版本，示例字样渲染 |
| `client/src/views/SpriteImportCapabilityDialog.js` | views | B-36 sprite-import 能力导入弹窗：选已注册能力、填输入与 params JSON、调 asset route 并选中导入精灵 |
| `lib/domain/font-usage.js` | host | B-112 字体资产引用反查：扫描当前 manifest 的 scene code layer 源码 font asset 引用 |

## 3. 规则

- views/ 只消费 props；取数、轮询、业务副作用一律放 task/ 或 state 单例。
- 一个状态只有一个 owner；派生状态不进 useState。
- 外部状态变化统一走 git-state 单例；事件总线只做即时刷新优化。
- 图片/缓存版本用内容事实（sha + mtime + size），不要用 dirty 列表。
- app.js 只做组装；新增功能 = views 展示 + task hook 状态 + 在入口装配。
- 客户端 bundle 只在页面加载时取一次：装新版本后必须刷新页面。
- 稳定版与开发版的标识统一从 tools/variants.mjs 取；dev 包生成时覆盖 lib/variant.js。
- 稳定版装 releases/stable/package 冻结包；开发只改 .dev/package，发布才替换稳定包。

## 4. 加功能的固定路径

1. 新展示：client/src/views/X.js（只收 props）
2. 新状态/请求：client/src/task/useX.js
3. 组装：app.js 或 task 组件里传 props
4. 外部状态：订阅 git-state，不要新增轮询
5. 门禁：node tools/gates.mjs（含架构清单/规模/视图边界）

## 5. 按需查询（给智能体）

```bash
node tools/arch-query.mjs --file client/src/views/ReviewView.js
node tools/arch-query.mjs --layer views
node tools/arch-query.mjs --rules
```

门禁：`node tools/check-architecture.mjs`（清单 ↔ 文件 ↔ 本文一致）。
