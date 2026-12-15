#!/usr/bin/env node
/**
 * 路径卫生检查：插件代码里不许出现真实物理路径。
 *
 * 规则（spec/00-principles.md §9.5 / §9.6）：
 *   代码层（lib/ engines/ tools/ index.js client.js）只能出现"计算出来的路径"
 *   —— 来自配置、环境变量、`os.homedir()`、`process.env.SystemRoot` 之类；
 *   不许写死盘符路径、用户目录路径、/mnt/… 挂载路径
 *
 * 真实路径属于**持久层**（工作区清单、用户配置），不进仓库。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

const CODE_DIRS = ['lib', path.join('engines'), 'tools']
const CODE_FILES = ['index.js', 'client.js']
const EXTS = new Set(['.js', '.mjs', '.cjs', '.py', '.json'])

/** 真·盘符绝对路径：字母 + 冒号 + 反斜杠/斜杠。排除 URL 里的 http: 之类。 */
const DRIVE = /(^|[^A-Za-z0-9])([A-Za-z]):[\\/]/
const HOME_PATHS = /Users[\\/][A-Za-z0-9._-]+[\\/]/i
const MOUNT = /\/mnt\/[a-z]+/i

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (EXTS.has(path.extname(entry.name).toLowerCase())) out.push(full)
  }
  return out
}

const files = []
for (const dir of CODE_DIRS) walk(path.join(root, dir), files)
for (const file of CODE_FILES) if (fs.existsSync(path.join(root, file))) files.push(path.join(root, file))

const findings = []
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  lines.forEach((line, index) => {
    // 跳过注释里明显的示例占位（<…>、盘符占位符 ${…}）
    if (line.includes('path-lint: ignore')) return
    const probe = line.replace(/`[^`]*`/g, '')
    if (DRIVE.test(probe) || HOME_PATHS.test(probe) || MOUNT.test(probe)) {
      findings.push({ file: path.relative(root, file), line: index + 1, text: line.trim().slice(0, 100) })
    }
  })
}

if (findings.length === 0) {
  console.log('PATH LINT OK：' + files.length + ' 个代码文件里没有写死的物理路径')
  process.exitCode = 0
} else {
  console.log('PATH LINT FAIL：' + findings.length + ' 处写死的物理路径（应移到配置/持久层）')
  for (const item of findings.slice(0, 20)) console.log('  ' + item.file + ':' + item.line + '  ' + item.text)
  process.exitCode = 1
}
