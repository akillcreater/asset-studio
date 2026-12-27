## 5.41.94

**B-114 热修：暂停/拖动后恢复，声床没跟到当前帧（`seekable=[0,0]` → 从 0 重新播）。**

- Chrome 的 `<audio>` 首次加载 `as-0179`（2ch WAV）出现 `duration=Infinity`，首轮播放能走；但播到 19.5s 暂停后 `seekable.length=1 / end=0`，`currentTime=19.5` 无效。再点播放时配音 as-0180 在 19522ms，声床 as-0179 却从 132ms 开始（1.2s 后读取），两条音轨错位——就是“声音花屏/乱”的来源。全量刷新后新 `Audio` 或 `audio.load()` 恢复 `duration=34.125, seekable=[0,34.125]`，同 URL Range 请求返回 206 正常，文件 ffprobe 34.125s 解码无误。
- `scene-playback.js` 新增 `audioSeekableAt(element, seconds)`：只能对 seekable 范围覆盖的目标做 `currentTime=`；`seekable.end=Infinity` 时 Chrome 实测可直接 seek，视为覆盖，避免暂停恢复做多余 reload。
- `SceneTaskView` 音频 effect：paused 且目标不可 seek 时（readyState 已有元数据）`el.load()` 重载，挂一次性 `loadedmetadata` → `imageTick` 触发 effect 重试；最多 2 次，成功清除计数，仍失败退回直接 play（不无限 reload）；正在播但偏差>0.25s 也只在 seekable 时 seek。依赖补 `imageTick`。
- 测试 `scene-playback.test.mjs` 新增 audioSeekableAt 用例 + 接线 guard；UNIT279/112、build29916、gates21。

## 5.41.93

**B-114：导演台预览播放预载、时间驱动时钟与播放诊断。**

- 原因：原播放只对当前帧 `new Image()`，进入新的 clip/sprite/video 段时等到用时才加载，解码未完成时该帧素材被跳过（空白）；`setInterval` 只 frame+1 不能按经过时间追帧，慢时变慢/卡顿且无任何加载信息。
- 新 `client/src/views/scene-playback.js`：抽出 `collectStageDraws`/`actorStateFrame`（与原绘制逻辑一致）；`playbackLookaheadFrames`（1.25s，min12/max90）与 `collectPlaybackPreload` 从当前帧预载去重 sources；`ensurePlaybackImage` 统一缓存并记 requestedAt/loadedAt/failedAt；`playbackTargetFrame` 按 elapsed 取帧；`createPlaybackMonitor` 记实测fps/跳帧/停顿；`summarizePlayback` 汇总本帧未就绪/失败/缓存/等待。
- `SceneTaskView` 改 requestAnimationFrame 时间驱动；下一目标帧 sources 有 pending 就等 onload（error 不阻塞），同时主画布绘制前先为未来 1.25s 建立 Image 预载；`playbackMonitor.reset` 随 task/fps 更新。
- 大窗 `scene-big-diagnostics` 与主舞台 `scene-playback-diagnostics` 常显一行诊断（素材 loaded/total、未就绪/失败 clipId、预载队列、缓存、平均加载 ms、跳帧、等待素材）。
- 新增 `tests/scene-playback.test.mjs` 7 用例（边界/sprite/VFR/actor mouth、预载窗口、时间帧、monitor、ensureImage、汇总文本、接线 guard）。UNIT278/112、build29882、gates21。

## 5.41.92

**B-36 热修：能力导入弹窗改父 Modal 的兄弟节点（CUA 点击发现）。**

- CUA 实际点开「用导入能力…」后发现能力导入弹窗和 NewTaskDialog 一起消失。原因：`SpriteImportCapabilityDialog` 的第二层 Modal 嵌在父 Modal 的 children 里；DSH Modal 用全局 modalStack 只让 top 的 overlay `display:flex`，父层被设 `display:none` 就把子层也藏了。
- 修：`NewTaskDialog` return 改为 `[h(Modal, …), h(SpriteImportCapabilityDialog, …)]` 兄弟节点（AssetLibrary 原本就是 siblings）；加 source guard 防回归。5.41.92 已用临时工作区真实点击复测：能力下拉 → 输入 bundle 路径 → params `{"tag":"界面测试"}` → 用能力导入 → 自动选 as-0003 → 创建精灵任务 t-001；详见 PM `reviews/sprite-import-ui-cua-2026-12-20.md`。

## 5.41.91

**B-36：已注册 sprite-import 能力接上面板（能力选择 + 输入 + paramsHint）。**

- 新 `client/src/views/SpriteImportCapabilityDialog.js`：选择已注册 `sprite-import` 能力（name/label/scope/scriptName）→ 填输入目录或文件绝对路径 → 看 paramsHint → 填参数 JSON（可空 `{}`）→ 调 `asset` route `action:'spriteimportcap'` → 展示输出并回选新精灵。
- `lib/io/routes/assets.js`：`assets` 列表响应新增 `spriteImportCapabilities`（只含 registered/sprite-import 且无 error，带 paramsHint、scriptName）；`asset` 新增 `spriteimportcap` action，校验 params 必须对象，复用 `runSpriteImportCapability` + workspace commit。
- `NewTaskDialog` 精灵来源区新增「用导入能力… (N)」→ 同弹窗打开共享 dialog；能力列表随打开时 `assets` 列表读取；导入成功自动选新精灵并刷新 spriteAssets。`Panel` 仅传 `session` + `onSpriteCapabilityImported` 回调（文件行数回到 ≤800）。
- `AssetLibrary` 同步加「能力导入…(N)」入口，复用同一对话框与导入后详情，保留原「导入规范精灵包…」入口。
- 新 `tests/sprite-import-ui.test.mjs`：route 列表过滤/paramsHint、spriteimportcap 端到端（fake import script → record → asset）、UI 接线。UNIT271/111、build29706、gates21。

## 5.41.90

**B-113 P1a：`assetstudio_surface` — 智能体显式给自己装配工具面（按能力包）。**

- 新增第 59 个入口 `assetstudio_surface`：`action: status/set/add/remove/reset` + `bundles`（task / assets / scene / sprite / audio / layer / flow）。`core` 13 个永远保留（含 surface / help / admin / 工作区+任务主线读取 / confirm-export-deliver）。
- runtime 用 DSH per-agent `agent.ctx.tools.restrict({ deny })`：只影响调用它的 agent；换 mask 先建新再 dispose 旧；reset 恢复 full；`ctx.effect` 在插件卸载清理；`agent/disposed` 清理。默认 full 59；`set []` 仅 core；选满等价 full；从 full `remove` 进 custom。
- `index.js` 注入 surface 工具 + runtime 清理；`lib/tools/surface.js` 新模块，`docs/TOOL-SURFACE.md` 说明；`assetstudio_help` / `skills/asset-studio/SKILL.md` 的 59/56 口径更新。
- 单测 `tests/tool-surface-assembly.test.mjs`（59 工具无缺漏、状态机、prefix=dev_、dispose 幂等、工具 execute）+ 工具面来源守卫 58→59。UNIT268/110、gates21（tool-smoke 59）。

## 5.41.89

**B-113 P0：工具面事实对齐 + 唯一推荐主线。**

- `assetstudio_help` overview / `skills/asset-studio/SKILL.md` 入口明确：当前实际注册 **58 个顶层入口**（含 admin/help，日常 56；raw defs 75 经 `buildToolSurface` 折叠 19 个管理工具），不是 73 个。不要逐个试。
- 统一主线：任务 `task_status → task_get(card) → 必要时 task_context`；导演台 `task_status → scene_get(overview) → 一次 scene_apply(ops[]) → scene_review → task_confirm`。`task_list` 仅找任务，`task_audit`/`scene_status`/`*_review`/probe 按需；schema 用 `assetstudio_help({topic})`；没用到 layer/sprite/audio/flow 不加载对应 reference。
- 不删工具、不改名字/数量；新增 `tests/tool-surface-guidance.test.mjs`（docs 工具数固定 58 + 主线文案 guard），更新 tool-surface 旧 overview 断言。UNIT264/109、gates21。
- 动态 per-agent 工具面只做评估记录（DSH 有 `agent.ctx.tools.restrict({deny})` 能力，后续 P1 验证 session→task 映射与切换语义）；本轮不做隐藏。

## 5.41.88

**B-110 P3：资产型素材的 clip 多选创建 / 发版 + 依赖详情 UI。**

- `SceneMaterialLibrary` 新增「从场景 clip 建素材」按钮（`data-probe:'scene-material-create-from-clips'`），复用 `SceneMaterialCreateDialog` 的 `assetMode`：只列当前场景 visual/audio clips，`asset.status==='approved'` 才可勾选，否则 disabled 并标注原因；提交 `clipIds`，创建后落 draft 并自动切到「待确认」。
- 详情进入「发新版本」时按 `detail.kind` 自动走 clip 模式（`assetMode:true`、clips 列表）；按钮文案切为「发新版本（选当前场景 clip）」。代码素材仍走 codeLayers 模式不变。
- 素材详情显示「依赖资产：assetId@vN · 名称 · 可用/缺失/已弃用/未确认/版本缺失」，数据来自 `materialDetail.assetDependencies`（独立当前版本 requirements.assets）；`getSceneMaterial` 返回每个依赖的 state。
- `SceneTaskView.materialLibraryProps` 传 `clips: allClips`；`onInserted` 兼容 `insertedClipIds`/`materialKind:'asset'`，插入后切回 clips tab 并报 clip 数（修复之前只认 insertedLayerIds 的回调）。
- 新 `tests/scene-material-ui.test.mjs` + dependency 断言。UNIT263/108、gates21。

## 5.41.87

**B-112 字体资产完整管理 UI。**

- 资产库类型筛选新增「字体」（`assetType:'font'`）；主 toolbar 新增「导入字体」入口 → `ResourcePicker kind='font'`，目录/拖拽/路径仅收 `.ttf` / `.otf`（只调 `asset_import`，默认草稿、sha 去重）。`op=ls&kind=font` 与 `/upload`（font MIME，≤32MB）同步支持。
- 字体资产专用列表卡：48px `FontGlyphPreview` 用真实 FontFace 显示 `Aa`；事实行显示「字体 · TTF/OTF · sha」。字体不再走图片缩略图，也不再提供「加入输入池」（它是 code layer 资源，不是 clip）。
- 字体详情：新增真实字体字样预览（`asset-font-preview`，示例「字月 Aa · 123」）；摘要/版本行用 `fontFactsText`（TTF/OTF + sha）替代 w×h；追加版本 picker 用 kind=font；资产确认/弃用/恢复/版本生命周期沿用既有。
- `asset get` 对字体资产新增 `fontUsage`（`lib/domain/font-usage.js` 扫 scene codeLayers 源文件 `asset:as-…@vN`）：详情显示「字体引用」列表（taskId / layerId / asset version / taskTitle，可点开任务）或空态。
- 新 `FontGlyphPreview.js` 复用 scene-fonts.js 的 FontFace loader；新 `tests/font-asset-ui.test.mjs` + `findFontAssetUsage` 断言；架构登记 FontGlyphPreview、font-usage。UNIT262/107、gates21。

## 5.41.86

**B-110 P2b：资产型素材的 motion 脚本快照与引入还原。**

- `scene_material create/new_version({clipIds})` 不再拒绝带 motion 的视觉 clip：`snapshotAssetFromTask` 读取源 clip 的 motion 文件、校验可执行/大小，并把 `item.motion={ code, params }` 存入素材版本；`get` 可读到 motion code（`includeCode:false` 不吐 code 的现有规则仍保留）。
- `insert` asset 素材时对对应 visual item 在 `add_clip` op 上带 `motion:{code,params}`；`applyOp add_clip` 在同一个 scene apply 中调用 `setClipMotion`，在目标 task 写新的 motion 文件（不共享源 task 的文件），失败则不落盘。insertedClipIds 不变。
- asset material warnings 新增 `material-motion-modified`：当前 clip 的 motion sha 与素材快照的 motion code sha 不一致（包括被移除后为空）时给出 warning；无 motion 的老素材不误报。
- `tests/scene-material-v1.test.mjs` 补 source set_clip_motion → item.motion → target file/code/params → 改动效后 warning。UNIT261/106、gates21；P2b 完成后 B-110 还余 P3 UI。

## 5.41.85

**B-110 P2a：资产型素材实例的常驻 warnings + 资产依赖条件检查。**

- `computeMaterialWarnings` 在原有 codeLayers 实例之外，按 `clips/audioClips[].material.instanceId` 聚合 asset 素材实例：共用 material 库/版本缺失、deprecated、版本未确认、画布不符、实例缺项/未知项、越界检查；超界 target/details 用 `clipIds`，原 code 的 `layerIds` 形状不变。
- 新增 asset 实例漂移 `material-asset-instance-modified`：clip 的 assetId@version 与素材快照不符时 warn（不改场景）。
- 新增对 `version.requirements.assets` 的依赖检查：`material-dependency-missing`、`material-dependency-deprecated`、`material-dependency-not-approved`、`material-dependency-version-missing`；只读、不写 digest/warnings 仍不阻断确认。
- `tests/scene-material-v1.test.mjs` 扩断言（无警告→缩时长出现 material-out-of-range + clipIds；素材/资产下架后 material-deprecated + 2× dependency-deprecated）。v0 warnings 测试与 UNIT261/106、gates21 全部保持通过。motion 快照 / P2b / P3 UI 仍待做。

## 5.41.84

**B-111 字体预览补漏：字体资产走 op=image 时返回 font/ttf / font/otf。**

- `lib/io/routes.js` 的 MIME 表增加 `ttf: font/ttf`、`otf: font/otf`；浏览器 `FontFace` 通过 `api.image(...)` 拉字体时不再以 `application/octet-stream` + nosniff 被拦，TTF/OTF 正常进入预览渲染。
- `asset_list` 的 `assetType` 可选值补 `font`（与 `asset_import` 的 `assetType:"font"` 一致）。
- `tests/scene-code-font-asset.test.mjs` 加 `mimeOf` 断言；复用 5.41.83 的字体资产/双端渲染实现，无契约变化。

## 5.41.83

**B-111 code layer 自定义字体：TTF/OTF 字体资产 + `asset:as-...@vN` text op。**

- `asset_import` / `asset_import_many` 支持 `.ttf` / `.otf`：导入为 `assetType:"font"`（校验 SFNT 文件头），角色默认 font；`asset_update` 等原资产生命周期不变，sha 去重/追加版本照常。
- `validateSceneCodeOps` 的 text op `font` 新增 `asset:as-0001@v1` 字体资产引用（必须带版本号）；仍支持 `sans-serif | serif | monospace`。写入/更新 code layer 时逐帧校验字体资产存在、确实是 font、版本存在且未 deprecated。
- `sceneRenderPlan` 派生 `fontFiles`（引用→工作区字体文件绝对路径），Pillow `draw_code_ops/font_for` 用该映射以 `ImageFont.truetype` 渲染；未提供映射就明确失败，不默默用默认字体。
- `sceneTaskView.fontAssets` 给浏览器预览全部 font 资产版本；新 `client/src/views/scene-fonts.js` 用 `FontFace` 加载并通过 `sceneFontFamily` 把 `asset:...` 映射到 Canvas 字体族，加载后重绘。预览与导出共用同一 TTF/OTF 文件。
- `scene-cookbook.md`（docs + skills）和 scene 工具说明更新：先 `asset_import` 字体，再 `font:"asset:as-0001@v1"`；逐字 opacity/位移仍按一个 text op 计，不爆 2000 op。
- 新 `tests/scene-code-font-asset.test.mjs`（导入/坏文件/写入校验/sceneRenderPlan.fontFiles/Pillow font_for 实渲染）；build29431、UNIT261/106、gates21、CI11、prepack。CUA 5.41.83 重载启用后资产工作台 tab 可打开并回到任务列表；UI 字体预览未用真实字体资产业务样本手测。

## 5.41.82

**B-110 导演台素材库 v1 P1：资产型素材骨架 + 引用保护。**

- `scene_material create/new_version` 新增 `clipIds`（与 `layerIds` 二选一）：从同画布场景的 visual / audio clip 快照生成 `kind:"asset"` 素材，`assetId@version` 必须 approved 且版本存在。v0 纯代码素材不用改，缺失 `kind` 的老版本按 code 读。
- asset item 保存 track / sourceClipId / assetId@version / 相对 startFrame / durationFrames / inFrame 与 clip 的 transform、opacity、visible、locked、speed、loop、gainDb、sourceInMs；拒绝 motion clip（留 P2）。`requirements.assets` 记录依赖清单。
- `scene_material insert` 对 asset 素材走 `add_clip`，生成新 clipId + 平移 atFrame，原 clip 字段还原，并在 clip 上记录 material provenance；场景时长仍不自动变，越界只给 overflowFrames。
- 新 `scene-material-asset-refs.js` 反查未下架素材引用：`asset_update status=deprecated` 与 `asset_archive` 拒绝，错误列出引用素材；素材下架后放行。`nextInstanceId` 跨 codeLayers/clips/audioClips 取号。
- 工具 description/schema、route create/new-version、docs/TOOLS.md、素材卡文案同步。新 `tests/scene-material-v1.test.mjs`。UNIT260/105、build29392、gates21。

## 5.41.81

**导演台 clipbar 文字垂直居中。**

- `dshas-scene-clipbar` 的内联样式由 `display:block` 改为 `display:flex + alignItems:center + justifyContent:flex-start`；`#06 · 170 帧` / `♪ #01 · 795 帧` 在 bar 内垂直居中且保持左对齐，选中/音频条同样生效。
- 现有 timeline guard 增加对齐断言；build29392、UNIT259/104、gates21、CI11、prepack；CUA 重载 5.41.81 在 t-023 实看 `#07 · 129 帧` 等 bar 文字垂直居中、仍左对齐。

## 5.41.80

**导演台时间轴文本对齐：编号同清单、长名省略号+tooltip、bar 去重复。**

- 新增共用 `clipRowNo(index)`（`#01`…），时间轴左列与下方片段清单统一两位编号，音频都显示 `♪ #01`；不再出现 `#6` 单字符编号。
- 时间轴左列只保留「#编号 + 名称」，名称 `minWidth:0` + `textOverflow:ellipsis`；按钮 `title` 为完整 `#编号 · 名称 · N 帧 · clipId · assetId@v版本`，悬停可看被省略的全名。
- `dshas-scene-clipbar` 内不再重复 clip 名，只显示 `#06 · 170 帧`（音频 `♪ #01 · 795 帧`）；bar `title` 保留名称和含两端的帧范围。`clipRowNo` 同时被 `SceneContentTabs` 复用。
- 新 guard + UNIT259/104、build29392、gates21、CI11、prepack；CUA 重载 5.41.80 在 t-023 确认：左列 `#07` / `♪ #01` 与清单一致，长名 UIA helpText 为完整名+帧数+clipId；bar 文案变为 `#07 · 129 帧` 等，不再重复长 clip 名。

## 5.41.79

**导演台时间轴视口：8 条上限 + 区内滚动 + sticky 刻度尺。**

- 时间轴容器加 `.dshas-scene-timeline`：`max-height:288px`（16px 刻度尺 + 4px gap + 8×30px 行 + 7×4px 行距），`overflow-y:auto` + `overscroll-behavior:contain`，超出 8 条只滚动时间轴，不带动整页。
- 刻度尺加 `.dshas-scene-timeline-ruler`：`position:sticky;top:0;z-index:5`，以 `S.bg` 背景遮住滚动内容；8px 细滚动条。
- 选中 clip 变化时用 `data-probe="scene-clip-*"` 找行并 `scrollIntoView({block:'nearest', inline:'nearest'})`；不重排，不改选择/时间轴语义。
- 新 guard；build29385、UNIT257/104、gates21、CI11、prepack。CUA 5.41.79 在 t-023（7 视觉 + 2 音频）：初次可见 8 行（7 视觉 + 音频 #01），滚动后可看到 #02 音频且刻度尺 sticky；从下方清单选被折叠的音频 #02 时，时间轴自动滚到它并高亮，刻度尺仍固定。

## 5.41.78

**导演台片段清单：4 行上限 + 选中项必留 + 展开/收起。**

- `SceneContentTabs` 的 `ClipList` 增加 `clipListWindow`：默认最多显示 4 条（视觉、音频各自计数）；选中的 clip 若在前 4 之外，会置顶并带「当前」，剩下 3 条取原顺序，编号/总数不变。
- 溢出时显示 `DisclosureButton`：`还有 N 条 · 展开全部（共 M 条）`；展开后显示全部并切为 `收起 · 共 M 条`；未溢出时不出现入口。使用局部 state，不动时间轴或选择状态。
- `tests/scene-clip-range.test.mjs` 增加 `clipListWindow` 纯函数用例与折叠摘要 guard；build29359、UNIT256/104、gates21、CI11、prepack；CUA 5.41.78 在 t-023（7 视觉 clip）实见 4 行 + `还有 3 条 · 展开全部（共 7 条）`，点时间轴隐藏的 #03 后置顶带「当前」、仍是 4 行；展开 7 条后按钮变 `收起 · 共 7 条`，收起后保持 #03 置顶。

## 5.41.77

**片段清单交互范围修正：整行是一个按钮。**

- 把 clip 行的 `#编号 + 名称 + 范围条 + 帧/时长` 全部收进同一个全宽 Btn（`width:100%`、`height:auto`、`minHeight:30`、`justifyContent:space-between`）；hover / selected 浅底、focus 框整行覆盖，右侧范围区也可点击选中。
- 内部 range/txt 由 `div` 改 `span`，保证嵌套在 button 内合法；空白、范围条和 title 语义不变。
- `tests/scene-clip-range.test.mjs` 增加单按钮断言；build29332、UNIT254/104、gates21、CI11、prepack；CUA reload 5.41.77 后 hover 右侧范围文字时浅底铺满整行；点该区域后选中 #03、播放头跳到第 120 帧并打开 clip-4 inspector。

## 5.41.76

**片段清单标识修正：以 #编号 为主，clip-4 收进 title。**

- `SceneContentTabs` 的 clip 行把内部 `clipId`（clip-4）从可见主行移走，只保留在 range title 中做调试；可见主标识改为 `#03` 编号：`type.code`、keepAccent、weightMedium，视觉/音频都用 `#` 编号（音频前缀 `♪`），后接 clip 名。
- 右侧范围块只留 `120–299 帧` / `180 帧 · 7.5 秒`，不再用 clip-4 做标签，避免用户误以为它是编号或识别不出。
- 更新 `tests/scene-clip-range.test.mjs` 断言；build29332、UNIT254/104、gates21、CI11、prepack；CUA reload 5.41.76 打开 t-019 实看 `#03/#02/#01` 与 `♪ #01/#02` 为主编号，`clip-4` 只在 title。

## 5.41.75

**导演台片段清单：把 clip 占用范围画出来。**

- `SceneContentTabs` 每个 clip 行新增统一 0–总帧数基线的 64×6 迷你范围条：clip-2 覆盖前 40%，clip-4 覆盖后 60%，clip-1 全长 100%；条 aria-hidden，颜色 keepAccent/line2，选中态保持。
- 右侧文字拆成：`120–299 帧`（主） / `180 帧 · 7.5 秒`（次） / 独立 `clip-4` code 标签；顶部写「占用范围 · 共 300 帧」；title 完整说明含两端/共 N 帧/场景总帧数。
- 新增 `clipRangeInfo`（帧→百分比/秒换算，钳制到 0–100%）；`SceneTaskView` 传入 fps 与 durationFrames；新 `tests/scene-clip-range.test.mjs` 覆盖 120/180/300→40%/60%/7.5s 与 guard。build29329、UNIT254/104、gates21。

## 5.41.74

**导演台播放条与播放头视觉统一。**

- 主播放条与大窗播放条共用 `.dshas-scene-scrub`：4px 轨道（`keepAccent` 交互强调色进度 / line3 剩余）、12px 强调色 thumb + onAccent 2px 描边、24px 命中区、focus-visible 外环；去掉原生黑轨/大黑点和 `accentColor` 依赖。
- 播放头从每行内 1px 的 `S.accent` 线改为一根覆盖整个轨道区的 overlay：2px `keepAccent` + 1px onAccent 外晕 + 顶部三角 tip，避免在深色视频条上融色、在行间断开；使用交互强调色而不是主按钮填色（宿主主题主按钮可能是深色）。
- 影不影响交互：滑杆仍是原 `Range`，拖动/键盘/aria-label/大窗同步不变；只改视觉层。新 `tests/scene-timeline-playhead.test.mjs` guard；build29267、UNIT252/103、gates21。

## 5.41.73

**B-109 收尾：FlowBoard 迁完，全仓旧 variant 调用 / S.hint 清零。**

- FlowBoard：刷新 / 查看流程表 / 返回流程列表 / 节点任务链接 → quiet sm；Modal 关闭按钮 → tone icon；流程名 / 节点标题 → bodyStrong，节点列表 / 依赖边标题 → sectionTitle，flow id / task id / edge id → code，状态 / 计数 → hint。
- 删光 FlowBoard 的 25 处 S.hint 与裸字体；新 B-109 收尾 guard 扫全 `client/src`，确认旧 variant 调用 0、S.hint 0；`controls.js` 保留 variant 兼容解析，但默认的 Modal 关闭已改用 tone icon。
- build29190、UNIT250/102、gates21。

## 5.41.72

**B-109 小件与灯箱批：Lightbox、TaskCard、TextViewer 等 12 文件。**

- Lightbox 上一帧 / 下一帧 / 背景选项→quiet sm，背景项保留 selected；导航文字→body。
- TaskCard 整行打开区→quiet md（保持 `.dshas-task-open`，B-101 测试改为按 class 查找并断言 quiet md）。
- TextViewer 复制内容→primary md，格式化切换→quiet sm，关闭→quiet md，pre→code；ShareInputDialog 加入→quiet sm、任务名→bodyStrong；ReferenceHistory 对比当前→quiet sm、标题→bodyStrong、sha→code。
- DeriveDialog 生成（清理）→primary md，提示词/种子 label，textarea→body；EnvModal 重新检测→primary md，分组标题→bodyStrong、详情→code；FlowModal 下一步→primary md、详情标题/行→bodyStrong/body（SVG 文本坐标字号保留）；Panel 编辑器保存→primary md，编辑器选项 body/bodyStrong、字段→label。
- 补漏：HistoryCardHeader / ProjectBoard / StackView 的 S.hint 全清并补 type roles；全仓 S.hint 只剩 FlowBoard 25 处。
- 新 guard；build29190、UNIT249/102、gates21。

## 5.41.71

**B-109 共享弹窗续：HandoffDialog / NewTaskDialog / PositionModal 迁移。**

- HandoffDialog：取消→quiet md，打开新会话并发送→primary md，两条快捷写法→quiet sm；摘要标题→bodyStrong，字段标签→label。
- NewTaskDialog：精灵资产项→quiet sm + selected（`.dshas-newtask-sprite` CSS 变量保留边框/选中底色），导入规范精灵包 / 选图→quiet sm，创建→primary md；字段 label，说明 hint，精灵名 body，选中态保留。
- PositionModal：保存位置→primary md，居中 / 整组居中 / 重置到左上→quiet sm；字段标签→label，图层键→code。
- 三文件旧 `variant` / `S.hint` / 裸字体属性清零；`tests/ui-rollout-b109.test.mjs` 添加 guard；build29188、UNIT248/102、gates21。

## 5.41.70

**B-109 收尾：交付相关三弹窗 DeliverModal / PublishDialog / CanvasDialog。**

- DeliverModal：复制交付说明→quiet md，打开目录→primary md，文件行打开→quiet sm；section 标题→sectionTitle，任务标题→cardTitle，已交付 badge→label，行文字→body，文件路径 / sha / digest→code。
- PublishDialog：导出→primary md，打开文件夹 / 复制发布说明→quiet sm；字段标签→label，勾选行→body。
- CanvasDialog：比例预设→quiet sm，应用→primary md；字段标签→label。
- 三文件旧 `variant` / `S.hint` / 裸字体属性清零；tests/ui-rollout-b109 加 guard；build29177、UNIT247/102、gates21。

## 5.41.69

**B-109 收尾：共享 ResourcePicker 资源选择器的旧 variant 与文字角色。**

- `ResourcePicker` 旧 variant 全清：候选项 tile 从 `variant:'bare'` → quiet sm + selected（`.dshas-resource-pickcell` CSS 变量恢复卡片边框/底色/选中态）；「加入待添加」「看这个目录」「交给智能体」「加入层栈」「选目录…」→ quiet sm；确认添加 → primary md。
- `S.hint`→`S.type.hint`；drop zone 文案→body；tile 名保留继承色；待添加标题→bodyStrong、chips→label；去裸 fontSize/fontWeight。
- `tests/ui-rollout-b109.test.mjs` 加 ResourcePicker guard；build29173、UNIT246/102、gates21。

## 5.41.68

**B-109 导演台第二批：子组件的控件角色、按钮与文字层级。**

- `SceneContentTabs`：场景内容「片段 / 代码层 / 演员 / 分组」从 `Btn selected` → `TabStrip`；折叠头 → `DisclosureButton`；clip 行选择保留 Btn selected（quiet sm）。
- `SceneMaterialLibrary`：「待确认 / 可用 / 已下架」→ `TabStrip`；素材群组多选 → `Checkbox`；群组管理折叠 → `DisclosureButton`；`SceneMaterialCreateDialog` 的群组多选也 → `Checkbox`，取消→quiet md，存为草稿→primary md。
- `SceneClipInspector` 应用 clip 改动→primary md，删除/上移/下移→quiet sm；`SceneCodeLayers` 查看源码 / 跳到帧 / 选为素材 / 清空选择→quiet sm，存为素材草稿→primary md；`SceneActorPanel` 事件→quiet sm；`SceneSettingsForm` 恢复→quiet sm，应用设置→quiet md；`SceneMaterialLibrary` 的详情 / 返回 / 新版本 / 下架 / 群组维护 / 刷新 / 打开 → quiet sm，保存元数据 / 确认 / 引入→primary md。
- 全部 7 个子组件的 `variant:` / `S.hint` 清零；标题→bodyStrong/cardTitle，字段标签→label，状态 badge→label，id/sha→code。`tests/ui-rollout-b109.test.mjs` 加子组件 guard；build29152、UNIT245/102、gates21。

## 5.41.67

**B-109 导演台主视图：SceneTaskView 的按钮、时间轴填充与文字角色。**

- `SceneTaskView` 旧 variant 全清：空帧跳转 / 播放 / 上一帧 / 下一帧 / 大窗预览 / 加进场景 → quiet sm；大窗播放 → primary md；确认这版 → primary md（confirmed 后 quiet）；导出 MP4 + WAV / 交付 → quiet md。
- 时间轴 clip 的 label 与 bar 仍 selected；`Btn` 的 safeStyle 会丢弃 inline background/color，条填充改用 `.dshas-scene-clipbar` 的 `--scene-clip-bg/--scene-clip-fg`（状态色来自 S token），恢复原有 accent/keepSoft 视觉；音频条浅底文字改用 `S.text`，避免白字低对比。
- `S.hint`→`S.type.hint`；statusBadge→label；大窗/空场标题→bodyStrong；空场/无选中提示→body；刻度→hint；拖动读数→code。
- `tests/ui-rollout-b109.test.mjs` 增导演台主视图 guard；build29153、UNIT244/102、gates21。

## 5.41.66

**B-109 精灵任务补漏：SpritePlayer 预览器的 4 个旧 variant 与 hint。**

- 检查精灵相关全部视图时发现 `SpritePlayer.js` 仍有 4 个旧 `variant:'mini'` 与 S.hint。已迁：播放 / 上一帧 / 下一帧 / 帧号选帧 → quiet sm，帧号保留 selected；S.hint→S.type.hint，sha→type.code。行为不变。
- `tests/ui-rollout-b109.test.mjs` 增 SpritePlayer guard；build29136、UNIT243/102、gates21。至此精灵任务相关 UI 的旧 variant / S.hint 全部清零（导演台仍未动，B-109 active）。

## 5.41.65

**B-109 精灵任务：帧条、历史回看、编辑器动作与文字角色迁移。**

- `SpriteTaskView` 旧 `variant` 全清：帧缩略图 / 历史版本项 / 洋葱皮 → quiet sm + selected；播放 / 上一帧 / 下一帧 / 定位 / 返回当前 / 编辑器动作 → quiet sm；保存为新版本 modified 时 size md、否则 sm（均 quiet）；确认这版 → primary md（confirmed 后 quiet），导出 / 交付 → quiet md；历史恢复「用这一版生成新版本」保留 primary md。
- `S.hint`→`S.type.hint` 全量；空态标题 → pageTitle；帧条 / 当前帧 / 这一帧的版本 / 外部编辑这一帧 / 对比 pane 标题 → bodyStrong；状态 badge → type.label，sha / digest → type.code；去除裸 fontSize / fontWeight / fontFamily。
- `tests/ui-rollout-b109.test.mjs` 增精灵任务 guard；build29136、UNIT242/102、gates21。未动导演台 / SpritePlayer；B-109 active。

## 5.41.64

**B-109 音频任务：轮次卡片、操作按钮与上下文弹窗迁移。**

- `AudioTaskView` 旧 `variant` 全清：能力详情 / 查看上下文 → quiet sm；确认这版 → primary md（confirmed 后 quiet，保持 disabled）；导出音频 / 交付 → quiet md；round 上下文弹窗关闭 → primary md。
- 轮次的展开 / 收起从 Btn mini → `DisclosureButton`（aria-expanded + caret）。
- `S.hint`→`S.type.hint` 全量；轮次标题 → bodyStrong + fontCode；音频名 / 空态标题 → bodyStrong；上下文标题 → cardTitle；弹窗内参考音频 / 音频说明 / 能力与参数 → sectionTitle；编号/sha/路径 → type.code；pre 块 → type.code + 16px 行高。
- `tests/ui-rollout-b109.test.mjs` 增音频任务 guard；build29134、UNIT241/102、gates21。未动精灵任务 / 导演台；B-109 active。

## 5.41.63

**B-109 资产库第二段：资产详情弹窗的角色与动作迁移。**

- `AssetDetail` 旧 `variant` 全清：确认资产 / 弃用资产 / 恢复为草稿 / 复制引用 → quiet md；保存 → primary md；精灵「用这个精灵新建任务…」→ primary md；导出能力 / 追加版本 → quiet sm；弃用确认取消 → quiet md，确认弃用 → primary md。
- 文本角色：资产 ID → pageTitle + fontCode，section 标题 → sectionTitle，字段标签 → label，别名 → body，说明/版本信息 → type.hint，StatusBadge → type.label；弃用确认正文→body；消息→body。
- 输入池引用的「打开任务」整行从 `Btn variant:'bare'` → `EntryLink`（箭头 link + chevron，aria-label 保留），不再用普通动作冒充入口。
- `tests/ui-rollout-b109.test.mjs` 增 AssetDetail guard；build29135、UNIT240/102、gates21。B-109 active；资产详情是资产库第二批。

## 5.41.62

**B-109 资产库第一段：筛选角色 + 动作按钮 + 行文字层级。**

- `AssetLibrary` 状态筛选：`Btn variant:mini selected` → `TabStrip`（`aria-label=资产状态`，全部/草稿/已确认含计数，保留 `asset-status-*` probe）。
- 资产类型筛选：`Btn selected` ×5 → `RadioGroup`（`ariaLabel=资产类型`，全部类型/图片/精灵/音频/视频，值集合不变，`asset-type-*` probe）；未使用/未命名 → `Checkbox` 受控 `checked/onChange`（`asset-unused`/`asset-unnamed`）。
- 刷新 / 回收站 / 导入资产 / 导入音频 / 导入精灵 / 查看 / 恢复为草稿 / 加入输入池 → quiet sm；`S.hint`→`S.type.hint`，回收站标题→bodyStrong，名称行→type.body + type.code；`variant` 全清。
- `tests/ui-rollout-b109.test.mjs` 增资产库筛选角色 guard；build29137、UNIT239/102、gates21。未动资产详情、音频/精灵/导演台；B-109 active。

## 5.41.61

**B-109 补漏：异步任务块 + 队列/批量计划弹窗的按钮与层级。**

- 用户截图指出「异步任务（0）」未对应新规范。异步任务头部（TaskJobs）仍是 `variant:'mini'` 按钮 + 旧 fontSm heading；现在 title→sectionTitle，队列面板 / 批量计划…→quiet sm，任务 ID type.code，hint→type.hint，未知 kind fallback→「作业」。
- JobQueue 的取消 / 重试→quiet sm，id/task 标识→type.code，hint→type.hint；TaskBatchDialog：关闭/生成计划→quiet md，加入队列→primary md，全选/清空→quiet sm，标题/文案→bodyStrong/hint；旧 variant 全清。
- `tests/ui-rollout-b109.test.mjs` 增异步任务 guard（TaskJobs / JobQueue / TaskBatchDialog 无旧 variant / S.hint）；build29136、UNIT238/102、gates21、CI11、prepack。
- 无 API/数据改动；资产库 / 音频 / 精灵 / 导演台仍未迁，B-109 active。

## 5.41.60

**B-109 补漏：工作区能力块 —— DisclosureButton + 中文能力说明。**

- 用户截图指出「工作区能力（11）」未按新规范迁移。它的标题原先是手搓 `<div role=button tabIndex=0>` + 手写 Icon，行说明仍有 `layer` 英文类型。
- header 改 `DisclosureButton`（真实 button、aria-expanded、caret，data-probe caps-toggle 保留）；标题 → `S.type.sectionTitle`，数量 → type.hint。
- 行名 → `S.type.code`，描述 → `type.hint`；输入类型 layer→「图层」、image→「图片」（未知值 fallback）。内置/注册中文保持。
- `tests/ui-rollout-b109.test.mjs` 补 caps guard；build29135、UNIT237/102、gates21。
- 无数据/API 改变；资产库、音频、精灵、导演台等其余画面仍未迁。B-109 active。

## 5.41.59

**B-109 去重：轮次收起只留头部入口。**

- 用户指出 ReviewView 底部「收起」与右上轮次标题的「收起」语义重复。普通展开态它确实能收起；但在对比态 TaskDetail 给左右 ReviewView 的 `onClose` 是空函数，会变成真正无效按钮。
- 删除 ReviewView 的底部 `props.onClose` 关闭按钮和 TaskDetail 三处 ReviewView `onClose` 传参（含两个 compare no-op）；轮次只由头部的展开/收起切换。
- `HistoryCardHeader` 的展开/收起从 `span + Icon` 改 `DisclosureButton`（aria-expanded + caret，`history-toggle-<resultId>` probe）；整行仍可点击，按钮事件 stopPropagation 防双触发。
- `tests/ui-rollout-b109.test.mjs` 增「收起入口唯一」guard（ReviewView 无 onClose/key close；HistoryCardHeader 用 DisclosureButton；TaskDetail 无 `onClose: () => {}`）。build29154、UNIT236/102、gates21。

## 5.41.58

**B-109：评审 / 导出 / 交付子面板的操作按钮迁移。**

- `ReviewView`：眼睛按钮 → tone icon md + selected（用 Btn 的 `aria-pressed`，去掉手写 `S.eye`）；编辑/再生成/回退/更新/移出/提交全部/显示全部/隐藏全部 → quiet sm；保留 → quiet sm + selected（原 `keepOn`）；原始确认 → primary md / 其余 quiet sm；关闭 → quiet md；旧 `S.hint` → `S.type.hint`，图层栈标题 → `bodyStrong` + truncation。
- `PreviewToolbar`：图层栈按钮从 `Btn variant:'ghost'` 改为 `DisclosureButton`（open → aria-expanded，自动 caret），保留 `S.stackBtn` 浮层观感。
- `ExportSection`：导出按钮改用 tone primary/quiet + size md/sm（按 primaryAction），不再手拼 `S.btn/S.btnPrimary`；`S.hint` → type.hint；空态旧「拆层」→「产出」。
- `DeliverSection`：交付按钮按 delivered/primaryAction 选 primary md 或 quiet sm；发布/复制交付说明/详情/文件夹 → quiet sm；`S.hint`→type.hint。`ExportDirControl` / `ExportHistoryPanel` 的导出目录按钮 → quiet sm，主确认 → primary md，hint→type.hint。
- `tests/ui-rollout-b109.test.mjs` 新增评审/导出/交付 guard；build29150、UNIT235/102、gates21。
- 未动：DeliverModal / PublishDialog 等次级弹窗、资产库、音频、精灵、导演台；B-109 active。

## 5.41.57

**B-109 下一小批：产出区层栈工具条 / 行操作的控件角色与层级。**

- `StackToolbar`：「查看」过滤按钮组（旧 `Btn mini selected`）→ `TabStrip`（全部 / 派生 / 拆层，aria tablist/tab）；检查 / 摆放… / 更多 / 菜单项 → quiet sm；标题 → `S.type.bodyStrong`，说明 → `S.type.hint`，菜单 → `S.surface.floating`。
- `TaskStackSection`：旧 `variant:'primary'` 合并选中 → tone primary md；标题 `层栈 · keeps` → `层栈 · 保留`；`S.hint` → `S.type.hint`。
- `LayerStackRows`：入库 / 定位 / 更多 / 引用 / 移出 → quiet sm；`S.hint` → `S.type.hint`（行选中仍由 checkbox，行本身不变）。
- `tests/ui-rollout-b109.test.mjs` 增层栈区 guard（无旧 variant、TabStrip、不再 selected filter）；build29140、UNIT234/102、gates21。
- 未动：ReviewView、导出/交付子面板、资产库、音频、精灵、导演台；B-109 active。

## 5.41.56

**B-109 修正：产出阶段与自定义阶段也走共享 StageSection。**

- 用户截图指出「产出」和「输入 / 确认 / 导出 / 交付」不在同一视觉级：`TaskDetail` 的 `layers` 分支仍调用旧 `stageRow`（旧 13/500 muted、无展开控件）；自定义阶段也还有旧 `stageRow`。
- `layers` 改用 `StageSection`：与其它阶段同级（sectionTitle 15/600），**默认展开**保留首屏直接看产出的体验；支持收起/重开；summary 显示「N 轮 · 保留 N 层」/「还没有产出」。
- 自定义非内置阶段改 `collapsibleStage`（同一 StageSection，默认关闭）；TaskDetail 不再调用旧 stageRow。
- `tests/ui-rollout-b109.test.mjs` 补 layersOpen/custom stage 断言；无功能/API 字段变化。

## 5.41.55

**B-109 第一批：清掉 UI 规范旧口径；共享 TaskHeader / StageSection + TaskDetail / InputPool 试点迁移。**

- 文档纠偏：`DESIGN.md` 去掉 `default/mini/ghost` 旧按钮类型与 `fontTitle16`，改说 tone/size + 当前角色；`patterns.md` 去掉 mini/default / 过滤按钮 selected / 13px 旧口径；`workbench.md` 状态矩阵改「全部/未归档/已归档」；`CONTROL-ROLES.md`、`README.md`、`deliver-detail.md` 同类句对齐；`BUTTON-STYLE.md` / `VISUAL-HIERARCHY.md` 记录 B-109 第一批范围。
- 共享 `TaskHeader`：标题 `S.type.pageTitle`，ID `S.type.code`，进度/归档 `S.type.hint`，容器 `S.surface.card`；next→tone primary md，让智能体接着做/调整画布→quiet sm。
- 共享 `StageSection`：阶段名 `S.type.sectionTitle`（保留 56px 名栏），摘要 `S.type.hint`，展开/收起→quiet sm。四条任务详情复用同一头/阶段，均受益。
- `TaskDetail` 主文件：旧 `variant` 全清（确认这版→quiet sm，不与头部 next 抢 primary；脚本段运行此段→primary md；复制指令/看结果/打开产物目录等→quiet sm）；旧 `S.hint` → `S.type.hint`。
- `InputPool` / `InputAssetPicker`：菜单/加入层栈/更多/添加资产/从文件导入→quiet sm；弹窗取消 quiet md、加入输入池 primary md；头部 → sectionTitle、行主名 bodyStrong、说明 hint、菜单 surface.floating；`role `→「角色 」。
- 新 `tests/ui-rollout-b109.test.mjs` 守旧 variant 不回潮与文档旧口径。build29125、UNIT 233/102、gates21、CI11、prepack 通过；docs/ui/rollout-inventory-2026-12-19.md 仍是 B-109 第0步快照。
- 本批未动：层栈/评审/导出/交付等任务详情子面板，资产库角色迁移，音频/精灵/导演台；B-109 保持 active。

## 5.41.54

**B-108 UI 文案中文统一（第一轮）：版本号 / 工作区 / 智能体 / 作业 / 当前重点。**

- 新 `docs/ui/COPY-LANGUAGE.md`：UI 主语言中文；明确例外（实际物理路径 / 文件名、稳定编号、标准单位格式协议、Git 专有词、代码命令标识）。术语：`revision` → **版本号**（不是 Git commit）、`workspace`→工作区、`agent`→智能体、`job`→作业、`task id`→任务编号、`NOW/WAITING/BACKLOG/DONE`→当前重点/等待中/待办/已完成、`digest`→确认摘要、`sha256`→校验值。
- 元信息：`版本号 954 · Git 已启用 · 由智能体切换`（git on/off → Git 已启用/未启用）；Dashboard 项目看板摘要 tooltip / 弹窗标题/说明/bucket 全部中文化（`工作区级`、`当前重点 · n / 1`、`已完成需要完成时间和完成依据`），只保留 data-probe 内部 key 为 NOW/WAITING 等。
- 搜索 placeholder/提示：`任务编号 / 标题（多个关键词用空格分隔，需全部匹配）`，并修正提示里旧称「进行中」→「未归档」。批量对话框：job→作业、dry-run→试运行、ready→可入队、seed→随机种子、prompt→提示词、长边→长边（像素）。通用空态/提示：noTasks/无输入池/环境/流程/作业/资产库/资产详情/输入选择/新任务/Derive/AudioTask 的说明句去除 agent 指令名、digest、sha、clean、kept 等混排；`i18n` 的 alpha→透明度、sec→秒、noSession→会话标识。
- 同步 docs README/CHECKLIST/DESIGN/TASK-LIST-BASELINE/workbench；新 `tests/copy-language.test.mjs` 守任务列表/看板/检索/批量对话框禁止旧混排。**231 cases/101 files、21 gates、11 CI、prepack**；build29120、render52、arch128、Panel795。
- 保留：物理路径、任务/资产编号、标准单位与格式（fps/px/KB/JSON/WAV/MP4/SHA-256）、Git 常用词；高级参数说明中的原始字段名（如 startFrame 等）视为技术标识。

## 5.41.53

**B-107 字段类控件视觉规范：Field/Select ≠ 动作按钮（docs-only）。**

- 用户确认：按钮都无框、但下拉框仍浅灰边框是否不一致。结论：不是不一致，字段与动作是两套视觉角色。Add `docs/ui/FIELD-STYLE.md`：Field/Select 保留 `S.borderWidth + S.line2` 边框、`S.card` 背景、`S.radiusSm`、`S.fieldH`≈30（非 Btn 24/28）、字体 S.fontMd/weightRegular、Field padding 0 10px；hover/open 边框 S.line3，keyboard focus focus ring；自定义 Select 触发 DOM 是 button（aria-haspopup=listbox）但视觉仍属字段，不能套 `.dshas-btn--quiet` 去框/压扁。
- CONTROL-ROLES 角色表新增“输入/选择字段”，硬规则 10：字段保留边界；DESIGN/CHECKLIST/README/SELECT-LONG-OPTIONS 交叉引用。无 UI 代码改动。
- 230 cases/100 files、21 gates、11 CI、prepack；build29119、render52、arch128。

## 5.41.52

**B-106 TabStrip 下划线脱离布局（绝对定位装饰线），取代 B-105 padding 补偿。**

- 用户提出更通用的方案：下划线相对 item 绝对定位，不占容器位置。已撤 B-105 的 `margin-bottom:-1px` / `padding:2px 8px 0` / `border-bottom:2px` 补偿。
- `.dshas-tabstrip` 去 border-bottom，改 `position:relative; box-shadow: inset 0 -1px 0 line2` 画灰底线（不占高度）；`.dshas-tabstrip__item` 回到 `height:24px; padding:0 8px; border:none; position:relative; display:inline-flex; align-items:center; justify-content:center`，文字中心自然 12px。selected item `z-index:1` + `::after {content:''; position:absolute; left:0;right:0;bottom:0;height:2px;background:state-business-primary;pointer-events:none}` 画蓝线并压在灰线之上。CSS-only，不改 DOM/aria；其它 TabStrip 同样受益。
- 新 tests/tabstrip-underline-style.test.mjs 静态守住：strip 无 border-bottom/有 inset shadow；item relative/padding0 8px/无负 margin/無 border-bottom；selected::after absolute 2px。**230 cases/100 files、21 gates、11 CI、prepack**；build29119。
- docs TASK-LIST-BASELINE / BUTTON-STYLE 改为“装饰线不参与 layout”通用规则，记录 B-105 的补偿已撤。
- CUA 5.41.52：重载后放大确认 tab 文字与检索/批量选择/流程/资产库同一字带，蓝下划线在激活项底部、灰底线仍在；UIA 切到「全部 39」选中态/下划线跟随后再切回「未归档 29」正常；测试后未改任务数据。

## 5.41.51

**B-105 筛选行控件文字垂直对齐（TabStrip 底线补偿）。**

- 截图量测：三枚 tab 字形带比检索/批量选择/流程高 1px；根因 TabStrip item 是 24px 高且 border-bottom:2px 占内容区，文本中心被抬到 11px（其余 24px 控件为 12px）。仅给 `S.actions align-items:center` 无法解决，文字在各自盒内的光学中线不同。
- `.dshas-tabstrip__item` 改 `display:inline-flex; align-items:center; justify-content:center; padding:2px 8px 0`（原 0 8px），补偿 border-bottom 吃掉的 1px；tablist 下划线结构不变，所有 TabStrip（不只任务列表）受益。
- CUA 5.41.51 重载后截图放大：tab / 检索 / 批量选择 / 流程 / 资产库 的文字 y-band 齐到同一行（个别字形 natural 1px 差）；无换行无布局变化。**229 cases/99 files、21 gates、11 CI、prepack**；build28801。

## 5.41.50

**B-104 Tip overflowOnly：长选项/触发区只有真实截断才显示 tooltip。**

- 修正 B-103：Select 的 Tip 一律弹，即使整行放得下。`Tip` 新增 `overflowOnly`：React.useEffect 量所有 `[data-tip-line]` 行 `scrollWidth > clientWidth+1` 或 `scrollHeight > clientHeight+1`（无标记时量 root），resize 重测；只有溢出才把 text 交给 show/bubble，放得下完全不弹（focusable:false 加不增 Tab）。
- Select trigger / option label+description 的文本 span 加 `data-tip-line='1'` 并传 `overflowOnly:true`；name 行放得下、path 行被截断→仍显示完整 `label\npath`；两行都放得下→不弹。
- 新 tests/tip-overflow-gating.test.mjs：模拟 overflow 行→hover 出 role=tooltip；等宽放得下→不弹。**229 cases/99 files、21 gates、11 CI、prepack**；build28801、render52、arch128、Panel794。
- CUA 5.41.50：重载→打开工作区下拉，360宽下可见选项 path 都完整展示（无省略号）；hover `audio-2b-verify` 不再出现 tooltip（树无 tooltip 节点/无重复 label）；Esc 关闭菜单，任务列表仍为 未归档29，未改数据。截断才弹由新增 unit 覆盖。

## 5.41.49

**B-103 工作区下拉长选项：两行名称/路径 + 独立弹层宽度 + 主题化 tooltip。**

- 根因：Select 弹层 `left:0;right:0` 与触发区同宽；工作区 options 是 `name · path` 一行超长 → 全被 ellipsis 且无 tooltip。现 options 改 `{value,label:entry.name,description:entry.path}`；Select 有 description 时两行（name 主文本 + path `S.type.hint` 次文本，minHeight28/高auto，padding5x8），无 description 仍 28px 单行。
- Select 新 props `popupMinWidth`/`popupMaxWidth`：长选项弹层 `left:0;right:auto;width:max-content;minWidth;maxWidth`，有 description 时 maxHeight360（默认仍 240、同宽短枚举不动）；Panel 工作区传 360/520，触发区仍紧凑 maxWidth220。
- tooltip 用既有主题化 `Tip`（不是 native title）：`Tip` 增 `style`/`childStyle` 和 `focusable:false` 支持，空 text 不弹泡；option hover 的 text 为 `label\npath`（或 option.title）；触发区当前项也可看全 label/description，同时不增加 Tab 停靠点。`fullTitle` fallback covers label+description.
- 新 docs/ui/SELECT-LONG-OPTIONS.md + README/CONTROL-ROLES 规则 9；新 tests/select-long-options.test.mjs（两行、Tip text、宽度、短下拉默认）。**228 cases/98 files、21 gates、11 CI、prepack**；build28781、render52、arch128、Panel794。
- CUA 5.41.49：重载→点「最近工作区…」→弹层明显宽于触发区、7 个 workspace 选项两行显示 `name` + path（不再全是 `workspace-m...`）；悬停 `audio-2b-verify` 出现 themed tooltip，显示完整 `audio-2b-verify` + `D:\item\dsh-plugins\layer-studio\.dev\audio-2b-verify\ws`；Esc 关闭菜单，未切换工作区/未改数据。

## 5.41.48

**B-102 检索 + 批量组合：TaskBulkBar 嵌入检索面板 footer；筛选变更清空已选给 feedback。**

- 取消“互斥”假设：检索与批量可同时存在。`TaskSearchPanel` 增 `footer` 槽：面板展开且批量模式开启时，把同一个 `TaskBulkBar` 渲染在面板 footer（内部分隔线 S.line2 + paddingTop；embedded 版无第二套蓝底/边框、无 marginBottom、加 `批量处理` label）。检索面板收起时 BulkBar 仍独立贴在 filterBar 下方，不随面板隐藏；顶部 `批量选择` 永远保留。
- Panel 计算同一 `bulkBar` 实例按 `searchOpen` 放 footer 或独立位置（embedded: searchOpen）。搜索打开/收起不清选择（非 filterKey），`全选当前结果` 仍以 visibleTasks 为准。
- 筛选清空已选不再静默：filterKey useRef/effect 比较；selectedCount>0 改 tab/关键词/kind/progress 时 `bulkNotice='筛选条件已变化，已清空之前已选的 N 项'`（TaskBulkBar notice role=status），选0项不提示。点选/全选/取消选择/批量执行/session reset 清 notice；TaskBulkBar 有 notice 时清旧 result。
- 新 tests/task-bulk-footer.test.mjs：footer slot 注入/缺失、embedded 无 border/background + 批量处理 label + notice、standalone 保留蓝条。**227 cases/97 files、21 gates、11 CI、prepack**；build28760、render52、arch128、client 最大 Panel 794。
- 新 docs：TASK-BULK-ACTIONS 检索+批量章节；TASK-LIST-BASELINE/workbench 同步。
- CUA 5.41.48：重载→开检索→批量选择，截图为**同一白卡**：检索条件 + 内部分隔线 + `批量处理` footer（无第二蓝框）；勾 t-003 后嵌入栏显示已选1/当前29；选进度=已交付后变当前24并显示 notice `筛选条件已变化，已清空之前已选的 1 项`；收起检索面板后 BulkBar 独立保留当前24/notice；重新勾选后 notice清除；取消选择→开检索→清空条件→收起，恢复默认。未改任务数据。

## 5.41.47

**B-101 TaskCard 选中态归整行容器（去掉内层 Btn 的第二套边框/背景）。**

- 根因：B-96 为了让主打开区可点击勾选而复用了 `Btn selected: marked`，触发 `.dshas-btn[aria-pressed]` 的 ghost 选中底色/边框，与外层 row 的选中边框叠加成“双层容器”。违反 CONTROL-ROLES 的“状态归容器、内部控件不自画”。
- 修：`TaskCard` 外层 row 统一拥有 selected：`background: marked ? S.state.selected : hovered ? S.state.hover : S.surface.card.background` + `borderColor: marked ? S.state.selectedBorder : S.line2`；内部主打开 `Btn` 删除 `selected`（不再 aria-pressed/不绘 ghost 选中框），加 `dshas-task-open` class + CSS 禁掉 ghost hover/active 底色；行 hover 改由 row 的 onMouseEnter/Leave 负责整行底色。Checkbox 仍表示多选勾选，主区点击仍切换选择。
- `CONTROL-ROLES.md` 加硬规则 8：复合行选中/悬停归整行容器，内部 Btn 不得 selected；角色表旧 `variant` 描述更新为 tone/size；`TASK-BULK-ACTIONS.md` 同步。tests/task-card-state-style 断言 row background/边框、内部 Btn 不带 selected、className 有 dshas-task-open。**226 cases/96 files、21 gates、11 CI、prepack**；build28732、render52、arch128。
- CUA 5.41.47：重载→批量选择→勾选 t-003（已选 1 / 当前 29）放大确认选中灰底从 Checkbox gutter 一直铺到整行右边、只有外 row 一层边框，内部 Btn 不再有第二套灰底/圆边框；取消选择后恢复默认整行，无残留。

## 5.41.46

**B-100 TaskCard 状态切换样式残留修复（取消全选黑框 / 退出批量后贴边）。**

- 根因：`borderColor` 只在 marked=true 分支显式写 → React 在取消选中时清掉该 longhand，border shorthand 的 color 退回 currentColor 变黑；`paddingLeft:4` 只在 selectMode 分支写 → 退出时清掉 longhand，shorthand 的 left 不补回变贴边。
- 修：`TaskCard` 两分支都显式 `borderColor: marked ? S.state.selectedBorder : S.line2`；head style 两分支都写完整 `padding: selectMode ? '12px 14px 12px 4px' : S.taskHead.padding`，不再条件删 key。
- 新 tests/task-card-state-style.test.mjs 覆盖 normal / bulk selected / bulk empty / 再回到 normal 四态，断言 borderColor 和 padding 都有值且正确。226 cases/96 files、21 gates、11 CI、prepack；render52、arch128、build28728。
- CUA 5.41.46：重载→批量选择→全选29→取消全选，边框回到浅 `line2` 不再变黑；取消选择退出后 left padding 恢复（文本离边框 14px，与 fresh default 截图一致）；再次进入/取消选择正常，无数据修改。

## 5.41.45

**B-99 按钮对比度修正：quiet 默认降为次文本色，动作组竖线升级为 line2。**

- CSS `.dshas-btn--quiet` 默认 color 从 label-primary 改 `label-tertiary`（`S.muted`）；hover 文字升 `label-primary`，selected 仍交互强调蓝/浅底；icon 继承 currentColor 同步变轻。任务列表 page header/text 与 bulk 等所有 quiet 按钮统一。
- Panel `entry-sep`（批量选择｜流程资产库）宽度1 → 高度16，背景 `S.line`→`S.line2`；明确结构分隔线比普通浅边框更强，不再消失。
- BUTTON-STYLE.md 更新 tone 表/hover/结构分隔线规则（S.line2,16）。225 cases/95 files、21 gates、11 CI、prepack；render52、arch128、build28724（CSS recolor 行数不变）。
- CUA 5.41.45 重载截图：任务列表页头/批量选择 quiet 默认为次文本色，check-square 图标跟随变轻；入口分隔线变为可见的 16px line2；primary 新建任务与蓝色 EntryLink 层级保持。

## 5.41.44

**B-98 任务列表 UI 收口修补：项目看板默认文案去调试味 + 批量选择归入右侧动作组。**

- ProjectBoard 单行摘要：去掉默认显示的 `rN` revision（移入容器 title 和弹窗说明）；NOW 空态从重复的 `NOW：NOW 为空` 改为 `尚未设置当前重点`；有 NOW 时用 `当前重点：<text> · <taskId>`。等待/待办/完成计数只显示非零项。不改数据，不改看板弹窗结构。
- `批量选择` 从筛选条件后移到筛选条右侧动作组（`spacer` 后、入口分隔线前），加 `Icon check-square`（既有 Icon 新 path，S.icon.sm 14）与 title；仍用 Btn tone quiet/size sm（selected 时浅强调底），不画线框、不与状态 tab/检索挤在一起。`Icon` 规范名补 more / check-square。
- 同步 TASK-LIST-BASELINE / workbench / ICON-RULES。225 cases/95 files、21 gates、11 CI、prepack；render52、arch128、build28724。

## 5.41.43

**B-97 按钮视觉语法（tone/size 拆分）+ 任务列表按钮去线框试点。**

- 新 `docs/ui/BUTTON-STYLE.md`：tone=`primary`（唯一实心）/`quiet`（默认无框工具栏/行内动作）/`icon`/`danger`；size=`md`(controlH≈28)/`sm`(新 S.controlHSm 24)；不再用 20px mini 线框。selected=浅强调底+强调文字（border transparent）；hover/active/focus/disabled 规则；旧 variant 仅兼容。
- `Btn` 新 props `tone` / `size`（destructure 不外泄）；新 tone 映射 class `dshas-btn--quiet` 等，新 `quiet` CSS 无边框、hover 浅底、`aria-pressed` 浅强调；`danger` CSS；新增 `S.controlHSm=24px`。旧 `variant` 和 legacy `mini` 20px 仍兼容不变（其它页后续迁移）。
- 任务列表试点：Panel 新建 primary md；体检/设置/刷新 quiet sm 统一；切换目录/新建接管/提交全部/批量选择/返回任务列表 quiet sm；TaskBulkBar 归档/恢复/取消 quiet sm，确认弹窗取消 quiet md、确认 primary md；TaskSearchPanel 清空/收起 quiet sm；TaskCard 更多 tone icon md（24），任务操作弹窗关闭 quiet md、归档/恢复 primary md；ProjectBoard 打开任务 quiet sm、弹窗关闭 quiet md。
- 新 tests/button-style.test.mjs（quiet sm height24、primary md、danger、无 tone/size 泄露、legacy mini 兼容）。**225 cases /95 files、21 gates、11 CI、prepack**；render52、arch128、client build28715行。

## 5.41.42

**B-96 任务列表批量选择 v0：批量归档 / 恢复（服务端一次写清单 + 逐项回执）。**

- 筛选条加 `批量选择` 按钮（Btn selected 仅作模式开关）→ 选择模式：每行左侧既有自绘 `Checkbox`，点击主打开区改为勾选/取消，隐藏该行流程 EntryLink 与更多 icon，选中行边框高亮；新增 `TaskBulkBar`：全选当前结果 Checkbox（支持 indeterminate 半选）/已选 N / 当前 M / 批量归档 n / 批量恢复 n / 取消选择 / 结果提示。
- 选择范围只限当前 tab + 筛选 + 检索后的可见 tasks；改动 tab/检索/清除筛选 → 清空已选；换 session 退出批量模式并清空；poll 数据后剔除已不存在的 id。`TaskBulkBar` 内部有批量确认弹窗（归档/恢复各自确认、说明不确认导出交付不删除），确认后调 `taskarchive` 的批量分支 `{session,taskIds,archived}`。
- 后端新 `setTasksArchived()`（domain tasks.js）：一次 readManifest + 一次 writeManifest + route 一次 commitWorkspace；逐项回执 `{taskId,ok,unchanged?,archived,error?}`；重复 id 去重、缺失项部分失败不阻断其它有效项、已处于目标状态幂等跳过；最多100项；归档案只改 archivedAt/By/Reason/updatedAt；旧单任务 `taskarchive` 路径保留。`Checkbox` 补 indeterminate（aria-checked=mixed + 横杠）与 aria-label。
- 新 `docs/ui/TASK-BULK-ACTIONS.md`（v0 范围/交互/接口/边界）+ README/workbench 链接。新 tests task-bulk-archive（一次写清单/幂等/缺失/校验）与 checkbox-indeterminate。**224 cases /94 files、21 gates、11 CI、prepack**；render51→52、arch127→128、client build28706行、client files76、tool58/route55 不变。
- CUA 5.41.42：重载后点 `批量选择` → BulkBar（全选当前结果/已选0/当前29/批量归档/批量恢复/取消选择）与每行 Checkbox（UIA `CheckBox`）正常；勾选 t-003 → `已选 1 / 当前29`，批量归档1 启用，确认弹窗显示 `批量归档 1 个任务？` + 归档说明；Esc 取消后选中保留，`取消选择` 退出模式恢复默认列表。未确认执行、未归档任何真实任务，工作区保持干净。

## 5.41.41

**B-95 任务列表参考页（golden page）收口：全页 UI 评审后的结构/语义调整。**

- 新增 `docs/ui/TASK-LIST-BASELINE.md`：任务列表最终骨架、状态矩阵、验收；同步 UI README/DESIGN/workbench。
- Header：`新建任务…`（页面唯一 primary）并入 panel header 同行，删除独立 newBar 行；环境状态 badge 改只读 `role=status`（不再假可点，明细走「体检」）；工作区名只显示一次路径、完整路径进 title；成功消息留在 meta 行。
- 筛选 tab 改为 `全部 N / 未归档 N / 已归档 N`（旧“进行中”=未归档，语义与检索的“进度”拆开）；tab 带计数。
- 项目看板默认收成一行摘要：标题/revision/ NOW 摘要（省略+title）/等待·待办·完成计数/`展开四格›` EntryLink；旧第二行 NOW 全文只在弹窗。
- TaskCard 重构：主打开区（ID/标题/进度/装饰圆点，圆点 `aria-hidden`）与「流程」EntryLink、更多 icon button 并列，不再有嵌套可点击；移除每行常驻「归档」；更多 icon（aria-haspopup dialog）→ compact 任务操作弹窗：说明 + 归档/恢复任务。Block 保留归档原因行。
- `tokens.js` 增 `COLOR_ROLES`→`S.color`：`action.fill`（主操作填充）≠ `interactive.accent`（链接/选中蓝色）；TabStrip 选中下划线/焦点改 state-business-primary（交互强调）；检索命中激活计数用 `S.color.interactive.accent`。同步 VISUAL-HIERARCHY 颜色表。
- **222 cases/92 files、21 gates、11 CI、prepack**；render51、arch127、build28571。
- CUA 5.41.41：重载后 tab 为 全部39/未归档29/已归档10；新建任务在 header；ProjectBoard 单行；行末「流程」与「更多操作 t-003」可访问（后者 aria-haspopup=dialog，UIA ExpandCollapse 打开「任务操作 · t-003」弹窗，有归档说明与归档任务按钮；Esc 关闭未归档）。工作区路径不再重复，环境徽标为只读 status。

## 5.41.40

**B-94 任务列表 UI 评审修订：页标题层级偏小，改 TYPE_ROLES scale 并加“层级不倒挂”硬规则。**

- 评审发现：`pageTitle 16/600` vs 列表主标题 `cardTitle 14/500` 只差2px，密集中文里列表标题更抢眼 → 感知上标题栏比列表文字小；`sectionTitle 14/600` 又与 cardTitle 同号只差字重。新增 `docs/ui/task-list-review-2026-12-18.md` 记录。
- 调整 `tokens.js` TYPE_ROLES：`pageTitle` 16→**20**（fontXl，/600/lhTight），`sectionTitle` 14→**15**（fontLg，/600/lhTight）。最终阶梯 pageTitle20 > sectionTitle15 > cardTitle14 ≥ body13 > hint12 > micro11；pageTitle/body≈1.54。不改布局密度/字重/阴影/控件。
- VISUAL-HIERARCHY.md 新增“层级递进（B-94 修订）”硬规则：字号阶梯11/12/13/14/15/20，不允许倒挂或页面标题与列表近似同号；视觉权重=字号+字重+对比+留白；同步 CHECKLIST 和 review README。
- `tests/visual-hierarchy.test.mjs` 增字号顺序/比例断言。222 cases/92 files、21 gates、11 CI、prepack；render51、arch127、build28546。

## 5.41.39

**B-93 图标规约 + 容器解剖规约 + 任务列表试点。**

- 新增 `docs/ui/ICON-RULES.md`：语义图标统一走 `Icon` 内联 SVG（16 格、currentColor、圆头线帽/连接）；尺寸只用 `S.icon.xs/sm/md/lg` = 12/14/16/20，与同字号约 0.9–1.25 倍；标签与文字/控件配比；图标按钮热区 ≥24×24；gap4 居中；strokeWidth 由 Icon 按尺寸自动取（2/1.8/1.7/1.5）；禁止 emoji/字形/图片/icon font；规范名 chevron-down/right/up/left 等。
- 新增 `docs/ui/CONTAINER-ANATOMY.md`：header=容器身份+容器级动作，body=内容（唯一滚动区，空态/loading 留 body），footer=收尾动作；不是每个容器都硬套三层；筛选面板内部是 groupHeader 不造 header chrome；简单 TaskCard body-only。新增 `S.container.header/body/footer/groupHeader`。
- `tokens.js` 增 `ICON_SIZES`→`S.icon`、`CONTAINER_ROLES`→`S.container`；`Icon` default `currentColor`、按尺寸自动 stroke、补 chevron-* / arrow-left / search / warning / info；全客户端 14 处 Icon 调用的 12/13/14/15 裸尺寸与 strokeWidth 覆盖统一到 S.icon.xs/sm/md；`DisclosureButton` 的 ▾ / `EntryLink` 的 › 改为 Icon chevron；Modal close 图标用 S.icon.md；Panel header 用 `S.container.header`；检索面板标题行用 `S.container.groupHeader`。布局/功能不变。
- 新 `tests/icon-rules.test.mjs`；visual-hierarchy test 增 icon/container 断言；**222 cases /92 files、21 gates、11 CI、prepack**；render51、arch127、build28546行。

## 5.41.38

**B-92 文本与表面层级规约 + 任务列表试点（语义 typography / surface / state tokens）。**

- 新强制文档 `docs/ui/VISUAL-HIERARCHY.md`：`S.type.*` 文本层级（pageTitle 16/600、sectionTitle 14/600、cardTitle 14/500、body 13/400/lh1.55、bodyStrong 13/500、hint 12/400 muted、label 12/500、micro 11/500/0.02em、code fontCode12）；字体家族/字重/字距/行高/颜色角色一起定；`S.surface.*`（canvas/section/card/cardSelected/floating/modal/overlay）；`S.state.*`（hover/active/selected/focus/ok/warn/danger）；规定 flat card 默认无阴影、hover 不跳布局、selected 非颜色指示。同步 DESIGN/CHECKLIST/workbench/README。
- `tokens.js` 新增语义 `TYPE_ROLES` / `SURFACE_ROLES` / `STATE_ROLES` 并挂到 `makeStyles()` 的 `S.type/surface/state`，不改旧 token 的 legacy alias（其它页面先不迁移）。`controls.RadioGroup` 可见标签改用 `S.type.label`。
- 任务列表试点：Panel 页标题→type.pageTitle；TaskCard→type.cardTitle/code/hint/micro + surface.card/state.selectedBorder；TaskSearchPanel→surface.card、type.sectionTitle/hint/label；布局/宽高/交互逻辑不变。
- 新 `tests/visual-hierarchy.test.mjs`：9 个 type role 都有 family/size/weight/lineHeight/letterSpacing/color；阴影只给 floating/modal，card/cardSelected 无阴影；state alias 校验。221 cases/91 files、21 gates、11 CI、prepack；render51、arch127、build28526行。

## 5.41.37

**B-91 控件角色约束落地 + 任务列表试点改造（动作就是动作，tab/radio/disclosure/入口各有其形）。**

- 新增强制设计约束 `docs/ui/CONTROL-ROLES.md`：动作=Btn、视图切换=TabStrip(tablist/tab)、互斥筛选=RadioGroup(radiogroup/radio)、多选=既有自绘 Checkbox、展开=DisclosureButton(aria-expanded)、入口=EntryLink(箭头 link 外观/aria-haspopup)；同步 DESIGN、CHECKLIST、workbench、UI README。硬规则：Btn selected 不再冒充 tab/radio/checkbox/入口；新角色先登记。
- `controls.js` 新原语：`TabStrip`（下划线 selected、aria-selected、左右箭头）、`RadioGroup`（圆点、aria-checked、roving tabIndex、箭头循环）、`DisclosureButton`（aria-expanded + 可旋转 ▾）、`EntryLink`（accent 文本+›，hover 下划线、disabled 不可聚焦）。`20-components.css` 加 token 化样式；`theme-lint` 的 raw-button 例外从全局计数改为**只允许统一控件文件 controls.js**，避免其它 view 再裸写 button。
- 任务列表试点：`Panel` 状态 全部/进行中/已归档 改 `TabStrip`；检索按钮改 `DisclosureButton`（aria-controls）；`TaskSearchPanel` 类型/进度改 `RadioGroup`；`FlowBoard` / `AssetLibrary` 的入口触发改 `EntryLink`；清空条件/收起仍是 Btn。功能、过滤逻辑、数据流不变。
- 新 `tests/control-roles.test.mjs`（tab/radio ARIA、箭头切换、disclosure、entry）；220 cases/90 files、21 gates、11 CI、prepack；render-probe47→51、client build28502行、client files75、arch127。

## 5.41.36

**B-90 任务列表检索面板（纯客户端即时过滤）。**

- 新 `client/src/views/TaskSearchPanel.js`：「检索」内联面板（不遮挡列表）——关键词按任务 id/标题、空格分词 AND；类型（全部/场景/精灵/音频/图层）；进度（全部/未开始/进行中/待确认/已交付，按 task.progress.stateLabel/doneCount 桶）；显示「已启用 N 个条件」「命中 N / total 条」，可清空、收起。
- `Panel.js`：过滤条在三个状态 tab 后新增「检索」（显示已激活条件数）；`visibleTasks` 叠加状态 tab + 检索条件；`VirtualList.resetKey` 包含 query/kind/progress 防错位；空结果提示引导清空；打开任务返回后检索条件保留；切换 session 重置检索。搜索只过滤已加载 tasks，不新增任何请求/服务端加载。
- `lib/io/routes.js`（`taskSummary` 返回）补 `deliverableKind: task.deliverableKind || 'layer-stack'`，供类型筛选；未增加 payload 大小量级。
- 新 `tests/task-search.test.mjs`：id/标题大小写与 AND 词、三轴过滤、progress 四桶、活跃条件计数；app internals + render-probe 47。**219 cases /89 files、21 gates、11 CI、prepack**；architecture 126→127 files、client75 files、build28403行。

## 5.41.35

**B-89 P0 性能优化：workspace 轮询不再为每个 scene 引用重读 4.6MB manifest / 逐出快照。**

- `scene-deliverable.js` 的 `findAssetVersion` 不再调 `getAsset()`（它会为 `usedBy` 每次重读 4.6MB `workspace.json`）；改为直接 `readAssetIndex()` 查 asset+versions。引用解析只需要的字段本来就不含 `usedBy`，确认/导出语义不变。
- scene snapshot cache 上限 8→64：此前 16 个 scene 任务每轮按序轮询会刚好把上一轮全部逐出（0 命中），每个任务每 5s 都重算 snapshot；16 个 snapshot 实测仅约 200KB，64 足够容纳整份任务列表并留余量。
- 微基准（本机 16 scene tasks）：t-023 冷态 363ms→92ms；16 scene `sceneDeliverableState` round0 3360ms→834ms；提升 cache 到 64 后 round1 696ms→**237ms**。新增 `tests/scene-cache.test.mjs`：16 个唯一 snapshot 全留缓存，第17次同输入命中；218 cases/88 files。
- 5.41.35 重载后清样实测（6 次完整 workspace 轮询）：server workspace **p50 2242.2ms→253.1ms（8.9×）**、**p95 3077.6ms→267.4ms（11.5×）**、max 267.4ms；client fetch p50 **2253.7ms→256.8ms**、p95 292.7ms；`tasksMs` **2184.8–3064.8ms→233.9–251.5ms**；readManifest 11.8–18.7ms、board 0.1ms 不变，payload 43078B 不变。UI CUA 重载后任务列表正常。

## 5.41.34

**B-88 性能观测底座（先量化后优化）：路由/客户端/workspace 分段的内存样本 + `perf_snapshot`。**

- 新 `lib/core/perf.js`：进程内 ring（600 条样本，不落盘）记录 `{source,kind,op,ms,bytes,ok,status,method,detail}`；聚合 count / p50 / p95 / max / avg / avgBytes / errors + slowest + workspace details。
- `lib/io/routes.js`：JSON 响应补 `Content-Length`；所有 route op（host 表内）计时、状态、bytes、method 记 `server/request`；errors 也记录并重抛。systemOps（如 clientlog）不采样本身避免自扰。
- `workspace` 路由成功路径另记 `detail`：readManifestMs / tasksMs（taskSummary 全部 39 tasks）/ boardMs / taskCount / taskBytes。
- 客户端 `api.workspace` 计 fetch+JSON.parse 耗时/bytes/http，经 `mark('perf:workspace', json)` 发 clientlog；`clientlog` 收到 `perf:` 前缀时解析进内存环（`client/fetch`）。
- `lib/tools/perf.js` → `perf_snapshot` 加入 `assetstudio_admin`（ADMIN 18→19，主工具面仍 58，隐藏）；可 `{windowMinutes?,top?,clear?}` 查看，只清内存样本不写工作区。返回文本包含各组合 p50/p95、最慢请求、最近 workspace 分段。
- 新 `tests/perf.test.mjs`：aggregation/percentile/bytes/errors/slowest/details/text/clear；217 cases /87 files、21 gates、11 CI、prepack；architecture 124→126 files；client build 28277 lines。
- 首次基线（5.41.34 重载后 25s 采样，24 条样本 / 8 个完整 workspace 轮询）：client fetch p50 **2253.7ms** / p95 **3099.6ms** / max **3099.6ms**；server workspace p50 **2242.2ms** / p95 **3077.6ms**；响应 avgBytes **43078B**（taskBytes 41056B）。workspace 分段：`readManifestMs` 11.8–18.5ms、`boardMs` 0.1ms，**`tasksMs` 2184.8–3064.8ms（约 99%）**。不是网络/JSON 大小导致的 2.4s，热点锁定在 Host 每次轮询对 39 个 task 调 `taskSummary`。

## 5.41.33

**B-86 code-quality 回归修补：坏 `flows.json` 不再拖垮 `task_status` / `task_get`。**

- 新增 `flowContextForTaskSafe()`；Flow 只是任务读面的辅助上下文，文件损坏时返回 `{flows:[],error}`，`task_get(card/work/full)` 带 `flowContextError` 并在文本提示 `⚠ Flow 上下文不可读（不影响任务本身）`，`task_status` 仍正常返回任务闭环 + 同一提示。直接 `flow_get` / `flows` route 仍明确报解析错误，避免静默吞掉流程数据问题。
- `tests/flows.test.mjs` 增补健壮性：同一 task 属多个 Flow、flow 节点 task 已缺失 → state `missing` 不崩、`flows.json` 损坏时 `listFlowViews` 报错但 `flowContextForTaskSafe` 与 `task_status.execute` 正常降级（`flowContextError` + 提示），恢复文件后正常。
- **216 cases /86 files、21 gates、11 CI、prepack 全过**；stable/dev 5.41.33；tool 58、render46、arch124、route55 不变。

## 5.41.32

**B-86：工作区制作流程 Flow v0（agent-first DAG / 产物 pin / 中途插任务）。** 5.41.32 为流程状态优先级修正（stale 早于重新确认、完成节点优先于 waiting）后的最终打包版本。

- 新 `.assetstudio/flows.json` + `lib/domain/flows.js`：workspace 级 Flow（`fl-0001`），节点直接用 `taskId`（无额外 nodeId），边 `fe-0001 {fromTaskId,toTaskId,artifact,fromDigest,pinnedAt...}`；DAG 环检测、同向重复边/自环拒绝。
- 节点状态每次读取派生（不写回任务）：`done / ready / waiting / stale / needs_pin / blocked / missing`；`confirmed` 来自 task_status 的 confirm check，`completed` 来自交付闭环。`fromDigest` 在 add_edge 时仅当上游已确认才 pin；未确认留空（waiting_source）；上游确认后 needs_pin，显式 `rebind_edge` 才绑定。摘要变更 → stale；不自动改任务、不自动重跑下游。
- 新工具（56→58）：`flow_get`（无 flowId 列表；有 flowId overview：NEXT/attention/节点/边；detail:"node"+taskId 给工作包含 taskStatus；detail:"edges"）；`flow_apply`（`create_flow/update_flow/add_node/remove_node/add_edge/remove_edge/rebind_edge/insert_between`，单批全成或全败、`expectedFlowRevision` 乐观锁，自动 commitWorkspace）。`insert_between` 将已有任务插进 A→B 自动改接 A→C→B 并保留 A 的 pin，C→B 待上游确认后 rebind。
- `task_status` / `task_get` 带 `flows` 轻量上下文（flowId/title/nodeState/stateReason/incoming/outgoing），从任务入口就知道上下游。`flowContextForTask`。
- UI 新 `FlowBoard`：工作区任务过滤条「流程」按钮 → 流程列表（done/total、ready/waiting/stale/needs_pin/blocked、NEXT）→ 流程表（拓扑序节点、状态原因、下一步；依赖边 pin 状态）；节点可点开真实任务。UI 只读（写走 flow_apply）；路由新只读 op `flows`（list/get）；write-scope `flow_apply` 写、`flows` 非写。
- 文档：skills/asset-studio/references/flows.md + SKILL 引用；README TOOLS 58；architecture 121→124 files、client 74 files、render-probe 45→46。
- 测试：新 `tests/flows.test.mjs` 1 case 覆盖创建/taskId 节点/add_edge（未确认 waiting_source→确认 needs_pin→rebind→ready）；源改 digest→等待→确认后 stale→rebind 恢复；insert_between 自动改线并重绑；防环、重复边、乐观锁 no-write、更新/移边/移节点不删任务、flowContextForTask、write-scope。**216 cases /86 files、21 gates、11 CI、prepack 全过**；stable/dev 5.41.32；CUA 实测流程 UI。

## 5.41.30

**B-85：导演台「舞台优先」布局：保顶层五段顺序，编排内部改为屏幕控台 → 时间轴 → 内容 Tabs，素材库入口移到编排头部。**

- 保留 `素材 → 编排 → 确认 → 导出 → 交付` 的 StageSection 顺序和默认只展开编排；`StageSection` 新增可选 `actions` 放头部工具（编排头部「导演台素材库」入口）
- `编排` 内部重排：先 `viewer` 网格（左侧舞台 + 播放/上下帧/大窗 + scrub + 时间轴；右侧选中 clip 检查器），再在下方渲染 `SceneContentTabs`；素材库不再压在代码层列表上方
- 新 `SceneContentTabs`：`片段 N` / `代码层 N`（带素材 warnings count）/ `演员 N` / 有分组时 `分组 N`；当前 tab 用 `contentTab` 状态（切换不改播放头/选中 clip）；所有 tab panel 保留 DOM 仅 display 切换，代码层内部选择等状态不丢
- 新 `SceneClipsPanel`（片段 tab）：`视觉 clip` / `音频 clip` 折叠分组，列出 id / label / 帧段；点击选中 clip 并跳到起始帧，播放控制仍在上方
- 新 `SceneActorPanel`（从 SceneTaskView 抽出的演员状态机/事件/口型内容，放入演员 tab）；新 `SceneGroupsPanel`（按 groupSummaries 只读列 名称/state/成员/验收/missing）；`片段` 默认；空态有说明
- 代码层 tab 顶部保留次级 CTA「从素材库引入代码层」（SceneMaterialLibrary 支持 triggerLabel/triggerProbe）；原全局入口保留在编排 StageSection header
- 回归：`StageSection` 可选 actions、render-probe +4（45），架构 119→121 files，unit 215；gates（21）、CI（11）、prepack 通过；stable/dev 5.41.30；CUA 5.41.30 实测布局顺序、Tabs 切换、折叠面板、当前帧/选中保持与素材库 header/code tab 双入口

## 5.41.29

**B-84：导演台素材库管理 UI 闭环（代码层选层存素材、三态列表、详情确认/编辑/新版本/下架、群组管理）。** 5.41.28 本地试装发现详情内二次 Modal 叠栈不显示；5.41.29 改为详情内嵌新版本表单并最终交付。

- 代码层卡片（`SceneCodeLayers`）加「选为素材」多选；选中后出现「存为素材草稿」→ `SceneMaterialCreateDialog`（选层复选、名称必填、说明、逗号标签、素材群组多选）；创建成功写 draft 并刷新提示
- 新 `SceneMaterialCreateDialog.js` 复用于「发新版本」：在当前场景代码层中选层 + 版本说明 → `new-version` draft；默认全选当前层，可取消
- `SceneMaterialLibrary` 模态升级为管理：待确认/可用/已下架三页签（全部状态来自 list，带计数）；卡带详情入口；只有 approved 且兼容仍可「引入到第 N 帧」（原插入逻辑不变）
- 详情 / 管理面板（不含源码，只给 codeChars）：名称/说明/标签/多群组编辑保存；确认当前版本必填 note；发新版本；下架两次确认（`deprecate`）；展示版本历史/items/来源 task+revision/canvas/时长
- 群组管理面板：新建/改名/两次确认删除（删除只清素材 groupIds 归属、不删素材）；更新后 list 刷新计数
- `scene-materials` route 扩展：`get/create/update/confirm/new-version/deprecate` + `group-create/group-update/group-delete`；写队列只把 list/get 当读；tool 接口不变
- 测试：`scene-materials.test.mjs` 新增 B-84 route API 全链（create/list/get/update/confirm/insert warnings/new-version/confirm/deprecate/group CRUD、9 次 commit 记录）；unit 增 1 用例；schema/architecture →119 files、render 41；CUA 发现并修复详情内二次 Modal 叠栈不显示（新版本改为 embedded 表单）
- 验证：**215 cases /85 files、21 gates、11 CI、prepack 全过**；stable/dev 5.41.29
- CUA 5.41.29 实测（临时种子验证后原样清理，工作区无残留）：代码层选 2 层 → 存为素材草稿弹窗（14 层复选 2/14、名称/标签/说明/群组字段）；素材库三态页签 待确认 1 / 可用 1 / 已下架 0；详情/元数据/群组多选/版本与 items；embedded 新版本选层表单；待确认详情显示 note 必填 + 确认当前版本；群组管理显示新建/改名/删除

## 5.41.27

**B-83：导演台素材引入只读状态检查 warnings（无效引入可视化）。**

- 新 `lib/domain/scene-material-warnings.js`：按 `codeLayers[].material.instanceId` 聚合派生 warnings，读取 `.assetstudio/scene-materials.json` 只做检查，不写 scene、不改 digest
- warning codes：`material-out-of-range`（endFrame/durationFrames/overflowFrames/requiredDurationFrames + 建议显式 `set_scene durationFrames`）、`material-canvas-mismatch`、`material-missing`、`material-version-missing`、`material-version-not-approved`、`material-deprecated`、`material-instance-incomplete`（缺 item）、`material-item-unknown`、`material-code-modified`（本地改源码后 sha 漂移）、`material-library-unreadable`
- 每条 `{code,severity:'warning',target:{kind:'materialInstance',instanceId,materialId,materialVersion,layerIds},message,suggestedFix,details?}`；不进入 `problems`、不阻断 confirm、不改任何时长/素材
- 接入：`sceneTaskView` 加 `warnings`；`scene_get` 各 detail 的 base 加 `warnings/warningCount`（overview 摘要文本也列）；`scene_status` 返回 warnings + 文本；`scene_apply` 回执带 warningCount/warnings（含引入后超界）；`sceneOverview` warningCount/warnings
- 导演台 UI 顶部警告条：「素材引入警告 N 条 · 仅提示，不阻断确认」+ 每条 message/suggestedFix（SceneTaskView；无 warning 不渲染）
- 验证：`tests/scene-material-warnings.test.mjs` 覆盖越界→显式改时长后消失、画布不符、代码本地修改、实例缺层、下架、新版本 draft 不误伤旧 approved 快照、version missing、digest/duration 不变、nextAction 不阻断；**214 cases /85 files、21 gates、11 CI、prepack 全过**；stable/dev 5.41.27

## 5.41.26

**B-82：导演台纯代码素材库 v0（workspace 级、版本/状态、分类群组/标签、画布条件、当前帧引入）。**

- 新 `lib/domain/scene-materials.js` + `.assetstudio/scene-materials.json`：
  - `materialId=sm-NNNN`；版本快照 `items[{itemId,sourceLayerId,startFrame,durationFrames,params,code}]`、canvas、requirements、durationFrames、source；v0 只收 codeLayers（一或多个，layerIds 省略=全部；startFrame 归一到最早层为 0）
  - 生命周期：create draft → confirm（必须 note，记录 approvedAt/By/Note）→ approved；update 元数据 `name/note/tags/groupIds`；new_version（新 draft，当前版本切换）；deprecate（下架保留版本）
  - 使用条件 evaluator `evaluateSceneMaterialCompatibility`（requirements.canvas 精确匹配）；`usable` 需 approved 且兼容
  - 分类群组 `mg-NNNN`：list/create/update/delete（删除只清素材 groupIds 成员，不删/改素材版本）；tags 自由标签
  - `insertSceneMaterial`：仅 approved 当前版本+同画布；`atFrame` 起点；把每个 item 复制成新 `add_code_layer`（新 layerId + 独立 code 文件 + material provenance {materialId,materialVersion,itemId,instanceId,codeSha256}），通过 `applySceneOps` 原子 revision；不改 `durationFrames`、不裁剪，超界返回 `overflowFrames` 供后续 B-83 状态检查
- 新 tools（54→56）：`scene_material`（list/get/create/update/confirm/new_version/deprecate/insert）与 `scene_material_group`（list/create/update/delete）；写队列分类登记（只读 list/get 不进队）
- IO：新增 `op=scene-materials`（list+insert；write-scope 按 action）；UI 新 `SceneMaterialLibrary`：layers 段「导演台素材库」弹窗，当前画布/播放头、已确认素材列表、群组/标签筛选、画布条件不适用提示、引入到当前帧后 reload
- `scene-deliverable` `normalizeCodeLayer` 保留可选 `material` provenance（`add_code_layer` 可带 material）；不影响旧代码层；scene digest/diff 自动纳入
- 文档：scene skill 加素材库用法；`docs/TOOLS` 56；architecture 114→117 files；tests `scene-materials.test.mjs` 覆盖 draft→approved gate、同/异画布、引入/乐观锁/instanceId 递增、时长不动/overflow、版本重确认、群组/tag、deprecate、write-scope
- 验证：**213 cases /84 files、21 gates、11 CI、prepack 全过**；stable/dev 5.41.26
- CUA 实测 5.41.26：t-023 layers 段出现「导演台素材库」；打开弹窗显示当前 1920×1080 / 第 0 帧 / 可用素材 0 个 + 群组/标签/搜索/刷新，Escape 关闭返回

## 5.41.25

**B-81 体验续作：TextViewer 的 JS 源码可格式化显示（Prettier standalone），只影响预览不写回。**

- 新增 devDependency `prettier@3.10.3`（仅构建期，esbuild 打进 client.js）；新 `client/src/views/code-format.js`：
  - `isJavaScriptPreviewPath`（.js/.mjs/.cjs）
  - `formatJavaScriptPreview`：把 codeLayer 的函数体包成临时 `function __assetStudioPreview(args){...}` → Prettier standalone + babel + estree（printWidth100/tabWidth2/semi:false/singleQuote:true）→ 剥回函数体；失败返回 `{ok:false,text:原文,error}`
- `TextViewer`：JavaScript 文本打开后自动格式化预览；title/meta 明示 `格式化显示（原文件未改）`；footer 加「显示原始 / 格式化显示」切换；失败回退原文并提示；复制当前显示内容。只改显示状态，不调用任何写接口，不改 codeLayer/源文件/sha
- JSON/其它文本行为不变；JSON 仍沿用 textfile 的格式化；词法格式化失败不吞内容
- 验证：`tests/code-preview-format.test.mjs` 覆盖包装/剥离、输出可执行且结果一致、坏语法回退、路径判断；212 cases /83 files、21 gates、11 CI、prepack；stable/dev reload
- 实测 web bundle 里 Prettier child indent 会多 4 空格；`unwrapFormattedPreview` 不猜固定缩进，用最后 `}` 找包装尾并按最小公共缩进 dedent；新增 over-indented 回归断言

## 5.41.24

**B-81 体验修正：代码层「查看源码」改为复用 TextViewer 阅读弹窗，不再在卡片内联展开。**

- `SceneCodeLayers` 不再维护 expanded 状态；卡片只保留摘要（层/状态/帧范围/文件/sha/行数/参数键/problems）与两个按钮
- 点击「查看源码」打开现有 `TextViewer`（同 JSON 文件查看弹窗）：只读全文、自动换行、复制内容、关闭；路径取 `workspaceDir + layer.file`，读取走 `api.textfile`
- 复制反馈接 `props.copyText`，沿用 SceneTaskView 的 `showMessage`；文件不可读显示 viewer 的错误
- 新增 `codeSourcePath` 路径解析；参数不再内联 dump，卡片保留参数键数；scene op/数据契约未改
- 验证：211 cases /82 files、21 gates（render 37）、11 CI、prepack；CUA 重测弹窗打开/关闭与复制反馈

## 5.41.23

**B-81：导演台代码层卡片列表（只读展示）。**

- 新增 `client/src/views/SceneCodeLayers.js`：每个 `codeLayer` 独立卡片，按 `scene.codeLayers` 顺序编号（绘制顺序）
  - 状态：本帧生效 / 未覆盖本帧 / 有问题 · 未执行；帧范围 + 时长/秒、文件名、sha 短码、行数、参数键
  - problems 在卡片内展示；可展开只读源码与参数 JSON 预览（参数过长截断）；可跳到该层 startFrame
- `SceneTaskView` 用 `<SceneCodeLayers>` 替换原来把全部代码层拼成一行的文本摘要；不改 stage/播放/大窗/场景契约
- app.js __internals + render-probe 加 SceneCodeLayers fixture（36→37 组件）；architecture 112→113 files
- 新单测 `tests/scene-code-cards.test.mjs` 覆盖 facts：帧范围/生效态/问题优先/行数/参数键/sha
- 工具/命令契约未改；210→211 cases / 81→82 files
- CUA 实测 t-023：14 张卡片；展开 #01 源码/参数预览；点「跳到 256 帧」后 readout 变 256/794，生效徽标切换到覆盖 256 的层

## 5.41.22

**B-80：任务列表 + 资产库改虚拟滚动列表（先虚拟滚动，分页先不做）。**

- 新增通用 `client/src/views/VirtualList.js`（无第三方依赖）：只挂视口内行 + overscan；支持固定或函数行高、`resetKey` 回顶、ResizeObserver 测视口
- 任务列表（Panel）：
  - 顶部 `ProjectBoard` + 筛选栏保留；任务卡改由 VirtualList 挂载（`task-virtual-list`，行高56/带归档原因84，overscan6）
  - 筛选 change 由 resetKey=taskFilter 回顶；保留 5.41.17 的 flex-shrink 滚动修复
- 资产库（AssetLibrary）：
  - /api/assets 列表改 VirtualList（`asset-virtual-list`，行高80，overscan5，initialViewport 430，maxHeight 430）
  - 筛选/搜索/合集 change 通过 resetKey 回顶；详情/入池/回收站按钮不变
  - 描述/标签行加单行省略，保证固定行高不裁内容（详情仍有完整信息）
- app.js __internals 登记 VirtualList；render-probe 加 100 行 fixture（35→36 个组件）；architecture 红111→112 files
- 文档/测试：210 cases / 81 files、21 gates（含 render smoke 36）、11 CI、prepack 全过；DevTools 实测 task virtual 27总/24行（scrollTop500→2..27）；点 全部→37总/24行且回顶 scrollTop0；资产库当前筛选81总→11行（scroll底 70..81），scrollHeight6480/ch430

## 5.41.21

**新增 workspace 级项目看板（B-79）：`.assetstudio/project-board.json` + `workspace_board_get` / `workspace_board_update` + 任务列表顶部 NOW 卡 / 四格弹窗。**

- 看板数据：`revision / updatedAt / updatedBy / now（对象或 null，WIP=1）/ waiting[] / backlog[] / done[]`；每条 `id(pb-NNNN) / text / taskId? / resultId? / path?`，DONE 必须 `evidence` 并自动 `completedAt`
- tools：
  - `workspace_board_get({})` 只读，返回 board.revision 供更新；render 四格文本
  - `workspace_board_update({baseRevision, action, ...})` 乐观锁；action `add / update / set_now / move / complete / remove`
  - NOW 强制一条：已有 NOW 时设新 NOW 要先把旧的 complete/move/remove；进 DONE 必须 evidence；支持显式 backward move（会去掉 completedAt）
- UI：任务列表顶部「项目看板」卡（rN、NOW、WAITING/BACKLOG/DONE 计数、展开四格）；四格弹窗只读，显示条目 text/taskId/resultId/path/evidence/completedAt，可点 task 跳转；不搬规范/复盘/决策
- `/api/workspace` 返回 `projectBoard`；写队列登记 `workspace_board_update`
- 文档：asset-studio SKILL 加「新会话先看 workspace_board_get」；工具 52→54；测试 209→210 cases / 80→81 files

## 5.41.20

**新增资产 Collection（B-78）：`.assetstudio/collections.json` + `asset_collection` tool + `asset_list({collection})` + 资产库合集筛选。**

- `asset_collection` actions：`list / get / create / update / add_items / remove_items / delete`
- Collection：`collectionId / name / note / status(active|reference|deprecated) / items[{assetId, assetVersion, note?}]`；成员 pin 版本，同一资产可入多组；同名/无效版本/未知资产拒绝；读面返回 `versionOutdated` / `warnings`
- `asset_list({collection:"id 或 name"})` 只列成员，附 `collectionVersion`、`collectionVersionOutdated`；按 collection 看默认保留组内 deprecated 成员（显式 status 可再滤）
- 资产库 UI：新增「全部合集」下拉（读后端 collections），选中后按组过滤资产，行内显示 `合集 pin vN` 与最新版本提示；warnings 显示
- `/api/assets` 返回 collections 摘要并支持 `collection` 参数；AssetLibrary 状态/轮询/缓存刷新接上 collection
- 写队列：`asset_collection` 写 action 入队（list/get 只读）；补 `scene_clone` 写工具登记
- 文档：asset-studio-assets skill 新增 Collections；工具 51→52；测试 208→209 cases / 79 files

## 5.41.19

**新增 `scene_clone`（B-77）：从已有导演台场景整体克隆出新 task，不再手搬 15 ops。**

- 新 tool `scene_clone({fromTaskId, title?, durationFrames?, fps?, background?})`：
  - 复制源 task 当前 scene 的 clips / audioClips / codeLayers / actors / actorClips / events / lipTracks / cues / groups
  - 把 code layer 与 motion 源文件复制到新 task 的 `tasks/<new>/scene/...` 并改写 scene 内的 file 路径（不共享可变文件）
  - asset 引用保留 assetId@version；源 task / scene / digest 不变
  - 默认继承源 canvas/fps/durationFrames/background；可覆盖 fps/durationFrames/background（不自动改已有 clip）
  - 新 task scene revision=0，无确认/导出/交付；源 task 可继续独立修改
- v0 只做整场景克隆；不做部分 branches 复制、模板继承或独立模板库
- 文档：scene-cookbook 注明「新建同世界场景优先 scene_clone」；工具 50→51
- 测试：新 scene-clone fixture 覆盖 code/motion 文件复制、actors/lipTracks/groups 保留、覆盖参数、源隔离、非 scene 拒绝；208 cases / 78 files、21 gates、11 CI、prepack
- 反馈 `20261217-1747-scene-clone-reuse-pain` → fixed；B-77 / D-117

## 5.41.18

**修复反馈 `20261217-1747-analyze-lips-key-mismatch`：`analyze_lips` 自动 labels 与自定义嘴形 key 无交集却零告警、静默无效。**

- `analyze_lips` 新增 `labelMap: {low,mid,high}`（或 `labelKeys:[low,mid,high]`）把 levels 三档映射到 actor.mouth.shapes 的实际 key（如 `c/s/m/o` 的 c/s/o）；省略沿用旧 track 的映射，`labelMap:null` 清回默认 `closed/half/open`；`update_lip_track` 调阈值/保持保留 labelMap
- 新增 lip lint：挂载 actorClip 的 lipTrack，若 labels 与 actor.mouth.shapes 完全无交集，`scene_get overview` / `scene_review` 报 problem（`口型轨 labels…与挂载 actor 的 mouth.shapes…无交集，会全部回退 mouth.default…`），不再“全绿但无效”；不改 digest（lint 是读面 problems）
- `scene_get` lipTracks 摘要：显示实际 labels 类别、阈值、labelMap，并提示 `levels` 源音频长度 vs clip 可听窗口（750 vs 582 类）；`scene_review` 也有 info（levelsNotice）；不改变播放索引/不切成 clip 窗口
- `scene-mouth.js` 新增 `normalizeLipLabelMap`；`normalizeLipTrack` 持久化可选 labelMap；`analyzeLipTrack` 在跑 Python 前校验映射
- 测试：新增 c/s/m/o 自定义嘴形夹具（无 map → lint problem + 全部 fallback c；带 map → 口型切 s/o；阈值更新保留映射；levelsNotice；invalid map 拒绝）；206→207 cases / 78 files、21 gates、11 CI、prepack 全过
- 文档：scene_cookbook 4.1、analyze_lips tool description 更新；B-76 / D-116

## 5.41.17

**修复任务列表没有滚动区域（反馈：任务多时「进行中」列表被压扁，不能滚动）。**

- 根因：`Panel` 的 `S.body` 是纵向 flex 容器；`TaskCard` 根节点默认 `flex-shrink:1`，任务多时 37 条卡片被压到 15px 高而不是溢出，`.dshas-scroll` 的 `scrollHeight === clientHeight`（实测 1149/1149，scrollTop 设 300 仍为 0），`overflow:auto` 永不生效。
- 修：`TaskCard` 根 style 固定 `flex:'0 0 auto'`（选中态同）；列表 `filterBar` 也固定不收缩。
- 验证：DevTools 实测克隆到 48 条后 `scrollHeight > clientHeight` 且可 `scrollTop`；真 UI 点「全部」37条列表滚动到下方任务，切回「进行中」恢复。
- 注：5.41.11–5.41.16 是本地诊断构建（不提交不发布），本版为最终修复。

## 5.41.10

**修复反馈 `20261217-1526-audio-get-round-fields-omitted`：`audio_get detail:"round"` 文本输出漏掉 `context.fields`（数据已存）。**

- `renderAudioRead` 在 round 文本中补 `字段 · {label}：{value}`（与 title/note/refs 同区）；底层 `audioRead` 对象原本已含 fields，未丢数据
- 回归：audio 单测断言 `renderAudioRead(round)` 包含「字段 · 选稿标准：自然、不拖音」；206 cases / 78 files、21 gates 全过
- 反馈复核：t-030/sr-0186 的 context.fields 确在 workspace.json；`audio_get` 文本未展示 → 已固定 5.41.10；报告状态 → fixed
- 其余行为不变；仍不进入 digest（context 仍 metadata）

## 5.41.9

**音频轮次上下文（B-73）：能力详情 + 智能体说明（长文本弹窗）+ 参考音频。**

- 轮次 context（可选、不进 digest）：
  - `{title?, note?, fields?:[{label,value}], refs?:[...]}`；`refs` 支持 `{kind:"asset",assetId,version?,label?}`（pin audio asset 版本）或 `{kind:"audio",resultId,index,label?}`（已有轮次音频）
  - `audio_import` / `audio_run` 新增可选 `context`；`audio_import` items 与 audio-op outputs 可带 `note`（单条说明）
  - 新 tool `audio_update_round({taskId,resultId,context})`：只改说明/引用，不改文件/keeps/digest；`{}` 清除；refs 必须存在；纯文本限长（title 200 / note 20k / field 8k / refs 16）
- `audio_get detail:"round"`：返回解析后的 context（asset ref 解析 abs/sha/时长/存在；audio ref 解析来源轮次）和 contextTitle/hasContext；outline round 有 contextTitle
- `buildTaskDetail`：每轮 context 解析成可直接播放的 refs；audios[].note 给 UI
- UI `AudioTaskView`：
  - 轮次头用能力 label（voice-assemble「台词拼装」/ 内置 audio-import），加「能力详情」按钮
  - context 摘要（title、note 预览、fields 摘要、参考音数量）；「查看上下文」弹窗：全文 note、fields、参考音频 `<audio controls>`（缺失告警）、能力/脚本 sha/params JSON、逐条音频说明
  - 音频项 note 显示（长文本在上下文弹窗看全文）
- 文档：skill references/audio.md 更新；TOOLS 50 个工具（+audio_update_round）
- 测试：context 创建/更新/resolve/refs 验证/digest 不变/旧确认不过期/缺失参考报错 等新增断言；206 cases / 78 files、21 gates、11 CI、prepack 全过；CUA 实机见 PM review
- 对应 B-73 / P4 前置；轮次核心仍只有轮次+多音频，不做 line/take/gap

## 5.41.8

**2C UI 实机发现并修复：`audio_import` 工具返回带 `revision: undefined` → DSH 判 invalid output（不是无损 JSON），虽然副作用已写入轮次。**

- `importAudioRound` 返回删掉无意义的 `revision: undefined` 字段（其余字段均为可 JSON 值）；操作本身仍和原来一样写轮次并返回 resultId
- 测试补 lossless JSON 断言：`JSON.parse(JSON.stringify(imported))` deepEqual `imported`（audio_import 与 audio_run 返回均校验）
- 背景：CUA 实机在音频任务 t-002 上 call `audio_import` 被 DSH 报 "value is not lossless JSON"；查 workspace 发现 sr-0004 已经写入 → 仅返回值问题
- 5.41.7 的 UI 功能不变；206 cases / 78 files

## 5.41.7

**音频工作台 2C：音频任务 UI 引导优化（AudioTaskView + 新建音频任务 + 面板 keep/确认/导出/交付）。**

- 新 `AudioTaskView`（`deliverableKind:audio`）：
  - 5 阶段外壳：输入（可选）/ 轮次 / 确认 / 导出 / 交付；TaskHeader 下一步按钮 + 交接复制
  - 轮次折叠卡（sr-xxxx · op · capability · 条数 · kept）；最新一轮默认展开
  - 每条音频：`<audio controls>` 试听、name/label/group、时长/采样率/声道/codec/bit 事实、告警、路径、sha、缺文件/内容改动告警；Checkbox「保留这条」→ 面板 keep 接口
  - 空态引导：尚无轮次时提示 audio_import / audio_run 的路径 + 当前已注册 audio-op；2B 观察：也说明候选轮次可选，最终 final 可直接选
  - 确认摘要（digest/decision/note/过期提示）、导出（bundle/manifest + 自动 audio asset + 可在导演台 add_clip）、交付（有效导出才可交）
- 新建任务：`deliverableTypes` 加 `音频任务` form=audio；NewTaskDialog 音频说明；Panel 创建分支；`task-create` route 接受 audio（拒绝 referencePath）
- 面板 `op=keep` 支持 audio（任务路由 `setKeep` → `setAudioKeep`）
- `buildTaskDetail`：audio 结果补 `audios[].abs/actualSha256/exists/missing/kept`，顶层 `audioTask` 摘要
- `app.js __internals` 导出 AudioTaskView；render-probe 加 AudioTaskView(round) 用例（34 个组件通过）；docs/architecture.json 登记新 view
- 测试：206 cases / 78 files、21 gates、11 CI、prepack 全过；空态 + 已有 round 渲染冒烟；CUA 实机见 PM 2C 记录
- 对应 PM B-72 / 2C UI 引导优化

## 5.41.6

**音频工作台 2B 黑盒测试发现并修复：`task_context({capabilityDetails:true})` 的文本输出只列能力名，没显示 `paramsHint`/kind/script；音频任务上下文补音频摘要。**

- `task_context` 输出：capabilityDetails 时在文本里逐条列 `[capabilityKind] · script · paramsHint`（对象 JSON）；无 details 时仍只列名称
- `task_context` 文本补 `音频：N 轮 / M 条 · 已选 K · 确认状态`
- 测试：audio 测试里通过真实 `task_context` 工具 execute + output.render 断言 `audio-op` / `paramsHint` / 音频摘要；**206 cases / 78 files**
- 背景：2B 独立子智能体黑盒测试报告 `task_context(capabilityDetails:true)` 只见能力名，被迫读 `.assetstudio/capabilities.json` 才拿到参数提示；见 PM `reviews/audio-2b-blackbox-2026-12-17.md`
- 对应 B-72 / 2B finding fix；5.41.5 的 2A 功能不变

## 5.41.5

**音频工作台 2A：`deliverableKind:"audio"` — 通用「轮次 + 多音频」底座（工具链；UI 留 2C）。**

- 新交付类型 `audio`：`task_create({deliverableKind:"audio"})`；无 `line/take/gap/sentence` 核心字段
  - 轮次存 `stages[id=layers].results`（通用五段 stage id，读面叫「轮次」）；每轮 `audios[]` 多条音频
  - 每条音频项：`index/path/sha256/bytes/name/label/group/meta/warnings/durationMs/sampleRate/channels/codec/...`
- 新工具：
  - `audio_import`：把已有 wav 等音频导入成一个轮次（多项 = 多音频，不自动 keep）
  - `audio_run`：调 agent 注册的 `audio-op`（新 capability kind）；ABI `<script> --out <dir> --params <json>` → stdout `{ok:true,outputs:[{path,name?,label?,group?,meta?,warnings?}]}`；脚本/参数 sha 溯源；仅输出目录内产物
  - `audio_get`：outline / round / item；给 name/label/时长/采样率/声道/sha/exists/kept/warnings
- `task_keep` 支持音频项；复用同一 `task.keeps` / `task_confirm` / `task_export` / `task_deliver` 适配器路径
  - digest = kept 音频实际 sha256 + 顺序（不存在/被改也算变化）；未 keep 候选、新增候选轮次不影响 digest / 旧确认 / 旧导出
  - `task_export` 产出音频 bundle + `manifest.json`，并自动把导出音频登记为 `audio asset`（draft，role=audio，source.audio-export，tag audio-export）；`scene_apply add_clip` 可直接选
  - `task_deliver` 写 `deliver.json`（含 exportId / confirmation / files sha）
- `task_status` / `taskProgress` / `task_get` / `task_context` 新增 audio 分支（轮次 → 选择 → 确认 → 导出 → 交付；nextAction）
- 输入池：音频资产可加入 `audio` 任务输入池（scene 仍保持）
- 文档：`skills/asset-studio/references/audio.md` + SKILL 路由表；`assets_capability` 增 `audio-op`（audio-pipeline 只做发现说明）
- 测试：新增 audio 全链 e2e、audio-op runner、scene 消费导出 audio asset → **206 cases / 78 files**
- 对应 PM B-72 / 音频工作台 2A；UI 引导优化留 2C（12-23–24）；本轮不动 scene 契约

## 5.41.4

**音频工作台 P1：`assets_capability` 新增 `kind:"audio-pipeline"`，音频管线可由智能体工作区注册/发现（不套 layer-op、不发全局库）。**

- 背景：反馈 `20261217-1323-audio-pipeline-capability` 指出音频资产可用，但 27 文件音频管线无法注册/发现
- `CAPABILITY_KINDS` 增 `audio-pipeline`；`script` 可指向 `scripts/audio-pipeline/manifest.json` / 管线入口清单，`label`/`paramsHint` 描述入口与用法
  - 例：`assets_capability({action:"register",capability:"ep02-audio-pipeline",kind:"audio-pipeline",script:"scripts/audio-pipeline/manifest.json",label:"EP02 音频管线",paramsHint:{...}})`
  - `assets_capability list` 显示 `[audio-pipeline] · label`；`task_context` 能力清单包含 capabilityKind
  - **只做工作区发现/说明**：不套 `task_capability` 的 layers 输出契约；`task_capability` 遇到它会明确提示按 manifest/README 调脚本
  - v1 仅工作区注册；多文件清单不支持发布全局能力库（明确拒绝）
- 文档：`assets_capability` 工具描述（重新生成 TOOLS.md）明确区分「音频资产 vs 音频管线能力」；`skills/asset-studio-assets/SKILL.md` 增「音频管线能力」
- 测试：新增 audio-pipeline 注册/route/全局拒绝 → **204 cases / 77 files**
- 对应 PM B-71 / 音频工作台 P1；本地 dev 5.41.4；未推 GitHub

## 5.41.3

**导演台大窗预览：编排区新增「大窗预览」，把当前帧/播放放大到视口内（≈92vw，最高1500px，16:9约1300px），保留播放/逐帧/进度条。**

- 舞台操作栏新增按钮 `大窗预览`（data-probe `scene-open-big-preview`）
- 大窗为全屏遮罩 + 居中面板：画布按视口和场景比例自适应，最高约 92vw / 1500px；大窗内隐藏编辑选中路径，因为预览是成片视角
- 大窗画布复用主画布（同原生分辨率，drawImage 拷贝），不重复执行 code layer；播放头、播放状态和音频沿用同一套 state/audio，拖进度条/上一帧/下一帧同步
- 关闭：Esc、关闭按钮、点遮罩；退出时停止播放。支持 `useModalStackLayer` 与既有弹窗栈协作
- 文档：`docs/SCENE-UI-SPEC.md` 补「大窗预览（5.41.3）」
- 验证：client-build 11224 行 / 18 模块；21 门禁；203 用例 / 77 文件；CUA 实机看大窗尺寸/播放

## 5.41.1

**口型轨可调参：`analyze_lips` 支持 fps / thresholds / minHoldFrames；新增 `update_lip_track` 可不重跑音频调阈值与最短保持；actor 区显示口型轨参数。**

- 原先口型 v0 固定 60Hz + `[0.12,0.42]`，没有平滑/最短保持/灵敏度入口
- `analyze_lips` 新增可选参数：
  - `fps` 1–240（默认 60）：包络采样率；改 fps 需重跑 analyze
  - `thresholds:[low,high]`（0≤low<high≤1，默认 `[0.12,0.42]`）：归一化 RMS → closed / half / open
  - `minHoldFrames`（0–240，默认 0；按口型轨 fps 计）：短于该帧数的标签 run 合并到前一标签；60Hz 下 4 帧≈67ms
  - 同 `trackId` 重跑 analyze 且未传参数时沿用原 fps/thresholds/minHoldFrames
- 新增 `update_lip_track({trackId, thresholds?, minHoldFrames?})`：不重跑音频/不解码，只改已有自动 levels 轨参数；改 fps 仍走 analyze_lips；手动 `set_lip_track` labels 轨不受影响
- `scene_get` 口型轨摘要与导演台演员区显示「阈值 / 保持帧数」；旧场景无 minHoldFrames 时行为不变（默认 0）
- 效果（t-019 lip-1，未改其数据）：当前 178 帧 68 次口型切换；simulate minHoldFrames 3→42、4→26、6→17
- 测试：新增 lip 参数/合并逻辑 + analyze_lips/update_lip_track 集成 → **202 cases / 77 files**；本地 dev 5.41.1；未推 GitHub

## 5.41.0

**公开里程碑：资产池与三流 UI 收口 + 导出闭环 + 场景渲染提速（汇总 5.40.83–5.40.95；上一公开版 5.40.82）。**

- 资产与输入池
  - `asset_import_many` 多文件批量导入；`asset_import_sprite` 规范精灵包；资产回收站（草稿可弃用、弃用默认隐藏、引用保留并标注）
  - 输入池「资产池优先」：搜索/状态/版本/多选顺序；文件导入降为次入口
  - 资产库 / 任务详情对外部工具写入自动刷新（3s/5s 轮询 + 刷新按钮）
- 导演台与精灵
  - 导演台五阶段 UI（TaskHeader + 共用 StageSection）；精灵视图对齐五阶段
  - 导演台「素材」阶段可编辑画布/fps/时长/背景
  - 精灵/导演台导出历史列表；选态驱动「交付哪份导出」/「导出到目录」
  - 交付 → 导出到目录（files，保留目录历史）+ 无状态 `task_export_to_dir`
  - 时间秒糖 / `scene_time`；`asset_import_many` 更早一步补齐
- 正确性
  - scene 动作脚本 `-0` 归一，修复 `task_confirm` 回执 invalid lossless JSON
- 性能
  - scene 渲染：alpha 层复用 + 解析 bbox + 多进程共享内存分帧
  - t-019（7.4s / 178 帧 / 1080p24）：474s → 52s → **6.9s**（约 68×），输出 hash 不变
  - 导出返回与 manifest 增 `renderTimings`（含 `frameMs[]`、workers/mode 等）
- 验证：201 单元 / 77 文件；21 道门禁；CI 11 道
- 已知限制：默认多进程分帧针对短片优化；2–10min 长片场景的长程 plan 内存与 GPU 预研未包含在本版本（等真实长片样本）

## 5.40.95

**场景渲染再提速：去掉逐 op 全画布 getbbox 扫描 + 默认多进程共享内存分帧；t-019 52s → 6.9s（较原 474s ≈ 68×），输出 hash 不变；加逐帧 timings。**

- 5.40.94 后用 frame 级 profile 看：`_draw_paint` 的 `layer.getbbox()` 仍占 ~0.224/0.326s（~69%）
- 改 `_draw_paint` / `draw_code_ops`：每个 code op 输出**解析 bounds**（rect/circle/line/polygon/polyline 的几何 + stroke 余量；text 用 `textbbox` 并留 4px 余量）→ 跳过全画布 `getbbox` 扫描，bounds 仍夹在画布内；unknown bounds 走旧 `getbbox()` fallback
  - t-019 单帧：0.33s → 0.09s；完整串行：52s → 15.7s
- 加多进程分帧（`--workers N`，0=auto；`ASSET_STUDIO_SCENE_WORKERS` 可覆盖）：
  - 默认 `min(8, cpu)`；`durationFrames < 16` 或 `<200k px` 走串行，小片不付 spawn 成本
  - 共享内存按批 64 帧（~512MB 上限）复用；worker 常驻缓存；`pool.map` 保证帧顺序
  - t-019：auto=8 workers / batch 64 → **完整渲染 6.9s**（timings totalMs=6671，renderMs=6175，audioMs=182，ffmpegWaitMs=49）
- 输出 `timings`: `mode/workers/batchFrames/audioMs/renderMs/ffmpegWaitMs/totalMs/frameMs[]`；`scene-deliverable.js` 把 `renderTimings` 写进 `manifest.json`、export stage result 与返回
- 验证：analytic bounds 后 t-019 5 帧 + t-014 4 帧 pixel_equal=true；完整 t-019 final.mp4 sha256 `2a7bf731…`、audio.wav `30a866df…` 与原 sr-0098 完全一致；新增并行 workers 字节一致/自动阈值/逐帧 timings 测试 → **201 cases / 77 files**
- 本地 dev 5.40.95；未推 GitHub

## 5.40.94

**场景渲染性能：半透明 code op 不再每个新建 1920×1080 图层；t-019 导出 474s → 52s（~9.1×），输出逐字节一致。**

- 反馈 `20261216-2211-scene-export-slow-serial-pillow-alpha-layers` 确认属实：
  - t-019 sr-0098 文件 mtime 21:58:28 → 22:06:21（约 473s），178 帧 / 1920×1080 / 24fps
  - render plan：每帧 code op 平均 364、其中 alpha<255 平均 299（max 337）；code-3 数字雨 36 列×16 字
  - 实测单帧旧渲染 2.3–3.0s（code-only 2.5–2.9s，visual-only 仅 0.06–0.08s，frame 内 alpha 层分配 370 次）；`2.6s × 178 ≈ 470s`，与 474s 吻合
  - 报告未列的一项：t-019 plan 有 358 clips（356 是 actor 逐帧图片），但视觉-only 仅 ~0.08s，不是瓶颈；主因确为 code alpha 图层
- 修复 `engines/scene-render/render_scene.py::_draw_paint` / `draw_code_ops`：
  - 每次 `draw_code_ops` 只分配 **1 张** 透明 RGBA 临时层（延迟创建）；每个半透明 op 画在复用层上，用 `layer.getbbox()` 做局部 `alpha_composite` 并只清除该 bbox
  - 同帧复用 `ImageDraw`（base 直绘也复用）；无状态 fallback 保留
  - 不改合成顺序/公式：逐像素输出与旧实现一致
- 验证：
  - t-019 5 个采样帧 old vs new：pixel_equal=true（全部），单帧 2.3–3.0s → 0.31–0.36s（6.9–9.1×）
  - t-014 4 个采样帧：pixel_equal=true，0.64–0.70s → 0.16–0.17s（~4×）
  - 完整 t-019 渲染（临时 plan 跑 `render_scene.py`）：**52s**（原 474s，约 9.1×）；`final.mp4` sha256 = 原 `2a7bf731…`、`audio.wav` sha256 = 原 `30a866df…`，字节完全一致
  - 新回归测试：半透明多 op 仅分配 1 张临时层且结果等于逐 op 绘制 → **200 cases / 76 files**，21 门禁、11 CI 门禁
- 本地 dev 5.40.94；未推 GitHub

## 5.40.93

**修复资产库/任务详情外部写入后不刷新；回收站视图关闭后粘住导致「导入的资产看不到」。**

- 反馈 `20261216-2027-asset-panel-not-showing-imported-assets` 调查：
  - 数据/过滤没有问题：as-0040..43 均在 assets.json 且默认 `listAssets` 返回（按 updatedAt 在列表最前）；重开资产库可见，t-017 轮次 sr-0081..0086 重新加载也可见
  - 实机复现 1：进入「回收站 (25)」→ 关闭资产库 → 重开仍是「资产库 · 回收站」，新 draft 资产自然看不到 → `AssetLibrary` 关闭/重开时自动把 deprecated 状态复位为「全部」
  - 实机/代码复现 2：`AssetLibrary` 只在 open/筛选变化时 load，无轮询/无刷新；`useTaskData` 只在 open job 时轮询 → 工具在弹窗/详情已打开时 import 不会显示
- 修复：
  - `AssetLibrary` 打开时每 3s 静默重拉 (`load(true)`，不闪 busy、仅可见页)，加「刷新」按钮；`openLibrary/closeLibrary` 清掉回收站粘态
  - `useTaskData` 任务详情可见时每 5s 轮询（open job 时 3s），外部 task_import 5s 内出现
  - 文档：ASSET-RECYCLE-BIN-SPEC 增「面板刷新与回收站退出」
- 测试：新增 `tests/asset-panel-refresh.test.mjs` 2 条 → **199 cases / 76 files**；build 11109；render-probe 33；21 门禁 / 11 CI 门禁
- 本地 dev 5.40.93；不推 GitHub

## 5.40.92

**修复 `task_confirm` scene 回执报 invalid output：动作脚本产出的 `-0` 不符合 lossless JSON。**

- 根因：`evaluateClipMotionFrames` 的 `finite()` 原样保留 JS `-0`；`e.g. x: -8 * 0` 在 `motion.frames[0].x/y` 生成 `-0`，`confirmSceneDeliverable` 把 snapshot 放进 decision 回执；DSH 工具输出校验要求 lossless JSON（`-0` 经 JSON 会变 `0`），在副作用落盘后报 `value is not lossless JSON`
- 修复：`lib/domain/scene-motion.js` 的数值归一 `-0 → 0`；base 数值同样清理；即用真实 t-014 的 `-8*e`/`-4*e` 写法也返回 0 而非 -0
- 回归：`tests/scene-motion.test.mjs` 新增 lossless JSON 校验用例（模拟 `-8 * 0`、确认回执逐层无 `-0`/非有限/非普通对象）→ **197 cases / 75 files**
- 验证：复制 t-014 到临时工作区调 confirm（原工作区未动），dc-0003 回执 lossless 通过、frame0 x/y 为 +0；原 t-014 仍 2 条 decisions
- 文档：SCENE_COOKBOOK / skill scene.md 补 `-0` 规约
- 本地 dev 5.40.92；反馈报告 status fixed；不推 GitHub

## 5.40.91

**资产回收站：弃用资产默认全站隐藏，只在「回收站」出现；草稿可直接弃用；已有输入引用保留并标注。**

- 生命周期统一收口（`lib/core/assets.js`）：
  - 允许 `draft→approved`、`draft→deprecated`、`approved→deprecated`、`deprecated→draft`
  - 禁止 `deprecated→approved`；UI、路由、`asset_update`、`asset_archive` 共用 `updateAsset` 校验
  - 草稿不必先「确认资产」才能弃用
- 资产详情：草稿同时有「确认资产」「弃用资产」；点击弃用弹确认（说明回收站影响/引用保留/可恢复）；已确认并入同一确认；回收站里只能「恢复为草稿」
- 资产库：主筛选改为 全部/草稿/已确认（全部不含 deprecated），独立「回收站 (N)」入口；回收站标题区、返回资产库、行内「恢复为草稿」；回收站隐藏导入按钮
- 默认可见性：`listAssets` 默认隐藏 deprecated（仅 `status:'deprecated'` 或内部 `includeDeprecated` 才可见）；`assets` 路由回 `counts`；`asset_list` 工具默认隐藏，回收站需显式 `status:"deprecated"`
- 已有引用：`buildTaskDetail` 给输入池项补 `assetStatus`；InputPool 行内显示「已弃用 · 引用保留」，已有引用仍可查看/加入层栈，不能再新增
- 文档：新增 `docs/ASSET-RECYCLE-BIN-SPEC.md`，更新 INPUT-POOL-SPEC / README
- 测试：assets 生命周期/默认隐藏断言；新增 `tests/asset-recycle-bin.test.mjs` 4 条 → **196 cases / 75 files**；build 11109；render-probe 33
- 本地 dev 5.40.91，不推 GitHub

## 5.40.90

**输入池改回「资产池优先」：新增 `InputAssetPicker`，文件/目录导入降为次入口。**

- 输入池「添加资产…」与 TaskHeader 的「添加输入」→ `InputAssetPicker`（资产池图片）：
  - 搜索 id / alias / tags / role；缩略图、as-xxxx、状态、尺寸、当前版本/版本数、role、被引用次数、最近用于输入
  - 多选（按勾选顺序）；`已在输入池` 版本不可再选；多版本资产可下拉选引用版本（默认 currentVersion）
  - 按顺序逐条 `input add assetId/version/role/name`；role/name 取资产元数据，成功回填输入池并在消息区显示 as-id@v
  - 已弃用禁用；空态指路；错误留 modal；底部显示已选顺序，最后一张为默认拆图
- 「从文件导入…」打开原 ResourcePicker；标题/提示改为从文件导入，近期列表标题明确为「最近参考图文件」
- 修复多选文件导入并发 POST 的默认输入漂移：`for ... await postInput`
- 资产列表路由补 `lastUsedAt`（由 active input.addedAt 计算）；选择器默认按最近使用→更新时间排序
- 新增 `docs/INPUT-POOL-SPEC.md`；`InputAssetPicker` 进 render-probe 33；新增 3 条回归测试（192 cases / 74 files）
- 本地 dev 5.40.90，不推 GitHub

## 5.40.89

**导演台「素材」阶段补齐场景设置：画布宽高 / fps / 时长 / 背景可编辑。**

- 新增 `SceneSettingsForm.js`（`data-probe="scene-settings"`），挂在「素材」阶段场景 meta 下：
  - 画布宽/高（16–8192）→ 既有 `api.post('canvas')`
  - fps（1–120）、总帧数（1–100000）、背景（`transparent` / `#rrggbb`）→ 既有 `api.post('scene', set_scene, expectedSceneRevision)`
  - 只提交变化字段；画布与场景规格同时改时 canvas 先、scene 后；失败 reload 回真实状态
  - 「恢复」回当前值；输入不合法/无变化时禁用；提示旧确认/导出/交付会过期、画布不缩放 clip
  - `data-probe` 字段与 apply 按钮，便于 UI 探针
- 文档：SCENE-UI-SPEC 第 7 节；architecture 登记新文件
- 新增 2 条 stage-ui 回归断言（五阶段同构 + 素材设置表单路由），render-probe 32 个组件（+SceneSettingsForm）
- **189 单元 / 73 文件**，21 门禁、11 CI 门禁；本地 dev 5.40.89（不推 GitHub）

## 5.40.88

**精灵视图接上五阶段 UI：与导演台共用 TaskHeader + StageSection。**

- 精灵顶部换 `TaskHeader`：进度 x/5、dot、唯一 `progress.next` 主按钮、让智能体接着做（含 `copyHandoff`）；画布行隐藏
- 五阶段折叠（标签来自 `detail.progress.steps`）：`输入 → 资产 → 确认 → 导出 → 交付`，默认展开「资产」
  - 输入：规格契约 + 当前 v / 已看帧数 / 精灵 assetId
  - 资产：帧预览、播放/逐帧/洋葱皮、帧条、帧信息/历史/外部编辑、pending/历史回看/对比
  - 确认：确认状态/digest/decision 依据 + 确认按钮
  - 导出：导出能力 + 导出按钮 + 当前选中导出事实 + 历史导出
  - 交付：交付 + 导出到目录… + 当前交付事实 + 目录导出历史
- 原来底部 action 行拆开归位；操作 message 移到 TaskHeader 下方，折叠阶段也不会丢反馈
- 精灵 `next`：关联精灵 → 打开输入；确认/导出/交付 → 直接调用动作；`openSections` 切 task 重置
- 文档：SCENE-UI-SPEC 增精灵复用段，SCENE_COOKBOOK 更新；本版只改 client，无后端
- render-probe 加 `StageSection(open)` + `SpriteTaskView(staged)` 两个真实渲染冒烟 → **31 个组件**；`__internals` 导出两者供后续回归
- **187 单元 / 73 文件**，21 门禁、11 CI 门禁；本地 dev 5.40.88（不推 GitHub）

## 5.40.87

**导演台五阶段 UI：复用 TaskHeader + 共用 StageSection，确认/导出/交付动作归位到阶段。**

- 导演台顶部改为 `TaskHeader`（与图层同一组件）：进度 x/5、状态 dots、唯一 `detail.progress.next` 主按钮、交给智能体；场景画布行隐藏，场景规格移入「素材」阶段
- 五阶段折叠行（共用新 `StageSection`，图层 `TaskDetail` 也改用该组件）：
  - `素材`：场景 meta（画布/fps/时长/背景与元素统计）+ 从资产池「添加 clip @ 当前帧」（原在时间轴下方）
  - `编排`：代码层摘要 + 舞台/逐帧/时间轴/clip 检查器/actor；默认展开
  - `确认`：确认状态/digest/依据/历史次数 + 确认按钮
  - `导出`：导出 MP4+WAV + 当前选中导出事实 + 历史导出卡片
  - `交付`：交付按钮 + `导出到目录…` + 当前交付事实 + 目录导出历史
- 默认只展开「编排」，其他阶段是可点开摘要行；可同时展开多个阶段，默认「编排」不会被自动折叠；切 taskId 重置
- 新增 `SceneClipInspector.js`（从 SceneTaskView 抽出，释放行数预算）、`StageSection.js`、`docs/SCENE-UI-SPEC.md`
- 本版只改导演台；精灵视图仍待接同一外壳
- 文档：README、SCENE_COOKBOOK、SCENE-UI-SPEC；render-probe 29；**187 单元 / 73 文件**，21 门禁全过；本地 `dev` 5.40.87（未推 GitHub）

## 5.40.86

**UI 对齐图层侧：历史导出改成卡片 + 统一导出选择下拉，「导出到目录…」归位主操作栏。**

- `ExportHistoryPanel` 重做：去掉每行「选择/已选」按钮，改用与图层 `DeliverSection` 相同的共享 `ExportPicker`（「交付哪一份导出」下拉，共 N 份，默认最新）
  - 标题统一为「历史导出（N）」（原「导出历史（N）」）
  - 行改成图层 `ExportSection` 同款卡片（`S.card` / border / radius / 选中左 rail），主行：id、`N 文件` badge、`当前有效/已过期` badge、`已交付` badge、文件夹；次行：画面摘要 + 时间
  - 补上场景导出的文件数；只保留一个选择控件；过期仍可看文件夹
- `ExportDirPanel.js` 拆为 `ExportDirControl`（按钮 + 弹窗）和 `ExportDirHistory`（历史）；文件改名 `ExportDirControl.js`
  - 「导出到目录…」按钮从历史下面挪进主操作栏/交付动作组（精灵、导演台、图层统一）
  - 三端统一文案「导出到目录…」；zip 仍是「导出 zip 到目录…」；去掉按钮旁常驻注释
  - 图层 `DeliverSection` 也改用共享 `ExportPicker`，并接收 `fileExportAction`
- 文档同步；render-probe 29 个组件；**187 单元 / 73 文件**，21 门禁全过；本地 `dev` 5.40.86（未推 GitHub）

## 5.40.85

**精灵 / 导演台导出历史版本列表：看全部导出、选择任意有效版本交付或导出到目录。**

- UI 新 `ExportHistoryPanel` + `useExportSelection`：列出 `detail.stages` 的 `export.results`（时间倒序），显示 `sr-` id、当前有效/已过期（按 `deliverableDigest` = 当前确认 digest，不按新旧）、已交付标记、文件/画面摘要、时间、打开导出文件夹
- 精灵/导演台视图引入 `selectedExportId`：默认最新导出；新导出后回到最新；点「选择」可切旧导出
  - `exportCurrent` / `deliveredCurrent` / facts / `onDeliver` / `ExportDirPanel` 的 exportId 全部改为跟随选中导出
  - 过期导出仍可「打开文件夹」，但交付/导出到目录按钮禁用
  - 已交付判断改为选中导出是否存在于 deliver 阶段（不再只看 lastDeliver/lastExport）
- 数据/后端零改动（导出列表与 digest 都在现成 export 结果里）；图层原导出段保持不变
- 测试新增 `tests/export-history.test.mjs`（digest 有效性），render probe 新增 `ExportHistoryPanel`；**187 单元 / 73 文件**，21 门禁
- 本版按 GitHub 推进规约只留本地 `dev`，不推公开仓库

## 5.40.84

**交付 → 导出到目录（files 模式）：把导出文件按原相对路径直接落到目录，并给管线一个无状态的 `task_export_to_dir`。**

- 新 `lib/domain/export-dir.js`：
  - `exportToExactDirectory({workspaceDir,task,exportId,dir})`：精确目标目录、无状态（只读工作区，不改 task/确认/历史）、写 `deliver.json` 回执；`dir` 须绝对路径且不存在或为空；同一导出重试同一目录按回执幂等复用
  - `exportToNewSubdirectory({parentDir,name})`：UI 用，在父目录下新建唯一子目录（默认 `<taskId>-<exportId>`，同名自动 `-2`），记录到 `task.fileExports` + `tasks/<id>/export-dir/ed-NNNN.json`
  - 文件来自导出记录的 `files` 清单（不是递归乱打包）；拒绝越界路径、非空异源目录、包含 `deliver.json` 的冲突导出；写临时目录后 rename
- 新工具 **`task_export_to_dir`**：可显式传 `workspaceDir` + `taskId` + `exportId` + `dir`，不依赖 session 当前选中项；返回 `dir / exportId / deliverableDigest / files(sha256) / deliver.json`；工具数 45→46
- 新路由 `exportdir`（UI 以父目录 + 新建子目录调用）；`buildTaskDetail` 暴露 `fileExports`
- UI 新 `ExportDirPanel`：接精灵/导演台/图层交付段。填父目录（按 workspace 复用图层的目录记忆）→ 新建子目录 → 散写导出文件 + `deliver.json`；结果与历史可打开文件夹。默认 `<task>-<exportId>`；已有同名自动编号
- `task_publish` zip 保持为另一个动作；图层原按钮改名「导出 zip 到目录…」，新的 files 入口为「导出文件到目录…」；精灵/导演台为「导出到目录…」
- 文档：README、SCENE_COOKBOOK、scene/layer-stack skills、`docs/TOOLS.md`、ARCHITECTURE
- 测试：新增 `tests/export-to-dir.test.mjs`（3 例：纯 files / UI 子目录+历史+过期 / 显式 workspaceDir 的工具）；合计 **186 单元 / 72 文件**，21 门禁
- 说明：本版按 GitHub 推进规约只留本地 `dev`，不推公开仓库

## 5.40.83

**批量资产导入 + 导演台秒糖/时间换算（B-55/B-56）：多文件一次入池，秒/时间码交给宿主统一变帧。**

- 新 `asset_import_many`：`items`（path 或 `{path,alias,name,role,tags,status,notes}`）或 `paths[]` 简写；逐项 sha 去重、逐项成功/失败、返回 `assetId/version/created/durationMs`；整批一次 commit；单次最多 100；同批/重试幂等复用
- 新 `lib/domain/scene-time.js`：解析秒数 / `0.75s` / `mm:ss.mmm` / `hh:mm:ss.mmm`；四舍五入到最近帧（.5 向上）；半开区间 `[startFrame, endFrameExclusive)`；`rangeToFrames` / `timeToFrame` / `durationToFrames` / `expandFrameRange`
- `scene_apply` 的 `add_clip`、`update_clip.patch` 接受 `startSec/durationSec/endSec/inSec` 秒糖：Host 统一换算，帧字段仍是落盘 canonical；同给帧+秒必须一致、超场景时长拒绝；video 的 `inSec`→`sourceInMs`
- 新只读工具 `scene_time`：`taskId`（或 `fps`）+ `times/ranges/expand` → `frame` / `startFrame` / `endFrameExclusive` / `durationFrames`，越界/非法时间给 problems
- UI `ClipInspector` 用同一 `frameToSeconds/formatSeconds` 显示「按秒：start → end（duration，fps）」；帧段编辑时实时更新
- 文档：SCENE_COOKBOOK §2、scene/layer-stack/assets skills、README；`docs/TOOLS.md` 重生成 **45 个工具**（+2）；**183 单元（71 文件）**，21 门禁
- 工具面：新增 `asset_import_many` 与 `scene_time`；`asset_import` 描述指向批量入口

## 5.40.82

**GitHub 开源首发：公开仓库、README 首个 5s 开场示例、示例源文件与包元数据。**

- `examples/dafeiyu-opening/`：从试跑工作区精选的 animatic 级 scene 示例（final.mp4 / cover / contact sheet / 导出记录 / 4 个 code layer / motion / L0 脚本），不含 trial 的 workbench/日志/本机路径；README 明示非正式美术终稿、静音、非一键导入
- README：顶部 CI badge、示例预览链接、真实 clone/build 安装路径、Scene Cookbook 与示例入口；修复字面量 `\n`
- package.json：真实 GitHub repository/homepage/bugs URL，`private:false`；LICENSE 版权名统一为 Asset Studio contributors
- PM、旧 spec 原始草稿、内部发布文档与维护者 skills 移到私有 PM 仓库；公开树只保留源码、用户文档、测试、公开 skills 与示例；`.gitignore` 加 `pm/`；README 的发布操作链接改为 `CONTRIBUTING.md`
- package `files` 增加公开的 `skills/` 与 `CHANGELOG.md`（此前 tarball 不含智能体使用说明）
- 开源 CI：workflow 使用 Node 22（pnpm 11.28 需 ≥22.13）；`pnpm-workspace.yaml` 用 pnpm 11 `allowBuilds.esbuild: true` 批准 esbuild postinstall；安装 Python 3.12 + Pillow/numpy + ffmpeg 跑完整单测
- 无运行时行为变化；**179 单元（69 文件）**，21 门禁，43 工具；CI 11/11

## 5.40.81

**ComfyUI 生命周期 v0（B-54）：按需静默启动 → 等就绪 → 任务 lease → 空闲 `/free` + 停止；路径全部变量化。**

- 新 `lib/ops/comfy-lifecycle.js`：ensure（spawn hidden / system_stats 轮询 / 并发合并 / 失败日志 tail）；stop（queue 检查 → /free → SIGTERM → 确认端口关）；begin/end lease（最后释放后 grace 自动停）；只停本插件启动的 owned 服务，不误杀外部
- `runCapability`（同步/异步 job）与 `runSplitTask`：manifest 或 decl 声明 service 时自动包 ComfyUI lease，finally 释放；`ASSET_STUDIO_COMFY_AUTO_START=0` 可关闭
- `assets_comfy` 新 `ensure` / `stop`（stop 默认队列非空拒绝，force 可跳过）；status 含 lifecycle
- 配置：`comfyAutoStart / comfyStopWhenIdle / comfyIdleGraceMs / comfyStartTimeoutMs / comfyStartArgs`（默认 `--lowvram`），环境变量 `ASSET_STUDIO_COMFY_*` 可覆盖；无默认本机路径
- 新 `tests/comfy-lifecycle.test.mjs`：fake main.py 真被隐藏拉起并自动停止；外部服务 stop 被拒；**179 单元（69 文件）**，21 门禁，43 工具
- 本机真机验证：ensure 静默启动成功（33.3s）→ stop `/free`+SIGTERM 成功，端口关闭
- PM：B-54 关闭；计划 `plans/comfyui-lifecycle-v1.md`

## 5.40.80

**ComfyUI 环境三态（B-53）：已安装未启动 → 黄色「环境待就绪」，不再与「从未安装」同为红色缺失。**

- 新 `comfyInstallEvidence(cfg)`：从 env/config/scanDirs 找有 `main.py` 的安装并校验 Python；不写死路径
- `doctor` 服务检查：可达→ready；连不上但可启动→`warn`/`stopped`；无安装或无 Python→`fail`/`missing`；节点/模型缺失仍 fail
- 能力矩阵：service warn→capability `warn` + `pending[]`；顶层 `degraded` summary「ComfyUI 服务（已安装未启动）」，返回 `comfyState`
- `assets_comfy status` 三态；EnvModal 顶部按 level 着色，黄色待启动行/「N 项待启动」，Panel degraded 文案「环境待就绪」
- DEFAULTS 增 `comfyDir / comfyPython / comfyStartArgs`（纯配置，无默认本机路径）
- 新 `tests/comfy-readiness.test.mjs`；**177 单元（68 文件）**，21 门禁，43 工具
- 本机实测：配置 `comfyDir` 有 `main.py` 且 portable Python 存在 → `level=degraded, comfyState=stopped, split:warn`；其余能力 ok
- PM：B-53 关闭，B-54（ensure/stop + lease 自动生命周期）Active

## 5.40.79

**asset-studio skill 按 deliverableKind 路由（B-52）：入口 10,947→2,886 chars，scene/sprite/layer 只读对应 reference。**

- `skills/asset-studio/SKILL.md` 改为 router + 通用三流协议 + 工具速查；`references/layer-stack.md`、`sprite.md`、`scene.md` 分别承载细节
- `references/scene-cookbook.md` 是 `docs/SCENE_COOKBOOK.md` 的 skill 内副本（安装 skill 基目录不同）；测试保证一致
- 文件字符量：router+layer 6,557（-40.1%）· router+sprite 5,371（-50.9%）· router+scene 7,078（-35.3%）；scene 读 cookbook 11,641，但原试跑为 skill 6.8k+源码约29.7k（需重跑实测）
- 更新三流新读面（task_status / layer_get/review / sprite_get/review）与 5.40.78 修复
- 新 `tests/skill-router.test.mjs`；**176 单元（67 文件）**，21 门禁，43 工具

## 5.40.78

**真实试跑反馈修复第1刀（B-48~51）：scene code alpha 语义对齐、前置校验、group 验收不再使确认过期、重复回执压缩与 Scene Cookbook。**

- `render_scene._draw_paint`：半透明 code ops 改为透明 overlay + alpha_composite（source-over）对齐 Canvas globalAlpha；不再出现 alpha 变黑块
- validator：stroke-only circle/rect 合法；shape 至少 fill|stroke；add/update code layer 写入前逐帧校验，错误不再等到 scene_review，且不改 revision/旧代码
- scene digest 排除 groups（goal/status/acceptance/note 是过程元数据）；`sceneLegacyDigestOf` 兼容旧决策和旧 checkpoint；scene_status/taskProgress/deliver 接受旧 decision digest；旧 trial t-001 升级后仍 6/6，无需重确认
- task_status/scene_status 目标摘要 260→100 字；task_brief 不重印全文；task_confirm 不重印 note（记字数）
- 新 `docs/SCENE_COOKBOOK.md`；工具描述补 alpha/验证时机/group digest 语义
- 新 `tests/scene-code-fixes.test.mjs`；scene-status/task-status 加回归断言；**175 单元（66 文件）**，21 门禁，43 工具
- PM：B-48~51 关闭，B-52（skill 按 deliverableKind 精简）Active；web_fetch 噪声归 harness 外部；collection 证据不足不做

## 5.40.77

**图层流读面补齐（B-47）：layer_get（outline / round / item / diff）+ layer_review（轮次 contact sheet + 结构事实 + 偏移审计摘要）。**

- layer_get outline：最近12轮骨架/层数/kept + keeps；round/item：单层 abs/sha/尺寸/trim/kept/pending；diff：默认前→最新按 index union 给 added/removed/changed/unchanged
- layer_review：checker contact sheet；default 最新轮全层 ≤24，indexes/cols/tileWidth/force 可调；facts 给 alpha coverage、bbox、缺失/空层、keptIndexes、bytes；附 task_audit 摘要；缓存 `tasks/<t>/layers/review/sheet-*`
- 新 `lib/domain/layer-read.js`、`lib/domain/layer-review.js`、`engines/scene-render/layer_review.py`；工具数 41→43
- 测试新 `tests/layer-read.test.mjs`；**173 单元（65 文件）**，21 门禁
- 三流读面协议 L0 task_status + L1/L2 scene_get/sprite_get/layer_get + L3 scene_review/sprite_review/layer_review 已齐；剩余 PM 仅旧 UX/文档债务

## 5.40.76

**精灵流读面补齐（B-46）：新增 sprite_get（overview / 变化区间 / 分页帧 / 单帧）与 sprite_review（contact sheet + 结构事实）。**

- `sprite_get`：overview 显示 spec/版本/digest/变化区间预览/缺失/dirty/待保存；`detail:"list", kind:"ranges"` 连续变化帧；kind:"frames" 分页；`detail:"item", frameIndex` 单帧 revision/pending
- `sprite_review`：Pillow 生成 checker 底 contact sheet（≤12，默认 0/25/50/75/末帧+变化/待保存；tileWidth 默认 canvas 宽）；facts 含 alphaCoverage、bboxRanges、loopSeam、uniqueFrameCount、changed/pending 等，缓存到 tasks/<t>/sprite/review/sheet-*
- 明确“事实不是审美通过”；不自动 pass/fail；不写帧/版本；`character-sprite-h3` 阈值仍在 skill
- 新 `engines/scene-render/sprite_review.py`、`lib/domain/sprite-read.js`、`lib/domain/sprite-review.js`；工具数 39→41
- 测试：deliverable-sprite 扩 sprite_read/review 与改帧后 changed range；**172 单元（64 文件）**，21 门禁

## 5.40.75

**三流统一决策卡 v1（B-45）：新增 task_status，图层 / 精灵 / 导演台返回同一「digest → completion gates → 唯一 nextAction」结构。**

- 新 `lib/domain/task-status.js`：scene 委托 computeSceneStatus（含 group gate/review-groups）；layer-stack/sprite 用 deliverableState + taskProgress 的 gates 并映射 nextAction 到 task_input/task_run/task_confirm/task_export/task_deliver 等
- 新工具 `task_status({taskId})`（第39个）+ `renderTaskStatus` 中文决策卡；facts 带 decision/export/deliver ID、stageCounts；sprite 带 spec；layer 带 rounds/keeps
- 测试：新 `tests/task-status.test.mjs` + scene-status/deliverable-sprite 断言；**172 单元（64 文件）**，21 门禁，39 工具；docs/TOOLS.md 同步
- 协议仍分层：L0 决策卡已统一；L1 中层概览/L2 单项/L3 review 证据后续（B-46 sprite_review、B-47 layer outline）

## 5.40.74

**导演台 2.5D 透视层 v1（B-44）：视觉 clip 在现有 2D 场景里获得 z、俯仰/偏航和透视，Canvas 预览与 Pillow 导出走同一投影定义。**

- transform 增可选 `z / rotationX / rotationY / perspective`；旧 clip / 旧 digest 不变；z 不参与叠放排序
- 新 `lib/domain/scene-25d.js`（projectClipPoint/projectClipQuad/projectedClipBBox/validateDepthTransform）；`scene-motion.js` 与 `scene_motion_probe` 支持四个新字段
- Canvas `client/src/views/scene-25d.js` 10×10 mesh 投影预览；`render_scene.py` 用同四角求 homography 走 Pillow PERSPECTIVE；ClipInspector 增四个字段/tooltip
- `tests/scene-25d.test.mjs`：投影四角、motion/probe、scene_review、confirm、export MP4；全量 **171 单元（63 文件）**，21 门禁，38 工具
- 定位边界：2.5D only；无共享相机/z-sort/网格/光照；真 3D 由专业软件产视频后经 video asset 导入；v1 仅 scene.clips，非 actorClips/codeLayers

## 5.40.73

**video clip v0（B-42）：视频资产直接进 scene 视觉轨，按 scene fps 抽帧缓存 → Canvas 预览 / scene_review / MP4 导出同一套帧。**

- `VISUAL_TYPES` 加 video；`add_clip video` 自动算 duration，支持 `sourceInMs`(ms)/speed/loop once|loop/startFrame/durationFrames/transform/opacity/...；`update_clip` 可改 sourceInMs
- 新 `lib/domain/scene-video-frames.js`：按 video sha+sourceInMs+speed+fps 缓存 ffmpeg PNG 到 tasks/<t>/scene/video-cache；sceneTaskView 附 videoFrames；Canvas 按 safeFrame 帧图绘制；sceneRenderPlan → render_scene.py draw_visual_frame 用 videoFrames；scene_review 同源
- UI：素材下拉「▶ 视频 · 时长」；video clip 的 inFrame 字段变为 sourceInMs（毫秒）；assetChoices 含 video
- ffmpeg 抽帧通过注入的 `exec.js runBinarySync`（io/engine.js 提供 spawnSync），domain 不直接 child_process；新增引擎接口
- `tests/video-assets.test.mjs` 扩真实视频 clip 全链路：loop 回绕、sourceInMs100+speed2 重抽、scene_review、confirm、export MP4 8帧
- 全量 **170 单元（62 文件）**，21 门禁，38 工具；B-42 关闭；B-43 通用 video→sprite 后否决（改本地来源专用 skill，D-078）
- 边界：原声未混入、无 hold-last/sourceOutMs/crop、全分辨率 PNG 缓存

## 5.40.72

**video asset v0（B-41）：视频作为正式资产进入资产池；ffprobe 元数据、sha 去重、版本类型校验、资产库视频筛选。**

- 新 `lib/core/video-assets.js`：VIDEO_EXT(.mp4/.mov/.m4v/.mkv/.avi) + probeVideoFile；metadata durationMs/w/h/fps/fpsRational/frameCount/rotation/codec/pixFmt/container/bitRate/mime/hasAudio/audioCodec/sampleRate/channels
- `asset_import` 自动认 video assetType，音频/图片不变；`addAssetVersion` 拒绝跨类型追加；`asset_list` 支持 video 和元数据；compactAsset 输出 video facts
- AssetLibrary 增「视频」类型筛选，视频条目 ▶ 占位与时长/fps/编码/有无原声说明
- 新 `tests/video-assets.test.mjs`（真实 h264+aac mp4）；全量 **170 单元（62 文件）**，21 门禁，38 工具
- PM：B-41 关闭；B-42 video clip Active（B-43 video→sprite 后否决，改本地来源专用 skill；`plans/director-video-assets.md`）
- 边界：video 现在只在资产池，尚未进 scene；.webm 仍按 audio，poster/转码/抽帧未做

## 5.40.71

**导演台 group goal/status/acceptance v1：shot 目标与验收项，接入 scene_status 分组 gate 和 review-groups nextAction。**

- set_group 新增 goal（≤500）/status（planned|in_progress|review|done|blocked）/acceptance（≤24 条；{id?,text,state:pending|pass|fail,note?}，可字符串简写）；非法 status/state 拒绝且不推进 revision
- sceneGroupSummaries 增 goal/status/statusLabel/acceptance{total,passed,pending,failed}；overview/group summary 显示状态、目标、验收通过数；group item 逐条列验收项
- scene_status 新增 facts.groupProgress；有验收项或 blocked 时新增 group-acceptance gate（全部 pass 且无 blocked），未通过则 nextAction=review-groups（在 confirm 前）；无分组时 t-013 仍5/5
- 测试 scene-read/scene-status 扩 group acceptance；**169 单元（61 文件）**，21 门禁，38 工具
- B-40 关闭；完成度闭环 workstream B-37~B-40 全部关闭

## 5.40.70

**导演台 checkpoint / append-only scene_restore：命名存点、恢复源文件+scene、新 revision 不倒退。**

- 新 `lib/domain/scene-checkpoint.js` + 工具 `scene_checkpoint`（create/list，cp-NNNN）与 `scene_restore`（第37–38工具）
- checkpoint 存规范化 scene + 所有 motion/code 源文件文本+sha（`tasks/<t>/scene/checkpoints/`），不存 motionFrames；create 不改 revision
- restore：自动为当前状态建 `pre-restore rN` 安全点 → 校验 sha → 写回源文件 → 还原 scene 并 `revision=当前+1`（append-only）→ 重算 snapshot 校验 digest == checkpoint.digest → 写 diff history。可再次 restore 安全点回退
- write-scope：scene_checkpoint create / scene_restore 入队；scene_checkpoint list 只读
- `tests/scene-checkpoint.test.mjs` 新；**169 单元（61 文件）**，21 门禁，38 工具
- PM B-39 关闭；workstream 余 B-40；详见 `plans/director-checkpoints-v1.md`

## 5.40.69

**导演台全片低成本评审 v0：scene_review = 同导出的采样 contact sheet + coverage/QA facts/warnings。**

- 新 `lib/domain/scene-review.js` + `engines/scene-render/scene_review.py` + 第36工具 `scene_review`；默认5帧（0/25/50/75/末帧），≤12；输入可指定 frames/cols/tileWidth/force
- 使用导出同款 Pillow `draw_visual_frame`；不需要确认、不编 MP4、不改 scene；图写 tasks/<t>/scene/review/sheet-<hash>.png（同输入缓存）+小json；返回 sheetPath 供 read_image
- QA facts：visual/audio coverage、首末可见帧、gaps、problems、motion 摘要、warnings（empty scene/no visual/blank ranges/partial coverage/no audio 等）；透明背景按导出一致压黑
- t-013 实测 contact sheet 1440×598、f0/30/60/90/119，visual 120/120 覆盖，首可见f0 末f119，motion clip-2 f1–f116；仅 info 无音频；图片110KB
- 测试：scene-read 扩真实 Python 渲染、sheet 存在、缓存命中；**168 单元（60 文件）**，21 门禁，36 工具；B-38 关闭
- 边界：低成本预审，不是最终审美/音画逐帧验收；不检整段实际播放

## 5.40.68

**导演台成片完成度闭环 v0：新只读 scene_status 回答「在哪版 / 缺什么 / 下一步」。**

- 新 `lib/domain/scene-status.js` + 第 35 个工具 `scene_status {taskId}`；不渲染/不导出/不改 scene
- 5 个交付闭环 gate：content / references / confirm / export / deliver；facts 含 revision/digest、brief、decision/exportId、exportCurrent/deliverCurrent、计数
- 唯一 nextAction（add-content / fix-problems / confirm / export / deliver / done）带 tool+args；文本写明「交付闭环 ≠ 创意验收」，不把未验证当通过
- PM 纳入完成度闭环 workstream：B-37 关闭（5.40.68），B-38 全片 QA、B-39 checkpoint/restore、B-40 shot goal 语义列 Active，见 `pm/plans/director-completion-loop.md`
- `tests/scene-status.test.mjs` 新；**168 单元（60 文件）**，21 门禁，35 工具；tool-surface 计数更新
- t-013 即时只读：5/5，dc-0001 / sr-0040 / sr-0041 当前一致

## 5.40.67

**导演台跨 revision diff 查询 + 逐 clip snapshot 依赖缓存 / actor trace 缓存。**

- 新 `lib/domain/scene-diff.js`：每次 apply 写 before/after 小 manifest 到 `tasks/<t>/scene/revisions.json`（保留24）；只有 branches/groups/节点 id+digest，不含 frames/源码/snapshot
- `scene_get detail:"diff"`，可选 `sinceRevision`（默认上一个记录）：分支变化、逐 kind 节点 added/modified/removed、groups added/modified/removed，短文本
- `sceneClipSnapshotCache`（≤800）：key=clip 规范化+context(fps/duration/canvas/assetsStamp/workspace)+motion 内容；命中直接复整 snapshot clip（resolved/problems/motion.frames 不重算）；改 group 时 clip 对象严格复用
- `sceneActorTraceCache`（≤100）：按 fps/duration/actors/actorClips/events 缓存 trace；sceneTaskView/state/confirm/export 共用
- `sceneSnapshotCacheInfo()` 增加 clipHits/clipMisses/actorTraceHits/actorTraceMisses/clipSnapshotSize
- `tests/scene-read.test.mjs` 扩 diff manifest/expected removed group/clip cache strictEqual/traceHits；**167 单元（59 文件）**，21 门禁，34 工具
- 边界：diff 历史从本版首次 apply 开始，结构级不是字段级；缓存进程内，不持久；剩余 resolve 未逐节点

## 5.40.66

**导演台 shot/group 数据树 v1：scene.groups 成员引用/父子树，scene_get 可分组下钻，改组成员会进 changedBranches/changedGroups。**

- 新 `lib/domain/scene-groups.js`：`sceneGroupSummaries`（byKind / childGroupIds / subtreeMemberCount / 递归成员+子组内容 digest / missingMembers）；`describeGroupChanges`
- `scene.groups` = [{groupId,name,parentId,members}]；仅非空时进 snapshot（旧 digest 不变）；`sceneTaskView.groups` + `groupSummaries`
- `scene_apply` 新 `set_group {groupId,name?,parentId?,members?}` / `remove_group {groupId}`：校验 groupId、父组存在、无环、成员存在且唯一归属（8 类 scene item id）；remove reparent 子组
- `scene_get overview` 显示顶层 group 摘要（≤3）；`detail:"list",kind:"groups"` 分页；`detail:"item",id:group` 显示成员（≤60 + 省略计数）；第 9 条固定分支 `groups`
- `scene_apply` 回执新增 `changedGroups` 文本；`changedBranches` 包含 groups
- `tests/scene-read.test.mjs` 扩组树/校验/回执；**167 单元（59 文件）**，21 门禁，34 工具
- 边界：不影响渲染；UI 尚未画组树；跨 revision diff 与逐 clip resolve/trace 依赖缓存未做（后续）

## 5.40.65

**导演台上下文规模 v2：8 条固定分支摘要、scene_apply 只报变动分支、snapshot / motionFrames 进程内缓存。**

- 新 `lib/domain/scene-branches.js`：clips/audioClips/codeLayers/actors/actorClips/events/lipTracks/cues 每支 count+detail+digest（canonical sha256）；`sceneTaskView.branchSummaries`；`scene_get overview` 的分支摘要行动态显示（t-013 视觉 2 含动作脚本1）
- `scene_apply` before/after 分支 diff → 回执 `changedBranches` / `branchChangeText` / `branches`；文本只加 `变动分支：…`，无变化为「无（内容未变）」；原有 changed IDs/问题摘要保留
- `buildSceneSnapshot` 进程内 LRU8：key 包含 scene 规范化全文、canvas、taskId、motion/code 文件内容、assets 树 size/mtime；同输入返回同对象；改 revision/改脚本/删资产会失效（缺引用测试仍过）
- `evaluateClipMotionFrames` 的 frames 按 sha+clip 参数+canvas/fps 缓存 LRU300：只改 locked 时 snapshot miss、motionFrames 数组复用；改脚本 clip 键变化重算
- `tests/scene-read.test.mjs` 扩分支/缓存用例；全量 **167 单元（59 文件）**，21 门禁，34 工具
- 边界：分支是固定 kind，不是用户 shot/group 树；cache 是进程内非持久；一次改动仍全场景组装/问题扫描，尚未做逐 clip resolve/trace 依赖图级别增量

## 5.40.64

**导演台上下文规模 v1：scene_get 默认 overview，list 分页、item 聚焦；新 scene_motion_probe 做确定性动效断言。**

- `scene_get`：默认 `detail:"overview"`（计数 + 前 5 个视觉 clip 索引 + 问题 + 确认，不吐所有 clip 帧数组/源码）；`detail:"list"` 按 kind 分页 offset/limit≤50；`detail:"item"` 按 id 取单个 clip/codeLayer/actor 等，可 `atFrame` 看有效值，motion 源码仅这一层展开；`detail:"full"` 保留旧完整文本
- 新 `scene_motion_probe`（34 个工具）：`samples` 默认 f0/25/50/75/末帧；返回 first/lastVisibleFrame、scale/opacity 极值、每帧 state(scale0/opacity0/outside/partial/inside/hidden/unknown-size)+center+AABB；`expect.visibleAt/invisibleAt/fullyOutAt/nonDecreasing/minScale/maxScale/minOpacity/maxOpacity` 只列 failures；旋转后 AABB，不判 alpha；计算按 motion sha/params/时间/canvas 复合键进程内缓存
- `scene_apply` 回执补 problemCount/问题摘要；task_get 指引改读 overview/item + probe
- `tests/scene-read.test.mjs` 新增；**167 单元（59 文件）**，21 门禁，34 工具，docs/TOOLS.md 已更新
- 实测 t-013（只读）：overview 438 字符；probe 见 f1–f116（116 帧），scale 0→3，f30 inside、f60 scale1.5189、f90 partial、f119 outside；expect visibleAt[30,60]+fullyOutAt[119]+nonDecreasing scale = PASS 4/4
- 边界：尚未引入 shot/group 树/跨 revision diff/增量 snapshot；Host 仍全量求值，此版只收窄模型读到的信息

## 5.40.63

**导演台画布体验 v1：空帧诊断和跳转、动作脚本当前帧有效值与路径虚线、Canvas 点选 + 拖动位置。**

- 空帧 overlay：逐 clip 解释 hidden / before / after / scale0 / opacity0，显示覆盖范围；扫描首个可见帧给「跳到首个可见帧 fN」按钮；没有可见内容时提示检查素材/duration/visible
- ClipInspector 对 motion clip 显示「当前帧 fN 有效值」（x/y/scale/rotation/opacity 来自 motionFrames[localFrame]）+ 路径摘要；选中 clip 时 Canvas 叠所有 motionFrames 的虚线路径 + 首尾 scene-frame 圆点/label（不进导出）
- Canvas 指针交互：按逆 transform 矩形包围盒命中上层可见视觉 clip → 选中；dragPreview 本地实时预览；松手一次 `update_clip {transform:{x,y}}`；Shift 锁轴、≤8 scene px 中心吸附；pointercancel 恢复；motion clip 点击明确提示“位置由动作脚本控制…”，不静默失败；actor* 命中不穿透选背后 clip
- 抽出 client/src/views/scene-view-helpers.js（CLIP_TIPS + clipDrawState/formatValue）；Architecture docs 102 文件；SceneTaskView 795 行 < 800
- gates 21，unit **166（58 文件）**，build 10161 行，33 工具
- 实测（verify t-013）：f0 有效值 → f60 1.52 等随 scrub 更新；路径可见；拖阿策 60,20 屏幕 px → x320 y-106 → 确认过期 → 用 scene_apply 还原 x0 y0 后 dc-0001 恢复；临时 duration1 时 f60 空帧能看到覆盖范围并点击跳转 f0；临时隐藏两个 clip 能看到 hidden 原因；帧60点击 motion clip 得到阻止拖动消息；最终 state 还原 rev21，确认 dc-0001 / 导出 sr-0040 / 交付 sr-0041 有效
- 版本说明：5.40.61 / 5.40.62 是内部构建（路径标签绝对帧修正 / .62 client 刷新 skip-same-build），未对外发布；最终发行 5.40.63

## 5.40.60

**导演台 clip 动作脚本 v0：视觉 clip 可挂一段逐帧 JS，返回 {x,y,scale,rotation,opacity}；Host 把全帧求值写进 snapshot，Canvas 预览与 MP4 导出共用同一 motionFrames。**

- `clip.motion = {file:'tasks/<t>/scene/motion/<clipId>.js', params}`；`scene_apply` 新 `set_clip_motion {clipId,code,params?}` / `remove_clip_motion {clipId}`；脚本 args 含 frame/localFrame/durationFrames/sceneDurationFrames/fps/width/height/clipId/params/base；支持部分返回，未返回用 base；scale 0–20 / opacity0–1 / 未知字段拒绝；文件 ≤64KB；写入前全帧试算
- `buildSceneSnapshot` 读 sha + 求全帧 → snapshot `clip.motion.frames`，sha/frames 入 digest；运行错误/缺文件 → problems 阻止确认
- Canvas 用 motionFrames[local]；sceneRenderPlan 带 motionFrames；Pillow render_scene.py 按帧取 transform/opacity，scale0 跳过并修掉 `or 1` 把0变1的坑
- UI meta 显示「+1 动作脚本」；ClipInspector 显示动作脚本 file/帧数 + 「查看动作脚本」展开源码（并提示覆盖 transform/opacity）；scene_get 输出 script sha、f0→末帧摘要与源码
- 测试 `tests/scene-motion.test.mjs` 新增；**166 单元（58 文件）**，21 门禁，33 工具
- t-013 实际需求落地：clip-2 H3 金橙发光能量团 120 帧三次贝塞尔 P0(120,1020)→P3(2180,-840)，scale 0→3（smoothstep），f0 仅阿策，f30 左下小光点，f60 人物身后放大，f91 右上，f119 完全出画；rev15 → dc-0001 → sr-0040（1920×1080/24fps/120帧/4 文件 1406.3KB）→ sr-0041；MP4 抽帧验证一致
- 边界：动作脚本仅视觉 clips；无 UI 关键帧曲线编辑器，v0 由 agent 写 JS；脚本可信非沙箱；motionFrames 全量入 snapshot，可较大

## 5.40.59

**导演台增加「交给智能体」按钮：一键复制带工作区、taskId、当前帧/revision、选中 clip 和 `需求：` 行的交接文本；用户直接粘贴到对话后补需求。**

- SceneTaskView 标题行右侧新增 `Btn`（data-probe=scene-handoff-copy）；TaskDetail 给 SceneTaskView 补传 `workspaceDir: detailWs, copyText`
- 复制走 app 的 Clipboard API + execCommand fallback；只写剪贴板，不写 scene，不改 revision/digest/确认
- clipboard 实测含 `[asset-studio] 导演台 · t-013 · revision 10`、`工作区：D:\item\dsh\workspaces\verify-workspace`、`任务：t-013`、`导演台：scene · 当前帧 0 / 119 · revision 10`、`需求：`；有选中 clip 时会加 `选中：<clipId> · <label>`
- 构建 9955 行；gates 21；unit 165；不改工具/路由

## 5.40.58

**导演台 ClipInspector 字段 tooltip：startFrame / durationFrames / inFrame / speed / gainDb / x / y / scale / rotation° / opacity / loop / 可见 / 锁定 都加主题化 `ⓘ` 悬停/聚焦说明。**

- `SceneTaskView.js`：`CLIP_TIPS` + `TipMark`、`DraftField` 支持 `tip`，标签本身包 `Tip`（不用原生 title）；Checkbox 行旁挂独立 ⓘ 不误触勾选
- 不再猜字段：说明包含坐标原点/正方向、旋转方向、单次 loop 语义、dB 换算、visible 是否影响导出、locked 当前仅禁止删除等实际语义
- 不改数据契约/工具（33）/路由；构建 9940 行；gates 21；unit 165（57 文件）
- 认证 DSH UI 5.40.58：t-013 视觉 clip 选中后所有字段 ⓘ 可见；hover startFrame 出现中文 tooltip

## 5.40.57

**导演台口型嘴位锚点 v0：嘴位不再固定一个 slot，可按 actor state + sprite 源帧 index 给每帧 anchor；hop 等头部移动的身体帧里口型继续贴脸。**

- `actor.mouth.anchors`：`{state:{x,y}}` 静态或 `{state:[[x,y],...]}` 逐源帧；缺省回退 `mouth.slot`；数组长度必须 = 该 state sprite frameCount（set_actor 校验，snapshot 复检进 problems）
- `scene-mouth.js` 新 `mouthAnchorAt` + `mouthSlotOffset` 第三参 anchor；Canvas 使用 `sceneTaskView.actorClips[].mouthAnchors`；export plan 同一个 `actorSpriteFrame`→anchor→scale/rotation 变换；scene_get 打 anchor 轨摘要，UI actor 行追加 `anchor(x,y)`
- anchors 入 digest → 5.40.56 旧确认过期需重签
- `tests/scene-mouth.test.mjs` 扩 anchor（idle 12→4 源帧、无 state fallback、frame30 transform 11,5、错误长度拒绝）；全量 **165 单元（57 文件）**，21 门禁，33 工具
- e2e t-015 rev4：actor 加 hop=as-0185@v1 once，HOP@12 / ANIM_END@36；mouth.anchors.hop +12 嘴位；dc-0002 → sr-0052（462.3KB）→ sr-0053；8 帧对照看到 hop 高/低嘴随头动；DSH UI frame30 `hop(s18) · mouth open · lip-1 · anchor(-11,-5)`
- 边界：anchor 只 x/y（无每帧 rotation/scale）；automatic anchor from vision 未做；初次播放未缓存帧的图片异步加载短暂缺 body 为已知预览问题

## 5.40.56

**导演台口型通道 v0：音频包络 → 口型轨 → actor.mouth patch。Canvas 预览与 MP4 导出都能看到嘴随音量切换；显式 viseme label 轨接口同时就位。**

- `actor.mouth {slot{x,y},default,shapes:{key:image@version}}`；`actorClip.lipTrackId`；插件只给机制，不规定 mouth patch 美术/身体留嘴位
- `scene.lipTracks`（`lib/domain/scene-mouth.js`）：`analyze_lips` 调 `engines/scene-render/audio_levels.py`（ffmpeg 16k mono + RMS 60Hz，p95 normalized，阈值 0.12/0.42 → closed/half/open）；`set_lip_track` 收显式 labels（fps 默认 scene）；`remove_lip_track`
- 采样按 audioClip 的 `startFrame/inFrame/loop/durationFrames` 映射；移动/裁音频口型跟随；缺 label/静音/无轨 → default fallback
- Canvas：body 后立即画 mouth patch；slot 随 actor scale/rotation；sceneRenderPlan 每帧追加 `actor-mouth:<clip>:<frame>` synthetic clip，Pillow 渲染器直接合成
- scene_get 打印 mouth、lip tracks、口型切换帧；task meta 显示口型轨数；UI actor 行显示 `mouth <key> · <lipTrackId>`
- 测试 `tests/scene-mouth.test.mjs`（真实 WAV → ffmpeg/Python 包络 → mouthKeys、手动 labels、fallback、slot offset、renderPlan 顺序、确认有效）：**165 单元（57 文件）**，21 门禁，33 工具
- e2e t-015：640×360 24fps 48 帧；as-0266 2s 音→lip-1 60Hz 120 格；口型 f0 closed → f9 half → f23 open → f38 closed；dc-0001 → sr-0050（435.3KB，4 文件）→ sr-0051；抽帧 0/15/30/42 看到口型切换；认证 DSH 5.40.56 UI 播放至帧28显示 `mouth open · lip-1`
- 迁移：snapshot 新增 lipTracks/mouth/lipTrackId → 5.40.55 场景确认过期需重签
- 边界：只是音量包络（非 ASR/音素口型）；mouth shape 仅 image 资产；slot 固定无 per-frame anchor；P4 状态动作/parity/异步导出仍未做

## 5.40.55

**导演台 Actor v0：身体状态机。scene 里可以定义 actor（状态→pin 版本 sprite）、事件转移、ANIM_END 自动转移，按帧算出确定性轨迹；Canvas 预览与 MP4/WAV 导出都已接通。**

- scene 新 `actors` / `actorClips` / `events`；digest 纳入 → 5.40.53 旧确认会过期需重确认（预期）
- `lib/domain/scene-actors.js`：actorEffectiveLoop、guard 表达式；`simulateActorClip` 每帧先 events 后 non-loop 的 `ANIM_END`，trace `{state,stateFrame}`；guard 错误/状态缺失进入 actorProblems 并阻止确认
- `scene_apply` 新 ops：set_actor / remove_actor / add_actor_clip / update_actor_clip / remove_actor_clip / add_event / remove_event；不新增工具（仍 33）
- scene_get 文本显示定义/状态/转移/实例 trace/事件；task_get / progress 摘要计入 actorClip
- 预览：actor 角色按 trace 选 sprite 帧（sourceFps→sceneFps，loop/once）绘制在视觉 clips 后、code layer 前
- 导出：sceneRenderPlan 把 actor 每帧解析为临时合成 clip，Pillow 渲染器直接消费；manifest/导出回执加 codeLayerCount/actorCount/actorClipCount/eventCount
- 面板「演员 · 状态机」：当前 state/stateFrame、最近转移、按 transition event 生成「发事件 @当前帧」按钮（实际写 add_event，旧确认会过期）
- 测试：`tests/scene-actors.test.mjs` 状态机/guard/ANIM_END/renderPlan/确认过期；单元 **164 / 56 文件**，门禁 21
- e2e t-014（640×360 24fps 48 帧）：idle as-0026@v5 → f12 HOP → hop as-0185@v1(once) → f36 ANIM_END idle；dc-0001 → sr-0048 导出 → sr-0049 交付；抽帧 0/20/40 姿态不同。认证 DSH UI 点 HOP 按钮看到 hop(s0) 与转移日志、旧确认过期；remove_event 后恢复确认
- 边界：只有身体状态机；还没有口型音频通道/audio viseme、状态动作（播放音频/发代码层事件）、actor 全局资产、per-frame anchor、actor 在视觉 clips 之间的 z 序；P0 parity 测试与异步导出 job 仍未做
- 备注：5.40.54 是内部构建号（actor UI 首版出现 undefined `index` 的 client 崩溃，同版重装客户端缓存未刷新）；5.40.55 是修复后正式版本，未单独发布 5.40.54

## 5.40.53

**导演台 v1：舞台改 Canvas；scene 导出变成真正的 final.mp4 + audio.wav + scene.json + manifest.json；智能体可写逐帧代码层丰富视频。**

- `SceneTaskView` 舞台 `<img>` DOM 合成 → `<canvas>` 逻辑分辨率绘制（图片/精灵帧缓存、逐帧重绘、transform/opacity 同语义、Clip 选择仍在时间轴）
- `task_export` for scene：`sceneRenderPlan` → `engines/scene-render/render_scene.py`（Pillow 帧 + numpy 48k 立体声混音 + ffmpeg H.264/AAC）；ffprobe 校验帧数/分辨率；导出目录 4 文件：final.mp4 / audio.wav / scene.json / manifest.json；export 回执带 video/audio 详情
- 音频混音：inFrame/startFrame/durationFrames/loop/gainDb；无音频写静音 WAV；transparent MP4 黑底压平并在 manifest 标记
- scene 新 `codeLayers`：`scene_apply` add/update/remove_code_layer，代码存 `tasks/<task>/scene/code/<layerId>.js`，sha 进 digest；函数体 args 返回 rect/circle/line/polygon/polyline/text draw ops（`lib/domain/scene-code.js` 验证）；Canvas 预览与导出 plan 共用 ops；scene_get 显示代码层与源码
- task_get/progress/scene summary 加 codeLayerCount；UI 显示代码层行与代码错误；按钮改为「导出 MP4 + WAV」并显示 h264/aac 摘要
- 迁移：scene snapshot 加 codeLayers，旧 5.40.52 的确认 digest 会过期，需重新 task_confirm（预期）
- 新测试代码层（写入/更新 digest/过期/ops/导出）；单元 163（55 文件），门禁 21，架构 101，docs/TOOLS 33
- 浏览器实测 t-013 rev3 → dc-0002 → sr-0046（48 帧 640×360 24fps h264/aac；WAV 48k 2ch 2000ms；4 文件 463.5KB）→ 交付 sr-0047；抽帧可见代码层黄色圆/文字/进度条；播放器（认证 DSH 窗口 5542）点播放截图到帧17/0.71s
- 边界：Canvas2D 预览 vs Pillow 导出双后端（语义同，无像素级 parity 门禁）；code layer 非沙箱；无代码音频/关键帧/转场/波形

## 5.40.52

**导演台 v0：第三个交付物 `scene`（带时间的层栈快照），新 `scene_get` / `scene_apply` 工具与舞台+时间轴视图。**

- scene contract：`task.deliverableKind='scene'` + `task.scene{revision,fps,durationFrames,background,clips,audioClips,cues}`；视觉 clip 引用 pin 版本的 image/sprite，音频 clip 引用 audio；整数帧 + x/y/scale/rotation/opacity/visible/locked
- `lib/domain/scene-deliverable.js`：snapshot/digest/state/view/confirm/export/deliver + `applySceneOps`（set_scene / add_clip / update_clip / remove_clip / reorder_clip）；失败/空场景/缺引用不确认
- 注册第三个 deliverable adapter；`task_get`/`task_context`/progress/audit/handoff 增加 scene 摘要；`task_export` 写 scene.json + README；`task_deliver` 写 deliver.json
- 新顶层工具 `scene_get`、`scene_apply`（31→33）；`scene_apply` 入写队列；新 HTTP `op=scene`（52 个 op）
- 面板：新建任务类型目录出现「场景 · 导演台 · 场景」；SceneTaskView 舞台预览（图片/精灵当前帧）、播放控制/逐帧/scrub、视觉与音频时间轴、选中 clip inspector、从资产池加 clip、确认/导出/交付
- 音频可由 `<audio>` 按播放头同步（gainDb→volume，loop）；媒体路由 Range 支持已在前一版
- 新测试 scene-deliverable（2）；单元 162（55 文件），门禁 21，架构 101 文件
- 浏览器实测 t-013：2 视觉 + 1 音频 clip，播放 0.5s → 帧12/音频0.447s，UI 改 duration 46→42 → revision2；确认 dc-0001 → 导出 sr-0044 → 交付 sr-0045
- 说明：v0 只导出 scene.json 快照，不渲染视频/GIF；无关键帧/转场/音频波形

## 5.40.51

**资产池先接受音频：可导入、带时长/采样率/声道事实、可试听、可追版本；导演台的时间线素材就位。**

- 新 `lib/core/audio-assets.js`：wav / mp3 / m4a / aac / ogg / flac / webm 探测（ffprobe + WAV 内置 RIFF 兜底）
- `importAsset`/`addAssetVersion`：音频 → `assetType:'audio'` 版本带 `durationMs/sampleRate/channels/codec/container/bitRate/mime`，默认 role audio；类型错配拒绝；`asset_list` 可 filter audio 并返回摘要
- 面板：资产库「音频」筛选与「导入音频」（目录/粘贴/拖入，ResourcePicker kind audio）；资产详情 `<audio controls>` 试听与事实行；音频可追加版本
- 媒体路由：音频 MIME + HTTP Range 206；`op=upload` 接受音频 dataUrl（≤64MB）；`op=ls&kind=audio` 列音频
- 安全：音频暂不能加入 layer-stack / sprite 输入池（`task_input` 守卫），只进资产池留给导演台
- 新测试 `audio-assets.test.mjs`；单元 160（54 文件），门禁 21
- 浏览器实测：WAV 面板导入 as-0261（1.2s/44.1kHz/单声道），MP3 `asset_import` as-0262（810ms/22.05kHz/2ch）；audio 元素可播放，Range 206 正常

## 5.40.50

**智能体接口 Phase 2：47→31 个顶层工具；18 个低频工具收进 assetstudio_admin + assetstudio_help；能力清单默认摘要。**

- `buildToolSurface` 共用装配（index 注册 + tool-docs 生成）：18 个环境/工作区管理/资产元数据/任务管理工具退出顶层，仅可 `assetstudio_admin({action, params})` 调用；新增 `assetstudio_help({topic?})`（overview / admin / 工具名完整参数）
- 管理入口保留原排队语义；占位 18 个 action 可枚举，嵌套参数照原工具传
- `task_context` capabilities 默认只给 name/kind/input/scope 等（verify t-003：总 5817→4080 字符，caps 2595→858），`capabilityDetails:true` 恢复 paramsHint/script
- skills / README / docs 同步；`docs/TOOLS.md` 31 个
- 新测试 tool-surface（过滤、dispatch、render、help、write queue）；单元 159（53 文件），门禁 21，架构 100
- 真实工具实测：help overview/admin、assetstudio_admin assets_doctor、task_context 摘要均可

## 5.40.49

**智能体接口瘦身 Phase 1：工具面 50→47；task_get 默认轻量卡；压缩待保存/帧历史摘要；明确版本词与乐观版本检查。**

- 删除顶层别名 `task_split` / `capability_route` / `capability_run`，只保留规范名；skill `asset-studio` 同步；写队列补登记 `sprite_frame_restore`
- `task_get` 默认 `detail:'card'`：summary/next/progress/stageSummary/stale/jobs/deliverable/hint，不返回完整 task.stages；`detail:'work'`/`'full'` 可选，旧 `positions:true` 兼容
- `deliverable.version/digest` → `spriteVersion/spriteDigest`；`pendingEdits` 仅 frameIndex/state/baseVersion；`frameHistory` → `{totalFrames,changedFrameCount,changedFrames}`，未改帧不进默认上下文
- `sprite_frame_history` 输出 `frameRevision`/`frameAssetId`…；`sprite_frame_restore` 必填 `expectedSpriteVersion`，不匹配拒绝并要求重读；返回 `spriteVersion/frameRevision`
- 真实任务 task_get 大小：t-001 4,637→684 字符；t-003 22,052→716；精灵任务降幅小（本就阶段少）
- 实测 e2e：task_get 轻卡、history 只有 index3 4版、版本字段改名、expected 3 被拒 / 4 成功→v5
- 单元 158，门禁 21，架构 100 文件；docs/TOOLS.md 47 工具

## 5.40.48

**精灵历史帧 vs 当前帧：并排、叠加、像素差异。**

- 历史回看新增对比模式 Segmented：`仅历史 / 并排 / 叠加 / 差异`
- 并排：旧帧与当前帧同高 300px 等比、pixelated；标题标 R/版本
- 叠加：当前在下、历史叠上，Range 控制历史透明度（0–100，默认50%）
- 差异：canvas 按实际 RGBA 逐点比较，显示 `差异像素 256 / 11136（2.30%）` + 红色改动/淡色未变 diff 图
- 对比模式关闭舞台点击放大；切回仅历史恢复。切帧/播放/返回当前/恢复自动清对比状态
- controls 新增共享 Range primitive（原生 input 禁写入门禁通过）
- 实测 e2e：t-012 v4 / index3 选 R1 → 并排/叠加(15%)/差异正常；截图检查通过
- 单元 158，门禁 21，架构 100 文件

## 5.40.47

**精灵 pending / 帧历史对智能体可见；新增 sprite_frame_history、sprite_frame_restore 工具。**

- `task_get` / `task_context` 的 `deliverable` 增 `pendingEdits` 与 `frameHistory` 摘要（revisionCount/currentRevision/currentSha256）
- summary/render 增 `待保存 N 帧` / `有帧历史 N 帧`
- `sprite_frame_history({taskId, frameIndex?})`：无 frameIndex 返回所有帧摘要；给 frameIndex 返回该帧全部 revision 明细
- `sprite_frame_restore({taskId, frameIndex, revision})`：agent 用历史帧生成新版本，复用 pending 护栏
- 单元 158（52 文件），门禁 21；docs/TOOLS.md 50 个工具；真实工具在 e2e 上验证 history 与 restore

## 5.40.46

**用历史帧生成新版本：只读回看之后，把所选历史 revision 正式带回当前资产。**

- `restoreSpriteFrameRevision`：以当前 sprite 为 base，用历史 revision 的帧字节生成下一个 version；source kind=`sprite-frame-restore` + restoredFromRevision/SpriteVersion/Sha256；旧版本/旧文件不变
- 新版本回到 draft；即使 digest 与曾确认旧版相同，因 decision 绑定 sprite.version，也不会复活旧确认
- 历史回看 banner 加 `用这一版生成新版本`；成功后 history 出现 `R3 · 当前`、`恢复历史帧 · R1`、`内容同 R1`，帧条 `3版`
- 防丢护栏：有任意 pending 时禁止历史恢复；有其它帧 pending 时禁止保存单帧，提示先保存/丢弃
- 实测 e2e：t-012 v2 → R1 → 点恢复 → v3，index3 图像回 b632…，history 3 条，确认未确认
- 单元 158（52 文件），门禁 21，架构 100 文件

## 5.40.45

**精灵逐帧版本历史 v0：从已有 sprite versions 派生每帧 revision 列表，只读回看历史帧。**

- 新增 `spriteFrameHistory(task, ws)` + `buildTaskDetail.spriteFrameHistory`：按 frameIndex 比较 sha，首版 R1，内容变化才追加 revision；记录来源 sprite version、帧资产、source、时间、当前标记
- UI：右侧「这一帧的版本（N）」列表，新→旧；帧条 `N版` 角标；点旧版进入只读历史回看，舞台显示旧帧（隐藏洋葱皮），顶部 banner + 返回当前
- 历史回看时隐藏编辑区，确认/导出/交付禁用；当前 digest 仍显示正式 v2；切换帧/播放自动退出
- 历史帧可打开 Lightbox（fit + 逐帧），标题标明历史来源；翻帧自然回到当前版本
- 实测：t-012 index3 从 1 条变 2 条；点 R1 显示旧 sha/as-0006@v1；ArrowRight 回当前 v2；返回当前恢复；截图检查通过
- 单元 158、门禁 21、架构 100；只读，无 restore、无并排对比

## 5.40.44

**精灵舞台暂停时可点击放大检查；复用 Lightbox 并增加精灵逐帧大窗。**

- 播放中不响应；暂停（含停在末帧）时 stage 可聚焦、cursor zoom-in，hover 显示「点击放大检查」，点击或 Enter/Space 打开 Lightbox
- 大窗显示当前正式帧原图（不叠洋葱皮）；标题带 sprite 名称/版本/帧 index/尺寸/fps/帧资产，保留原背景切换与 alpha 检测
- Lightbox 新可选 `onPrev/onNext/navLabel`：精灵显示上一帧/下一帧按钮并支持 ←/→；翻帧同步底层舞台，Esc/遮罩关闭后停在该帧
- 精灵大窗 `fit`：按窗口等比放大、pixelated 渲染（96×116 不再只是原尺寸）；Lightbox 加 dialog 语义
- 浏览器实测：播放中点击无效 → 暂停 hover 提示 → 点击打开 → next/ArrowRight 翻帧 → Esc 回舞台 → Enter 再开；`fit` 后图片盒 2304×1044、pixelated，视觉检查通过
- 单元 158（52 文件），门禁 21，架构 100 文件
- 边界：未做大窗洋葱皮、滚轮缩放/平移、未保存工作副本预览

## 5.40.43

**精灵工作副本「待保存」状态接入现有 1500ms 工作区心跳（不新增定时器）。**

- `sprite-frame-edit`：工作副本旁车 meta；`spritePendingEdits` 用实际 sha 对比、`spriteEditPulse` 轻量 stat 指纹；新增 `spriteeditdiscard`；apply 后消费删除副本
- `gitstate` 响应增 `spriteEditSig`，`gitSignature` 纳入它 → 现有 TaskDetail reload → `buildTaskDetail.spritePendingEdits`
- 精灵任务页：顶部待保存/编辑中 banner、帧条标记与定位、当前帧状态；`保存为新版本` 仅 modified 可用；增加「丢弃」
- 浏览器实测（无手动刷新）：改 GIMP 工作副本后心跳使 UI 自动变「待保存」→ 保存为 v2 → banner 消失；再建副本后丢弃成功，版本仍 v2
- 单元 158（52 文件），门禁 21，架构 100 文件
- 边界：心跳只唤醒，不自动提交；只识别带元数据的 sprite 工作副本

## 5.40.42

**精灵任务页增加临时预览播放模式与预览速度：按资产设定 / 循环预览 / 单次预览，0.25×–2×；不修改资产契约。**

- 默认仍「按资产设定」；循环预览/单次预览只是观察覆盖
- 速度 0.25× / 0.5× / 1× / 2× 只改 UI 计时，不改 fps/digest/确认
- 与资产契约不同时显示醒目提示：预览不影响确认/导出/交付；规格仍显示资产原 loop/fps
- 实测：loop=false 资产单次播放到底停下；切循环预览 2.5s 后仍在播；650ms 内 0.25× 到第 2 帧、1× 到第 8 帧；切回后提示消失且 digest 未变
- 门禁 21 全过；单元 158；架构 100 文件

## 5.40.41

**精灵规格契约 v0：画布/fps/帧数/loop/anchor 同规格才能追版本；规格变化另立变体资产并可追溯 derivedFrom。**

- `spriteSpecOf` / `sameSpriteSpec`：从 sprite version 派生规格
- `importSpriteBundle`：sourceKey 同 spec 才 append；spec 不同新建变体（alias 带规格后缀），记录 derivedFrom；同 digest 仍复用
- 智能体可见：`task_context.deliverable.spec` + `versionRule`；`task_get.deliverable.spec` + summary 规格
- UI 可见：精灵任务页顶部「规格」行（带边界 tooltip）、新建任务精灵列表与资产库显示画布尺寸；资产详情显示 derivedFrom 来源
- 测试：同 spec v2、fps 24 新变体、24fps 同 spec 再 v2、帧数/大画布新变体；context spec 一致
- 单元 158（52 文件），门禁 21，架构 100 文件
- 边界：完整 family/variant 管理 UI、自动拆分旧混规格数据未做

## 5.40.40

**洋葱皮按钮补充说明 tooltip：悬停/聚焦显示「上一帧半透明叠加，可调不透明度」。**

- 复用现有 `Tip` 控件，不改洋葱皮行为
- 实测：悬停 `data-probe=sprite-onion` 后 `role=tooltip` 可见，文案完整
- 门禁 21 全过；单元 157；架构 100 文件

## 5.40.39

**修复精灵任务页洋葱皮被当前帧遮挡（图层次序错）的问题。**

- 根因：当前帧 `<img>` 设了 `zIndex:1`，洋葱皮层没有 z-index 且在 DOM 前面 → 被当前帧盖住
- 修复：洋葱皮 `position:relative; zIndex:2`，当前帧 z1，缺帧提示 z3
- 实测：帧 2/23 开洋葱皮 35% / 20% 分别与关闭状态做像素 diff，共 3480 / 3219 像素变化；关闭时洋葱皮元素消失
- 门禁 21 全过；单元 157；架构 100 文件

## 5.40.38

**新建任务类型改由 deliverable adapter 的 create 目录驱动，两张横向大卡换成可扩展的类型选择器。**

- `listDeliverableTypes()` + `op=deliverabletypes`：adapter.create 自动生成 `{kind,group,label,description,form}`；无 `create.label` 的 stub 不暴露
- `NewTaskDialog`：单个 `资产类型` Select（如 `动画 · 精灵动画`）+ 说明 + 按 form 渲染；默认仍图层素材
- 音频/视频/文本不预造假入口；新类型注册 adapter 和 form 后自动出现
- 单测新增目录/stub 自动出现用例；浏览器实测选项切换与详情预选仍正常
- 门禁 21 全过；单元 157（52 文件）；架构 100 文件

## 5.40.37

**统一新建任务入口：先选类型（图层素材 / 精灵动画），精灵资产可在弹窗里选或导入规范包。**

- `NewTaskDialog` 新增任务类型卡；默认仍图层素材
- 精灵动画步骤：缩略图资产列表、中文状态、自动标题，「导入规范精灵包…」内联导入
- 创建精灵任务后直达 `SpriteTaskView`（不再需要从资产详情绕三层）
- 资产详情文案改为「用这个精灵新建任务…」，打开同一个预选精灵的弹窗
- 实测：顶部入口选 as-0026 → t-012（23 帧/12fps）直进精灵任务页；详情快捷入口预选/预填正常
- 门禁 21 全过；单元 156；架构 100 文件
- 边界：已注册 sprite-import 能力仍只供工具调用（B-36）；精灵列表无搜索/分页

## 5.40.36

**精灵帧外部编辑：workbench 工作副本 → 校验 → 新 sprite version。**

- 新增 `reviseSpriteFrame` 与 `spriteeditcopy` / `spriteeditapply`：8-bit RGBA、同画布、sha 必须变化；旧版本旧帧不动；asset.status 回 draft
- SpriteTaskView 当前帧右栏：用编辑器打开（osopen，只打开 workbench 副本）/ 保存为新版本
- 新版本生成新 digest，旧 confirm 立即过期、旧 export / deliver 标过期；重新确认后可重新导出交付
- 实测：as-0258 v1 → v2，只改 frame 0；dc-0001 过期 → dc-0002 → sr-0042 / spex-0002 → sr-0043
- 单元 156（52 文件），门禁 21，架构 100 文件
- 边界：仅单帧替换；无插入/删除/重排、版本对比 UI、自动清理工作副本

## 5.40.35

**精灵交付任务 UI v1：从资产详情进面板，逐帧看，确认 → 导出 → 交付。**

- 资产详情（精灵）新增「作为精灵交付任务」→ 创建 task 后直达专用 `SpriteTaskView`
- `task-create` route 支持 `deliverableKind / spriteAssetId`；`buildTaskDetail` 透出 `spriteTask` 帧（actualSha256/dirty）
- 任务页：大画面、缩略图帧条、点击帧/上一帧/下一帧/播放暂停、洋葱皮（20–75%，默认35%）、当前帧 sha 与帧资产
- `已看` UI 状态（不写 manifest）；FPS 只读；确认态/导出一行事实、sprite-export 能力选择、确认/导出/交付操作
- 真实浏览器隔离副本实测：as-0258 → t-011；dc-0001 → sr-0040 / spex-0001 → sr-0041；刷新后 5/5 已交付保留
- 边界：外部编辑器保存新 sprite version 仍未做；dirty 尚不是硬门；历史版本条/逐帧对比未做
- 单元 155（52 文件），门禁 21，架构 99 文件

## 5.40.34

**多资产交付通用形状 v1 + 读侧迁移（layer-stack / sprite）。**

- deliverables.js 新增 deliverableSnapshot / deliverableExportDigest / isDeliverableExportCurrent
- 新记录带通用字段：decision/export/deliver 的 deliverableKind，export 的 deliverableDigest（保留 layer keepsDigest 兼容）
- audit：sprite 分支（确认/lineage）、layer 分支改用 deliverableState
- handoff：sprite 返回 subjectLine/changeSummary；HandoffDialog 适配展示
- publish：改用 deliverableState + 通用 digest
- 测试扩展：sprite 全链 audit/handoff/publish / isDeliverableExportCurrent；新版本后 audit warn / export-current false。
- 单元 155（52 文件），门禁 21，架构 98 文件
- 边界：deliver.json 仍有类型字段；sprite audit 不逐文件检查、handoff 不做逐帧 diff、无精灵专属 UI
## 5.40.33

**多资产交付第二垂类：sprite 通过 deliverable adapter 跑通 confirm→export→deliver。**

- 新 lib/domain/sprite-deliverable.js：spriteAssetId 读 asset 当前 version；sprite decision digest 绑定版本，确认时把 asset 置 approved
- task_create 新增 deliverableKind=sprite + spriteAssetId；没有 layer keeps 也能建立精灵交付任务
- task_export 对 sprite 走已注册 sprite-export capability（新增 capability/params 参数；唯一可用时自动选），写 task export 结果 kind=sprite-export
- task_deliver 写 tasks/<task>/deliver/<id>/deliver.json（kind=sprite-deliverable、confirmation digest、文件 sha256）
- 新版本进入同一精灵资产 → 确认过期；未确认拒绝导出/交付
- task_get / task_progress / task_context 的确认态走 deliverableState；sprite 专用 5 步进度
- boundaries：audit/handoff/publish 读侧、精灵专属 UI、统一跨类型 deliver schema 未做
- 单元 155（52 文件），门禁 21，架构 98 文件
## 5.40.32

**多资产交付抽象 v0：deliverable adapter seam，layer-stack 第一个 adapter。**

- 新 lib/domain/deliverables.js：adapter registry + state/digest/snapshot/confirm/export/deliver 分派；task.deliverableKind 缺省 layer-stack
- layer-stack adapter 全部委托旧 confirm/export/deliver 实现；toolDeps/routeDeps 的 confirm/export/deliver 入口接入 dispatch；旧任务无需迁移，digest/记录/UI 行为不变
- 新增 deliverables-adapter 测试：默认 layer 栈等价、stub adapter 的 confirm/export/deliver 分派、未知 kind 报错
- 文档：spec/16-deliverable-adapters.md、D-036、plans/deliverable-abstraction.md；边界：仅 seam，未接第二垂类，读侧部分仍 layer-specific
- 单元 154（51 文件），门禁 21，架构 97 文件
## 5.40.31

**工作台 v0.1：收紧正式化出口 + 结构化来源。**

- `assets_capability register`（包括 scope=global 发布）拒绝脚本仍在 `workbench/` 内的请求，提示先复制到 `scripts/`；提升后可正常注册
- `task_import` 从 workbench 导入：manifest result / result.json / 返回值加入 `workbenchOrigin`（kind: session/pipeline/workbench + sessionKey 或 pipelineId + workspace 相对 relative）
- `asset_import`：asset/version `source.workbench` 记录同一结构（importAsset 自动判定）
- UI：ReviewView 结果 meta 行、AssetDetail 来源/版本来源显示工作台来源；文件仍复制进正式区，来源只是追溯
- 新测试 workbench-promotion：路径分类、出口拒绝、task_import/result.json/manifest 溯源、asset source 溯源
- 单元 151（50 文件），门禁 21，架构 96 文件
## 5.40.30

**工作台边界收口：整个 `workbench/` 默认不对工作区 git 追踪。**

- GITIGNORE 由只忽略 scratch/runs 改为 ignore 整棵 `workbench/`
- ensureWorkbench 给老工作区 .gitignore 补 `workbench/`；模板 README 同步更新为「整个 workbench 默认不进 git；独立 pipeline repo 由用户/智能体自行决定」
- 5.40.27 的旧 README 模板（只有 scratch/runs 不提交）由 ensureWorkbench 原地修正，用户改过的不覆盖
- D-034 / spec 15 写入「插件只提供场所与入口/出口；管理、推进、pipeline git 是用户/智能体决策」
- verify-workspace 中之前被追踪的 workbench 初始化文件已通过后续提交清理为未追踪；主仓库以后不会被过程文件污染
- 单元 147（49 文件），门禁 21，架构 96 文件
## 5.40.29

**工作台/全局能力库文档收口 + 写备份并发热修。**

- 文档：`spec/15-workbench.md` 正式契约；`pm/plans/workbench-directory.md`；D-033；README/ROADMAP M9
- 修 `writeAtomic` 备份文件名：多测试进程同毫秒会复制同一 `.bak` 路径导致 Windows EBUSY；文件名加 `pid + 随机`
- 单元 147（49 文件），门禁 21，架构 96 文件
## 5.40.28

**工作台目录热修：老工作区自动补 `.gitignore` 过程层忽略规则。**

- `ensureWorkbench` 对已有 `.gitignore` 幂等追加 `workbench/sessions/*/scratch/`、`runs/`、`pipelines/*/scratch/`、`runs/`、`__pycache__/`（保留旧规则）
- 之前只有新建工作区的 GITIGNORE 模板包含这些规则；旧工作区（如 verify-workspace）仍会把 workbench 全量算入 git 状态
- 新增 workbench 测试：旧规则保留、只补一次；单元 147（49 文件），门禁 21
## 5.40.27

**工作台目录（过程层）+ 全局能力库 v0。**

- 工作台目录：新 `lib/core/workspace/workbench.js`；创建/打开/接管工作区时建 `workbench/sessions/`、`workbench/pipelines/` 与入口 README；GITIGNORE 默认忽略 workbench 的 scratch/runs/__pycache__
- `workspace_create / workspace_open / workspace_current / task_context` 返回 `workbench` 路径；`workspace_current` / `task_context` 按当前 sessionId 建 `workbench/sessions/<sessionId>/`（危险 id 用稳定短哈希）
- 全局能力库：新 `lib/core/capability-library.js`，数据目录 `capability-library/`（与工作区隔离）；`assets_capability` 增加 `scope: global / version`：
  - `action=register scope=global`：校验后复制脚本，版本号自增，记录 scriptSha256 / paramsHint / kind
  - `action=list`：带全局能力库清单
  - `action=use capability=<name> use=global:<id>@<version>`：工作区显式 pin，route 返回 mode='global'
  - `action=remove scope=global version=N`：摘除指定全局版本
- route / capabilitySummary / sprite-import / sprite-export / sprite export 列表都支持 global-bound 能力；全局脚本被改会因 sha 不一致不可用
- 新测试：workbench 目录幂等/路径安全；全局库发布→版本递增→pin 旧版→新版本→sha 校验→摘除；单元 146（49 文件），门禁 21，架构 96
## 5.40.26

**B-20 热修：批量计划弹窗的输入行点击不能切换选择。**

- 自绘 Checkbox 是 span，不是原生 checkbox：label 点击不会切换，且不转发 data-probe
- 改为输入行 div 整行点击切换（点 Checkbox 时由它自己处理，行处理器跳过 checkbox 目标避免双切）；达到 20 项上限时行点击也拦截
- 5.40.25 已包含 batch 路由/批量面板/原子去重；本次只修 UI 选择交互
## 5.40.25

**B-20 批量计划 / 入队面板 + 原子去重。**

- 新 route `op=batch`（plan/enqueue）与面板「异步任务」条上的「批量计划…」入口：任务多输入批量拆层
  - 勾选输入（最多 20），统一设 layers / steps / max_side / seed / prompt
  - 「生成计划（不入队）」调 plan，逐项显示 ready / duplicate / invalid 与重复来源；无效项禁止入队
  - 「入队 ready 项」enqueue：成功显示创建 job，刷新队列；enqueue 后按钮锁定直到修改选择重新计划
- 新增 `enqueueBatchAtomic`：同一工作区写队列 turn 内完成 plan（查 open job + 同批重复）与全部 submit；`task_batch` 工具和面板 route 统一走它
- 修正 B-5 的 route 分类：`job` 的 list/status/wait 与 `batch` 的 plan 是读，不入写队列（只 cancel/retry 与 enqueue 入队）
- 新测试：4 个并发 enqueueBatchAtomic 同签名只创建 1 个 job、其余 duplicate；路由读/写入队分类
- 单元 141（47 文件），门禁 21，架构 94 文件
## 5.40.24

**B-8 参考图历史版本可见 + 新旧对比。**

- 新增 lib/domain/reference-history.js：扫描 refs/<task>@vN.<ext>，按 version 降序列出历史（实际 sha/bytes/addedAt/addedBy/sourcePath），排除普通 @input-* 输入图，不改文件
- buildTaskDetail 返回 referenceHistory
- 新增 ReferenceHistory 视图（TaskDetail 输入段顶部）：当前/历史版本缩略图、版本号、点图灯箱看大图、非当前版「对比当前」打开并排对比弹窗（metadata + 两张原图）
- 新增 tests/reference-history.test.mjs；单元 140（47 文件），门禁 21，架构 92 文件
## 5.40.23

**B-5 同工作区并发写串行化（FIFO 写队列 + 保留 revision 乐观锁）。**

- 新增 lib/core/workspace/write-queue.js：withWorkspaceWrite 按工作区 canonical path 建异步 FIFO 队列；AsyncLocalStorage 保证同上下文重入不自锁；不同工作区互不阻塞；异常不卡后续
- 新增 lib/domain/write-scope.js：写工具/写 POST 分类（读工具、handoff、指针切换、只读 route 不入队）
- index.js 包装所有 mutating tool.execute；routes.js 在拿到会话指向工作区后把写 POST 入队（含 confirm/keep/export/deliver/asset 写等）
- 队列内命令在轮到自己之后才读最新 manifest，因此不会拿旧 revision；显式传入的旧 revision 仍按乐观锁拒绝，绝不静默重放旧输入
- 新增 tests/workspace-write-queue.test.mjs（FIFO/并行/异常/无丢任务/分类）；单元 138（46 文件），门禁 21，架构 90 文件
## 5.40.22

**C3 热修：uiWorkspace 在点击时惰性解析，修复自动打开新会话。**

- 页面 reload 后插件 apply 可能早于 uiWorkspace 服务就绪，ctx.get('uiWorkspace') 当时 undefined → setSessionOpener 未装配 / 旧值失效
- session-nav opener 改为点击时再 ctx.get('uiWorkspace').openSession(sessionId)；opener 返回 false 时保留「已创建，请从左侧打开」兜底
- 此前已可创建新会话+发 prompt；此次修好自动切换；门禁 21 道全过
## 5.40.21

**C3 热修：uiWorkspace.openSession 注入修复，发送后自动打开新会话。**

- 5.40.20 已实测可创建新会话、写入工作区指针并投递 prompt；但 app.js 中 nav 变量在 try 作用域外，setSessionOpener 未装配，卡片显示「已创建，请从左侧打开」
- 修正为同一 uiWorkspace 作用域内装配 setSessionOpener；发送成功后 uiWorkspace.openSession(sessionId) 直接切到新会话
- 另修复上一次重构 app.js 时误删 try/catch 的语法问题；client-build 7876 行；门禁 21 道全过
## 5.40.20

**B-2 / C3 热修：sessionController.create 的 workspaceId 与 cwd 互斥。**

- 实测发现 DSH sessionController.create 明确拒绝同时传 workspaceId 和 cwd；传两者报 `session.create accepts workspaceId or cwd, not both`
- 改为：当前会话有 DSH workspace 归属时只传 workspaceId；没有时才传 cwd
- C3 交接确认卡（5.40.19）保留；此修正让「打开新会话并发送」可真正创建并打开新会话
## 5.40.19

**B-2 / C3：「让智能体接着做」交接确认卡 + 新会话直跑。**

- 新增 lib/domain/handoff.js：handoffPreview（保留层/确认态/未完成 job/与最近确认的差异、stateToken）与 handoffPrompt（用户意图 + 状态摘要 + 先核对再行动约束）
- 新增手交路由 op=handoff（preview/send）：用户意图必填；stateToken 不符 409；通过宿主 sessionController 创建新会话、写入资产工作区指针、投递交接 prompt；不静默沿用旧计划
- 新增 HandoffDialog（task header「让智能体接着做」）：显示当前保留层、确认态、最近确认后的新增/移除/移动/内容/顺序变化与警告；快捷写法 + 必填意图；成功后通过 uiWorkspace.openSession 打开新会话
- 新增 client/src/session-nav.js；TaskHeader 按钮；TaskDetail 接入
- 新增 tests/handoff.test.mjs；单元 135（45 文件）；门禁 21；架构 88 文件
## 5.40.18

**修复精灵预览切帧时图像收缩再展开/中间闪白。**

- 原因：SpritePlayer 每帧用带 key 的 <img> 重新挂载换 src；新图未加载时没有固有高度，舞台从 320 塌回 minHeight 180，造成高度跳动 + 闪白
- 改为固定 <canvas> 逐帧 drawImage；所有帧先 new Image() 预加载，loaded 后再显示；canvas 尺寸始终由帧 w/h 固定，不再随加载塌陷
- 保留播放/暂停、前后帧、帧条、逐帧详情；新增回归测试（133 用例 / 44 文件）；门禁 21 道全过
## 5.40.17

**热修 asset_list sprite 摘要 + B-31/B-32 v0 收口。**

- 修复 asset_list 对 sprite 资产输出 file:undefined 导致工具输出 lossless JSON 报错；sprite 摘要 file 用空串，新增回归测试
- B-31/B-32 关闭；sprite-export runner+导出 UI 已在临时副本真实点击验证（spex-0001：sheet.png + sprite.json + export.json）
- 单元 132（44 文件）；门禁 21；稳定版 5.40.17
## 5.40.16

**B-32 第二阶段：sprite-export 能力 runner + 导出 UI + 首个通用导出能力。**

- 新增 lib/domain/sprite-export-runner.js：仅 approved 精灵；临时只读规范快照；核对 snapshot digest 与版本；脚本 ABI --in/--out/--params；输出文件越界/重复/缺失校验；落盘 sprite-exports/<spex-id>/ + export.json；写 .assetstudio/sprite-exports.json
- 新增工具 sprite_export（48 个工具）；asset 路由 action=spriteexport；asset get 返回 exportCapabilities/exports
- 资产详情（sprite）增加「导出」区：未确认禁用、列出已注册 sprite-export 能力、显示导出记录
- verify-workspace 注册首个通用导出能力 sprite-sheet（scripts/export-sprite-sheet.py），输出水平 sheet.png + sprite.json；临时副本 approved 阿策·idle 实跑 spex-0001
- 新增 tests/sprite-export-capability.test.mjs；单元 131（44 文件），门禁 21，架构 84
- B-31 / B-32 v0 收口（H1–H4 视觉实验另列）
## 5.40.15

**B-32 Sprite I/O Capability 契约：sprite-import 能力 runner + 导入记录。**

- capabilities.json 新增 kind：layer-op（默认）/ sprite-import / sprite-export；原 layer-op input/outputType 契约保持不变；assets_capability 支持 kind
- 新增 lib/domain/sprite-import-runner.js：按 workspace 能力调用外部格式转换脚本（--in/--out/--params），校验全部规范精灵包输出后导入资产池，写 provenance 与 .assetstudio/sprite-imports.json
- 新增工具 sprite_import（47 个工具）；runCapability/task_capability 明确拒绝非 layer-op，sprite 导入走资产池层
- Cadenza 转换脚本归智能体工作区：verify-workspace/scripts/import-cadenza-sprite-skin.py；注册能力 cadenza-sprite-skin；重放 ace-chibi 12 outputs（spimp-0001），全部复用既有资产，0 新版本
- 新增 tests/sprite-import-capability.test.mjs；单元测试 129（43 文件）；门禁 21 道全过；架构 83 文件
- sprite-export runner/导出 UI 仍待做
## 5.40.14

**精灵资产池 v0 阶段 1：规范包导入 + 帧动画资产详情 + 类型筛选。**

- 新增 lib/core/sprite-assets.js：规范精灵包校验（同画布 8-bit RGBA PNG、连续 index、路径越界、fps/loop/anchor）、sprite digest、帧资产（assetType:'frame'）、sprite 版本（assetType:'sprite'）、同 sourceKey 追版本、digest 去重
- 新增工具 asset_import_sprite（工具 45 → 46）；asset 路由支持 importsprite 与 sprite get 元数据/帧解析；assets 列表支持 assetType 过滤与首帧缩略图
- 资产库 UI：类型筛选（全部/图片/精灵）、导入精灵目录入口、精灵卡帧数/fps/loop 摘要
- 资产详情 UI：SpritePlayer 帧动画播放（播放/暂停/上一帧/下一帧/帧条/当前帧 sha 与尺寸）；版本列表显示帧数/fps/loop/canvas
- 新增 tests/sprite-assets.test.mjs；单元测试 126（42 文件）；门禁 21 道全过；架构 82 文件
- B-31 阶段 1 完成；导出能力契约/运行器与导出 UI 仍待做
## 5.40.13

**B-18 / B-19：运行中 job 真正可取消 + runner 稳定错误码。**

- B-18：scheduler 生成 AbortSignal 传给 runner；cancelRequested 时 abort；split / capability / script runner 把 signal 传进 execFile 子进程；abort 后 job 终态写 `cancelled`（不是 failed），split 阶段状态回退到取消前
- B-18：新增 runNodeAsync（execFile + signal），Node 脚本阶段也可取消
- B-19：新增 lib/domain/failure.js 的 codedError；split / capability / stage-runner 使用稳定错误码前缀 input-* / route-* / conflict-* / timeout-* / engine-*；lock 抛出 conflict-locked；execFile timeout/abort errorCode 识别为 timeout-*
- classifyJobFailure 优先认 `error.code` 前缀，message 正则仅作旧记录兜底
- 新增测试：scheduler AbortSignal 取消、真实 execFile 子进程中止、split job 取消状态回退、错误码分类；单元测试 124（41 文件）；门禁 21 道全过
- 稳定版 5.40.13；B-18 / B-19 关闭
## 5.40.12

**结构收口第一批：TaskDetail 拆分、job 工具拆出，补磁盘覆盖行为回归。**

- 新增 views/TaskStackSection.js：任务详情「产出」段的层栈工具条/预览/层行/合并块独立；TaskDetail 799 → 724 行
- task_job / task_batch 定义拆到 lib/tools/job-tools.js；tools/task.js 905 → 805 行（45 个工具与顺序不变）
- 新增 confirm-disk-regression 测试：磁盘文件本地覆盖 → digest 改变 → 旧确认失效（行为回归）
- 架构 79 文件 / 9 层；单元测试 121（39 个文件）；门禁 21 道全过
- 稳定版 5.40.12；后续仍待做：旧 review 语义清理、TaskDetail 继续按阶段拆、更多行为级 UI 测试
## 5.40.11

**B-29：把 TaskDetail 真正的阶段区块从 4 段改成 5 段。**

- 阶段顺序：输入 → 产出 → 确认 → 导出 → 交付（SECTION_ORDER 同步）
- 「拆层」阶段标题改为「产出」（en: Output）；新增 stageConfirm「确认」
- 确认从层栈块移出，成为独立可折叠阶段：显示已确认/待确认、decision id、by/time/note 与「确认这版」按钮；无保留层时提示先选层
- `data-ls-stage="confirm"` 移到确认阶段，FlowModal 的确认节点跳转保持有效
- 补 stage-ui 测试断言五段与命名；单元测试 120（38 文件）；门禁 21 道全过
- PM：progress-flow 补第二轮复核记录；B-29 关闭；稳定版 5.40.11
## 5.40.10

**B-28：五步流程 UI 收尾——TaskDetail 删除旧 nextStep，只留 Host progress.next 唯一主操作。**

- TaskDetail 删除本地 `nextStep` 条件链和 3 个「下一步：…」旧入口（输入 / 产出 / 导出）
- 移除 InputPool / ExportSection 的 `nextStepNode` 透传
- TaskHeader 补上 5 个进度点（progress.steps + dotColor，与 TaskCard 同源）
- 新增 `stage-ui-regression.test.mjs`；单元测试 119（38 个文件）；门禁 21 道全过
- PM：progress-flow 重新标已完成；B-28 关闭；稳定版 5.40.10
## 5.40.9

**E2E 收尾：同 source 资产追版本（B-25）与旧 review / export manifest 清理（B-27）。**

- B-25：`registerAssetFromLayer` 按 source 找到已有资产时 `addAssetVersion`（旧版本保留，不再新建重复资产）；找不到或 forceNew 才新建；新 sha 已被其它资产占用时保持全局去重
- B-27：`deliver.json` 用 `confirmation`（decisionId/digest/by/at/note/stack/snapshot）取代旧 `review`；DeliverModal 显示确认记录并兼容旧交付单
- B-27：`export.py --stack` 的 manifest 删除已失真的 params/selected/reconstruction 与单轮 source/render 字段，provenance 改为 stack 模式
- 新增 B-25 资产追版本测试、deliver confirmation 断言；单元测试 117（37 个文件）；门禁 21 道全过
- D-023 决策记录；B-25 / B-27 关闭；稳定版 5.40.9
## 5.40.8

**真实 E2E 后的上下文回归修复（B-23 / B-24 / B-26）。**

- B-23：`task_get` 输出补回 `summary`（含确认/导出过期状态），不再只显示四段 done
- B-24：`task_context` target 从 keeps 补 name/group；新增 signedSha256 / signedDecisionId / signedMatchesDisk，render 显示名称与签收 sha 差异
- B-26：`mergeLayers` 调 `trimLayerFile` 补传 `workspaceDir`，合并产物重新得到 trim
- 新增上下文、task_get 摘要、merge trim 回归测试；单元测试 113 → 116（37 个文件）；门禁 21 道全过
- 稳定版 5.40.8；B-25、B-27 继续留在 Active
## 5.40.7

**质量回归：UI 颜色 token 与手动重试锁。**

- 修复 5 处把样式对象 `S.error` 当颜色值的问题，改为 `S.danger`（TaskJobs / JobQueue / DeriveDialog / ReviewView / TaskDetail）
- `retryStoredJob` 的查重 + 创建用 per-job 工作区锁串行化，避免并发重试产生两个新 job
- 新增 UI token 回归测试、重试锁测试；单元测试 111 → 113（35 个文件）
- 门禁 21 道全过；稳定版 5.40.7
## 5.40.6

**J4：异步队列面板、失败分类与手动重试。**

- `task_job` 增加 `retry`：仅终态 failed/interrupted/cancelled 可手动重试，创建新 job（retryOf、复制输入快照），绝不自动重试
- `jobSummary` 增加 failure 分类（route/input/conflict/timeout/engine/interrupted/unknown）、canRetry、retryOf
- 新增任务详情「队列面板」：查看工作区所有 job、状态、失败分类/提示、取消与手动重试
- `useTaskJobs` 只在面板打开时读取；有非终态 job 时每 3 秒刷新
- 同一旧 job 只能有一个未完成的重试；旧 job 与失败信息保留
- 单元测试 111 个（34 个文件）；门禁 21 道全过；工具数 45
- 稳定版 5.40.6
## 5.40.5

**J3：批量计划与入队。**

- 新增 `task_batch` 工具与 `lib/domain/batch-jobs.js`
- `action=plan` 为 dry-run；`action=enqueue` 显式入队
- 单批最多 20 项；支持 split / capability / stage
- 重复识别：同批内、以及当前 open job，按任务+输入内容+参数比较
- 任一无效项阻止整批入队；重复项跳过
- 入队复用 J2 submit，创建 job 后唤醒 Host worker
- 不改确认/保留/导出门禁
- 单元测试 108 个（33 个文件）；门禁 21 道全过
- 稳定版 5.40.5
## 5.40.4

**J2c：open jobs 接入 context/list/get 与面板只读状态。**

- `task_list` / `task_get` / `task_context` 返回当前任务的 open jobs（非终态）
- 任务详情路由 `jobs`、任务摘要 `openJobs` 数量
- 面板新增只读 `TaskJobs`：job id、kind、状态、phase、resultId、错误；有 open job 时每 3 秒刷新
- split / capability / script 三类异步 job 均可在任务详情看到
- 单元测试 103 个（32 个文件）；门禁 21 道全过
- 稳定版 5.40.4
## 5.40.3

**J2b：task_capability / task_stage_run 可选异步。**

- `task_capability` 新增可选 `async:true`：入队时固定源层快照与参数，返回 jobId
- `task_stage_run` 新增可选 `async:true`：固定 stage 的 script/params/blocking（脚本仍按现有 ABI 读取工作区当前输入目录）
- capability 执行器支持 prepared source snapshot；stage runner 支持 preparedStage
- job-runtime 按 kind 分发 split/capability/script；当前引擎类 job 统一使用 `engine` lane，并发 1
- 新增 job-kinds 测试（capability/stage 异步完成并写回轮次）；单元用例 102
- 异步结果只追加轮次，不自动保留/确认/导出
- 稳定版 5.40.3；门禁 21 道全过
## 5.40.2

**J2a：task_run 可选异步 + Host job worker。**

- split 执行抽到 `lib/domain/split-run.js`，同步 task_run 与异步 runner 共用
- `task_run` 新增可选 `async: true`；入队时固定输入快照与参数，返回 jobId
- 异步路径用 `submitSplitJob` + job 账本；`task_job` 查询/等待
- Host apply 启动 `job-runtime`；split lane 并发 1，同任务串行
- 输入池按 `.assetstudio/jobs/` 运行时账本隔离；结果只追加轮次，不自动保留/确认/导出
- 工具探针禁用 job worker，避免测试进程扫描/恢复真实工作区
- 新测试 `split-job.test.mjs`；旧 task-run-lock 测试由共享 split 测试替代；单元用例 100
- 稳定版 5.40.2；门禁 21 道全过
## 5.40.1

**J1：工作区 job 账本、调度器与 `task_job`。**

- 新增 `lib/domain/job-ledger.js`：创建/查询/取消/等待/恢复；job ID 顺序分配、短文件锁
- 新增 `lib/domain/job-scheduler.js`：同任务串行、lane 并发、runner 注入（J1 测试用 fake runner）
- `task_job` 工具：status/list/cancel/wait；`job` 面板路由
- 账本写入 `.assetstudio/jobs/`；已有工作区 `.gitignore` 自动补 `.assetstudio/jobs/`
- 新测试：job-ledger ×4、job-scheduler ×4；单元用例 91 → 99
- 真实 ComfyUI 执行器和插件 apply 内的 worker 启动尚未接入（J2）
- 稳定版 5.40.1；工具数 43 → 44；门禁 21 道全过
## 5.40.0

**J0：Job 领域模型与状态机。**

- 新增 `lib/domain/jobs.js`：Job 记录、状态转换、校验
- 状态：queued / running / succeeded / failed / cancelRequested / cancelled / interrupted
- 新增 `lib/core/jobs.js`：工作区 `.assetstudio/jobs/` 与 `.log` 路径约定
- `.gitignore` 模板新增 `.assetstudio/jobs/`（运行时不提交）
- 新增 `tests/jobs.test.mjs`；单元用例 87 → 91
- J0 不接工具/路由/调度器/真实执行器
- PM async-jobs 计划标 J0 完成；稳定版 5.40.0
## 5.39.46

**C7：客户端容器拆分与 app 收口。**

- 新增 `containers` 层：`TaskDetail.js` 796 行、`Panel.js` 548 行
- 新增 `task/taskActions.js`：确认/导出/交付/保留/排序/审计等操作从 TaskDetail 移出
- `app.js` 1841 → 426 行；客户端规模 allowlist 清空
- 架构 63 个文件 / 9 层；UI 行为不变
- 稳定版 5.39.46；21 道门禁全过
## 5.39.45

**资产库 P2c：面板导入外部图片。**

- 资产库顶部新增「导入资产」按钮
- 复用 ResourcePicker 选图；asset 路由新增 action=import，调用 importAsset
- 默认 draft；同 sha 复用已有资产；不重复建
- 导入后刷新列表并打开该资产详情；同内容复用也打开已有资产
- 选择器参与弹窗栈；关闭回资产库
- UI 规格新增 A-10 与导入流程；PM asset-p2-ui 标记 P2c 完成
- 稳定版 5.39.45；21 道门禁全过
## 5.39.44

**资产库 P2b：使用记录可点，跳转任务。**

- 资产详情「输入池引用」改为逐行可点按钮（`t-xxx / in-x @vN` + 打开任务）
- 点击关闭资产库/详情并打开对应任务；已归档任务也能打开
- Panel 顶层资产库与任务内 StackToolbar 资产库都传 `onOpenTask`
- UI 规格新增 D-10 与流程；PM `asset-p2-ui` 标记 P2b 完成
- 稳定版 5.39.44；21 道门禁全过
## 5.39.43

**修复追加版本选图链路。**

- 修复 ResourcePicker 抽出后 `PickCell` / `mark` / `PICK_DIRECTORY` 丢失导致的崩溃
- 新增 `client/src/dir-picker.js` 共享目录选择器槽；app 注入，ResourcePicker 读取
- PickCell 归 ResourcePicker（用 api.image 取缩略图）
- app.js 1842 行，allowlist 1866 → 1842
- 稳定版 5.39.43；21 道门禁全过
## 5.39.42

**资产库 P2a：版本历史可操作化。**

- 资产详情「版本与引用」改为逐版本行：当前/历史、尺寸、sha、时间、来源
- 新增「追加版本」按钮，复用资源选择器选图
- 新增 `asset` 路由 `action=addversion`，复用 `addAssetVersion`
- 旧版本文件/旧输入引用保留；同 sha 不重复追加
- 追加后刷新详情和资产库列表；失败保留弹窗并提示
- 新增 `pm/plans/asset-p2-ui.md`；UI 规格补 D-08/D-09
- 稳定版 5.39.42；21 道门禁全过
## 5.39.41

**C5/C6/FLOW：5 步进度模型 + 单一来源 + 流程弹窗重做。**

- 新增 Host `lib/domain/progress.js`：输入→产出→确认→导出→交付，只算当前有效产物
- `taskSummary` / `buildTaskDetail` 都返回 `progress`；TaskCard/TaskHeader/FlowModal 共用
- 任务列表/详情显示 `N/5`、5 个点；下一步唯一主按钮，不再重复「下一步：」
- 画布独立属性行，按钮「调整画布」
- TaskDetail 删除本地阶段计数/下一步条件链；流程弹窗状态抽 `useTaskFlow`
- app.js 1889 → 1866 行，allowlist 1923 → 1866
- FlowModal 改 5 节点（输入/产出/确认/导出/交付），移除写死「去交付」与底部关闭
- 确认/导出/交付失效状态显示「已过期」；产出节点不再叫「拆层」
- 新增 `tests/progress.test.mjs`；单元用例 87
- PM：`pm/plans/progress-flow.md` + backlog B-14；UI/架构文档同步
- 稳定版 5.39.41；21 道门禁全过
## 5.39.40

- 修复 CanvasDialog 高度 state 遮蔽 `h` 导致调整画布弹窗崩溃
- 任务创建后调整画布 UI 可正常打开
- 稳定版 5.39.40；21 道门禁全过
## 5.39.39

**创建后可调整任务画布。**

- 新增 `setTaskCanvas` 领域动作、`task_canvas` 工具、`canvas` 面板路由
- 任务头部显示画布尺寸与「调整」；阶段运行中禁止调整
- 画布只改导出边界：保留层像素坐标/文件/资产/输入池不变
- 改画布使旧确认失效，旧导出过期；已有交付保持历史
- `isConfirmed` 增加画布时间戳判定；导出记录保存画布与画布变更时间
- 导出/交付/发布/审计增加画布过期检查
- 新增调整画布弹窗、尺寸校验、比例预设、超界层数与影响提示
- 测试：画布调整后确认失效、运行中禁止调整
- 稳定版 5.39.39；21 道门禁全过
## 5.39.38

- 修复 PositionModal 在条件 return 之后调用 Hook 导致的 React #310
- 定位画布响应式测量生效：弹窗可缩放，画布随容器等比适配
- 稳定版 5.39.38；21 道门禁全过
## 5.39.37

- 弹窗五档宽度规范：compact 460 / standard 560 / detail 620 / wide 760 / canvas 900
- 统一最大显示区域与 720px 以下响应式边距
- 普通弹窗固定档位，只有 canvas 档允许拖动 resize
- 摆放定位面板改为 canvas 档；画布区从容器测量并随弹窗尺寸伸缩
- 新增 docs/ui/modal-sizing.md，映射所有现有弹窗
- 稳定版 5.39.37；21 道门禁全过
## 5.39.36

- 资产库和资产详情的缩略图支持点击看大图
- 灯箱参与弹窗栈：打开时隐藏下层，Esc/遮罩关闭后回到原弹窗
- 资产库详情/列表缩略图均有 zoom-in 提示
- 稳定版 5.39.36；21 道门禁全过
## 5.39.35

- Modal 增加弹窗栈：同一时刻只显示最上层；新弹窗隐藏上一层但保留状态；关闭/取消后恢复上一层
- Escape 与遮罩点击只作用于最上层，不再同时关闭多个弹窗
- 稳定版 5.39.35；21 道门禁全过
## 5.39.34

- 交付详情文件列表显示短路径（末两级），减少长路径占宽
- 稳定版 5.39.34；21 道门禁全过
## 5.39.33

**交付详情按 UI 规范重做。**

- 标题统一为「交付详情」；顶部显示已交付 badge、任务、导出与文件摘要
- 区块：交付信息 → 交付文件 → 交付封面 → 确认记录
- 文件大小改为 B/KB/MB 格式，不再出现 `0 KB`
- 确认记录把 `pending` 显示为「待确认」，不显示 `?`；无记录不渲染
- 「打开目录」改为唯一主按钮；「复制交付说明」降为次级
- 新增 `docs/ui/deliver-detail.md`
- 稳定版 5.39.33；21 道门禁全过
## 5.39.32

- 修复交付详情弹窗打不开：`DeliverModal` 使用了未定义的 `ROUTE`
- `ResourcePicker` 同样缺少 `ROUTE` import，一并修复
- 交付详情底部重复「关闭」移除，只保留右上 X
- 稳定版 5.39.32 / 开发版 5.39.32-dev.0
- 21 道门禁全过
## 5.39.31

- 层栈工具条抽成 `StackToolbar`：查看过滤（全部/派生/拆层）+ 资产库/检查/摆放 + 更多（背景/选择/全部可见）
- 弹窗统一关闭入口：移除 Derive/Env/NewTask/Position/Publish/ShareInput/审计/编辑器底部的重复关闭/取消按钮
- 更新 `docs/ui` 状态与验收清单
- 稳定版 5.39.31 / 开发版 5.39.31-dev.0
- 21 道门禁全过
## 5.39.30

- 输入池：行内保留「加入层栈」+「更多」，智能体/编辑/文件夹/更新/移除收进菜单
- 层栈：行内动作折叠；定位/入库/引用/移出中的低频动作进更多
- 层栈已入库显示资产版本引用（如 `已入库 · as-0007@v1`）
- 资产列表接口补 `versionShas`
- 工具条分组仍是 P2 待做
- 稳定版 5.39.30 / 开发版 5.39.30-dev.0
- 21 道门禁全过
## 5.39.29

- 扩展 `docs/ui/`：README / patterns / workbench / dialogs / CHECKLIST
- 任务列表行抽成 `TaskCard`：语义进度（如 `2/4 · 待交付`）、归档原因
- 任务详情新增 `TaskHeader`：任务身份、进度、唯一「下一步」主按钮
- 各阶段主按钮降级为次级；确认/导出/交付改由顶部下一步推进
- 资产详情成功消息改用成功色，不再用警告色
- 稳定版 5.39.29 / 开发版 5.39.29-dev.0
- 21 道门禁全过
## 5.39.28

- 资产详情摘要使用当前版本的 w/h/sha，不再显示 `?×?`
- Playwright 真实截图确认视觉改版：摘要/基本信息/版本引用/底部操作
- 稳定版 5.39.28 / 开发版 5.39.28-dev.0
- 21 道门禁全过
## 5.39.27

**UI 设计规范 + 资产详情重构。**

- 新增 `docs/ui/DESIGN.md` 与 `docs/ui/asset-library.md`（骨架/控件清单/状态矩阵/流程）
- 新增资产详情专用视图 `client/src/views/AssetDetail.js`
- 详情改为摘要 → 基本信息 → 版本与引用 → 底部动作；只保留右上关闭
- 表单两列栅格，备注/标签占满；保存是唯一主按钮，未修改禁用
- 状态按钮移到操作栏；复制引用与保存分离
- 修复视图 NEED 门禁只看 app.js 的问题：现在检查全部客户端源码，支持嵌套视图
- 稳定版 5.39.27 / 开发版 5.39.27-dev.0
- 21 道门禁全过
## 5.39.26

- 修复资产库外部输入来源显示为 `来源：undefined`；`source.kind=input` 现在显示「外部输入」
- 用 Playwright MCP 做了真实 UI 验证：资产库详情、状态确认→已确认、详情操作
- 稳定版 5.39.26 / 开发版 5.39.26-dev.0
- 21 道门禁全过
## 5.39.25

**资产库 P0：详情/编辑/生命周期/筛选。**

- 卡片显示来源、usedBy 引用数、标签；详情显示版本/sha/来源/被引用任务
- 详情编辑 alias（可清空）、tags、role、notes
- 生命周期：draft→approved、approved→deprecated、deprecated→draft；人和智能体都可确认，无 note 门槛
- 草稿可加入输入池；弃用资产不能新建输入引用（已有引用保留）
- 筛选：状态、搜索、标签、来源任务、未使用、未命名
- 资产列表接口带 usedByCount/facets；详情接口带 abs
- 测试覆盖 alias 清空、弃用输入拦截
- 稳定版 5.39.25 / 开发版 5.39.25-dev.0
- 21 道门禁全过
## 5.39.24

**生成主线减负：confirm 自动入库，主技能只讲生成。**

- `task_confirm` 后 Host 自动把 keeps 登记为资产：ID-only（alias/name 空、status draft、sha 去重）
- 自动入库失败只记 warnings，不阻塞确认
- `task_confirm` 工具/路由返回 `assets` 与 `warnings`
- 主技能 `asset-studio` 重写为生成协议；资产池/迁移/版本管理拆到新技能 `asset-studio-assets`
- 新增测试断言：confirm 后自动生成 draft 资产、alias 为空
- 稳定版 5.39.24 / 开发版 5.39.24-dev.0
- 21 道门禁全过
## 5.39.23

- `task_archive` 增加 `reason`，写入 `archivedReason`；路由与任务摘要同步
- 归档仍是低风险标记，不做运行中/未提交的额外拦截（按产品决定）
- 稳定版 5.39.23 / 开发版 5.39.23-dev.0
- 21 道门禁全过
## 5.39.22

- 任务列表行右侧统一内边距 14px，归档按钮不再贴列表边框
- 只改 inline token 样式，没有新增全局 CSS 特例
- 稳定版 5.39.22 / 开发版 5.39.22-dev.0
- 21 道门禁全过
## 5.39.21

**资产库无任务上下文时隐藏「加入输入池」。**

- 从任务列表打开的资产库只浏览；不再显示禁用的加入按钮
- 增加提示：打开任务后可从层栈或资产库加入输入池
- 稳定版 5.39.21 / 开发版 5.39.21-dev.0
- 21 道门禁全过
## 5.39.20

**层栈新增「已入库」状态：按文件 sha256 判断是否已在资产池。**

- 详情接口每层带 `actualSha256`（磁盘真实文件），资产列表返回每个版本的 sha
- 层栈行把当前层实际 sha 与资产池版本 sha 比对
- 已在资产池：显示「已入库」静态标记；否则显示「入库」
- 入库成功后立即刷新状态，不用重开面板
- 稳定版 5.39.20 / 开发版 5.39.20-dev.0
- 21 道门禁全过
## 5.39.19

**修复层栈列表消失：LayerStackRows 漏了 return。**

- P4 插入右键共享弹窗时把 `rows` 的 return 漏掉，组件返回 undefined
- 恢复 `return rows.concat([ShareInputDialog])`；层栈行与弹窗都回来
- 稳定版 5.39.19 / 开发版 5.39.19-dev.0
- 21 道门禁全过
## 5.39.18

**P4 面板补齐：任务筛选/归档、资产库入口、图层入库。**

- 任务列表新增筛选：全部 / 进行中 / 已归档；默认只看进行中
- 归档按钮移到任务行右侧；归档任务显示「已归档」标记
- 面板顶部工具栏新增「资产库」，工作区级浏览资产，当前打开任务可加入输入池
- 层栈每行新增「入库」：把该层登记为工作区资产（不带 bbox/层序）
- 稳定版 5.39.18 / 开发版 5.39.18-dev.0
- 21 道门禁全过
## 5.39.17

**P4：面板资产库、输入池资产显示、任务归档。**

- 新增面板「资产库」：按状态过滤，显示 alias/版本/尺寸/标签；一键加入当前任务输入池
- 新增路由 `assets`（列表）与 `asset`（更新/弃用）
- 输入池显示 `as-xxxx@vN`，不再只有文件路径
- 新增 `task_archive` 工具 / `taskarchive` 路由 / 任务列表「归档/恢复」
- 任务摘要带 `archived`；归档只加标记，资产与文件保留
- 工具数 41 → 42；README / TOOLS / 架构同步
- 稳定版 5.39.17 / 开发版 5.39.17-dev.0
- 21 道门禁全过
## 5.39.16

**P2：输入池改成资产引用，跑轮次时复制快照。**

- `addAssetInput`：输入池条目 `{ assetId, assetVersion, mode:'reference' }`，pin 版本，sha256 去重
- 外部 `task_input add path` 兼容入口：先导入资产池再引用；不再复制到 refs/
- `task_input from`：源层先登记资产，再加入输入池
- `task_input` 支持 `assetId` + `version`
- `snapshotRoundInputs`：`task_run` / `task_capability` 执行时复制输入到 `tasks/<task>/inputs/<resultId>/` 并记录 assetId/version/sha256
- 新增测试 `tests/input-refs.test.mjs`；83 个用例通过
- 稳定版 5.39.16 / 开发版 5.39.16-dev.0
- 21 道门禁全过
## 5.39.15

**P1：工作区资产池的存储与工具。**

- 新增 `lib/core/assets.js`：
  - `assets.json` 台账 + `assets/<id>/vN.png` + `asset.json`
  - import / register / list / get / update / add_version / archive
  - sha256 去重；多版本；弃用不删文件；alias 唯一
- 新增 7 个工具：`asset_import` / `asset_register` / `asset_list` / `asset_get` / `asset_update` / `asset_add_version` / `asset_archive`
- 工具数 34 → 41；`docs/TOOLS.md` / README / 技能同步
- 新增测试 `tests/assets.test.mjs`、`tests/migrate-assets.test.mjs`
- 迁移脚本已在真实工作区 dry-run、副本 apply 验证幂等
- 稳定版 5.39.15 / 开发版 5.39.15-dev.0
- 21 道门禁全过
## 5.39.14

**右键图层 → 加入其他任务的输入池（复制文件，不复制 bbox）。**

- 新增 `addInputFromLayer`：跨任务复制层文件，记录来源 taskId/resultId/index/sha256
- 输入去重键为 sha256；同文件复用已有输入（`allowDuplicate` 可强制新建）
- `task_input` 增加 `from={taskId,resultId,index}` 与 `allowDuplicate`
- 面板右键层行（已保留层）打开任务选择器；同任务/缺失层禁用
- 只复制图片字节，不带位置、层序、确认状态
- 新增测试 `tests/share-input.test.mjs`
- 稳定版 5.39.14 / 开发版 5.39.14-dev.0
- 21 道门禁全过
## 5.39.13

**工具别名：降低智能体选错命令的概率。**

- `task_split` = `task_run` 别名（只跑 split）
- `capability_route` = `assets_capability` 别名（只管理路线）
- `capability_run` = `task_capability` 别名（执行能力）
- 工具数 31 → 34；docs/TOOLS.md / README / 技能同步
- 稳定版 5.39.13 / 开发版 5.39.13-dev.0
- 21 道门禁全过
## 5.39.12

**智能体文档重构：从「拆层插件」改成「图层生产台」。**

- `asset-studio` 技能新增启动协议：建任务后先路由，不自动 split
- 路由表：split / import / task_capability（生图/多图参考/合成/放大）/ derive / merge
- 明确停止条件：缺输入/意图冲突/缺关键参数才停，不向用户询问生产方式
- 全自动 A：AI 可 confirm/export/deliver，但必须过 audit/确认/过期检查
- 工具描述中性化：输入/产出/导出/交付；`task_run` 标明只跑 split
- `task_capability` 标明能力不限于拆层，先看 paramsHint
- docs/TOOLS.md 重新生成（31 个工具）
- 稳定版 5.39.12 / 开发版 5.39.12-dev.0
- 21 道门禁全过
## 5.39.11

**修复层栈背景按钮无实际效果。**

- `LayerStackRows` 里 Thumb 有重复 `style` 键，后者把背景覆盖回棋盘
- `StackPreview` 的容器样式仍硬编码 `96×96` + 棋盘，未用 `bg`/width/height
- 现在行缩略图/合成预览都跟随「背景：主题/棋盘」；非方形画布也按比例
- 稳定版 5.39.11 / 开发版 5.39.11-dev.0
- 21 道门禁全过
## 5.39.10

**补上 5.39.9 漏掉的层栈背景切换按钮，并确认进入稳定包。**

- 5.39.9 的 `stackBg` 状态/主题背景已生效，但「背景：主题/棋盘」按钮插入失败
- 5.39.10 补上按钮（`data-probe=stack-bg`），默认主题，偏好持久化
- 稳定版 5.39.10 / 开发版 5.39.10-dev.0
- 21 道门禁全过
## 5.39.9

**层栈默认改为主题背景，棋盘作为可切换检查模式；预览按画布比例。**

- 层栈合成预览/行缩略图默认 `S.bg`，不再整块棋盘
- 新增「背景：主题/棋盘」按钮，偏好存 `dshas.stackBg`，默认主题
- `StackPreview` 按 `canvas.w/h` 等比计算容器尺寸（不再固定 96×96）
- 层缩略图背景跟随切换；透明检查仍可用棋盘
- 稳定版 5.39.9 / 开发版 5.39.9-dev.0
- 21 道门禁全过
## 5.39.8

**修复多图层合并强制伸缩：原子能力 merge 现在按 bbox 摆放，不 resize。**

- `mergeLayers` 传给 merge 脚本的是 `{path,x,y,w,h}`（位置取 keeps.bbox，回落 trim）
- `merge_layers.py`：
  - 支持 `--canvas`，输出按任务画布尺寸
  - 每层按 `x/y` 贴图，**删除 `im.resize(...)`**，不再强制拉伸
  - 兼容旧的字符串数组格式
- 合并结果仍按内容裁剪并记录 trim；保留时 op=merge 不默认居中
- 单层默认居中收紧为 import / qwen-gen（拆层/合并/clean 保留 trim）
- 验证：两层 10×10 + 5×5 放在 (0,0)/(10,10)，输出 20×20，5×5 像素保持原尺寸
- 稳定版 5.39.8 / 开发版 5.39.8-dev.0
- 21 道门禁全过
## 5.39.7

**定位模型收紧：尺寸锁定，只改位置。**

- `bbox` 保存接口强制 `w/h = 文件真实像素`，忽略客户端传入的宽高
- 单层轮次保留时默认居中（多层仍继承 trim，避免构图散）
- 摆放弹窗：
  - 「重置」改为回到左上、保持实际尺寸（不再铺满画布）
  - 新增「整组居中」：按并集 bbox 平移所有层，相对位置不变
  - 取图带 `version`，层更新后弹窗不再显示旧图
- 测试同步：golden path 单层 40×20 在 100×100 画布默认 bbox `(30,40)`
- 稳定版 5.39.7 / 开发版 5.39.7-dev.0
- 21 道门禁全过
## 5.39.6

**修复历史轮次预览按旧 trim 拉伸（sr-0014：文件 500×1080，trim 仍 1920×1080）。**

- `buildTaskDetail` 返回的每层 `trim.w/h` 以文件真实尺寸为准，`x/y` 保留
- 修复轮次预览、内容尺寸标注、定位弹窗继续读旧 trim 导致的拉伸
- 导出仍按实际尺寸（5.39.5）
- 稳定版 5.39.6 / 开发版 5.39.6-dev.0
- 21 道门禁全过
## 5.39.5

**层文件物理尺寸变化时不再拉伸变形（以真实像素为准）。**

- `bboxOfLayer` 契约落地：`x/y` 继承 trim，`w/h` 取文件真实尺寸
- `setKeep` 保留时用 `imageSizeFile` 计算 bbox，移除再保留也会同步
- `buildTaskDetail` 每层附 `natural`，返回的 keeps bbox 用实际宽高
- 导出 `stack.json` 的 bbox 用实际宽高，导出不再按旧 trim 拉伸
- 新增测试 `tests/layer-dimensions.test.mjs`
- 稳定版 5.39.5 / 开发版 5.39.5-dev.0
- 21 道门禁全过
## 5.39.4

**修复层栈缩略图/合成图在 git 更新后不刷新。**

- 新增 `imageTick`：git 签名变化、保留清单增删时递增，强制 `Thumb` 重新取图
  （层清单里的 sha/mtime 没变、但文件已被 git 更新时也能刷新）
- `StackPreview` 的合成缓存 key 加入 `version`，不再复用旧合成图
- `imgBust = gitSig + layerSig + imageTick`
- 稳定版 5.39.4 / 开发版 5.39.4-dev.0
- 21 道门禁全过
## 5.39.3

**修复导入阶段「看大图」崩溃：`ReferenceError: api is not defined`。**

- 抽出的 `Lightbox` 没有 `const api = props.api`，调用点也没传 `api`
- 同类问题一并修复：`TextViewer` / `DeliverModal` / `ResourcePicker`
- 补 `NEED` 与调用点 props，避免再次漏传
- 清理 C4 收尾遗漏的 `setViewerTitle` / `setAuditOpen` 残留调用
  （状态已删，setter 仍在，点击审计/查看文本会抛 ReferenceError）
- 新增测试：
  - `tests/view-api-binding.test.mjs`：views 用 `api` 必须从 props 取且声明 NEED
  - `tests/app-stale-setters.test.mjs`：app 不得引用已删除的 setter
- 稳定版 5.39.3 / 开发版 5.39.3-dev.0
- 21 道门禁全过
## 5.39.2

**修复 `task_run` 报 `acquireLock is not defined`（稳定版 blocker）。**

- `lib/tools/task.js` 顶部补 `acquireLock` import（5.39.0 加并发锁时漏掉）
- 新增回归测试 `tests/task-run-lock.test.mjs`：临时工作区 + 假引擎，断言不再出现未定义错误
- 稳定版 5.39.2 / 开发版 5.39.2-dev.0；主 profile 双装
- 反馈报告 `feedback/inbox/20261213-2045-...` 标记 `fixed`，待真实拆层验证后归档
- 21 道门禁全过
## 5.39.1

- 客户端日志增加 `source`（stable/dev）与 `port`（Web 实例端口；桌面 App 为空），
  两个插件写同一个 `~/.dsh/.assets/client.log` 也能区分
- Host `clientlog` 路由保留 `source/port`
- `apply-start / apply-done / module-load` 带变体 id
- 修复 `stackRows` 在“过滤中”分支被展开成对象的问题（task-probe 抓到）
- 稳定版重打包 5.39.1，dev 生成 5.39.1-dev.0；主 profile 双装
- 21 道门禁全过
## 5.39.0

**变体架构：稳定版与开发版可同 profile 双装。**

- 新增 `tools/variants.mjs`（单一源）：stable / dev 两套标识
  - dev：`dev_` 工具前缀、`/api/asset-studio-dev`、`asset-studio-dev` kind、
    独立单例 key、开发版标题
- Host 读 `lib/variant.js`：工具注册自动加前缀，路由/表名从变体取
- Client 构建 `--variant stable|dev`：`__VARIANT__` 注入 ROUTE/KIND/单例 key/标题
- `tools/dev-package.mjs` 生成 `.dev/package` 时写 dev 变体并重建客户端
- 主 profile 现同时安装：
  - `@blackrock/asset-studio` 5.39.0（冻结 `releases/stable/package`）
  - `@blackrock/asset-studio-dev` 5.39.0-dev.0（`.dev/package`）
- 工具面：`task_*` 与 `dev_task_*` 并存；两个面板各占独立 slot
- 21 道门禁全过
## 5.38.1

**开发/发布环境隔离写进流程。**

- 开发：`dsh --profile asset-studio-dev --from-default-profile web --port 9257` + link 安装
- 发布验证：`asset-studio-verify` 干净 profile，装 tarball（不是 link、不是开发 profile）
- `skills/asset-studio-release` §2.1 / §3 与 `docs/RELEASING.md` §3 同步
- `pm/checklists/release.md`「装后」增加：开发 profile 已验、干净 profile 装 tarball、doctor、task_run
- 无客户端行为变更；21 道门禁全过
## 5.38.0

**架构文档化：清单作为单一源，查询与门禁都从它读。**

- `docs/architecture.json`：7 层 / 33 个客户端文件 / 规则 / 加功能路径
- `docs/ARCHITECTURE.md`：由 `tools/arch-doc.mjs` 生成，禁止手改
- `tools/arch-query.mjs`：`--file` / `--layer` / `--rules`，给智能体按需取有界上下文
- `tools/check-architecture.mjs`：新文件未登记、登记文件不存在、文档未同步 → 失败
- 门禁 20 → **21**；README/RELEASING/release 技能同步
- 新技能 `asset-studio-dev`（junction 到 DSH 技能目录）：40 行开发地图 + 决策表 + 查询命令
- 无客户端行为变更；版本号随门禁/文档更新
## 5.37.0

**C4 收尾：审计 / 文本查看状态派生。**

- 删除 `auditOpen`：弹窗打开由 `auditBusy || auditData !== null` 派生；关闭清空 data/busy
- 删除 `viewerTitle`：标题由路径 basename 派生（TextViewer 内计算）
- 修复抽出的弹窗（DeliverModal / FlowModal / Lightbox / TextViewer）缺少 `getStyles` 兜底 import
- `app.js` **1925 → 1923 行**；allowlist 同步下调
- 20 道门禁全过
## 5.36.0

**C4（第一批）：Publish / Derive 弹窗下沉。**

- 新增 `views/PublishDialog.js`：目录、zip 名、预览开关、结果、复制说明、打开文件夹
  - 记住目录由 `onSavedDir` 回写；发布后刷新由 `onPublished` 处理
- 新增 `views/DeriveDialog.js`：提示词 / seed / 生成中状态 / 错误
  - 提交成功后 `onDone(resultId)`，消息与刷新留在 TaskDetail
- TaskDetail 删除 8 个状态（publishDir/Name/Preview/Msg/Result、derivePrompt/Seed/Busy）与两段弹窗 JSX
- `app.js` **2017 → 1925 行**；allowlist 同步下调
- 20 道门禁全过
## 5.35.0

**C3：抽 `task/useTaskUi.js`（纯 UI 状态）。**

- 迁出：openSections / capsOpen / openLayerId / openExportId / compareMode / compareWide /
  stackSelect / stackFilter / stackPicked / hiddenKeys / formatPng / formatAtlas /
  importCenter / copyMsg / refMsg
- `compareRef` 与 ResizeObserver 一起进 hook（宽窄布局仍按容器宽度）
- TaskDetail 只保留数据 hook + git 快照 + 弹窗状态
- `app.js` **2040 → 2017 行**；allowlist 同步下调
- 20 道门禁全过
## 5.34.0

**清理旧交互死代码 + 把「移出轮次」变成可调用的内部工具。**

- 新增 `task_unlist` 工具（31 个工具），描述标 `【内部维护】`：
  把某一轮结果从清单移除（磁盘文件保留，git 可找回），只在清理错误/多余轮次时用
- 删除客户端死代码：`stageMsg`、`commitFile`、`adoptOne`、`dropOne`
  （无调用方；`op=select` / `op=unlist` 后端能力保留，`task_adopt` 仍可用）
- `docs/TOOLS.md` 重新生成；README / release 技能的「27/30 个工具」同步为 31
- `app.js` **2069 → 2040 行**；allowlist 同步下调
- 20 道门禁全过
## 5.33.0

**C1/C2：清理死状态 + 抽 `useTaskData`。**

- C1：删除只声明未使用的 `compareId`、`refPath`（`stageMsg` 仅写入未读取，留待 UI 收口）
- C2：新增 `client/src/task/useTaskData.js`
  - detail / detailWs / keeps / refFile / error / message / exporting / runTick / revisionTick
  - `load()`（初始 + refreshBus）、运行中计时、keeps 同步、常驻文件状态
- TaskDetail 只保留 git 快照、UI 选择与弹窗状态
- `app.js` **2114 → 2069 行**；allowlist 同步下调
- 20 道门禁全过
## 5.32.0

**继续拆视图：流程弹窗 / 资源选择 / Spinner。**

- `views/FlowModal.js`：`FLOW_LABELS` + `flowNodes` + `flowDetailRows` + FlowModal 一起迁出
- `views/ResourcePicker.js`：资源选择弹窗
- `Spinner` 迁入 `controls.js` 并导出（FlowModal 与 TaskDetail 共用）
- `app.js` **2618 → 2114 行**（-504）；allowlist 同步下调
- 20 道门禁全过
## 5.31.0

**继续拆视图：四个自包含弹窗迁出 app.js。**

- `views/Lightbox.js`：全屏看图
- `views/EnvModal.js`：环境体检
- `views/TextViewer.js`：文本查看
- `views/DeliverModal.js`：交付详情（`Thumb` 通过 NEED 传入）
- `app.js` **2904 → 2618 行**（-286）；allowlist 同步下调
- 20 道门禁全过
## 5.30.6

**UI 状态持久化，规避 ReviewView 重建后浮层收起。**

- 新增 `client/src/persist.js`：`usePersistedState(key, initial)`，前缀 `asset-studio:ui:`。
- ReviewView 持久化：
  - `stackOpen`（图层浮层展开）
  - `visibility`（眼睛显隐）
  - key 按 `taskId:resultId` 隔离
- 重建后这些状态自动恢复；zoom / 拖拽 / 确认中间态仍为瞬态，不持久化。
- 20 道门禁全过。
## 5.30.5

- 修复「提交/恢复后按钮与缩略图不更新」：行内动作完成后递增 `revisionTick`，
  ReviewView 的 key 纳入 tick，强制重建一次，用最新 detail 渲染。
- 日志已证明恢复后 `review-result differs=[] dirty=[]`；数据正确但旧实例画面滞留，重建是兜底。
- 20 道门禁全过。
## 5.30.4

- `debug:review-result` 增加 `dirty=[...]`：确认提交后 ReviewView 收到的 dirty 列表是否已清空。
- 20 道门禁全过。
## 5.30.3

- 增加 `debug:review-result` 日志：每次 ReviewView 收到新 result 时，记录
  `result.id differs=[...] count=N`，用于判断"恢复后按钮仍在"是数据没刷新还是渲染问题。
- 20 道门禁全过。
## 5.30.2

**分级全链路日志（诊断构建）。**

- 新增 `client/src/trace.js`：`debug / info / warn / error`，默认 **debug**；
  可用 `localStorage.setItem('asset-studio:log','info')` 降噪。
- 日志覆盖：
  - `debug:gitstate-poll`（每次轮询）
  - `info:gitstate-init / change / start / refresh`
  - `warn:gitstate-fail`
  - `debug:task-load` / `info:task-load-done`
  - `info:gitstate-reload`（签名变化触发重拉）
  - `debug:img-bust`（缩略图版本变化）
  - `info:review-update / original / revert / commit`
- 20 道门禁全过。
## 5.30.1

- `git-state` 增加诊断日志（不按每次轮询写，避免 1.5s 一条刷屏）：
  - `gitstate-start`：开始监听（session + route）
  - `gitstate-init`：首个快照
  - `gitstate-change`：签名变化（head / revision / dirty 数）
  - `gitstate-refresh`：动作后手动刷新
  - `gitstate-fail`：请求失败原因
- 说明：客户端 bundle 只在页面加载时取一次，装新版本后需要刷新一次；刷新之后轮询才会跑新代码。
- 20 道门禁全过。
## 5.30.0

**Git 状态单事实源：`op=gitstate` + `git-state` 单例（1500ms）。**

### 服务端

- 新增 `lib/io/gitstate.js`：`parsePorcelain`（含重命名/引号路径）、`statOf`、`buildGitState`
- 新增 `op=gitstate`：返回 `head / revision / dirty / count / files[{path,code,mtimeMs,size}]`
- `buildTaskDetail` 的层对象补 `mtimeMs / size`
- 新增 4 条单测

### 客户端

- 新增 `client/src/git-state.js`：单例轮询、订阅、`refreshGitState()`
  - 签名 = `head | revision | files(path:code:mtimeMs:size)`
  - 首个快照初始化，之后只在签名变化时通知
- Panel 与 TaskDetail 都改为 `useGitState()`；删除 Panel 的 `op=status` 轮询、
  TaskDetail 的 `useGitWatch` 与两个 5 秒详情轮询
- 详情失效：git 签名变化 → 重拉 `op=task`
- 缩略图版本：`layer.sha256 + mtimeMs + size`（ReviewView 每层）；全局 `imgBust` 含 git 签名
- 更新/原始/回退/提交全部完成后调用 `refreshGitState()`；refreshBus 仅保留即时快路径

### 清理

- 删除 `git-watch.js`（被 git-state 取代）
- `app.js` 2927 → 2905 行（allowlist 下调）
- 20 道门禁全过 · 单测 72 → 76
## 5.29.0

**Git 状态独立观察通道（不走 refreshBus）。**

- 新增 `client/src/git-watch.js`：`useGitWatch` 每 3 秒查一次 `op=status`，
  只有 `revision` 或 dirty 文件清单变化时才通知；TaskDetail 收到就重拉 `op=task`。
- 覆盖不经过事件总线的变更：外部编辑器保存、git 提交、恢复原始版本、`提交全部`。
- 与 5.28.3 的 5 秒详情轮询并存（双保险），缩略图仍按层 `sha256` 换 URL。
- 20 道门禁全过。
## 5.28.5

- 修复「提交全部」无效：Panel 与 ReviewView 的 `op=commit` 请求都漏了 `session`，
  服务端返回 400（缺少 session），所以点击后工作区仍是未提交、横幅一直挂着。
- 两处请求补上 `session`。
- 20 道门禁全过。
## 5.28.4

- 修复「恢复原始版本」后工作区仍留一个未提交改动（`.assetstudio/workspace.json`）：
  之前先提交层文件、再写清单 sha，清单就留在 dirty 状态（面板一直显示「提交全部 1」）。
- 现在先同步清单 sha，再把层文件 + 清单一起提交；恢复后工作区是干净的。
- 20 道门禁全过。
## 5.28.3

**提交后详情/缩略图不更新的兜底修复。**

- TaskDetail 每 5 秒轮询一次 `op=task`（仅页面可见时）——不再只依赖 refreshBus；
  提交/恢复后最多 5 秒详情（含 `originalDiffers`）会自己更新。
- 缩略图版本号纳入各层 `sha256`：提交后即使 `dirty` 清空，图片 URL 仍会变化，
  不会命中浏览器里编辑前的旧缓存。
- `app.js` 空白行压缩，规模 2942 → 2927（allowlist 同步下调）。
- 20 道门禁全过。
## 5.28.2

- 「原始」改为**不超时**的两段式：第一次点击进入「确认恢复」并给出一条提示（不再 3 秒后自动取消）。
- 第一次点击会写 `original-click ... first` 日志，第二次写 `... confirm`；用于确认点击是否真正到达处理器。
- 按钮补 `onPointerDown` 阻止冒泡，避免被行拖拽拦截。
- 20 道门禁全过。
## 5.28.1

**修复：提交/恢复后详情不刷新，导致看不到「原始」、缩略图也不更新。**

- 根因：ReviewView 抽成独立组件后只能通过 `refreshBus` 通知外层，但 **TaskDetail 没有订阅**，
  只有 Panel 订阅；Panel 重拉的是任务列表，不是当前详情。
- TaskDetail 现在订阅 `refreshBus`：提交/恢复/回退/更新后重新拉 `op=task`（与首屏 load 合并在一个 effect）。
- ReviewView 的「更新 / 原始 / 回退」动作完成后也调用 `props.onChanged`（三处使用点全部接线）。
- 20 道门禁全过。
## 5.28.0

**恢复原始版本后直接提交，不再停在「未提交」。**

- 路由 `original`：复制 `.original` 快照后立刻 `commitWorkspace`（只提交这一层），
  并把清单里的 `sha256 / updatedAt / updatedBy` 同步成恢复后的值。
- 返回体新增 `committed / hash`；消息改为「已恢复并提交原始版本」。
- 自动提交失败时保留恢复结果，并明确报「自动提交失败：…」。
- 恢复仍会让「确认」失效（内容变了），需要重新「确认这版」。
- 20 道门禁全过。
## 5.27.3

- 修复 ReviewView 抽出后缺 `refreshBus`：点击「原始 / 回退 / 更新 / 提交」会在动作完成后抛
  `refreshBus is not defined`；现在由外层传入（NEED 已登记）。
- 「原始」按钮的既有设计不变：仅当 `originalDiffers === true`（当前内容 ≠ 原始快照）时出现，
  两段式确认（3 秒内再点一次）；「回退」只处理未提交改动。
- 20 道门禁全过。
## 5.27.2

- 修复展开拆层画布报 `EyeIcon is not defined`：ReviewView 还需要 `EyeIcon`（图层行眼睛）注册了 NEED 但没传。
- ReviewView 冒烟升级为**深执行**：返回的树继续跑子组件，能抓「组件类型 undefined」。
- 20 道门禁全过。
## 5.27.1

- 修复展开拆层画布报 `fill is not defined`：ReviewView 抽出后漏了 `api / fill / t` 三个外层依赖，且漏 import `PreviewToolbar`。
- ReviewView 的 NEED 补上 `api / fill / t / Thumb / Lightbox`。
- `task-probe` 新增 **ReviewView 冒烟**：用最小 props 直接渲染一次，能提前抓到这类"展开才执行"的缺失依赖。
- 20 道门禁全过。
## 5.27.0

**拆出最大的一块：`ReviewView`（拆层画布）迁到 `views/ReviewView.js`。**

- 本轮合成图 / 图层列表 / 勾选保留 / 定位 / 派生 / 全屏查看全部进组件
- `Thumb` 与 `Lightbox` 通过 NEED 声明由外层传入；`useStoredSize` 从 controls 导入
- `app.js` **3353 → 2942 行**（突破 3000 行）；allowlist 同步下调
- 20 道门禁全过 · `task-probe` 渲染 + 深执行通过
## 5.26.1

- 修复「对比层栈」报 `api is not defined`：StackView 抽到 views 后只传了 Thumb，漏了取图用的 `api`。
- StackView 的 NEED 补上 `api`，门禁会校验调用处传入。
- 20 道门禁全过。
## 5.26.0

**继续拆历史轮次：StackView（层栈合成预览）抽到 `views/StackView.js`。**

- 按 keeps 顺序与 bbox 合成预览、失败给说明；`Thumb` 通过 NEED 声明由外层传入
- `app.js` **3353 → 3294 行**；allowlist 同步下调
- `task-probe` 深执行 110 个组件通过
- 20 道门禁全过
## 5.25.0

**继续拆历史轮次：卡片头抽到 `views/HistoryCardHeader.js`。**

- 标题行（轮次/层数/耗时/保留数/对比下拉/展开箭头）+ 参数摘要进组件
- 展开后的画布与对比仍留在 TaskDetail（依赖 ReviewView / StackView / chip 拖拽）
- `app.js` **3418 → 3353 行**；allowlist 同步下调
- `task-probe` 深执行 110 个组件通过
- 20 道门禁全过
## 5.24.0

**层栈行与拖拽状态迁入 `views/LayerStackRows.js`。**

- 行渲染、拖拽排序（含落点计算）、眼睛、改名、勾选、定位/引用/移出全部进组件
- `dragOrder / dragDelta / dragOver / dragFrom / dragOverRef / renamingKey / renameValue` 从 TaskDetail 移除
- 保留清单与持久化动作仍由外层回调（`onMove / onRename / onToggleHidden / onToggleKeep / onPosition / onCopyHandoff`）
- `app.js` **3564 → 3418 行**；allowlist 同步下调
- `task-probe` 深执行 100 个组件通过
- 20 道门禁全过
## 5.23.1

- `task-probe` 增加**深执行**：TaskDetail 渲染后把树里的函数组件都跑一遍（含点击后打开的弹窗），
  抓 `ReferenceError/TDZ` 与「组件类型 undefined」（忘 import / 忘传 prop）。
- 这次能覆盖到 84 个组件；后续 LayerStack 状态迁移用它做自动验证。
- 20 道门禁全过。
## 5.23.0

**继续拆视图：StackPreview（层栈缩略图 + 合成大图）。**

- 新增 `client/src/views/StackPreview.js`：按 bbox 叠放可见层、点击合成大图并交给外层放大
- `api` / `Thumb` 通过 NEED 声明并要求调用处传入；合成缓存留在组件内
- `app.js` **3627 → 3564 行**；allowlist 同步下调
- LayerStack 的行与拖拽（drag/rename 状态）仍需单独一轮迁移
- 20 道门禁全过 · 单测 72
## 5.22.2

- 修复打开/点击定位时的 `React error #130`：`PositionModal` 需要 `api` 与 `Thumb`，但调用处没传，
  渲染到 `Thumb` 时类型 undefined。
- 视图新增 **NEED 声明**（`export const NEED = ['api','Thumb']`）；`check-view-raw` 会校验
  `h(View, {...})` 里确实传了这些 prop——"拆视图后忘了传参数"这类问题静态拦截。
- 新增 NEED 门禁单测。
- 20 道门禁全过 · 单测 71 → 72。
## 5.22.1

- 修复点击层栈「定位」报 `Field is not defined`：PositionModal 抽到 views 后漏 import `Field`。
- `check-view-raw` 增加 **primitive import 检查**：视图/app 里 `h(Field)` 等必须真的 import 或本地声明，
  否则门禁失败（这次事故静态就能拦住）。
- 新增 2 条门禁单测（漏 import / 正确 import）。
- 20 道门禁全过 · 单测 69 → 71。
## 5.22.0

**继续拆视图：PositionModal（摆放弹窗）。**

- 新增 `client/src/views/PositionModal.js`：拖虚线框 / 居中 / 重置整画布 / 保存 bbox
- `api` 与 `Thumb` 由外层 prop 传入（请求与取图仍走 app 客户端）；行为与之前一致
- `app.js` **3827 → 3627 行**；allowlist 同步下调
- LayerStack 主体（行 + 拖拽 + 确认条）留到单独一轮
- 20 道门禁全过 · 单测 69
## 5.21.0

**继续拆视图：InputPool。**

- 新增 `client/src/views/InputPool.js`：输入池列表 / 默认拆哪张 / 导入居中 / 行内动作（智能体、加入层栈、编辑、文件夹、更新、移除）
- 受控：剪贴板、导入、打开、更新、移除、缩放均由外层传入；`Thumb` 暂以 prop 传入（取图 hook 仍依赖 app 的 api）
- `app.js` **3862 → 3827 行**；allowlist 同步下调
- 20 道门禁全过 · 单测 69
## 5.20.0

**继续拆视图：DeliverSection。**

- 新增 `client/src/views/DeliverSection.js`：签收状态 / 选哪份导出 / 交付 & 发布按钮 / 发布历史
- `app.js` **3920 → 3862 行**；allowlist 同步下调
- 受控组件：复制、打开目录、详情弹窗、发布弹窗仍由外层处理（副作用不外溢）

### 验证

- 20 道门禁全过 · 单测 69
## 5.19.0

**继续拆视图：ExportSection + Checkbox 入 controls。**

- 新增 `client/src/views/ExportSection.js`：导出摘要 / 格式 / 导出按钮 / 历史产物 / 下一步
  （受控：状态与动作仍在外层，`fileRow` 与 `nextStepNode` 由外层传入）
- `Checkbox` 从 `app.js` 迁到 `controls.js` 并导出——视图文件可以直接复用 primitive，
  不再需要把控件当 prop 传
- `app.js` **4035 → 3920 行**；`client-size-allowlist` 同步下调到 3920（只减不增）
- 20 道门禁全过 · 单测 69
## 5.18.0

**步骤④：视图开始分块 + 文件规模门禁。**

### 抽出视图

- `client/src/views/PreviewToolbar.js`：预览工具条（内容/画布分段 + 图层栈按钮）
- `client/src/views/NewTaskDialog.js`：新建任务弹窗（受控组件，状态仍在 Panel）
- `app.js` 4085 → **4035 行**；构建模块 10 → 11

### 新增门禁：`check-client-size`

- 客户端源文件上限 **800 行**
- `tools/client-size-allowlist.json` 登记例外（当前只有 `app.js 4035`）
- 规则：超限未登记 → 失败；已登记但变长 → 失败（**只减不增**）；回落到 800 以内仍登记 → 失败（要求移出）

### 验证

- 新增 5 条规模门禁单测
- 门禁 19 → **20** 道全过 · 单测 64 → **69**
- PM 草案：步骤①–④完成，状态 **done**（后续按视图继续拆）
## 5.17.0

**CSS 步骤③：三条防漂移门禁 + 原生控件收口。**

### 新增门禁（16 → 19）

| 门禁 | 规则 |
|---|---|
| `check-css-tokens` | `parts/` 除 tokens 外禁止裸色值（#hex / rgb / hsl）；`var()` 的 fallback 允许写颜色 |
| `check-view-raw` | `views/`、`app.js` 禁止 `h('button'/'input'/'select'/'textarea'/'form')`；primitive 与 `ui/` 例外，必要时行内标 `allow-raw` |
| `check-client-artifact` | 只读 `client.js`：断言 `dshas-btn--` / `dshas-seg__item` / `dshas-modal__body` / `@layer …` 存在，且旧的“内联 CSS 注入”已消失 |

### 顺带修复

- `app.js` 里最后一处原生 `<textarea>`（derive 提示词）改用 `Field as="textarea"`，视图层不再直接写原生控件

### 验证

- 新增 4 条门禁单测（var() 剔除 / 裸色值 / allow-raw / 产物标记）
- 19 道门禁全过 · 单测 60 → **64**
- 文档中的“15 道门禁”统一更新为 19（README / RELEASING / release 技能）
## 5.16.0

**CSS 步骤②：Btn / Segmented / Modal 迁到 class + CSS 状态。**

- `parts/20-components.css`：`.dshas-btn`（含 primary/ghost/icon/mini/bare/keepOn、hover/active/pressed/disabled/focus-visible）、
  `.dshas-seg` / `.dshas-seg__item`、`.dshas-modal` / `__header/__title/__body/__footer`
- `Btn`：颜色/状态交给 CSS；内联只留几何；调用方传入的 `S.btn`/`S.mini` 颜色键被过滤（避免内联覆盖 hover）
- `Segmented`：删掉 React hover/focus state，改 `:hover` / `:focus-visible` + `[aria-pressed]`
- `Modal`：结构样式入类，动态 width/height/maxHeight 仍内联；保留 elevation 描边变量
- 16 道门禁全过
## 5.15.0

**CSS 分层落地（步骤①）：样式片段化 + 构建期拼接 + 契约门禁。**

### 结构

```
client/src/styles/
  app.css                 @layer + @import 清单（不写规则）
  parts/00-tokens.css     语义 token（当前由 tokens.js 注入，占位）
  parts/10-base.css       现有全局 CSS（从 app.js 原样迁入）
  parts/20-components.css 原子控件样式（骨架，迁移见 PM 草案）
  parts/30-views.css      视图布局（骨架）
  parts/90-responsive.css 媒体查询集中（骨架）
  parts/99-theme.css      主题覆盖（骨架）
@layer tokens, base, components, views, responsive, theme;
```

### 构建

- `tools/client-build.mjs` 读 `app.css`，按 import 顺序把片段包进各自的 `@layer`，
  生成 `client/src/styles.gen.js`（`PANEL_CSS` 字符串），`app.js` 注入该字符串
- 不再在 `app.js` 里内联一大段 CSS；视觉与 5.14.4 一致

### 门禁

- 新增 `tools/check-css-layers.mjs`：层顺序 / import 必带 layer / 重复 import /
  app.css 不许写规则 / parts 不许有未 import 的片段；接入 `tools/gates.mjs`
- 门禁 15 → **16**

### 验证

- 新增 5 条 CSS 契约单测（合法/规则/顺序/重复/未知层）
- 16 道门禁全过 · 单测 55 → **60**
- PM 草案状态：decided → in-progress（步骤①完成）
## 5.14.4

- 修复点「工作区能力」标题展开时把下方整块文本选中：
  - 标题行 `userSelect: none` + `onMouseDown preventDefault`
  - 补 `role=button` / `tabIndex` / `aria-expanded` / Enter·Space 切换
- 15 道门禁全过。
## 5.14.3

- 修复「工作区能力（N）」标题被挤成竖排：它误用了 `S.row` + `S.stageName`（后者带固定 `width:56px`）。
  改为独立容器 + 自适应标题行（`flexWrap` 允许窄面板换行）。
- 15 道门禁全过。
## 5.14.2

- 层引用 / 输入池引用末尾补一行 `需求：`，与段级交接一致（最后一行永远是需求）。
- 修正输入池「智能体」仍复制旧的两条命令：改为 `[asset-studio] t-007/in-x · 输入池 · 名字` + `需求：`。
- 技能文档同步：短引用同样以 `需求：` 结尾（不写也能当纯引用用）。
- 15 道门禁全过。
## 5.14.1

- 交接文本统一：**首行 `[asset-studio]` 插件标记 + 上下文 + `需求：`（永远最后一行）**。
- 去掉「（细节：task_context…）」尾巴：机器提示只留在技能协议里，不干扰用户写需求。
- 交付/发布/层引用的复制文本也统一加 `[asset-studio]` 前缀。
- 技能 `skills/asset-studio/SKILL.md` 的交接段同步为新格式，明确“最后一行是需求”。
- 15 道门禁全过。
## 5.14.0

**交接文案改为「上下文 + 需求」；面板加只读能力清单。**

### 交接文本

- 去掉过期的「参考图（未挂参考图）」：改读**输入池**（`in-1 · 路径 · sha8`）
- 不再把「拆层」写死；统一给：
  ```
  工作区：… 任务：…
  输入池：in-1 · refs/…（sha …）
  当前层栈：N 层 · 已确认/未确认
  可用能力：split / merge / … / qwen-edit
  需求：……（在这里写）
  ```
- 导出/交付段同样改为“当前层栈 + 需求”，不再引用已废弃的评审字段

### 能力清单（只读）

- 任务详情顶部新增「工作区能力（N）」折叠块，默认收起
- 每行纯文本：`name · 内置/注册 · 输入类型 · 参数名 · 脚本名`，不点击、不选中
- 数据随 `buildTaskDetail` 返回：内置按固定顺序、注册按字母序
- `capabilitySummary` 新增 `params`（参数名）与 `scriptName`（只文件名）

### 验证

- 上下文单测补充能力顺序/参数名/脚本名断言
- 15 道门禁全过 · 单测 54 → 55
## 5.13.0

**交接机制重做：交接只给定位，需求在聊天里写。**

### 新增 `task_context`（工具 + 路由）

- ref 格式：`sr-0001#0` / `sr-0001#0,1,3` / `in-1`；省略 = 当前保留清单
- 返回：workspace、任务摘要、targets（path/abs/sha256/尺寸/trim/来源/是否存在）、keeps、inputs、
  确认状态，以及**能力清单**（内置 + 工作区注册，含 paramsHint）
- 事实以磁盘为准：sha 与尺寸现场读取，不信任清单里的旧值

### 面板交接改为短引用

```
[asset-studio] t-007/sr-0028#0 · 导入层 376×422 · sha 49b3a92e
（细节：task_context taskId=t-007 refs=["sr-0028#0"]）
```

- 层栈每行新增「引用」；输入池「智能体」改为复制 `in-x` 引用
- **不再弹需求输入框**：用户在同一条消息里接着写需求
- 阶段级「交给智能体」去掉已废弃的评审/`acceptedResult` 文案，改为需求模板 + `task_context` 提示

### 技能协议

`skills/asset-studio/SKILL.md` 增加「交接引用」：先 `task_context` → 核对 sha → 读需求 →
选工具/能力 → 回报 resultId 与偏差。

### 验证

- 3 条上下文单测（层 ref / 输入 ref / 非法 ref）
- 15 道门禁全过 · 工具 29 → **30** · 单测 51 → **54**
## 5.12.4

- 「导出到目录」按**工作区**记住上次目标目录（`localStorage: asset-studio:publish-dir:<工作区>`）。
  - 打开弹窗自动回填；成功发布后写入。
  - 没有记录时回退到「最近一次发布的 zip 所在目录」。
  - 只是本机 UI 偏好，不写进工作区清单/git；换工作区互不影响。
- 弹窗提示改为「目标目录会按工作区记住」。
- 15 道门禁全过。
## 5.12.3

- 修复：预览工具条仍是旧的两个按钮（5.12.1/5.12.2 只改了 `Segmented` 组件本身，`ReviewView` 里的旧 `frameBar` 没被替换）。
- 现在 `frameBar` 真正渲染 `Segmented`：蓝底白字、无描边、hover 淡蓝、120ms 过渡。
- 15 道门禁全过。
## 5.12.2

- `Segmented` 重做为**填充式 tab**：去外层描边与滑块，选中项蓝底白字（`S.accent`/`S.onAccent`），
  未选中 muted 文字；hover 用 `keepSoft`（accent 12%），120ms 背景过渡。
- 高度 22px、圆角 `radiusSm`，与工具条里的 ghost 按钮对齐；焦点环用 accent 1px。
- 去掉“滑块+双层圆角”的开关观感，语义回到二选一 tab。
- 15 道门禁全过。
## 5.12.1

- 预览画框切到**右上工具条**：`[内容|画布]`（分段控件）+ `图层栈`同一行，不再占画布上方一行。
- 新增可复用 `Segmented` 控件（滑块跟随选中项，`aria-pressed`）；说明改走主题化 tooltip。
- 对比模式仍锁定画布框、隐藏分段控件。
- 15 道门禁全过。
## 5.12.0

**预览画框统一：轮次卡默认「内容框」，对比强制「画布框」；导入可显式居中。**

### 轮次预览

- 默认按**可见层并集**裁切（内容框），小层/靠边层不再显得“空”
- 右上角（预览上方）`[内容 | 画布]` 切换，选择记在 `localStorage`
- 元信息多一行：`内容 376×422 @ (0,0)` / `画布 1920×1080 @ (0,0)`
- **对比模式强制画布框**（两边同一坐标系才可比），锁定时不显示切换条
- 无 trim 的层按自身像素尺寸放在 (0,0) 参与并集

### 导入居中（显式选项）

- 输入池标题旁新增「导入居中」勾选（默认不勾 = `origin`）
- 勾选后「加入层栈」与弹窗里的「加入层栈」都传 `place: 'center'`
- 只是初始位置，之后仍可拖动；默认策略不变

### 验证

- 15 道门禁全过 · 面板深度渲染 26 组件 · 点击冒烟 4 探针
## 5.11.3

- 修复：新建任务成功后弹窗不关闭。
  - 成功分支补 `setNewOpen(false)`；失败时保持打开（能看到错误信息）。
- 15 道门禁全过。
## 5.11.2

- `Modal` 新增 `heightVh`：按视口百分比固定高度，内容在 body 内滚动（不再跟随内容高度）。
- 「新建任务」弹窗改为 **60vh**，选「自定义画布」时宽高行不会被挤掉；底部按钮固定可见。
- 15 道门禁全过。
## 5.11.1

**修复：弹窗里选了画布，创建出来的任务仍是默认 512×512。**

- 根因：后端的 `canvas` 参数已经通了（`task-create` → `createTask`），但**面板提交时没把 canvas 放进请求体**，
  于是后端一直按默认处理。
- 修法：`doCreateTask` 组装画布（auto / 预设 / 自定义）并随请求提交；非法宽高在面板侧先拦。
- E2E 验证：`op=task-create` 带 `canvas:{w:1920,h:1080}` → 任务画布 `{"w":1920,"h":1080,"source":"manual"}`。
- 15 道门禁全过。
## 5.11.0

**新建任务弹窗：标题 / 参考图 / 画布（含自定义宽高）。**

### 面板

- 「新建任务…」打开弹窗，不再在内联栏里挤标题/路径/选图/创建四个控件
- 弹窗内容：
  - 标题
  - 参考图（粘路径或「选图…」，多图时给下拉）
  - 画布：自动（按参考图）/ 512 / 1024 / 1536 / 2048 / **自定义宽高**（16–8192）
  - 模板（只有多模板时出现）
- 创建成功自动关闭弹窗并刷新列表

### 数据

- `task_create` / `task-create` 新增 `canvas: {w,h}`（可选）
- 手动画布 `source: 'manual'`；**参考图不会覆盖手动画布**
- 不传画布时行为不变：按参考图尺寸，读不到用默认 512²

### 验证

- 4 条单测（手动画布/参考图不覆盖/非法回落/参考图尺寸）
- 15 道门禁全过 · 单测 47 → **51**
## 5.10.0

**架构收敛（用户确认的 1/2/3）：摆放唯一实现、golden path 回归、publish 进模型。**

### 1. `lib/core/placement.js`：摆放规则只此一份

```js
resolvePlacement({ natural, sourceTrim, sourceSize, declared, canvas, place })
// 位置：声明 > 继承源层 > (0,0)；place:'center' 是显式策略
// 宽高：恒等于真图（任何来源都不许改）
```

- `import-layer` / `capability-run` / `derive clean` 全部改为调用它，删掉三份各写各的逻辑
- 6 条表驱动单测（声明优先/继承/仅尺寸/显式居中/缺尺寸/取整）

### 2. golden path 回归（`tests/chain.test.mjs`）

```
导入 → 保留（bbox=trim）→ 确认 → 模拟导出 → 签收 → 发布
```

一次性钉住这几轮踩过的坑：导入尺寸/trim、deliver 前置、publish 记账。
（引擎本身由 engine-probe 覆盖，这里只走模型链路，跑一次 <1s）

### 3. `publish` 写进任务模型

- `task.publishes: [{ id, zip, zipSha256, bytes, files, exportId, at, by }]`
- 面板/审计不再扫 `publish/` 目录拼历史（目录扫描仅作旧数据兜底）
- 发布仍不写 `deliver` 阶段（避免被当成一次签收）

### 验证

- 15 道门禁全过 · 单测 40 → **47**（placement 6 + chain 1）
## 5.9.0

**摆放策略收敛：插件只记录事实，适配交给能力脚本或人。**

### 规则（唯一真相）

```
位置优先级：脚本声明 placement > 继承源层 x/y > (0,0)
w/h：恒等于层文件真实像素尺寸（任何来源都不许改）
```

- `capability` ABI 扩展（向后兼容）：`outputs: [{ path, placement?: {x, y} }]`；
  `placement` 只决定位置，宽高由真图决定。
- `import`：默认 `(0,0)`；`place: 'center'` 作为**显式选项**（接口，不是隐式策略）。
- 删除了插件里的所有“猜几何”代码：宽高比 ≤5% 按整画布、导入默认居中、能力产物居中。

### 引导（插件该做的部分）

- `task_import` 的 `place` 参数与说明：默认 origin，center 只是初值，之后可拖。
- `task_capability` 描述里写明 ABI 的 `placement` 字段。
- 已知坑：导入大图默认从左上角开始、右下会被画布裁切；小图贴左上、右侧留空。
  → 由能力层声明位置，或人在层栈里拖动；插件不替用户做适配。

### 验证

- 导入单测改为默认 origin + 新增 place=center 用例（4 条）
- 15 道门禁全过 · 单测 39 → 40
## 5.8.0

**能力产物 / 派生层补尺寸与摆放信息（和导入层同一类修复）。**

- `lib/core/artifacts.js`：新增 `imageSizeBuffer` / `imageSizeFile`（PNG/JPEG/BMP/WebP VP8X/VP8L），
  `import-layer` 改为共用实现，删除本地副本。
- `capability-run`：每个产物写 `width/height`，并推导 `trim`：
  1. 源层有 `trim` → 继承位置，尺寸用真实像素；
  2. 源层只有 `width/height` → 按原始尺寸放左上（**宁可留白，不拉伸**）；
  3. 都没有 → 宽高比与画布相差 ≤5% 时按整画布摆（全场景渲染），否则原始尺寸居中。
- `derive clean`：清洁底的层补 `width/height/trim`（继承源层位置）。
- 影响：之后新跑的能力（shadow-split / shadow-pair / 其它）与 clean 不再因缺元数据被整画布拉伸。
- 旧轮次（如 sr-0019）保持原样：宽高比与画布差 0.8%，导出为 1.5× 等比放大；要完全一致可重跑能力。
- 15 道门禁全过。
## 5.7.1

- 导出前增加**旧导入层守卫**：`op=import` 且缺 `trim/尺寸` 的层直接报错（提示重新 task_import），
  避免旧数据静默按整画布拉伸。
- 已按确认清理所有登记工作区里的旧导入轮次（扫描 5 个工作区，当前为 0）。
- 15 道门禁全过。
## 5.7.0（破坏性）

**导入图层改为按原始尺寸摆放：不放大、不缩小、居中；导出按画布裁切。**

### 之前的 bug

导入层只记了 `path/sha256`，没有 `trim/width/height` → `task_keep` 的 `bboxOfLayer` 回落到整画布 →
`export.py` 把图 `resize` 到画布尺寸 → **非等比方比的图被拉伸变形**（例如 2048×1024 塞进 1536×1024）。

### 现在的规则

- 读真图尺寸（PNG/JPEG/BMP/WebP VP8X/VP8L；读不出直接拒绝，让用户先转 PNG）
- `trim = { x: (画布.w - 图.w)/2, y: (画布.h - 图.h)/2, w: 图.w, h: 图.h }`，**scale 恒为 1**
- 图比画布大 → x/y 为负；导出时 `paste_box()` 按画布**裁切**（不再拉伸）
- 图比画布小 → 居中留空，不放大

### 不兼容说明

- 旧导入轮次没有 trim/尺寸，无法可靠修复；**本项目当前为发布前版本，统一清除**（verify-workspace 里 t-003 的 sr-0021/sr-0024 已删，需要时重新导入）
- 以后重新导入即按新规则生成

### 验证

- 新增 3 条单测（512² 居中、2048×1024 居中越界、路径/trim 落盘）
- 15 道门禁全过 · 单测 36 → **39**
## 5.6.1

**修复：任务面板 `React error #310`（Rendered more hooks than during the previous render）。**

- 根因：5.6.0 新增的「运行中每秒计时」`useEffect` 被放在 `if (detail === null) return` 之后；
  首次渲染（detail 还没加载）少执行一个 hook，加载完成后多执行一个 → hook 数量不一致。
- 修法：把该 effect 移到所有提前 return 之前（紧跟轮询 effect），并加注释说明原因。
- 教训：任何 hook 都必须放在组件顶部区域；提前 return 之后只能有纯计算与 JSX。
- 15 道门禁全过。
## 5.6.0

**P0 打磨：运行时可见性 + 并发保护 + 发布目录错误人话。**

### 运行中状态（拆层 3–8 分钟不再像卡死）

- `task_run` 开始时写 `stage.startedAt` 与 pid；失败时写 `finishedAt`/`lastError`。
- 面板拆层段：**SVG 旋转指示器** + `已耗时 N 分 N 秒` + 预计时长；悬停「说明」看主题化 tooltip
  （引擎在本机跑、面板 5 秒刷新、可切走不影响后台）。
- 每秒 tick 只在 `running` 时挂定时器，跑完自动停。

### 并发保护（文件锁）

- 新增 `lib/core/lock.js`：`<工作区>/.assetstudio/locks/<task>-<op>.lock`，带 pid/时间/说明。
- `task_run` 取 `taskId-run` 锁；`publish`（工具与路由）取 `taskId-publish` 锁。
- 重复触发直接报错：`这个任务的拆层还在进行中（开始于 …，进程 …）`；45 分钟陈旧锁自动接管。
- 单测 3 条（拒绝/释放后可取/陈旧接管）。

### 发布目录错误说人话

- `ENOENT` → 目标目录不存在或路径不合法；`EACCES/EPERM` → 没有写权限；`ENOSPC` → 空间不足。
- 目标路径是文件、或建目录失败时，都给出可操作提示，不再直接抛原始错误码。

### 验证

- 15 道门禁全过 · 单测 33 → **36**
## 5.5.0

**场景覆盖打磨（第一批）：把"会拆错/会误判/会找不到"的场合补上。**

- **默认拆哪张**：输入池每行标 `· 默认拆这张`（`task_run` 省略 inputId 时取最后一张）。多输入时不再靠猜。
- **空层提示**：层栈行显示 `可能空层`（`alpha_max < 60`），避免把几乎全透明的层留在导出里。
- **发布历史**：交付段列出 `tasks/<task>/publish/*` 的记录（id、zip 名、sha 前 8 位、时间、"文件夹"），
  publish 不再是"只有文件没有 UI"。
- `buildTaskDetail` 现在返回 `publishes`（读 publish.json，轻量，不复制素材）。
- 15 道门禁全过。
## 5.4.1

- 修复「导出到目录…」点了没反应：`publish` 弹窗的渲染块没插进 `TaskDetail`（只加了按钮与状态，点开无内容）。
  现在弹窗包含目标目录、zip 名、是否带预览、结果（zip 路径/sha256/打开文件夹/复制说明）。
- 面板深度渲染覆盖新弹窗；15 道门禁全过。
## 5.4.0

**交付收缩为两支：签收（deliver）+ 导出到目录（publish）。**

```
拆层 → 保留 → 确认 → 导出（规范产物，留在工作区，保留）
                        ├─ 签收（deliver：轻量记录）
                        └─ 导出到目录…（publish：选中某次导出 → zip → 指定目录）
```

### 新增 `task_publish`（工具 + 路由 + 面板）

- 参数：`taskId` / `dir`（必填）/ `exportId?` / `name?` / `includePreview?`（默认 false）/ `overwrite?`（默认 false）
- 前置与 deliver 一致：层栈已确认、导出未过期
- 产物：`<dir>/<name>.zip`，内含导出包文件 + `deliver.json`（签收凭据 + 逐文件 sha256）
- 工作区记账：`tasks/<task>/publish/<id>/publish.json`（zip 路径、zip sha256、条目清单、exportId、keepsDigest）
- 同名不覆盖（自动 `-2`），因而不怕误覆盖上一版
- **不复制素材进工作区**：工作区只留可追溯的记账

### ZIP 写入器（零依赖）

- `lib/core/zip.js`：store 模式（PNG 本来已压缩），支持 UTF-8 文件名、CRC32、中央目录、EOCD
- 确定性输出（同输入同字节）；`listZipEntries` 供自检
- 单测覆盖：签名/条目名/CRC/长度/确定性

### 面板

- 交付段新增「导出到目录…」：填目标目录与 zip 名、可选带预览 → 显示 zip 路径、sha256、「打开文件夹」「复制说明」
- 发布记录不再写进 `deliver` 阶段（避免被当成一次交付）

### 验证

- 15 道门禁全过 · 工具 28 → **29** · 路由 op 41 → **42** · 单测 28 → **33**
## 5.3.0

**修复：交付目录里的 PNG 是棋盘封面（看起来像“透明被烘焙成实色”）。**

- 现象：`tasks/<task>/deliver/<id>/` 里只有 `deliver.json` + 一张 97KB 的 `preview.png`；打开它是棋盘格，
  被误认为交付素材丢了透明通道。
- 真相：素材本体在 `export/`（`layers/layer_00.png` 实测 RGBA alpha 0–255，透明完好）；
  交付目录复制的只是**给人看的棋盘封面**。
- 修法：
  - `export.py` 现在出**两张预览**：`preview.png`（透明 RGBA 合成）与 `preview_checker.png`（棋盘封面）；
  - `deliver` 复制**透明预览**当 `preview.png`，棋盘封面另存 `cover_checker.png`；`deliver.json` 增加 `cover` 字段；
  - 旧导出包（只有棋盘 preview）仍兼容：把它同时作为 preview/cover；
  - 面板文案改为「交付封面 preview.png（透明合成）」。
- 15 道门禁全过。
## 5.2.2

- 输入池每行新增两个动作（之前只在弹窗的待添加区，属于放错位置）：
  - **智能体**：复制 `task_run taskId=… inputId=…` 与 `task_import taskId=… inputId=…` 两条命令；
  - **加入层栈**：调 `import-layer` 把这张图复制成一个新轮次（`op=import`），随后可在层栈勾选/定位/导出。
- 深度渲染冒烟覆盖新按钮；15 道门禁全过。
## 5.2.1

**修复：拖入图片时提示“没认出图片路径”。**

- 根因：Electron 里从资源管理器拖入时，`dataTransfer.getData('text/uri-list')` 常常为空，且新版 Electron 移除了
  `File.path`——拿不到绝对路径，只能提示失败。
- 修法：加**上传兜底**——拿不到路径时读 `File` 字节（dataURL）传到 `op=upload`，服务端写进
  `<工作区>/refs/<taskId>/` 再回传相对/绝对路径，之后照常走“待添加 → 添加”。
- 新增路由 `op=upload`（只接受 png/jpeg/webp/bmp，单张 ≤24MB，文件名做安全化）。
- 拖拽时写一条 `picker-drop` 诊断（types / 文件数 / 解析出的路径数），方便以后排查不同来源的差异。
- 15 道门禁全过；路由 op 40 → 41。
## 5.2.0

**素材弹窗重构（A 方案）+ 导入图层（原图/外部素材变成轮次）。**

### 弹窗：拖拽为主入口，支持多选

- 顶部常驻**拖拽区**：从资源管理器拖入 `.png/.jpg/.webp/.bmp`，**一次多张**（解析 `text/uri-list` 拿绝对路径）
- 「待添加（N）」列表：逐个移除；底部按钮随数量变「添加 N 张」
- 粘路径回车即加入待添加；最近用过的图点一下加入（不再直接替换选择）
- 多选语义：**全部加入输入池**，默认拆最后添加的那张（`task_run` 现有取最后一张的行为）

### 列表项两个动作

| 动作 | 行为 |
|---|---|
| 交给智能体 | 复制可执行命令：`task_input add taskId=… path=…` + `task_run … inputId=<in-x>` |
| 加入层栈 | 调 `import-layer`，把这张图**复制成一个新轮次**（`op=import`，一层） |

### 新增：导入图层（和拆层/合并/能力产物同一套语义）

- 工具 `task_import`：来源支持 `path`（绝对路径）/ `inputId` / 任务参考图
- 路由 `import-layer`：面板按钮用；用户显式拖入的外部路径会临时放行所在目录
- 产物：`tasks/<task>/layers/<new-id>/import.<ext>` + 一层 layer，带 sha256 与来源溯源
- **不自动进保留清单**：导入后自己勾选，避免误入导出
- 新增 3 条单测（`tests/import-layer.test.mjs`）

### 验证

- 15 道门禁全过 · 工具 27 → **28** · 路由 op 39 → **40** · 单测 25 → **28**
## 5.1.2

**修复：编辑能力轮次的层后，面板不显示「更新」按钮（无法提交）。**

- 根因：面板判断“这层有没有未提交改动”是拿 `layer.path` 和 `git status` 的路径比对；
  - split 轮次的层路径是**工作区相对**（`tasks/…/layer_00.png`）→ 能匹配；
  - capability 轮次的层路径只是**轮次目录内的文件名**（`shadow.png`）→ 永远匹配不上，于是 `layerDirty=false`，
    更新/回退按钮都不显示。
- 修法两层：
  1. `capability-run` 写层时改存工作区相对路径；
  2. `readManifest` 对历史数据做归一化：缺前缀的层路径补成 `<result.dir>/<file>`（只改内存，落盘随下次写生效）。
- 验证：模拟外部编辑后，`dirtyPaths` 与层路径一致，匹配成功。
- 15 道门禁全过。
## 5.1.1

- 展示行截断从"固定 140 字符"改成 **CSS 两行截断**（`-webkit-line-clamp: 2`）：
  - 面板变宽就多显示、变窄就少显示，**行数恒定**，不会因为字符数硬切出现半截路径；
  - 完整内容仍用主题化 `Tip` 悬停查看；少于 80 字符的短值不挂 tooltip（避免无意义浮层）。
- 15 道门禁全过。
## 5.1.0

### 修复：能力轮次展开报 `HTTP 404`

- 根因：`capability-run` 写轮次时**没写 `dir`**，面板据此拼不出层文件绝对路径（`.../undefined/clean.png`）；
  merge/clean 这类 `derive.js` 轮次有 `dir`，所以只有能力轮次炸。
- 修法两层：
  1. `capability-run` 现在写入 `dir: tasks/<task>/layers/<id>`；
  2. `readManifest` 对**历史数据**做内存兜底：缺 `dir` 的轮次按 `tasks/<task>/<stage>/<result>` 推导（不写盘）。
- 新增 3 条单测（`tests/derive-dir.test.mjs`）：兜底补 dir、能解析到真实文件、已有 dir 不被改写。

### 改进：长参数截断 + 主题化 tooltip

- 展示行文本超过 **140 字符**截断（参数 JSON 里全是绝对路径，会把整行撑爆）。
- 悬停/聚焦用新增的 `Tip` 组件看全文：主题色、0.5px 描边、阴影、`pre-wrap`、可换行——**不用原生 title**。
- `Tip` 放在 `client/src/controls.js`，后续任何长文本都能复用。

- 15 道门禁全过；单测 22 → 25。
## 5.0.3

**修复：面板「更新」报 `readOpenLog is not defined`。**

- 根因：`logOpen` / `readOpenLog` 是 `routes.js` 里的局部 helper，定义在 `const routeDeps = {...}` **之后**；
  拆分后的 `task.js` 的 `update` 分支引用它们，但既没注入、定义位置还会触发 TDZ。
- 修法：两个 helper 前移到 `routeDeps` 之前，并加进 `routeDeps` 与 `task.js` 的 deps。
- **门禁补强**：域冒烟新增 `update`（用真实层文件路径），覆盖"外部编辑器保存后刷新 sha"这条会碰打开记录的路径。
- 验证：`update` 在副本上返回 200（无 git 时优雅降级），域冒烟 11 → 12 个 op；15 道门禁全过。
## 5.0.2

- 层栈卡片改为**整卡白底**（`S.float` + 0.5px `line2` 描边 + 左侧 accent 竖条）。
  - 之前用 `listCardStyle(S, true)` 的 `S.card` 灰底，但每行是白底，只有 header 区域露出蓝灰色带，看起来像渲染问题。
  - 现在与面板其它卡片一致；层栈的识别度靠左侧 accent 竖条保留。
- 15 道门禁全过。
## 5.0.1

**修复：资源选择弹窗「选目录…」报 `listImages is not defined`。**

- 根因：P2/P3 拆分后，`routes/system.js` 的 `ls` 分支用了 `listImages`，但 `createSystemOps(deps)` 没有注入它
  （入口带空参数时会提前 400 返回，所以门禁没暴露；一旦真给 `dir` 就 `ReferenceError`）。
- 修法：`system.js` 解构 + `routes.js` 的 systemOps 依赖里补 `listImages`。
- **门禁补强**：路由冒烟新增"只读 op 真实调用"（`ls`/`recent`/`fileinfo` 带真实目录），
  这类"缺参数就提前 return、真跑才炸"的漏注入以后会被抓住。
- 验证：`ls` / `recent` 带 `dir` 返回 200 与文件列表；15 道门禁全过。
## 5.0.0

**改名：layer-studio → asset-studio（一次到位）+ 自动迁移。**

| 位置 | 4.x | 5.0 |
|---|---|---|
| 包名 | `@local/layer-studio` | `@blackrock/asset-studio` |
| 面板路由 | `/api/layer-studio` | `/api/asset-studio` |
| 工具（4 个） | `layers_doctor/comfy/setup/capability` | `assets_doctor/comfy/setup/capability` |
| 数据目录 | `<dsh>/.layers` | `<dsh>/.assets`（`ASSET_STUDIO_DIR`） |
| 工作区元数据 | `.layerstudio/` | `.assetstudio/` |
| 客户端键/前缀 | `dshls` | `dshas` |
| 其余工具 | `workspace_*` / `task_*` | 不变 |
| 显示名 | 资产工作台 | 不变 |

### 自动迁移（幂等）

- 数据目录：`.assets` 不存在而 `.layers` 存在 → **复制**过去，旧目录保留（也接受旧 `LAYER_STUDIO_DIR`）
- 工作区元数据：读清单时 `.assetstudio` 不存在而 `.layerstudio` 存在 → 目录改名（失败则复制；再失败继续读旧目录）
- schema 仍为 9：只换目录名，清单结构未变

### 兼容与验证

- 探针（task-probe / domain-smoke / migrate）兼容旧目录，避免迁移动到一半时误报
- 15 道门禁全过；旧工作区 `verify-workspace` 实测自动迁移成功（2 个任务可读）
- 新增 [docs/MIGRATION-5.0.md](docs/MIGRATION-5.0.md)

### 破坏性

- 装包标识变了：用户需 `remove_bundle @local/layer-studio` → 装 `@blackrock/asset-studio`，并重开页签
- 不保留旧工具别名（开源前只留一套名字）

## 4.37.1

- `docs/RELEASING.md` 补充 Windows 实测坑：直接 `install_bundle <tgz>` 可能报
  `EPERM ... symlink`（profile 目录禁止 pnpm 建链接，属本机权限，不是包的问题）；
  变通是先解包再装目录，内容与 npm 安装一致。
- 版本 4.37.1（仅文档变更，客户端产物同步重建）。
## 4.37.0

**P6：发布工程**——这个包现在可以真的发出去，并且**用发出去的包跑通过一次拆层**。

### 修掉的发布缺口

| 问题 | 后果 | 修复 |
|---|---|---|
| `files` 里没有 `engines/` | 用户装上后 `task_run` 必失败（没有拆层脚本） | 白名单补 `engines`，实测 tarball 里 8 个引擎文件都在 |
| 缺 `LICENSE` | 开源平台不合规 | 新增 MIT `LICENSE` |
| 缺 `repository` / `keywords` / `engines.node` | npm 页面信息缺失 | 补齐元数据 |
| 包名 `@local/*` 不可发布 | 公开 registry 装不了 | 新增 `tools/rename-package.mjs`，一键改名并重建 |

### 新增发布工具

| 文件 | 作用 |
|---|---|
| `tools/prepack-check.mjs` | 发布前检查：产物一致 / 版本一致 / 单测 / 工具文档 / `files` 含 engines / 必需文件 / 元数据 |
| `tools/rename-package.mjs` | 改包名（package.json + cordis.patch.yml + 重建客户端） |
| `docs/RELEASING.md` | 完整发布流程：构建 → 门禁 → pack → **用 tarball 实装验证** → 发版 → 回滚 |
| `package.json` `prepack` | `pnpm pack` 时自动构建 + 跑 prepack 检查 |

### 包名不再写死

客户端包名改由构建注入（`__PKG_NAME__`）：改名只需改 `package.json` + `cordis.patch.yml`，
`client.js` 的 `id` / `TAB_ID` / `CSS_TAG` 自动跟随。

### 发布链路实测（不是推断）

```
pnpm pack → local-layer-studio-4.37.0.tgz（245 KB · 78 个文件）
  含 client.js(产物) · engines/ 8 个文件 · LICENSE · lib/ · client/src/
  不含 tools/ tests/ node_modules/ esbuild
解包后用 plugin_manager install_bundle 实装 → layers_doctor ready
→ task_run 跑出 sr-0004（4 层 · 93s · 还原误差 2.53）← 用的是**包里的**引擎脚本
```

### 验证

15 道门禁全过 · `PREPACK OK` · 单测 22
## 4.36.0

**P5：客户端真模块化（引入构建链）**——`client.js` 仍是单文件产物，但源码已是真 ES 模块。

### 为什么必须引入构建

平台 ABI 是 lazy factory（`__ModuleLoader__.load({ id, factory })`），浏览器**不解析相对 import**，官方 chunk 机制只对官方构建链开放。所以：

```
client/src/*.js（真 ES 模块）→ esbuild 打包 iife → client.js（单文件懒工厂，产物）
```

### 源码结构（8 个模块）

| 文件 | 内容 |
|---|---|
| `client/src/index.js` | 打包入口：接 React → 建面板 |
| `client/src/react.js` | React 注入点（`setReact` + `h` + `React` 代理）——模块拆分后 h 不再共享闭包 |
| `client/src/version.js` | `BUILD` 唯一来源（bump 脚本改这里） |
| `client/src/log.js` | `ROUTE` / `TRACE` / `mark` |
| `client/src/i18n.js` | zh/en 文案与 `t` / `fill` |
| `client/src/tokens.js` | `TOKENS` / `V` / `R` / `MIXED` / `makeStyles` / `getStyles` |
| `client/src/controls.js` | `Icon` / `Btn` / `Field` / `Select` / `Checkbox` / `Modal` 等基础控件 |
| `client/src/app.js` | 视图与面板主体（后续继续拆 views/panel） |

### 构建与门禁

- `pnpm add -D esbuild`（0.28.2，唯一新增依赖）；`package.json` 增加 `scripts.build`
- `tools/client-build.mjs`：打包 + 套平台 factory 外壳；`--check` 只校验
- 新增第 15 道门禁「客户端构建一致」：`client.js` 与源码不一致直接失败
- `tools/bump.mjs` 改为改 `client/src/version.js`（再构建）

### 拆分中修掉的隐患

| 问题 | 说明 |
|---|---|
| `S_BASE` / `BASE_S` 未声明 | 组件没传 `S` prop 时会 `ReferenceError`；改为 `getStyles()` 懒缓存，只算一次 |
| `checker` / `checkerSmall` 重复键 | 同一对象里写了两次（早期复制粘贴），esbuild 报 duplicate key，已去重 |
| `refreshBus` 漂移 | 拆分边界把 `refreshBus` 切丢了，门禁（deep render）立刻抓出 |
| 主题门禁口径 | 改为逐文件查颜色/圆角、跨文件查组件与 token 定义 |

### 验证

```
15 道门禁全过 · 单测 22 · 渲染 26 组件 · 面板深度渲染 18 组件
CLIENT BUILD OK：client.js 与 client/src 一致（4841 行）
```
## 4.35.2

**L4 真实链路测试（ComfyUI 全流程）+ 三个真 bug 修复。**

### 测试结果：一次完整拆层 → 交付跑通

```
工作区  D:\item\dsh\workspaces\_l4-smoke（新建，独立 git）
task_run      sr-0001 · 4 层 · 97s · 还原误差 2.49
task_keep     sr-0001#0「背景/bg」+ sr-0001#2「猫/prop」
task_confirm  dc-0001（digest sha256:469e5588…）
task_export   sr-0002 · 8 个文件（layers/masks/atlas/preview/manifest）
task_deliver  sr-0003 · 交付单含 8 个文件 sha256
task_audit    没有发现偏移
git log       6 个提交（init→task→layers→confirm→export→deliver），工作树干净
产物校验      layers 512×512 RGBA · masks 512×512 L · atlas 1024×512 RGBA · preview 512×512 RGB
```

### 修掉的三个真 bug（都不是重构造成的，但只有真跑才会暴露）

| # | 问题 | 原因 | 修复 |
|---|---|---|---|
| 1 | `layers_capability use` 报 `CAPABILITIES is not defined` | 4.32.0 清理死代码时删掉了旧别名，`setRoute` 还在用 | 改用 `BUILTIN_CAPABILITIES` |
| 2 | 新建工作区后 `task_run` 直接报"没有登记路线" | `createWorkspace` 不写默认路线（只有 open/adopt 走 `ensureSchema` 才写） | 建区时写 `plugin-default`，并在 git 首次提交前完成 |
| 3 | `task_run` 报 `HTTP Error 400`，但手工跑同一脚本成功 | 配置里 clip 是**正斜杠**（`HunyuanVideo_1.5_repackaged/…`），Windows 下 ComfyUI 返回**反斜杠**精确串，校验直接拒 | 脚本新增 `resolve_model_name()`：按"分隔符无关 + 不区分大小写"对齐 ComfyUI 实际列表；并让 400 把响应体带出来（原来只有一句 HTTP 400，没法排查） |

### 顺带

- 测试中因面板把会话工作区切回了 verify-workspace，`task_keep` 误改过 fixture 的 `keep`；已按原值（bbox 120,80）恢复，diff 只剩 revision/时间戳。
- 门禁 14 道全过；单测 22 个。
## 4.35.0

**P4：领域层去 IO 依赖**（架构评审 A5）。

### 做了什么

- 新增 `lib/domain/exec.js`：域层唯一的进程出口
  - `runBinary(bin, argv, opts)`（异步，含末行 JSON 解析）
  - `runNode(argv, opts)`（同步，node 脚本用）
  - `enginePath(dir)`（脚本/导出器位置）
  - `setRunner / getRunner / hasRunner`：**未注入就明确报错**，不偷偷 spawn
- `lib/io/engine.js` 增加 `installEngineRunner()`，**模块加载即安装**：
  ```js
  import { setRunner } from '../domain/exec.js'
  installEngineRunner()   // run → python(), runNode → spawnSync(node), paths → enginePaths
  ```
- 5 个域文件改为注入调用，`lib/domain/` 里**再无 `io/` 与 `child_process` 导入**：
  `derive` · `export` · `trim` · `stage-runner` · `capability-run`（后者原来自己 `execFile` 跑脚本）

### 新增测试（22 个用例）

`tests/layering.test.mjs` 三条：
1. `lib/domain/*` 不得出现 `from '../io/'`
2. `lib/domain/*` 不得出现 `node:child_process`
3. `exec` 契约：未注入 → 明确报错；注入后 `runBinary/enginePath` 走注入实现

### 真实执行测试（不只单测）

在临时工作区副本上跑了一次完整链路：

```
cleanLayer → 执行器(runNode) → layer-op.stub.mjs → 产出 clean.png
          → trimLayerFile → 执行器(runBinary) → trim_layer.py → 裁剪 + 记账
结果：新增轮次 sr-0009（kind=derive, op=clean），原工作区未改动
```

这次测试还抓到一个真实约束：**不先 import `lib/io/engine.js` 就没有执行器**。
生产入口（index / routes→doctor→probes）都会先加载它，但脚本与测试必须自己引导。

- 门禁 14 道全过；单测 19 → 22。
## 4.34.0

**P3：核心拆包**（`workspace.js` 843 → 13 行 barrel；`doctor.js` 243 → 9 行 barrel）。

### workspace 按域拆到 `lib/core/workspace/`

| 文件 | 行数 | 内容 |
|---|---|---|
| `workspace.js` | 13 | barrel，**导出名一个未变**（45 个导出前后完全一致） |
| `workspace/manifest.js` | 284 | 清单读写/迁移/备份、建/开/接管工作区、本地配置与路线 |
| `workspace/stages.js` | 157 | 阶段结果：新增/更新/采用/移除/过期判定 |
| `workspace/tasks.js` | 149 | 任务：建/列/读/改、挂参考图 |
| `workspace/inputs.js` | 116 | 输入池、层文件哈希 |
| `workspace/git.js` | 102 | git 调用、提交、状态、打开记录 |
| `workspace/shared.js` | 79 | 原子写、id、时间、画布、路径常量 |
| `workspace/pointer.js` | 64 | 会话指针与最近工作区登记册 |

- 拆法：按顶层声明**顺序切段**（不是括号猜测），每个函数体原样搬运，跨模块依赖显式 import。
- 验证：`import` 全部 37 个模块 0 失败；barrel 导出 45 = 原始 45（无缺失/无多出）。

### doctor 拆到 `lib/ops/doctor/`

| 文件 | 行数 | 内容 |
|---|---|---|
| `doctor.js` | 9 | barrel |
| `doctor/index.js` | 79 | 组装 + 总级别（保持面板原有检查顺序） |
| `doctor/probes.js` | 89 | 机器事实：Python / 工作区根 / 数据目录 / git / 磁盘 |
| `doctor/service.js` | 72 | ComfyUI 服务 / 节点 / 模型（只在声明需要时查） |
| `doctor/capabilities.js` | 91 | 能力矩阵（引擎声明 + 工作区注册） |
| `doctor/shared.js` | 55 | check / httpJson / sha256Short / missingModels |

### 过程中的坑（值得记）

- 用**花括号配平**切块时，`const STAGES = Object.keys(...)` 这种无括号声明会被后续代码带跑，切出错位片段；
  改成**按声明顺序切片**（段尾 = 下一段声明前）后一次通过。
- 子模块里 `./stages.js` 与 `lib/core/stages.js` **同名撞车**，`STAGE_KINDS` 被指到了新目录，已按导入名修正。
- 门禁 14 道全过；doctor 实际输出与拆分前一致（ComfyUI 未启动 → `level=missing`，5 个能力状态不变）。
## 4.33.0

**P2：工具定义按域拆分 + 清单自动生成**（`index.js` 1113 → 160 行）。

| 文件 | 行数 | 工具 |
|---|---|---|
| `index.js` | 160 | 只剩 apply 骨架：路由注册 + 依赖组装 + 逐个注册 |
| `lib/tools/workspace.js` | 253 | 8 个：workspace_create/open/current/list/adopt/status/commit + layers_capability |
| `lib/tools/task.js` | 654 | 16 个：task_create/list/get/brief/adopt/audit/input/run/keep/capability/derive/confirm/stage_run/merge/export/deliver |
| `lib/tools/ops.js` | 124 | 3 个：layers_comfy/doctor/setup |

- 工具定义**逐字段原样搬运**（name / description / parameters / output / execute 一行未改），
  只把 apply() 闭包里的 helper 换成 `create*ToolDefs(deps)` 注入。
- 新增 `tools/tool-docs.mjs` + `docs/TOOLS.md`（**自动生成**，27 个工具的说明与参数表）：
  - 第 14 道门禁「工具文档」：清单与定义不一致即失败，从根上消灭"改代码不改文档"的漂移。
- `domain-smoke` 改为从会话指针自动发现工作区（不再假设插件与工作区的相对位置），空环境 SKIP。
- 门禁 13 → 14 道全过。
## 4.32.3

- 新增 `tools/domain-smoke.mjs`（第 13 道门禁「域冒烟」）：
  - 把工作区**复制**到临时目录，用假会话指针调 11 个关键 op（workspace/task/audit/keep/bbox/reorder/confirm/keepmeta/select/deliverinfo/editors）；
  - 断言不出现 `x is not defined`、不 500；跑完删副本，**原工作区不动**；
  - 没有可用工作区时 SKIP（不让门禁在空环境里红）。
- 移除误提交的临时脚本 `tmp/p1b-smoke.mjs`。
- 九道门禁 → 13 道全过。
## 4.32.2

**P1b：路由按域拆完**（`routes.js` 1063 → 360 行）。

| 文件 | 行数 | op |
|---|---|---|
| `lib/io/routes.js` | 360 | 只剩分发 + 公共 helper（0 个内联 op） |
| `lib/io/routes/workspace.js` | 120 | workspace · open · create · adopt · ref · input · task-create |
| `lib/io/routes/task.js` | 286 | task · update · original · audit · keepmeta · revert · bbox · reorder · keep · confirm · review · select（别名 unlist） |
| `lib/io/routes/stage.js` | 118 | derive · stagerun · merge · export · deliver · deliverinfo |
| `lib/io/routes/system.js` | 222 | 上一版的 13 个系统 op |

- **删掉 4 个不可达的重复 op 块**（`reorder`×3、`keep`×1：同名 op 只执行第一个，后面的永远是死代码）。
- 路由冒烟升级为**双向契约检查**：
  - 候选 op = 源码里的 op ∪ 客户端 `api.get/post` 调用的 op；
  - 逐个真打，**404 即未注册**（不再靠正则猜注册表），未知 op 必须 404；
  - 纯文本响应（日志）先放行，避免历史日志里的错误字样被误判。
- 拆分中抓到的真实问题（都已修）：
  - `review` 分支的首行原来写成 `if (op === 'review') {        const sessionId = ...`（声明挤在同一行），搬运时丢了 `sessionId` → 探针报 `sessionId is not defined`；
  - `unlist` 与 `select` 共用一个分支，拆完只剩 `select` 键 → 客户端调 `unlist` 会 404，已加别名。
- 临时工作区副本功能冒烟：12 个域 op（workspace/task/audit/keep/bbox/reorder/confirm/keepmeta/review/original/deliverinfo/select）无漏注入。
- 门禁 12 道全过。
## 4.32.1

**P1a：路由拆分第一步 + 路由冒烟门禁**（`pm/reviews/arch-2026-12.md` 的 P1）。

- 新增 `tools/route-probe.mjs`（第 12 道门禁「路由冒烟」）：
  - op 名单**从源码抓**（`op === 'x'` + 拆分后的 `async x({ request`），不靠人工维护；
  - 每个 op 用 GET + POST 各打一次，未知 op 必须 404；
  - 只要返回里出现 `x is not defined` 就失败——这比 500 更隐蔽（拆分支时最容易漏）。
- 拆出 `lib/io/routes/system.js`（13 个系统类 op）：
  `status` `commit` `editors` `editor` `osopen` `fileinfo` `ls` `recent` `templates` `doctor` `textfile` `clientlog` `image`
  - 每个方法就是原来的 if 分支块，**逻辑未改**；公共 helper 由 `createSystemOps(deps)` 注入；
  - `routes.js` 变成"先问 system 模块，不认识再走原链"，13 个 op 的分支从主文件消失。
- 实测抓到并修掉 4 个搬运遗漏：`doctor` / `listTemplates` / `readWorkspaceManifest` / `allowPath` / `commitWorkspace` 未注入。
- 行数：`routes.js` 1063 → 862；新增 `routes/system.js` 228。
- 门禁 11 → 12 道全过。
## 4.32.0

**架构债 P0 + P6**（按 `pm/reviews/arch-2026-12.md` 的计划）：

### P0 去重与死代码

- 抽出共享实现，删掉 4 组重复：
  - `layerAbsPath`（原 `derive` / `capability-run` / `confirm` / `audit` 各写一份）→ `lib/core/artifacts.js`
  - `sha256File`（`capability-run` 本地版）→ 复用 `artifacts.js`
  - `runCommand`（`doctor` / `setup` 两份一模一样的 `run`）→ 新 `lib/io/proc.js`
  - `fmtTime`（client 里两个组件各写一份的 `fmt`）→ 模块级单例
- 删除 **11 个死导出**：`readResultJson`、`allCapabilities`、`governanceSummary`、`stageDef`、`upstreamOf`、`writeLocalConfig`、`loadTaskForExport`、`resolveScript`、`RUNNER`、`EXPORTER`、`MIGRATIONS`（后者保留，实际被 migrate 使用）。
- 清理随之产生的未使用导入（`createHash`、`path`、`execFile`）。

### 版本单一来源

- `tools/bump.mjs <x.y.z>`：一处改动同步 `VERSION` / `package.json` / `client.js BUILD`，并自动复核。
- `tools/version-lint.mjs`：三处不一致即失败（新增门禁「版本一致」）。

### P6 单元测试

- 新增 `tests/`（node:test，**19 个用例 / 4 个文件**）：
  - `confirm.test.mjs`：digest 随顺序/位置/内容变化；名字分组不影响；`isConfirmed` 只认同 digest
  - `capabilities.test.mjs`：无路线表 → unregistered；plugin-default vs 工作区脚本；注册校验（产物类型/命名/内置保护）；移除后回落
  - `audit.test.mjs`：未确认、旧决策无 snapshot、数量/顺序、位置变化
  - `migrations.test.mjs`：v6 → 最新（canvas/inputs/ref 归一）、幂等
- `tools/unit-test.mjs`：一行结论（`UNIT OK：19 个用例`），新增门禁「单元测试」。

### 门禁：9 → 11 道

```
模块 · 渲染冒烟 · 任务/点击 · 版本一致 · 单元测试
路径卫生 · 主题 · 自检 · 引擎 · 工具 · 面板深度渲染
```
## 4.31.4

- 收口整理：把 4.31.1–4.31.3 三个观感补丁并入 `docs/RELEASE-4.31.0.md` 的「后续小修」一节，并补上**用色规则**（静态 line2 / 交互 line3 / 文字 muted）。
- 工作区打 `v4.31.3` 快照标签（`_fixtures/schema9-4.31.3`）。
- 九道门禁全过。
## 4.31.0

**发布收口**（4.25–4.30 这一批：体检分层、能力注册、面板 IA、自绘控件、字号与图标）。

- 新增 `docs/RELEASE-4.31.0.md`：控件策略定稿、能力/产线分层、门禁清单、已知问题（B-15）。
- 「工具栏 1 帧闪烁」记入 `pm/BACKLOG.md` **B-15**（挂起，不影响功能）。
- 移除为排查该问题加的一次性诊断代码（按钮点击诊断 / 逐帧采样），保留轻量的 `css-check` 与 `BTN A11Y` 断言。
- `pm/ROADMAP.md` 记 M11「面板视觉与控件收口」。
- 九道门禁全过。

## 4.30.14

**按钮改为完全自绘**（用户建议：换成 div + role + tabIndex，从根上避免原生样式抢回来）。

- `Btn` 不再渲染 `<button>`，改为 `div[role=button]`：
  - `tabIndex`（禁用时 -1）、`aria-disabled`、`aria-pressed`（选中态）；
  - 键盘激活自己实现：Enter / Space → `preventDefault` + 调 `onClick`；
  - 禁用时拦截点击与键盘，不再依赖原生 `disabled`；
  - 原生按钮的 UA 焦点环 / active 阴影 / 字体因此**完全不参与**（不再需要 `!important` 硬压）。
- 探针新增 `BTN A11Y` 断言：`role=button`、`tabIndex=0`、Enter/Space 真的触发、禁用真的拦截（`task-probe --panel`）。
- `spec/45-controls.md` 补「自绘控件」一节（按钮/复选框自绘，输入框与滚动条仍原生）。
- 九道门禁全过。

## 4.30.5

- 层栈卡片**取消吸顶**（用户：这个面板是固定死了吗）。
  - 吸顶（sticky）会盖住下方「本轮/历史轮次」的预览，并让「图层栈 N/M」浮层按钮叠在层栈行上；
  - 现在回到正常文档流：层栈仍在详情页最前，但滚动时随内容一起走；
  - `pm/plans/panel-ia.md` 同步修正为「置顶，不吸顶」。
- 九道门禁全过。

## 4.29.0

**面板信息架构：方案 B**（两级导航 + 层栈优先 + 其余折叠）。

- **两级导航**：任务列表点进去是详情页，顶部「← 任务列表」返回；列表不再原地展开详情。
- **层栈优先**：详情页里「层栈 · keeps」排在最前并**吸顶**（滚动时保持可见），其余三段默认折叠：
  - 输入（N 张）、导出（N 份）、交付（已/未交付）各有一行摘要，点标题展开。
- 点击冒烟从 34 处增加到含 `section-input` / `section-export` / `section-deliver`（新增折叠头可点）。
- `pm/plans/panel-ia.md` 标记为「已采纳方案 B」。
- 九道门禁全过。

## 4.27.0

**能力注册（v1：只支持产物为图层）**（讨论结论：能力应可注册，但必须产出可确认的产物）。

- 工作区 `.layerstudio/capabilities.json` 现在可以注册新能力：
  ```jsonc
  { "upscale": { "label": "超分", "script": "./scripts/upscale.py",
                 "input": "layer", "outputType": "layers", "paramsHint": { "scale": "2|4" } } }
  ```
  - `outputType` 只接受 `layers`，其它值**明确拒绝**（不静默降级）；
  - 内置 5 个能力不可被覆盖/删除（换实现仍用 `use`）。
- 通用执行器 `lib/domain/capability-run.js`：
  - ABI：`--in <源层> --out <目录> --params <json>`，末行 `{ ok, outputs: [{ path }] }`；
  - 产物必须在输出目录内；登记为轮次（`kind:derive`、`op=能力名`）；
  - 溯源：`sources` 记源层 sha，`params` 记脚本名 + `scriptSha256` + 参数。
- 工具：
  - `layers_capability` 增 `register` / `remove`；
  - 新增 `task_capability`（27 个工具）跑注册能力，产出新轮次（可保留/确认/导出/交付）。
- 体检：注册能力也进能力矩阵（脚本存在性 + 运行时），路线显示「工作区注册」。
- 新增 `pm/plans/product-lines.md`：**产物线**概念（当前只有 layers；精灵域是第二条），并写明何时抽 `collect/compose/export/audit` 四件套接口（两个实现之后，不提前抽）。
- 实测：注册 `copy-test` → `task_capability` 产出 `sr-0009`（derive / op=copy-test / 脚本 sha 已记）→ 非法 `outputType=video` 被拒 → 清理测试产物。
- 九道门禁全过（27 工具）。

# Layer Studio Changelog
## 4.26.0

**体检分组按"是什么"重排**（用户指出：把"引擎声明"当成一层分类是错的——它只是需求的来源，事实还是环境）。

- doctor 每项新增 `kind`（runtime / service / node / model / tool / storage / declaration）与 `requiredBy`（哪些能力需要它，由引擎声明反推）。
- 弹窗改为两段事实 + 一行副标题：

  `
  能力（要做什么）            5 / 5 可用
  引擎声明：Qwen-Image-Layered（ComfyUI 后端）· 声明 5 个能力
  ── 运行环境（缺了能力跑不了）     全部通过
     ✓ ComfyUI 服务        拆层 需要
     ✓ 工作流节点           拆层 需要
     ✓ 模型文件             拆层 需要
     ✓ Python + Pillow     拆层/合并/导出/裁剪 需要
  ── 本机资源与工具               全部通过
     ✓ git · 磁盘余量 · 工作区根 · 数据目录
  `

- 每行带「谁需要它」徽标，回答"为什么这里要检查这个"。
- 九道门禁全过。
## 4.25.0

**体检弹窗按层级重排**（用户：当前关系混乱，系统级/功能级没区分）。

- doctor 的每项检查新增 `scope`：`machine`（系统）/ `engine`（引擎声明）/ `capability`（能力）。
- 弹窗结构改为三层，每层有自己的标题与状态汇总：

  `
  环境就绪 · 9 项 · 5 个能力
  ── 能力（要做什么）        5 / 5 可用
     ✓ 拆层   内置默认   qwen_layers.py · python · comfyui · UnetLoaderGGUF · 3 个模型
  ── 引擎声明（这份实现需要什么）   全部通过
     ✓ ComfyUI 服务 / 工作流节点 / 模型文件
  ── 系统环境（这台机器）          全部通过
     ✓ Python + Pillow / git / 磁盘 / 工作区根 / 数据目录
  `

- 内容区可滚动（maxHeight 460），不再随项目变多把弹窗撑爆。
- 摘要行去重（原先 `环境就绪 · 环境就绪`）。
- 九道门禁全过。
## 4.24.1

- 修面板体检「能力全部未登记」（用户截图）：面板请求 `op=doctor` 时**没带 session**，doctor 拿不到当前工作区 → 路线一律判 `unregistered`。
  - 现在 `loadEnv` 带上 `&session=`；实测同一会话下 5 个能力全部 `内置默认`、level=ready。
- 新增 `tools/migrate-workspaces.mjs`：把已有工作区补齐到当前版本（幂等）。
  - 扫描登记册 / 会话指针 / `workspaceRoot` 子目录；
  - `dry-run` 默认只报告，`--apply` 才写；写入 schema 迁移 + `.layerstudio/capabilities.json`（不存在时显式写 `plugin-default`）。
  - 实测：verify-workspace schema 9、路线已存在（无变化）。
- 九道门禁全过。
## 4.24.0

**发布收口**（4.17–4.23 这批：模型配置化 / 能力自声明 / 路径卫生 / 环境体检 / 能力路线分层）。

- 新增 `docs/RELEASE-4.24.0.md`：四层职责（ABI / 引擎声明 / 工作区路线 / 机器事实）、工具变化、迁移 008–009、破坏性变更、验证证据与未做项。
- `pm/ROADMAP.md` 记 M10「能力路线与可移植性」。
- 版本三处一致、九道门禁全过、工具 26 个、schema 9 无需迁移。
## 4.23.1

- 面板能力矩阵补「路线」列：每个能力显示 **内置默认 / 工作区脚本 / 未登记**（数据来自 doctor 的 `capabilities[].route`）。
  - 好处：换过实现后不用翻文件，面板上一眼看出这个能力跑的是哪份脚本；
  - 未登记时直接显示「未登记」，与红叉一起提示需要 `layers_capability` 登记。
- 探针用例补 `route` 字段（render-probe / panel 深度渲染均覆盖）。
- 九道门禁全过。
## 4.23.0

**能力路线分层落地**（讨论结论：实现细节不该在插件侧；路线归工作区；机器事实留全局；ABI 留插件）。

- **引擎声明** `engines/qwen-comfyui/capability.json`：脚本、运行时、服务、**工作流节点**、模型（含下载源/体积/目录）。
  - 插件里不再出现 `UnetLoaderGGUF` / 模型文件名 / `models/unet` 这类实现细节；doctor 只渲染声明并核对。
- **工作区路线** `.layerstudio/capabilities.json`：`{ "split": { "use": "plugin-default" | "./scripts/x.py" } }`。
  - **不再隐式兜底**：没登记 → `unregistered`，`task_run`/`merge` 明确报错并指向 `layers_capability`；
  - 默认路线在 `ensureSchema`（创建/打开工作区）时**显式写入**一次（verify-workspace 已落盘）。
- **新工具 `layers_capability`**（26 个）：`list` 看每个能力走哪份实现、`use` 改路线。
- `doctor` 重写：机器事实（Python/git/磁盘/工作区根/数据目录）+ 引擎声明 + 能力矩阵（`ok / fail / unregistered`，含 `内置默认 / 工作区脚本`）。
- `setup` 的模型下载清单改为读引擎声明（删掉写死的 ModelScope 列表）；旧的 `capabilities.contract.json` 删除。
- 实测：把 clean 切到工作区脚本 → `工作区脚本`；删掉路线表 → 五个能力全 `unregistered` 且 `task_run` 报「工作区没有登记 split 路线」。
- 九道门禁全过（26 工具 / 41 个代码文件路径卫生零命中）。
## 4.22.2

**修面板白屏**（用户报告）+ 补上导致它漏检的门禁盲区。

- 根因：4.22.1 删「发现 ComfyUI」代码块时，把 `EnvModal` 里的 `const env = props.env || {}` 一起删了；
  `EnvModal` 在 Panel 树里始终被渲染（即使没打开），于是每次渲染都抛 `ReferenceError: env is not defined` → 整块面板崩成白屏。
  - 修复：恢复 `const env = props.env || {}`，并把 `EnvModal` 导出给探针。
- 为什么之前全绿：假 React **只建树、不执行子组件**，`Panel` 探针只检查自己的树；`EnvModal` 函数体从未被调用过。
- 新增探针能力与门禁：
  - `task-probe --panel`：用真实路由 + 真实 doctor 数据渲染 Panel，并**深度执行**树里的函数组件（本次抓到的就是这个）；
  - 新增第 9 道门禁「面板深度渲染」（`GATES` 9 道）；新增时顺带修了它自己的两个问题（`--panel` 被当成工作区、`positional` 声明顺序）。
- 反向验证：临时删掉 `const env` → 探针立刻报 `ReferenceError: env is not defined at EnvModal (client.js:1301)`。
- 九道门禁全过。
## 4.22.1

- **面板不再承担环境配置**（用户：环境应由智能体装，让人确认会增加认知成本）：
  - 移除体检弹窗里的「发现 ComfyUI」按钮、候选列表与「采纳」；
  - 移除对应的 `op=comfy` 路由（面板不再需要它）；
  - 底部提示从"用某个本机 ps1 启动 ComfyUI"改为"环境由智能体负责准备（layers_doctor → layers_setup / layers_comfy）；这里只显示体检结果"，同时消掉一处个人路径。
- 体检弹窗现在**纯只读**：能力可用性 + 10 项明细 + 「重新检测」。
- `layers_comfy`（discover/adopt/preflight）保留为**智能体侧工具**，不再有 UI 入口。
- 八道门禁全过（26 组件渲染正常）。
## 4.22.0

**多来源 Python 解析 + 工作区级配置**（用户问：换机器缺 Python 怎么引导、是否支持多种方式、在工作区配还是全局配）。

- 新增**工作区本地配置** `.layerstudio/local.json`（机器相关，自动加进 `.gitignore`）：
  `{ "python": "...", "comfyDir": "...", "comfyUrl": "...", "engineDir": "..." }`
  —— 同一台机器上不同项目可以用不同解释器，安装位置由项目自己决定。
- `resolvePythonInfo(cfg, { workspaceDir })` 解析顺序：
  **工作区 local.json > 全局配置 > `LAYER_STUDIO_PYTHON` > PATH（python/py/python3，含 .bat shim）> 托管位置**（ComfyUI `python_embeded`、pyenv、uv）。
  返回 `{ path, source, version }`，`source` 会显示在体检里。
- `layers_doctor` / `op=doctor` 现在带**当前会话的工作区**去解析；Python 项显示「版本 · 真实路径 · 来源」。
- 新增**版本下限**：低于 3.9 直接判失败，并给出“升级或在 local.json 指定另一个解释器”。
- `capabilities.contract.json` 增加 `runtimes.python.minVersion = 3.9`。
- `docs/bootstrap-comfyui.md` 补「Python 不存在时怎么装」：四条路线（复用 ComfyUI 自带 / winget / uv / pyenv-win）+ 写进 local.json 的方式。
- 实测：工作区指定 ComfyUI 自带解释器 → `来源 workspace · 3.13.14`；清空 → 回落 `来源 config · 3.10.5`。
- 八道门禁全过。
## 4.21.1

- 修体检误报「找不到 Python」（用户截图：10 项、缺 1 项硬依赖）：
  - 原因一：`python` 检查先用 `fs.existsSync(cfg.python)` 判断，而默认值是命令名 `python` 不是路径 → 永远走不到解析器；
    现在**先解析**（配置 > `LAYER_STUDIO_PYTHON` > PATH/python/py/python3），解析不到才报错，且错误信息给可执行建议；
  - 原因二：`--requires` 那条（模型检查）仍在用未解析的 `cfg.python` → 执行失败被记成「引擎未声明模型」；一并改用解析结果。
- 迁移说明：旧配置里没有 `python` 键（一直用默认值），换成"推导默认"后就会退回命令名；已把解析到的解释器**写进持久层配置**，面板不再依赖进程 PATH。
- 实测：`doctor` → `ready`，10 项全过、5 个能力全 ✓；`Python + Pillow 3.10.5 12.3.0`。
- 八道门禁全过。
## 4.21.0

**路径卫生：代码层不再出现真实物理路径**（用户要求：真实路径只能进持久层）。

- 代码层清理（`path-lint` 扫 40 个文件，0 命中）：
  - `store.js` 默认值全部改为**推导**：`DATA_DIR = /.layers`、`libraryDir/workspaceRoot = /assets/...`；
    `python` 默认不再写死解释器路径，改由 `resolvePython` 解析（配置 > `LAYER_STUDIO_PYTHON` > PATH 的 python/py/python3）；
  - `workspace.js` 的 git 候选、`routes.js` 的编辑器候选、`comfy.js` 的扫描目录：改为配置/环境/`SystemRoot` 推导；
  - 探针（client-probe / render-probe）改为相对自身定位；
  - 删除遗留的 `engines/generate.example.mjs`（整图生成管线已移除，文件里含个人路径）。
- **新增第 8 道门禁** `path-lint`：代码里出现盘符路径 / 用户目录 / `/mnt/` 即失败；测试用的故意非法路径用 `path-lint: ignore` 放行。
- 修 `resolvePython`：这台机器的 `python` 是 pyenv 的 `.bat` shim，直接 spawn 会 ENOENT；现在会经 shell 探测并解析出真实 `python.exe`（实测解析到 `<pyenv>/versions/3.10.5/python.exe`）。
- `task-probe` 不再需要默认工作区：按 参数 > `LAYER_STUDIO_PROBE_WS` > **当前会话指针** 取，门禁里仍保持 35 处点击覆盖。
- 新增配置项：`comfyScanDirs`、`editors`（都默认空，不猜路径）。
- **迁移说明**：插件数据目录从写死的旧位置改为 `/.layers`；已把旧数据（state/sessions/backups）复制到新位置，旧目录保留。
- `spec/00-principles.md` 新增 §9.6「路径卫生」：代码层 vs 持久层的边界与门禁。
- 八道门禁全过（含路径卫生、引擎冒烟 25 工具）。
## 4.20.1

- 修 `preflight` 会在插件侧冒出**真实物理路径**（用户指出 `<home>\_comfyui`）：
  - 原因：`installRoot` 没传时用 `os.homedir() + '_comfyui'` 猜路径；
  - 现在磁盘探测**只读**：显式 `installRoot` + 配置里的 `workspaceRoot` / `dataDir`；
  - 未给 `installRoot` 时返回 `needInstallRoot: true` 并提示「插件不替你选路径」。
- 原则写进 `spec/00-principles.md` §9.5：**插件不发明路径**——只读配置或显式参数，猜出来的路径必须变成"让调用方给"。
- 七道门禁全过。
## 4.20.0

**安装路径成文 + preflight**（用户指出：full access 下智能体完全能装，之前"人装"的说法不对）。

- `layers_comfy` 新增 `action=preflight`：只读探测 GPU/驱动/显存、安装盘与工作区盘剩余空间、modelscope/github 可达性、所需体积（约 23 GB），并在磁盘不足时直接 `ok:false`。
- 路由 `op=comfy` 同步支持 `preflight`。
- 新增 `docs/bootstrap-comfyui.md`：给智能体的作业单——preflight → Portable 安装 → 装 GGUF 节点 → 下三个模型（真实直链与落点）→ 启动 → `adopt` → `layers_doctor` 复核 → 真跑一次验收；附 6 类常见失败判定与"不要做的事"。
- 实测 preflight：`RTX 4070 SUPER · 驱动 617.42 · 12282 MiB`，C 盘 254 GB，两站可达，需要 23 GB。
- 七道门禁全过（25 工具）。
## 4.19.0

**ComfyUI 发现与采纳**（用户：这件事该由智能体确认，插件提供工具）。

- 新工具 `layers_comfy`（25 个工具）：`discover` / `adopt` / `status`
  - `discover`：探测配置地址 + 常见端口（8188/8189/8888/8000）+ 常见安装目录（含 `LAYER_STUDIO_COMFY_DIR`），返回候选（版本/设备/VRAM/是否有 GGUF 节点），**只给证据，不改配置**；
  - `adopt`：校验后写 `comfyUrl` / `comfyDir`；
  - `status`：当前地址是否可用。
- 新路由 `op=comfy`；体检弹窗加「**发现 ComfyUI**」按钮 + 候选列表（每项一个「采纳」）。
- 实测：discover 认出 `v0.42.0 · RTX 4070 SUPER · 有 GGUF`；adopt 成功；坏地址被拒（400）。
- 七道门禁全过（25 工具 / 26 组件）。
## 4.18.0

**模型不再由插件认定**（用户指出：ComfyUI 可以接不同模型，插件不该把模型清单定死）。

- 插件只做两件事：**确认 ComfyUI 在**、**问引擎它要什么模型**。
- `qwen_layers.py` 新增 `--requires`：只打印所需模型清单（JSON），不跑生成；`image` 位置参数改为可选。
- doctor 大改：
  - **ComfyUI 认定**：显示版本与设备（例：`v0.42.0 · cuda:0 NVIDIA GeForce RTX 4070 SUPER`）；
  - **工作流节点**：检查 `UnetLoaderGGUF`（ComfyUI-GGUF），缺了给出"装节点/换引擎"两条路；
  - **模型文件**：跑引擎 `--requires` 得到它自报的清单，再到 ComfyUI 的 `object_info` 里核对存在性；
    引擎不会自报时 → `warn`「引擎未声明所需模型」，**不判失败**（换引擎/换模型都不该阻断）；
  - 能力矩阵里该项状态新增 `skip`，面板显示「（未声明）」。
- 实测：正常引擎 → 模型项 `ok`；把 split 覆盖成一个不会自报的脚本 → `warn` + 能力项 `skip`；还原 → `ok`。
- 七道门禁全过。
## 4.17.0

**Phase 1：脚本与模型从代码里搬出去**（讨论结论：产像素的可以外置，定契约的留插件）。

- 配置新增（layers_config.json 可覆盖）：
  - modelUnet / modelClip / modelVae——换模型/换文件名不必改脚本；
  - scriptOverrides: { split, merge, clean, trim }——某工作区换实现时填绝对路径，留空用插件自带的 ngines/。
- esolveScript(cfg, capability, fallback)：统一解析"这个能力跑哪个脚本、来源是 plugin 还是 override"。
  - 	ask_run（拆层）、merge、	rim、clean 全部走它；拆层结果 params 记录 script / scriptSource / scriptSha256。
- qwen_layers.py 新增 --unet/--clip/--vae（默认取内置常量），插件按配置传入。
- doctor：
  - 模型检查读配置名（不再只认内置常量）；
  - 能力矩阵每项的脚本标来源：插件自带 · 路径 · sha 前 8 位，配置覆盖时显示 工作区/配置覆盖。
- 面板能力矩阵里覆盖项追加「（覆盖）」。
- 实测：把 scriptOverrides.split 指到同一脚本 → doctor 显示 override；清空 → 回到 plugin。
- 七道门禁全过（24 工具 / 26 组件）。
## 4.16.0

**发布收口**（4.13–4.15 这批：chips 拖动、对齐修复、环境体检、能力契约）。

- `layers_doctor` 描述同步：写明返回「逐项明细 + 能力矩阵」，并指向 `capabilities.contract.json`。
- 新增 `docs/RELEASE-4.16.0.md`：这批的能力、契约/探测分层、验证与未做项。
- `pm/ROADMAP.md` 记 M9「环境体检与能力契约」。
## 4.15.0

**体检分层：能力契约 + 环境探测**（讨论结论：开源插件不该把本机路径写死）。

- 新增 `lib/domain/capabilities.contract.json`：与机器无关的能力契约，声明 5 个能力各自依赖什么
  （runtime / script / service / models / scriptFrom），路径全部写"从哪个配置项取"。
- `layers_doctor` 返回新增 `capabilities[]`：按契约逐项探测，每项给 `status: ok | fail` + `needs[]` + `missing[]`；
  - `clean` 按 `layerOpScript` 解析：py 脚本才要求 python，node 脚本只要求 node（不再一律按 python 判）；
  - `comfyUrl` 进配置（默认 `http://127.0.0.1:8188`），doctor 不再硬编码地址。
- 面板体检弹窗顶部新增「**能力可用性**」：✓ 拆层 / ✓ 合并 / ✓ 导出 / ✓ 裁剪 / ✓ 补底，失败项直接写"缺什么"；原有 9 项明细保留在下方。
- 覆盖：`render-probe` 的 `EnvModal` 用例补 capabilities。
- 七道门禁全过（doctor level=ready，5 个能力全部 ✓）。
## 4.14.0

**环境体检（面板）**：把 `layers_doctor` 的逐项结果从"只有智能体能看"变成"用户能看、能补"。

- 面板头部：环境徽标可点（`data-probe='env-badge'`）+ 「**体检**」按钮（`env-check`）→ 打开体检弹窗。
- 弹窗列出每项检查：级别（✓ / ! / ✗）、标题、**实际值**（如 `3.13.14 12.3.0`、引擎目录、ComfyUI 地址）、失败时的「怎么补」；底部「重新检测」。
- doctor 新增第 2b 项：**图层处理脚本**（`trim_layer.py` / `layer-op.stub.mjs`）——P3 裁剪与 clean 依赖它们，缺了会静默失败。
- 覆盖：`render-probe` 加 `EnvModal(ready)` 用例（26 个组件）。
- 七道门禁全过。
## 4.13.2

- 交付段布局再调：**状态文本提到第一行**，导出选择（下拉）排到其后。
  - 原因：stageRow 的阶段名是顶部对齐（lignItems: flex-start，stageName paddingTop: 1），而交付段原来第一行是 30px 高的下拉控件 → 阶段名与控件内文字差几像素，看起来没对齐；
  - 现在第一行是纯文字，阶段名自然与首行文字对齐；下拉降到第二行，与「共 N 份，默认最新」提示相邻。
- 七道门禁全过。
## 4.13.1

- 修交付段「交付哪一份导出」一行错位（用户截图）：该行原本用 `S.actions`（`flexWrap: wrap`），面板变窄时标签和下拉被挤成两行，看起来没有垂直居中。
  - 改为两行结构：**标签 + 下拉同一行（`alignItems: center`）**，提示「共 N 份，默认最新」单独一行；
  - 下拉改为 `flex: 1 1 auto; minWidth: 0; maxWidth: 260`，窄面板下会收缩而不是换行。
- 七道门禁全过。
## 4.13.0

**「有效图层」条改成拖动排序**（用户反馈：这一行提示写着 ◀▶，但 chips 上根本没有箭头，顺序只能在层栈行里调）。

- chips 现在**按住拖动**即可调整叠放顺序：拖动时半透明、插入位置有竖线指示，松手提交（走既有 `op=reorder`）。
- 提示文案改为「自底向上，按住拖动调整叠放顺序」，不再误导。
- 层栈行保留 ◀ ▶（精调仍方便），两种方式并存：Chips 快速拖、层栈行细分。
- 顺带：拖动中 chip 的 pointerEvents: none，避免拖动层跟随指针导致命中错乱。
- 点击冒烟 35 处不变；七道门禁全过。
## 4.12.0

**层栈过滤（替代场景视图）**：keeps 里按来源过滤，只看派生层或只看拆层。

- 层栈卡头部新增三枚过滤：**全部 / 派生 N / 拆层 N**（依据 layers.results[].kind）。
- 过滤**只影响显示**：不改 keeps、不改顺序、不影响导出；空结果有明确提示（"没有派生层…"）。
- 派生行行尾显示来源徽标（merge / clean），过滤后一眼看出是哪种派生。
- 过滤中**禁用拖动排序**（避免"看到的顺序"与真实顺序错位），◀▶ 仍按真实下标工作。
- **场景视图不做**：pm/plans/layer-capabilities.md §10 标记已否决；BACKLOG B-14 移入 Closed（C-12），理由是过滤已覆盖日常需求，而版本数依赖已挂起的 ssetKey。
- 点击冒烟 35 处（新增 stack-filter-all/derive/source）；七道门禁全过。
## 4.11.0

**发布收口**：整理 4.7–4.10 这批能力（输入池 / 层别名 / 偏移检查 / 术语对齐 / 场景摆放），并修发布核对中发现的缺陷。

- 修：`op=audit` 在 `lib/io/routes.js` 缺 `auditTask` import（工具可用、路由 400「auditTask is not defined」）。
- 新增 `docs/RELEASE-4.11.0.md`：这一批的能力清单、迁移 006–009、破坏性变更、验证证据。
- `pm/ROADMAP.md` 记 M8「产物确认与偏移检查」。
## 4.10.2

- **输入行的「更新」按未提交状态显隐**（用户建议）：没有改动时不显示，外部编辑保存后自动出现。
  - 依据 props.dirty（面板 5 秒轮询 + git status）；该行文件名同步变警示色并追加「· 未提交」。
  - 与层行「更新」同一套规则：**只在有可提交内容时出现**。
- 实测：追加 1 字节 → 	ask-probe 点击冒烟 33 处（含 input-update）；还原 → 32 处（无）。
- 七道门禁全过。
## 4.10.1

- **输入池的三个操作挪进行内**（用户指出）：用编辑器打开 / 在文件夹中 / 更新 原来放在列表下方共用一行，且一直绑在 	ask.reference 上——多图时"打开哪张"是错的。
  - 现在每行都有自己的 [编辑] [文件夹] [更新] [移除]，bs 取该行输入；
  - 共用行（eplaceRow）删除；efMsg 保留在列表下方一行；
  - 「换主图…」早在 4.8.0 已移除，输入池只有"添加 / 移除"。
- 点击冒烟 32 处（新增 input-open ×2）；七道门禁全过。
## 4.10.0

**层别名（name / group）**：让"人和智能体指代同一层"有最小公共语言。

- 数据：
  - 层上 `layer.name` / `layer.group`（来源事实，随原子能力派生继承）；
  - keeps 上 `keeps[].name` / `keeps[].group`（编排覆盖）；显示优先级 `keeps.name → layer.name → sr-xxxx#n`；
  - **都不参与确认 digest**（改名不会让签收失效）。
- 派生继承（一对一继承，多对一/一对多留空）：
  - `clean`（1→1）继承源层 name/group，可用参数覆盖；
  - `merge`（N→1）默认**空**，显式 `name` 才写（来源不唯一，不硬造）；
  - `split`（1→N）留空（引擎不懂语义）。
- 工具：`task_derived` 新增 `name/group`；`task_merge` 新增 `group`（`name` 语义改为别名）；`task_keep` 新增 `name/group`（写 keeps 覆盖）。
- 面板：层栈每行显示别名；**点击名字内联改名**（Enter 提交 / Esc 取消 / 失焦提交），走 `op=keepmeta`。
- 顺带修：`merge` 的裁剪调用原本在 `addStageResult` 之后，记录里引用未初始化的 `mergedTrim`（TDZ）→ 前移。
- 实测：`task_keep … name: 猫` → keeps.name=猫；`task_merge name: 猫+桌面` → layer.name=猫+桌面；`clean` 不传名 → 自动继承；传名 → 覆盖为「猫+桌面·亮面」。
- 七道门禁全过（点击冒烟 30 处，含 `stack-rename` ×4）。
## 4.9.0

**偏移检查（drift audit）**：把散落的判据收拢成一份清单，人和智能体看同一份事实。

- 确认记录新增 `snapshot`：签收时逐项存 `{resultId,index,sha256,bbox}`，用于日后回答"到底哪一层偏移了"（旧确认没有该字段 → 报告里降级说明）。
- 新增 `lib/domain/audit.js`：与**最近一次签收**比对，输出六类项
  - `content`（文件 sha 变了）、`position`（bbox 变了）、`count`、`order`、`lineage`（导出是否过期）、`missing`（文件缺失）、`confirm`（是否与签收一致）；
  - 只给 `expected / actual / hint`，不做判断。
- 新工具 `task_audit`（24 个）+ 路由 `op=audit`。
- 面板：层栈卡头部「**检查**」（`data-probe='stack-audit'`）→ 弹窗列出偏移项（级别 + 类型 + 对象 + 期望/实际 + 建议）。
- 修了一个基线 bug：最初用 `state.decision`（与当前 digest 匹配的那次）作基线，一改文件就变成 null、逐项比对被跳过；改为**最近一次签收**。
- 实测（t-002）：签收 dc-0002（snapshot 4 项）→ 基线审计仅 `lineage×1`；改一层 → `confirm + content(error) + lineage`；还原 → 回到仅 `lineage`。
- 七道门禁全过（点击冒烟 25 处，含 `stack-audit`）。
## 4.8.0

**去掉“主图”概念**：输入池里没有主图，每张图都能派生自己的层（用户确认）。

- `role` 变成**纯标签**（`ref / style / mask / prop`），不再有 `primary`；主图相关的 `supersededBy` 逻辑一并删除。
- 建任务带图 → 第一张输入 `role: 'ref'`（`task.reference` 仅作为画布来源的记录保留）。
- `task_run` 默认输入改为**最近添加的一张**（不再看"未替换"）。
- 面板：去掉「主图」徽标与「设为主图」；「换主图…」删除，只留「添加…」（输入池只有加/移除，没有替换）。
- 路由：删除 `op=input` 的 `setPrimary` 分支（连同面板里已无调用的 `doReplaceRef`）。
- 迁移 **009-input-roles**（SCHEMA 8 → 9）：`inputs[].role: primary → ref`。
- 实测：迁移后 `in-1[ref], in-2[style]`；摘要 `输入2张` 正常。
- 七道门禁全过。
## 4.7.1

**术语向字段对齐**：面板不再叫"最终层栈"，改叫「**层栈 · keeps**」。

- 原因："最终"暗示终态，但它其实是"当前这一版"（随时可变）；而且没有体现字段名，人与智能体的说法对不上。
- 改动：卡片标题、大图标题、合成图 alt 全部统一为「层栈」；	ask_keep 描述里首次出现补「（keeps）」。
- spec/70-stage-contracts.md 新增「术语对照（UI ↔ 数据）」表：层栈·keeps / 保留 / 移出 / 定位 / 拖动 / 确认 / 输入池 / 轮次，各对应哪个字段。
- 约定：**UI 文案向字段对齐**；以后新增界面词先查这张表，避免再造"同物异名"。
- 七道门禁全过。
## 4.7.0

**输入池（多图）**（§9.4 讨论结论落地）：输入是**能力调用的参数**，不是任务的全局主图。

- 数据：`task.inputs[] = [{ id, path, sha256, role, name, addedAt, addedBy, supersededBy, removedAt }]`。
  - `role` 只是用途标签（primary/ref/style/mask）；**不设 primaryInputId**；
  - 移入移出都不物理删文件（`refs/` 保留），用 `removedAt` / `supersededBy` 留痕；
  - 迁移 **008-inputs**（SCHEMA 7 → 8）：`task.reference` → `inputs[0]`（role primary）。
- `task_run` 新增 `inputId`：显式指定用哪张；省略取最近一张未替换的输入；回落旧 reference。参数记录里写 `inputId` 与 `inputSha256`。
- 新工具 `task_input`（23 个工具）：`add`（role 可选，primary 会同时挂成参考图）/ `list` / `remove`（标记移除）。
- `taskDetail` 暴露 `inputs`（带 abs）；`task_get` 摘要显示「输入N张」。
- 面板：输入段改为**输入池列表**——缩略图 + id/role/sha + 「设为主图」「移除」；「添加…」走选择器（新增模式），「换主图…」保持替换语义。
- 实测：迁移后 t-002 `in-1[primary]`；`task_input add` 加 `in-2[style]`；摘要 `输入2张`；`task_run inputId=in-99` 被拒「输入池里没有这个输入」。
- 七道门禁全过（点击冒烟 26 处，含 `input-primary` / `input-remove`）。
## 4.6.1

- 修摆放弹窗的比例/遮盖问题：画布原来固定按 420px 宽绘制，加上左侧层列表就超出 520 的弹窗内容宽 → 右侧被裁、看起来"遮盖"。
  - 改为等比适宽：`scale = min(300/canvas.w, 300/canvas.h)`，正方形画布显示 300×300，宽画布按宽度收、高画布按高度收；
  - 层列表收窄到 132px 并固定不压缩，画布区域不再溢出。
- 七道门禁全过。
## 4.6.0

**摆放交互重做：先指定层，再拖**（用户反馈"指定图层重新摆放，当前交互有问题、语义不明确"）。

- 最终层栈**每行新增「定位」**（data-probe='stack-locate'）：点哪行就定位哪层，弹窗直接选中该层——"指定图层"有了明确入口。
- 头部「**摆放…**」保留为整场入口：打开后默认选第一层，可在弹窗**左侧层列表**里切换（缩略图 + sr-0004#3 + 选中高亮）。
- 弹窗布局改为「左侧层列表 + 右侧画布」：不再只能靠"在画布上点准某层"来选目标（层重叠时点不准的问题消失）。
- 语义澄清：勾选框（「选择」模式）只服务**合并**，与定位无关；定位入口不再依赖选择模式。
- 实测：	ask-probe 点击冒烟 23 处（新增 stack-locate 4 处）；七道门禁全过。
## 4.5.2

- **修：「摆放」点了没反应**（用户反馈）。原因是弹窗的开关绑在 `Boolean(positionTarget)` 上，而按钮传的正是 `null`（"不预选目标层"）→ 永远开不出来。
  - 现在 `open` 用独立开关 `positionOpen`，与"预选哪一层"解耦；关闭时同时复位。
- 覆盖缺口记录：`task-probe` 的点击冒烟只验证"元素可点"，**不验证点了有结果**（假 React 里看不到 state 变化），这类"按钮能点但不生效"的 bug 探针抓不到。
- 七道门禁全过（点击冒烟 19 处，含 `stack-position`）。
## 4.5.1

- 补 `task_keep` 工具描述里的位置规则（4.4.0 那次替换没命中字符串，只改了回执没改描述）：
  「保留时 bbox 默认取该层原位；移出会连同位置一起清除，再保留回到原位——只想临时隐藏请用面板的眼睛。」
## 4.5.0

**位置入口归位到"编排侧"**（讨论结论 D-018 的延续）：box 属于 keeps，入口不应长在来源侧的层行上。

- 「**摆放**」入口移到**最终层栈卡头部**（data-probe='stack-position'），轮次层行**撤掉**「位置」。
  - 层行保留：编辑 / 原始 / 更新 / 回退 / 再生成 / 保留（管"层本身与取舍"）
  - 层栈侧：眼睛 / 拖动 / 左右移 / 移出 / **摆放**（管"场景编排"）
- PositionModal 升级为**场内点选**：默认选第一个已保留层；点画布上的其它层即可切换选中，再拖动定位；标题显示当前层。
  - 由此一次打开能摆完所有层（不必逐行点）。
- 保存仍走 op=bbox；写完提示「确认会因此失效」。
- 实测：	ask-probe 点击冒烟 19 处，含 stack-position；七道门禁全过。
## 4.4.0

**给智能体减负：task_get 只给摘要，位置明细按需**（讨论结论：让默认值承担规则，别让智能体记规则）。

- `task_get`：
  - 新增 `summary` 一行状态，例如：`t-002 | 输入✓ | 拆层1轮(4) | 保留3(位置已调1) | 确认未确认/过期 | 导出sr-0005(过期) | 交付无`；
  - 新增 `positions: true` 才返回层的位置明细（`trim` / `width` / `height` 与 `keeps[].bbox`）；默认**剥掉**这些字段，只留 `index/path/alpha`（省上下文，也减少智能体凭坐标幻觉）；
  - 描述改为"返回 summary + 四段清单，位置明细按需"。
- `task_keep`：回执带位置说明 —— 保留时给 `位置：(x,y) w×h（默认取该层原位）`；移出时提示 `位置已随移出清除；再保留会回到该层原位`。描述补一行位置规则（暂隐请用面板的眼睛）。
- 实测：默认返回 4113 B / `positions=true` 4478 B；summary 正确反映"位置已调 1 / 导出过期"。
- 七道门禁全过。
## 4.3.1

**修：位置改了，最终层栈预览不同步**（用户反馈，确认是真 bug，且不止一处）。

合成路径有四条，4.2.1 只修了其中一条，其余三处仍在按"满画布叠放"：

| 位置 | 之前 | 现在 |
|---|---|---|
| 浮动层栈面板（`StackView`） | 4.2.1 已按 bbox | ✔ |
| **最终层栈 96px 缩略图**（卡片左侧） | 每层 `inset:0` 铺满 → 位置看不出来 | 按 bbox 缩放摆放 |
| **点开的合成大图**（`openStackPreview`） | 画布取最大层尺寸、一律 (0,0) 叠放；缓存 key 不含 bbox | 画布用 `task.canvas`、按 bbox 绘制、key 含 bbox |
| **轮次里的大画布**（`ReviewView` canvas） | 画布取首层尺寸、每层拉伸到画布 → **裁剪后的层会被拉回整画布** | 画布用 `task.canvas`，每层按 `layer.trim` 摆回原位 |

- `ReviewView` 三处调用补传 `canvas: detail.canvas`。
- 七道门禁全过（render-probe 25 个组件）。
## 4.3.0

**P3 核心：把"整画布层"裁成"道具实际尺寸"**（D-018 第三阶段）。层不再是画布大小，场景资产才有意义。

- 新引擎脚本 `trim_layer.py`：按 alpha 边界裁剪（`--pad` 留余量，默认 1px），原地替换并输出 `bbox`。
  - **阈值**：模型层边缘常有 alpha=1~3 的极淡像素，直接 `getbbox()` 会退化成整画布 → 加 `--alpha-threshold`（默认 8），低于阈值视为透明。
- `lib/domain/trim.js`：`trimLayerFile()` 封装调用。
- 接入点：`task_run`（拆层每层）、`derive.merge` / `derive.clean`（产物；clean 改为**先裁剪再算 sha**）。
- 数据：层记录新增 `trim {x,y,w,h}` / `width` / `height`（来源事实）；`setKeep` 的默认 `bbox` 改为**取该层 trim**（没有则整画布）。
- 面板：层行说明追加「实际尺寸 @偏移」，如 `376×422 @(60,48)`。
- 实测（t-002 / sr-0004，768²/4 层）：
  - layer_0/1 内容满画布 → trim 保持 512²（正确）；
  - layer_2 → `{x:23,y:0,w:368,h:433}`（216→136 KB）；layer_3 → `{x:60,y:48,w:376,h:422}`（266→195 KB）；
  - 保留 layer_3 → 默认 bbox **等于 trim**；导出 sr-0005 → `manifest.stack[1].bbox = {x:60,y:48,w:376,h:422}`，导出层 png 即 376×422。
- 七道门禁全过。
## 4.2.1

修 P2 的三个缺口（用户按场景提问后核对出来的）：

1. **导出不应用 bbox**（最严重）：`export.js` 的 entries 没带位置、`stack.json` 没带画布、`export.py` 一律 `alpha_composite(im)` 叠在 (0,0)。
   现在：entries 带 `bbox`、`stack.json` 带 `canvas`、`export.py` 按 bbox 合成（尺寸不同则缩放后放置，平移则带 dest），
   `manifest.stack[].bbox` 记录位置。
2. **预览不同步**：`StackView` 的合成缓存 key 只含 `resultId#index`，改 bbox 后不会重新合成 → key 加入 `bbox`。
3. **整画布层拖不动却没有提示**：尺寸 == 画布时 `canvas.w - bbox.w = 0`，数学上无位移余量，拖动是空操作；
   定位弹窗现在提示「这一层与画布同尺寸，没有可移动的余量；等裁剪成实际尺寸后才能拖动定位」。

实测：`op=bbox {x:120,y:80}` → 确认 dc-0003 → 导出 sr-0003 → `manifest.stack[0].bbox = {x:120,y:80,w:512,h:512}`，preview 仍 512×512（画布尺寸）。
仍未做的：**导出文件本身不裁剪**（层 png 保持原尺寸），裁剪是 P3 的可选模式。
## 4.2.0

**P2：定位交互**（D-018 的第二阶段）。层可以拖到画布上的实际位置，合成/预览按 bbox 摆放。

- 路由新增 `op=bbox`：改某个**保留层**的 bbox（x/y 必填，w/h 缺省取画布；越界自动夹住并提交）。
- 面板：
  - 层行（已保留）新增「**位置**」按钮（`data-probe='layer-position'`）；
  - 新组件 `PositionModal`：整场按 bbox 叠放（div+Thumb，不新建 canvas）、目标层虚线高亮、**拖动定位**、x/y 数值、居中、重置整画布、保存；
  - 保存后提示「确认会因此失效，请重新确认这版」。
- 合成（`StackView`）改为按 `task.canvas` 尺寸 + 每层 bbox 绘制；没有 bbox 视为整画布（旧数据不受影响）。
- 门禁顺手修正：定位器最初用 `<canvas>` + 硬编码 `#ff00ff` + 不存在的 token `S.field`，被主题门禁拦下；改成 div + Thumb + token（`S.warn` / `S.bg`）。
- 实测：保留层默认 bbox 全画布 → `op=bbox {x:100,y:60}` 200 → 落盘 `{x:100,y:60,w:512,h:512}`。
- 七道门禁全过（render-probe 25 个组件，新增 `PositionModal(open)`）。
## 4.1.0

**P1：舞台 + 编排（canvas / bbox）模型**（D-018）。不改 UI，先让结构就位。

- `task.canvas {w,h,source}`：建任务时固化；参考图落盘后按真实尺寸定（`source: 'reference'`），读不到用 512×512 兜底。
- `keeps[]` 每项带 `bbox {x,y,w,h}`（默认整块画布）；`bboxOf(task)` 统一生成默认值。
- **确认 digest 纳入 bbox**：`顺序 + (resultId,index) + sha256 + bbox` → 挪位置会让确认失效，改名字不会。
- `taskDetail` 透出 `task.canvas`（P2 面板定位要用）。
- 迁移 **007-canvas-bbox**（SCHEMA_VERSION 6 → 7）：补 `canvas`（默认 512²、标记 `migrated`）与 `keeps[].bbox`（全画布）。
- 实测：新建任务（参考图 512×512）→ `canvas {"w":512,"h":512,"source":"reference"}`；同一层改 bbox → digest 从 `2a9edac8` 变 `12efd97d`。
- 七道门禁全过。
## 4.0.0

**整图生成能力移出本插件**（破坏性）。插件职责收敛为"拿到图之后做层"：参考图 → 拆层 → 层栈 → 确认 → 导出 → 交付。

- 删除：`gen-layers` 模板、`generate` 阶段与 kind、`task_generate` 工具、`op=generate` 路由、
  `lib/domain/generate.js`、`generatorScript` 配置与设置项、**`task.prompts[]` 与 `task_prompt`**。
  - 为什么连 prompts 一起删：它只服务整图生成，**真实工作区与测试从未使用过**（两个工作区 0 个任务有 prompts），
    且形状（任务级版本列表）与层能力需要（轮次级 prompt 哈希）不兼容——留着是负资产，等层能力落地时按真实契约重建。
- `task_adopt` 收敛为只采用 `layers` 轮次；`task_run` 输入只认参考图。
- 迁移 **006-drop-generate**（SCHEMA_VERSION 5 → 6）：`gen-layers` 任务降级为 `direct`，去掉 `generate` 段，
  清理 `prompts` / `adopted.generate`；产物留在磁盘，历史可从 git 找回。
- 工具数 24 → **22**。
- 顺带修老迁移：002/005 里 `tpl.stages` 当成字符串数组用（P1 之后模板阶段是对象），会让 schema<2 的旧清单重建出错误阶段；
  已改为按 `id` 归一化。
- 门禁：7 道全过；迁移 dry-run：`当前 schema 5 → 目标 6，将执行 006-drop-generate`。
## 3.94.0

- **「原始」按钮加判定**：只有当层**当前内容与原始快照不一致**时才出现（`originalDiffers`）。内容就是原始版时不该出现——点了也是空操作，容易让人以为"没生效"。
  - `lib/core/artifacts.js`：`sha256File` 加 mtime+size 缓存（每层要算两次哈希，不能每次读盘）；
  - `taskDetail` 给每层加 `originalDiffers = hasOriginal && 当前 sha ≠ 快照 sha`；
  - 面板条件从 `hasOriginal` 改为 `originalDiffers === true`。
- 实测（t-002 / sr-0001）：
  - 未改动时 `0:false 1:false 2:false 3:false`（按钮不出现）
  - 改 `layer_01` 后 `1:true`（只有该层出现按钮）
  - `op=original` 恢复后回到全 `false`
- 七道门禁全过。
## 3.93.1

- **真 bug：层行拿不到 `hasOriginal` / `missing`**。ReviewView 加载层图时用固定字段拼对象（`index/alpha_min/alpha_max/path/abs/url/image`），把后端新加的 `hasOriginal`、`missing` 全挑掉了 → 「原始」按钮永远不渲染、「文件缺失」永远不显示。改成 `{ ...layer, url, image }` 整份展开。
- 这解释了 3.93.0 之后用户仍看不到「原始」按钮（面板确实刷新了，是数据在组件内部被裁剪）。
- 七道门禁全过（此类错误探针覆盖不到：它在图片加载的 effect 里，假 React 不跑 effect）。
## 3.93.0

- **面板可发现性修复**（用户反馈："恢复原始这个按钮在面板哪里？"）：
  - 图层列表面板（含 编辑/原始/更新/回退/再生成/保留）原来默认**收起**，藏在画布右上角「图层 4/4 ▾」里；现在展开轮次就**默认打开**，按钮直接可见；
  - 按钮文案「图层 4/4」→「**图层栈 4/4**」，并加 title：「图层列表：编辑 / 原始 / 更新 / 回退 / 再生成 / 保留」。
- **去掉废弃的「未评审」徽标**：轮次行仍按 `result.review.status` 判断，D-015 之后该字段恒空 → 永远显示「未评审」。徽标与判断一起删除（评审已降级为「确认层栈」）。
- 七道门禁全过。
## 3.92.0

- **B3：层文件缺失可见**（原来只有空白缩略图，用户不知道发生了什么）。
  - `taskDetail` 给每层加 `missing`（磁盘上不存在）；面板行名显示「· 文件缺失」、说明行写「文件不在磁盘上（外部删除或移动了）」；
  - 缺文件时禁用「编辑 / 更新 / 回退 / 原始 / 保留」（这些操作都要读写该文件），避免后续报难懂的错。
- 实测：把 `layer_03.png` 改名 → `missing 0:ok 1:ok 2:ok 3:MISSING`；改回 → 全部 ok。
- 覆盖：`render-probe` 的 `ReviewView(dirty)` 用例加一「缺失层」，缺文件分支纳入渲染冒烟。
- 七道门禁全过。
## 3.91.0

- **原始层快照（.original）**：每层在**产出时**留一份原始版本，之后无论被外部编辑器改多少次，都能一键回到"刚拆出来的样子"。不做历史列表（决定见对话：层几乎只增不改，唯一原地修改的路径是外部编辑）。
  - `lib/core/artifacts.js`：`ORIGINAL_DIR='.original'`、`originalOf()`、`snapshotOriginal()`（已存在则跳过，原始版一旦定下不再变）；
  - 产出点：`task_run`（每层）、`derive.merge` / `derive.clean`（产物）；
  - 路由：`hasOriginal` 标记 + `op=original`（把快照覆盖回当前文件；文件随之变为未提交，确认失效）；
  - 面板：层行「原始」——**两段式**（先变「确认恢复」，3 秒内再点才执行），避免误点覆盖手改内容；恢复后用消息提示「确认已失效，请重新确认这版」。
- 工作区：`sr-0001/.original/` 已回填 4 层原始文件并提交（旧轮次没有快照）。
- 实测：改 layer_02 → `op=original` 200 → 文件恢复为原始内容（sha 与 `.original` 一致）、工作区干净。
- 覆盖：`render-probe` 的 `ReviewView(dirty)` 用例带 `hasOriginal`，两段式按钮路径纳入渲染冒烟。
- 七道门禁全过。
## 3.90.0

- **B1：层栈卡片头部新增「提交全部 N」**（`data-probe='commit-all'`）：有未提交改动时出现，一次 `op=commit` 提交本任务全部改动（外部编辑常一次改多层，逐行点「更新」太慢）。
  - 提交成功提示「已提交 N 个文件」，并刷新工作区状态与图片缓存。
  - 原有工作区顶栏的「提交」仍保留（跨任务场景）。
- 实测：制造 2 个未提交层文件 → `op=commit` 200「已提交」→ `git status` 干净。
## 3.89.1

- 工具描述补齐（3.89.0 加了前置校验，描述没跟上）：
  - `task_export`：明确三条前置 —— 保留清单非空 / 层栈已确认 / 模板里 blocking 脚本段无失败；
  - `task_deliver`：明确三条前置 —— 导出存在 / 当前层栈已确认（过期会拒）/ 导出包未过期（导出后层栈或层文件变过会拒，要求重新导出）。
- 目的：智能体按描述就能知道"改完层要重新导出再交付"，不必先撞一次错误。
## 3.89.0

- **A1 交付复核**：`runDeliver` 现在要求 ① 当前层栈已确认（`isConfirmed`）、② 所选导出包的 `keepsDigest` 与当前 digest 一致；否则明确报错「导出包已过期：导出之后层栈或层文件变过，请重新 task_export 再交付」。堵住"改完层还能交付旧包"的漏洞。
- **A2 导出过期可见**：`runExport` 记录 `keepsDigest`；`taskDetail` 给导出结果加 `stackStale`；面板导出卡片显示「导出包已过期…」并把交付按钮置灰、文案改为提示重新导出。
- **顺带修一个 TDZ**：`buildTaskDetail` 里 `confirmState` 在 stages 映射之后声明，一旦导出结果带 `keepsDigest` 就 `Cannot access 'confirmState' before initialization`（探针数据此前没有该字段，所以没暴露）。已前移到映射之前。
- 端到端实测（t-001 / sr-0001）：
  1. 确认 dc-0005 → 导出 sr-0006，`stackStale=false`
  2. 外部改 layer_02 → `stackStale=true`、`confirmed=false`
  3. 直接交付 → 被拒「还没有确认（或确认已过期）」
  4. 重新确认 dc-0006 → 交付 → 被拒「导出包已过期」
  5. 重新导出 sr-0007 → 交付 sr-0008 成功
  6. 还原 layer_02 → 确认 dc-0007 → 导出 sr-0009 → 交付 sr-0010 成功
- 七道门禁全过。
## 3.88.0

- **未提交态的三个交互修正**（用户面板反馈）：
  - 「更新」只在**有未提交改动**时出现（以前每行都在，容易误点）；
  - 新增「**回退**」（`data-probe='layer-revert'`）：丢弃该层未提交改动，走新路由 `op=revert`（`git checkout -- <file>`，只对已跟踪文件生效）；
  - 「保留」在未提交态**禁用**：内容还没入库，保留等于让层栈指向未提交的文件（`title` 说明先更新或回退）。
- 行内顺序：编辑 / 更新 / 回退 / 再生成 / 保留。
- 覆盖补强：`render-probe` 新增 `ReviewView(dirty)` 用例（共 24 个组件）；`task-probe` 现在按 `git status` 传 `dirty` 列表，未提交态能被渲染覆盖。
- 实测：改一层 png → 探针渲染未提交态通过；`op=revert` 返回 200 且文件恢复为已提交内容（sha 69d0b2c6→3770b466），`git status` 干净。
## 3.87.0

- **修：外部编辑器改层后，确认不会失效**（用户指出的缺口，实测复现）。
  - 原因：`stackSnapshot` 用清单里记录的 `layer.sha256` 算 digest，磁盘内容变了但记录值没变 → 旧确认一直"有效"。
  - 现在 digest 取**磁盘实际 sha256**（带 mtime 缓存；`workspaceDir` 由 `isConfirmed/digestOfStack/stackSnapshot` 可选透传，缺省回落记录值兼容旧调用）；调用点：`op=task`、`runExport`、`confirmStack`。
  - `op=update`（面板「更新」按钮）：提交后刷新清单里该层的 `sha256 / updatedAt / updatedBy`，并回 `{layersTouched, confirmInvalidated}`。
  - 面板「更新」成功后提示「已提交；层内容变了，确认已失效，请重新确认这版」。
- 实测（临时会话 + 快照副本）：外部覆盖一层 png → `op=task` 返回 `confirmed=false`；`op=update` → 清单 sha 刷新（`updatedBy=user`）、`confirmed` 仍为 false（需重新确认）。
- 七道门禁全过。

## 3.86.2

- **探针复用路由映射**：`routes.js` 导出 `buildTaskDetail`，`task-probe` 不再手写一份 detail（此前 3.86.1 需要在两处同步加 `kind/script/blocking`）。
  - 探针改为 `await import('../lib/io/routes.js')`（CJS 文件里不能静态 import ESM）；
  - 面板与探针从今以后看到**同一份形状**，加字段只改路由。
- 门禁实测：`TASK PROBE OK`（点击冒烟 13 处——比之前少 1 处是正常的：t-001 已确认，确认按钮不再渲染）。
## 3.86.1

- **面板能力补齐（脚本段可用）**：
  - `taskDetail` 透出 `kind / script / blocking / params`（此前只回 id+status+results，面板拿不到 kind → 自定义段一律退化）；
  - 通用段卡新增：「运行此段」（调 `op=stagerun`，`data-probe='stage-run'`）、「看结果」（打开 `result.json`）、未通过时显示 `blockedReason`；
  - `KIND_LABELS` 增加 `script: 脚本段`。
- `task-probe` 的 detail 构造同步带上 `kind/script/blocking`；实测 t-002（qa-gate 模板）渲染通过且点击冒烟命中 `stage-run`。
- 文案：`workspace_status` 描述里的"面板上的评审保存"改为"面板操作留下的改动"。
- 七道门禁全过。
## 3.86.0

- **P4：闭环治理白名单**（`lib/core/governance.js` + `spec/70-stage-contracts.md`）。
  - 每个 kind 标注 `closedLoop`：`layers / export / deliver` 参与闭环，`input / generate / script` 不参与；
  - `assertKeeps()`：保留清单只能引用 **layers 段**的轮次（挡住"把脚本段产物当层保留"）——确认（`confirmStack`）与导出（`runExport`）前都校验；
  - 导出前置三件套齐了：① 层栈已确认且 digest 一致；② 无 blocking 脚本段未通过；③ keeps 全部来自 layers 段；
  - 新增 `spec/70-stage-contracts.md`：每段"读什么/写什么/产物在哪/不变量"，以及加阶段的变更影响面。
- 负例实测：keeps 指向脚本段结果 → 被拒「保留清单引用了不在 layers 段的结果」。正例通过。
## 3.85.0

- **P3：脚本阶段执行器**（新增 `lib/domain/stage-runner.js`）。
  - 模板阶段支持 `kind: 'script'` + `script` + `blocking`；`stages.js` 注册 `script` kind；
  - 契约：`node|python <script> --workspace --task --stage --in --out --params`，末行 JSON `{ok, blocked?, reason?, outputs[], metrics?, display?}`；
  - 执行后写 `result.json`（P2 协议）+ 结果记录 + 提交；`blocked:true` → 该段 `needs-fix`；
  - **导出前置**：模板里 `blocking: true` 的脚本段未通过 → 导出被拒（`lib/domain/export.js` 调 `blockingStagesOf`）。
- 新增工具 `task_stage_run` 与路由 `op=stagerun`（24 个工具）。
- 实测：带 `qa`（blocking，空层检测脚本）的任务 → `BLOCKED / 还没有拆层结果 / sr-0009 / 已提交`；`blockingStagesOf` 正确列出 `qa ← sr-0009`。
- 工作区保留示例脚本 `scripts/stages/qa.mjs`；演示任务与模板已清理。
## 3.84.1

- **新增第七道门禁：引擎冒烟 `tools/engine-probe.mjs`**（已并入 `tools/gates.mjs`）。
  - 检查引擎目录与 5 个脚本存在；
  - 用 python+PIL 造两张 16×16 图，**真跑** `merge_layers.py`，断言 JSON 与产物；
  - 用 node **真跑** `layer-op.stub.mjs`，断言 JS 侧脚本也通。
- 动机：A 步分层后 `io/engine.js` 少了一层 `..`，`merge/clean/export` 从 3.81.0 起全不可用，而六道门禁全绿——它们都是静态/渲染层，不碰外部进程。
- 门禁汇总文案改为动态计数（现在是「7 道全过」）。
## 3.84.0

- **P2：阶段产物协议 `result.json`**（新增 `lib/core/artifacts.js`）。
  - 每个派生结果目录现在落一份 `result.json`：`schema/stage/resultId/kind/op/status/at` + `inputs[{path,sha256,source}]` + `outputs[{path,sha256,role}]` + `params` + `metrics` + `display`；
  - 先给 **derive（merge / clean）** 写；内置段仍以 manifest 为单一真相；
  - 意义：阶段之间、以及跨进程脚本，可以通过"可 diff 的文件"交互；`git show` 就能看某段的输入输出与哈希。
- **顺带修复 A 步引入的路径 bug**：`lib/io/engine.js` 用 `../engines` 定位脚本，分层后指向 `lib/engines`（不存在）→ **merge / clean / export 从 3.81.0 起全部不可用**。已改为 `../../engines`，实测 `merge → sr-0007`、`confirm → dc-0002`、`export → sr-0008（5 文件）` 全部恢复。
- 六道门禁全过。
## 3.83.0

- **P1.5：面板按 kind 解释自定义阶段**。自定义模板（如带 `qa` 段）以前落到兜底卡只显示"id · status · N 轮"，现在：
  - 标题按 **kind** 命名（`导出（qa）`），kind 未知时直接显示 kind；
  - 显示最新结果的 `display.title` / `display.rows`（若生产方写了）；
  - 提供「打开产物目录」（用最新结果的 `dir`）；
  - 带上「交给智能体」复制按钮（与内置段一致）。
- 内置五段（input/generate/layers/export/deliver）仍走专用渲染，行为不变；旧数据（阶段无 `kind`）照常工作。
- 实测：工作区放 `qa.json` 建任务 → `input/layers/qa/export/deliver` 全部渲染通过；`t-001`（旧数据）仍 14 处点击冒烟通过。演示数据已清理。
## 3.82.1

- **修 P1 的接线缺口**：模板加载器支持工作区覆盖，但 `createTask` 调用链没把 `workspaceDir` 传下去 —— `assertTemplate / templateOf / buildStages` 三处都用不到工作区模板，表现为"放了 qa.json 却报未知模板"（实测）。
- 现在三处都带上 `workspaceDir`。演示实测：工作区放 `qa.json` → `task_create(template:'qa')` 成功，阶段展开为 `input → layers → qa/export → export/export → deliver`（同一个 `export` kind 出现两次），模板 id 记为 `qa`。
- 演示数据已清理（未留在工作区）。
## 3.82.0

- **P1：模板 JSON 化 + 工作区覆盖**（加流程不再改代码）。
  - 内置 `templates/direct.json`、`templates/gen-layers.json`，形状为 `stages:[{id,kind}]`（旧字符串数组读入自动补 `kind = id`）；
  - `lib/core/templates.js` 改为「内置 JSON + 工作区 `.layerstudio/templates/*.json` 覆盖」，同名 id 以工作区为准；
  - `templateOf / listTemplates / buildStages / upstreamOf / assertTemplate` 均支持可选 `workspaceDir`（省略时行为与以前一致，调用点无需改动）；
  - `buildStages` 现在给每个阶段带 `kind`（新增字段，向后兼容），未知 `kind` 直接报错并列名。
- 实测：内置两套模板阶段数组与旧行为一致；工作区放 `qa.json` 后 `listTemplates(ws)` 出现 `qa(workspace)`，`buildStages('qa')` 展开为 `input/layers/qa/export/deliver`（同一个 `export` kind 出现两次）。
- 六道门禁全过。
## 3.81.2

- **P1 第一步：kind 注册表去评审化**。`lib/core/stages.js` 删掉 `review` kind（工具与模板早已移除），`export.requires` 从 `['review']` 改为 `['layers']`（确认不再是阶段，而是导出前置校验）。
- 现有 kinds：`input / generate / layers / export / deliver`。
- 六道门禁一键跑：GATES OK。
## 3.81.1

- **新增 `tools/gates.mjs`：一条命令跑完六道自动门禁**（模块/渲染/任务+点击/主题/自检/工具），失败时打印该道最后几行。
- 动机（3.79.11 事故）：清评审时按"每步只跑 task-probe + theme-lint"推进，漏了 `render-probe`，`FlowModal` 里 `reviewIndex` 残留直到 A 步才暴露——不是没覆盖，是没跑。
- 纪律补充：改完 `client.js` 一律跑 `node tools/gates.mjs`；第 7 道路由自测需工作区，另跑。
## 3.81.0

- **lib 分层（A 步，纯移动）**：`lib/` 拆成四层，import 全部改写，逻辑零改动。
  - `core/`：workspace · store · migrations · templates · stages
  - `domain/`：tasks · confirm · derive · export · deliver · generate
  - `io/`：routes · engine
  - `ops/`：doctor · setup
- 顺带修掉 3.79.11 遗留的一处死引用：流程图回环里还剩 `if (reviewIndex >= 0 …)` 两行（21 行的 if 块），`reviewIndex` 已在上一版被删 → `FlowModal` 渲染报 `reviewIndex is not defined`。已整块删除。
- 探针路径同步：`doctor-probe` 指向 `lib/ops/doctor.js`。
- 验收：render-probe 23 ✓、doctor ✓、tool-probe 23 工具 ✓、task-probe ✓、client-probe ✓、theme-lint ✓。
## 3.80.1

- 修过时的工具描述（智能体按描述理解契约，说错会误导）：
  - `task_deliver`：交付单记录的是**层栈确认记录（decisionId）**，不再是"评审依据"；
  - `task_export` 的 `resultId` 参数标注为**已弃用**——四段流程下没有保留清单会直接报错（先 task_keep + task_confirm），该参数仅为兼容旧调用保留。
## 3.80.0

- **里程碑：评审清理完成，四段流程定型**。
  - 评审从「阶段」降级为「确认层栈」（D-015）：模板 4 段（输入/拆层/导出/交付）、	ask_confirm + 面板「确认这版」、导出前置校验 digest；
  - 客户端删除全部评审 UI/状态/提交逻辑/流程图节点/i18n（约 80 行）；
  - 服务端删除 op=review 与 pplyReview；
  - 派生能力（merge / clean）与确认机制完整打通，导出 manifest 带 op/sources/method 血缘。
## 3.79.12

- 删掉服务端最后的评审死代码：`lib/tasks.js` 的 `applyReview`（22 行，含 JSDoc）；`lib/routes.js` 与 `index.js` 的 `applyReview` 导入一并收窄。
- 方法：按行号删（找 `export async function` 起点 + 之后的列 0 `}` 结尾），非大括号配平——上一版用配平失败已在 3.79.11 回滚。
- 验证：`tool-probe`（23 工具）✓、task-probe ✓、client-probe ✓、theme-lint ✓；`grep applyReview` 全仓 0。

## 3.79.11

- 评审清理第 7–8 步（部分完成）：
  - 删流程图里的 review 节点查找与回环绘制（2 行，模板无该段后早已失效）；
  - 删 i18n 里 5 个已零引用的键：`stageReview / review / save / saving / saved`（删前逐个统计 `t('key')` 引用数，全部为 0 才动）；
  - 删服务端 `lib/routes.js` 的 `op=review` 分支（17 行）。
- **`lib/tasks.js` 的 `applyReview` 删除失败已回滚**：按大括号配平切片后语法错（残留片段），立即 `git checkout` 还原。该函数无调用方，属死代码，和 LayerCanvas 一起用"先读行号再删"的方式处理。
- 验证：client/routes `node --check` ✓、task-probe ✓、theme-lint ✓、tool-probe ✓（23 工具）。
## 3.79.10

- 评审清理第 4–6 步：删 `submitReview`（22 行，提交评审的完整流程）、`reviewNote / reviewMsg / reviewing` 三个 state；最后一处 `setReviewMsg` 调用（编辑/更新失败提示路径）改为 `setMessage`。
- `client.js` 中已无 review 相关 state 与提交逻辑（grep 仅剩读取 `result.review || {}` 的兼容展示，恒为空对象，无害）。
- 剩余：流程图 review 节点、i18n `stageReview/review/save/saving/saved`、服务端 `op=review` / `applyReview`。
## 3.79.9

- 评审清理第 3 步：删掉 `reviewActions`（12 行，通过/不通过按钮组）、`reviewNoteField`（6 行，备注输入）、`reviewText` 及其 `if (review.status) {…}` 赋值块（9 行，评审摘要拼接）。
- `reviewText / reviewActions / reviewNoteField` 引用已归零（grep 0）。
- 剩余：`submitReview`、三个 state（reviewNote/reviewMsg/reviewing）、流程图 review 节点、i18n、服务端 `op=review` / `applyReview`。
## 3.79.8

- 评审清理第 2 步：删掉 `reviewBody` 整块（7 行，组装"评审摘要 + 备注 + 通过/不通过按钮"的容器）。
- 剩余仍需处理：`reviewActions` / `reviewNoteField` / `reviewText`、`submitReview`、三个 state、流程图节点、i18n、服务端 `op=review` / `applyReview`。
## 3.79.7

- 评审清理第 1 步：删掉 **评审段的渲染点**（`if (id === 'review') return stageRow(S, t('stageReview'), withCopy(reviewBody, 'review'), id)`）。模板早已无该段，此行不会再被调用，属纯死代码。
- 其余块（`reviewBody` / `reviewActions` / `reviewNoteField` / `reviewText` / `submitReview` / 三个 state）按引用顺序在后续版本继续删，每步跑门禁。
## 3.79.6

- 修「▶ 往顶层移 点不动」：`▶` 是层栈行里唯一没有 `data-probe` 的控件，因此 3.79.5 的白名单没盖住它，pointerdown 仍启动拖动、click 被吞。已补 `data-probe='stack-move-up'`，与 `◀`（`stack-move`）、眼睛、移出、复选一致。
## 3.79.5

- 修「层栈里的眼睛点不动」：行的 `onPointerDown` 会把点击也当成拖动起点，`click` 被随后的状态更新吃掉。现在**点在 `[data-probe]` / `button` / `input` / `label` 上不启动拖动**（眼睛、◀▶、移出、复选框都带 `data-probe`），只有行空白区/⠿ 才能拖。
## 3.79.4

- **槽位模型修正**：槽位数改为 **N+1**（4 层 = 5 个槽：第 1 行上方、1/2、2/3、3/4、第 4 行下方），计数时**包含拖动行**（否则槽位会少一格、横线错位）。
- 落点换算改为"槽位之下还剩几行"：`target = 槽位下方剩余行数`（自底向上栈下标），不再用 `N-1-s`。
- 横线：槽 0..N-1 显示在对应行**之前**，槽 N 显示在**最后一行之后**，两者不再重复。
## 3.79.3

- **插入位改为槽位模型**（与用户感知一致）：不再用"命中哪一行"，而是数出「中线在光标之上」的行数得到**插入槽**（排除拖动行），光标在行上半/下半自然区分前后。
- 横线渲染改为按槽位显示，并**补上末尾槽**（最后一行下方），因此 4 层时从顶层拖动仍有 3 个可见落点（2/3 之间、3/4 之间、4 之后）。
- 落点换算：显示顺序与栈顺序相反，槽位 `s` → 栈内位置 `N-1-s`，再调 `op=reorder`。
## 3.79.2

- 修「拖动后切换不了层序」：3.79.1 让行跟随鼠标后，`elementFromPoint` 命中的是**拖动行自己**，落点恒等于起点 → 永远不重排。现在拖动行设 `pointerEvents: 'none'`（命中测试穿透到其它行），并在 `pointermove` 里持续记录目标行到 `dragOverRef`，松手只用该值。
- **插入位指示线**：拖动经过某行时，在该行上方显示一条 2px 强调色横线，明确"松手会插到这里"；离开即消失。
## 3.79.1

- 层栈拖动体验：
  - 行内 `userSelect: 'none'` —— 拖动时不再选中文字（截图里的蓝色选区消失）；
  - 拖动行**跟随鼠标**：`translateY(dragDelta)` + 抬升 `z-index` + 浅阴影，松手归位并写入 `op=reorder`。
  - 未拖动时样式与之前一致（透明背景、保留隐藏态透明度）。
## 3.79.0

- **开始清评审残留（D-016）**：删掉 `ReviewView` 里已失效的评审保存路径——
  - `save()`（`api.post('review')` + setMessage/setError + onChanged）共 15 行；
  - `saveBtn` 按钮（定义后从未被渲染进 actions）共 4 行；
  - 随之删除 `saving` state（引用归零）。
- 方法：按行号删（从大往小）、删前校验目标行内容、删后跑 `node --check` + task-probe + theme-lint。剩余 `note`（4）/`message`（3）/`error`（11）仍有真实使用点（编辑/更新/取图失败提示），下一轮再按引用计数处理。
- `reviewStale` 的"层被外部改过"警告**保留**（与确认 digest 语义一致）。
## 3.78.0

- **导出按钮与确认联动**：`canExport = confirmedNow &&（至少一种格式）`——层栈未确认（或已过期）时导出按钮**直接禁用**（不再"点了才报错"），title 说明原因：「先确认这版层栈（层栈卡片底部「确认这版」）」。
- 摘要文案同步：无保留层时提示"先在「拆层」勾选，再在层栈卡片底部「确认这版」"。
## 3.77.0

- **导出前置收紧：必须"已确认"**（D-015 的最后一块语义）。`runExport` 一开始就校验 `isConfirmed(task)`：未确认或层栈已变（digest 不一致）→ 报错「这一版层栈还没有确认：先 task_confirm（或面板「确认这版」）再导出」。
- 实测：t-001 已确认（dc-0001）→ 导出通过（sr-0004，6 文件）；未确认的层栈会在导出前被拦下。
- 至此 D-015 完整落地：保留 = 选层，确认 = 记录 digest，导出 = 只认已确认的层栈。
## 3.76.0

- 修：拆层段「下一步」原指向已删除的**评审**段（点进去是空跳转），改为 **导出**。
- 评审死代码清理**未完成**（仍剩）：`ReviewView` 的「保存评审」按钮与两处 `api.post('review')`、i18n `stageReview` 文案、`id === 'review'` 的段体分支。它们不会被模板渲染，但「保存评审」按钮在图层抽屉里**仍然可见**——点它会调用已无阶段的 `op=review`。下一版必须删。
- 流程图回环节点依赖 `nodes` 里是否存在 review；模板移除后该分支自动失效（无副作用）。
## 3.75.0

- **文案收尾（四段 + 确认）**：`task_create` / `task_get` / `task_list` / `task_export` 的工具描述从"五段/评审"改为"四段/确认层栈"（这些描述是给智能体读的契约，说错会让人按旧流程思考）。
- 文档同步：`spec/40-commands.md`、`spec/50-verification.md`、`README.md`、`pm/README.md` 的流程表述改为 输入 → 拆层 → 导出 → 交付（评审降级为「确认层栈」）。
- 未做：`client.js` 里评审段的渲染分支仍是死代码（模板无该段，不显示），留待下次增量删除。
## 3.74.0

- **清理 D-015 收尾**：移除 `task_review` 工具（阶段已删，保留会误导）；`task_run` 回执文案改为"下一步：task_keep 保留层 → task_confirm 确认层栈"。工具数 24 → 23。
- 工作区清理：删掉未使用的 t-002 / t-003，只保留 t-001（四段回归已闭环）。
## 3.73.0

- **D-015 schema 5（骨架切换）**：模板去掉「评审」段（direct = 输入/拆层/导出/交付；gen-layers 多一段生成）；新增迁移 `005-confirm`：把 `layers.results[].review` 搬成 `task.decisions[]`（`migrated: true`）并按新模板重建阶段数组。
- 导出前置说明：`runExport` 在"有保留清单"时本来就不依赖评审，因此四段流程下 拆层→保留→确认→导出→交付 可直接走通；"无保留清单时回退到某轮评审选中层"这条旧路径随评审段一起退役（迁移后不再有 review 字段）。
- 已知未清理：`task_review` 工具与面板评审段渲染仍保留（下个版本移除），调用它不再有阶段可标。
## 3.72.0

- **面板「确认这版」按钮**（D-015 第 4 步的入口部分）：层栈块底部显示确认状态——已确认时写「已确认 dc-xxxx（可导出）」，未确认时给主按钮「确认这版」（调 `op=confirm`，写 `decisions[]`）。
- `taskDetail` 新增 `confirm: { digest, confirmed, decision }` 与 `decisions[]`（由 `lib/confirm.js isConfirmed` 读侧计算，不改数据）。
- 点击冒烟覆盖到 `stack-confirm`（17 处）；导出前置仍未收紧，等 schema 5 迁移同批处理。
## 3.71.0

- **D-015 第 5 步提前：`task_confirm` 工具 + `op=confirm` 路由**（层栈即答案的"确认"动作）：
  - 写一条 `task.decisions[]`（id / digest / stack / note / by / at）并提交；
  - 与人机同级：工具 `by=agent`、面板路由 `by=user`，同一份记录；
  - 导出前置暂**未**改（避免与 schema 5 迁移错位），当前导出仍按原规则。
- 实测：`task_confirm('t-001')` → `dc-0001`，digest `sha256:f5c7d0cca06…`，5 层，已提交。
## 3.70.0

- **D-015 第 1 步：`lib/confirm.js`**（纯函数 + 一次写入，尚未接 UI/导出前置）：
  - `stackSnapshot`：按 keeps 顺序取 `{resultId, index, sha256}`；
  - `digestOfStack`：层栈顺序 + 各层文件 sha256 → `sha256:…`（外部编辑也会让确认过期）；
  - `isConfirmed`：读侧判定，返回 `{confirmed, digest, decision}`，不落盘改数据；
  - `confirmStack`：写一条 `decisions[]` 记录（`id/digest/stack/note/by/at`）并提交。
- 实测当前工作区：t-001 / t-002 / t-003 的 digest 均可计算，`confirmed: false`（尚未确认过，符合预期）。
## 3.69.0

- **第七道门禁：工具冒烟 `tools/tool-probe.mjs`**——注册全部工具，用"不存在的任务"当参数各调一次，只判定 `is not defined` / `Cannot read properties of undefined` 这类致命错误（参数校验错误属预期，放行）。
  - 直接针对 3.68.2 的事故：`sessionOf` 丢失导致 23 个工具全挂，而当时六道门禁全绿。
  - 当前结果：`TOOL PROBE OK：23 个工具均未出现未定义 helper`。
## 3.68.2

- **修复所有工具不可用**：`index.js` 里的 `sessionOf` 与 `resolveWorkspace` 在 3.47.0 清理 legacy 时被连带删除（删除区间把紧跟其后的 helper 一起吃掉了），所有 `task_*` / `workspace_*` 工具调用都抛 `sessionOf is not defined`。已补回，并加 `readPointer` / `readManifest` 导入。
- 验证：`task_deliver('t-001')` 正常 → `sr-0019 ← sr-0018`（含派生层的那次导出）。
## 3.68.1

- 「再生成」弹窗 UI 重做：提示词改为 **4 行 textarea**（可纵向拉伸、主题化边框、行高 1.6），提示词与 seed 各带标签、seed 限宽 160；说明文案放宽行高。textarea 加 `data-probe='derive-prompt'` 便于后续点击冒烟覆盖。
## 3.68.0

- **面板「再生成…」入口**：图层抽屉每行新增「再生成」按钮 → 弹窗填提示词与 seed → 调 `op=derive`（clean，用该层 alpha 当 mask）→ 产出新轮次，提示"去历史轮次里勾选"。
- 弹窗可拖拽（`resizeKey='derive'`），提示文案说明"脚本由 layerOpScript 决定，未配置用内置 stub"。
- 图层行渲染改为 `filter(Boolean)`，未提供回传时不出现该按钮（ReviewView 仍可独立使用）。
## 3.67.0

- **Tier 1 参照脚本** `engines/qwen-comfyui/layer-op.opencv.py`：纯 PIL 的**镜像填充 + 羽化**（不依赖生成模型，也不需要 OpenCV）。契约与其它脚本一致，脚本自报 `method: mirror` 与 `display`（方法/洞尺寸）。
- 实测（合成图：渐变墙 + 地平线 + 挖洞）：输出洞内不透明比例 **100%**，JSON 回执正常。
- 用法：`task_derive(..., script: "…\\layer-op.opencv.py")` 或工作区 `cfg.layerOpScript` 指向它；换 LaMa / qwen 只是换脚本路径（D-014）。
## 3.66.0

- **脚本解析优先级**：`script` 参数 > 任务级 `task.layerOpScript` > 工作区 `cfg.layerOpScript` > 内置 stub（D-014：插件不内置推理档位）。
- **`method` 透传**：脚本可返回 `method`（opencv/lama/qwen…），插件写入 `params.method`、`display` 的「方法」行，以及导出 `manifest.stack[].method`。实测：`clean → sr-0017 (method: stub)`；导出 `sr-0018` 中该项为 `{op: clean, method: stub, sources: 1}`。
## 3.65.0

- **clean（派生第 3 步）**：`lib/derive.js` 新增 `cleanLayer`——用源层自身 alpha 作 mask，调工作区脚本产出干净底，写一条派生轮次（`op:clean`，`display` 记来源/模式/提示/seed）。
- 新增 `task_derive` 工具与 `op=derive` 路由（同一实现）；`script` 省略时用配置 `layerOpScript`，再省略用内置 **stub**（`engines/qwen-comfyui/layer-op.stub.mjs` 原样复制，用于不依赖模型验收全链）。
- 实测：`clean(sr-0001#1) → sr-0016`（op:clean，display「清理 1 层（stub）」），已在 git 提交。
## 3.64.0

- **导出包自带派生血缘（G4）**：`manifest.stack` 对派生层多出 `op` 与 `sources`（普通拆层不加字段）。实测导出 `sr-0015`：`layer_00 ← sr-0013#0 [merge, sources=sr-0001#1 + sr-0001#2]`。下游拿到包即可追溯"这层怎么来的"。
- PM 记录：`derive-rounds` 补 G4 完成；层内 `revisions[]`（谁/何时/为何外部编辑）进暂缓项，触发条件写明。
## 3.63.0

- **层栈多选与合并入口**（derive 第 2 步）：
  - 层栈头部新增「选择」开关；进入后每行出现复选框，**行内拖动自动禁用**（避免与勾选冲突）；
  - 选中 ≥2 层时底部出现「合并选中 N 层」，按**层栈顺序**（自底向上）调 `op=merge`；
  - 合并成功后清空选择、退出选择模式，并提示"已合并 → sr-xxxx，去「历史轮次」里勾选"；
  - 历史轮次的派生结果加徽标：`派生: 合并 2 层`（取 `result.display.title`，退回 `op`）。
- 复选框复用 `Checkbox` 组件（主题化、可点整行），未引入原生控件。
## 3.62.0

- **结果展示摘要 `display`**（D-013）：结果记录新增可选 `display: {title, rows[]}`，由产出方填写；面板优先渲染（派生轮次显示"合并 2 层 · 来源 sr-0001#1 + sr-0001#2 · 模式 保留 alpha · 尺寸 512×512"），没有则回落原有"环境与参数"。智能体脚本可在契约里直接返回 `display` 自定义展示。
- `task_merge` 现在会写 `display`（第 2 步的前置）。
## 3.61.1

- 修派生轮次（合并产物）点开 HTTP 404：`taskDetail` 把 `layer.path` 一律当成"工作区相对路径"，而合并产物的 `path` 只是结果目录内的文件名（`merged.png`），于是解析到工作区根、文件不存在。现按三种情况解析：绝对路径 / `tasks/…` 前缀 / 结果目录内文件名。
## 3.60.0

- **一次性迁移脚本 `tools/migrate.mjs`**：`node tools/migrate.mjs <workspace>` 只 dry-run（用纯函数算一遍、不落盘），`--apply` 才备份 + 升级 + 写回。大工作区升级前可先看影响面，出问题可重复跑（幂等）。
- `spec/10-workspace.md` 新增硬规则：**迁移只由 `schemaVersion` 触发**，判据不得检查数据形态/顺序/取值（附 v4 `keepsOrdered` 反例）；迁移体只跑一次，之后不得再改写数据。
## 3.59.3

- 修"拖动层栈后又被重排回去"：v4 迁移的`keepsOrdered`判据误进了`needsMigration`——用户手动拖过的顺序被当成"未迁移"，**每次读清单都会按自然序重排一次**。现在顺序只在 `schema < 4` 升上来时排一次，之后不再干预。实测：写入逆序 → 再读一次仍为逆序。
## 3.59.2

- 层栈拖动改为 **pointer 事件手写**（mousedown → 跟手 → 松开时用 elementFromPoint 找目标行），不再依赖 HTML5 `draggable`/`dataTransfer`（Electron 里会"拖不动"）。拖动中该行淡到 55%；松手写 `op=reorder`。
- 保留 `◀ ▶` 作为可靠替代；日志新增 `stack-drop: 源->目标` 便于确认拖动是否触发。
## 3.59.1

- 修"拖动层栈后自动回到原顺序（sr-0002#1 又回到顶上）"：
  - 拖动时写入 `dataTransfer`（Electron 下更可靠），`drop` 优先读它、读不到才用内部引用；
  - 落地后（`op=reorder` 成功）立即 `load()` 拉一次 detail，避免 5 秒轮询用旧数据把顺序盖回去；
  - 新增 `stack-drop` 标记，可在 `client.log` 里确认拖动事件是否真的触发。
## 3.59.0

- **schema 3 → 4：保留清单按层栈顺序重排**。\keeps\ 早先是"点击先后"，与"自底向上叠放"语义不符（会出现白底压在猫上面）。迁移按 **轮次先后 → 轮内层号升序** 重排一次，等价于新代码里 \setKeep\ 的默认插入顺序。
- 判据用实质检查（\keepsOrdered\）而不只比版本号：半迁移过的清单也会被纠正。
- 迁移前照例备份到 \.layerstudio/backups/workspace-v3-<时间>.json\。
## 3.58.0

- **B 第二步**：`applyReview` 抽进 `lib/tasks.js`——`task_review` 工具与 `op=review` 路由共用同一份（含层号越界校验、`hashes` 快照、阶段状态与提交）。
- `spec/00-principles` 新增 §7：工具与路由不得各自实现同一动作，必须调用 `lib/` 下的唯一实现（附对照表）。
## 3.57.1

- 修"收起再展开、对比下拉还选着上次、内容却是空的"：收起时一并把 `compareMode` 复位为 `''`，展开从干净状态开始；`StackView` 按层栈签名挂 `key`，重开时强制重新合成，不吃上一次的空 src。
## 3.57.0

- **架构债 B 第一步：抽 `lib/tasks.js`**——`setKeep` / `reorderKeeps` 现在只有一份实现，`task_keep` 工具与面板 `op=keep` / `op=reorder` 都调它；"自然叠放序"（轮次先后 → 层号升序）也搬进同一处，避免两端规则漂移。
- 修 `op` 缺省回退到已被删除的 `state`：任何不带 `?op=` 的 POST 都会得到 `unknown op: state`。现在缺省为空串，走明确的 unknown op 分支。
## 3.56.0

- **点击冒烟进门禁**：`task-probe` 渲染完真实任务后，按 `data-probe` 标记找到交互元素并触发 `onClick`，任一处理器抛错即失败。
  - 已打标：`stack-zoom`（合成大图）、`stack-eye`、`stack-move`、`stack-remove`、`compare-select`；
  - 当前覆盖 7 个实例（每个层栈行各一组）；
  - 专抓"整段替换误删函数"（3.52.0 `openStackPreview` 事故）与处理器内部 TypeError。

## 3.55.0

- **门禁新增：样式 token 缺失检查**——`theme-lint` 现在会扫描所有 `S.xxx` 引用，与文件里的键定义比对，缺失即报错（这类引用会静默降级：`stackPreviewImg` 缺失导致对比图只有 60px、上次 `reviewMagenta` 缺失导致检漏无反应）。
- lint 立刻抓出并修掉一个存量问题：`S.scrollBox` 被 3 处引用（阶段体、图层列表、文件网格）但从未定义 → 这些容器一直缺滚动与描边样式。已补 `scrollBox` token。

## 3.54.2

- 层栈对比图放大到**与左侧画布同级**：新增 `stackPreviewImg` 样式（宽度铺满栏，高度 `min(46vh, 380px)`，等比 contain）。之前该 token 根本不存在，`Thumb` 拿不到 style 就退回了默认小缩略图，所以只有 60px 见方。

## 3.54.1

- 修对比两栏被挤成竖排文字：`有效图层条` 的 `flex: 1 1 100%` 放在了 nowrap 行里，占满整行把两栏压到 0 宽。已把它移到栏容器**之外**（外层纵向：图层条在上、两栏在下）。

## 3.54.0

- 对比视图改为**响应式布局**：用 `ResizeObserver` 量容器宽度，≥720px 恒为**左右并排**（各占一半，不换行）；窄于 720px 才退化为上下排布。之前用 `flex-wrap + 45% basis`，稍窄就提前换行，看起来像"总是上下"。

## 3.53.2

- 修「一点对比下拉，卡片就收起」：下拉在可点击的标题行内，选中事件冒泡到了"整行 = 展开/收起"。已在容器上拦 `click/mousedown/pointerdown`，选对比不再收起轮次。

## 3.53.1

- 修「对比层栈」一选就渲染出错：`StackView` 里写了裸 `useState/useEffect`（未定义），已改为 `React.useState/React.useEffect`；并把 `StackView` 加进渲染冒烟（23 个用例），以后这类错误装机前就能拦住。
- 对比入口改为**一个下拉**：`对比…`（默认）/ `对比层栈（N 层）` / `对比上一轮（sr-xxxx）`；层栈为空或无上一轮时对应项不出现。

## 3.53.0

- **对比改为两条独立链**：
  - 「对比层栈 ⇄」：本轮画布 vs **最终层栈**（只读合成，含眼睛隐藏状态），回答"这轮要不要往里加层"；
  - 「对比上一轮」：保留原能力，回答"两轮哪个拆得好"；
  - 两者是独立模式（`compareMode: '' | 'stack' | 'prev'`），互不引用，任一不可用时只把自己禁用（层栈为空 → 「对比层栈」禁用并提示）。
- 抽出 `StackView` 独立组件（自己管合成与缓存，不参与勾选、不写数据），层栈对比与预览大图共用同一套合成逻辑。
- 层栈对比右侧标题标注「含本轮」；两侧共用同一份 `hiddenKeys`（藏起来的两边都不显示）。

## 3.52.1

- 修「点层栈预览呼不出大图」：3.52.0 重写层栈区块时，把 `openStackPreview`（合成大图函数）连同旧代码一起删掉了，`onClick` 引用了不存在的函数。已补回，并按新语义过滤被眼睛隐藏的层、缓存键含可见集合。

## 3.52.0

- **层栈列表重做**（试看 + 管理分离）：
  - **顶在上**显示（与 PS/Figma 一致；数据仍自底向上），首行标「顶」、末行标「底」；
  - 每行加 **⠿ 拖动柄 + 眼睛 + 24px 缩略图 + 来源号 + ◀▶ + 「移出」**；
  - **眼睛只影响预览**（缩略图与合成大图），放内存、刷新恢复全可见，不动 keeps、不影响导出；
  - 「✕」改为文案**移出**（tooltip 说明只移保留、层文件仍在历史）；
  - 头部写明「导出的就是这个顺序（顶在上）」，隐藏时出现「全部可见（N 隐藏）」复位。

## 3.51.0

- **层栈合成大图**：点最终层栈左侧的预览图 → 客户端按真实尺寸把保留层合成为一张图，交给现有 Lightbox（可切换棋盘/白/黑/检漏底）。
  - 合成按层栈顺序绘制，**改顺序后缓存自动失效**（缓存键 = 层栈签名）；
  - Lightbox 底部多一行顺序说明：`自底向上：sr-0002#1 → sr-0001#3`；
  - 只有预览图可点，层行仍保持拖动/微调，互不打架。

## 3.50.1

- 修打开任务就白屏（React #310 `Rendered more hooks than during the previous render`）：3.50.0 把 `useRef(-1)`（拖动起点）写在了 detail 加载之后才执行的区域，首次渲染少一个 hook、数据到了多一个 hook。已移入 TaskDetail 顶部的 hooks 区。

## 3.50.0

- **最终层栈置顶**：拆层段顶部新增只读卡片「最终层栈（自底向上）· N 层 · 来自 M 轮」——左侧是**客户端合成的预览**（保留层按顺序叠在棋盘格上，随排序实时变化），右侧是带序号 + 底/顶标记的层列表。
- **拖动排序**：层行可拖动（HTML5 drag），拖到目标位置即写入 `keeps` 顺序；保留 ◀▶ 作为精确微调。松手即保存（`op=reorder`）。
- **历史轮次分组**：原轮次卡片收到「历史轮次（N）」小标题下（保留「保留 N」标记）；层栈在上面、证据在下面。
- 评审段的保留摘要收敛为「N 项（跨 M 轮，顺序见层栈）」，不再逐项列举（层栈更清楚）。
- 原则：**能拖动的是层栈（有合成语义），不是每轮抽屉（只是候选列表）**。

## 3.49.0

- **保留即层栈（B 方案落地）**：`task.keeps` 的数组顺序 = **自底向上的叠放顺序**，跨轮混用也能排出唯一层栈。
  - 导出改为**一次性合并**：把 keeps 按顺序写进临时 stack.json，交给 `export.py --stack` 合成一个包（不再按轮分多个子目录）；层文件按顺序命名 `layer_00`（底）…，manifest 新增 `stack` 记录每层来源（resultId#index）与顺序。
  - 面板对比视图的「有效图层」条：每块带序号 + ◀▶ 调顺序 + ✕ 取消；提示「自底向上」。
  - 新增 `op=reorder`（按 keys 重写 keeps 顺序）；新增 keep 时默认按"轮次先后 → 轮内层号升序"插入，避免后勾的白底压在最上面。

## 3.48.1

- 对比视图顶部新增**有效图层条**：把跨轮保留清单摊成一行 chip（`sr-0002#1`、`sr-0001#0`…），点 chip 即取消该层保留；两列的「已保留」按钮与「本轮保留/全局」计数同步变化（共用同一份 keeps）。
- 空态提示：`有效图层 0 项（两边勾选都算，右侧"已保留"同步）`。

## 3.48.0

- **对比上一轮**：展开某一轮后，头部出现「对比上一轮 ⇄」——同时并排渲染本轮与上一轮的画布 + 图层抽屉，两边的可见性/保留勾选互相独立，选区会同步到同一份保留清单。再点一次「关闭对比」回到单轮视图。
- 只在存在上一轮时出现；对比状态按轮次记忆，折叠再展开仍保持。

## 3.47.0

- **清理 legacy 图层库**（已确认无人使用）：
  - 删 5 个工具：`layers_run / layers_status / layers_pick / layers_export / layers_config`（工具数 26 → 21）；
  - 删 5 个 op：`state / pick / rename / raw / export-run`（路由 op 35 → 30）；
  - 删 store 里 5 个死函数：`listRuns / getRun / saveRun / pickLayers / renameLayer`。
- 体量变化：`index.js` 1084 → 809 行，`lib/routes.js` 766 → 732，`lib/store.js` 109 → 63。
- 剩余 legacy 只有 `layers_doctor` / `layers_setup`（环境自检与依赖补齐，仍在用）。

## 3.46.1

- 拆层与历史导出列表**默认全部折叠**（不再自动展开最新一条），打开任务时先看到紧凑的列表；需要看图再点开。

## 3.46.0

- **拆层列表改成和导出列表同一套卡片语言**：每条结果一个圆角卡片，头部一行（id · 层数 · 评审徽标 · 耗时 · 步数 · 长边 · 保留数 · 查看图层 ▼），点整行展开；同一时间只展开一条，展开态左侧 `railW` 蓝色竖条。
- 抽出公用 `listCardStyle(S, expanded)`（背景色阶 + 0.5px 描边 + 展开竖条），拆层与导出两处共用，避免以后样式再分叉；废弃 `openResultId`，改用 `openLayerId`。

## 3.45.0

- **交付可以指定哪一份导出**：`task_deliver` 新增 `exportId`（省略用最新一份）；面板交付段在有多个导出时出现选择器（`sr-0008 · 10 文件 · 图层+图集`），默认最新。
- 修复「重新交付」按钮是空操作：现在会按当前选择再生成一份交付单（历史版本都保留）。
- 语义澄清：`task_export` **每次调用都生成新包**（当前保留清单的快照），不会"一次导出全部历史"；历史导出只是记录，交付时再挑一份。

## 3.44.3

- 状态竖条加粗到 **4px** 并抽成 token `railW`（"唯一选中/展开"态专用）：3px 在 40px 高的卡片上像描边的一部分，4px 才读得出"当前项"。展开卡片左侧内缩相应减 1px，文字与未展开时对齐。

## 3.44.2

- **内联卡片去掉阴影**：面板本身就是浮层，任务卡片再套 `elevation('panel')` 属于"影子叠影子"。改为 `bg-layer-2 + 0.5px border-l2 + radiusLg`。
- 历史导出卡片同理：展开态不再加 `elevation-soft`，改为描边加深到 `border-l3` + 左侧 3px accent 竖条。
- 阴影现在只剩真正的浮层：Modal / 图层抽屉（dropdown）/ Lightbox。
- `spec/30` 新增 §6「阴影只用于浮层」，写明容器内层级用「背景色阶 + 描边」表达。

## 3.44.1

- 历史导出条目改为**圆角卡片**（bg-layer-1 + 0.5px 描边 + radiusMd + 内边距），展开态描边加深为 line3 并加一层 `elevation-soft`；格式徽标改成中文语义色（图层+图集用 accent 蓝、仅图层用常规色），未展开也能一眼区分。之前四行纯文本挤在一起、层次与引导都不够。

## 3.44.0

- **历史导出改为可折叠卡片**：每条只显示一行摘要（id · 文件数 · 格式徽标 · 来自哪几轮 · 展开 ▼），点行展开文件明细；默认只展开**最新一条**，其余收起。4 条历史不再把整段撑得很长。

## 3.43.3

- **导出段把"输入"和"历史"分开**：格式复选框标注为「下次导出格式」，并移到导出按钮同一区块；历史产物单独一段「历史导出（N）」，每条格式用中文徽标（仅图层 / 仅图集 / 图层+图集）。
- 语义澄清：复选框只影响**下一次**导出，**不会过滤历史**——历史记录不该随勾选消失。

## 3.43.2

- **导出包改为可搬移**：清单里的资产引用全部改成**相对包根的正斜杠路径**（`layers/layer_00.png`、`atlas.png`、`masks/…`、`preview.png`），并加 `"paths": "relative-to-package"` 标记；`atlas.json` 不再写绝对 `source`/`runDir`（改为文件名 + runName）。
- 机器的绝对路径只保留在 `manifest.json` 的 `provenance` 块（`sourcePath` / `runDir` / `exportedAt`），溯源用、不参与资产引用。
- 结论：导出包是要被拿走/被下游引用的，**资产引用必须相对**；绝对路径只属于"这次从哪来"的记录。

## 3.43.1

- 文本查看弹窗改为**单滚动条**：内容 `<pre>` 不再自己滚（去掉 maxHeight/overflow），滚动统一交给弹窗 body；长行改为自动换行（`pre-wrap` + `break-word`），避免出现横向滚动条。

## 3.43.0

- **JSON / 文本文件可点开查看**：导出产物的非图片文件（atlas.json、manifest.json、.md/.txt/.yml/.csv）名变蓝色可点，弹出只读查看器：
  - JSON 自动**格式化**（2 空格缩进），显示大小与"已格式化"标记；
  - 上限 512 KB，超出截断并提示；
  - 「复制内容」/「关闭」，弹窗可拖拽调尺寸（resizeKey=text，独立记忆）；
  - 交付详情弹窗里的文件名同样可点。
- 新增路由 op=textfile（只读，路径必须在允许根内）。

- 导出产物里的**非图片文件不再显示破图占位**：`atlas.json` / `manifest.json` 这类改为 44×44 的**扩展名徽标**（边框 + 灰字 `JSON`/`MD`），与缩略图同尺寸对齐。选徽标而不是系统图标的理由：零图标资源、和主题一致、信息更直接（一眼知道是什么类型）。

## 3.42.0

- **导出格式改为多选**：导出段新增两个复选框「图层 PNG」「图集 + 遮罩」，组合映射到 `formats`（都勾=both、只勾 PNG=png、只勾图集=atlas）；一个都不勾时导出按钮禁用并提示。
- **导出产物按类别列出**：原来是 8 张缩略图混排，看不出哪张是层、哪张是遮罩。现在每组导出分三段展示——**图层（每行：缩略图 + 文件名 + 大小）**、遮罩（单通道 alpha）、其他（atlas.png/json、manifest、preview）；标题行还写明"来自 sr-0001#3,2,0"。
- 新增 `Checkbox` 组件（原生 input 只出现在它内部，外观走主题：accent 色、13px、整行可点）；`theme-lint` 放行这一处，渲染冒烟 21 个用例。

## 3.41.0

- **保留状态在轮次层面可见**：拆层段每轮右侧显示 `保留 N`（蓝色）；本轮没有保留、但别的轮有时，显示 `未保留（保留在 sr-0001）`。
- 图层抽屉头部显示 `本轮保留 X · 全局 Y`，不用再猜"勾的层在哪一轮"。
- 导出段摘要改为写明来源轮次：`将导出 3 项（来自 sr-0001）：sr-0001#3、sr-0001#2、sr-0001#0`。

## 3.40.1

- 修导出预览空白：导出器按传入顺序合成层，而保留清单的顺序是「后选的在前」（如 `3,2,0`），于是**不透明的白底最后叠上去**，把猫和影子全盖住 → `preview.png` 纯白，交付封面也跟着白。
  - `export.py` 改为按层号**升序**合成（底板先叠、上层后叠）；
  - `lib/export.js` 调用前也排序，双保险。
- `t-001` 已用修正后的导出重新交付（`sr-0005` / `sr-0006`）；旧的 `sr-0003`、`sr-0004` 保留在历史上，仅作记录。

## 3.40.0

- 交付详情弹窗：交付段点「详情」打开，展示概要（任务/引用导出/交付人/时间/备注）、保留清单、评审依据、文件清单（路径 + sha256 + 大小，PNG 可打开）、交付封面缩略图；底部复制交付说明 / 打开目录 / 关闭。弹窗可拖拽调尺寸（resizeKey=deliver，独立记忆）。
- 新增路由 op=deliverinfo：读最近一次（或指定）交付单并补绝对路径。

## 3.39.0

- 交付段落地（语义选 B：交付单）：新增 lib/deliver.js、task_deliver 工具与 op=deliver。生成 tasks/<任务>/deliver/<id>/deliver.json（引用导出、保留清单、评审依据、每个文件 sha256、交付人与时间、备注），复制 preview.png 当封面，把交付段标 done 并提交。
- 面板交付段：待交付给主按钮「交付」；已交付显示「已交付 <id> · N 个文件 · 引用 <导出id> · 谁」。

## 3.38.2

- 导出逻辑抽成 lib/export.js，面板路由与 task_export 工具共用：之前工具仍走单轮 review.selected，agent 导出会被拒（这一轮还没有通过评审）。现在两条路径一致：keeps 优先、跨轮分组、记录 sources 与 keeps。

## 3.38.1

- 修偶发 fatal: Unable to create .git/index.lock：面板 4 秒 git status 的索引刷新与提交撞车。所有只读 git 操作（status/ls-files/show/log）带 GIT_OPTIONAL_LOCKS=0，不再抢锁。

## 3.38.0

- 迁移前自动备份清单到 .layerstudio/backups/（保留最近 8 份），工作区 .gitignore 忽略该目录。
- 迁移测试推迟（已确认）：只保留"每次 bump 一条前向迁移 + 拒绝高版本 + 迁移前备份"三条纪律；触发条件为模板定稿 / 出现真实外部工作区 / schema 到 4。

## 3.37.0

- 修大图显示旧图：缩略图点开时把已缓存 blob 直接给了 Lightbox。现在 Thumb 同时传 abs，Lightbox 优先按路径 + 版本号重新取（&v=<脏签名>）。覆盖参考图 / 生成卡片 / 导出图 / 图层四处。

## 3.36.1

- 修 dirty 的 TDZ 白屏（连续第三次同类）：声明在「未提交」徽标之后。
- 新增第六道门禁 tools/task-probe.cjs：用会跑 state 更新与微任务的迷你 React，把 TaskDetail 带真实任务数据渲染一遍，专抓"只在有数据时炸"的错误。

## 3.36.0

- 生成结果纳入未提交体系：卡片显示「未提交」黄标（来自 4 秒轮询的 git status），多一个「更新」按钮只提交该文件。
- 缩略图不再吃旧缓存：useImageUrl / api.image 支持 version，脏文件签名一变就重拉（生成 / 参考图 / 图层 / 导出）。

## 3.35.0

- 生成结果列表重做：每张目标图一行卡片——缩略图、id、来源徽标、提示词版本、大小、seed，右侧「采用 / 编辑 / 文件夹 / 移除」。
- 「采用」= 明确指定拆哪张图（task.adopted.generate）；task_run 优先采用的那张，其次最新，最后退回参考图。
- 「移除」= 从清单移除（磁盘文件保留，git 可找回）；新增 op=select / op=unlist（不能叫 adopt，已被接管工作区占用）。

## 3.34.0

- 提示词版本化（追加式、进 git）：task.prompts[{ id, version, text, note, sha256, createdBy, at }]。智能体用 task_prompt，人用面板「存为新版本」（op=prompt）。
- 生成与提示词强绑定：generate 接受 promptVersion，结果记 params.prompt / promptVersion / promptSha256，提交形如 generate t-004 sr-0010 (script, prompt v1)。

## 3.33.1

- 修流程漏洞：task_run 原来固定拆参考图，gen-layers 的「参考图→目标图→拆层」串不起来。现在优先拆生成段最新的目标图，并记 params.input / params.inputSource。

## 3.33.0

- 生成段落地，插件只做管道：mode=import 导入现成图；mode=script 按契约调用工作区脚本（--task/--out/--prompt/--size/--seed/--reference，stdout 最后一行返回 {"ok":true,"file":"…"}），超时 30 分钟。
- 新增 op=generate、task_generate、面板生成段（来源切换 / 导入 / 提示词 + 长边 + 种子 / 结果列表），「设置」新增生成脚本路径。
- 新增 spec/60-generate.md 契约文档与 engines/generate.example.mjs 示例脚本。

## 3.32.1

- 修 3.32.0 白屏：goStage / nextStep 定义在段体之后，段体渲染时引用 → Cannot access nextStep before initialization。已把 helper 前移。

## 3.32.0

- 每段末尾一个「下一步：X →」主按钮（整段唯一主操作），把六段串成动线；禁用时 title 写明原因，点击平滑滚动到目标段。
- 生成段 / 交付段不再是裸状态行：生成段列目标图，交付段显示可交付文件数与「复制交付说明」。

## 3.31.0

- 弹窗可拖拽调整尺寸并记忆（右下角把手；flow / editor / deliver 各自独立键），图层抽屉可拖宽度（240–720）并记忆。通用 useStoredSize hook。

## 3.30.0

- **流程状态图改用 SVG**：节点、箭头、回环都在同一张 SVG 里算坐标——箭头与卡片严格居中对齐，窄窗口自动切竖排，长链路横向滚动而不是折行错位。
- **节点详情（右键呼出）**：右键任一节点，在下方展开详情卡（左键仍跳转）：
  - 输入：版本 / 路径 / sha256 / 来源 / 登记人与时间
  - 拆层：每一轮的层数·步数·长边·耗时·还原误差·评审状态
  - 评审：结论 / 选中层 / 保留项数 / 谁写的·时间 / 依据 / 结论是否过期
  - 导出：每次导出的文件数·格式·落盘目录
- 回环提示在 SVG 里直接画出（评审 → 拆层，虚线 + 箭头 + "不通过 → 重拆"）。
- 探针仍覆盖两条（有阻塞 / 无任务），渲染冒烟 18 个用例。

## 3.29.0

- **流程状态图**：点卡片头那颗阶段圆点 → 弹出「流程状态」弹窗，把「输入 → [生成] → 拆层 → 评审 → 导出 → 交付」摊开：
  - 节点按真实状态着色：完成 / 进行中 / 阻塞 / 待处理（颜色 + 文字双编码）
  - 评审不通过时画回环提示「↩ 评审未通过 → 回到拆层重拆（带原因与参数）」
  - 底部一行"现在"：卡在哪、阻塞原因；没有阻塞时提示按顺序推进
  - 每个节点可点：跳转并展开对应段（`data-ls-stage` 锚点 + scrollIntoView）
  - 主按钮「去「X」」直接跳到下一个该处理的段
- 封装 `flowNodes(task)` 纯函数做状态映射；探针补 2 个用例（有阻塞 / 无任务），渲染冒烟 18 个。
- 阶段行带 `data-ls-stage` 锚点，供跳转定位。

## 3.28.1

- 修复「点一处交给智能体，所有段的提示都变成'指令已复制'」：复制反馈原来共用一个 `message` 状态，被每个 `withCopy` 一起渲染。改为按段记录（`copyMsg.stage`）并 3 秒自动清除，只有被点的那一段显示提示。

## 3.28.0

- **跨轮保留（keeps）**：`task.keeps = [{ resultId, index, addedBy, at }]`，工作区 schema **2 → 3**（自动迁移，补空数组）。
  - 图层行新增「保留」勾选（跨轮、自动保存）；眼睛仍只控制"看不看"。
  - 新增路由 `op=keep`、工具 `task_keep`（人与智能体共用同一份清单）。
  - 评审时把整份 keeps 快照写进 `review.keeps`。
- **评审收敛到评审段**：拆层段只负责看图 + 勾选保留；「保存评审（通过）」「不通过 · 需重拆」和备注移到评审段，结论只在评审段落笔。
- **导出按跨轮保留**：按 `keeps` 分组调用导出器，产物落在 `export/<id>/<轮次>/`，记录 `sources` 与 `keeps`；没有 keeps 时退回"某一轮已通过的选中层"。
- 导出段新增"将导出 N 项（跨 M 轮）"摘要，无保留层且无已通过评审时按钮禁用。
- 「选层」按钮改名「查看图层」（它只是展开，不是选择）。

## 3.27.1

- **修复 `layers_doctor` 不可用**（`invalid output: value is not lossless JSON`）：`doctor.js` 的 `check()` 在"没有修复建议"时写出了 `fix: undefined`，而宿主只接受无损 JSON。改为按需加字段。
- 新增第五道门禁 `tools/doctor-probe.cjs`：跑一遍 doctor，递归检查 undefined/function/bigint/Error 并做 JSON 往返，把这类"只在智能体侧暴露"的错误拦在装之前。
- 顺手核对了 `workspace_current / workspace_list / task_list / workspace_status / task_get` 的回执，均可无损序列化。

## 3.27.0

- **面板实时跟手**：工作区与展开的任务详情每 **5 秒**静默重拉（页面可见时；有操作在跑时跳过），智能体在另一边跑任务，面板不用手动刷新就能看到新结果。
- **拆层进行中可见**：`task_run` 开始时把 layers 段标成 `running`，失败标 `needs-fix`；面板显示"拆层中…引擎正在跑（每 5 秒自动刷新，新结果会自己出现）"，卡片圆点用强调色。
- 阶段状态色补 `running`（强调色），与 done/needs-fix/pending 区分。

## 3.26.1

- 修复 `task_brief` 回执报错（invalid output: value is not lossless JSON）：`updateTask` 返回的是 `{ task, revision }`，原实现取了 `updated.id` 得到 `undefined`，既写错了提交信息也污染了返回值。改为用入参 taskId，返回纯字符串字段。
- 工作区那条 `brief undefined: …` 的提交信息已 amend 为 `brief t-002: …`。

## 3.26.0

- **拆层段补执行信息**：每个结果多一行 `环境与参数：<engine> · 4 层 · 12 步 · 长边 768 · seed … · 提示：…`；`task_run` 开始把 `engine` 落进结果。
- **预期目标常驻**：新增工具 `task_brief`（taskId + brief）写"这次要拆成什么、按什么判定满意"，面板拆层段顶部常驻显示；未填写时提示可用该命令补。
- **UI 闭环**：评审 `rejected` 时，拆层段顶部出现「评审未通过：需要重新拆层」+「交给智能体」按钮——复制一条带当前层数、提升后参数（steps=16 / max_side=1024）、预期目标与上一轮不通过原因的指令。

## 3.25.1

- 修复 `setRefFile is not defined`（展开任务报"渲染出错"）：`refFile` 状态又插错了组件——`const [zoom, setZoom]` 在 ReviewView 与 TaskDetail 里各有一处，替换命中前者。已移进 TaskDetail（用该组件独有的 `detailWs` 当锚点）。
- **渲染冒烟升级**：假 React 现在会**真的执行 effect**（之前是空实现，所以 `setRefFile` 这类"effect 里的 ReferenceError"永远抓不到）；同时补了 setInterval / localStorage / visibilityState 等 effect 会用到的环境。

## 3.25.0

- **参考图常驻 git 徽标**：信息块里始终显示 `● git LFS · 已提交` / `● git LFS · 未提交`（绿/黄），悬停看 commit 短哈希 · 时间 · 标题；随 4 秒轮询刷新。
- 新增路由 `op=fileinfo`：返回单文件是否被 git 跟踪、是否走 LFS、当前状态（committed/modified/untracked）、最近一次提交与字节数。

## 3.24.0

- **未提交状态三级显示**（之前只有一行小字、且不刷新）：
  - 全局：顶部 meta 行 `· 未提交 N 个文件` + 「提交」
  - 任务：卡片头部 `未提交 N`（按 `tasks/<id>/`、`refs/<id>*` 归属）
  - 文件：参考图提示"这个文件有改动，点「更新」入库"；图层行 `layer_02 · 未提交`
- **自动刷新**：每 4 秒（页面可见时）拉一次 `op=status`，窗口聚焦与提交动作后立即刷新——外部编辑器保存不通知页面，只能主动看。

## 3.23.0

- 外部编辑闭环：打开 → 编辑 → 保存 → **更新（commit）**。输入段与图层行都加了「更新」按钮。
- 提交信息格式化（真实内容，不是占位）：
  ```
  update tasks/t-002/layers/sr-0005/layer_02.png

  时间: 2026-12-10 23:13
  编辑器: gimp-3
  保存者: 用户
  ```
- 新增 `.layerstudio/open-log.json`：记录每次"谁 / 用什么编辑器 / 什么时候 / 打开哪个文件"；「更新」据此补全信息，并随提交一起入库（溯源）。
- 新增路由 `op=update`；智能体侧 `workspace_commit` 支持 `path` + `by`（`user`/`agent`），生成同一格式的提交信息。

## 3.22.0

- 评审看得见"选了哪几层"：动作行从 1/4 改成明确的「已选 3 层：3」；卡片结论写成「accepted · 已选 3」。
- 备注可留空：只想保留某几层时不必写文字；占位提示改成"可选：为什么选这几层（留空也能保存）"。实测 indices:[3] + note:'' 正常落库（decidedBy: user）。
- 评审带哈希快照：保存评审时记录每层 PNG 的 sha256（review.hashes）。
- 外部修改可追溯：reviewStale 对比当前文件与快照，不等 git 提交就能发现——面板提示"⚠ 层已变更，待重新确认"，task_get 回执末尾给出"⚠ 评审后被外部修改：sr-0005：layer_03.png——结论需重新确认"。
- 补 warnLine 样式（警告文本用主题 warn 色）。

## 3.21.2

- **修复展开任务卡片白屏**：3.21.0 插入 `loadStatus` 调用时用了重复锚点（`void load()` 在 TaskDetail 与 Panel 各有一处），结果落进了 TaskDetail，而函数只在 Panel 定义 → `ReferenceError: loadStatus is not defined`。已移回 Panel，并放在定义之后（避免依赖数组的 TDZ）。
- **渲染错误边界**：面板任何渲染异常不再白屏，改为显示错误文本并写 `client.log`（`render-crash`）。
- 渲染冒烟补 `TaskDetail` 用例（16 个），这次就是它抓到的。

## 3.21.1

- **提交权对智能体开放**：新增 `workspace_status`（看未提交改动）与 `workspace_commit`（提交，可带 message）两个工具——人与智能体**同等权限**，不再只有面板能提交。
- `commitWorkspace` 回执带上短哈希（`已提交 a1b2c3d`），面板与工具回执都能直接看到。
- 工具注册日志改为动态计数（`已注册 20 个工具`），以后加工具不会再写错数字。
- `spec/00` §6.2、`spec/40` 命令表同步：外部编辑不自动入库，提交时机由**人或智能体**决定。

## 3.21.0

- **外部修改可感知、可一键提交**：外部编辑器（GIMP/PS/…）保存会**原地覆盖**工作区里的 PNG，文件因此变成 git modified。面板顶部现在会提示「外部修改 N 个文件」+「提交」按钮；不再需要等到别的动作顺带提交。
- 新增路由：`op=status`（`git status --porcelain`）、`op=commit`（`git add -A` + 提交）。
- **编辑器预置列表**：`op=editors` 自动探测 GIMP / Krita / Photoshop / 画图；设置弹窗里点名字即可填入路径，不用手打。
- 设计取舍（写进 spec）：外部编辑**不自动入库**，由人点提交——避免半成品进历史；评审可以基于"当前文件"，提交时机由人决定。

## 3.20.0

- **外部图像编辑器**：面板右上角「设置」可填编辑器 exe 路径 + 参数模板（`{file}` 占位），配置存进插件 config。
- 三处可直接打开：**输入段**的「用编辑器打开 / 在文件夹中」、**图层栈**每行的「编辑」。
- 新增路由：`op=editor`（读写配置）、`op=osopen`（mode = editor / folder / default）。
- 安全：`osopen` 只允许**工作区 / 素材库 / 数据目录**内的路径，越权返回 403；未配置编辑器时给出明确提示而不是静默失败。

## 3.19.7

- **面板里的合成预览也改用主题底色**（`bg-base` + 0.5px 描边），不再铺棋盘：与面板/宿主一致，深色主题下不会出现一块浅色棋盘。
- 棋盘只保留在两处：**大图查看**（可切）+ **图层栈缩略图**——那才是判断透明度的地方。

## 3.19.6

- 大图默认背景改为**主题底色**（读 `bg-base` token），不再写死白色：浅色主题下是浅底、深色主题下是深底，和宿主一致。
- 背景选项顺序：**主题（默认）/ 棋盘 / 白 / 黑 / 检漏**；已有选择仍按 `localStorage` 记忆。

## 3.19.5

- **修复「检漏」失效**：`reviewMagenta` token 在 3.19.3 修棋盘格时被误删（按行号插入的副作用），点「检漏」时 `background` 成了 `undefined`，看起来像没反应。已补回，并在渲染冒烟里加了门禁——三个固定背景色缺任何一个直接 fail。
- **大图默认背景改为白色**（美观优先）；棋盘 / 黑 / 检漏仍可一键切换，选择记在 `localStorage`。

## 3.19.4

- **评审显示"谁写的"**：智能体代写的结论在面板里标"待复核（智能体代写）"，人点保存后变成"人已复核"（`task_review` 记 `decidedBy: 'agent'`，面板路由记 `'user'`）。
- 明确边界（`spec/00` §6.1）：**这些工具只做问题定位，不是门禁**——智能体可以自己跑完整条链，复核是后置的，不会因为"没人看过"而阻塞。

## 3.19.3

- **修复棋盘格看不见**：格子色原来用 `bg-layer-1/2/3`，而**浅色主题下这三个 token 都是白色**，于是棋盘 = 白底。改用 `color-mix(in srgb, label-primary 8%, bg-base)` 派生一个不透明中性色——浅色主题得到白/浅灰格，深色主题得到深灰/更深格，且不会透出遮罩。
- 这一条同时修好了合成图、图层缩略图、大图查看三处的棋盘背景。

## 3.19.2

- **大图查看支持背景切换**：棋盘 / 白 / 黑 / **检漏（品红）**，选择记在 `localStorage`，下次沿用。
  - 棋盘：判断"哪里是透明"（行业标准）
  - 白 / 黑：判断深色 / 浅色素材的细节有没有丢
  - 检漏：品红是最刺眼的"漏色"底，发丝、边缘漏出来的地方一眼可见
- 底部条改为常驻：标题 · 透明度标注 · 四个背景按钮。
- 与人的分工写清（spec）：**机器报"多少"（含透明 x%），人判"哪里/对不对"**——百分比替代不了人眼对区域的判断。

## 3.19.1

- **大图里一眼看出透明**：Lightbox 现在把 16px 双色棋盘格垫在图片下面，并在底部标注这张图有没有 alpha——`refs/… · 不透明` / `layer_01 · 含透明 85%`（缩到 256 宽采样，够快也够准）。
- 棋盘格对比度提高（`bg-layer-3` / `bg-layer-1`，16px；缩略图 10px），透明区域不再"看起来像白底"。
- 说明：**参考图的白底是图片内容本身**，插件不改图；要透明底得走拆层/抠图，不是查看器的职责。

## 3.19.0

- **新增大图查看（Lightbox）**：点击参考图、图层缩略图、导出 PNG、合成预览画布 → 全屏等比查看；点任意处 / Esc 关闭。合成画布点击时用 `canvas.toDataURL()` 取当前可见层的合成结果。
- `Thumb` 新增 `onZoom`：给了就变成可点放大（`cursor: zoom-in` + title 提示），没给保持原样。
- 门禁调整：原生 `img` 允许两处（`Thumb` 与 `Lightbox`）；渲染冒烟扩到 **15 个用例**。
- 透明度说明（写入 spec）：拆层产物是真 RGBA——`layer_00` 是设计上不透明的底板，其余层大面积全透明（实测 sr-0005：85.6% / 39.5% / 82.2%）。

## 3.16.2

- **滚动条主题化**：Windows 默认的 overlay 滚动条会自动隐藏，长内容看起来"没有滚动条"。现在按宿主 token 做：`--dsh-scrollbar-width`（6px）、`--dsh-scrollbar-thumb`、`-thumb-hover`、`-thumb-border`（2px 透明边框做内缩）。
- 两套并存互为兜底：内联标准属性（`scrollbarWidth: thin` + `scrollbarColor`）+ 注入的 `.dshls-scroll::-webkit-scrollbar` 规则（圆角 thumb、hover 加深）。
- 所有滚动容器加 `dshls-scroll`：面板主体、图层抽屉列表、弹窗 body、选图网格、下拉浮层、备注 textarea。
- `spec/41` 新增 §7.2 滚动条（含 token 与"别用系统 overlay"的原因）。

## 3.16.1

- **补上阴影：改用"阴影取代边框"的宿主做法**。宿主的卡片/浮层是 `border: 0` + `box-shadow: var(--dsw-elevation-*)`，那圈 0.5px 描边是阴影的第一段（`elevation-stroke`），颜色由局部变量 `--dsw-elevation-stroke-color` 控制。
- 任务卡：`border` → `elevation('panel', border-l2)`；图层抽屉：→ `elevation('panel', border-l3)`；弹窗面板与下拉浮层：→ `elevation('prominent', l3 / l2)`。
- 结果：卡片从"纯描边的平面块"变成"带一圈环 + 极淡投影的浮起面"，层次与宿主一致。
- `spec/41` §5 改写为"阴影取代边框"，含档位分工（panel / prominent / soft）与禁止手写 rgba 的说明。

## 3.16.0

- **焦点环只在键盘输入时出现**（B 方案）：新增输入模态追踪（Tab → `keyboard`，pointerdown/mousedown → `pointer`），`Btn` / `Select` / `Field` 只在键盘聚焦时画 2px 环；鼠标点进来不再冒蓝框。
- 指针聚焦的替代反馈：按钮靠 hover 底色，输入框把描边加深到 `border-l3`（仍有"我在输入"的提示）。
- 与宿主的差异是刻意的：宿主在指针模态下仍给可编辑控件（`:read-write`）画环，我们选择更安静；已写入 `spec/45-controls.md` §3.2.1，避免以后被当成 bug 改回去。

## 3.15.1

- **任务卡换成宿主"列表行卡片"规格**（参照设置页的模型/提供商行 `.rowCard`）：填充 `settings-card-fill`（= `bg-layer-2`）、描边 `settings-card-stroke`（= `border-l4`）0.5px、圆角 `radius-lg`（16）、内边距 `12 14`。
- 面板主体留白加大：`12px 12px 20px` → **`14px 14px 24px`**，卡片不再贴面板边缘。
- `spec/41` 补充两类卡片（`.card` / `.rowCard`）的实测规格。

## 3.15.0

- **控件统一到自建组件**：新增 `Thumb`（缩略图取图 + 棋盘格占位），图层行与选图格子不再各写一套 `img`；现在 `client.js` 里原生控件只剩"组件内部那一个"。
- 门禁收紧：原生 `button` ≤ 2（`Btn` / `Select` 触发器）、`input/select/textarea` = 0、`img` = 1（`Thumb` 内部）、`canvas` ≤ 1（合成图渲染）。
- 渲染冒烟扩到 **13 个用例**（含 `Thumb` 空态/有图、`Select` 开合）。
- `spec/45-controls.md` 新增 §3.5：组件清单 + 自绘边界——**外观 100% 自绘，元素保留原生语义**；明确不把 input 换成 `contenteditable`（输入法、撤销、粘贴、无障碍都依赖原生）。

## 3.14.0

- **下拉改成自建 listbox**：原生 `<select>` 的展开列表由系统绘制（Windows 蓝底白字，CSS 进不去）。新增 `Select` 组件——触发按钮是字段外观，展开层 `bg-elevated + radius-md + elevation-prominent`，选项 28px 高、hover 用 `interactive-bg-hover`、选中项右侧打勾 + 500 字重、支持 Enter/Space/↓ 打开、Esc 与点外关闭。三处下拉（最近工作区 / 流程模板 / 选择图片）全部替换。
- 门禁调整：原生 `button` 允许两处（`Btn` 内部、`Select` 触发按钮）；新增"必须存在 `Select` 组件"。
- 新增**有效高度实测**：`Field` 带 `data-ls-field`，面板挂载时用 `getBoundingClientRect()` 量一次并写进 `client.log` 的 `field-h`，用于核对 `calc()` 是否真的生效（而不是只看样式表）。
- `spec/45-controls.md` §3.3 改写为自建 listbox 规格。

## 3.13.3

- **字号档改为读主题 token**：`fontXs/Sm/Md/Lg/Title/Xl` → `--dsw-font-xxxs-11 / xxs-12 / xs-13 / s-14 / m-18 / l-20`，主题改字号时面板自动跟随；根字号也从写死的 13 改为 `xs-13` token。
- **控件高度由字号派生**：`calc(<字号> × 比例)`——按钮 2.15、mini 1.82、图标 1.85、输入 2.31。字体变大时控件同比变大，比例不变（不再出现"字变大、按钮没变"的错位）。
- 弹窗标题落到 `l-20`（20px，宿主设置面板标题同级），分区标题 `m-18`（16px）。
- `spec/41` §7 换成「字号档 → token」与「控件高度 → 派生公式」两张表。

## 3.13.2

- **字体族改用宿主 token**：`root` 用 `var(--dsw-font-family, …)`，编号/层名/路径用 `var(--ds-font-family-code, …)`。此前是自拼的 `system-ui,"Microsoft YaHei"`，与宿主的 `-apple-system → Segoe UI → PingFang SC → Microsoft YaHei` 栈不完全一致（中文回退顺序不同）。
- **输入框加高**：26 → **30px**，内边距 `0 10`，高/字比 2.31（宿主表单输入 32/14 = 2.29），文字不再显得贴边。
- 等宽样式从 `ui-monospace,monospace` 换成宿主代码字体栈（SF Mono / JetBrains Mono / Fira Code / Consolas）。
- `spec/41` 增加 §7.1 字体族来源；`spec/45` 输入框规格同步为 30px。

## 3.13.1

- **弹窗 body 补上内边距**：`0 20 16` → `12px 20px 20px`；头部下边距 10 → 8，标题与内容不再贴在一起。
- **按钮高/字比对齐宿主**：宿主可点控件最常见 `28px / 13px = 2.15`（统计 73 个样本，28px 出现 21 次），我们原来是 `26 / 13 = 2.0` 偏瘦。改为 **28px + `padding 0 12`**；mini 20/11=1.82 与宿主的紧凑款一致，保持不变。
- 清掉 `S.btn / S.btnPrimary / S.mini` 里的 padding——尺寸只归组件，站点样式不再挤压高度。
- `spec/41` / `spec/45` 的控件尺寸表同步。

## 3.13.0

- **面板排版与间距成体系**：新增排版档（`fontXs/Sm/Md/Lg/Xl`、400/500/600、行高 1.55/1.35）与间距档（2/4/6/8/12/16），并新增 `emphasis`（强调数值）与 `code`（等宽路径）两个语义样式。
- 主体 `body` 补上下内边距（`12px 12px 20px`）并改为 `flex column + gap 8`；任务卡去掉 `marginBottom`（最后一张不再多出空白）。
- 阶段行改为 `9px 0` 呼吸、去掉每行分隔线（只保留 detail 顶部一条 0.5px）；阶段名 48px 宽、12/500/tertiary。
- 头部/工具条内边距统一到 10/8px；空态居中留白 24px。
- 全量清理硬编码字号：`fontSize: <数字>` 从 18 处降到 **0 处**。
- `spec/41-visual-tokens.md` 增加 §7 排版与间距档位、面板布局取值表。

## 3.12.3

- **修复输入框焦点环画重**：此前聚焦时同时改边框色 + 画 2px outline，视觉上成了"双框"；且用 `--dsw-focus-ring-color` 兜底（指针模态下该变量是 `transparent`，等于没有环，浏览器再叠一层默认蓝框）。
- 按宿主 `theme/src/styles/focus.css` 落地：基础态显式 `outline: none`，聚焦态 `outline: <2px> solid state-business-primary` + `outlineOffset: 1px`，**聚焦不再改边框色**。
- 渲染冒烟新增断言：`Btn` / `Field` 基础态必须是 `outline: none`。
- `spec/45-controls.md` 增加 §3.2.1 焦点环规则（含宿主原始 CSS 与"不要用 focus-ring-color 兜底"的原因）。

## 3.12.2

- **修复弹窗全透明**：`makeStyles()` 只把 34 个 token 里的 **14 个**挂到 `S` 上，`S.mask / S.layer2 / S.radiusPanel / S.elevationProminent` 全是 `undefined` → 遮罩与面板底色透明。改为 `...TOKENS` 整体展开。
- 同一原因导致**按钮 hover/pressed/selected/focus、输入框焦点环、发丝线宽度一直静默失效**（`S.hover / S.borderWidth / S.focus` 也是 undefined），这次一并恢复。
- `tools/render-probe.cjs` 新增门禁：`TOKENS` 必须整体暴露，缺任意一项直接 fail。
- 两个探针从 `tmp/` 收进仓库 `tools/`（`client-probe.cjs`、`render-probe.cjs`），文档路径同步。

## 3.12.1

- **修复打开选图弹窗即白屏**：3.12.0 重构时把 `pathRow / listHead / grid` 三个变量定义一并删掉，但下面仍在引用 → 渲染期 `ReferenceError`，整个面板空白。变量已补回。
- 新增 **渲染冒烟 `tmp/render_probe.cjs`**：用假 React 真调用 `Btn / Field / Icon / Modal / ResourcePicker / Panel`，抓渲染期异常。此前 `client_probe` 只验证"能加载、能注册"，漏掉了这一类白屏级错误。
- `spec/50-verification.md` 明确两个探针的分工不可互相替代；发布门禁加入渲染冒烟项。
- 为了冒烟，插件导出新增 `__internals`（仅测试用，不参与运行时）。

## 3.12.0

- 新增 **`Modal` 组件**，弹窗按宿主 `SettingsRoot` 实测规格重做：遮罩 `bg-mask-1`、面板 `radius-panel 28 + bg-layer-2 + elevation-prominent`（阴影自带 0.5px 描边环，不再单独写 border）、头部标题 18/600 + 24×24 图标关闭、底部右对齐按钮、支持 Esc 与点遮罩关闭。
- 选图弹窗改用 `Modal`：删掉自写的 fixed 遮罩 + 卡片（此前遮罩比宿主重、圆角与底色也各写各的）。
- 新增 `Icon`（close / folder / image 三个 16px 线性图标），关闭按钮从文字改图标，与宿主一致。
- 门禁不变，`spec/45-controls.md` 增加 §3.4 弹窗规格与"禁止自己拼遮罩"的约定。

## 3.11.0

- **实测宿主视觉规范**（扫 207 个 CSS 文件、按出现频次取证），落成 `spec/41-visual-tokens.md`：
  - 边框 **0.5px 发丝线**（259 次 vs 1px 仅 13 次）
  - 圆角 `sm 8 / md 12 / lg 16`、卡片标配 `radius-lg + bg-layer-1 + 0.5px border-l2`
  - 字重 **500（150 次）** 为 UI 默认、400 正文、600 标题；字号 12/13/14 三档为主
  - 间距 8/6/4/12/2/10；内边距 `0 8`、`0 6`、`10px 12px`
  - 阴影用 `elevation-panel / prominent`（自带 0.5px 描边环），不再手写 rgba
- 面板改造：24 处边框 1px → 0.5px；3 处手写阴影 → elevation token；`Btn` 字重 500、`Field` 字重 400；弹窗圆角升到 `radius-lg`。
- `theme-lint` 新增两条：禁止 `1px solid`、禁止手写 `0 Npx` 阴影。

## 3.10.1

- **下拉框补上箭头**：`Field` 的 select 现在与宿主一致——`appearance: none` + 宿主同款 12px chevron（data URI 背景图、`padding-right: 28`、`right 10px center`）。此前 `appearance: none` 把系统箭头去掉了却没有补，等于"无箭头下拉"。
- 明确覆盖边界：盒子与箭头自绘，**展开列表仍是系统控件**（DSH 自己也是原生 `<select>`），已写入 `spec/45-controls.md` §3.3；要样式化列表需换成自建 listbox（`pm/BACKLOG.md` B-12）。
- 主题例外补一条：data URI 里的 SVG 解析不到 CSS 变量，箭头描边沿用宿主 caption gray `#81858C`。

## 3.10.0

- **修复选图弹窗错位**：`Btn` 的基础高度 26px 把 76px 的图片压住，内容溢出格子、文件名互相重叠；新增 `bare` 变体（`height: auto`、无内边距/边框），格子改成 76px 图 + 单行省略号文件名 + `min-width: 0`。
- 网格从 `minmax(112px)` 调到 `minmax(132px)`、`align-items: start`，格子等高不再被拉变形。
- 新增 **`Field` 组件**（input / select / textarea 统一）：高 26、内边距 `0 8`、圆角 `radius-sm`、描边默认 `border-l2` → hover `border-l3` → focus `accent` + 焦点环。
- 7 处散装 `{ ...S.input }` 全部改成 `Field`；评审备注从 `<input>` 改成 `textarea`。
- 尺寸归属明确：**组件管高度/内边距/字号/圆角/描边，站点 `style` 只允许布局**（flex/width/margin）。
- 门禁新增：裸 `input`/`select` 必须为 0 处，且必须存在 `Field` 组件。

## 3.9.1

- 修正 `task_create` 的工具描述：阶段由模板决定，不再是"固定五段"。

## 3.9.0

- **控件交互态**：新增统一 `Btn` 组件，用 React 状态机实现 hover / pressed / focus / selected / disabled（内联样式写不了伪类）。
- 视觉值照抄宿主：hover=`interactive-bg-hover`（6%/8%）、pressed=`interactive-bg-active`（10%/14%）、selected=`button-ghost-active-fill/-border`、focus=2px outline + offset 1、disabled=`opacity .5`。
- 24 处裸 `button` 全部改用 `Btn`；任务标题行从 `div+onClick` 改为 `Btn`（可 Tab 聚焦、Enter/Space 触发）。
- 补三个选中态：任务展开（卡片描边高亮）、图层抽屉按钮、资源弹窗图片格。
- 删除用 `filter: brightness()` 冒充 hover 的旧补丁（深色主题下会糊）。
- 新增 `spec/45-controls.md`：状态表、尺寸表（26/20/24px）、自适应宽度规则。
- 门禁：`theme-lint` 现在要求裸 `button` 恰好 1 处（Btn 内部）且必须存在 `Btn` 组件；顺带修掉了"全局替换把 Btn 自身也换成 Btn"造成的无限递归。

## 3.8.0

- **主题 token 化**：面板颜色全部改走宿主 `--dsw-alias-*` token（`bg-base` / `bg-layer-1..3` / `label-*` / `border-l1..3` / `button-primary-fill` / `state-*` / `bg-overlay`），圆角走 `--dsw-radius-xs/sm/md`。
- **删除自建深浅两套调色板与 `detectMode`**：深浅主题由宿主 token 自动切换，不再靠读 `document.body` 亮度猜（此前"半套 token + 半套硬编码"曾导致深字压深底）。
- 新增 `spec/40-theme.md`：颜色白名单、控件规格（按钮 24–26px / 小按钮 20px / 徽章 18px）、例外清单（阴影、磨砂色调层、药丸圆角）。
- 新增 `tools/theme-lint.mjs`：`TOKENS` 块外的颜色字面量、非白名单圆角、`PALETTES/detectMode/useMode` 回归一律 exit 1；已加入发布门禁。

## 3.7.0

- **流程模板化**：`lib/templates.js` 内置 `direct@1`（直接拆成品图）与 `gen-layers@1`（参考图 → 目标图 → 分层）；任务记 `templateId@version`，旧任务按原模板解释。
- 新增 **阶段类型注册表** `lib/stages.js`：每种阶段声明 `requires / produces / commands`，加能力不再改核心分支。
- **schemaVersion 1 → 2** 与迁移：`lib/migrations.js` 补 `templateId/templateVersion`，幂等、只前向、读到更新版本直接拒绝；`writeManifest` 写入前强制补全迁移（修掉"版本号到了但任务缺字段"的半迁移状态）。
- `task_create` 新增 `template` 参数；面板新建任务可下拉选模板。
- `op=templates` 返回可用模板；面板任务详情按模板动态渲染阶段（未知阶段先给通用状态行）。
- `gen-layers` 的 `generate` 段目前只有占位（`task_generate` 未实现，见 `pm/BACKLOG.md` B-10）。

## 3.6.0

- **引擎内聚**：`qwen_layers.py` / `export.py` / `dl.py` 从仓库外搬进 `engines/qwen-comfyui/`，插件不再依赖 `<tool>` 这个外部路径；`engineDir` 可覆盖。
- 新增 **`layers_doctor`**：8 项分层自检（Python+Pillow / 引擎脚本 / ComfyUI / 三个模型文件 / 工作区根 / 数据目录 / git+lfs / 磁盘余量），结论 `ready` / `degraded` / `missing`。
- 新增 **`layers_setup`**：`plan` 只打印动作（含模型体积、目标路径、来源），`apply` 才执行；改全局 git 配置与下载权重分别要 `confirm` / `allowDownload`。
- 面板顶部加环境徽章（就绪/降级/缺失）+「自检」按钮，悬停看未通过项。
- 自举留痕：`<dataDir>/provision.json`；规格见 `spec/60-engines.md`。

## 3.5.1

- 修复资源选择弹窗配色：`makeStyles` 未暴露调色板字段，导致弹窗背景 / 边框 / 输入框全透明。
- 修复弹窗缩略图空白：`op=image` 白名单不认面板临时选定的目录，改为"用户列过的目录即放行"。
- 最近参考图所在目录同样放行，历史来源（`original` 字段）也纳入收集。

## 3.5.0

- 新增**自建资源选择弹窗**：选目录 → 网格预览 → 点选确认；支持直接粘路径、从"最近用过的参考图"复用。
- 新增 `op=ls`（列目录图片）、`op=recent`（最近参考图去重）、`op=adopt`（接管已有目录）。
- 「换图」与「新建任务」共用同一个弹窗。

## 3.4.0

- 面板可**新建任务**（标题 + 参考图路径 / 选目录挑图），入口不再只属于智能体。
- 参考图**版本化**：每次登记写 `refs/<task>@v<N>.<ext>`，永不覆盖，记录 `previousSha256`，自动提交。
- 每段加「交给智能体」：复制一句带工作区 / 任务 / 参数的结构化指令（交互通道 C1）。

## 3.3.2

- 面板正文槽双 key 注册（`definition.id` 与 `tab.kind`），修复"这类内容还没有可用的查看方式"。
- 新增渲染打点 `pane-render`，可确认宿主是否把正文交给插件。

## 3.3.0

- 面板重写为**任务视图**：任务列表 + 五段卡片 + 产物内联预览。
- Host 路由改为按会话解析工作区：`op=workspace` / `op=task` / `op=review` / `op=export`。
- 修复 client 模块括号不配对导致整个 Client 模块被丢弃、页签入口消失；新增离线探针 `tmp/client_probe.cjs`。

## 3.1.0

- 新增任务级命令：`task_run` / `task_review` / `task_export`，产物落 `tasks/<task>/…` 并逐步提交。
- 新增 `workspace_adopt`：接管已有目录（只登记，不搬文件）。

## 3.0.0

- 引入**工作区模型**：目录即工作区、会话指针、全局登记册、固定五段模板。
- 工作区自动 `git init` + LFS 规则（png/psd 等）+ 关键动作自动提交。
- 原子命令：`workspace_create` / `open` / `current` / `list`，`task_create` / `list` / `get`。
- 修复 `exec.agent.sessionId` 不存在的问题（`Agent.id` 才是 SessionId）。

## 2.0.0–2.2.1

- 面板接入右侧栏（`sidebarRightTabs` + `sidebar.right.pane.tab`）。
- 图层栈：眼睛开关、solo、合成预览、跟随主题的双调色板。
- 用合成图自做磨砂底（不依赖 `backdrop-filter`）。

## 1.0.0

- 本地 `Qwen-Image-Layered`（GGUF Q4_K_M）拆层引擎与 CLI：`qwen_layers.py` / `export.py`。
- 导出 PNG 图层、图集、单通道遮罩、预览与溯源清单。
