/**
 * workspace —— 工作区/任务/阶段/输入/指针/git 的统一入口（barrel）。
 *
 * 实现已按域拆到 ./workspace/（P3），这里保持**导出名不变**。
 */
export { STAGES, MANIFEST_DIR, MANIFEST_NAME } from './workspace/shared.js'
export { gitTopLevel, commitWorkspace, readOpenLog, workspaceStatus } from './workspace/git.js'
export { adoptResult, removeStageResult, reviewStale, nextResultId, pickStageResult, addStageResult, updateStageResult, setStageStatus } from './workspace/stages.js'
export { hashFile, layerFileHashes, nextInputId, addInput, addAssetInput, addInputFromLayer, removeInput, listImages } from './workspace/inputs.js'
export { manifestPath, readManifest, backupManifest, ensureSchema, writeManifest, resolveWorkspace, isEffectivelyEmpty, createWorkspace, openWorkspace, adoptWorkspace, localConfigPath, readLocalConfig, ensureRouting } from './workspace/manifest.js'
export { readRegistry, registerWorkspace, pointerPath, readPointer, writePointer } from './workspace/pointer.js'
export { createTask, listTasks, updateTask, attachReference, createTaskWithReference, getTask } from './workspace/tasks.js'
