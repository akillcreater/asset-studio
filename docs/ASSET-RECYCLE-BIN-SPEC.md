# 资产回收站与生命周期规约（5.40.91）

## 状态语义

`deprecated` = 在回收站里；不再作为活跃资产展示。`draft` 与 `approved` 是活跃资产（质量门不等于生命周期）。

```text
draft ──确认资产──→ approved
  │                    │
  └── 弃用 ────────────┴──→ deprecated ──恢复为草稿──→ draft
```

- 允许：`draft→approved`、`draft→deprecated`、`approved→deprecated`、`deprecated→draft`
- 不允许：`deprecated→approved`（必须先在回收站恢复为草稿，再确认）
- `updateAsset` 统一校验状态转换；UI 的 `asset update` 与 `asset_update` / `asset_archive` 工具共用同一规则
- 弃用不改文件/版本/引用；只是生命周期标记

## 资产库入口

- 主筛选：`全部` / `草稿` / `已确认`；`全部` 不再包含 deprecated
- 主筛选右侧独立「回收站 (N)」；N 来自 `assets` 响应 `counts.deprecated`
- 进入回收站：标题区「回收站 · 已弃用资产」+「← 返回资产库」；不显示导入按钮；行操作是「查看」「恢复为草稿」
- 空态：「回收站是空的」
- 状态 badge 在回收站里显示「已弃用」；主列表永远不出现 deprecated

## 草稿弃用

- 资产详情底部：草稿状态同时显示「确认资产」「弃用资产」；已确认只显示「弃用资产」
- 点击弃用先弹「弃用资产 · 移入回收站」确认：说明文件/版本/已有引用保留，不能新增输入引用，可在回收站恢复为草稿
- 确认后调用既有 `asset update status=deprecated`，刷新详情与资产库列表
- 回收站里「恢复为草稿」立刻完成（无确认），恢复后要重新确认才是 approved

## 默认可见性与 API

- `listAssets` 默认排除 deprecated；只有 `status:'deprecated'` 或内部 `includeDeprecated:true` 才返回回收站
- `assets` 路由：默认列表不含 deprecated；响应新增 `counts {all,draft,approved,deprecated}`，`all` 不含 deprecated；`status:'deprecated'` 为回收站
- `asset_list` 工具默认同样不含 deprecated；回收站用 `status:"deprecated"` 显式查看
- `InputAssetPicker` 获取的 `assets` 默认已是活跃资产，因此不再出现弃用灰行（原置灰逻辑会自然走不到）
- 场景 `assetChoices` 等资产选择统一拿活跃资产，禁止把回收站资产作为新引用

## 已有引用

- 已成立的输入池引用保留，不删除不失效；`buildTaskDetail` 给每个 input 附 `assetStatus`（从资产台账按 assetId 查）
- InputPool 行内标「已弃用 · 引用保留」，仍可查看/加入层栈；只是不能再新增该资产引用
- 回收站资产详情仍显示「版本与引用」，可看到仍在使用它的 taskId/inputId

## 边界

- 暂无「永久删除」、批量清空回收站、批量替换引用
- 不改变 `getAsset` 的读取；回收站详情仍可打开
- 资产导入/建立仍可指定状态（含 approved）；本次改的是已有资产的转换与默认可见性

## 面板刷新与回收站退出（5.40.93）

- `AssetLibrary` 打开时每 3s 静默重拉 `assets`（`load(true)` 不闪 busy，只在页面可见时）；另在标题行提供「刷新」按钮
  - 外部工具（`asset_import_many` 等）不会发 `refreshBus`，之前打开着的资产库会一直显示旧列表
  - 回收站状态不粘住：关闭弹窗/重新打开时若 `status==='deprecated'` 自动复位为空（全部活跃资产）
- `useTaskData` 在任务详情可见时每 5s 轻量重拉 task detail（有 open job 时改 3s）；外部 `task_import` 产生的轮次不再需要手动刷新
- 面板顶部「刷新」仍只重拉 workspace 列表；打开中的资产库和任务详情由上述轮询/按钮兜底
- 该修复对应反馈 `20261216-2027-asset-panel-not-showing-imported-assets`：数据与过滤没问题，是 UI 缓存/回收站状态
