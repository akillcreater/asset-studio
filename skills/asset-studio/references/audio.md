# 音频任务（deliverableKind = `audio`）· 轮次 + 多音频

**核心只有：音频任务 → 轮次 → 多音频。**  
没有 `line / take / gap / sentence` 字段；需要逐句多 take 的业务线，用 `name / label / group` 约定 + 自己注册的能力表达。

## 标准路线

1. `task_create({title, deliverableKind:"audio"})` — 建音频任务
2. 产出轮次：
   - `audio_import({taskId, items:[{path, name?, label?, group?, meta?, warnings?}]})`  
     把已有 wav 等音频**导入成一个轮次**（多项 = 多条音频，不自动 keep）
   - `audio_run({taskId, capability:"<已注册 audio-op>", params:{...}})`  
     调用智能体注册的 `audio-op`，产出一个轮次（可多条音频）。
     脚本 ABI：`<script> --out <目录> --params <json>`，stdout 最后一行  
     `{"ok":true,"outputs":[{"path":"a.wav","name":"s01-take1","label":"...","group":"s01","note":"..."}]}`
   - 两工具都可带可选 `context`（轮次说明，纯文本、不进 digest）：
     ```json
     {"title":"第 1 句 · 3 条候选","note":"长文本说明…","fields":[{"label":"台词","value":"…"}],
      "refs":[{"kind":"asset","assetId":"as-0012","version":1,"label":"参考声线"},
              {"kind":"audio","resultId":"sr-0001","index":0,"label":"上一版 take"}]}
     ```
     `refs` 只指向现有 audio asset 版本或已有轮次音频；不复制文件。`audio_import` 的 items 也可带 `note`。
3. `audio_get({taskId})` → 默认 outline；`detail:"round", resultId?` 看本轮多音频；`detail:"item", resultId?, index` 看单条  
   每条音频有 name/label/group、时长/采样率/声道、sha/exists、warnings（告警是事实，不是听感判决）
   - `detail:"round"` 返回解析后的 `context`（含 refs 的 abs/exists/时长）；UI 轮次头显示「能力详情」，上下文摘要+「查看上下文」长文本/参考音频弹窗
4. `task_keep({taskId, resultId, index, on?})` 选/取消最终保留的音频（`keeps` 只有一套）。  
   **未 keep 的候选不参与 digest；新增候选轮次也不会让旧确认过期；改 keep 才过期。**
5. `task_confirm({taskId, note})` → `task_export({taskId})` → `task_deliver({taskId, note})`
6. `task_export` 产出 `tasks/<t>/export/<sr-…>/`：kept 音频 bundle + `manifest.json`；每个导出音频自动登记为 **audio asset**（`assetType:audio`），可直接让导演台 `scene_apply add_clip` 使用。
7. 之后补写/修改一轮说明/参考音频：`audio_update_round({taskId, resultId, context})`（`{}` 清除）。只改 metadata，不改文件、keeps、digest 或旧确认。

## 能力注册（智能体自己注册，插件不内置 TTS）

- `assets_capability({action:"register", capability:"my-audio-op", kind:"audio-op", script:"scripts/my-audio-op.mjs", label:"…", paramsHint:{…}})`
- `audio_run` 只接受 `kind:"audio-op"`；`--out` 目录之外写文件会被拒绝。
- 音频生产管线（多入口 manifest，例如 `scripts/audio-pipeline/manifest.json`）登记为 `kind:"audio-pipeline"` — 仅工作区发现/说明，不走 `task_capability`，也不由 `audio_run` 自动执行。按 manifest/README 调脚本。
- `task_context` 的 capability 清单能看 `capabilityKind:"audio-op"` 与 `paramsHint`。

## 不要做

- 不要把音频任务当图层：不用 `task_run` / `task_capability` / `task_import` / `layer_get`。
- 不要伪造 `line/take/gap` 字段；它们属于你这条业务线的命名约定或能力参数。
- 不要假定 `task_export_to_dir` / `task_publish` 已支持音频（2A 只保证 `task_export` / `task_deliver`）。
- 不要在没有确认/试听依据时用数字自动证明“好听”；事实字段只做筛选提示。
