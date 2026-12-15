/**
 * 环境自检入口（barrel）。
 *
 * 实现按职责拆到 ./doctor/（P3）：probes（机器事实）· service（服务/节点/模型）·
 * capabilities（能力矩阵）· index（组装）。这里保持 `import { doctor } from '.../doctor.js'` 不变。
 */
export { doctor } from './doctor/index.js'
