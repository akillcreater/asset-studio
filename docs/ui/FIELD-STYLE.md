# 字段类控件视觉规范（B-107）

适用范围：`Field`（input / textarea / 原生 select）与 `Select` 自定义下拉触发器。
**Field / Select 是输入/选择字段，不是动作按钮；按钮规则不套用到这里。**

## 与按钮的边界

| 类别 | 例子 | 默认外观 |
|---|---|---|
| 动作 `Btn` | 体检、设置、刷新、清空条件、批量选择 | quiet：无边框、透明底、次级文字色 |
| 主操作 `Btn primary` | 新建任务、确认归档、保存 | 实心主色 |
| 字段 `Field` / `Select` | 工作区下拉、关键词、类型/进度选择、表单输入 | **保留字段边界**：`S.borderWidth` + `S.line2`、`S.card` 底、`S.radiusSm` |
| 视图切换 `TabStrip` | 全部 / 未归档 / 已归档 | 无框 + 下划线（仅指示线） |
| 入口 `EntryLink` | 流程、资产库 | 无框、蓝色链接 + chevron |

不能用“动作 quiet 无框”推导出“字段也无框”。字段边框表示**可编辑 / 可选择的输入区域**、可点击范围与字段归属，是功能边界，不是装饰。

## 几何与颜色

- 单行 `Field` / `Select` 高度：`S.fieldH`（≈30px，不是按钮 24/28 档）；textarea 用 `height:auto`。
- 边框：`S.borderWidth` solid `S.line2`（默认 0.5px）；圆角 `S.radiusSm`；背景 `S.card`；文字 `S.text`。
- Field 单行 padding：`0 10px`；textarea `8px 10px`；字体 `S.fontMd` / `S.weightRegular`。
- Select 触发区：高 `S.fieldH`、`padding: 0 8px 0 10px`、右端 12px chevron；标签在字段外（`工作区：`），不把说明塞进输入框。
- 自定义 `Select` 触发器 DOM 是 `button`（为了键盘与 listbox aria），但视觉角色是字段：**不要给它套 `.dshas-btn--quiet` / 去边框**。

## 状态

- default：`S.line2` 边框，`S.card` 背景。
- hover：Field 边框 `S.line3`；Select hover 或展开(`open`) 边框 `S.line3`。
- focus / keyboard：`focusWidth` 的 `S.focusColor` 外环（Field 键盘聚焦 outlineOffset 1px；Select 同理），边框状态仍保留。
- open：Select 边框加深，listbox 弹出；`aria-haspopup="listbox"` + `aria-expanded`。
- 禁用：沿用控件 disabled 语义；不要让禁用态看起来像可编辑输入。

## 反例

- ❌ 把工作区 Select 的浅灰边框去掉，让它和「看片也做片-资产」文本融为一体。
- ❌ 因为字段用 `button` 实现自定义 Select，就把它归到 quiet Btn 并清掉 border/height。
- ❌ 给所有可点击元素统一“无线框”；按钮、字段、tab、入口是四种角色。
- ❌ 用按钮的 24px 高度压扁 Field/Select 的 `S.fieldH`。

## 检查

- [ ] 类型：是输入/选择字段 → `Field` / `Select`，保留 `S.line2` 边界与 `S.card` 背景，不用 Btn quiet。
- [ ] 同一表单里 Field / Select 的 height、border、radius、background、font 一致。
- [ ] 控件 role/aria 按控件角色走；视觉不决定 ARIA，DOM 标签也不决定视觉角色。
