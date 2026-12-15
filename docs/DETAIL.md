# 图层工作台（asset-studio）

把一张**已经画好的参考图**拆成多个可独立编辑的 RGBA 图层，并把审核通过的层导出成素材包。
引擎是本地 `Qwen-Image-Layered`（GGUF Q4_K_M，跑在 ComfyUI 上），插件只负责**调度、状态和落盘规范**。

## 谁做什么

| 角色 | 职责 |
|---|---|
| 引擎 | 拆层、量每层 alpha、算还原误差、生成棋盘格预览 |
| 插件 | 记运行、存选层结论、按命名规范导出素材包、维护溯源清单 |
| 人 | 决定拆成几块（思路）、看预览决定哪几层算数（评审） |
| 智能体 | 和人同样的权限：能跑、能改参数、能选层、能导出 |

**对齐靠共享状态，不靠权限**：`<dataDir>/state.json` 是唯一真源，人和智能体读的是同一份 `runs` / `selected` / `config`。
`selected`（选层结论）是导出的唯一依据——没有选层，`layers_export` 直接拒绝。

## 工具

| 工具 | 作用 |
|---|---|
| `layers_run` | 拆一张图。参数：`layers`（层数上限，4-6 更容易拆开）、`steps`、`max_side`、`seed`、`prompt`（点名要拆哪几块）。返回 `runId`、层列表、预览图路径、还原误差 |
| `layers_status` | 看配置和所有运行；给 `runId` 看详情 |
| `layers_pick` | 设定哪些层算数（`indices` + `note` 评审依据） |
| `layers_export` | 把选中的层导出成素材包（`png` / `atlas` / `both`） |
| `layers_config` | 读写素材库路径、默认格式、默认参数 |

## 产物

一次运行落在 `<dataDir>/runs/<runId>/`：`layer_00.png…`（全画布 RGBA）、`contact.png`（预览拼图）、`manifest.json`。

导出的素材包落在 `<libraryDir>/<素材名>/`：

```
layers/layer_XX.png    选中的层，原样 RGBA
atlas.png              图集：按网格铺开，格内是原尺寸，其余透明
masks/mask_XX.png      单通道 alpha 遮罩（8bit 灰度）
atlas.json             每层的格子坐标、尺寸、遮罩路径
preview.png            选中层叠在棋盘格上的预览
manifest.json          溯源：原图、sha256、拆层参数、每层 alpha 统计、还原误差
```

`preview.png` 就是给人做评审看的那张图；面板版本会直接渲染它。

## 面板

会话**右侧栏**有一项 **图层工作台**（和「任务状态」「工作区文件」同一排，三层叠加的图标）。点开是整页：

- 顶部：素材库路径、运行数、刷新
- 运行列表：`runId` + 已选层；点开看详情
- **合成预览**：按当前"显示"的层实时叠出来的画布（棋盘格透出透明区域）
- **图层栈（PS 式）**：从上层到下层排一列，每行 = 眼睛开关 + 缩略图 + 层名 + alpha
  - 点眼睛 = 显示 / 隐藏，预览立刻跟着变
  - **双击某一行 = 只看这层**（solo），再双击别的切回去
  - 隐藏的层整行变淡，右侧标「已隐藏」
- 底部：全显示 / 全隐藏（在抽屉里）、评审依据输入框、**保存选层**、格式选择、**导出**

**眼睛就是"这层算不算数"**：保存或导出时把当前显示的层写进 `state.json` 的 `selected`，智能体随后 `layers_export` 导出的就是这几层。反过来智能体用 `layers_pick` 改了选择，刷新面板也能看到。

**图层可改名**：点层名进入编辑（回车确认 / Esc 取消）。导出时文件名就用它——`铜喇叭.png`、`铜喇叭_mask.png`；两层同名会自动加 `_2`。

**导出**：面板里选格式（PNG + 图集 / 仅 PNG / 仅图集）后直接导出，导出前会先把当前可见层写为选中，保证"看到的就是导出的"。

> 面板配色**跟随宿主明暗**（浅色主题白底深字、深色主题深底浅字），不引用主题变量，避免"深字压深底"看不见。
> 面板是 Client 插件，**装完或升级后要刷新页面**才会出现；Host 工具是即时生效的。
> 面板出问题时可看 `<dsh>\.assets\client.log`，里面逐阶段记录了浏览器半边的加载、取图、保存与导出结果。

### 改面板的硬规矩（已踩过两次）

1. **装之前必须跑离线探针**：
   ```powershell
   $env:ELECTRON_RUN_AS_NODE='1'
   & $env:DSH_NODE_EXECUTABLE <dsh>\tmp\client_probe.cjs
   ```
   它用 `vm` 真解析 + 模拟 `__ModuleLoader__` 跑 factory 和 apply。
   **`node --check` 不可信**：曾有一次括号不配对它报 OK，而浏览器里整个 Client 模块被丢弃——现象是**页签入口直接消失、没有任何报错**。
2. **渲染保持扁平**：子节点先用变量接住，`h()` 里不写超过两层嵌套；三元表达式必须写全 `: null`。
3. 探针必须四项全绿才算可装：`factory ok` / `tabs.register ok` / `slots.inject ok` / `apply ok`。

### 已知小坑（待修）

- **老页签要关掉重开**：右侧栏的页签按 `kind` 恢复，改版后旧页签可能停在"这类内容还没有可用的查看方式"，关掉再从列表点一次即可（正文槽会重新派发）。
- **「新建」在名字留空时会生成 `workspace-<随机>` 目录**：面板还没做校验，建议先在输入框填名字或路径再点。

## 工作区与任务（v3 起）

**目录即工作区**，靠清单标记识别、不靠位置：目录里有 `.assetstudio/workspace.json` 就是工作区。

```
<工作区>/
  .assetstudio/workspace.json   schemaVersion / revision / id / name / 五段模板 / tasks
  refs/                        参考图（复制进来，不引用原路径）
  tasks/<taskId>/              该任务的产物（层、图集、导出包）
  .gitattributes               png/psd 等大文件走 LFS（首次 add 之前就位）
  .gitignore                   只忽略缓存与临时文件
```

**会话指针**：每个会话各指各的工作区，存在 `<dataDir>/sessions/<sessionId>.json`，带 `setBy / at / note` 留痕。A 会话切目录不影响 B 会话；两个会话指向同一目录时，因为内容在磁盘上，看到的是同一份列表。

**全局登记册**：`<dataDir>/workspaces.json` 记最近 10 个打开过的工作区（跨会话共享），忘了路径也能切回来。

**固定五段**：`input → layers → review → export → deliver`，可跳过、可重跑，**不允许任务自定义拓扑**。

**git**：创建工作区时自动 `git init -b main` + 首提交；大文件走本机已装的 LFS。关键动作（建任务、后续的运行/评审/导出）之后自动 commit。目录已在别的仓库内时**不 init**，改为跟随外层仓库，避免嵌套。

**并发**：所有清单写入原子替换（临时文件 → rename + 备份），带 `revision` 乐观锁；revision 过期明确报错要求重读，不静默覆盖。

### 原子命令（agent 只能发这些）

| 组 | 命令 |
|---|---|
| 工作区 | `workspace_create` / `workspace_open` / `workspace_adopt` / `workspace_current` / `workspace_list` |
| 任务 | `task_create` / `task_list` / `task_get` |
| 链路 | `task_run`（拆层，产物进 `tasks/<id>/layers/<sr>/`）· `task_review`（写评审结论）· `task_export`（只导已通过的层，落 `tasks/<id>/export/<sr>/`） |

每步之后自动 commit；`review` 段的结论（`accepted/rejected` + 选中层 + 依据 + 决策者）是导出的唯一依据。

> 老的 `layers_*` 工具（run/pick/export/status）仍然保留，用于"不入工作区、直接拆一张图"的临时场景；正式链路请走 `task_*`。
> 尚未做：`deliver` 段（下游产物登记）、面板改造成"任务列表 + 阶段卡"。

## 默认路径

| 项 | 默认 |
|---|---|
| 状态与运行目录 `dataDir` | `<dsh>\.assets`（可用环境变量 `ASSET_STUDIO_DIR` 覆盖） |
| 素材库 `libraryDir` | `<library>`（用 `layers_config` 改） |

## 已知限制

- 拆分质量取决于模型：请求 N 层不代表拿到 N 个有内容的层，空层（`alpha_max < 60`）是正常现象，靠 `layers_pick` 把它排除。
- `layer_00` 不一定是背景——可能是纯白底板，也可能是整图重建。**只能看 `contact.png` 判断**，不要按序号猜。
- 单张 1024² 约 3–8 分钟，期间显存基本占满，别同时跑别的生图任务。
- 面板不做层序拖拽（顺序固定为上层在上）；派生需求见 `UI-SPEC.md` §8 Q3。
- 面板里的图片只从 `<dataDir>` 和素材库根目录读取，其它路径一律 403；素材库改到这两个目录之外时，面板看不到图（工具导出不受影响）。
- 图集上限 8192px；超了会报错要求降 `max_side` 或减层数。

## 诊断开关与安装窗口期

### 周期探针默认关闭

`field-h`（控件有效高度）与 `scroll-probe`（谁在滚动）会周期性打点，默认**不记录**。要排查时：

```js
localStorage.setItem('dshas.trace', '1')  // DevTools 控制台执行，然后刷新
localStorage.removeItem('dshas.trace')    // 排查完关掉
```

`res-error`（资源加载失败）和 `image-fail` / `review-fail` 只在**出错时**记录，始终开启。

### 刷新时出现 404 / `import failed`

`plugin_manager remove_bundle` 与 `install_bundle` 之间那几秒，磁盘上包是**不存在**的。
这期间刷新页面，boot 会去 import 一个已被摘掉的模块 → 控制台 404 + `@blackrock/asset-studio: import failed`。

**正确顺序**：先 `install_bundle` 等它返回 `applied`，再刷新页面。
正常加载后若仍有 404，才需要看 Network 面板里的具体 URL。
