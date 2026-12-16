# 图层流（layer-stack）

这是图层生产台：`任务 = 画布 + 输入池 + 轮次`，`一轮 = 一次生产方式`，`层 = 轮次产物`。
拆层只是生产方式之一；导入、生图、多图参考、自定义能力也都能产层。资产池由 Host 根据 keeps 管理；不手动算 sha/映射。

## 启动

1. `task_status({taskId})` 看 gates + nextAction；`task_get({taskId})`（card）看画布/轮次/keeps 摘要；`task_context` 看输入池与能力（需要 paramsHint 时 `capabilityDetails:true`）。
2. 按下表选生产方式；**不要问用户“用哪种生产方式”**，直接执行。
3. 一般 `task_create({referenceImage?, canvas?, title})` → `task_brief` → `task_input`。
4. 回复里一句话说明选了什么、产出哪一轮。

| 用户意图 / 输入 | 生产方式 |
|---|---|
| 拆层 / 分层 / 要可编辑层 | `task_run` |
| 给了成品图要求直接用 | `task_import` |
| 生成 / 画 / 参考图改 | `task_capability` → 生图能力（如 `qwen-gen`） |
| 多张参考图融合 | `task_capability`（生图能力，多图 refs） |
| 点名已注册能力 | `task_capability` → 该能力 |
| 干净底 / 去主体 | `task_derive` |
| 多层合并 | `task_merge` |
| 有参考图但没说拆还是生成 | 默认 `task_run`，回复里说明 |
| 输入池为空 | 停：先要图或路径 |

只在缺失项上停：没输入图也没生成参数；目标不清（角色或背景、用哪张参考）；成本/产物差异大且无法推断；能力参数缺 size/prompt/refs。split/import/capability 的选择由智能体决定，不停。

## 权限与主流程

可以自主走完：
```
task_create / task_input → 选能力跑轮次 → task_keep
→ task_audit → task_confirm → task_export → task_deliver
```
- `task_confirm` 写 note；成功后 Host 自动把 keeps 入库（ID-only），无需手动登记。
- 层栈一变，旧确认/导出自动过期；按 `task_status` nextAction 走。
- 写 `task_brief` 后，`task_status` 只回显摘要，不重印全文。
- 交付后单文件包用 `assetstudio_admin({action:"task_publish", ...})`。

## 生产方式/工具

| 方式 | 工具 | 输入 | 产物 |
|---|---|---|---|
| 拆层 | `task_run` | 输入池某图 | 多层轮次 |
| 导入 | `task_import` | 输入池/资产/路径 | 单层轮次 |
| 原子能力 | `task_capability` | 某一层 | kind:derive 轮次 |
| 生图 / 多图参考 | `task_capability` → 生图能力 | 源层 + refs | 一或多层 |
| clean | `task_derive` | 某一层 | 干净底 |
| 合并 | `task_merge` | 多层 | 单层 |
| 脚本阶段 | `assetstudio_admin` action `task_stage_run` | 模板阶段 | 阶段产物 |

多个外部文件先入资产池时可用 `asset_import_many`（批量、逐项 `assetId`、sha 去重幂等）；输入池 `task_input` 仍按单条引用。scene 音频请走资产池后再 `scene_apply add_clip`。

未知能力先看 `task_context({capabilityDetails:true})` 的 `paramsHint`。

## 读面（5.40.75–77）

- 先 `task_status({taskId})`：统一 decision card（图层 completion/checks/nextAction），与精灵/导演台同形。
- `layer_get({taskId})` default `outline`：digest、roundCount、latestRoundId、keptCount；最近 12 轮摘要与 keeps。更早轮次用 `detail:"round", resultId`。
- `detail:"round", resultId?`：单轮每层 index/name/group/width/height/trim/kept/exists/sha；`detail:"item", index` 看单层。
- `detail:"diff", from?, to?`：默认前一轮→最新，按 index 给 added / removed / changed / unchanged 与 layerCountDelta。
- `layer_review({taskId,resultId?,indexes?,cols?,tileWidth?,force?})`：checker 底 contact sheet + alpha coverage / bbox / bytes / keptIndexes / missing / empty + `task_audit` 摘要。图要看必须 `read_image(sheetPath)`；**事实不是审美通过**。
- 完整阶段/层明细才用 `task_get({taskId,detail:"work"|"full"})`，不要默认拉。

## 选层、检查与确认

1. 看产物 / `contact.png` / `layer_review` / `layer_get`（不要按层号猜内容）。
2. `task_keep({taskId,resultId,index,on:true,name?,group?})` 按自底向上顺序保留层（`group` 只是分组标签）。
3. `task_audit` 有 blocker 先修（偏移/缺失/过期等事实）。
4. `task_confirm({taskId,note})`，note 写清依据；成功后自动入库。
5. `task_export` → `task_deliver`；看 `task_status.nextAction`。交付到目录（散写文件，不 zip）用 `task_export_to_dir`（精确目录）或面板的「导出到目录…」（新建子目录 + 历史）；zip 用「导出 zip 到目录…」/`task_publish`。

硬规矩：不按层号猜内容；空层看 `alpha_max < 60`；`reconstruction.mean_abs_diff` 明显大（>8）先调步骤/分辨率重跑；确认必须带 note；重跑是新轮次，旧轮次不覆盖。

## 移交引用（面板 → 智能体）

块格式：
```
[asset-studio] t-007 · 层栈
工作区：D:\...\verify-workspace
任务：t-007
输入池：in-1 · refs/t-007@input-in-1.png（sha 1a2b3c4d）
当前层栈：2 层 · 未确认
可用能力：split / merge / export / trim / clean / qwen-gen / compose-stand
需求：
```
或层/输入短引用：
```
[asset-studio] t-007/sr-0028#0 · 导入层 376×422 · sha 49b3a92e
需求：
```
处理顺序：`task_context taskId=… refs=[…]` → 核对 `targets[].sha256` 前 8 位（不一致说明层被改过）→ 读「需求：」后的句子 → 看 `context.capabilities` 的 `paramsHint` 选实现 → 回报新 `resultId`、产物路径、不一致处。

## 面板/异常

- 面板：层栈显示/隐藏、拖动排序、改名/分组、定位、入库、移出；背景棋盘；确认/导出/交付/偏移检查；大图主题/棋盘/白/黑/品红检漏。
- Client 插件升级后关掉页签重开；排障 `~/.dsh/.assets/client.log`。
- 异常反馈：写到插件 `feedback/inbox/YYYYMMDD-HHMM-<slug>.md`（模板见 `feedback/TEMPLATE.md`），一个文件一个问题；不改插件包。
- 资产池的 `asset_*`、输入引用迁移、版本/别名管理见 `asset-studio-assets` skill。

## ComfyUI / 环境三态

- `assets_doctor`：`ready` 绿；`degraded` 黄 = 已安装未启动或可恢复的待就绪（如 ComfyUI 已安装但 `/system_stats` 未监听）；`missing` 红 = 无可用安装/缺 Python/缺节点模型
- `assets_comfy status` 返回 `comfyState`：`ready` / `stopped`（已安装未启动，下一步启动后重检） / `missing`
- 不要因为黄色就把 ComfyUI 已安装说成「环境缺失」；先看 `comfyState` 与 `checks[].level`
- 生命周期（5.40.81）：`assets_comfy action:"ensure"` 按配置静默拉起等就绪；`stop` 默认队列空才 `/free`+停止。`task_run` / `task_capability` 对声明 service 的能力会自动 ensure+lease，最后一任务结束 grace 后关闭；外部已在线服务不误杀；手动 ensure 不会自动关
