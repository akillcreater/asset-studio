/** 导演台 ClipInspector 的字段说明 & 舞台逐帧可见性 helper（SceneTaskView 拆分，控制单文件规模）。 */

export const CLIP_TIPS = {
  startFrame: 'startFrame · 时间线起点：clip 从场景第几帧开始显示/出声（0 起，整数帧）。',
  durationFrames: 'durationFrames · 在时间线上占用的帧数，决定这段 clip 停留多久；不代表原素材长度。',
  inFrame: 'inFrame · 素材内起点：从素材自带的第几帧开始取。0 = 从头；它不决定场景里何时出现（那是 startFrame）。',
  sourceInMs: 'sourceInMs · 视频源起点（毫秒）：从视频的哪个时间开始取；0 = 从头。它不决定场景里何时出现（那是 startFrame）。',
  speed: 'speed · 播放倍率：1 = 原速；2 = 2 倍速（消耗素材更快），0.5 = 慢放。范围 0.05–20。',
  gainDb: 'gainDb · 音频增益，单位 dB：0 = 原音量；-6 约减半、+6 约加倍；由预览和导出混音应用。',
  x: 'x · 水平位置偏移（场景像素）：画布中心为 0，正数向右。',
  y: 'y · 垂直位置偏移（场景像素）：画布中心为 0，正数向下。',
  scale: 'scale · 缩放倍数：1 = 原尺寸，0.5 = 一半，2 = 两倍；围绕 clip 中心缩放。',
  rotation: 'rotation° · 旋转角度（度）：围绕 clip 中心，顺时针为正。',
  z: 'z · 深度位移（scene 像素）：正数靠近观众（透视放大），负数远离。只影响投影，不改 clip 叠放顺序。',
  rotationX: 'rotationX · 绕水平轴俯仰（度）：正数上边向后仰。',
  rotationY: 'rotationY · 绕垂直轴偏航（度）：正值左侧靠近、右侧远离。',
  perspective: 'perspective · 透视焦距（scene 像素，默认 1200）：越小透视越强；必须大于 z + 1，镜头不能跑到平面后方。',
  opacity: 'opacity · 不透明度：0 = 完全透明，1 = 完全不透明；预览和导出都会用。',
  loopVisual: 'loop · 循环模式：按资产 loop = 沿用素材自带设置；循环 = 到结尾绕回开头；单次 = 只播一遍，之后本段时间不再绘制。',
  loopAudio: '循环播放：勾选后在 clip 的 durationFrames 内反复播放整段音频，直到本段结束。',
  visible: '可见 · 取消勾选后此 clip 仍在时间线上，但不会被绘制或进成片。',
  locked: '锁定 · 锁定后可防止误删（删除按钮禁用、服务端也会拒绝）；不改变渲染。解锁后才能删除。',
}

/** ClipInspector 的字符串化编辑草稿（2.5D 字段缺失时按中性值显示）。 */
export function makeDraft(clip) {
  if (clip.kind === 'audio') {
    return {
      startFrame: String(clip.startFrame), durationFrames: String(clip.durationFrames), inFrame: String(clip.inFrame),
      gainDb: String(clip.gainDb), loop: clip.loop === true,
    }
  }
  return {
    startFrame: String(clip.startFrame), durationFrames: String(clip.durationFrames), inFrame: String(clip.asset && clip.asset.assetType === 'video' ? (clip.sourceInMs === undefined ? 0 : clip.sourceInMs) : clip.inFrame),
    speed: String(clip.speed), loop: String(clip.loop),
    x: String(clip.transform.x), y: String(clip.transform.y), scale: String(clip.transform.scale), rotation: String(clip.transform.rotation),
    z: String(clip.transform.z === undefined ? 0 : clip.transform.z),
    rotationX: String(clip.transform.rotationX === undefined ? 0 : clip.transform.rotationX),
    rotationY: String(clip.transform.rotationY === undefined ? 0 : clip.transform.rotationY),
    perspective: String(clip.transform.perspective === undefined ? 1200 : clip.transform.perspective),
    opacity: String(clip.opacity), visible: clip.visible !== false, locked: clip.locked === true,
  }
}

export function numberFromDraft(value, fallbackLabel) {
  const number = Number(value)
  if (String(value).trim() === '' || !Number.isFinite(number)) throw new Error(fallbackLabel + ' 需要数字')
  return number
}

export function clipMotionAt(clip, frame) {
  if (!clip.motion || !Array.isArray(clip.motion.frames)) return null
  return clip.motion.frames[frame - clip.startFrame] || null
}

export function clipDrawState(clip, frame) {
  if (clip.visible === false) return 'hidden'
  if (frame < clip.startFrame) return 'before'
  if (frame >= clip.startFrame + clip.durationFrames) return 'after'
  const motion = clipMotionAt(clip, frame)
  const t = motion || clip.transform || {}
  const scale = t.scale === undefined ? 1 : Number(t.scale)
  const opacity = motion && motion.opacity !== undefined ? Number(motion.opacity) : (clip.opacity === undefined ? 1 : Number(clip.opacity))
  if (!(scale > 0)) return 'scale0'
  if (!(opacity > 0)) return 'opacity0'
  return 'active'
}

export function formatValue(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return String(Math.round(n * 100) / 100)
}
