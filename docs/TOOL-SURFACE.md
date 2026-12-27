# B-113 工具面装配：assetstudio_surface

5.41.90 起，当前 agent 可用 `assetstudio_surface` 给**自己**装配下一页可见的插件工具面。
它只调用 DSH 的 per-agent `agent.ctx.tools.restrict({ deny })`，不改注册、不改 execute 权限、不写盘、不影响其他 agent；插件卸载或 agent disposed 时释放 mask。

## 用法

```js
assetstudio_surface({ action: "status" })                         // 当前装配与可见清单
assetstudio_surface({ action: "set", bundles: ["scene", "assets"] }) // 精确装配（core 永久保留）
assetstudio_surface({ action: "add", bundles: ["sprite"] })
assetstudio_surface({ action: "remove", bundles: ["flow", "layer"] })
assetstudio_surface({ action: "reset" })                          // 恢复 full
```

`bundles` 只接受可选包：`task` 14、`assets` 6、`scene` 11、`sprite` 7、`audio` 4、`layer` 2、`flow` 2。
`core` 永远保留（13）：`workspace_current`、`workspace_open`、`workspace_board_get`、`task_list`、`task_status`、`task_get`、`task_context`、`task_confirm`、`task_export`、`task_deliver`、`assetstudio_admin`、`assetstudio_help`、`assetstudio_surface`。

## 语义

- 默认 `full`：59 个入口全见（含 admin/help/surface）。
- `set` 选出的包为空 → 仅 core；`set` 选满 → 等价 full。
- `add` / `remove` 在原状态上微调；从 full 直接 `remove` 会进入 custom。
- 只影响当前 agent，其他 agent/全局注册不变；`reset` 交给 DSH 的 restrict disposer 恢复。
- 返回 `visibleTools` / `visibleCount` / `hiddenCount` / `activeBundles` 可核对；`tools/change` 由 DSH 发出。
- `ctx.agents` 不是本插件强依赖：当前实现只做显式 `exec.agent.ctx.tools.restrict`，不为已有 agent 做 reload 重建（下一次显式调用重新装配）。

## 实现位置

- `lib/tools/surface.js`：包表、runtime（set/add/remove/reset/dispose）、工具定义与文本
- `index.js`：注册 + `ctx.effect` 清理 + `agent/disposed` 清理
- 测试：`tests/tool-surface-assembly.test.mjs`（bundle 覆盖 59、状态机、prefix、disposer、工具定义）
