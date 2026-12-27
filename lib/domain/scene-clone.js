/**
 * 导演台场景克隆（B-77 / 5.41.19）。
 *
 * 从一个已有 scene task 的当前内容复制出全新的独立 scene task：
 * clips / audioClips / codeLayers / actors / actorClips / events / lipTracks / cues / groups
 * + code layer / motion 源文件（复制到新 task 目录，不共享可变文件）。
 * asset 引用保留 assetId@version，不复制资产。新 task 从 revision 0 开始，无确认/导出/交付。
 * v0 只做整场景克隆；不做部分分支复制、模板继承或独立模板库。
 */
import fs from 'node:fs'
import path from 'node:path'

import { commitWorkspace, createTask, getTask, readManifest, updateTask, writeManifest } from '../core/workspace.js'
import { normalizeScene, initialScene } from './scene-deliverable.js'

function posixRel(value) {
  return String(value || '').replace(/\\/g, '/')
}

function absInside(workspaceDir, rel) {
  const root = path.resolve(workspaceDir)
  const abs = path.resolve(root, rel)
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('scene 源文件必须在工作区内：' + rel)
  return abs
}

function cloneSourceRefs(scene, fromTaskId, workspaceDir) {
  const fromPrefix = 'tasks/' + fromTaskId + '/'
  const seen = new Set()
  const files = []
  const add = (kind, raw) => {
    const oldRel = posixRel(raw)
    if (!oldRel) return
    if (!oldRel.startsWith(fromPrefix)) throw new Error('scene ' + kind + ' 文件不在源 task 目录：' + oldRel)
    const oldAbs = absInside(workspaceDir, oldRel)
    if (!fs.existsSync(oldAbs) || !fs.statSync(oldAbs).isFile()) throw new Error('scene 克隆缺少源文件：' + oldRel)
    if (!seen.has(oldRel)) { seen.add(oldRel); files.push({ kind, oldRel, oldAbs }) }
  }
  for (const clip of scene.clips || []) if (clip.motion && clip.motion.file) add('motion', clip.motion.file)
  for (const layer of scene.codeLayers || []) if (layer.file) add('code', layer.file)
  return files
}

/** 克隆当前 scene 到新 task；返回可给工具 render 用的摘要。 */
export async function cloneSceneTask({ workspaceDir, fromTaskId, title, durationFrames, fps, background, by = 'agent' }) {
  const sourceId = String(fromTaskId || '').trim()
  if (!sourceId) throw new Error('scene_clone 需要 fromTaskId')
  const source = getTask(workspaceDir, sourceId)
  if (source.deliverableKind !== 'scene') throw new Error('只能克隆导演台 scene 任务：' + sourceId + '（deliverableKind=' + String(source.deliverableKind || 'layer-stack') + '）')
  const sourceScene = normalizeScene(source)
  // 只用 initialScene 做显式覆盖的校验；不传的字段保持源值。
  const overrides = initialScene({ fps, durationFrames, background })
  const files = cloneSourceRefs(sourceScene, sourceId, workspaceDir)

  const canvas = source.canvas && Number(source.canvas.w) > 0 && Number(source.canvas.h) > 0
    ? { w: Number(source.canvas.w), h: Number(source.canvas.h) } : undefined
  const newTitle = String(title === undefined || title === null || String(title).trim() === '' ? source.title + ' · 副本' : title).trim()
  const created = createTask(workspaceDir, { title: newTitle, createdBy: by, deliverableKind: 'scene', ...(canvas ? { canvas } : {}) })
  const taskId = created.task.id
  const toPrefix = 'tasks/' + taskId + '/'
  const cloned = JSON.parse(JSON.stringify(sourceScene))
  cloned.revision = 0
  if (fps !== undefined) cloned.fps = overrides.fps
  if (durationFrames !== undefined) cloned.durationFrames = overrides.durationFrames
  if (background !== undefined) cloned.background = overrides.background

  const oldToNew = new Map()
  for (const item of files) oldToNew.set(item.oldRel, toPrefix + item.oldRel.slice(('tasks/' + sourceId + '/').length))
  for (const clip of cloned.clips || []) if (clip.motion && clip.motion.file) clip.motion.file = oldToNew.get(posixRel(clip.motion.file)) || clip.motion.file
  for (const layer of cloned.codeLayers || []) if (layer.file) layer.file = oldToNew.get(posixRel(layer.file)) || layer.file

  const copiedFiles = []
  try {
    for (const item of files) {
      const newRel = oldToNew.get(item.oldRel)
      const newAbs = absInside(workspaceDir, newRel)
      fs.mkdirSync(path.dirname(newAbs), { recursive: true })
      fs.copyFileSync(item.oldAbs, newAbs)
      copiedFiles.push({ kind: item.kind, from: item.oldRel, to: newRel })
    }
    updateTask(workspaceDir, taskId, { scene: cloned })
  } catch (failure) {
    // 不留下半克隆 task：尽力从清单删掉，原始 scene/文件不受影响。
    try {
      const manifest = readManifest(workspaceDir)
      if (manifest) writeManifest(workspaceDir, { ...manifest, tasks: (manifest.tasks || []).filter((task) => task.id !== taskId) })
      fs.rmSync(path.join(workspaceDir, 'tasks', taskId), { recursive: true, force: true })
    } catch (rollbackFailure) { /* best effort rollback */ }
    throw failure
  }
  const commit = await commitWorkspace(workspaceDir, 'scene clone ' + taskId + ' <- ' + sourceId)
  return {
    taskId, title: newTitle, fromTaskId: sourceId,
    fromSceneRevision: Number(sourceScene.revision) || 0,
    sceneRevision: 0,
    fps: cloned.fps, durationFrames: cloned.durationFrames, background: cloned.background,
    canvas: cloned.canvas || canvas || null,
    copiedFiles,
    counts: {
      clips: (cloned.clips || []).length, audioClips: (cloned.audioClips || []).length,
      codeLayers: (cloned.codeLayers || []).length, actors: (cloned.actors || []).length,
      actorClips: (cloned.actorClips || []).length, events: (cloned.events || []).length,
      lipTracks: (cloned.lipTracks || []).length, cues: (cloned.cues || []).length, groups: (cloned.groups || []).length,
    },
    commit: commit && commit.ok ? String(commit.message || '已提交') : String(commit && commit.message || ''),
  }
}
