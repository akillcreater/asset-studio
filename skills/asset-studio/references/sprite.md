# 精灵流（sprite）

适用于对**已有 sprite 资产**做检查、审阅、修改、确认、导出、交付的任务。  
来源专用生产（H3 动作、抠图、打包）用对应的 `character-sprite-h3` 等 skill；产出规范精灵包后，用 `asset_import_sprite` / `sprite_import` 入池，再建 sprite 任务。

面板：新建精灵任务的「用导入能力…」或资产库的「能力导入…」可选工作区已注册的 `sprite-import` 能力、填输入与 JSON 参数（先看 paramsHint），由能力脚本把 GIF / Aseprite / 精灵表等转成规范包；规范包仍可走「导入规范精灵包…」。注册能力用 `assets_capability register kind:"sprite-import"`。

## 启动

- 建任务：`task_create({deliverableKind:"sprite", spriteAssetId:"as-xxxx", title})`（必须先有 sprite 资产；不能用 referenceImage 代替）
- 第一读：`task_status({taskId})` 看 gates 与 nextAction；`task_get({taskId})`（card）看当前 spriteVersion/spec、pendingCount、changedFrameHistory 摘要
- 要完整阶段/帧历史才按需用 `task_get detail:"work"`；`task_history` 类细节用 `sprite_frame_history`

## 精灵读面（5.40.76）

- `sprite_get({taskId})` default overview：assetId/version/digest/spec，pending/changed/dirty/missing 计数与变化区间预览
- `sprite_get({taskId, detail:"list", kind:"ranges"})`：**连续变化帧区间** from/to/count；`kind:"frames"`：分页逐帧摘要（exists/dirty/sha/revisionCount/pendingState，offset/limit 1–50，默认12）
- `sprite_get({taskId, detail:"item", frameIndex})`：单帧 details（revisionCount/currentRevision/pendingState/dirty）+ 完整 history 入口
- 不逐帧枚举全部帧；先看变化区间，再读有疑问的单帧

## 精灵评审：`sprite_review`

```js
sprite_review({ taskId, frames?, cols?, tileWidth?, force? })
```

- 用 Pillow 生成 checker 底 contact sheet（≤12 采样）
- 默认采样 0 / 25% / 50% / 75% / 末帧 + 变化帧 + 待保存帧，去重排序
- tileWidth 默认原 canvas.w（1× 实尺寸，封顶960）；cols≤6；同 digest/采样/列/宽度缓存
- 返回 `sheetPath` + 结构事实：
  - uniqueFrameCount / changedFrameCount / pendingCount / missing / empty
  - alphaCoverage avg/min/max
  - bboxRanges（top/bottom/left/right）
  - loopSeam meanAbsDiff / changedPixelRatio（首尾）
- **必须 `read_image(sheetPath)` 才看见图**；facts 不是审美通过，也不自动 pass/fail。风格/动作连贯性要结合图、skill 或人判，阈值不要在这里硬编码

## 逐帧版本

- `sprite_frame_history({taskId, frameIndex})`：该帧全部 revision（sha、来源、是否当前）
- `sprite_frame_restore({taskId, frameIndex, frameRevision, expectedSpriteVersion})`：把历史帧恢复成**新 sprite version**（append-only，不覆盖旧版；旧确认失效，需重新确认）
- 逐帧编辑通常来自面板待保存工作副本；agent 应以 `sprite_get` 的 pending/dirty/changed 提示为准，先保存/处理待保存，再确认
- 版本变化/帧改动会使旧确认过期；按 `task_status.nextAction` 走

## 确认 / 导出 / 交付

1. 看完 `sprite_review` / 抽样帧，有依据后 `task_confirm({taskId, note})`：确认当前 sprite 版本并标资产 approved
2. `task_export({taskId})`：已有注册 sprite-export 能力时导出（规范包/atlas 等）；看返回产物与 nextAction
3. `task_deliver({taskId, note})`
4. 如果导出后改了帧或版本 → 旧确认/导出过期，重跑 `task_status` 并按 nextAction

## 硬规矩

- 不要用 `sprite_get` 的 facts 直接宣称“美术通过”；它只给结构证据
- 不改 canvas/fps/anchor 规格来“修”问题：`same-spec-content-only`，规格变了是另一个变体资产
- 不可用 `asset_import_sprite` 之外的随便 PNG 拼 sprite；规范包要 `manifest.json` + 同画布 RGBA PNG 帧
- 外部来源 skill（例如 character-sprite-h3）的验收阈值留在该 skill；插件只负责消费规范 sprite 资产
