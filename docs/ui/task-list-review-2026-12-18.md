# 任务列表 UI 评审记录（B-94）

评审对象：1764×959 截图里的资产工作台任务列表（39 task；进行中 tab；检索折叠；默认列表）。
结论：结构/控件角色没有问题；**问题集中在字体层级的落差太小，而非单一字号**。本记录对应 5.41.40。

## 发现

1. 页标题 `pageTitle=16/600` 与列表主标题 `cardTitle=14/500` 只差 2px；在密集中文界面里，列表标题因数量多+medium 字重反而更抢眼，页面标题看起来“和列表一样大/更小”。层级倒置是**感知**上的，不是浏览器计算值倒挂。
2. `sectionTitle=14/600` 与 `cardTitle=14/500` 同号，只靠 100 字重差，区块标题不够“抬头”。
3. 好的部分：`TabStrip` 下划线、`DisclosureButton` 箭头、`EntryLink` link 色、radio 圆点、flat card 都清楚；列表里 ID 12/muted、标题14、进度12、归档按钮大小克制，密度合适，不需要重做视觉皮肤。
4. 次要区域（ProjectBoard/工作区路径/筛选计数等）仍有 legacy 字体，本轮不批量迁移。

## 修订（写回 VISUAL-HIERARCHY.md）

- `pageTitle`: 16 → **20 / 600 / lhTight**（`S.fontXl`）。与 13px 正文约 1.54 倍，必需显著大于列表主文字。
- `sectionTitle`: 14 → **15 / 600**（`S.fontLg`）。保持 > `cardTitle 14/500` > `body 13/400` > `hint 12` > `micro 11`。
- 新增硬规则：层级不得倒挂/近似同号；`pageTitle > sectionTitle > cardTitle ≥ body > hint > micro`；视觉权重 = 字号+字重+对比+留白，不能靠“小一号加粗”冒充顶层标题。
- checklist 增加对应层级不倒挂检查。

## 不调整

- 不调整任务行高度/密度、不改标题字重、不加阴影、不改列表控件和过滤逻辑。
- 不改页内所有 legacy typography；仅调整语义类型 scale，让已试点页标题/区块标题自然变大。

## 验证

- `tests/visual-hierarchy.test.mjs` 新增 px 比例/顺序断言（pageTitle>section>card≥body>hint>micro，pageTitle/body≥1.45）。
- 222 cases/92 files、21 gates、11 CI、prepack；render51、arch127、build28546。
