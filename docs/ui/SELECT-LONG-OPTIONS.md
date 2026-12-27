# Select 长选项规范（B-103）

`Select` 默认是短枚举下拉（全部/已交付、类型等）：弹层与触发区同宽，紧凑 28px 选项。
**当 option 带 `description`（工作区名 + 路径等长内容）时，按长文本模式渲染。**
`Select` 属于字段类控件：触发区必须保留 `S.line2` 边框 / `S.card` / `S.fieldH`，不套 `Btn quiet` 的无框规则（见 FIELD-STYLE.md）。

## 选项内容

- `option.label`：主文本（工作区名），一行省略。
- `option.description`：次文本（完整路径），`S.type.hint`/muted，第二行省略。
- 选项高度：无 description 保持 28px；有 description `height:auto / minHeight:28`，padding `5px 8px`。
- 工作区切换不拼 `工作区名 · 完整路径` 成一行，而是两行；同名/同前缀可通过名称 + 路径区分。
- 不要靠全局加宽所有 Select；只给长内容 Select 传 `popupMinWidth / popupMaxWidth`。

## 弹层宽度

- 短枚举：保持 `left:0; right:0`（与触发区同宽）和 `maxHeight:240`。
- 长选项：`popupMinWidth: 360`、`popupMaxWidth: 520`，弹层 `width:max-content`、`right:auto`、`left:0`；有 description 时 `maxHeight:360` 可滚动。
- 触发区可以仍保持紧凑（工作区切换 `maxWidth:220`）；宽的是弹层，不再被触发区锁死。
- 最大宽度限制防止长出视口；不要用全局 `max-content` 污染所有短下拉。

## Tooltip

- 使用现有主题化 `Tip`（role=tooltip），不用原生 title；`Tip` 新增 `style` / `childStyle` 供 Select 弹性布局，`focusable:false` 避免每个 option 变成额外 Tab 停靠点。
- option 的 tooltip text = `label + '\n' + description`（或显式 `option.title`）；hover/停留显示完整工作区名+路径（`whiteSpace:pre-wrap`）。
- **只有真实溢出（有行 `scrollWidth > clientWidth` 或 `scrollHeight > clientHeight`）才显示 tooltip**：`Tip overflowOnly` 量所有 `[data-tip-line]` 行，放得下就完全不弹；窗口 resize 会重新量。name 放得下但 path 被截断时仍显示完整 name+path。
- 触发区：有 current 时也用 `Tip overflowOnly` 显示完整 label/description；placeholder 无文本不弹空泡，未截断也不弹。
- 两次省略都有完整内容可获取：第二行 description 仍 `text-overflow:ellipsis`，Tip 能看全文；不要为了 tooltip 把整条长路径硬塞回一行。

## API

```js
options: [{ value, label, description?, title? }]
<Select popupMinWidth={360} popupMaxWidth={520} options={...} />
```

- `description` 可省略；`title` 可覆盖 tooltip 文本。
- Screen reader 的 option 文本含 label + description；option 仍 `role=option` / `aria-selected`。
- 工作区下拉（Panel）是首个试点：`{label:entry.name, description:entry.path}` + `popupMinWidth:360, popupMaxWidth:520`。
