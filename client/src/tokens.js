/** 主题 token 与样式表（拆自 app.js）。 */
import { mark } from './log.js'

const V = (token, fallback) => `var(--dsw-alias-${token}, ${fallback})`
const R = (token, fallback) => `var(--dsw-radius-${token}, ${fallback})`

// 棋盘格的第二色：从 token 派生一个不透明的中性色（色相跟随主题，深浅都可见）
const MIXED = (percent) => 'color-mix(in srgb, var(--dsw-alias-label-primary, currentColor) ' + percent + '%, var(--dsw-alias-bg-base, white))'
const TOKENS = {
  bg: V('bg-base', '#ffffff'),
  card: V('bg-layer-1', '#f7f8fa'),
  float: V('bg-elevated', '#ffffff'),
  text: V('label-primary', '#1b1f26'),
  muted: V('label-tertiary', '#5b6472'),
  line: V('border-l1', '#e3e6eb'),
  line2: V('border-l2', '#cfd4dc'),
  line3: V('border-l3', '#bfc6d0'),
  accent: V('button-primary-fill', '#2f6fe0'),
  // 保留态用的淡蓝底：由 accent 派生，跟随主题
  // 保留态：宿主主色是黑，蓝色要用 business-primary
  keepAccent: V('state-business-primary', '#2f6fe0'),
  keepSoft: 'color-mix(in srgb, ' + V('state-business-primary', '#2f6fe0') + ' 12%, ' + V('bg-elevated', '#ffffff') + ')',
  onAccent: V('label-on-color', '#ffffff'),
  ok: V('state-success-primary', '#1a8f63'),
  warn: V('state-warn-primary', '#a4690f'),
  danger: V('state-error-primary', '#c0392b'),
  overlay: V('bg-overlay', 'rgba(0,0,0,.45)'),
  // bg-layer-1/2/3 在浅色主题下都是白色，做格子会看不出；用 color-mix 派生一个不透明中性色。
  checker: 'repeating-conic-gradient(' + MIXED(8) + ' 0% 25%,' + V('bg-base', '#ffffff') + ' 0% 50%) 50%/16px 16px',
  // 大图评审背景：固定色，不随主题（为了稳定判断透明边缘；品红是"检漏色"）
  reviewWhite: '#ffffff',
  reviewBlack: '#000000',
  reviewMagenta: '#ff00ff',
  checkerSmall: 'repeating-conic-gradient(' + MIXED(8) + ' 0% 25%,' + V('bg-base', '#ffffff') + ' 0% 50%) 50%/10px 10px',
  radiusXs: R('xs', '4px'),
  radiusSm: R('sm', '8px'),
  radiusMd: R('md', '12px'),
  radiusLg: R('lg', '16px'),
  radiusPanel: R('panel', '28px'),      radiusXl: R('xl', '20px'),
  // 宿主卡片行（settings .rowCard）：bg-layer-2 填充 + border-l4 描边
  cardFill: V('settings-card-fill', '#ffffff'),
  cardStroke: V('settings-card-stroke', 'rgba(0,0,0,0.12)'),
  layer2: V('bg-layer-2', '#ffffff'),
  mask: V('bg-mask-1', 'rgba(0,0,0,0.24)'),
  // 边框：宿主 259 处用 0.5px（发丝线），1px 只有 13 处
  borderWidth: '0.5px',
  // 状态竖条（唯一选中/展开态用；4px 在 12 圆角上读起来最稳）
  railW: '4px',
  // 通用可滚动容器（虚线框 + 内边距）
  scrollBox: { border: '0.5px solid ' + V('border-l2', '#cfd4dc'), borderRadius: R('sm', '8px'), padding: 8, overflow: 'auto' },
  // 与左侧画布等大：宽度铺满栏，高度对齐 ReviewView 画布区
  stackPreviewImg: { width: '100%', height: 'min(46vh, 380px)', objectFit: 'contain', cursor: 'zoom-in', borderRadius: '8px' },
  // 阴影：宿主用复合 token，其中自带一圈 0.5px 描边环
  elevationProminent: 'var(--dsw-elevation-prominent, 0 3px 8px rgba(0,0,0,.06))',
  elevationPanel: 'var(--dsw-elevation-panel, 0 3px 8px rgba(0,0,0,.05))',
  elevationSoft: 'var(--dsw-elevation-soft, 0 4px 16px rgba(0,0,0,.03))',      // 滚动条：宿主 --dsh-scrollbar-*（宽 6px、thumb 为 neutral-200，hover 加深）
  scrollThumb: 'var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22))',
  scrollThumbHover: 'var(--dsh-scrollbar-thumb-hover, rgba(0,0,0,0.32))',
  scrollWidth: 'var(--dsh-scrollbar-width, 6px)',
  // 字重：宿主 500 ×150 / 400 ×82 / 600 ×41
  weightMedium: 500,
  // 排版档（宿主实测以 12/13/14 为主；行高 1.55）
  // 字号档：直接吃主题 token（xxxs-11 / xxs-12 / xs-13 / s-14 / m-18(16) / l-20）
  fontXs: 'var(--dsw-font-xxs-12-font-size, 12px)',
  fontSm: 'var(--dsw-font-xs-13-font-size, 13px)',
  fontMd: 'var(--dsw-font-s-14-font-size, 14px)',
  fontLg: 'var(--dsw-font-m-15-font-size, 15px)',
  fontTitle: 'var(--dsw-font-m-18-font-size, 16px)',
  fontXl: 'var(--dsw-font-l-20-font-size, 20px)',
  // 控件高度 = 字号 × 宿主实测比例（按钮 2.15 / mini 1.82 / 图标 1.85 / 输入 2.31）
  controlH: 'calc(var(--dsw-font-xs-13-font-size, 13px) * 2.15)',
  controlHMini: 'calc(var(--dsw-font-xxxs-11-font-size, 11px) * 1.82)',
  controlHSm: '24px',
  controlHIcon: 'calc(var(--dsw-font-xs-13-font-size, 13px) * 1.85)',
  fieldH: 'calc(var(--dsw-font-xs-13-font-size, 13px) * 2.31)',
  // 字体族：与宿主同源（theme 的 --dsh-font-family-*-default）
  fontText: 'var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif)',
  fontCode: 'var(--ds-font-family-code, "SF Mono", "JetBrains Mono", "Fira Code", Consolas, "Liberation Mono", Menlo, Courier, "PingFang SC", "Microsoft YaHei")',
  weightRegular: 400,
  lhBody: '1.55', lhTight: '1.35',
  // 间距档（宿主 2/4/6/8/12/16）
  space2: 2, space4: 4, space6: 6, space8: 8, space12: 12, space16: 16,
  weightStrong: 600,
  // 交互态：与宿主同名（hover 6%/8%、active 10%/14%）
  hover: V('interactive-bg-hover', 'rgba(38,49,72,0.06)'),
  active: V('interactive-bg-active', 'rgba(38,49,72,0.10)'),
  selected: V('button-ghost-active-fill', 'rgba(38,49,72,0.08)'),
  selectedBorder: V('button-ghost-active-border', 'rgba(38,49,72,0.18)'),
  // 宿主 :focus-visible 的规则是 outline-color: state-business-primary + width 2px；
  // 注意 --dsw-focus-ring-color 在指针模态下是 transparent，不能拿它兜底。
  focusColor: V('state-business-primary', '#4b8ef0'),
  focusWidth: 'var(--dsw-focus-ring-width, 2px)',
}

/**
 * B-92 文本 / 表面语义层级（见 docs/ui/VISUAL-HIERARCHY.md）。
 * 原始 fontXs/weightMedium/lhBody 是值，不是角色；view 应优先 spread 这里。
 */
const TYPE_ROLES = {
  pageTitle: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontXl, fontWeight: TOKENS.weightStrong, lineHeight: TOKENS.lhTight, letterSpacing: 0, color: TOKENS.text },
  sectionTitle: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontLg, fontWeight: TOKENS.weightStrong, lineHeight: TOKENS.lhTight, letterSpacing: 0, color: TOKENS.text },
  cardTitle: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontMd, fontWeight: TOKENS.weightMedium, lineHeight: TOKENS.lhTight, letterSpacing: 0, color: TOKENS.text },
  body: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontSm, fontWeight: TOKENS.weightRegular, lineHeight: TOKENS.lhBody, letterSpacing: 0, color: TOKENS.text },
  bodyStrong: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontSm, fontWeight: TOKENS.weightMedium, lineHeight: TOKENS.lhBody, letterSpacing: 0, color: TOKENS.text },
  hint: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontXs, fontWeight: TOKENS.weightRegular, lineHeight: TOKENS.lhBody, letterSpacing: 0, color: TOKENS.muted },
  label: { fontFamily: TOKENS.fontText, fontSize: TOKENS.fontXs, fontWeight: TOKENS.weightMedium, lineHeight: TOKENS.lhTight, letterSpacing: 0, color: TOKENS.muted },
  micro: { fontFamily: TOKENS.fontText, fontSize: 'var(--dsw-font-xxxs-11-font-size, 11px)', fontWeight: TOKENS.weightMedium, lineHeight: TOKENS.lhTight, letterSpacing: '0.02em', color: TOKENS.muted },
  code: { fontFamily: TOKENS.fontCode, fontSize: TOKENS.fontXs, fontWeight: TOKENS.weightRegular, lineHeight: TOKENS.lhTight, letterSpacing: 0, color: TOKENS.muted },
}

const SURFACE_ROLES = {
  canvas: { background: TOKENS.bg, border: 'none', boxShadow: 'none' },
  section: { background: 'transparent', border: 'none', boxShadow: 'none' },
  card: { background: TOKENS.layer2, border: TOKENS.borderWidth + ' solid ' + TOKENS.line2, boxShadow: 'none' },
  cardSelected: { background: TOKENS.layer2, border: TOKENS.borderWidth + ' solid ' + TOKENS.selectedBorder, boxShadow: 'none' },
  floating: { background: TOKENS.float, border: TOKENS.borderWidth + ' solid ' + TOKENS.line3, boxShadow: TOKENS.elevationPanel },
  modal: { background: TOKENS.layer2, border: 'none', boxShadow: TOKENS.elevationProminent },
  overlay: { background: TOKENS.overlay },
}

const STATE_ROLES = { hover: TOKENS.hover, active: TOKENS.active, selected: TOKENS.selected, selectedBorder: TOKENS.selectedBorder, focus: TOKENS.focusColor, danger: TOKENS.danger, warning: TOKENS.warn, success: TOKENS.ok }

/** B-95 颜色语义：主操作填充 ≠ 交互强调（链接/选中）。用户主题里 button-primary-fill 可能是深色。 */
const COLOR_ROLES = {
  action: { fill: TOKENS.accent, on: TOKENS.onAccent },
  interactive: { accent: TOKENS.keepAccent, soft: TOKENS.keepSoft },
  text: { primary: TOKENS.text, secondary: TOKENS.muted, inverse: TOKENS.onAccent },
  status: { success: TOKENS.ok, warning: TOKENS.warn, danger: TOKENS.danger },
}

/** B-93 图标尺寸档：与文本/控件角色配套，见 docs/ui/ICON-RULES.md。 */
const ICON_SIZES = { xs: 12, sm: 14, md: 16, lg: 20 }

/** B-93 容器解剖骨架（docs/ui/CONTAINER-ANATOMY.md）；header/footer 是 chrome，body 是内容区。 */
const CONTAINER_ROLES = {
  header: { display: 'flex', alignItems: 'center', gap: TOKENS.space8, padding: '10px 12px', borderBottom: TOKENS.borderWidth + ' solid ' + TOKENS.line, flex: '0 0 auto', minHeight: 32 },
  body: { flex: '1 1 auto', minHeight: 0 },
  footer: { display: 'flex', alignItems: 'center', gap: TOKENS.space8, padding: '8px 12px', borderTop: TOKENS.borderWidth + ' solid ' + TOKENS.line, flex: '0 0 auto' },
  groupHeader: { display: 'flex', alignItems: 'center', gap: TOKENS.space8, flex: '0 0 auto' },
}

function makeStyles() {
  const p = TOKENS
  // 宿主做法：border: 0 + 阴影（阴影自带 0.5px 描边环，环色由变量控制）
  // 滚动容器统一：细滚动条 + 主题色 thumb（标准属性，不依赖伪元素）
  const scrollBox = {
    overflow: 'auto',
    scrollbarColor: 'var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22)) transparent',
    overscrollBehavior: 'contain',
  }

  const elevation = (kind, stroke) => ({
    border: 'none',
    boxShadow: kind === 'prominent' ? p.elevationProminent : kind === 'soft' ? p.elevationSoft : p.elevationPanel,
    '--dsw-elevation-stroke-color': stroke,
  })

  return {
    scrollBox,
    // 整份 TOKENS 都挂上：组件（Btn/Field/Modal）直接取 token。
    // 曾经只挑 14 个字段暴露，导致 mask/layer2/borderWidth/hover/selected 全是 undefined，
    // 表现为"弹窗透明、按钮没有交互态"——不要改回手工列举。
    ...TOKENS,
    type: TYPE_ROLES, surface: SURFACE_ROLES, state: STATE_ROLES, color: COLOR_ROLES,
    icon: ICON_SIZES, container: CONTAINER_ROLES,
    root: { boxSizing: 'border-box', width: '100%', height: '100%', minHeight: 0, maxHeight: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', fontSize: 'var(--dsw-font-xs-13-font-size, 13px)', fontFamily: 'var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif)', lineHeight: 1.55, color: p.text, background: p.bg },
    head: { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '0.5px solid ' + p.line, flex: '0 0 auto' },
    title: { fontWeight: p.weightStrong, fontSize: p.fontLg, lineHeight: p.lhTight, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    btn: { appearance: 'none', border: '0.5px solid ' + p.line2, borderRadius: p.radiusSm, background: 'transparent', color: p.text, font: 'inherit', cursor: 'pointer' },
    btnPrimary: { appearance: 'none', border: p.borderWidth + ' solid transparent', borderRadius: p.radiusSm, background: p.accent, color: p.onAccent, font: 'inherit', cursor: 'pointer' },
    input: { padding: '3px 8px', border: '0.5px solid ' + p.line2, borderRadius: p.radiusSm, background: p.card, color: p.text, font: 'inherit', minWidth: 0 },
    bar: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderBottom: '0.5px solid ' + p.line, flex: '0 0 auto', flexWrap: 'wrap' },
    meta: { padding: '6px 12px 0', color: p.muted, fontSize: p.fontXs, lineHeight: p.lhBody, flex: '0 0 auto', wordBreak: 'break-all', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    body: { flex: '1 1 auto', minHeight: 0, ...scrollBox, padding: '14px 14px 24px', display: 'flex', flexDirection: 'column', gap: p.space8 },
    // 面板本身已是浮层：内联卡片不再叠阴影，用「色阶 + 0.5px 描边」表达层级（spec/30 §6）
    task: { borderRadius: p.radiusLg, overflow: 'hidden', background: p.layer2, border: p.borderWidth + ' solid ' + p.line2 },
    taskHead: { display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', cursor: 'pointer' },
    taskId: { fontFamily: p.fontCode, fontSize: p.fontXs, color: p.muted, flex: '0 0 auto' },
    taskTitle: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: p.fontMd, fontWeight: p.weightMedium },
    dots: { display: 'flex', gap: 3, flex: '0 0 auto' },
    dot: { width: 7, height: 7, borderRadius: '50%' },
    detail: { borderTop: '0.5px solid ' + p.line, padding: '2px 14px 14px' },
    // 展开区自身有高度上限并内部滚动（否则长内容会把整张卡撑长）
    detailScroll: { maxHeight: '62vh', ...scrollBox },
    row: { display: 'flex', alignItems: 'flex-start', gap: p.space8, padding: '12px 0' },
    stageName: { width: 56, flex: '0 0 56px', fontSize: p.fontSm, fontWeight: p.weightMedium, color: p.muted, paddingTop: 2 },
    stageBody: { flex: '1 1 auto', minWidth: 0 },
    thumb: { width: 72, height: 72, objectFit: 'contain', borderRadius: p.radiusSm, background: p.checkerSmall, flex: '0 0 72px' },
    fileThumb: { width: '100%', height: 64, objectFit: 'contain', borderRadius: p.radiusXs, background: p.checkerSmall },
    canvas: { display: 'block', maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto' },
    // 合成预览默认用主题底色（和面板一致）；要判断透明看大图里的棋盘
    stage: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'min(42vh, 320px)', borderRadius: p.radiusSm, overflow: 'hidden', background: p.bg, border: p.borderWidth + ' solid ' + p.line, marginTop: 6 },
    // zIndex 6：必须高于遮罩(4)与浮层(5)，否则打开后再点按钮点到的是遮罩
    // 悬浮按钮：不画描边（主题里 line3 偏深，看着像黑框），改用柔和阴影分离
  stackBtn: { position: 'absolute', top: 8, right: 8, zIndex: 6, display: 'flex', alignItems: 'center', gap: 4, border: 'none', boxShadow: p.elevationPanel, borderRadius: p.radiusSm, background: p.float, color: p.text, font: 'inherit', fontSize: p.fontSm, padding: '3px 8px', cursor: 'pointer' },
    backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 4, background: 'transparent' },
    dropdown: { position: 'absolute', top: 42, right: 8, zIndex: 5, width: 'min(340px, calc(100% - 16px))', maxHeight: 'calc(100% - 52px)', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: p.radiusLg, background: p.float, ...elevation('prominent', p.line3) },
    dropdownInner: { position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' },
    ddHead: { display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px', borderBottom: '0.5px solid ' + p.line, flex: '0 0 auto' },
    ddTitle: { fontSize: p.fontSm, fontWeight: p.weightMedium, color: p.muted, flex: '1 1 auto', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
    ddBody: { flex: '1 1 auto', minHeight: 0, ...scrollBox },
    mini: { border: '0.5px solid ' + p.line2, background: 'transparent', color: p.text, font: 'inherit', fontSize: p.fontSm, fontWeight: p.weightMedium, borderRadius: p.radiusXs, cursor: 'pointer', padding: '3px 8px', minHeight: 24 },
    layerRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', minHeight: 44, borderBottom: '0.5px solid ' + p.line, color: p.text },
    eye: { flex: '0 0 22px', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', background: 'transparent', color: p.text, cursor: 'pointer', borderRadius: p.radiusXs, padding: 0 },
    layerThumb: { width: 34, height: 34, objectFit: 'contain', borderRadius: p.radiusXs, flex: '0 0 34px', background: p.checkerSmall },
    layerName: { fontFamily: p.fontCode, fontSize: p.fontSm, flex: '0 0 auto' },
    layerNote: { color: p.muted, fontSize: p.fontXs, marginLeft: 'auto', whiteSpace: 'nowrap' },
    note: { width: '100%', boxSizing: 'border-box', marginTop: 8, scrollbarColor: 'var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22)) transparent', padding: '6px 8px', border: '0.5px solid ' + p.line2, borderRadius: p.radiusSm, background: p.card, color: p.text, font: 'inherit', resize: 'vertical', minHeight: 40 },
    actions: { display: 'flex', alignItems: 'center', gap: p.space8, marginTop: 10, flexWrap: 'wrap' },
    hint: { color: p.muted, fontSize: p.fontSm, lineHeight: p.lhBody },
    warnLine: { color: p.warn, fontSize: p.fontSm, lineHeight: p.lhBody, fontWeight: p.weightMedium },
    resultLine: { display: 'flex', alignItems: 'center', gap: p.space8, flexWrap: 'wrap', fontSize: p.fontSm, lineHeight: p.lhBody },
    badge: { fontSize: p.fontXs, fontWeight: p.weightMedium, padding: '0 6px', borderRadius: 999, border: '0.5px solid ' + p.line2, color: p.muted },
    error: { padding: '8px 10px', marginTop: 8, borderRadius: p.radiusSm, border: '0.5px solid ' + p.danger, color: p.danger, fontSize: p.fontSm, lineHeight: p.lhBody, wordBreak: 'break-all' },
    empty: { padding: '24px 12px', color: p.muted, fontSize: p.fontSm, textAlign: 'center' },
    fileGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(64px,1fr))', gap: 6, marginTop: 6 },
    sectionTitle: { fontSize: p.fontXs, fontWeight: p.weightMedium, color: p.muted, margin: '10px 0 4px' },
    emphasis: { fontWeight: p.weightMedium, color: p.text },
    code: { fontFamily: p.fontCode, fontSize: p.fontXs, color: p.muted },
  }
}

// 组件没拿到 S prop 时的兜底：只算一次（以前 S_BASE 根本没声明，是潜在崩溃点）
let cachedStyles = null
export function getStyles() {
  if (cachedStyles === null) cachedStyles = makeStyles()
  return cachedStyles
}



export { V, R, MIXED, TOKENS, TYPE_ROLES, SURFACE_ROLES, STATE_ROLES, COLOR_ROLES, ICON_SIZES, CONTAINER_ROLES, makeStyles }
