/**
 * 一次性补登记：把「当前层栈已确认」的旧 keeps 补成资产。
 *
 * 5.39.24 之后 task_confirm 会自动入库；此脚本只补历史数据：
 *   - 扫描所有确认记录（decisions[].snapshot），不只当前层栈
 *   - 历史确认层即使已移出/层栈已变化，也补登记（它们当时被确认过）
 *   - ID-only：alias/name 空、status=draft；按 sha256 去重
 *   - 默认 dry-run；--apply 才写盘；写前备份 assets.json
 *   - 幂等：重复运行不会新增
 *
 * 用法：
 *   node tools/backfill-confirmed-assets.mjs <workspace>
 *   node tools/backfill-confirmed-assets.mjs <workspace> --apply
 */
import fs from 'node:fs'
import path from 'node:path'

import { layerAbsPath, sha256File } from '../lib/core/artifacts.js'
import { readAssetIndex, registerAssetFromLayer } from '../lib/core/assets.js'
import { readManifest } from '../lib/core/workspace.js'

const args = process.argv.slice(2)
const workspaceDir = path.resolve(args.find((arg) => !arg.startsWith('--')) || '')
const apply = args.includes('--apply')
if (!workspaceDir) {
  console.error('用法：node tools/backfill-confirmed-assets.mjs <workspace> [--apply]')
  process.exit(1)
}
const manifest = readManifest(workspaceDir)
if (manifest === null) {
  console.error('不是工作区（缺 .assetstudio/workspace.json）：' + workspaceDir)
  process.exit(1)
}

const assetIndex = readAssetIndex(workspaceDir)
const knownShas = new Set()
for (const asset of assetIndex.assets || []) {
  for (const version of asset.versions || []) if (version.sha256) knownShas.add(version.sha256)
  if (asset.sha256) knownShas.add(asset.sha256)
}

const plan = []
const reused = []
const warnings = []
const skippedUnconfirmed = []
let confirmedTasks = 0
let layersTotal = 0

for (const task of manifest.tasks || []) {
  const decisions = Array.isArray(task.decisions) ? task.decisions : []
  if (decisions.length === 0) continue
  confirmedTasks++
  const layerStage = (task.stages || []).find((stage) => stage.id === 'layers')
  for (const decision of decisions) {
    const snapshot = Array.isArray(decision.snapshot) ? decision.snapshot : []
    for (const item of snapshot) {
      layersTotal++
      const result = ((layerStage && layerStage.results) || []).find((row) => row.id === item.resultId)
      const layer = result && (result.layers || []).find((row) => row.index === item.index)
      if (!result || !layer) {
        warnings.push(`${task.id}/${decision.id} ${item.resultId}#${item.index}：轮次或层不存在`)
        continue
      }
      const abs = layerAbsPath(workspaceDir, result, layer)
      if (!fs.existsSync(abs)) {
        warnings.push(`${task.id}/${decision.id} ${item.resultId}#${item.index}：文件不存在 ${abs}`)
        continue
      }
      const sha = sha256File(abs)
      const record = { taskId: task.id, decisionId: decision.id, resultId: item.resultId, index: item.index, abs, sha }
      if (knownShas.has(sha)) {
        reused.push(record)
      } else {
        knownShas.add(sha)
        plan.push(record)
      }
    }
  }
}

console.log(`工作区：${workspaceDir}`)
console.log(`任务总数：${(manifest.tasks || []).length}；有确认记录：${confirmedTasks} 个；确认快照层：${layersTotal} 层`)
console.log(`将新建资产：${plan.length}；复用已有：${reused.length}；缺失/警告：${warnings.length}`)
for (const row of plan) console.log(`  + ${row.taskId}/${row.resultId}#${row.index}  ${path.basename(row.abs)}  sha=${row.sha.slice(0, 8)}`)
for (const row of warnings) console.log(`  ! ${row}`)

if (!apply) {
  if (plan.length) console.log('dry-run：未写盘；加 --apply 执行')
  process.exit(0)
}

if (plan.length === 0) {
  console.log('没有需要补登记的资产。')
  process.exit(0)
}

const backupDir = path.join(workspaceDir, '.assetstudio', 'backups')
fs.mkdirSync(backupDir, { recursive: true })
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const indexFile = path.join(workspaceDir, '.assetstudio', 'assets.json')
if (fs.existsSync(indexFile)) {
  const backup = path.join(backupDir, `workspace.assets-backfill-${stamp}.json`)
  fs.copyFileSync(indexFile, backup)
  console.log('已备份：' + backup)
}

let created = 0
for (const row of plan) {
  try {
    const result = registerAssetFromLayer(workspaceDir, row.taskId, row.resultId, row.index, {
      alias: null, name: '', role: 'ref', status: 'draft',
    })
    if (result.created) created++
    console.log(`  + ${row.taskId}/${row.resultId}#${row.index} → ${result.asset.id}${result.created ? '' : '（复用）'}`)
  } catch (failure) {
    warnings.push(`${row.taskId}/${row.resultId}#${row.index}：${String((failure && failure.message) || failure)}`)
  }
}
console.log(`已写盘：新建 ${created} 个资产；警告 ${warnings.length}`)
if (warnings.length) for (const row of warnings) console.log('  ! ' + row)
