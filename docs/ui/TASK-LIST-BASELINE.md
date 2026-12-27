# 任务列表参考页基线（B-95，5.41.41）

本文件是其他页面铺开前的 **golden page**。结构按此对齐；文字/控件/图标/表面规则分别见
`VISUAL-HIERARCHY.md` / `CONTROL-ROLES.md` / `ICON-RULES.md` / `CONTAINER-ANATOMY.md`。

## 1. 页面目标

一屏内回答：**任务在哪、当前是什么状态、怎么找、下一步去哪。**
信息优先顺序：任务列表 > 筛选/检索 > 新建任务 > 项目看板摘要 > 工作区/版本等元信息。

## 2. 最终骨架（从上到下）

```text
Header  [资产工作台]              [新建任务…] [环境状态] [体检] [设置] [刷新]
Context [工作区：▼] [当前工作区名]             [切换目录…] [新建/接管…]
Meta    [路径 · 版本号 · Git 状态 · 切换人]           [未提交 N / 提交全部]
Board   [项目看板] 当前重点：<摘要>   等待N·待办N·完成N   展开四格›
Filter  [全部 39] [未归档 29] [已归档 10]  检索▾       ☑批量选择 │ 流程› 资产库›
Search  （展开时）surface.card，groupHeader + 关键词 + 类型 RadioGroup + 进度 RadioGroup
        → 若批量模式开启：同卡 footer 内分隔线 + `批量处理` TaskBulkBar（不再叠第二个蓝框）
List    [任务行 × N]
```

- Header 是唯一 chrome header：title=pageTitle；`新建任务…` 是页面唯一 primary；**不再为新建按钮单独一行**。
- 环境状态是**纯展示 `role=status`**（不可点）；要看明细点「体检」。
- 工作区选择行只显示当前工作区名（完整路径放 title/下一行）；路径只在 Meta 行出现一次，不再重复。
- 项目看板默认**一行摘要**：标题 + 当前重点（空态为「尚未设置当前重点」；超长省略，tooltip）+ 仅非零的等待中/待办/已完成计数 + `展开四格›`（EntryLink，弹窗内才看版本号与完整四格）。不再默认显示第二行当前重点详情或 0 计数调试列。
- 筛选 tab：**全部 / 未归档 / 已归档**（旧“进行中”=未归档，改用准确名称；每个 tab 带当前数量）。
- 检索/流程/资产库：DisclosureButton / EntryLink（箭头），与筛选 tab 分得开。
- 筛选行垂直光学对齐：所有控件盒 24px；TabStrip 的底线不能占布局——容器灰底线用 inset box-shadow，选中蓝下划线用 item `::after` 绝对定位（B-106 取代 B-105 的 padding 补偿）。item 用 inline-flex 居中，tab 文字与检索 / 批量选择 / 流程 / 资产库同中线。不要只依赖父级 `align-items:center`。
- `批量选择` 是模式动作，不是筛选条件：放右侧动作组（右对齐、Icon check-square 14 + quiet sm，分隔线前），与左侧 `状态 tabs + 检索` 分开；开启后浅强调底。
- 检索 + 批量可组合：面板打开时 BulkBar 作为 `TaskSearchPanel.footer` 同一 surface 的 footer，用内部分隔线 + `批量处理` title；面板关闭时 BulkBar 独立贴列表上方，不能消失。`全选当前结果` 选当前过滤后的命中集；改筛选条件仍清空已选并显示 notice（`筛选条件已变化，已清空之前已选的 N 项`）。
- 状态切换不得残留：TaskCard 选中/未选中都显式 `borderColor`（未选回 `S.line2`）；head padding 两态都用完整 shorthand（批量 `12px 14px 12px 4px` / 默认 `S.taskHead.padding`），不要条件删 `paddingLeft` 造成退出批量后贴边。
- 任务行：主打开区（ID+标题+进度文字+装饰圆点）与右端的「流程」EntryLink、更多 icon button 并列；按钮里不再嵌可点击的圆点。
- 行级「归档」不再常驻：收进行尾更多 icon button（`aria-label="更多操作 t-xxx"`，`aria-haspopup=dialog`）→ 任务操作弹窗（任务信息 + 说明 + 归档/恢复任务按钮）。归档/恢复后关闭弹窗并刷新列表。
- 已归档任务行保留 archivedReason 第二行，以及「流程 / 更多」；恢复在同一个更多弹窗。

## 3. 状态与边界

| 状态 | 行为 |
|---|---|
| 无任务 | body 显示「还没有任务」；仍可新建/切目录 |
| 过滤或检索无结果 | 「没有匹配的任务…」；有检索条件时提示调整或清空条件 |
| 加载失败 | errorBar 显示失败原因，不覆盖用户正在输入的内容 |
| 环境缺失/待就绪 | 状态徽标按语义色，不是可点假按钮；明细走体检 |
| 检索展开 | 只占 body 内 filter card（surface.card），groupHeader 无独立 header 边线 |
| 更多操作弹窗 | compact modal；只影响该任务；有说明，不误删资产/文件 |
| 窄宽 | 主打开区先省略标题；不计入本轮自动测试，后续补响应式视图 |

## 4. 本轮不做的

- 默认排序算法 / 按状态分组 / 快捷搜索 `/`
- 全站其它页面 legacy 字体、颜色、菜单的大批量迁移
- 后端字段/接口变更（只新增了显示用 `deliverableKind` 为 B-90 已有）

## 5. 验收

- 375/768/1280 宽中至少 850 与窄宽 375 无溢出；当前主窗口 1764×959 截图目视通过
- `TabStrip` label 必须为 全部/未归档/已归档 + 数量；`未归档` 不得包含已归档；包含已交付但没有归档 = 未归档（语义正确）
- 首条任务必须比旧版上移：新建按钮并入 header、项目看板压成一行、路径不重复
- 任务行无嵌套可点击元素；圆点是 `aria-hidden`；更多菜单唯一入口可键盘打开/关闭，归档/恢复走模态
- 所有新增文字用 `S.type.*`；新增 surface 用 `S.surface.*`；图标全 `Icon` + `S.icon.*`
- 单测、gates、CI 与截图证据记录在 CHANGELOG/PM。
