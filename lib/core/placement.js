/**
 * 图层摆放的唯一规则（纯函数，无 IO）。
 *
 * 契约（5.9 起）：
 *   位置优先级：脚本声明 placement > 继承源层 x/y > (0,0)
 *   宽高：恒等于层文件真实像素（任何来源都不许改）
 *
 * 为什么单独成模块：导入 / 能力产物 / 派生 / 层栈四处都要算摆放；
 * 规则只允许有一份实现，否则改一处漏三处（导入比例问题就是这么来的）。
 */

function num(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

/**
 * @param {object} input
 * @param {{w:number,h:number}|null} input.natural   层文件真实像素尺寸（必须）
 * @param {{x?:number,y?:number,w?:number,h?:number}|null} [input.sourceTrim] 源层摆放矩形
 * @param {{w?:number,h?:number}|null} [input.sourceSize] 源层真实尺寸（没有 trim 时只知道大小）
 * @param {{x?:number,y?:number}|null} [input.declared] 脚本显式声明的位置
 * @param {{w?:number,h?:number}|null} [input.canvas] 画布（仅为 center 之类的显式策略提供参照，不参与默认规则）
 * @param {'origin'|'center'} [input.place] 显式策略；默认 origin
 * @returns {{x:number,y:number,w:number,h:number}|null}
 */
export function resolvePlacement(input = {}) {
  const natural = input.natural
  if (!natural || !(num(natural.w) > 0) || !(num(natural.h) > 0)) return null
  const w = Math.round(num(natural.w))
  const h = Math.round(num(natural.h))

  // ① 脚本声明
  if (input.declared && (input.declared.x !== undefined || input.declared.y !== undefined)) {
    return { x: Math.round(num(input.declared.x)), y: Math.round(num(input.declared.y)), w, h }
  }

  // ② 继承源层位置
  if (input.sourceTrim && num(input.sourceTrim.w) > 0 && num(input.sourceTrim.h) > 0) {
    return { x: Math.round(num(input.sourceTrim.x)), y: Math.round(num(input.sourceTrim.y)), w, h }
  }

  // ③ 显式 center（只有调用方明确要求时才做）
  if (input.place === 'center' && input.canvas && num(input.canvas.w) > 0) {
    return { x: Math.round((num(input.canvas.w) - w) / 2), y: Math.round((num(input.canvas.h) - h) / 2), w, h }
  }

  // ④ 默认 (0,0)
  return { x: 0, y: 0, w, h }
}
