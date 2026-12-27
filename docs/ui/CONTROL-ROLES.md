# 控件角色约束（B-91）

适用范围：资产工作台与资产库相关 UI。**先选角色，再选控件；不能所有可点控件都默认用 Btn。**
本文件是设计约束，不是可选建议。新增交互前先在这里找到角色；找不到就先补角色和控件，再写页面。

## 角色表

| 角色 | 何时用 | 控件 | 语义 / 外观 |
|---|---|---|---|
| 主操作 | 当前区域唯一的前进动作，如「新建任务」「确认这版」「保存」 | `Btn tone="primary" size="md"` | `button`，实心主色；每区最多一个 |
| 普通操作 | 刷新、清空条件、收起、归档、提交 | `Btn tone="quiet" size="sm"` | 默认无边框文字动作，hover 才浅底；文案是动词 |
| 输入/选择字段 | 关键词、工作区选择、表单输入 | `Field` / `Select` | `Field` / `Select` 保留字段边界：`S.line2` 边框 + `S.card` 底 + `S.radiusSm` + `S.fieldH`；不是 Btn，不套 quiet 无框规则；见 FIELD-STYLE.md |
| 视图切换 | 全部 / 未归档 / 已归档、按状态分组 | **`TabStrip`** | `role="tablist"` + `role="tab"` + `aria-selected`；下划线指示，不画实心/蓝框 selected |
| 互斥筛选 | 类型、进度等只能选一项的过滤 | **`RadioGroup`** | `role="radiogroup"` + `role="radio"` + `aria-checked`；有圆点，不用按钮 selected |
| 多选筛选 | 未使用、未命名、只看过期等可叠加条件 | **`Checkbox`**（既有自绘方框） | `role="checkbox"` + `aria-checked`；绝不用 `Btn selected` 冒充勾选 |
| 展开/收起入口 | 检索面板等 disclosure | **`DisclosureButton`** | `aria-expanded` + 可旋转 ▶ 指示；文案不是动词也可以 |
| 去另一个界面/弹层 | 流程、资产库、更多入口 | **`EntryLink`** | 链接式文字 + 右箭头；`aria-haspopup="dialog"`（打开弹窗时）；不是 mini action button |

## 硬规则

1. **Btn 的 `selected` 只表示动作开关；不表示 tab、radio、checkbox、导航入口。**
2. **同一行/同区的筛选与入口必须能一眼分开**：筛选用 tab/radio/checkbox 的指示物；入口用 link 外观或独立分区；动作按钮才用边框按钮。
3. 互斥 → radio/tab；多选 → checkbox；展开 → disclosure；离开当前视图 → entry link。不要凭视觉方便全都做 `button` + `aria-pressed`。
4. 新控件必须走 `controls.js`（或同层共享文件），禁止在 view 里复制临时按钮变体。新的角色先写进本表。
5. 无障碍是控件的一部分：tab → `aria-selected`；radio → `aria-checked` + roving `tabIndex`；checkbox → `aria-checked`；disclosure → `aria-expanded`；打开弹层入口 → `aria-haspopup="dialog"`。
6. 状态不能只靠颜色：tab 有下划线、radio 有圆点、checkbox 有勾、disclosure 有展开方向。
7. 入口和动作可以相邻，但必须有分隔/间距，不能长成同一个 `dshas-btn--mini` 家族。
8. **复合行的选中/悬停态归整行容器所有。** 行外框的 background/border 由 row 统一改；里面的主打开区 `Btn` 不得再带 `selected`（否则会出现“外层行 + 内层按钮”两套边框/背景），只有 Checkbox 用勾选指示状态。行 hover 也只在 row 背景上，内部无框 Btn 不再叠自己的 hover 底色。
9. **Select 的弹层宽度不能把长选项锁成省略号；tooltip 只在真的被截断时才弹。** 短枚举保持同宽紧凑；带 `description` 的长选项（工作区名+路径）用两行 option、独立 `popupMinWidth/popupMaxWidth`，并用主题化 `Tip overflowOnly` 显示完整内容；放得下就不弹。详见 SELECT-LONG-OPTIONS.md。
10. **输入/选择字段保留边界。** `Field` / `Select` 用 `S.line2` 边框、`S.card` 背景、`S.radiusSm`、`S.fieldH`；不要因为 `Btn quiet` 无框就把字段也去边框。自定义 Select 的触发 DOM 是 `button` 不代表它是动作按钮；字段角色见 FIELD-STYLE.md。

## 反例

- ❌ 三个状态过滤写成三个 `Btn mini selected`。
- ❌ 「类型 / 进度」单选写成一组蓝边按钮。
- ❌ 用 `Btn selected` 表示多选筛选。
- ❌ 「检索」和「流程」「资产库」看起来都像同一个小按钮，只能靠位置猜。
- ❌ 选中一行时 outer row 和里面的主打开 Btn 各画一套边框/选中底色。

## 键盘 / ARIA 最低要求

- `TabStrip`：**role=tablist/tab**；左右箭头切换；`aria-selected` 只能一个 true。
- `RadioGroup`：**role=radiogroup/radio**；上下/左右箭头在选项间移动；选中项 `tabIndex=0`，其余 `-1`；`aria-checked`。
- `Checkbox`：空格/回车切换；`aria-checked`；禁用 `aria-disabled` + `tabIndex=-1`。
- `DisclosureButton`：`aria-expanded` 随开关变化；保留按钮的 Enter/Space。
- `EntryLink`：链接式外观，可聚焦；打开弹层带 `aria-haspopup="dialog"`；禁用时不可聚焦。

## 当前试点（5.41.37，B-91）

只改任务列表，不改导演台其它控件：

| 位置 | 之前 | 现在 |
|---|---|---|
| 全部 / 未归档 / 已归档 | 3 个 Btn mini selected | `TabStrip`（tablist/tab，下划线） |
| 检索展开按钮 | Btn mini selected | `DisclosureButton`（aria-expanded + ▾） |
| 检索面板：类型 | 5 个 Btn mini selected | `RadioGroup`（radiogroup/radio，圆点） |
| 检索面板：进度 | 5 个 Btn mini selected | `RadioGroup`（radiogroup/radio，圆点） |
| 流程 / 资产库 | Btn mini | `EntryLink`（link 外观 + ›，aria-haspopup=dialog） |
| 清空条件 / 收起 | Btn | 保持 Btn（就是动作） |

下一步（本版不做）：资产库筛选仍沿用旧按钮，待试点通过后再逐页迁移；多选筛选用既有 `Checkbox`，不新增视觉变体。
