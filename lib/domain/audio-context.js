/**
 * 音频轮次的通用上下文（B-73 / 5.41.9）。
 *
 * 只存“说明 + 引用”，不解释业务含义；不是句子/take/gap 的领域结构。
 *   { title?, note?, fields?: [{label,value}], refs?: [assetRef | audioRef] }
 *   assetRef = { kind:'asset', assetId, version?, label? }
 *   audioRef = { kind:'audio', resultId, index, label? }
 *
 * 这些内容只做审阅/溯源，不参与音频 deliverable digest；改它不会让旧确认/导出过期。
 * 所有文本按纯文本渲染，长度有上限（长文本由 UI 弹窗显示）。
 */
import fs from 'node:fs'
import path from 'node:path'

import { sha256File } from '../core/artifacts.js'
import { readAssetIndex } from '../core/assets.js'

export const AUDIO_CONTEXT_LIMITS = { title: 200, note: 20000, fieldLabel: 80, fieldValue: 8000, refs: 16, noteItem: 4000 }

function clip(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max)
}

function assetVersionOf(workspaceDir, assetId, version) {
  const index = readAssetIndex(workspaceDir)
  const asset = (index.assets || []).find((item) => String(item.id) === String(assetId)) || null
  if (!asset) return null
  const wanted = version === undefined || version === null || version === '' ? Number(asset.currentVersion) : Number(version)
  const row = (asset.versions || []).find((item) => Number(item.version) === wanted) || null
  if (!row) return null
  return { asset, version: Number(row.version), row }
}

function roundOf(task, resultId) {
  return ((task && task.stages) || []).find((stage) => stage.id === 'layers')?.results?.find((row) => String(row.id) === String(resultId)) || null
}

function itemOf(round, index) {
  return round ? (round.audios || []).find((row) => Number(row.index) === Number(index)) || null : null
}

function audioRefAbs(workspaceDir, round, item) {
  const rel = String(item.path || '')
  if (path.isAbsolute(rel)) return rel
  return rel.split('/')[0] === 'tasks' ? path.join(workspaceDir, rel) : path.join(workspaceDir, round.dir || '', rel)
}

/** 校验 + 规范化（只保留已知键）；refs 必须指向现有 audio asset 版本或已有轮次音频。 */
export function normalizeAudioContext(raw, { workspaceDir, task } = {}) {
  if (raw === null || raw === undefined) return null
  let input = raw
  if (typeof input === 'string') input = { note: input }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('context 必须是对象：{title?, note?, fields?, refs?}')
  const out = {}
  if (input.title !== undefined) {
    const title = clip(input.title, AUDIO_CONTEXT_LIMITS.title)
    if (title !== '') out.title = title
  }
  if (input.note !== undefined) {
    const note = clip(input.note, AUDIO_CONTEXT_LIMITS.note)
    if (note !== '') out.note = note
  }
  if (input.fields !== undefined) {
    if (!Array.isArray(input.fields)) throw new Error('context.fields 必须是 [{label,value}] 数组')
    const fields = []
    for (let i = 0; i < input.fields.length && fields.length < 32; i += 1) {
      const row = input.fields[i] || {}
      const label = clip(row.label, AUDIO_CONTEXT_LIMITS.fieldLabel)
      const value = clip(row.value, AUDIO_CONTEXT_LIMITS.fieldValue)
      if (label === '' || value === '') continue
      fields.push({ label, value })
    }
    if (fields.length) out.fields = fields
  }
  if (input.refs !== undefined) {
    if (!Array.isArray(input.refs)) throw new Error('context.refs 必须是数组')
    const refs = []
    for (let i = 0; i < input.refs.length && refs.length < AUDIO_CONTEXT_LIMITS.refs; i += 1) {
      const rawRef = input.refs[i] || {}
      if (rawRef.kind === 'asset') {
        const assetId = String(rawRef.assetId || '').trim()
        if (assetId === '') throw new Error('context.refs[].kind=asset 需要 assetId')
        const found = assetVersionOf(workspaceDir, assetId, rawRef.version)
        if (!found) throw new Error('参考音频 asset 不存在或没有这个版本：' + assetId + (rawRef.version !== undefined ? '@' + rawRef.version : ''))
        if (found.asset.assetType !== 'audio') throw new Error('参考音频 asset 不是 audio：' + assetId + '（assetType=' + String(found.asset.assetType || 'image') + '）')
        refs.push({ kind: 'asset', assetId: found.asset.id, version: found.version, ...(clip(rawRef.label, 120) ? { label: clip(rawRef.label, 120) } : {}) })
      } else if (rawRef.kind === 'audio') {
        const resultId = String(rawRef.resultId || '').trim()
        const index = Number(rawRef.index)
        const round = roundOf(task, resultId)
        const item = itemOf(round, index)
        if (!resultId || !Number.isInteger(index) || !item) throw new Error('context.refs[] 的轮次音频不存在：' + resultId + '#' + rawRef.index)
        refs.push({ kind: 'audio', resultId: round.id, index, ...(clip(rawRef.label, 120) ? { label: clip(rawRef.label, 120) } : {}) })
      } else {
        throw new Error('context.refs[] 只支持 kind=asset|audio：' + String(rawRef.kind || ''))
      }
    }
    if (refs.length) out.refs = refs
  }
  return Object.keys(out).length ? out : null
}

/** 给读面/UI 解析引用为可展示事实（abs/sha/时长/存在性）。不改文档。 */
export function resolveAudioContext(workspaceDir, task, raw) {
  if (!raw || typeof raw !== 'object') return null
  const copy = { ...raw }
  if (Array.isArray(raw.fields)) copy.fields = raw.fields.map((item) => ({ ...item }))
  if (Array.isArray(raw.refs)) {
    copy.refs = raw.refs.map((ref) => {
      if (ref.kind === 'asset') {
        const found = assetVersionOf(workspaceDir, ref.assetId, ref.version)
        if (!found) return { ...ref, exists: false, missing: true, abs: '', sha256: '', durationMs: 0 }
        const row = found.row || {}
        const abs = path.join(workspaceDir, String(row.file || ''))
        const exists = Boolean(abs) && fs.existsSync(abs)
        let actualSha256 = ''
        try { actualSha256 = exists ? sha256File(abs) : '' } catch (error) { actualSha256 = '' }
        return {
          ...ref, exists, missing: !exists, abs, actualSha256,
          sha256: String(row.sha256 || ''), durationMs: Number(row.durationMs) || Number(row.seconds * 1000) || 0,
          sampleRate: row.sampleRate || null, channels: row.channels || null,
          assetType: found.asset.assetType || '',
          name: String(found.asset.name || found.asset.alias || found.asset.id),
          alias: String(found.asset.alias || ''),
        }
      }
      if (ref.kind === 'audio') {
        const round = roundOf(task, ref.resultId)
        const item = itemOf(round, ref.index)
        if (!item) return { ...ref, exists: false, missing: true, abs: '', sha256: '', durationMs: 0 }
        const abs = audioRefAbs(workspaceDir, round, item)
        const exists = Boolean(abs) && fs.existsSync(abs)
        let actualSha256 = ''
        try { actualSha256 = exists ? sha256File(abs) : '' } catch (error) { actualSha256 = '' }
        return {
          ...ref, exists, missing: !exists, abs, actualSha256,
          name: String(item.name || ''), path: String(item.path || ''),
          sha256: String(item.sha256 || ''), durationMs: Number(item.durationMs) || 0,
          sampleRate: item.sampleRate || null, channels: item.channels || null,
        }
      }
      return { ...ref, exists: false, missing: true }
    })
  }
  return copy
}

export function normalizeAudioNote(raw) {
  return clip(raw, AUDIO_CONTEXT_LIMITS.noteItem)
}
