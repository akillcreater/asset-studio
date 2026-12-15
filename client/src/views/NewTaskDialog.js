/**
 * 新建任务弹窗（从 Panel 抽出）：受控组件，状态仍在 Panel。
 */
import { h } from '../react.js'
import { Btn, Field, Modal, Select } from '../controls.js'

export const NEED = ['api']

export function NewTaskDialog(props) {
  const S = props.S
  const pickedFiles = props.pickedFiles || []
  const templates = props.templates || []
  const types = Array.isArray(props.deliverableTypes) ? props.deliverableTypes : []
  const kind = String(props.deliverableKind || 'layer-stack')
  const chosen = types.find((type) => type.kind === kind) || null
  const form = chosen && chosen.form ? String(chosen.form) : (kind === 'sprite' ? 'sprite' : 'layer-stack')
  const isSprite = form === 'sprite'
  const isLayer = form === 'layer-stack'
  const isScene = form === 'scene'
  const sprites = Array.isArray(props.spriteAssets) ? props.spriteAssets : []
  const typeOptions = types.map((type) => ({
    value: type.kind,
    label: (type.group ? String(type.group) + ' · ' : '') + String(type.label || type.kind),
  }))
  if (!typeOptions.some((option) => option.value === kind)) typeOptions.push({ value: kind, label: chosen ? String(chosen.label || kind) : (isSprite ? '精灵动画' : isScene ? '导演台 · 场景' : '图层素材') })

  const spriteList = sprites.length === 0
    ? h('div', { key: 'empty', style: S.hint }, '还没有精灵资产。点「导入规范精灵包…」，或让智能体用已注册的 sprite-import 能力转换后导入。')
    : h('div', { key: 'sprites', style: { display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 230, overflow: 'auto', marginTop: 4 } }, sprites.map((asset) => h(Btn, {
      key: 'sprite-' + asset.id, variant: 'bare', selected: props.spriteAssetId === asset.id, 'data-probe': 'new-task-sprite-' + asset.id,
      style: {
        display: 'flex', alignItems: 'center', gap: S.space8, width: '100%', padding: '5px 6px', textAlign: 'left',
        border: S.borderWidth + ' solid ' + (props.spriteAssetId === asset.id ? S.accent : S.line),
        borderRadius: S.radiusXs, background: props.spriteAssetId === asset.id ? S.keepSoft : 'transparent',
      },
      onClick: () => { if (props.onSpriteAsset) props.onSpriteAsset(asset.id) },
    }, [
      asset.abs && props.api ? h('img', { key: 'img', src: props.api.image(asset.abs, asset.sha256 || asset.id), alt: '', draggable: false, style: { width: 40, height: 40, objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall, flex: '0 0 40px' } }) : h('span', { key: 'noimg', style: { width: 40, height: 40, flex: '0 0 40px' } }),
      h('span', { key: 'm', style: { minWidth: 0, flex: '1 1 auto' } }, [
        h('span', { key: 'n', style: { display: 'block', fontSize: S.fontSm, color: S.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, asset.id + ' · ' + String(asset.alias || asset.name || '未命名')),
        h('span', { key: 'd', style: S.hint }, String(asset.w || '?') + '×' + String(asset.h || '?') + ' · ' + String(asset.frameCount || 0) + ' 帧 · ' + String(asset.fps || '?') + ' fps · ' + (asset.loop ? '循环' : '单次') + ' · ' + ({ draft: '草稿', approved: '已确认', deprecated: '已弃用' }[asset.status] || String(asset.status || ''))),
      ]),
      props.spriteAssetId === asset.id ? h('span', { key: 'chk', style: { ...S.hint, color: S.accent } }, '已选') : null,
    ].filter(Boolean))))

  const spriteBlock = h('div', { key: 'sprite-source', 'data-probe': 'new-task-sprite-section', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, [
    h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: S.space8 } }, [
      h('span', { key: 'l', style: S.hint }, '选择精灵资产'),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'imp', variant: 'mini', 'data-probe': 'new-task-import-sprite', disabled: props.busy === true, onClick: () => { if (props.onImportSprite) props.onImportSprite() } }, '导入规范精灵包…'),
    ]),
    spriteList,
    h('div', { key: 'hint', style: S.hint }, 'GIF / Aseprite / sprite sheet 等原始格式：先让智能体用已注册的 sprite-import 能力转换，再回来选。'),
  ])

  const canvasBlock = [
    h('span', { key: 'l3', style: S.hint }, '画布'),
    h(Select, {
      key: 'cv',
      value: props.canvasMode,
      options: [
        { value: 'auto', label: '自动（按参考图尺寸）' },
        { value: '512', label: '512 × 512' },
        { value: '1024', label: '1024 × 1024' },
        { value: '1536', label: '1536 × 1536' },
        { value: '2048', label: '2048 × 2048' },
        { value: 'custom', label: '自定义…' },
      ],
      onChange: (value) => { if (props.onCanvasMode) props.onCanvasMode(value) },
    }),
    props.canvasMode === 'custom'
      ? h('div', { key: 'cw', style: { display: 'flex', gap: 6, alignItems: 'center' } }, [
        h(Field, {
          key: 'w', style: { width: 110 }, value: props.canvasW, placeholder: '宽',
          onChange: (event) => { if (props.onCanvasW) props.onCanvasW(event.target.value.replace(/[^0-9]/g, '')) },
        }),
        h('span', { key: 'x', style: S.hint }, '×'),
        h(Field, {
          key: 'h', style: { width: 110 }, value: props.canvasH, placeholder: '高',
          onChange: (event) => { if (props.onCanvasH) props.onCanvasH(event.target.value.replace(/[^0-9]/g, '')) },
        }),
        h('span', { key: 'tip', style: S.hint }, '16–8192'),
      ])
      : null,
  ]

  const layerBlock = [
    h('span', { key: 'l2', style: S.hint }, '参考图（可留空）'),
    h('div', { key: 'r2', style: { display: 'flex', gap: 6, alignItems: 'center' } }, [
      h(Field, {
        key: 'f2', style: { flex: '1 1 auto' }, value: props.path,
        placeholder: '图片绝对路径，或点右侧选图',
        onChange: (event) => { if (props.onPath) props.onPath(event.target.value) },
      }),
      h(Btn, { key: 'pick', variant: 'ghost', onClick: () => { if (props.onOpenPicker) props.onOpenPicker() } }, '选图…'),
    ]),
    pickedFiles.length > 1
      ? h(Select, {
        key: 'fs',
        options: [{ value: '', label: '（从已选目录里挑）' }].concat(pickedFiles.map((file) => ({ value: file.abs, label: file.name }))),
        value: pickedFiles.some((file) => file.abs === props.path) ? props.path : '',
        onChange: (value) => { if (value !== '' && props.onSelectPicked) props.onSelectPicked(value) },
      })
      : null,
    templates.length > 1
      ? h(Select, {
        key: 'tpl',
        options: templates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
        value: props.templateId,
        onChange: (value) => { if (props.onTemplate) props.onTemplate(value) },
      })
      : null,
    ...canvasBlock,
  ]

  const sceneBlock = [
    h('span', { key: 'sfps-label', style: S.hint }, '场景帧率'),
    h(Select, {
      key: 'sfps', S, value: props.sceneFps,
      options: [{ value: '12', label: '12 fps' }, { value: '24', label: '24 fps' }, { value: '30', label: '30 fps' }],
      onChange: (value) => { if (props.onSceneFps) props.onSceneFps(String(value || '24')) },
    }),
    h('span', { key: 'ssec-label', style: S.hint }, '场景时长（秒）'),
    h(Field, {
      key: 'ssec', value: props.sceneSeconds, placeholder: '5',
      onChange: (event) => { if (props.onSceneSeconds) props.onSceneSeconds(event.target.value.replace(/[^0-9.]/g, '')) },
    }),
    ...canvasBlock,
    h('div', { key: 'scene-hint', style: S.hint }, '创建后进入导演台：从资产池添加图片 / 精灵 / 音频，拖时间轴编排。'),
  ]

  return h(Modal, {
    key: 'new-task-modal',
    S,
    open: props.open === true,
    size: 'standard',
    title: '新建任务',
    onClose: props.onClose,
    footer: [
      h('span', {
        key: 's',
        style: { ...S.hint, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      }, props.message !== '' ? props.message : (isSprite ? '选择精灵后创建：接着会进入逐帧检查。' : isScene ? '导演台场景：先建空场景，再添加 clip。' : '参考图可选；画布留「自动」就按参考图尺寸')),
      h(Btn, {
        key: 'ok', variant: 'primary',
        disabled: props.busy === true || !(isSprite || isLayer || isScene) || String(props.title || '').trim() === '' || (isSprite && !props.spriteAssetId),
        'data-probe': 'new-task-create',
        onClick: () => { if (props.onCreate) props.onCreate() },
      }, props.busy === true ? '创建中…' : (isSprite ? '创建精灵任务' : isScene ? '创建导演台场景' : '创建')),
    ],
  }, [
    h('div', { key: 'd', style: { display: 'flex', flexDirection: 'column', gap: 8 } }, [
      h('span', { key: 'lk', style: S.hint }, '资产类型'),
      h('div', { key: 'kinds', 'data-probe': 'new-task-kind-select' }, [
        h(Select, {
          S, options: typeOptions, value: kind,
          onChange: (value) => { if (props.onKind) props.onKind(String(value || '')) },
        }),
      ]),
      h('div', { key: 'kind-desc', style: { ...S.hint, lineHeight: S.lhBody } },
        chosen ? chosen.description : (types.length === 0 ? '正在读取任务类型…' : '选择一种资产类型，下方会出现对应输入。')),
      h('span', { key: 'l1', style: S.hint }, '任务标题'),
      h(Field, {
        key: 'f1', value: props.title,
        placeholder: isSprite ? '例如：阿策 idle · 帧检查' : isScene ? '例如：晨光 · 阿策走进房间' : '例如：起居室场景 · 猫',
        onChange: (event) => { if (props.onTitle) props.onTitle(event.target.value) },
      }),
      isSprite ? spriteBlock : null,
      isLayer ? layerBlock : null,
      isScene ? sceneBlock : null,
      !isSprite && !isLayer && !isScene ? h('div', { key: 'unknown-form', style: S.hint }, '这种类型的创建表单尚未接入。') : null,
    ].filter(Boolean)),
  ])
}
