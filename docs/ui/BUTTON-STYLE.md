# 按钮视觉语法（B-97）

范围：任务列表试点及之后逐页迁移的按钮。**先看强调级别（tone），再看尺寸（size）；不要把 `mini` 当视觉风格。**
控件角色（何时是按钮/入口等）仍以 `CONTROL-ROLES.md` 为准。

## 1. 强调级别 tone

| tone | 用途 | 默认 | hover | 选中 |
|---|---|---|---|---|
| `primary` | 每区域唯一主操作：新建任务、确认、保存 | 实心主色，无粗边 | 更深主色 | — |
| `quiet` | 工具栏、行内、弹窗取消/关闭、批量动作 | 透明底，无边框，**次文本色 muted** | `state.hover` 浅底 + 主文本色 | 浅强调底 + 强调色文字，不画粗框 |
| `icon` | 更多、关闭、折叠 icon button | 无边框，24px 热区 | 浅底 | 仅作为开关时同上 |
| `danger` | 真正不可逆危险操作 | 危险色文字，无边框 | 浅底 | — |

硬规则：

- **默认 ordinary 动作是 quiet，不画线框，默认用 muted 次文本色**（hover 才升到主文本色）；线框 `default/default outline` 是 legacy（其它页尚未迁移），新 UI 不用。
- **只有 primary 用实心深填充**；`primary` 每区域最多一个。
- `quiet selected` 用 `state` 的浅强调底/交互强调色文字，不使用 `aria-pressed` 的粗描边作为视觉主手段（CSS 覆盖为 border transparent）。
- `danger` 只给不可逆操作；「归档」是可恢复状态动作，不是 danger。
- `EntryLink` 是去别的界面/弹层的入口，不属于按钮 tone，不能拿来当操作按钮。
- 结构分隔线（如 `批量选择 │ 流程 资产库`）用 `S.line2`、16px 高；`S.line` 只做一般浅边框，不承担分组线。

## 2. 尺寸 size

| size | 高度 | 用途 |
|---|---:|---|
| `md` | `S.controlH` ≈28px | 弹窗 footer、表单动作、页面 primary |
| `sm` | `S.controlHSm` 24px | 工具栏、BulkBar、行内紧凑动作（替代有问题的 20px mini） |
| icon | 24×24 | `tone:'icon'` 独立图标动作 |

- 字号：sm 用 `fontXs` 12；md 用 `fontMd` 14；gap 4；padding 横向 8/12。
- **不新增 20px 的 mini 线框按钮**；旧 `variant:'mini'` 保留兼容，仅作为 legacy 映射，新代码不写。
- 可点热区至少 24×24；不要把文字/图标压进 20px 高的框。

## 3. 状态

- default：quiet 透明到底；primary 实心；无阴影、无渐变、无粗描边。
- hover：`S.state.hover` 浅底（quiet/icon）；quiet 同时把文字从 `muted` 升到主文本色；primary 用主色 hover。
- active：`S.state.active` 或主色加深。
- selected：`aria-pressed` + 浅强调底/强调文字；非颜色指示可用但不强制。
- focus-visible：既有 focus ring（2px 交互强调色）。
- disabled：降对比（opacity .5）+ `aria-disabled` + `tabIndex -1`；保留文案。
- hover 不改变几何尺寸，不位移。

## 4. API（components/Btn）

```js
h(Btn, { tone: 'quiet', size: 'sm', onClick }, '体检')
h(Btn, { tone: 'primary', size: 'md', onClick }, '新建任务…')
h(Btn, { tone: 'icon', size: 'md', 'aria-label': '更多操作 t-003' }, h(Icon, ...))
```

- `tone: 'primary' | 'quiet' | 'icon' | 'danger'`
- `size: 'sm' | 'md'`
- 旧 `variant` 兼容保留（default/mini/ghost/primary/icon…），但不再用于新增 UI；两个维度拆分后由 styleKind 解析。
- `variant:'mini'` legacy 高度仍是旧的 `S.controlHMini`（20）以防其它页突跳；新 `tone:'quiet' size:'sm'` 用 `S.controlHSm` 24。

## 5. 任务列表试点（5.41.43，B-97）

- Panel：`新建任务…`→tone primary size md；`体检/设置/刷新`→tone quiet size sm 同一档；工作区「切换目录… / 新建/接管…」→quiet sm；`提交全部`→quiet sm；`批量选择`→quiet sm（selected）；返回任务列表→quiet sm。
- TaskBulkBar：批量归档/批量恢复/取消选择→quiet sm；确认弹窗「取消」→quiet md、「确认归档/恢复」→primary md。
- TaskSearchPanel：清空条件/收起→quiet sm。
- TaskCard：更多→tone icon size md（24）；任务操作弹窗关闭→quiet md、归档/恢复任务→primary md。
- ProjectBoard：打开 t-xxx→quiet sm；弹窗关闭→quiet md。
- 其它页面先不批量改 legacy variant；后续照此逐页迁移。

### B-109 第一批（5.41.55，任务详情 + 输入池试点）

- 共享 `TaskHeader`：`让智能体接着做` / `调整画布` → quiet sm；`next` → primary md（整个任务唯一主操作）。
- 共享 `StageSection`：展开 / 收起 → quiet sm。
- `TaskDetail`：复制给智能体、历史轮次内动作、打开产物目录 → quiet sm；确认这版 → quiet sm（不与头部的 next 抢 primary）；脚本段「运行此段」→ primary md（该段单独出现时）。
- `InputPool` / `InputAssetPicker`：菜单、加入层栈、更多、添加资产、从文件导入 → quiet sm；弹窗取消 → quiet md、加入输入池 → primary md。
- 修正：产出 / 自定义阶段也从旧 `stageRow` 改走共享 `StageSection`（产出默认展开）；层栈评审 / 导出 / 交付等子面板还在后续批。
- B-109 下一小批（5.41.57）：层栈区 `TaskStackSection` / `StackToolbar` / `LayerStackRows` 的旧 variant 全清；查看过滤改 `TabStrip`，行内/工具条动作 quiet sm；合并选中→primary md。
- B-109 再下一小批（5.41.58）：`ReviewView` / `PreviewToolbar` / `ExportSection` / `DeliverSection` / `ExportDirControl` / `ExportHistoryPanel`。图层栈按钮改 `DisclosureButton`；eyes → icon md+selected，保留 → quiet sm+selected，原始确认→primary md/quiet sm；导出/交付主次按钮按 primaryAction 动态 tone+size。
- B-109 去重（5.41.59）：`ReviewView` 底部重复「收起」移除（普通态与右上重复，对比态 onClose 为空还是死按钮）；轮次头部「展开 / 收起」改 `DisclosureButton`，一个轮次只有一个折叠入口。
- B-109 补漏（5.41.60）：工作区能力块的标题从手搓 `div role=button` 改 `DisclosureButton`（aria-expanded）；内置 / 注册与 `layer` →「图层」文案中文化；行名用 `type.code`，说明 `type.hint`。
- B-109 补漏（5.41.61）：异步任务块 `TaskJobs` 标题 sectionTitle，队列面板 / 批量计划 → quiet sm；JobQueue 的取消 / 重试 → quiet sm；TaskBatchDialog 的关闭 / 生成计划 → quiet md，加入队列 → primary md，全选 / 清空 → quiet sm。
- B-109 资产库（5.41.62）：状态筛选 → `TabStrip`，类型筛选 → `RadioGroup`，未使用 / 未命名 → `Checkbox`；刷新 / 回收站 / 导入资产 / 导入音频 / 导入精灵 / 查看 / 恢复为草稿 / 加入输入池 → quiet sm；标题与行说明迁 bodyStrong / code / type.hint。
- B-109 资产详情（5.41.63）：确认资产 / 弃用资产 / 恢复为草稿 / 复制引用 → quiet md，保存 → primary md，精灵「用这个精灵新建任务…」→ primary md；导出能力 / 追加版本 → quiet sm；弃用确认的取消→quiet md、确认弃用→primary md；输入池引用→EntryLink（不再用 bare 动作）。
- B-109 音频任务（5.41.64）：轮次「能力详情」「查看上下文」→ quiet sm；「确认这版」→ primary md（已确认后 disabled）；「导出音频」「交付」→ quiet md；轮次展开/收起 → DisclosureButton；round 上下文弹窗 footer 关闭 → primary md（沿用旧 primary 语义）。
- B-109 精灵任务（5.41.65）：帧缩略图 / 历史版本项 / 洋葱皮 → quiet sm + selected；播放 / 上一帧 / 下一帧 / 定位 / 返回当前 / 编辑器动作 → quiet sm；保存为新版本在 modified 时 size md、否则 sm（均 quiet）；确认这版 primary md（confirmed 后 quiet），导出 / 交付 quiet md；历史恢复「用这一版生成新版本」保留 primary md。
- B-109 精灵帧预览（5.41.66）：SpritePlayer 播放 / 上一帧 / 下一帧 / 帧号选帧 → quiet sm，帧号 selected；S.hint→type.hint，sha→type.code。
- B-109 导演台主视图（5.41.67）：大窗预览播放 → primary md（主预览播放是 quiet sm，只有大窗里的主播放保留 primary）；确认这版 → primary md（已确认后 quiet），导出 / 交付 → quiet md；空帧跳转/主预览播放/大窗预览/上一帧/下一帧/加进场景 → quiet sm；时间轴 clip 条与名称保留 selected。
- B-109 导演台子组件（5.41.68）：`SceneContentTabs` 的片段/代码层/演员/分组 → `TabStrip`，折叠 → `DisclosureButton`；`SceneMaterialLibrary` 三态页签 → `TabStrip`，群组多选 → `Checkbox`；`SceneClipInspector` 应用 clip 改动 / `SceneCodeLayers` 存为素材草稿 / `SceneMaterialLibrary` 保存元数据·确认当前版本·可用素材引入 → primary md；其余动作 → quiet sm（默认按钮旧 `default` → quiet md）；`SceneSettingsForm` 应用设置 → quiet md。
- B-109 共享资源选择器（5.41.69）：`ResourcePicker` 候选项 tile、加入待添加、看这个目录、交给智能体、加入层栈、选目录 → quiet sm；确认添加 → primary md；旧 `bare` 的卡片边界改由 `.dshas-resource-pickcell` + 变量保留。
- B-109 交付弹窗（5.41.70）：`DeliverModal` 复制交付说明 → quiet md，打开目录 → primary md，文件行打开 → quiet sm；`PublishDialog` 导出 → primary md，打开文件夹 / 复制发布说明 → quiet sm；`CanvasDialog` 比例预设 → quiet sm，应用 → primary md。
- B-109 共享弹窗续（5.41.71）：`HandoffDialog` 取消→quiet md、打开新会话并发送→primary md、两条快捷写法→quiet sm；`NewTaskDialog` 精灵项→quiet sm+selected，导入规范精灵包 / 选图→quiet sm，创建→primary md；`PositionModal` 保存位置→primary md，居中 / 整组居中 / 重置到左上→quiet sm。
- B-109 小件与灯箱（5.41.72）：Lightbox 前后帧与背景→quiet sm+selected，TaskCard 行打开区→quiet md，TextViewer 复制→primary md / 格式化→quiet sm / 关闭→quiet md；ShareInput、ReferenceHistory 对比→quiet sm；DeriveDialog 生成、EnvModal 重新检测、FlowModal 下一步、Panel 编辑器保存→primary md。
- B-109 收尾（5.41.73）：FlowBoard 刷新 / 查看流程表 / 返回流程列表 / 节点任务链接→quiet sm，Modal 自带关闭按钮→tone icon；全仓不再有旧 `variant` 调用，`h(Btn` 都有显式 tone。

## 6. 行内对齐补充（B-106）

- 同一行内的 24px 控件（TabStrip / DisclosureButton / quiet Btn / EntryLink）文字必须落同一垂直光学中线。
- **TabStrip 的底线/选中线是装饰，不参与布局**：容器灰底线 `box-shadow: inset 0 -1px 0 S.line2`；item `position:relative; display:inline-flex; align-items:center; justify-content:center; height:24px; padding:0 8px; border:none`；`[aria-selected=true]::after` 绝对 `left:0;right:0;bottom:0;height:2px` 画蓝线，z-index 在灰线之上。
- 不再用 `border-bottom` / `margin-bottom:-1px` / `padding-top` 补偿（B-105 的临时 padding 已撤）；只改 CSS，不改 TabStrip DOM 与 aria。此“装饰线绝对定位”模式可复用到菜单、分段控件等。
