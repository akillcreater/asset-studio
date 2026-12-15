# UI 文档地图

先读 `DESIGN.md`，再按要改的界面读对应页面规范。

| 文件 | 内容 |
|---|---|
| [DESIGN.md](DESIGN.md) | 原则、页面骨架、布局 token、按钮/表单/状态规范 |
| [modal-sizing.md](modal-sizing.md) | 弹窗档位、最大显示区域、定位画布规范 |
| [patterns.md](patterns.md) | 共享模式：面板壳、工具条、筛选栏、列表行、摘要、区块、表单栅格、操作栏、消息、空状态 |
| [workbench.md](workbench.md) | 任务列表、任务详情、输入池、层栈、确认/导出/交付 |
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
│   ├─ 筛选栏：全部 / 进行中 / 已归档 + 资产库入口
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
