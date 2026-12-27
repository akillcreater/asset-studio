# 工作区制作流程 Flow v0（agent-first，5.41.31）

多件任务是一件成品的上下游时，用 workspace 级 **Flow** 保存关系；不要在聊天里背依赖。
`workspace_board` 只回答「现在先做什么」，Flow 回答「谁给谁什么、谁卡住、下一件 ready 是什么」。
Flow 不改任务、不自动跑、不自动 rebind。

## 读：先 `flow_get`

- `flow_get({})`：列出所有流程的摘要（flowRevision、done/total、ready/waiting/stale/needs_pin/blocked、next）。
- `flow_get({flowId})`：overview → `NEXT` 是与任务无关的 ready 节点；`ATTN` 是 stale/needs_pin/blocked 的原因；`nodes` 按拓扑序。
- `flow_get({flowId, detail:"node", taskId:"t-025"})`：该节点工作包（目标、状态原因、入边/出边、taskStatus）。节点 id 就是 taskId，**没有单独 nodeId**。
- `flow_get({flowId, detail:"edges"})`：逐条边状态与 pin。
- `task_status` / `task_get(card)` 也会在末尾带 `flows` 一行：从任务进入也能看见它在哪些 Flow 里、节点状态和原因。

节点状态（派生，不写回任务）：`done`（任务完全交付）/ `ready`（前置输入齐，可继续）/ `waiting`（等上游确认）/ `stale`（上游确认了更新摘要但边还 pin 旧）/ `needs_pin`（上游已确认但边未绑定）/ `blocked` / `missing`。
`completed` 不一定等于 `confirmed`；`taskStatus.nextAction` 给该节点任务自己的下一步。

## 写：只有 `flow_apply`（单一事务，带 expectedFlowRevision）

先 `flow_get` 拿 `flowRevision`，`flow_apply({ops:[...], expectedFlowRevision:rev})`。同一批全部成功或一个字节不写。

常见 ops：

- `create_flow {title, goal?, taskIds?}` → 自动 `fl-0001`
- `update_flow {title?, goal?, status?}`（status active/done/archived）
- `add_node {taskId}` / `remove_node {taskId}`（只移出流程并移除连接边，不删任务）
- `add_edge {fromTaskId, toTaskId, artifact?}`：artifact 是交接物标签；上游已确认时立即 pin digest，未确认时为 `fromDigest:""`（之后会 needs_pin）
- `remove_edge {edgeId}`
- `rebind_edge {edgeId, artifact?}`：上游确认后把边 pin 到它当前 digest；旧的已完成下游不自动改
- `insert_between {edgeId, taskId}`：把**已有 task** 插进 A→B → A→C→B；自动解旧边、建两条新边、检查环。新任务先 `task_create`，再由本 op 纳入。

`create_flow` 后面的 op 可以省略 `flowId` 沿用当前 flow；否则每条 op 给 `flowId`。`edgeId` 是 `fe-NNNN`。
约束：不重复节点/同向边、不能自环、不能成环。上游摘要改后 pin 变 `stale`，只有显式 `rebind_edge` 才更新；不自动重做下游或更新绑定。
如果 `flows.json` 损坏：`flow_get`/`flow_apply` 会报明确错误需修复；`task_status`/`task_get` 仍返回任务信息，仅带 `flowContextError` 提示（Flow 是辅助上下文，不阻断主任务读面）。

典型循环：`flow_get({flowId})` → 看 NEXT 选一个 task → `task_status/task_get` 做该任务 → `task_confirm` 等 → 回来 `flow_get({flowId})` 看 next 与 stale。若 stale：先确认旧成果还能不能用；要接受新上游就 `rebind_edge`，要保旧版就保留 pin 并在下游沿用旧交付物。

UI：工作区任务过滤条右侧「流程」按钮 → 流程列表 → 流程表（拓扑序节点/状态/原因 + 依赖边/pin 状态）。UI 只读；写用 `flow_apply`。
持久化：`.assetstudio/flows.json`；不要手写该文件。v0 不做模板实例化、自动调度、自动重跑。
