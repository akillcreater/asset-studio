/**
 * workspace/manifest —— 拆自 lib/core/workspace.js（P3）。
 * 函数体原样搬运；跨模块依赖用显式 import，对外仍由 lib/core/workspace.js（barrel）统一导出。
 */
import fs from 'node:fs'
import path from 'node:path'
import { SCHEMA_VERSION, assertReadable, migrateManifest, needsMigration } from '../migrations.js'
import { LEGACY_MANIFEST_DIR, MANIFEST_DIR, MANIFEST_NAME, STAGES, newId, nowIso, readJson, writeAtomic } from './shared.js'
import { readPointer, registerWorkspace } from './pointer.js'
import { GITATTRIBUTES, GITIGNORE, git, gitTopLevel } from './git.js'
import { ensureWorkbench } from './workbench.js'

/**
 * 老工作区（.layerstudio）自动迁移到 .assetstudio：
 * 读清单前如果新目录不存在而旧目录在，就把旧目录整体改名过去（跨设备失败则复制）。
 * 迁移失败不阻塞读取——继续按旧路径读，只是下次写会落到新目录。
 */
function migrateLegacyManifestDir(workspaceDir) {
  const next = path.join(workspaceDir, MANIFEST_DIR)
  const legacy = path.join(workspaceDir, LEGACY_MANIFEST_DIR)
  try {
    if (fs.existsSync(next) || !fs.existsSync(legacy)) return
    try {
      fs.renameSync(legacy, next)
    } catch (error) {
      fs.cpSync(legacy, next, { recursive: true })
    }
    console.log('[asset-studio] 工作区元数据已迁移：' + LEGACY_MANIFEST_DIR + ' → ' + MANIFEST_DIR + '（' + workspaceDir + '）')
  } catch (error) {
    console.log('[asset-studio] 工作区元数据迁移失败（继续用旧目录读）：' + String((error && error.message) || error))
  }
}

function manifestPath(workspaceDir) {
  return path.join(workspaceDir, MANIFEST_DIR, MANIFEST_NAME)
}


/**
 * 老数据兜底：早期能力轮次没写 dir，导致面板/导出拼不出层文件绝对路径（404）。
 * 这里只做**内存内**修正（不写盘），规则：tasks/<taskId>/<stageId>/<resultId>。
 */
function normalizeResultDirs(doc) {
  for (const task of doc.tasks || []) {
    for (const stage of task.stages || []) {
      for (const result of stage.results || []) {
        if ((!result.dir || result.dir === '') && result.id) {
          result.dir = path.posix.join('tasks', task.id, stage.id, result.id)
        }
        // 层路径统一成"工作区相对"：面板用它与 git status 的路径比对（判断是否未提交）
        for (const layer of result.layers || []) {
          const rel = String(layer.path || '')
          if (rel === '' || path.isAbsolute(rel) || rel.split('/')[0] === 'tasks') continue
          layer.path = path.posix.join(result.dir, rel)
        }
      }
    }
  }
  return doc
}

/** 读清单；读不到返回 null（目录存在但没有清单 = 待接管）。 */
function readManifest(workspaceDir) {
  migrateLegacyManifestDir(workspaceDir)
  let doc = readJson(manifestPath(workspaceDir), null)
  if (doc === null || typeof doc !== 'object') {
    // 迁移失败时的回落：老路径还能读就继续读（写会落到新目录，operator 可以之后手动迁移）
    doc = readJson(path.join(workspaceDir, LEGACY_MANIFEST_DIR, MANIFEST_NAME), null)
  }
  if (doc === null || typeof doc !== 'object') return null
  // 比插件更新的工作区拒绝读写，避免"尽力而为"地写坏
  assertReadable(doc)
  return normalizeResultDirs(doc)
}


/** 迁移前备份清单到 .assetstudio/backups/（保留最近 8 份）。失败不阻塞迁移，但要写日志。 */
function backupManifest(workspaceDir, doc) {
  try {
    const dir = path.join(workspaceDir, MANIFEST_DIR, 'backups')
    fs.mkdirSync(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const from = Number((doc && doc.schemaVersion) || 1)
    const file = path.join(dir, 'workspace-v' + from + '-' + stamp + '.json')
    fs.writeFileSync(file, JSON.stringify(doc, null, 2), 'utf8')
    // 只留最近 8 份，避免无限堆积
    const all = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
    for (const name of all.slice(0, Math.max(0, all.length - 8))) {
      try { fs.unlinkSync(path.join(dir, name)) } catch { /* 删不掉就算了 */ }
    }
    return file
  } catch {
    return ''
  }
}


/**
 * 就地升级 schema（幂等）。返回是否发生了迁移，调用方负责随后提交。
 * @returns {{migrated:boolean, from:number, to:number, revision:number, notes:string[]}}
 */
function ensureSchema(workspaceDir) {
  // 路线表：显式写入默认（不是运行时隐式兜底），之后由工作区自己维护
  try { ensureRouting(workspaceDir) } catch (error) { /* 目录可能还不存在 */ }
  const current = readJson(manifestPath(workspaceDir), null)
  if (current === null || typeof current !== 'object') throw new Error(`不是工作区：${workspaceDir}`)
  assertReadable(current)
  if (!needsMigration(current)) {
    return { migrated: false, from: Number(current.schemaVersion || 1), to: SCHEMA_VERSION, revision: Number(current.revision || 0), notes: [] }
  }
  // 迁移前先备份原清单：万一迁移写坏，至少能人工回滚
  backupManifest(workspaceDir, current)
  const result = migrateManifest(current)
  const written = writeManifest(workspaceDir, result.manifest, Number(current.revision || 0))
  return { migrated: true, from: result.from, to: result.to, revision: written.revision, notes: result.notes }
}


/** 写清单：先补迁移（保证写入的永远是完整 schema），再校验 revision，成功则版本 +1。 */
function writeManifest(workspaceDir, doc, expectedRevision) {
  const current = readManifest(workspaceDir)
  const currentRevision = current === null ? 0 : Number(current.revision || 0)
  if (expectedRevision !== undefined && expectedRevision !== null && Number(expectedRevision) !== currentRevision) {
    throw new Error(`版本过期：当前 revision=${currentRevision}，你带的是 ${expectedRevision}。请重读后重试。`)
  }
  // 传入的 doc 可能来自旧形状（缺模板字段）——写入前统一补全
  const base = { ...doc, schemaVersion: Number(current && current.schemaVersion || doc.schemaVersion || 1) }
  const migrated = migrateManifest(base)
  const next = { ...migrated.manifest, schemaVersion: SCHEMA_VERSION, revision: currentRevision + 1, updatedAt: nowIso() }
  writeAtomic(manifestPath(workspaceDir), JSON.stringify(next, null, 2))
  return next
}

/* ---------------- 登记册 / 指针 ---------------- */


/**
 * 解析会话当前的工作区。没有指针就明确报错，绝不猜默认值。
 * @returns {{workspaceDir: string, manifest: object, pointer: object}}
 */
function resolveWorkspace(sessionId) {
  const pointer = readPointer(sessionId)
  if (pointer === null) {
    throw new Error(
      '这个会话还没有指定工作区。两条路：' +
      '① workspace_create({name}) 新建一个；' +
      '② workspace_open({dir}) 用已有目录。' +
      '也可以让用户在面板里选目录。',
    )
  }
  const manifest = readManifest(pointer.path)
  if (manifest === null) {
    throw new Error(`会话指向的目录里没有工作区清单：${pointer.path}（可能被删除或未初始化）。请重新 workspace_open 或 workspace_create。`)
  }
  const schema = ensureSchema(pointer.path)
  return { workspaceDir: pointer.path, manifest: readManifest(pointer.path), pointer, schema }
}

/* ---------------- 创建 / 打开 ---------------- */


/** 空目录或只有 .git → 可以安全创建。 */
function isEffectivelyEmpty(dir) {
  try {
    const entries = fs.readdirSync(dir).filter((name) => name !== '.git' && name !== '.assetstudio')
    return entries.length === 0
  } catch {
    return true
  }
}


/**
 * 创建工作区：脚手架 + 清单 + 可选 git（LFS 规则先于首次 add）。
 * @returns {{workspaceDir, manifest, git: object}}
 */
async function createWorkspace({ dir, name, setBy, useGit = true }) {
  const target = path.resolve(String(dir))
  fs.mkdirSync(target, { recursive: true })
  if (!isEffectivelyEmpty(target)) {
    throw new Error(`目录不是空的，拒绝直接创建：${target}。已有内容请改用 workspace_adopt 或换一个空目录。`)
  }
  fs.mkdirSync(path.join(target, MANIFEST_DIR), { recursive: true })
  fs.mkdirSync(path.join(target, 'refs'), { recursive: true })
  fs.mkdirSync(path.join(target, 'tasks'), { recursive: true })

  const workspaceId = newId('ws')
  const doc = {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    workspaceId,
    name: name || path.basename(target),
    createdAt: nowIso(),
    createdBy: setBy || 'agent',
    stages: STAGES.slice(),
    git: { enabled: false },
    tasks: [],
  }
  const written = writeManifest(target, doc)

  // 新工作区默认走插件内置实现：不写的话第一次 task_run 会报"没有登记路线"
  try { ensureRouting(target) } catch (error) { /* 路线表写不了不阻塞建区 */ }
  try { ensureWorkbench(target) } catch (error) { /* 工作台只是过程区，建不了不阻塞建区 */ }

  let gitInfo = { enabled: false, reason: 'disabled' }
  if (useGit) {
    const top = await gitTopLevel(target)
    if (top !== '') {
      gitInfo = { enabled: false, reason: `nested:${top}` }
    } else {
      fs.writeFileSync(path.join(target, '.gitattributes'), GITATTRIBUTES, 'utf8')
      fs.writeFileSync(path.join(target, '.gitignore'), GITIGNORE, 'utf8')
      const init = await git(target, ['init', '-b', 'main'])
      if (!init.ok) {
        gitInfo = { enabled: false, reason: `init-failed:${init.stderr || init.error}` }
      } else {
        const longpaths = await git(target, ['config', 'core.longpaths', 'true'])
        await git(target, ['add', '-A'])
        const commit = await git(target, ['commit', '-m', `init workspace ${workspaceId}`])
        gitInfo = {
          enabled: commit.ok,
          branch: 'main',
          longpaths: longpaths.ok,
          reason: commit.ok ? '' : `commit-failed:${commit.stderr || commit.error}`,
        }
      }
    }
  }

  const final = writeManifest(target, { ...written, git: gitInfo })
  registerWorkspace(target, workspaceId, final.name, setBy)
  return { workspaceDir: target, manifest: final, git: gitInfo }
}


/** 打开已有工作区（必须有清单）。 */
function openWorkspace({ dir, setBy }) {
  const target = path.resolve(String(dir))
  if (!fs.existsSync(target)) throw new Error(`目录不存在：${target}`)
  const manifest = readManifest(target)
  if (manifest === null) {
    throw new Error(`这个目录还不是工作区（缺 ${MANIFEST_DIR}/${MANIFEST_NAME}）：${target}。新建请用 workspace_create，接管已有目录请用 workspace_adopt。`)
  }
  registerWorkspace(target, manifest.workspaceId, manifest.name, setBy)
  const schema = ensureSchema(target)
  try { ensureWorkbench(target) } catch (error) { /* 旧工作区补工作台失败不阻塞打开 */ }
  return { workspaceDir: target, manifest: readManifest(target), schema }
}

/* ---------------- 任务 ---------------- */


/**
 * 接管一个已有内容的目录：只登记、不搬动/不删除用户文件。
 * 不是 git 仓库时初始化，但只提交清单与属性文件，用户既有文件保持未跟踪。
 */
async function adoptWorkspace({ dir, name, setBy }) {
  const target = path.resolve(String(dir))
  if (!fs.existsSync(target)) throw new Error(`目录不存在：${target}`)
  if (readManifest(target) !== null) throw new Error(`这个目录已经是工作区：${target}。请用 workspace_open。`)

  fs.mkdirSync(path.join(target, MANIFEST_DIR), { recursive: true })
  const workspaceId = newId('ws')
  const written = writeManifest(target, {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    workspaceId,
    name: name || path.basename(target),
    createdAt: nowIso(),
    createdBy: setBy || 'agent',
    adopted: true,
    stages: STAGES.slice(),
    git: { enabled: false },
    tasks: [],
  })

  let gitInfo = { enabled: false, reason: 'existing-repo' }
  const top = await gitTopLevel(target)
  if (top === '') {
    const attr = path.join(target, '.gitattributes')
    if (!fs.existsSync(attr)) fs.writeFileSync(attr, GITATTRIBUTES, 'utf8')
    const ignore = path.join(target, '.gitignore')
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, GITIGNORE, 'utf8')
    const init = await git(target, ['init', '-b', 'main'])
    if (init.ok) {
      await git(target, ['config', 'core.longpaths', 'true'])
      await git(target, ['add', '--', `${MANIFEST_DIR}/${MANIFEST_NAME}`, '.gitattributes', '.gitignore'])
      const commit = await git(target, ['commit', '-m', `adopt workspace ${workspaceId}`])
      gitInfo = { enabled: commit.ok, branch: 'main', adopted: true, reason: commit.ok ? '' : `commit-failed:${commit.stderr}` }
    } else {
      gitInfo = { enabled: false, reason: `init-failed:${init.stderr || init.error}` }
    }
  }

  const final = writeManifest(target, { ...written, git: gitInfo })
  try { ensureWorkbench(target) } catch (error) { /* 工作台只是过程区，建不了不阻塞接管 */ }
  registerWorkspace(target, workspaceId, final.name, setBy)
  return { workspaceDir: target, manifest: final, git: gitInfo }
}



/**
 * 工作区本地配置（机器相关，不进 git）：python / comfyUrl / engineDir / 模型名等。
 * 与全局配置的关系：**工作区优先**，这样同一台机器上不同项目可以用不同解释器。
 */
function localConfigPath(workspaceDir) {
  return path.join(workspaceDir, '.assetstudio', 'local.json')
}


function readLocalConfig(workspaceDir) {
  try {
    const text = fs.readFileSync(localConfigPath(workspaceDir), 'utf8')
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (error) { return {} }
}



/**
 * 确保工作区有路线表：没有就写入 plugin-default（**记录一次**，不是运行时隐式兜底）。
 * 在 create / open / adopt 时调用。
 */
function ensureRouting(workspaceDir) {
  try {
    const file = path.join(workspaceDir, '.assetstudio', 'capabilities.json')
    if (fs.existsSync(file)) return { created: false }
    const routing = {}
    for (const capability of ['split', 'merge', 'export', 'trim', 'clean']) routing[capability] = { use: 'plugin-default' }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify({ schemaVersion: 1, capabilities: routing }, null, 2) + '\n')
    return { created: true }
  } catch (error) { return { created: false, error: String((error && error.message) || error) } }
}


export { adoptWorkspace, backupManifest, createWorkspace, ensureRouting, ensureSchema, isEffectivelyEmpty, localConfigPath, manifestPath, openWorkspace, readLocalConfig, readManifest, resolveWorkspace, writeManifest }
