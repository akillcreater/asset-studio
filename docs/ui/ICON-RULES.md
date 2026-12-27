# 图标规约（B-93）

适用范围：资产工作台及资产库相关 UI 的**语义图标**。Logo、缩略图、图表、插画、Spinner 等专用图形可以走各自的 SVG/图像组件，不按本表尺寸约束。
所有 UI 语义图标统一走 `controls.js` 的 `Icon`，不新增第二套图标实现。

## 1. 图形来源

- `Icon` 输出内联 SVG：`viewBox="0 0 16 16"`、`fill="none"`、`stroke="currentColor"`、圆头线帽/圆角连接。
- 不用 emoji、PNG、icon font、文字箭头（`▾ › ← → ⚠ ✓ ✗`）充当 UI 图标。
- 文案里作为句子的 `→` / `←` 可以保留（如「打开任务 →」）；承担**控件/状态含义**的符号必须用 `Icon`。
- 默认色是 `currentColor`：图标自动继承所在文本/按钮角色颜色；只有状态图标可显式用 `S.ok / S.warn / S.danger`。
- 图标是装饰时 `aria-hidden="true"`；图标按钮的 `aria-label` 由按钮/入口提供。

## 2. 尺寸档（`S.icon.*`）

| token | px | 搭配文本 / 场景 |
|---|---:|---|
| `S.icon.xs` | 12 | `micro`(11) / `hint`(12)；微型状态、行内小标记 |
| `S.icon.sm` | 14 | `body`(13) / `label` / `cardTitle`；按钮、tab、入口 ← **默认** |
| `S.icon.md` | 16 | `pageTitle`(16)、默认动作按钮、弹窗关闭 |
| `S.icon.lg` | 20 | 空态 / 区块级独立图标，确有需要才用 |

硬规则：

- 视觉尺寸保持为同行字号约 **0.9–1.25 倍**，图标高度不超过文字行高。
- 禁止再写 13 / 15 这种游离尺寸，也不能用 `transform: scale()` 放大/缩小。
- 新代码必须传 `S.icon.xs|sm|md|lg`，不传裸数字。
- `strokeWidth` 由 `Icon` 根据尺寸自动取（12→2 / 14→1.8 / 16→1.7 / 20→1.5），调用方不再逐处覆盖。

## 3. 与文字 / 控件的关系

- 行内文字+图标统一 `gap: 4px`，父级 `align-items: center` 做盒内光学居中；不写 `marginTop:-1px` 微调。
- 图标不改变行高：icon 的盒高 ≤ 同行文本 role 的 line-height。
- 图标按钮的视觉图形可 14/16，但**可点击区域至少 24×24**（用 `controlHIcon` 等既有控件高度约束）；不能只留图形本身。
- 文本按钮内图标默认 `sm`（14）；独立 icon button 可 `sm` 或 `md`；同一按钮内不混尺寸。
- 同一行的图标保持同一线宽/画风；不混实心和描边（特殊品牌图形除外）。

## 4. 命名

- 规范名为方向明确的 kebab-case：`chevron-down / chevron-right / chevron-up / chevron-left / arrow-left / search / warning / info / more / check-square`。
- 旧的 `down / right / up / left / chevron / close / check` 等名字保留为兼容别名；新代码优先规范名。
- 新图标先补进 `Icon.paths` 和本表，不在 view 里临时塞 `<svg>`。

## 5. 当前落地（5.41.39，B-93）

- `Icon`：默认 `currentColor`；按 `S.icon.*` 选尺寸，按尺寸自动 stroke；新增 `chevron-down/right/up/left`、`arrow-left`、`search`、`warning`、`info`、`more`、`check-square`。
- 全客户端现有 `h(Icon…)` 调用已从 12/13/14/15 裸值统一到 `S.icon.xs/sm/md`，移除了 `strokeWidth` 的逐处覆盖。
- B-91 角色控件不再用字形：`DisclosureButton` 的 `▾` → `Icon chevron-down`；`EntryLink` 的 `›` → `Icon chevron-right`。
- 其它页面里的 `⚠ / ✓ / ✗ / ←` 文案暂未批量换，后续逐页迁移；新增 UI 不再使用字形图标。
