/**
 * 系统类路由（文件 / 编辑器 / 日志 / 模板 / 图片 / 自检 / git 状态）。
 * 拆自 routes.js（P1）：每个方法就是原来的 if 分支块，逻辑未改；公共 helper 由 deps 注入。
 */
import { execFile, spawn } from 'node:child_process'
import { appendFile, readFile } from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'

import { DEFAULT_TEMPLATE, listTemplates } from '../../core/templates.js'
import { listDeliverableTypes } from '../../domain/deliverables.js'
import { spriteEditPulse } from '../../domain/sprite-frame-edit.js'
import { commitWorkspace } from '../../core/workspace.js'
import { AUDIO_EXT } from '../../core/audio-assets.js'
import { FONT_EXT } from '../../core/font-assets.js'
import { doctor } from '../../ops/doctor.js'
import { buildGitState } from '../gitstate.js'
import { recordPerf } from '../../core/perf.js'

export function createSystemOps(deps) {
  const {
    json, sessionOf, readPointer, readRegistry, getConfig, setConfig,
    publicConfig, editorCandidates, allowedRoots, allowExtraRoot, readImageFile, mimeOf,
    HEADERS, CLIENT_LOG, slugify, allowPath, readWorkspaceManifest, taskSummary,
    listImages,
  } = deps
  void execFile; void appendFile; void fs; void path

  return {
    async status({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const changed = await new Promise((resolve) => {
          execFile('git', ['-C', pointer.path, 'status', '--porcelain'], { timeout: 8000, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (error, stdout) => {
            if (error) { resolve(null); return }
            const lines = String(stdout || '').split(/\r?\n/).filter((line) => line.trim() !== '')
            resolve(lines)
          })
        })
        if (changed === null) return json({ ok: false, git: false, files: [], count: 0, error: 'git 不可用或不是仓库' })
        return json({ ok: true, git: true, count: changed.length, files: changed.slice(0, 40) })
    },

    async gitstate({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const run = (args) => new Promise((resolve) => {
            execFile('git', ['-C', pointer.path, ...args], { timeout: 8000, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (error, stdout) => {
                resolve(error ? null : String(stdout || ''))
            })
        })
        const [statusText, headText] = await Promise.all([run(['status', '--porcelain']), run(['rev-parse', '--short', 'HEAD'])])
        const spriteEditSig = spriteEditPulse(pointer.path)
        if (statusText === null) return json({ ok: false, git: false, head: '', revision: null, dirty: false, count: 0, files: [], spriteEditSig, error: 'git 不可用或不是仓库' })
        const manifest = readWorkspaceManifest(pointer.path)
        const state = buildGitState(pointer.path, statusText, headText === null ? '' : headText.trim(), manifest && manifest.revision)
        return json({ ...state, spriteEditSig })
    },

    async commit({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const message = String(body.message || '').trim() || 'manual: 外部编辑后提交'
        const commit = await commitWorkspace(pointer.path, message)
        return json({ ok: commit.ok === true, message: commit.ok ? '已提交' : commit.message, detail: commit.detail || '' })
    },

    async editors({ request, url, body }) {
        // 预置常见图像编辑器：能探测到的排在前面，用户也可以自己填
        // 候选只从"配置 > PATH 命令名 > SystemRoot 计算"来，不写死本机安装路径
        const candidates = editorCandidates()
        const found = candidates.filter((item) => fs.existsSync(item.path))
        const cfg = getConfig()
        const current = String(cfg.editorPath || '')
        if (current !== '' && !found.some((item) => item.path === current)) found.unshift({ name: '当前配置', path: current, args: cfg.editorArgs || '{file}' })
        return json({ ok: true, editors: found, current })
    },

    async editor({ request, url, body }) {
        if (request.method === 'POST') {
          const next = {}
          if (typeof body.editorPath === 'string') next.editorPath = body.editorPath.trim()
                  if (typeof body.editorArgs === 'string') next.editorArgs = body.editorArgs
          const saved = setConfig(next)
          return json({ ok: true, editorPath: saved.editorPath || '', editorArgs: saved.editorArgs || '{file}' })
        }
        const cfg = getConfig()
        return json({ ok: true, editorPath: cfg.editorPath || '', editorArgs: cfg.editorArgs || '{file}' })
    },

    async osopen({ request, url, body }) {
        if (request.method !== 'POST') return json({ error: 'open 需要 POST' }, 400)
        const cfg = getConfig()
        const target = String(body.path || '')
        const mode = String(body.mode || 'editor')
        if (target === '') return json({ error: '缺少 path' }, 400)
        const abs = path.resolve(target)
        // 只允许工作区 / 素材库 / 数据目录里的文件，避免被诱导打开任意文件
        if (!allowPath(abs)) return json({ error: '路径不在允许范围：' + abs }, 403)
        try {
          if (mode === 'folder') {
            spawn('explorer.exe', ['/select,', abs], { detached: true, stdio: 'ignore' }).unref()
            return json({ ok: true, mode, opened: abs })
          }
          if (mode === 'default') {
            spawn('cmd.exe', ['/c', 'start', '', abs], { detached: true, stdio: 'ignore' }).unref()
            return json({ ok: true, mode, opened: abs })
          }
          // mode === 'editor'
          const editor = String(cfg.editorPath || '').trim()
          if (editor === '') return json({ error: '还没配置编辑器：请在面板右上角「设置」里填 exe 路径' }, 400)
          const template = String(cfg.editorArgs || '{file}')
          const args = template.split(/\s+/).filter((item) => item !== '').map((item) => item.split('{file}').join(abs))
          if (!args.some((item) => item.includes(abs))) args.push(abs)
          spawn(editor, args, { detached: true, stdio: 'ignore' }).unref()
          return json({ ok: true, mode: 'editor', editor, opened: abs })
        } catch (error) {
          return json({ error: '启动失败：' + String((error && error.message) || error) }, 500)
        }
    },

    async fileinfo({ request, url, body }) {
        const sessionId = sessionOf(url, body)
        const target = path.resolve(String(url.searchParams.get('path') || body.path || ''))
        if (!sessionId) return json({ error: '缺少 session' }, 400)
        if (target === '' || !allowPath(target)) return json({ error: '路径不在允许范围' }, 403)
        const pointer = readPointer(sessionId)
        if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
        const relative = path.relative(pointer.path, target).split(path.sep).join('/')
        if (relative.startsWith('..')) return json({ error: '文件不在当前工作区里' }, 400)
        const run = (args) => new Promise((resolve) => {
          execFile('git', ['-C', pointer.path, ...args], { timeout: 8000, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, (error, stdout) => resolve(error ? '' : String(stdout || '').trim()))
        })
        const tracked = (await run(['ls-files', '--error-unmatch', '--', relative])) !== ''
        let lfs = false
        let head = null
        if (tracked) {
          const blobHead = await run(['show', 'HEAD:' + relative])
          lfs = blobHead.startsWith('version https://git-lfs.github.com')
          const logLine = await run(['log', '-1', '--format=%h%x1f%aI%x1f%s', '--', relative])
          if (logLine !== '') {
            const [hash, at, subject] = logLine.split('\x1f')
            head = { hash, at, subject }
          }
        }
        const status = await run(['status', '--porcelain', '--', relative])
        const state = status === '' ? (tracked ? 'committed' : 'untracked') : (tracked ? 'modified' : 'untracked')
        return json({ ok: true, path: relative, tracked, lfs, state, head, bytes: fs.existsSync(target) ? fs.statSync(target).size : 0 })
    },

    async ls({ request, url, body }) {
        const dir = url.searchParams.get('dir') || body.dir
        if (!dir) return json({ error: '缺少 dir' }, 400)
        try {
          const kind = String(url.searchParams.get('kind') || body.kind || '')
          const listed = kind === 'audio' ? listImages(String(dir), 200, AUDIO_EXT) : kind === 'font' ? listImages(String(dir), 200, FONT_EXT) : listImages(String(dir))
          // 用户明确选了这个目录，之后允许从中读图（缩略图）
          allowExtraRoot(listed.dir)
          return json({ ok: true, dir: listed.dir, files: listed.files })
        } catch (error) {
          return json({ error: String((error && error.message) || error) }, 400)
        }
    },

    async recent({ request, url, body }) {
        // 最近用过的参考图（按任务里记录的来源路径去重），供面板弹窗直接复用
        const sessionId = sessionOf(url, body)
        const pointer = sessionId ? readPointer(sessionId) : null
        const seen = new Map()
        const collect = (workspaceDir) => {
          const manifest = readWorkspaceManifest(workspaceDir)
          if (manifest === null) return
          for (const task of manifest.tasks || []) {
            const ref = task.reference
            // 旧记录用 original，新记录用 sourcePath，两种都认
            const source = ref && (ref.sourcePath || ref.original)
            if (!source) continue
            if (seen.has(source)) continue
            seen.set(source, {
              name: source.split(/[\\/]/).pop(),
              abs: source,
              from: task.id,
              at: ref.addedAt || '',
            })
          }
        }
        if (pointer !== null) collect(pointer.path)
        for (const entry of readRegistry().recent) if (pointer === null || entry.path !== pointer.path) collect(entry.path)
        // 最近参考图所在的目录也放行，缩略图才读得到
        for (const file of seen.values()) allowExtraRoot(path.dirname(String(file.abs)))
        return json({ ok: true, files: [...seen.values()].slice(0, 30) })
    },

    async templates({ request, url, body }) {
        return json({ ok: true, templates: listTemplates(), defaultTemplate: DEFAULT_TEMPLATE })
    },

    async deliverabletypes({ request, url, body }) {
        return json({ ok: true, types: listDeliverableTypes() })
    },

    async doctor({ request, url, body }) {
        let workspaceDir = ''
        try {
          const sessionId = sessionOf(url, body)
          const pointer = sessionId ? readPointer(sessionId) : null
          if (pointer) workspaceDir = pointer.path
        } catch (error) { workspaceDir = '' }
        const report = await doctor({ workspaceDir })
        return json({ ok: true, ...report })
    },

    async textfile({ request, url, body }) {
        const target = path.resolve(String(url.searchParams.get('path') || body.path || ''))
        if (!allowPath(target)) return json({ error: '路径不在允许范围：' + target }, 403)
        if (!fs.existsSync(target)) return json({ error: '文件不存在：' + target }, 404)
        const stat = fs.statSync(target)
        const cap = 512 * 1024
        const ext = path.extname(target).toLowerCase()
        const raw = fs.readFileSync(target, 'utf8')
        let text = raw
        let formatted = false
        if (ext === '.json') {
          try { text = JSON.stringify(JSON.parse(raw), null, 2); formatted = true } catch (parseError) { /* 解析失败就显示原文 */ }
        }
        return json({ ok: true, text: text.slice(0, cap), bytes: stat.size, truncated: raw.length > cap, formatted, ext })
    },

    async clientlog({ request, url, body }) {
        if (request.method === 'POST') {
          const line = JSON.stringify({ at: new Date().toISOString(), source: body.source || '', port: body.port || '', stage: body.stage, message: body.message }) + '\n'
          await appendFile(CLIENT_LOG, line, 'utf8')
          if (String(body.stage || '').startsWith('perf:')) {
            try {
              const sample = JSON.parse(String(body.message || '{}'))
              recordPerf({ source: 'client', kind: sample.kind || 'fetch', op: String(body.stage).slice(5), ms: sample.ms, bytes: sample.bytes, ok: sample.ok !== false, status: sample.http || 0, at: Date.now(), ...(sample.detail ? { detail: sample.detail } : {}) })
            } catch (failure) { /* 诊断日志不影响 clientlog 响应 */ }
          }
          return json({ ok: true })
        }
        try {
          return new Response(await readFile(CLIENT_LOG, 'utf8'), { headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } })
        } catch {
          return new Response('', { headers: HEADERS })
        }
    },

    async image({ request, url, body }) {
        return await readImageFile(url.searchParams.get('path'), request)
    },
  }
}
