# 导演台 UI 规约（五阶段，5.40.87 起）

目标：导演台不是一张无限长的编辑器，而是**和图层同构的五阶段交付工作台**。
编辑（编排）始终是最核心的工作区，但「素材/确认/导出/交付」必须一眼可见、可展开、有状态。

## 1. 顶部对象头

直接复用 `TaskHeader`（与图层同一组件）：

- taskId / 标题
- `进度 x/5 · stateLabel` + 5 个状态 dot
- [让智能体接着做]
- 唯一主按钮：来自 `detail.progress.next`（`添加 clip` / `修引用` / `确认这版` / `导出` / `交付`）
- 场景不显示图层画布按钮行（`showCanvas:false`）；场景尺寸/帧率/时长/背景放进「素材」阶段

## 2. 五个阶段

标签来自 `detail.progress.steps`（后端唯一来源）：

| # | 阶段 | 状态摘要 | 展开后内容 |
|---|---|---|---|
| 1 | 素材 | 已加入 / 待添加 · 画布× · fps · 帧数 | 场景 meta、从资产池添加 clip @ 当前帧 |
| 2 | 编排 | n clip · 代码层/actor 数量 | 代码层摘要、舞台、播放/逐帧、时间轴、clip 检查器、actor、选中的 clip |
| 3 | 确认 | 已确认 dc-xxxx / 已过期 / 待确认 | 确认状态、digest、依据/人/时间、确认按钮、历史确认次数 |
| 4 | 导出 | 完成 / 已过期 / 待导出 · N 份 | 导出 MP4+WAV、当前选中导出事实、历史导出卡片 + 选哪一份导出 |
| 5 | 交付 | 已交付 / 已过期 / 待交付 | 交付按钮、导出到目录…、当前交付事实、导出到目录历史 |

- 大窗预览（5.41.3）：舞台操作栏「大窗预览」把当前帧放大到视口内（≈92vw/最高 1500px，16:9 约 1300px 宽）；一个大窗画布复用主画布（同原生分辨率、同播放头/播放状态/音频），不重复执行 code layer；大窗内隐藏编辑选中路径，含播放/上一帧/下一帧/进度条；Esc、关闭按钮或点遮罩退出并停止播放。

阶段行使用共用 `StageSection`（和图层 `TaskDetail` 同一组件）：
`S.row` + 左侧阶段名/展开 icon + 右侧摘要 + 展开/收起按钮；`data-ls-stage=id` 可供滚动定位。

## 3. 默认状态

- 初始只展开「编排」（`openSections={layers:true}`）；其余阶段为可单击的摘要行。
- 独立展开：打开「确认/导出/交付」不折叠「编排」；多个阶段可同时展开。
- 切换 taskId 时重置为只展开「编排」。
- 顶部主按钮：
  - `confirm/export/deliver` → 沿用图层行为，直接调对应动作（成功后进度推进、message 在头部下方）
  - `layers` → 若 label 是「添加 clip」则展开并滚到「素材」；「修引用」则滚到「编排」

## 4. 状态与主次

- 阶段完成/过期由 `detail.progress.steps.status` 提供；顶部 dot：done=ok、blocked/expired=warn、pending=muted。
- 阶段内动作按阶段归位：确认只在确认阶段、导出+历史在导出阶段、交付+目录导出在交付阶段。
- 顶部只有 1 个 primary（`TaskHeader.next`）；阶段内操作按钮为 default/mini，避免多个主按钮。
- 「导出到目录…」是 files 模式（散写）；zip publish 保持 `task_publish`（图层原有 zip 入口不动）。
- 错误/警告（引用问题、actor 问题、code error）在阶段之前统一展示；操作 message 也在头部下方，不会被折叠省掉。

## 5. 5.40.87 实现边界

- 仅导演台；精灵仍是独立视图（后续接同一外壳）。
- 5.40.87 时素材阶段只展示事实 + 添加 clip；5.40.89 已补画布/帧率/时长/背景编辑（见第 7 节）。
- 阶段行是「交付 checkpoint 视图」，不是锁步向导：编排一直可点开。
- 本文件是跨 deliverable 的导演台补充规约，不改变 `UI-SPEC.md`（图层 v1）。

## 6. 精灵当前复用（5.40.88）

精灵用同一个 `TaskHeader` + 共用 `StageSection`；标签来自 `detail.progress.steps`：
`输入 → 资产 → 确认 → 导出 → 交付`，默认展开「资产」。

| # | 阶段 | 内容 |
|---|---|---|
| 1 | 输入 | 规格契约、当前 v / 已看帧数、sprite assetId |
| 2 | 资产 | 帧预览/播放/帧条/洋葱皮、当前帧信息、帧历史、外部编辑、workbench 待保存/历史对比 |
| 3 | 确认 | 确认状态/digest/decision 依据 + 确认按钮 |
| 4 | 导出 | 导出能力、导出按钮、当前导出事实、历史导出 |
| 5 | 交付 | 交付按钮、导出到目录…、当前交付事实、目录导出历史 |

精灵的 `next`：`input` → 打开并滚到「输入」；`confirm/export/deliver` → 直接调用对应动作。
`badge` 旧 helper 保留但不再用于 header；确认信息也在「确认」阶段出现。

## 7. 素材阶段场景设置（5.40.89）

「素材」阶段在场景 meta 下面增加 `SceneSettingsForm`（`data-probe="scene-settings"`）：

- 画布宽 / 画布高（16–8192 整数）→ `api.post('canvas', {canvas:{w,h}})`
- 帧率 fps（1–120 整数）、总帧数（1–100000 整数）、背景（`transparent` 或 `#rrggbb`）→ `api.post('scene', {ops:[{op:'set_scene',...}], expectedSceneRevision})`
- 只提交改变了的字段；画布和场景字段同时改时先 canvas 后 set_scene；任一失败显示错误并 `reload` 回真实状态
- 只有全部合法且确有变化才能「应用设置」；「恢复」回当前值
- 提示：改画布/规格会让旧确认、导出、交付过期；画布不缩放已放 clip，超出部分会被裁剪
- 字段带 `data-probe`：`scene-setting-width` / `-height` / `-fps` / `-duration` / `-background`；应用按钮 `scene-settings-apply`
- 写入沿用已有路由和 optimistic lock，没有新增后端工具或数据字段
