# Asset Studio · 资产工作台

[![ci](https://github.com/akillcreater/asset-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/akillcreater/asset-studio/actions/workflows/ci.yml)

> 把一张画好的图，变成**可独立使用、可追溯、可交付**的分层素材。
> DSH 插件：Host 工具 + 右侧栏面板，人和智能体读写同一份工作区清单。

![任务详情：拆层预览 + 图层栈 + 确认/导出](docs/images/01-task-panel.png)

## 示例：5 秒开场动画

[![开场动画封面：冬夜放映室与标题](examples/dafeiyu-opening/cover.png)](examples/dafeiyu-opening/final.mp4)

[▶ 5s 开场动画 `final.mp4`](examples/dafeiyu-opening/final.mp4) · [示例说明与源文件](examples/dafeiyu-opening/README.md)

这是导演台第一次真实试跑的 **animatic 级**示例：1920×1080 / 24fps / 120 帧；4 个确定性文字/图形 code layer + 背景慢推镜，走通 review → confirm → export → deliver。标题逐字由代码层绘制。**不是正式美术终稿，且为静音**；详见示例 README。

## 它解决什么问题

画好的成品图（插画、海报、产品图、宠物照）想复用里面的元素，通常得手动抠、手动分层。
Asset Studio 把这件事做成一条**有记录、可回滚**的流水线：

```
参考图 → 拆层（Qwen-Image-Layered）→ 人选层 → 确认层栈 → 导出 PNG/图集 → 交付单
```

- **不是一次性脚本**：每轮产物、选层结论、确认记录、导出包、交付单都落在 git 工作区里
- **人机同源**：面板上点的眼睛、确认的层栈，和智能体调的工具是同一份 `workspace.json`
- **可验收**：`task_audit` 会告诉你产物有没有偏移、导出包有没有过期

## 功能

| 能力 | 说明 |
|---|---|
| 工作区 | 一个目录 = 一个 git 仓库；任务、产物、历史都在里面 |
| 资产池 | 图片、精灵、音频、视频以版本沉淀；支持 `asset_import_many` 多文件批量导入；sha256 去重，音频带时长/采样率/声道事实与试听，视频带 ffprobe 元数据（v0 仅入库） |
| 导演台 | 新建 `scene` 任务：图片 / 精灵 / 视频 / 音频 + 代码层 + actor 身体状态机 + 口型通道（含 per-frame 嘴位锚点）+ clip 动作脚本在时间线上编排；时间可用秒糖（Host 统一换算成帧，`scene_time` 可预览）；video clip 用 sourceInMs/speed/loop + 抽帧缓存预览与导出；视觉 clip 支持 2.5D 透视（z/rotationX/rotationY/perspective）；Canvas 舞台可点选/拖动、显示动作路径与有效值，导出 `final.mp4` + `audio.wav` + `scene.json` + `manifest.json` |
| 输入池 | 一个任务可挂多张素材，每张都能派生自己的层，没有“主图”概念 |
| 拆层 | 本地 Qwen-Image-Layered（ComfyUI 后端），层数/步数/长边/种子/提示词可控 |
| 选层 | 保留清单可跨轮；可命名、分组，面板拖拽排序 |
| 确认层栈 | 层栈快照 + digest；层一改，旧确认自动过期 |
| 导出 | PNG 图层 / 图集（atlas+mask）/ 两者；带 sha256 与溯源清单 |
| 交付 | 交付单（文件 sha256 + 确认记录 + 交付人/时间），下游可直接核对；交付段可「导出到目录…」（files 模式：新建子目录、按相对路径散写 + deliver.json，保留导出历史；智能体走无状态 `task_export_to_dir`） |
| 偏移检查 | 内容/位置/数量/顺序/血缘/缺文件，只给事实不给结论 |
| 能力路线 | 内置能力可换成工作区自己的脚本（`assets_capability`） |

![大图评审：背景切换 + 检漏色](docs/images/02-lightbox.png)

## 环境要求

| 依赖 | 必需性 | 说明 |
|---|---|---|
| DSH（桌面版） | 必需 | 插件运行在 DSH profile 里 |
| Node ≥ 20 | 必需 | Host 半边 |
| Python + Pillow + numpy | 拆层/裁剪/scene 渲染必需 | 脚本运行时 |
| FFmpeg / ffprobe | scene 导出与音频探测必需 | MP4/WAV 导出、视频探针 |
| ComfyUI + Qwen-Image-Layered 权重 | 拆层必需 | 没有它面板与工作区管理仍可用 |

装完先跑一次 `assetstudio_admin({action:"assets_doctor"})`：它会逐项检查 Python、ComfyUI 服务、工作流节点、模型文件、磁盘。
`assetstudio_admin({action:"assets_comfy",params:{action:"discover"}})` 可以自动探测本机 ComfyUI 地址。

## 安装

> 当前仓库还没有发布 npm 包。可以直接下载 [GitHub Releases](https://github.com/akillcreater/asset-studio/releases) 里打包好的 tarball，或 clone 源码并构建：

```powershell
git clone https://github.com/akillcreater/asset-studio.git
cd asset-studio
pnpm install
node tools/client-build.mjs
```

然后在 DSH 中用 `plugin_manager` 的 `install_bundle` 指向本地目录或打包出的 tarball；开发步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)。

装完**关掉旧页签重开**「资产工作台」（面板按包名恢复，旧页签不会自动换内容）。

## 快速开始

```text
① assetstudio_admin({action:"assets_doctor"})   确认环境 ready
② assetstudio_admin({action:"workspace_create",params:{dir:"<workspace-dir>"}}) 建工作区（自动 git init）
③ task_create       title=宠物照  referenceImage=<local-image-path>
④ task_run          taskId=t-001 layers=4 steps=12 max_side=768 prompt="背景、猫、垫子、光"
⑤ task_keep         taskId=t-001 resultId=sr-0001 index=0 on=true name=背景 group=bg
   task_keep         … index=1 name=猫 group=prop
⑥ task_confirm      taskId=t-001 note="背景干净、猫边缘无白边"
⑦ task_export       taskId=t-001 formats=both
⑧ task_deliver      taskId=t-001 note="首版交付"
```

每一步都会在面板里实时出现；人也可以在面板上点眼睛选层、点「确认这版」。

## 数据放在哪

| 位置 | 内容 | 是否进 git |
|---|---|---|
| `<工作区>/.assetstudio/` | 任务清单、导入记录、确认、交付 | ✅ 跟项目走 |
| `<工作区>/tasks/` | 层 PNG、导出包、交付单 | ✅ |
| `~/.dsh/.assets/` | 会话指针、登记册、日志、备份 | ❌ 机器级缓存 |

5.0 之前叫 `.layers` / `.layerstudio`，**会自动迁移**，旧目录保留做备份，见 [docs/MIGRATION-5.0.md](docs/MIGRATION-5.0.md)。

## 面板

- **任务详情**：输入 / 拆层 / 导出 / 交付四段，层栈可展开；三种交付段都有「导出到目录…」文件模式（新建子目录、直接落盘，不打包 zip）；图层原有 zip 动作保留为「导出 zip 到目录…」；精灵/导演台交付段有「历史导出」卡片，用「交付哪一份导出」下拉按 digest 选有效版本
- **图层栈**：眼睛显示隐藏、双击 solo、上下移、改名/分组、定位、删除
- **大图弹窗**：主题/棋盘/白/黑/品红检漏背景，切换对比边缘
- **体检**：按“是什么”分组（运行环境 / 本机资源 / 能力），每项标“谁需要它”

## 文档

- 使用说明与限制：[docs/DETAIL.md](docs/DETAIL.md)
- 面板 UI 规约：[docs/UI-SPEC.md](docs/UI-SPEC.md)
- 工具清单（自动生成）：[docs/TOOLS.md](docs/TOOLS.md)
- Scene Cookbook：[docs/SCENE_COOKBOOK.md](docs/SCENE_COOKBOOK.md)
- 导演台五阶段 UI 规约：[docs/SCENE-UI-SPEC.md](docs/SCENE-UI-SPEC.md)
- 输入池资产选择规约：[docs/INPUT-POOL-SPEC.md](docs/INPUT-POOL-SPEC.md)
- 资产回收站与生命周期：[docs/ASSET-RECYCLE-BIN-SPEC.md](docs/ASSET-RECYCLE-BIN-SPEC.md)
- 5.0 迁移：[docs/MIGRATION-5.0.md](docs/MIGRATION-5.0.md)
- 贡献与开发：[CONTRIBUTING.md](CONTRIBUTING.md)
- 异常反馈：[feedback/README.md](feedback/README.md)
- 示例：[examples/README.md](examples/README.md)

## 开发

```powershell
pnpm install                  # 只装 devDependencies（esbuild）
node tools/client-build.mjs   # client/src/*.js → client.js（构建产物）
node tools/gates.mjs          # 21 道门禁
node tools/bump.mjs 5.0.2     # 版本三处同步
```

源码结构：

```
index.js          Host 入口（注册 46 个工具 + 面板路由）
lib/tools/        工具定义（按域拆分）
lib/core/         workspace / migrations / capabilities / store
lib/domain/       derive / export / deliver / confirm / audit …
lib/io/           路由、引擎进程、执行器注入
client/src/       面板源码（分层与文件登记见 docs/ARCHITECTURE.md；esbuild 打包成 client.js）
engines/          拆层/导出/裁剪脚本（Python / Node）
skills/           使用时与发版时的技能文档
```

## 许可

MIT，见 [LICENSE](LICENSE)。
