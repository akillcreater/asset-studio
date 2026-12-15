# 《大肥鱼的看片日记》 · 5s 开场动画（试跑示例）

![封面：冬夜放映室与标题](cover.png)

[▶ 打开 final.mp4](final.mp4)（静音；GitHub 页面可点击播放）

这是 Asset Studio 导演台（scene）的第一次真实试跑产物：一个 **5 秒 / 1920×1080 / 24fps / 120 帧**的赛璐璐风片头。
用来展示「scene 编排 + 代码层文字 + motion + review + checkpoint → confirm → export → deliver」这条链路，**不是正式美术终稿**，而是 animatic 级试跑稿。

## 演示了什么

- **导演台 scene**：1 个背景 clip（`clip-1`，L0 关键帧）+ 4 个确定性 code layer
  - `code-1` 前景雪点 / 雪晶 / 尘埃
  - `code-2` 徽标、主标题「大肥鱼的看片日记」、下划线、副标、星芒
  - `code-3` 粉花石莲新闻卡
  - `code-4` 上下幕、时间码、进度线
- **文字不交给生图模型**：标题由 `outlineText` 做 8 向描边 + 暖黄字，逐字可验证；`scene_review` 多帧预审后用 `read_image` 目视核对
- **clip motion**：`clip-1` 的慢推镜（`x/y/scale`，`scene_motion_probe` 验证通过）
- **交付链路**：`cp-0001` checkpoint、分组验收 6/6、确认 → 导出 → 交付单；最终导出包是 `final.mp4` + 静音 `audio.wav` + `scene.json` + `manifest.json`
- **无 ComfyUI 的降级**：试跑当时 ComfyUI 未启动，L0 用 Pillow 程序绘制；这反而让例子不依赖本地模型也可重现画面

## 这不是什么

- 不是正式美术终稿：单张静帧 + 2D UI 动效，没有角色逐帧动画；试跑交付备注写的是「试跑稿 / animatic 级，非正式美术终稿」
- **静音**：`audio.wav` 是全零轨，未制作配音 / BGM
- 不是「`scene.json` 一键导入」：它是导出快照（含原工作区相对路径记录）。重放请按下节用源文件重建
- 新闻卡中的「粉花石莲」是 2026-12-16 试跑时点检索到的公开报道，不是实时新闻源；原文：
  - 中国科学院官网转载中国新闻网：[《武汉科研团队发现植物新种粉花石莲》](https://www.cas.cn/cm/202612/t20261214_5126429.shtml)（2026-12-14）
  - 画面里出现了新闻标题、日期、来源与「四川甘孜」等地理信息；若要二次发布，请保留出处并自行核对时效

## 文件

| 文件 | 说明 |
|---|---|
| `final.mp4` | 最终成片，H.264 1920×1080@24、120 帧、5.000s；AAC 静音轨 |
| `audio.wav` | 静音音轨（48 kHz / 2ch / 5.000s，全零） |
| `cover.png` | 成片 f104 附近画面（封面） |
| `contact-sheet.png` | `scene_review` 的 9 帧 contact sheet（0/12/24/36/50/64/80/104/119） |
| `export/scene.json` | 导出时的 scene 快照（含 clip、code layers、motion、groups） |
| `export/manifest.json` | 导出清单（文件 sha256 等） |
| `export/delivery.json` | 试跑交付记录（含「试跑稿」备注） |
| `source/assets/l0_keyframe.png` | L0 背景关键帧（1920×1080，无烘焙文字） |
| `source/scripts/make_l0.py` | 用 Pillow 生成 L0 的脚本（输出路径相对本目录） |
| `source/tasks/t-001/scene/code/code-1..4.js` | 4 个 code layer 源码 |
| `source/tasks/t-001/scene/motion/clip-1.js` | 背景慢推镜 motion 脚本 |

`export/scene.json` 里的 `tasks/t-001/...` 路径对应这里 `source/tasks/t-001/...`；这是原试跑工作区的子集，不含 `.trial`、workbench、日志和 `.git`。

## 重建要点

```powershell
# 1) 重新生成 L0（需要 Python + Pillow）
python source/scripts/make_l0.py

# 2) 在 Asset Studio 新建 scene：1920×1080 / 24fps / 120 帧
#    task_create({deliverableKind:"scene", title:"大肥鱼的看片日记", sceneFps:24, sceneDurationFrames:120, canvas:{w:1920,h:1080}, sceneBackground:"#0b1622"})
# 3) asset_import source/assets/l0_keyframe.png；add_clip 用 as-xxxx 0..119
# 4) 按 source/tasks/t-001/scene/code/*.js 添加 4 个 code layer，并加 clip motion
# 5) scene_review → read_image；task_confirm → task_export → task_deliver
```

重建时请以源文件为准；`scene.json` 只作导出记录和效果对照。原试跑的 6/6 是流程/验收 gate，不是美术评分。

## 权利与署名

- 示例中的脚本、文字层与 L0 画面为本次试跑产出，随本仓库以 MIT 许可提供；「大肥鱼」名称/角色相关权利归项目所有者。
- 新闻卡引用公开报道的标题与事实，仅作示例；来源链接见上，发布规则以原报道/发布平台为准。
