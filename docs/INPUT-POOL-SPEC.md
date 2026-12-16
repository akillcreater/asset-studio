# 输入池资产选择规约（5.40.90）

## 背景

图层「添加输入」原来直接开文件选择器，走 `input add path`；后端虽然会先 `importAsset` 再引用 `assetId@version`，但 UI 看不到资产池：
用户只能从目录或「最近用过的参考图（实际是 task.reference.sourcePath）」选，无法按资产 id/alias/状态/版本选，也不能看到「已在输入池」。

## 入口

- 输入池「**添加资产…**」→ `InputAssetPicker`（资产池优先）
- `TaskHeader` 的 next「添加输入」→ 同一个 `InputAssetPicker`
- 资产库 modal 的「加入输入池」保留（同一 `input add assetId` 后端语义）
- 资产选择器右上「**从文件导入…**」→ 关闭资产选择器，打开原来的 `ResourcePicker`（文件/目录/拖拽）
  - 仍是 `input add path`，会先进入资产池再加入输入池；属于次入口
  - 文件导入按顺序 `await postInput`，最后一张才是默认拆图；修复 5.40.89 之前并发 POST 乱序
  - 原来的「最近用过的参考图」标题改为「最近参考图文件」，明确是文件路径来源而非资产

## 资产选择器行为

- 只列 `assetType=image`；`assets` 默认已排除 deprecated，所以选择器不再出现弃用行（原有置灰防御保留）
- 搜索 id / alias / name / role / tags（客户端过滤）
- 默认按 `lastUsedAt` 降序，其次 `updatedAt` 降序（`assets` 路由由 active input.addedAt 计算 `lastUsedAt`）
- 行信息：缩略图、`as-xxxx`、状态 badge、alias/name、尺寸、当前版本/版本数、role、被 n 个输入池引用、最近用于输入时间、tags
- `已在输入池：vN` 标出当前任务已有的相同 assetId@version；这些版本不可再选
- 每个资产可选可用版本（不含已在输入池的版本），默认 currentVersion；多版本资产选中后出现「引用 vN」下拉
- 多选按勾选顺序 `picked` 记录；按顺序逐条 `api.post('input', {action:'add', assetId, version, role, name})`
  - `role` / `name` 取自资产 `role` 与 `alias || name`（不再一律强制 `role:'ref'`）
  - 全部成功后 `onReload`，关闭 modal，调用 `onResult` 在输入池消息区显示「已加入输入池：as-xxxx@vN、…」
  - 捕获失败显示在 modal 内，不关闭
- 底部显示「已选 N：as-1@v2 → as-2@v1」，明确最后一张是默认拆图层
- 空态提示没有匹配的图片资产，并指路「从文件导入…」

## 不改/边界

- 不改 `task.inputs` 的引用结构；仍然是 `{id, assetId, assetVersion, path, sha256, role, name, ...}`。
- 仍不提供「输入池引用升到资产最新版本」按钮；需要重新添加新版本，旧版本保留历史。
- 资产选择器当前只接图层输入（图片）；其他资产类型由对应交付物流程处理。
- 不做分页；资产池接口一次返回（沿用现有 UI 假设）。
