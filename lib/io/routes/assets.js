/**
 * 资产池面板路由（P4）：列表 / 更新 / 弃用。
 */
import path from 'node:path'

import { readManifest } from '../../core/workspace.js'
import { capabilitySummary } from '../../domain/context.js'

import { addAssetVersion, archiveAsset, compactAssetForList, getAsset, importAsset, listAssets, registerAssetFromLayer, updateAsset } from '../../core/assets.js'
import { importSpriteBundle, resolveSpriteFrames, spriteThumbFile } from '../../core/sprite-assets.js'
import { readSpriteExportLedger, runSpriteExportCapability } from '../../domain/sprite-export-runner.js'
import { runSpriteImportCapability } from '../../domain/sprite-import-runner.js'
import { applySpriteFrameEdit, beginSpriteFrameEdit, discardSpriteFrameEdit, restoreSpriteFrameRevision } from '../../domain/sprite-frame-edit.js'
import { getAssetCollection, listAssetCollections } from '../../domain/asset-collections.js'
import { findFontAssetUsage } from '../../domain/font-usage.js'

export function createAssetOps(deps) {
  const { sessionOf, readPointer, json, commitWorkspace } = deps

  return {
    async assets({ request, url, body }) {
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      const filters = {
        status: String(body.status || (request.method === 'GET' ? url.searchParams.get('status') || '' : '')),
        role: String(body.role || (request.method === 'GET' ? url.searchParams.get('role') || '' : '')),
        tag: String(body.tag || (request.method === 'GET' ? url.searchParams.get('tag') || '' : '')),
        query: String(body.query || (request.method === 'GET' ? url.searchParams.get('query') || '' : '')),
        assetType: String(body.assetType || (request.method === 'GET' ? url.searchParams.get('assetType') || '' : '')),
      }
      const source = String(body.source || (request.method === 'GET' ? url.searchParams.get('source') || '' : ''))
      const unused = body.unused === true || url.searchParams.get('unused') === 'true'
      const unnamed = body.unnamed === true || url.searchParams.get('unnamed') === 'true'
      const collectionRef = String(body.collection || (request.method === 'GET' ? url.searchParams.get('collection') || '' : '')).trim()
      const collectionView = collectionRef ? getAssetCollection(pointer.path, collectionRef) : null
      const collectionSummary = collectionView ? {
        collectionId: collectionView.collectionId, name: collectionView.name, note: collectionView.note || '', status: collectionView.status,
        itemCount: collectionView.itemCount, warnings: collectionView.warnings || [],
      } : null
      const manifest = readManifest(pointer.path)
      const usedByCounts = new Map()
      const usedByLast = new Map()
      for (const task of (manifest && manifest.tasks) || []) {
        for (const input of task.inputs || []) {
          if (input.removedAt || !input.assetId) continue
          usedByCounts.set(input.assetId, (usedByCounts.get(input.assetId) || 0) + 1)
          const at = String(input.addedAt || '')
          if (at && at > String(usedByLast.get(input.assetId) || '')) usedByLast.set(input.assetId, at)
        }
      }
      const allAssets = listAssets(pointer.path, { includeDeprecated: true })
      const counts = {
        all: allAssets.filter((asset) => asset.status !== 'deprecated').length,
        draft: allAssets.filter((asset) => asset.status === 'draft').length,
        approved: allAssets.filter((asset) => asset.status === 'approved').length,
        deprecated: allAssets.filter((asset) => asset.status === 'deprecated').length,
      }
      const facets = {
        tags: Array.from(new Set(allAssets.flatMap((asset) => asset.tags || []))).sort(),
        sources: Array.from(new Set(allAssets.map((asset) => (asset.source && asset.source.taskId) || '').filter(Boolean))).sort(),
      }
      if (collectionView && filters.status === '') filters.includeDeprecated = true
      let assets = listAssets(pointer.path, filters).map((asset) => {
        const compact = compactAssetForList(asset)
        const thumb = compact.assetType === 'sprite' ? spriteThumbFile(pointer.path, asset) : compact.file
        return { ...compact, abs: thumb ? path.join(pointer.path, thumb) : '', versions: (asset.versions || []).length, shas: (asset.versions || []).map((version) => version.sha256).filter(Boolean), versionShas: (asset.versions || []).map((version) => ({ version: version.version, sha256: version.sha256 })).filter((row) => row.sha256), usedByCount: usedByCounts.get(asset.id) || 0, lastUsedAt: usedByLast.get(asset.id) || '' }
      })
      if (source) assets = assets.filter((asset) => String((asset.source && asset.source.taskId) || '') === source)
      if (unused) assets = assets.filter((asset) => asset.usedByCount === 0)
      if (unnamed) assets = assets.filter((asset) => !String(asset.alias || '').trim() && !String(asset.name || '').trim())
      if (collectionView) {
        const pinned = new Map(collectionView.items.map((item) => [String(item.assetId), item]))
        assets = assets.filter((asset) => pinned.has(String(asset.id))).map((asset) => ({
          ...asset,
          collectionVersion: pinned.get(String(asset.id)).assetVersion,
          collectionVersionOutdated: pinned.get(String(asset.id)).versionOutdated === true,
          ...(pinned.get(String(asset.id)).note ? { collectionNote: pinned.get(String(asset.id)).note } : {}),
        }))
      }
      let collections = []
      try {
        collections = listAssetCollections(pointer.path).map((row) => ({
          collectionId: row.collectionId, name: row.name, note: row.note || '', status: row.status,
          itemCount: row.itemCount, warnings: row.warnings || [],
        }))
      } catch (failure) { collections = [] }
      const spriteImportCapabilities = capabilitySummary(pointer.path)
        .filter((entry) => entry.kind === 'registered' && entry.capabilityKind === 'sprite-import' && !entry.error)
        .map((entry) => ({ name: entry.name, label: String(entry.label || entry.name), scope: entry.scope || 'workspace', paramsHint: entry.paramsHint || {}, scriptName: entry.scriptName || '' }))
      return json({ ok: true, assets, count: assets.length, counts, facets, collections, spriteImportCapabilities, ...(collectionSummary ? { collection: collectionSummary } : {}) })
    },

    async asset({ request, url, body }) {
      if (request.method !== 'POST') return json({ error: 'asset 需要 POST' }, 400)
      const sessionId = sessionOf(url, body)
      if (!sessionId) return json({ error: '缺少 session' }, 400)
      const pointer = readPointer(sessionId)
      if (pointer === null) return json({ error: '这个会话还没有指定工作区' }, 400)
      const assetId = String(body.assetId || '')
      try {
        const action = String(body.action || 'get')
        if (action === 'get') {
          const info = getAsset(pointer.path, assetId)
          const current = (info.versions || []).find((version) => Number(version.version) === Number(info.asset.currentVersion)) || (info.versions || [])[(info.versions || []).length - 1] || {}
          if ((info.asset.assetType || 'image') === 'sprite') {
            const frames = resolveSpriteFrames(pointer.path, current)
            const first = frames.find((frame) => frame.exists) || frames[0] || null
            const exportCapabilities = capabilitySummary(pointer.path)
              .filter((entry) => entry.kind === 'registered' && entry.capabilityKind === 'sprite-export' && !entry.error)
              .map((entry) => ({ id: entry.name, label: String(entry.label || entry.name), paramsHint: entry.paramsHint || {} }))
            const exports = readSpriteExportLedger(pointer.path).exports.filter((row) => row.assetId === info.asset.id)
            return json({ ok: true, asset: info.asset, versions: info.versions, usedBy: info.usedBy, abs: first ? first.abs : '', frames, sprite: { canvas: current.canvas || { w: current.w, h: current.h }, fps: current.fps, loop: current.loop, anchor: current.anchor, digest: current.digest }, exportCapabilities, exports })
          }
          const fontUsage = String(info.asset.assetType || '') === 'font' ? findFontAssetUsage(pointer.path, readManifest(pointer.path), assetId) : undefined
          return json({ ok: true, asset: info.asset, versions: info.versions, usedBy: info.usedBy, abs: current.file ? path.join(pointer.path, current.file) : '', ...(fontUsage ? { fontUsage } : {}) })
        }
        if (action === 'importsprite') {
          const opts = {}
          for (const key of ['alias', 'name', 'role', 'tags', 'status', 'notes', 'sourceKey']) if (body[key] !== undefined) opts[key] = body[key]
          const result = importSpriteBundle(pointer.path, String(body.path || ''), opts)
          const commit = result.versionCreated ? await commitWorkspace(pointer.path, 'asset sprite import ' + result.asset.id + ' v' + result.version.version) : { ok: true, message: '同内容，复用' }
          return json({ ok: true, asset: result.asset, version: result.version, created: result.created, versionCreated: result.versionCreated, digest: result.digest, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        if (action === 'spriteimportcap') {
          if (body.params !== undefined && (body.params === null || typeof body.params !== 'object' || Array.isArray(body.params))) return json({ error: 'params 必须是 JSON 对象' }, 400)
          const { record } = await runSpriteImportCapability({
            workspaceDir: pointer.path, capability: String(body.capability || ''), input: String(body.input || ''), params: body.params || {},
          })
          const commit = await commitWorkspace(pointer.path, 'asset sprite capability import ' + record.id)
          return json({ ok: true, record, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        if (action === 'spriteexport') {
          const { record } = await runSpriteExportCapability({
            workspaceDir: pointer.path, capability: String(body.capability || ''), assetId,
            version: body.version === undefined ? null : Number(body.version), params: body.params || {},
          })
          const commit = await commitWorkspace(pointer.path, 'asset sprite export ' + record.id)
          return json({ ok: true, record, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        if (action === 'spriteeditcopy') {
          return json(beginSpriteFrameEdit({ workspaceDir: pointer.path, sessionId, taskId: String(body.taskId || ''), frameIndex: body.frameIndex }))
        }
        if (action === 'spriteeditapply') {
          return json(await applySpriteFrameEdit({ workspaceDir: pointer.path, sessionId, taskId: String(body.taskId || ''), frameIndex: body.frameIndex }))
        }
        if (action === 'spriteeditdiscard') {
          return json(discardSpriteFrameEdit({ workspaceDir: pointer.path, taskId: String(body.taskId || ''), frameIndex: body.frameIndex }))
        }
        if (action === 'spriteeditrestore') {
          return json(await restoreSpriteFrameRevision({
            workspaceDir: pointer.path, taskId: String(body.taskId || ''), frameIndex: body.frameIndex,
            revision: body.revision, by: body.by === 'agent' ? 'agent' : 'user',
          }))
        }
        if (action === 'register') {
          const result = registerAssetFromLayer(pointer.path, String(body.taskId || ''), String(body.resultId || ''), Number(body.index), {
            alias: body.alias, name: body.name, role: body.role, tags: body.tags, status: body.status, notes: body.notes,
          })
          const commit = result.created ? await commitWorkspace(pointer.path, 'asset register ' + result.asset.id) : { ok: true, message: '已有同内容，复用' }
          return json({ ok: true, asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        if (action === 'import') {
      const opts = {}
      for (const key of ['alias', 'name', 'role', 'tags', 'status', 'notes']) if (body[key] !== undefined) opts[key] = body[key]
      opts.source = { kind: 'import' }
      const result = importAsset(pointer.path, String(body.path || ''), opts)
      const commit = result.created ? await commitWorkspace(pointer.path, 'asset import ' + result.asset.id) : { ok: true, message: '同内容，复用' }
      return json({ ok: true, asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message })
    }
    if (action === 'addversion') {
      const result = addAssetVersion(pointer.path, assetId, String(body.path || ''), { notes: body.notes, source: { kind: 'version' } })
      const commit = result.created ? await commitWorkspace(pointer.path, 'asset version ' + assetId + ' v' + result.version.version) : { ok: true, message: '同内容，复用' }
      return json({ ok: true, asset: result.asset, version: result.version, created: result.created, commit: commit.ok ? (commit.message || '已提交') : commit.message })
    }
    if (action === 'update') {
          const patch = {}
          for (const key of ['alias', 'name', 'role', 'tags', 'status', 'notes']) if (body[key] !== undefined) patch[key] = body[key]
          const asset = updateAsset(pointer.path, assetId, patch)
          const commit = await commitWorkspace(pointer.path, 'asset update ' + assetId)
          return json({ ok: true, asset, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        if (action === 'archive') {
          const asset = archiveAsset(pointer.path, assetId)
          const commit = await commitWorkspace(pointer.path, 'asset archive ' + assetId)
          return json({ ok: true, asset, commit: commit.ok ? (commit.message || '已提交') : commit.message })
        }
        return json({ error: '未知 asset action：' + action }, 400)
      } catch (failure) {
        return json({ error: String((failure && failure.message) || failure) }, 400)
      }
    },
  }
}
