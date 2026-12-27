# 容器解剖规约（B-93）

适用范围：资产工作台及资产库相关 UI。配合 `CONTROL-ROLES.md`（什么控件）、`VISUAL-HIERARCHY.md`（文本/表面层级）使用。
`CONTAINER-ANATOMY` 定的是**容器内 header / body / footer 的职责与边界**，不是给所有容器硬加三层外壳。

## 1. 三层职责

```text
Container
├─ Header（可选）：容器是谁 + 容器级摘要/状态 + 容器级动作
├─ Body  （必有）：内容、列表、表单、空态/加载/错误
└─ Footer（可选）：对整块内容的收尾动作
```

- **Header = 容器身份 + 整块动作**；行内动作留在行里，不爬到 header。
- **Body = 内容本身**；空态/加载/错误只在 body 内，不替换掉 header。
- **Footer = 收尾动作**：取消/保存、确认等；一个区域最多一个 primary。
- 不重不漏：同一动作不同时在 header 和 body 重复出现。

## 2. 哪些容器需要哪几层

| 容器 | Header | Body | Footer |
|---|---|---|---|
| 面板 / 页面 | 必有：pageTitle + 全局入口/工具 | 必有 | 可选 |
| 弹窗 Modal | 必有：title + 关闭 | 必有，独立滚动 | 有动作时必有 |
| 大区块 Section | 可选：sectionTitle + 计数 + 少量容器动作 | 必有 | 通常无 |
| 普通卡片 Card | 通常不做独立 chrome，内容顶部直接用 cardTitle | 有无皆可 | 无 |
| 筛选/检索面板 | **不算独立页面头**：内部用 groupHeader（标题+计数+清空） | 必有：字段、选项 | 无 |
| 列表行 / 任务行 | 无 | 单行内容 + 行内动作 | 无 |
| 下拉 / popover | 可选小标题 | 选项 | 可选 |

## 3. 语义布局 token

| token | 骨架 | 用途 |
|---|---|---|
| `S.container.header` | row / center / gap8 / padding 10×12 / 底 0.5px line / flex 0 0 auto / minHeight32 | 面板、弹窗、抽屉的 chrome header |
| `S.container.body` | flex 1 1 auto / minHeight0 | body 基础（滚动、padding 由容器按类型叠加） |
| `S.container.footer` | row / center / gap8 / padding 8×12 / 顶 0.5px line / flex 0 0 auto | chrome footer / 动作栏 |
| `S.container.groupHeader` | row / center / gap8 / flex 0 0 auto | body 内的字段组/筛选项标题行（无独立边框） |

规则：

- Header 固定在容器顶部，不随 body 滚动；只有 body 是 scroll container，且子项必须 `minHeight:0`。
- 顶层容器标题用 `type.pageTitle`；区块/卡片 header 用 `type.sectionTitle`；辅助信息 `type.hint`。
- Header 横向：标题靠左，计数/状态随后，动作靠右；标题过长省略 + tooltip，不叠两行。
- Header 底部边界用 `0.5px solid S.line`（`container.header` 自带）；分组标题用间距而不是划线。
- Footer 顶部边界用 `0.5px solid S.line`；按钮次要左、主操作右；弹窗 footer 不再放第二个“关闭”。
- 简单卡片/任务行**不加 header 外壳**；不要为了“层级”层层套 border、surface、shadow。

## 4. Body 节奏

- 常规内边距 12–14px；紧凑内嵌面板 8px。垂直 gap 用 `space8` / `space12`。
- 滚动只发生在 body：`flex:1 1 auto; min-height:0; overflow:auto`。header/footer 用 `flex:0 0 auto`。
- 空态/加载/错误/成功提示全部在 body 里；header 保持稳定。
- body 内允许再分 `sectionTitle` 小区块；不能再造一套 pageTitle。

## 5. 当前试点（5.41.39，B-93）

- `Panel` 顶部 chrome 改用 `S.container.header`（pageTitle + 环境 + 工具），body 继续滚动。
- `TaskSearchPanel` 是 body 内筛选面板：根 `surface.card`，标题/计数/清空这一行是 `S.container.groupHeader`，不是 modal header，不加第二层 header chrome。
- `TaskCard` 保持简单卡片，不加 header 外壳；标题用 `type.cardTitle`，内部是 body-only。
- 现有 `S.head` 等 legacy alias 保留；其它弹窗/区块下一轮逐一按此解剖检查。
