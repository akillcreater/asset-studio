# UI 文档地图

先读 `DESIGN.md`，再按要改的界面读对应页面规范。

| 文件 | 内容 |
|---|---|
| [DESIGN.md](DESIGN.md) | 原则、页面骨架、布局 token、按钮/表单/状态规范 |
| [CONTROL-ROLES.md](CONTROL-ROLES.md) | **强制**：控件角色表（动作/视图 tab/互斥 radio/多选 checkbox/disclosure/入口），先选角色再选控件 |
| [VISUAL-HIERARCHY.md](VISUAL-HIERARCHY.md) | **强制**：文本层级（字号/字重/行高/字距/颜色）、表面层级、状态矩阵与卡片阴影规范 |
| [BUTTON-STYLE.md](BUTTON-STYLE.md) | **强制**：按钮 tone=primary/quiet/icon/danger、size=sm/md；默认普通动作 quiet 无框；旧 variant 仅兼容 |
| [FIELD-STYLE.md](FIELD-STYLE.md) | **B-107**：Field/Select 是字段不是动作按钮——保留 `S.line2` 字段边界、`S.fieldH`、`S.card`；quiet 无框规则不套用 |
| [SELECT-LONG-OPTIONS.md](SELECT-LONG-OPTIONS.md) | **B-103**：长选项 Select 用 label + description 两行、popup 独立 min/max 宽度、现有 Tip 显示全文；短枚举保持紧凑 |
| [COPY-LANGUAGE.md](COPY-LANGUAGE.md) | **B-108**：UI 主语言中文；统一版本号 / 工作区 / 智能体 / 作业 / 当前重点等术语；Git 专有名词与路径 / ID / 单位例外 |
| [rollout-inventory-2026-12-19.md](rollout-inventory-2026-12-19.md) | **B-109 第 0 步**：只读盘点全站 UI 规范迁移负载；逐屏矩阵、旧 `variant`/层级/角色缺口与优先顺序 |
| [ICON-RULES.md](ICON-RULES.md) | **强制**：图标 SVG 原语、S.icon.xs/sm/md/lg 尺寸、字号/控件比例、线宽、currentColor、命名 |
| [CONTAINER-ANATOMY.md](CONTAINER-ANATOMY.md) | **强制**：容器 header/body/footer 职责、边界、滚动归属、padding 与 S.container.* |
| [modal-sizing.md](modal-sizing.md) | 弹窗档位、最大显示区域、定位画布规范 |
| [patterns.md](patterns.md) | 共享模式：面板壳、工具条、筛选栏、列表行、摘要、区块、表单栅格、操作栏、消息、空状态 |
| [workbench.md](workbench.md) | 任务列表、任务详情、输入池、层栈、确认/导出/交付 |
| [TASK-LIST-BASELINE.md](TASK-LIST-BASELINE.md) | **参考页基线（B-95）**：任务列表最终骨架、首屏顺序、未归档命名、更多归档、验收；其它页面照此铺开 |
| [TASK-BULK-ACTIONS.md](TASK-BULK-ACTIONS.md) | **B-96**：批量选择模式 + 全选当前结果 + 批量归档/恢复（确认弹窗、逐项回执、幂等）；不看 task_batch |
| [task-list-review-2026-12-18.md](task-list-review-2026-12-18.md) | B-94 任务列表 UI 评审：页标题/区块标题字号层级调整记录 |
| [asset-library.md](asset-library.md) | 资产库、资产详情 |
| [deliver-detail.md](deliver-detail.md) | 交付详情弹窗骨架、控件、状态 |
| [dialogs.md](dialogs.md) | 弹窗与表单：新建任务、设置、环境、发布、定位、灯箱、共享 |
| [CHECKLIST.md](CHECKLIST.md) | 新增 UI 的验收清单 |

## 横向地图

```text
面板壳
├─ 顶栏：标题 / 环境 / 体检 / 设置 / 刷新
├─ 工作区：切换 / 路径 / revision
├─ 任务列表
│   ├─ 筛选栏：全部 / 未归档 / 已归档 + 资产库入口
│   ├─ 任务行：身份 / 进度 / 归档
│   └─ 归档原因
├─ 任务详情
│   ├─ 返回 + 任务身份 / 进度 / 下一步
│   ├─ 输入池
│   ├─ 预览 / 层栈
│   ├─ 确认
│   ├─ 导出 / 交付
│   └─ 轮次 / 审计
├─ 资产库
│   └─ 资产详情
└─ 弹层
    ├─ 新建任务 / 设置 / 环境 / 编辑器
    ├─ 发布 / 定位 / 灯箱 / 共享输入池
    └─ 审计报告
```

## 当前落地状态

| 区域 | 规范覆盖 | 实现状态 |
|---|---|---|
| 资产详情 | asset-library.md | 已按规范重做（5.39.28） |
| 资产库 | asset-library.md | 基本符合，P1 待补版本/使用入口 |
| 任务列表 | workbench.md | 已实现：TaskCard 语义进度、归档原因 |
| 任务详情 | workbench.md | 部分实现：TaskHeader + 下一步；输入池/层栈已补动作折叠 |
| 输入池 | workbench.md | 已实现：行内 加入层栈/更多；其余进菜单 |
| 层栈 | workbench.md | 已实现：行动作折叠、已入库带资产 ID、工具条分组 |
| 确认/导出/交付 | workbench.md | 待做：统一推进链 |
| 交付详情 | deliver-detail.md | 已按规范重做（5.39.33） |
| 弹窗尺寸 | modal-sizing.md | 已实施五档（460/560/620/760/900） |
| 各类弹窗 | dialogs.md | 已统一关闭入口；尺寸按 modal-sizing 档位 |
