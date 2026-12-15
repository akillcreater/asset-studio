#!/usr/bin/env node
/**
 * 一次性迁移脚本：只看 schemaVersion，不检查数据形态。
 *
 *   node tools/migrate.cjs <workspace>             # dry-run：只说会做什么
 *   node tools/migrate.cjs <workspace> --apply     # 备份 + 升级 + 写回
 *
 * dry-run 用纯函数 migrateManifest 算一遍，不落盘；apply 走 ensureSchema（内部先备份）。
 */
import path from 'node:path'
import fs from 'node:fs'
import { readManifest, ensureSchema } from '../lib/core/workspace.js'
import { migrateManifest, needsMigration, SCHEMA_VERSION } from '../lib/core/migrations.js'

const args = process.argv.slice(2)
const dirArg = args.find((item) => !item.startsWith('--'))
const apply = args.includes('--apply')
if (!dirArg) {
  console.log('用法：node tools/migrate.cjs <workspace> [--apply]')
  process.exit(2)
}
const dir = path.resolve(dirArg)
const manifest = readManifest(dir)
if (manifest === null) {
  console.log('不是工作区（缺 .assetstudio/workspace.json）：' + dir)
  process.exit(2)
}

const from = Number(manifest.schemaVersion || 1)
console.log('工作区：' + dir)
console.log('当前 schema：' + from + ' · 插件支持：' + SCHEMA_VERSION)
if (!needsMigration(manifest)) {
  console.log('无需迁移')
  process.exit(0)
}

const preview = migrateManifest(manifest)
console.log('将执行：' + (preview.notes.length ? preview.notes.join(', ') : '（无 notes）'))
console.log('目标 schema：' + preview.to)

if (!apply) {
  console.log('（dry-run，未写入；加 --apply 才执行）')
  process.exit(0)
}

const outcome = ensureSchema(dir)
const backups = path.join(dir, '.assetstudio', 'backups')
const latest = fs.existsSync(backups) ? fs.readdirSync(backups).sort().slice(-1)[0] : ''
console.log('已迁移：' + JSON.stringify(outcome.notes || outcome))
console.log('备份：' + (latest ? path.join(backups, latest) : '（无）'))
