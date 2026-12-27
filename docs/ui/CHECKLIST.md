# UI 验收清单

每个 UI 变更至少勾选：

- [ ] 页面/弹窗骨架与 `docs/ui/` 对应页面一致
- [ ] 一屏一个主按钮（区域级）
- [ ] 按 [CONTROL-ROLES.md](CONTROL-ROLES.md) 选角色：动作=Btn、视图=TabStrip、互斥=RadioGroup、多选=Checkbox、展开=DisclosureButton、入口=EntryLink
- [ ] 按钮按 BUTTON-STYLE.md 选 tone/size：普通动作 quiet 无框，只有 primary 实心；新代码不写 variant mini/default 线框
- [ ] 输入/选择字段按 FIELD-STYLE.md：Field / Select 保留 S.line2 边框 + S.card 底 + S.fieldH，不套 quiet 无框；DOM button 的 Select 仍是字段
- [ ] 文案按 COPY-LANGUAGE.md：UI 主语言中文；revision→版本号、agent→智能体、job→作业、NOW→当前重点；Git 专有词与路径 / ID / 单位例外
- [ ] 没有 `Btn selected` 冒充 tab / radio / checkbox / 入口
- [ ] 键盘与 ARIA：tab aria-selected；radio aria-checked + roving tabIndex；disclosure aria-expanded；弹层入口 aria-haspopup
- [ ] 文本按 [VISUAL-HIERARCHY.md](VISUAL-HIERARCHY.md) 选 `S.type.*`（不是手拼 fontSize/fontWeight/letterSpacing）
- [ ] 层级不倒挂：pageTitle(20) > sectionTitle(15) > cardTitle(14) ≥ body(13) > hint(12) > micro(11)；页面标题不能只比列表标题大 1–2px
- [ ] 表面/阴影按 `S.surface.*`；普通卡片 flat，不把阴影当装饰；hover 不跳布局
- [ ] 状态用 `S.state.*`，状态颜色必须配文字/图标，不能只靠颜色
- [ ] 语义图标用 `Icon`（非 emoji/字形/图片）；尺寸只用 `S.icon.xs/sm/md/lg`，不写裸 px 或 strokeWidth
- [ ] 图标与文字 gap4 / 垂直居中；图标按钮点击区 ≥24×24
- [ ] 容器按 CONTAINER-ANATOMY.md：header=身份+容器动作，body=内容且唯一滚动，footer=收尾；筛选面板用 groupHeader 不硬造 header
- [ ] 只有一个关闭入口（右上 X）
- [ ] 状态使用颜色 + 文字
- [ ] 禁用有原因，或无上下文时直接隐藏
- [ ] label 在上、表单两列/长字段整行
- [ ] 间距和颜色来自 `S` token，无新增全局 CSS 特例
- [ ] 成功/警告/错误消息颜色正确
- [ ] 列表行右侧内边距一致
- [ ] 行内动作超过 3 个时收进更多
- [ ] 空状态：说明 + 一个动作
- [ ] 加载/失败不覆盖用户输入
- [ ] Playwright 至少验证正常路径 + 一个禁用/异常路径
- [ ] 截图/证据写入对应变更记录

## 本次已覆盖

- 任务列表控件角色试点（B-91）：TabStrip 状态、RadioGroup 类型/进度、DisclosureButton 检索、EntryLink 流程/资产库
- 任务列表文本/表面层级试点（B-92）：type.pageTitle/sectionTitle/cardTitle/hint/label/micro/code + surface.card/state
- 任务列表图标/容器试点（B-93）：Icon 尺寸档 + currentColor + 自动 stroke；DisclosureButton/EntryLink 去字形；Panel container.header
- 资产库标签筛选
- 资产别名/标签元数据保存
- 资产状态四步（草稿→已确认→弃用→恢复草稿）
- 任务归档筛选 + 归档原因
- 层栈「已入库」静态状态（新增资产 ID）
- 输入池/层栈行内动作折叠菜单
- 任务列表 5 步语义进度、任务详情 TaskHeader / 唯一主操作
- 5 步流程弹窗：输入/产出/确认/导出/交付、过期状态、下一步与关闭入口
- 资产详情保存按钮的禁用/启用

## 待补

- 输入池动作折叠
- 层栈工具条分组 + 已入库资产 ID
- 任务详情对象摘要与渐进式下一步
- 归档原因展示
- 各类弹窗的尺寸/footer/关闭统一
