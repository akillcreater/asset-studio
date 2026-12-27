/**
 * 新建任务弹窗（从 Panel 抽出）：受控组件，状态仍在 Panel。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal, Select } from '../controls.js'
import { SpriteImportCapabilityDialog } from './SpriteImportCapabilityDialog.js'

export const NEED = ['api']

export function NewTaskDialog(props) {
  const S = props.S
  const [spriteImportCapabilities, setSpriteImportCapabilities] = React.useState([])
  const [spriteCapOpen, setSpriteCapOpen] = React.useState(false)
  const [spriteCapMsg, setSpriteCapMsg] = React.useState('')
  React.useEffect(() => {
    if (!props.open) { setSpriteCapOpen(false); return undefined }
    let cancelled = false
    if (props.api && props.session) {
      props.api.post('assets', { session: props.session, assetType: 'sprite' }).then((body) => {
        if (!cancelled) setSpriteImportCapabilities(body && Array.isArray(body.spriteImportCapabilities) ? body.spriteImportCapabilities : [])
      }).catch(() => { if (!cancelled) setSpriteImportCapabilities([]) })
    }
    return () => { cancelled = true }
  }, [props.open, props.session])
  const afterSpriteCapabilityImport = async (body) => {
    setSpriteCapOpen(false)
    const record = body && body.record ? body.record : {}
    const outputs = Array.isArray(record.outputs) ? record.outputs : []
    const chosen = outputs.find((row) => row.versionCreated) || outputs[0] || null
    if (typeof props.onSpriteCapabilityImported === 'function') await props.onSpriteCapabilityImported(body)
    if (chosen) {
      if (typeof props.onSpriteAsset === 'function') props.onSpriteAsset(chosen.assetId)
      if (typeof props.onTitle === 'function' && String(props.title || '').trim() === '') props.onTitle('精灵动画 · ' + String(chosen.name || chosen.assetId || ''))
    }
    setSpriteCapMsg('已通过 ' + String(record.capability || 'sprite-import') + ' 导入 ' + outputs.length + ' 个精灵输出' + (chosen ? '；已选 ' + String(chosen.assetId) : ''))
  }
  const pickedFiles = props.pickedFiles || []
  const templates = props.templates || []
  const types = Array.isArray(props.deliverableTypes) ? props.deliverableTypes : []
  const kind = String(props.deliverableKind || 'layer-stack')
  const chosen = types.find((type) => type.kind === kind) || null
  const form = chosen && chosen.form ? String(chosen.form) : (kind === 'sprite' ? 'sprite' : 'layer-stack')
  const isSprite = form === 'sprite'
  const isLayer = form === 'layer-stack'
  const isScene = form === 'scene'
  const isAudio = form === 'audio'
  const sprites = Array.isArray(props.spriteAssets) ? props.spriteAssets : []
  const typeOptions = types.map((type) => ({
    value: type.kind,
    label: (type.group ? String(type.group) + ' · ' : '') + String(type.label || type.kind),
  }))
  if (!typeOptions.some((option) => option.value === kind)) typeOptions.push({ value: kind, label: chosen ? String(chosen.label || kind) : (isSprite ? '精灵动画' : isScene ? '导演台 · 场景' : '图层素材') })

  const spriteList = sprites.length === 0
    ? h('div', { key: 'empty', style: S.type.hint }, '还没有精灵资产。点「导入规范精灵包…」，或让智能体转换后导入。')
    : h('div', { key: 'sprites', style: { display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 230, overflow: 'auto', marginTop: 4 } }, sprites.map((asset) => h(Btn, {
      key: 'sprite-' + asset.id, tone: 'quiet', size: 'sm', className: 'dshas-newtask-sprite', selected: props.spriteAssetId === asset.id, 'data-probe': 'new-task-sprite-' + asset.id,
      style: {
        display: 'flex', alignItems: 'center', gap: S.space8, width: '100%', padding: '5px 6px', textAlign: 'left',
        border: S.borderWidth + ' solid ' + (props.spriteAssetId === asset.id ? S.accent : S.line),
        borderRadius: S.radiusXs, background: props.spriteAssetId === asset.id ? S.keepSoft : 'transparent',
        '--newtask-sprite-border': props.spriteAssetId === asset.id ? S.accent : S.line,
        '--newtask-sprite-bg': props.spriteAssetId === asset.id ? S.keepSoft : 'transparent',
      },
      onClick: () => { if (props.onSpriteAsset) props.onSpriteAsset(asset.id) },
    }, [
      asset.abs && props.api ? h('img', { key: 'img', src: props.api.image(asset.abs, asset.sha256 || asset.id), alt: '', draggable: false, style: { width: 40, height: 40, objectFit: 'contain', borderRadius: S.radiusXs, background: S.checkerSmall, flex: '0 0 40px' } }) : h('span', { key: 'noimg', style: { width: 40, height: 40, flex: '0 0 40px' } }),
      h('span', { key: 'm', style: { minWidth: 0, flex: '1 1 auto' } }, [
        h('span', { key: 'n', style: { ...S.type.body, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, asset.id + ' · ' + String(asset.alias || asset.name || '未命名')),
        h('span', { key: 'd', style: S.type.hint }, String(asset.w || '?') + '×' + String(asset.h || '?') + ' · ' + String(asset.frameCount || 0) + ' 帧 · ' + String(asset.fps || '?') + ' fps · ' + (asset.loop ? '循环' : '单次') + ' · ' + ({ draft: '草稿', approved: '已确认', deprecated: '已弃用' }[asset.status] || String(asset.status || ''))),
      ]),
      props.spriteAssetId === asset.id ? h('span', { key: 'chk', style: { ...S.type.hint, color: S.accent } }, '已选') : null,
    ].filter(Boolean))))

  const spriteBlock = h('div', { key: 'sprite-source', 'data-probe': 'new-task-sprite-section', style: { display: 'flex', flexDirection: 'column', gap: S.space4 } }, [
    h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: S.space8 } }, [
      h('span', { key: 'l', style: S.type.label }, '选择精灵资产'),
      h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
      h(Btn, { key: 'cap', tone: 'quiet', size: 'sm', 'data-probe': 'new-task-sprite-import-capability', disabled: props.busy === true, onClick: () => { setSpriteCapMsg(''); setSpriteCapOpen(true) } }, spriteImportCapabilities.length ? '用导入能力… (' + spriteImportCapabilities.length + ')' : '用导入能力…'),
      h(Btn, { key: 'imp', tone: 'quiet', size: 'sm', 'data-probe': 'new-task-import-sprite', disabled: props.busy === true, onClick: () => { if (props.onImportSprite) props.onImportSprite() } }, '导入规范精灵包…'),
    ]),
    spriteList,
    h('div', { key: 'hint', style: S.type.hint }, 'GIF、Aseprite、精灵表等原始格式：点「用导入能力…」选已注册的 sprite-import 能力；没有合适能力时再让智能体转换后走「导入规范精灵包…」。'),
    spriteCapMsg !== '' ? h('div', { key: 'capmsg', 'data-probe': 'new-task-sprite-capability-msg', style: S.type.hint }, spriteCapMsg) : null,
  ])

  const canvasBlock = [
    h('span', { key: 'l3', style: S.type.label }, '画布'),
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
        h('span', { key: 'x', style: S.type.hint }, '×'),
        h(Field, {
          key: 'h', style: { width: 110 }, value: props.canvasH, placeholder: '高',
          onChange: (event) => { if (props.onCanvasH) props.onCanvasH(event.target.value.replace(/[^0-9]/g, '')) },
        }),
        h('span', { key: 'tip', style: S.type.hint }, '16–8192'),
      ])
      : null,
  ]

  const layerBlock = [
    h('span', { key: 'l2', style: S.type.label }, '参考图（可留空）'),
    h('div', { key: 'r2', style: { display: 'flex', gap: 6, alignItems: 'center' } }, [
      h(Field, {
        key: 'f2', style: { flex: '1 1 auto' }, value: props.path,
        placeholder: '图片绝对路径，或点右侧选图',
        onChange: (event) => { if (props.onPath) props.onPath(event.target.value) },
      }),
      h(Btn, { key: 'pick', tone: 'quiet', size: 'sm', onClick: () => { if (props.onOpenPicker) props.onOpenPicker() } }, '选图…'),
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
    h('span', { key: 'sfps-label', style: S.type.label }, '场景帧率'),
    h(Select, {
      key: 'sfps', S, value: props.sceneFps,
      options: [{ value: '12', label: '12 fps' }, { value: '24', label: '24 fps' }, { value: '30', label: '30 fps' }],
      onChange: (value) => { if (props.onSceneFps) props.onSceneFps(String(value || '24')) },
    }),
    h('span', { key: 'ssec-label', style: S.type.label }, '场景时长（秒）'),
    h(Field, {
      key: 'ssec', value: props.sceneSeconds, placeholder: '5',
      onChange: (event) => { if (props.onSceneSeconds) props.onSceneSeconds(event.target.value.replace(/[^0-9.]/g, '')) },
    }),
    ...canvasBlock,
    h('div', { key: 'scene-hint', style: S.type.hint }, '创建后进入导演台：从资产池添加图片 / 精灵 / 音频，拖时间轴编排。'),
  ]
  const audioBlock = [
    h('div', { key: 'audio-hint', style: S.type.hint }, '创建后进入音频任务：逐条试听候选、勾选保留、确认、导出、交付。'),
    h('div', { key: 'audio-hint2', style: S.type.hint }, '第一轮音频由智能体产出：可直接导入已有 wav，或用已登记的音频能力生成（插件不内置文本转语音）。'),
  ]

  return [h(Modal, {
    key: 'new-task-modal',
    S,
    open: props.open === true,
    size: 'standard',
    title: '新建任务',
    onClose: props.onClose,
    footer: [
      h('span', {
        key: 's',
        style: { ...S.type.hint, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      }, props.message !== '' ? props.message : (isSprite ? '选择精灵后创建：接着会进入逐帧检查。' : isScene ? '导演台场景：先建空场景，再添加片段。' : isAudio ? '音频任务：创建后先让智能体产出一轮多音频。' : '参考图可选；画布留「自动」就按参考图尺寸')),
      h(Btn, {
        key: 'ok', tone: 'primary', size: 'md',
        disabled: props.busy === true || !(isSprite || isLayer || isScene || isAudio) || String(props.title || '').trim() === '' || (isSprite && !props.spriteAssetId),
        'data-probe': 'new-task-create',
        onClick: () => { if (props.onCreate) props.onCreate() },
      }, props.busy === true ? '创建中…' : (isSprite ? '创建精灵任务' : isScene ? '创建导演台场景' : isAudio ? '创建音频任务' : '创建')),
    ],
  }, [
    h('div', { key: 'd', style: { display: 'flex', flexDirection: 'column', gap: 8 } }, [
      h('span', { key: 'lk', style: S.type.label }, '资产类型'),
      h('div', { key: 'kinds', 'data-probe': 'new-task-kind-select' }, [
        h(Select, {
          S, options: typeOptions, value: kind,
          onChange: (value) => { if (props.onKind) props.onKind(String(value || '')) },
        }),
      ]),
      h('div', { key: 'kind-desc', style: { ...S.type.hint, lineHeight: S.lhBody } },
        chosen ? chosen.description : (types.length === 0 ? '正在读取任务类型…' : '选择一种资产类型，下方会出现对应输入。')),
      h('span', { key: 'l1', style: S.type.label }, '任务标题'),
      h(Field, {
        key: 'f1', value: props.title,
    placeholder: isSprite ? '例如：阿策待机 · 帧检查' : isScene ? '例如：晨光 · 阿策走进房间' : isAudio ? '例如：EP02 台词配音' : '例如：起居室场景 · 猫',
        onChange: (event) => { if (props.onTitle) props.onTitle(event.target.value) },
      }),
      isSprite ? spriteBlock : null,
      isLayer ? layerBlock : null,
      isScene ? sceneBlock : null,
      isAudio ? audioBlock : null,
      !isSprite && !isLayer && !isScene && !isAudio ? h('div', { key: 'unknown-form', style: S.type.hint }, '这种类型的创建表单尚未接入。') : null,
    ].filter(Boolean)),
  ]),
    h(SpriteImportCapabilityDialog, { key: 'sprite-capability-dialog', S, api: props.api, session: props.session, open: spriteCapOpen, capabilities: spriteImportCapabilities, onClose: () => setSpriteCapOpen(false), onImported: afterSpriteCapabilityImport }),
  ]
}
