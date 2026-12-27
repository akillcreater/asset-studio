# 任务列表批量选择与归档 v0（B-96）

范围：任务列表首页。**只做批量选择、当前结果全选、批量归档/恢复**；不做批量确认/导出/交付、跨任务运行或删除。
现有 `task_batch` 是任务详情里的多输入入队（split/capability/stage），与本页无关，不混用。

## 检索 + 批量（B-102）

- 检索与批量**不是互斥模式**：可先筛出「已交付」等结果，再 `全选当前结果` → 批量归档。筛选条件决定命中集，`已选 N / 当前 M` 始终指当前可见过滤后的任务。
- 检索面板展开且批量模式开启时：`TaskSearchPanel.footer` 槽接收 `TaskBulkBar`，合并为**同一块 surface.card**，中间用 `S.line2` 内部分隔线 + `批量处理` label。embedded BulkBar 不再套第二个蓝框/蓝底，不另起一行 margin。
- 检索面板收起但仍在批量模式：`TaskBulkBar` 继续作为独立条贴在 filterBar 下方，不能随面板隐藏。顶部 `批量选择` 入口永远保留（不藏进检索面板）。
- 批量模式开关/取消选择仍由顶部 `批量选择` 与 BulkBar `取消选择` 控制。检索与批量可以共存，不互斥。
- 筛选条件（tab / 关键词 / 类型 / 进度）变化时仍保护性清空已选（避免误操作隐藏项），但必须给反馈：`筛选条件已变化，已清空之前已选的 N 项`（BulkBar `role=status`）。之后点选/全选/退出/执行会清掉该 notice；选 0 项改条件不提示。

## 入口与选择模式

- 筛选条加 `批量选择` 动作按钮（`Btn mini`，selected 表示模式开启）。
- 开启后列表进入选择模式：
  - 每行左侧出现既有自绘 **Checkbox**（不用 Btn selected 冒充）。
  - 主打开区点击改为勾选/取消，不打开任务。
  - 隐藏该行的 `流程` EntryLink 和 `更多` icon，避免误触弹窗。
  - 选中态只作用于整张 row 容器：外层 row 背景 `S.state.selected` + 边框 `S.state.selectedBorder`（Checkbox gutter 和右侧背景一起吃底色）；内部主打开 Btn 不得 selected、不得有第二套边框/底色。Checkbox 画勾；hover 也由 row 负责。
  - filterBar 下方 display `TaskBulkBar`。
- BulkBar 内容：`全选当前结果` Checkbox（支持 indeterminate 半选）、`已选 N / 当前 M`、`批量归档 n`、`批量恢复 n`、`取消选择`，以及最近一次操作结果提示。
- `全选当前结果` 只作用于**当前筛选后可见 tasks**；切换 tab / 改检索条件 / 换 session 自动清空已选；切换 workspace/session 退出批量模式。
- `取消选择` 退出批量模式并清空已选；再次点 `批量选择` 同样退出。

## 批量动作

- `批量归档 n`：只对选中且未归档的任务生效；确认弹窗标题 `批量归档 n 个任务？`，说明文件与资产保留、可在已归档恢复；按钮 `取消 / 确认归档`。
- `批量恢复 n`：只对选中且已归档的任务生效；同样确认弹窗。
- 确认后调用 `taskarchive`（POST）批量载荷 `{session, taskIds:[...], archived}`；**一次请求、一次清单写入、一次 git 提交**（domain `setTasksArchived`）。
- 后端逐项回执 `{taskId, ok, unchanged?, archived, error?}`；缺任务/无效项不阻止其它有效项，`failed>0` 如实返回 `ok:false` + results。已处于目标状态的项幂等跳过，不重复写。
- 成功后清空已选（失败项保留选中，显示原因）；调用 `load()` 刷新列表；BulkBar 的 result status 显示 `已归档 N 个 · 跳过 M 个 · 失败 K 个`。
- 批量操作只改 archivedAt / archivedBy / archivedReason / updatedAt；不删除文件、资产、确认或交付记录。不改 digests。
- 前端不在 for 循环里发 N 次 taskarchive；旧单任务 `taskarchive` 路径保留兼容。

## 边界

- 无选中项时批量动作禁用。
- 0 条可见结果时 BulkBar 仍显示已选0/当前0，全选无效果。
- 只读/写失败给出文案，不覆盖用户已选与输入。
- 批量确认/导出/交付/运行不在 v0；批量删除不做。
