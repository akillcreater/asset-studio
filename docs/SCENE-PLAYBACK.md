# 导演台预览播放：预载、时间驱动与诊断（B-114 / 5.41.93）

## 现象与原因

- `SceneTaskView` 原播放用 `setInterval` 每 tick 只 `frame+1`，按定时器而非经过时间推进；主线程被图片解码/绘制占用时播放会变慢/卡顿。
- `stageDraws` 只对**当前帧**发 `new Image()`。播放进入新的 clip / sprite 帧 / video frame 范围时才请求对应图片；若解码未完成，当前帧 `clearRect` 后跳过该 draw，等 `onload` 才重绘。首次播放到该时间段时会有素材空白/迟到。
- 图片失败只设 `entry.error`，没有诊断信息暴露给用户。

## 5.41.93 的修法

1. **提取 `client/src/views/scene-playback.js`**（`collectStageDraws` / `actorStateFrame` / `collectPlaybackPreload`）。原 stageDraws 计算逻辑抽成纯函数，当前帧绘制与预载共用同一套源帧计算（包括 sprite 源帧、videoFrames、actor mouth）。
2. **1.25s lookahead 预载**：`playbackLookaheadFrames(fps)=min(90,max(12,ceil(fps*1.25)))`（24fps=30 帧，30fps=38 帧）；`collectPlaybackPreload` 从当前帧向前收集去重 sources；在每帧起始时先 `ensurePlaybackImage` 建 `Image`（共享 imageCache）。
3. **时间驱动 rAF + 素材门控**：`playbackTargetFrame` 按 elapsed 取目标帧（慢时跳帧，不拖慢时钟）；目标帧所需 sources 若仍有 pending 的，不推进、rAF 继续等到 `onload` 触发 `imageTick`；`entry.error` 不无限等待（推进并计入诊断失败）。时钟用 `createPlaybackMonitor` 记录实测 fps / 跳帧数 / 等待毫秒。
4. **诊断行**：大窗 `data-probe="scene-big-diagnostics"`、主舞台 `data-probe="scene-playback-diagnostics"` 常显一行：
   - `播放中/暂停`、`实测 x / fps fps`
   - `本帧素材 loaded/total`、`未就绪 N（clipId…）`、`失败 N（…）`
   - `预载队列 N`、`缓存 N 已载 / N 失败 / 平均 x ms`
   - `跳帧 N`、`等待素材 N ms`（播放中停顿超过约 3 帧阈值）
5. **`ensurePlaybackImage(cache,src,onReady)`**：共享缓存 entry 带 `loaded/error/requestedAt/loadedAt/failedAt`；重复 src 只创建一次 Image。

## 测试

`tests/scene-playback.test.mjs`（7 用例）：

- `collectStageDraws`：clip 起止边界、可见/opacity、2.5D 判定、sprite 源帧循环/单次、videoFrames 逐帧源。
- `actorStateFrame` / actor mouth patch 源帧与坐标。
- 预载 1.25s 窗口：提前包含未来的 clip、去重、不包含过去素材。
- `playbackTargetFrame`：按 elapsed 精确取帧、deadline 截断；`createPlaybackMonitor`：实测 fps、跳帧/最大跳帧、停顿。
- `ensurePlaybackImage`：共享 cache、onload/onerror 重绘回调。
- `summarizePlayback`：诊断文本与等待素材状态。
- `SceneTaskView` 接线 source guard（rAF、门控、preload、两个 data-probe）。

可见诊断行由真实 UI（CUA）在打开大窗预览/播放时直接读；自动验证不依赖真实墙钟。

## 5.41.94 热修：暂停恢复的声床 seek

- 现象：从中间暂停 → 再播放，画面正常/诊断也是 6/6，但两条音轨错位（像声音花屏/重播）。DevTools 实测：t-023 在 f468（19.50s）暂停时 as-0180 配音 `currentTime=19522ms`，as-0179 声床只有 `132ms`；该声床 `<audio>` 的 `duration=34.112`、`seekable=[0,0]`，所以 `el.currentTime=19.5` 被夹到0，重播从头开始。它在首次加载时还出现 `duration=Infinity`（但播放到尾部可以走到33s）。新 `new Audio` / `audio.load()` 后恢复 `duration=34.125 / seekable=[0,34.125] / currentTime=12.5` 正常；服务端 Range 206/文件 ffprobe 均正常。
- 修：`audioSeekableAt` + 暂停（paused）时若目标不在 seekable 范围，`el.load()` 重载并在 `loadedmetadata` 后重试（最多2次，成功清理；仍失败退回直接 play）；`currentTime` 只在 seekable 覆盖时写（`end=Infinity` 经 console 验证 currentTime=12.5 生效，按覆盖处理）；effect 依赖 `imageTick` 以响应 metadata 回调。
- 回归：UNIT279/112；自动测试含 `audioSeekableAt` 的 bad[0,0]/good[0,34.125]/0秒/端点/NaN 判断；CUA 需按 5.41.94 重新加载 t-023 复测暂停恢复。
