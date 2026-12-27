# 导演台（scene）路由
> 详细契约看 [`./scene-cookbook.md`](./scene-cookbook.md)。这里只给流程和常用判断。

## 起手

- `task_create({deliverableKind:"scene", title, sceneFps?, sceneDurationFrames?, sceneBackground?, canvas?})`（空 scene；默认24fps/120帧/transparent；建议显式写 1920×1080 等画布）
- 先 `task_status({taskId})`（scene 委托 scene_status）：内容/引用/group-acceptance/confirm/export/deliver gates + 唯一 nextAction
- 再 `task_get({taskId})` card 或 `scene_get({taskId})` overview（分支摘要、digest、前5视觉clip、问题/确认）
- `scene_get` 下钻：`detail:"list", kind, offset, limit` 分页；`detail:"item", id, atFrame?` 单项；`detail:"diff", sinceRevision?` changed branches/nodes/groups；`detail:"full"` 旧大文本，少用
- 写：`scene_apply({taskId, ops, expectedSceneRevision})`。`expectedSceneRevision`=当前 `scene.revision`；回执含 changed/changedBranches/branchChangeText/changedGroups/problems 摘要

## 常用 ops

- `set_scene {fps?, durationFrames?, background?}`
- `add_clip {assetId, assetVersion?, startFrame?, durationFrames?, ...}`：image/sprite/video→视觉轨，audio→音频轨。视觉：`inFrame/speed/loop/transform{x,y,scale,rotation}/opacity/visible/locked`；video：`sourceInMs`(ms)+speed+loop once|loop；不自动加原声
- `update_clip {clipId,patch}` / `remove_clip` / `reorder_clip {clipId,toIndex}`（视觉数组自底向上）
- 时间可用秒糖：`add_clip` / `update_clip.patch` 支持 `startSec / durationSec / endSec / inSec`（秒数或 `mm:ss.mmm` / `hh:mm:ss.mmm`）；Host 统一四舍五入到最近帧，区间半开 `[startFrame, endFrameExclusive)`；同给帧与秒必须一致，超场景时长会拒；video 的 `inSec`→`sourceInMs`
- 先预览时间→帧：`scene_time({taskId, times?, ranges?, expand?})` 或直接 `fps/times/ranges`（只读）；不要自己心算 `秒 × fps`
- `add_code_layer {code,startFrame?,durationFrames?,params?}` / `update_code_layer` / `remove_code_layer`
- `set_clip_motion {clipId,code,params?}` / `remove_clip_motion`
- `set_group {groupId,name?,parentId?,members?,goal?,status?,acceptance?}` / `remove_group`：shot/group 树，不改渲染顺序；members 是现有 item id 且唯一归属、无环；goal≤500；status=planned/in_progress/review/done/blocked；acceptance≤24 条 {id?,text,state:pending|pass|fail,note?}。有验收/blocked 时 task_status 加 group gate，未过 nextAction=`review-groups`。**goal/status/acceptance 是过程元数据，不计入内容 digest**，改它们不使旧 confirm/export 过期
- 高级：`set_actor` 状态机 / actorClip/event/口型（analyze_lips、set_lip_track 等）——需要时查工具帮助。actor 在视觉 clips 后、code layers 前合成

## 代码层（必须看 Cookbook §3）

- 导演台 layers 段把每个 codeLayer 显示成独立卡片：绘制顺序、本帧生效/未覆盖/有问题、帧范围、文件名、sha 短码、行数、参数键与 problems；可跳到起始帧，`查看源码` 复用只读 TextViewer 弹窗（同查看 JSON 文件）。JS 源码默认 Prettier 格式化显示，可切换「显示原始」；格式化只是显示层预览，不改 `code`/文件/sha（只读展示，不改变 scene op 契约）
- `code` 是函数体，收 `args:{frame,localFrame,fps,width,height,durationFrames,layerId,params}`；返回 ops 数组或 `{ops:[...]}`；≤2000 ops/帧；不要 `Math.random/Date.now`，用 `args.localFrame`
- 支持 rect/circle/line/polygon/polyline/text；颜色只 `#rrggbb`/`#rrggbbaa`；shape 至少 fill 或 stroke（stroke-only 合法）；alpha 0–1 乘颜色 alpha
- **alpha 在 Canvas 与 Pillow 均 source-over 混合**
- **add/update code layer 写入前逐帧执行校验**：语法/运行错/op 无效会立即拒绝，revision 不动、旧代码不被覆盖
- text：`{type:"text",x,y,text,size,color,font?:"sans-serif"|"serif"|"monospace"|"asset:as-0001@v1",weight?:"normal"|"bold",align?:"left"|"center"|"right"}`；y 是 top，多行行距1.2×size；x 按 align 锚定。中文标题用 code text，不要交给生图模型；自定义 TTF/OTF 先用 asset_import 入池再用 `font:"asset:as-0001@v1"`

## 导演台素材库（v0：纯代码；5.41.26；5.41.29 管理 UI）

- `scene_material({action:"create", taskId, layerIds?, name, tags?, groupIds?})` 从场景 codeLayers 快照（省略 layerIds = 全部；顺序=绘制顺序；startFrame 以选中层最早帧为素材原点）建 **draft**；素材有稳定 `materialId@version`、canvas 使用条件
- `scene_material({action:"confirm", materialId, note})` 显式确认后才变 **approved**（note 是确认依据）；`update` 改 name/note/tags/groupIds；`new_version` 起草新版本（当前变 draft，重新 confirm）；`deprecate` 下架
- 引入：`scene_material({action:"insert", taskId, materialId, version?, atFrame?, expectedSceneRevision?})` 只接受 approved 当前版本 + 同画布（requirements.canvas 精确匹配）；复制源码成新 code layer（新 layerId/独立文件，带 material provenance），**不改 scene.durationFrames、不裁剪**；超出场景结尾返回 `overflowFrames`，需显式 `set_scene durationFrames`
- 常驻状态检查：`scene_get` / `scene_status` / `scene_apply` 回执 / 导演台顶部都有 `warnings`（只读、**不阻断确认、不进 digest**）：`material-out-of-range`（附 `endFrame`/`requiredDurationFrames`/`overflowFrames`，建议显式 set_scene 时长）、`material-canvas-mismatch`、`material-missing` / `material-version-missing` / `material-version-not-approved` / `material-deprecated`、`material-instance-incomplete`、`material-code-modified`。每条含 code / target(instanceId,materialId,materialVersion,layerIds) / message / suggestedFix；warning 消失需真正修复（如显式调时长、换素材、补/移层），不会自动改 scene
- 分类群组不是 scene.groups：`scene_material_group({action:"list|create|update|delete", ...})`，用 groupIds 关联；tags 是自由标签；v0 不接资产依赖/回收保护
- 导演台 UI（5.41.29）：代码层卡片点「选为素材」选 1..N 层 →「存为素材草稿」填名称/说明/标签/群组（顺序=场景绘制顺序）；「导演台素材库」弹窗有 待确认/可用/已下架 页签，详情内可改名/说明/标签/群组、填 note 确认、选当前场景代码层发新版本（内嵌表单，不再叠 Modal）、两次点击下架；群组管理可新建/改名/删除。智能体 tools 与 UI 共用同一份素材库，仍可继续用 tools

### 编排布局（5.41.30）

- 顶层 workflow 顺序保持：**素材 → 编排 → 确认 → 导出 → 交付**（素材区默认折叠，仅编排默认展开）。
- `编排` 内部顺序：**屏幕预览 + clip 检查器 → 播放/帧控件 → scrub → 时间轴 → Tabs**。Tabs：`片段`（视觉/音频 clip，折叠分组）/ `代码层`（带 warnings 警告数）/ `演员`（状态机、事件、口型）/ `分组`（有分组才显示）。切换 Tabs 不重置播放头/选中 clip。
- `导演台素材库` 全局入口在编排 StageSection 头部工具区；`代码层` tab 顶部有次级「从素材库引入代码层」。

## 动作脚本（必须看 Cookbook §4）

- `set_clip_motion` code 收 `args`，**用 `args.localFrame`，不是裸 `localFrame`**
- 返回部分 `{x?,y?,scale?,rotation?,opacity?,z?,rotationX?,rotationY?,perspective?}`，未给沿用 `args.base`；scale0–20、opacity0–1
- 2.5D：z −10000–10000、perspective 200–20000 且 >z+1；z只投影，不改叠放顺序；无共享相机
- 返回的数值会按 lossless JSON 规范化：`-0` 统一为 `0`（例如 `-8 * 0`），避免 task_confirm 回执被 DSH 判 invalid output
- 写完先 `scene_motion_probe({taskId,clipId,...})`；是几何/可见性断言，不判审美

## 评审证据

- `scene_review({taskId,frames?,cols?,tileWidth?,force?})` → contact sheet + QA facts（coverage/gaps/problems/motion 摘要/warnings）；默认0/25/50/75/末帧，≤12 帧，同 digest/采样/宽度缓存；不编MP4、不改scene
- **返回只有 sheetPath；要真看见图必须 `read_image(sheetPath)`**
- 看：空帧/黑帧、标题逐字、文字是否出界/重叠、新闻卡是否可读、alpha 是否异常。facts/格式合法≠好看
- 预审不是最终验收；完整观感还需人看/导出 MP4

## checkpoint / 完成

- 大改前 `scene_checkpoint({taskId,action:"create",name,note})`；`action:"list"`；`scene_restore({taskId,checkpointId})` append-only 新 revision，先自动 pre-restore 安全点。checkpoint 存 scene 定义+motion/code 源文本，不存 frames/资产版本文件
- `task_confirm({taskId,note})` 写依据 → `task_export`（final.mp4 + audio.wav + scene.json + manifest.json）→ `task_deliver`
- 交付段「导出到目录…」会新建 `<task>-<exportId>` 子目录并散写文件（含 `deliver.json`，历史在 `detail.fileExports`）；智能体管线用无状态 `task_export_to_dir({workspaceDir,taskId,exportId,dir})` 精确写到指定目录（不 zip，不改 task 状态）
- 交付段有「历史导出」列表（`export.results` 全部版本）；多于一份时用「交付哪一份导出」下拉切换（与图层一致；默认最新；按 digest 判当前有效），交付/导出到目录都用选中的 exportId；过期导出仍可打开文件夹但相关动作禁用
- 内容变（clip/transform/motion/code/audio/cue/actor…）→ 旧 confirm/export 过期；只有 group 验收/备注变不过期
- export 与 deliver 都可能是 `sr-` 编号：看字段角色（exportId）不要凭前缀
- 透明背景写 MP4 时按黑底压平

## 常见错误

- `localFrame is not defined` → 用 `args.localFrame`
- `fill 必填`/stroke-only circle → 5.40.78 起合法；只需 fill 或 stroke 之一
- alpha 黑块/亮斑 → 5.40.78 起 source-over 已对齐
- `scene_review` 给了路径没见图 → 调 `read_image(sheetPath)`
- 改 group 验收导致 confirm 过期 → 5.40.78 起不再发生，旧确认自动兼容 legacy digest
- scene 慢/上下文大 → 先 `task_status`，不要默认 `scene_get detail:"full"` 或 `task_get detail:"full"`

需要坐标/时间/2.5D、全部 op 字段、alpha、文本对齐、更多错误，读 [`./scene-cookbook.md`](./scene-cookbook.md)。
