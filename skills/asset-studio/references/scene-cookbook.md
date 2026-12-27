# Scene Cookbook（导演台 agent 速查）

目标是让智能体不用读渲染器源码就能写出可预览、可导出的 scene。完整工具参数以 `docs/TOOLS.md` 为准。

## 1. 最短链路

1. `task_create({deliverableKind:"scene", sceneFps, sceneDurationFrames, sceneBackground, canvas})`
2. `task_brief({taskId, brief})` 写清目标 / 验收；`scene_apply` 的 `set_group` 可加 goal / status / acceptance
3. 素材：`asset_import` 或 `task_capability`；`scene_apply add_clip`；代码层用 `add_code_layer`
4. 动效：`set_clip_motion`；读数：`scene_get` default overview / list / item；状态：`task_status`（统一）或 `scene_status`
5. 预审：`scene_review` → `read_image(sheetPath)`；几何用 `scene_motion_probe`
6. 大改前 `scene_checkpoint(action:"create")`；`task_confirm` → `task_export` → `task_deliver`

**新建同世界场景：优先 `scene_clone({fromTaskId, title, durationFrames?, fps?, background?})`**，不要手抄 actor/特效/口型 15 个 op。它把源 scene 的 clips、audioClips、codeLayers、actors、actorClips、events、lipTracks、cues、groups 以及 code/motion 源文件完整复制到新 task，默认继承源 canvas；新 task 从 r0 开始，源 task 不变。v0 只整场景克隆，不做部分分支/模板库。

## 2. 坐标与时间

- canvas 像素坐标系：左上角 (0,0)，x 向右，y 向下；中心是 (canvas.w/2, canvas.h/2)
- `clip.transform`：x/y 以画布中心为原点；scale=1 是源像素 1:1；rotation 顺时针为正（度）；clip 中心为缩放/旋转中心
- 视觉 clip 还可选 2.5D：`z`（正数靠近）、`rotationX/Y`、`perspective`（默认 1200，必须 > z+1）；z 不改变叠放顺序，**不支持共享相机**
- `startFrame` 0 起；`durationFrames` 是场景帧数；`inFrame` 是 sprite/source 的帧内起点；video 用 `sourceInMs`（毫秒）
- 5s @24fps = `durationFrames:120`；全片 120 帧从 f0 到 f119
- `scene_apply` 的 expectedSceneRevision 必须等于 `scene.revision`；每次 apply +1
- **秒糖（5.40.83）**：`add_clip` / `update_clip` patch 还可给 `startSec` / `durationSec` / `endSec` / `inSec`（秒数或 `mm:ss.mmm` / `hh:mm:ss.mmm`）。Host 统一四舍五入到最近帧；区间半开 `[startFrame, endFrameExclusive)`；同时给帧与秒字段必须换算一致；超场景时长会拒绝。video 的 `inSec` 换算到 `sourceInMs`
- 先换算预览：`scene_time({taskId, times?, ranges?, expand?})` 返回 `frame` / `startFrame` / `endFrameExclusive` / `durationFrames`；`expand:true` 附小范围 `frames` 数组。不要自己心算 `秒 × fps`
- 多个文件先 `asset_import_many({items:[...]})` 一次批量入池（返回 path→assetId），再一个 `scene_apply ops[]` 批量上台；导入部分失败可按 item 重试，同 sha 幂等复用

## 3. code layer draw ops（确定性显示列表）

`add_code_layer` 的 `code` 是函数体，`args` 有：

```text
frame, localFrame, fps, width, height, durationFrames, layerId, params
```

- 每帧返回 `[...ops]` 或 `{ops:[...]}`，最多 2000 个 op
- 必须确定性：不要用 `Math.random()` / `Date.now()`；动画用 `args.localFrame` 算
- 支持类型：`rect`, `circle`, `line`, `polygon`, `polyline`, `text`
- 颜色只收 `#rrggbb` 或 `#rrggbbaa`；`alpha` 是 0–1，会乘进颜色 alpha
- rect：`{x,y,w,h,fill?,stroke?,strokeWidth?}`；circle：`{cx,cy,r,fill?,stroke?,strokeWidth?}`
- line：`{x1,y1,x2,y2,stroke,strokeWidth?}`；polyline：`{points:[[x,y],...],stroke,strokeWidth?}`；polygon：`points` + fill/stroke
- 任何 shape 至少需 `fill` 或 `stroke` 之一（stroke-only 合法）
- text：`{x,y,text,size,color,font?:"sans-serif"|"serif"|"monospace"|"asset:as-0001@v1",weight?:"normal"|"bold",align?:"left"|"center"|"right",alpha?}`
  - `x,y` 是文字锚点；`y` 是 top，多行行距 1.2×size；对齐按 align
  - **自定义字体**：先 `asset_import` 一个 TTF/OTF（`assetType:"font"`），再用 `font:"asset:as-0001@v1"`（必须带版本号）引用；浏览器预览与 Host 导出用同一字体文件。每次 text op 只算 1 个 op，逐字 opacity/位移不会因为字形轮廓爆 2000 op 预算
  - 字体资产必须存在、是 font 资产且未弃用；引用不存在/类型不对/已弃用会在 `scene_apply` 写入校验时报错
  - 没有自定义字体时仍只有 `sans-serif | serif | monospace` 三种通用字体；大批量字形动画若不能用 text op，才考虑外部 Pillow 预渲染成视频（那是绕行，不是 code layer）
- **alpha 语义**：Canvas 与 Pillow 都按 source-over 混合；半透明 shape 叠在已有画面上会混色，不是替换。重叠的 fill+stroke 会累加 alpha（与 Canvas 相同）
- **写入即校验**：add/update code layer 会按生效帧逐帧执行并校验，op 无效 / 运行错误会直接拒绝 `scene_apply`，revision 不前进；循环里每帧都要能在 args 下执行
- 代码层文件 `tasks/<t>/scene/code/code-N.js`；不要手改文件绕过校验；更新后应重新确认

## 4. clip motion 脚本

`set_clip_motion({clipId, code, params})` 的 `code` 也是函数体，**参数是 `args.*`，不是散变量**：

```js
return {
  x: 0, y: 0,
  scale: 1 + args.localFrame * 0.01,
  rotation: 0, opacity: 1
}
```

可返回字段：`x, y, scale, rotation, opacity`；2.5D 还有 `z, rotationX, rotationY, perspective`

- 未返回字段沿用 `args.base`（clip 的静态 transform/opacity）
- scale 0–20；opacity 0–1；z -10000–10000；perspective 200–20000 且 > z+1
- `args`：frame/localFrame/startFrame/durationFrames/sceneDurationFrames/fps/width/height/clipId/params/base
- 脚本每帧执行；运行错误或字段越界会让 `scene_apply` 拒绝
- 返回值按纯 JSON 数值落盘：`-0` 会归一成 `0`（例如 `-8 * 0`）；否则 `task_confirm` 回执带 `-0` 会被 DSH 的 lossless JSON 校验拒绝（5.40.92 修复）
- `remove_clip_motion` 删脚本

### 4.1 口型轨调参（5.41.1）

- `analyze_lips` 新增可选参数：`fps`（1–240，默认 60；包络采样率，改它须重跑 analyze）、`thresholds:[low,high]`（0≤low<high≤1，默认 `[0.12,0.42]`；归一化 RMS 低于 low→closed，中间→half，高于 high→open）、`minHoldFrames`（默认 0；按**口型轨 fps** 计，短于该帧数的标签 run 会合并到前一标签；60Hz 下 4 帧≈67ms）
- 不重跑音频调已有自动轨：`update_lip_track({trackId, thresholds?, minHoldFrames?})`；改 `fps` 必须用 `analyze_lips` 重跑（levels 要重采样）。手动 `set_lip_track` 的 labels 轨不受 thresholds/minHoldFrames 影响
- 同 `trackId` 重跑 `analyze_lips` 且未传参数时，沿用原 fps/thresholds/minHoldFrames；`scene_get` 的 lipTracks 摘要与演员区显示当前「阈值 / 保持帧数」
- 例：`scene_apply({taskId, ops:[{op:'analyze_lips', audioClipId:'clip-3', trackId:'lip-1', fps:30, thresholds:[0.2,0.55], minHoldFrames:4}]})`；或只改参数 `scene_apply({taskId, ops:[{op:'update_lip_track', trackId:'lip-1', thresholds:[0.15,0.5], minHoldFrames:4}]})`
- **嘴形 key 映射（5.41.18）**：自动 levels 默认 `closed/half/open`。若 actor.mouth.shapes 用 `c/s/m/o` 等自定义 key：
  `analyze_lips` 传 `labelMap:{low:'c',mid:'s',high:'o'}`（或 `labelKeys:['c','s','o']`）三档映射；省略沿用相同 trackId 旧映射，`labelMap:null` 清回默认。`update_lip_track` 改阈值/保持会保留映射。
  忘了传且 labels 与挂载 actor 的 mouth.shapes **无交集**时，不再静默回退 default：`scene_get overview`/`scene_review` 会出现 `lip-1: 口型轨 labels…无交集` problem。`scene_get` 的 lipTracks 摘要会显示实际 labels 类别和映射。
  `levels` 是整条源音频算的（如 750 格），clip 只播可听窗口（如 582 格）→ `scene_get` 会给 `levelsNotice`（`scene_review` info），不是错误。
- 调阈值/保持帧数会改 lipTracks digest → 旧确认/导出过期，需重新确认导出

## 5. scene_review 与证据

- `scene_review({taskId, frames?:[...≤12], cols?, tileWidth?, force?})` → contact sheet + QA facts；不导出 MP4、不改 scene
- 图路径在返回的 `sheetPath`。**要让模型真的看见，再调用 `read_image(sheetPath)`**。review 文本不含图本身
- 生成失败常见原因：code layer 的 op 无效 / args 运行错误；现在 `scene_apply` 写入时已拦截
- `scene_motion_probe` 是确定性几何/可见性验证，不是审美；`scene_review` 是低成本预审，不是最终验收
- 大改/重要确认前用 `scene_checkpoint(action:"create", name, note)`；`scene_restore` append-only 新 revision

## 6. 状态、确认、导出

- 默认先看 `task_status({taskId})`：返回 `completion`, `checks`, `nextAction`（layer / sprite / scene 同形）
- scene 的 `checks` 包含内容、引用、可选 group-acceptance、confirm、export、deliver
- `task_confirm` 后内容没变才能 export；**过程性 group 的 goal/status/acceptance 不计入内容 digest**，改验收/备注不会让确认过期
  - 但 group acceptance 未完成 / blocked 时 `task_status` 会优先给 `review-groups`，仍需完成验收
- 改变 rendered content（clip/transform/motion/code/audio/cue/actor 等）会使旧确认/导出过期，需按 nextAction 重确认/重导出
- `task_export` 的 `exportId` 形如 `sr-000N`，`task_deliver` 产出的交付记录也可能继续使用 `sr-` 编号；看其角色（export vs deliver），不要只凭编号前缀
- 交付到目录（files，5.40.84）：UI 的「导出到目录…」会记住父目录并在其下新建 `<task>-<exportId>` 子目录（同名自动 -2），把导出文件按原相对路径散写 + `deliver.json`，可打开文件夹/看历史；智能体用 `task_export_to_dir({workspaceDir,taskId,exportId,dir})` 精确输出到指定空/新目录，不改工作区状态，同一导出重试同一目录会幂等复用。不改 `task_publish` zip 动作
- 历史导出（5.40.85/86）：精灵/导演台交付段按时间倒序列出全部 export 结果；多于一份时用「交付哪一份导出」下拉切换（与图层一致）。「当前有效」按该条 `deliverableDigest` 匹配当前确认 digest 判定（不是按新旧），过期导出仍可打开文件夹，但不能交付/导出到目录。交付与「导出到目录…」都走选中的 exportId
- 导演台五阶段（5.40.87）：顶部用与图层相同的 `TaskHeader`（进度 x/5、dot、唯一 `next` 主按钮）；下面「素材 → 编排 → 确认 → 导出 → 交付」五个共用 `StageSection` 折叠行，默认只展开「编排」。确认/导出/交付按钮各自回到对应阶段；导出含历史导出，交付含导出到目录与目录历史。完整约定见 `docs/SCENE-UI-SPEC.md`
- 精灵五阶段（5.40.88）：精灵视图也切到 `TaskHeader` + 共用 `StageSection`，阶段为 `输入 → 资产 → 确认 → 导出 → 交付`，默认展开「资产」；帧预览/帧条/帧历史留在资产，确认/导出/交付动作各自归位
- 素材场景设置（5.40.89）：导演台「素材」阶段可改画布宽高、fps、总帧数、背景；画布走 canvas 路由，其余走 `scene set_scene`（带 expectedSceneRevision），改完旧确认/导出过期；画布不缩放已有 clip
- 渲染性能（5.40.94/95）：半透明 code op 复用一张 alpha 层并只用解析 bbox 合成（不再每 op 新建 1920×1080 层）；默认 8 个 worker 共享内存分帧（`--workers N` 可覆盖，`ASSET_STUDIO_SCENE_WORKERS` 环境变量亦可；<16 帧或小画布自动串行）。t-019 474s → 52s → **6.9s**，输出 hash 不变。`manifest.json` 与 export 返回新增 `renderTimings`（`mode/workers/batchFrames/audioMs/renderMs/ffmpegWaitMs/totalMs/frameMs[]`）

## 7. 常见错误（都从试跑里真实踩过）

- `localFrame is not defined` → 用 `args.localFrame`
- `fill 必填` / `stroke-only circle` → 现在 stroke-only 合法；无 fill 无 stroke 才报错
- `alpha` 黑块/亮斑 → 5.40.78 起 Pillow source-over 与 Canvas 对齐；若见异常，检查自定义直接 draw 而非 code ops
- `scene_review` 不能直接看 → 必须 `read_image(sheetPath)`；模型图像读取是单独工具
- 改 group 验收导致 confirm 过期 → 5.40.78 起不再发生；旧确认会按 legacy digest 自动兼容
- 不要把大段 brief/note 重复回显当上下文：status 只给摘要，完整 brief 请用 task_brief/原文

## 8. 不要做

- 不要用 image model 画标题字；标题用 code layer text（可带 `font` / 逐字对齐）
- 不要在 scene_apply 里盲信 code 一定合法；现在会前置校验，但请在返回错误时修代码而非重试
- 不要把 assets path 写成绝对路径或写画布外坐标；所有文件都在 workspace 内
- 不要为了 2.5D 强行加 z/rotation 导致画面难读；2.5D 是可选表达
