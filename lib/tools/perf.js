/**
 * B-88 性能观测：assetstudio_admin({action:"perf_snapshot"}) 的底层工具（低位低频，经 admin 隐藏）。
 */
import { clearPerf, perfSnapshot, renderPerfSnapshot } from '../core/perf.js'

export function createPerfToolDefs(deps) {
  const text = deps && typeof deps.text === 'function' ? deps.text : (value) => [{ type: 'text', text: String(value) }]
  return [{
    name: 'perf_snapshot',
    description: '轻量性能观测快照（只读，不写盘）。返回近 windowMinutes 分钟内（默认15）的内存环样本：按 source/kind/op 的 count/p50/p95/max/avg/avgBytes/errors + 最慢请求 + workspace 分段。source=server 是宿主机路由包装（含写队列等待）；client/fetch=workspace fetch 客户端耗时；detail=workspace 的读清单/构建 taskSummary/读 board 分段。clear=true 仅清空内存样本再读（诊断用）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        windowMinutes: { type: 'integer', minimum: 1, maximum: 240, description: '回看分钟数，默认 15。' },
        top: { type: 'integer', minimum: 1, maximum: 50, description: '最慢请求条数，默认 15。' },
        clear: { type: 'boolean', description: '先清空内存环再读快照（只影响观测样本，不改工作区）。' },
      },
    },
    output: { schema: { type: 'object', additionalProperties: true, properties: {} }, render: (_a, v) => text(v.text) },
    async execute(args) {
      if (args && args.clear === true) clearPerf()
      const snapshot = perfSnapshot({ windowMinutes: args && args.windowMinutes, top: args && args.top })
      return { ...snapshot, text: renderPerfSnapshot(snapshot) }
    },
  }]
}
