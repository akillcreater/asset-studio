import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { registerCapability } from '../lib/core/capabilities.js'
import { listAssets } from '../lib/core/assets.js'
import { createTask, createTaskWithReference, getTask, readManifest } from '../lib/core/workspace.js'
import {
  confirmDeliverable, deliverDeliverable, deliverableState, exportDeliverable, isDeliverableExportCurrent,
} from '../lib/domain/deliverables.js'
import { audioDeliverableState, audioDigestOf, setAudioKeep } from '../lib/domain/audio-deliverable.js'
import { audioRead, renderAudioRead } from '../lib/domain/audio-read.js'
import { audioAbsPath, audioRoundsOf, importAudioRound, runAudioCapability, updateAudioRoundContext } from '../lib/domain/audio-rounds.js'
import { taskProgress } from '../lib/domain/progress.js'
import { computeTaskStatus, renderTaskStatus } from '../lib/domain/task-status.js'
import { buildTaskContext } from '../lib/domain/context.js'
import { buildTaskDetail } from '../lib/io/routes.js'
import { createTaskToolDefs } from '../lib/tools/task.js'
import { applySceneOps, initialScene } from '../lib/domain/scene-deliverable.js'
import '../lib/io/engine.js'

function makeWorkspace(root) {
  const ws = path.join(root, 'ws')
  fs.mkdirSync(path.join(ws, '.assetstudio'), { recursive: true })
  fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true })
  fs.writeFileSync(path.join(ws, '.assetstudio', 'workspace.json'), JSON.stringify({
    schemaVersion: 9, revision: 1, workspaceId: 'ws-audio-deliverable', name: 'audio deliverable',
    stages: ['input', 'layers', 'export', 'deliver'], git: { enabled: false, reason: 'test' }, tasks: [],
  }, null, 2))
  return ws
}

function makeWav(root, name, { durationMs = 180, sampleRate = 8000, channels = 1, freq = 440 } = {}) {
  const frames = Math.max(1, Math.round(sampleRate * durationMs / 1000))
  const bytesPerFrame = channels * 2
  const dataBytes = frames * bytesPerFrame
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii'); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii'); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels, 22)
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * bytesPerFrame, 28); buf.writeUInt16LE(bytesPerFrame, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii'); buf.writeUInt32LE(dataBytes, 40)
  for (let i = 0; i < frames; i += 1) {
    const v = Math.round(Math.sin(2 * Math.PI * freq * i / sampleRate) * 2000)
    for (let c = 0; c < channels; c += 1) buf.writeInt16LE(v, 44 + i * bytesPerFrame + c * 2)
  }
  const file = path.join(root, name)
  fs.writeFileSync(file, buf)
  return file
}

test('audio 第三个 adapter：轮次+多音频 → audio_get → keep → confirm → export → deliver；未选候选不影响 digest', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-audio-deliverable-'))
  try {
    const ws = makeWorkspace(root)
    const srcDir = path.join(root, 'src'); fs.mkdirSync(srcDir)
    const a = makeWav(srcDir, 's01-take1.wav', { freq: 440 })
    const b = makeWav(srcDir, 's01-take2.wav', { freq: 550, durationMs: 220 })
    const c = makeWav(srcDir, 's02-take1.wav', { freq: 660, durationMs: 260 })
    const d = makeWav(srcDir, 'extra-take.wav', { freq: 770, durationMs: 200 })

    const created = createTaskWithReference(ws, { title: '配音测试', deliverableKind: 'audio', createdBy: 'agent' })
    assert.equal(created.deliverableKind, 'audio')
    let task = getTask(ws, created.taskId)
    assert.equal(task.deliverableKind, 'audio')

    let progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next.id, 'layers'); assert.equal(progress.next.label, '开始产出')
    assert.equal(computeTaskStatus(task, ws).nextAction.action, 'produce-audio')

    const imported = await importAudioRound({
      workspaceDir: ws, taskId: created.taskId, by: 'agent',
      context: { title: 's01/s02 候选', note: '先听候选再选，不要直接确认。', fields: [{ label: '选稿标准', value: '自然、不拖音' }] },
      items: [
        { path: a, name: 's01-take1', label: 'take1', group: 's01', note: '这可以是一条很长的说明' },
        { path: b, name: 's01-take2', label: 'take2', group: 's01' },
        { path: c, name: 's02-take1', label: 'take1', group: 's02' },
      ],
    })
    assert.equal(imported.audioCount, 3)
    assert.match(imported.resultId, /^sr-\d{4}$/)
    assert.deepEqual(JSON.parse(JSON.stringify(imported)), imported) // DSH tool output must be lossless JSON (no undefined fields)
    const round1 = audioRoundsOf(getTask(ws, created.taskId))[0]
    assert.equal(round1.kind, 'audio'); assert.equal(round1.op, 'audio-import')
    assert.equal(round1.audios.length, 3)
    assert.equal(round1.audios[0].index, 0); assert.equal(round1.audios[0].name, 's01-take1')
    assert.equal(round1.context.title, 's01/s02 候选'); assert.equal(round1.audios[0].note, '这可以是一条很长的说明')
    assert.ok(round1.audios[0].durationMs > 0); assert.equal(round1.audios[0].sampleRate, 8000)
    assert.equal(round1.audios[0].channels, 1)
    assert.equal(audioAbsPath(ws, round1, round1.audios[0]), path.join(ws, round1.audios[0].path))

    task = getTask(ws, created.taskId)
    const outline = audioRead(task, ws)
    assert.equal(outline.roundCount, 1); assert.equal(outline.audioCount, 3); assert.equal(outline.keptCount, 0)
    assert.equal(outline.rounds[0].id, imported.resultId); assert.equal(outline.rounds[0].audioCount, 3)
    assert.equal(outline.rounds[0].contextTitle, 's01/s02 候选')
    const roundOneRead = audioRead(task, ws, { detail: 'round', resultId: imported.resultId })
    assert.equal(roundOneRead.audios.length, 3)
    assert.equal(roundOneRead.round.context.title, 's01/s02 候选')
    assert.match(renderAudioRead(roundOneRead), /说明：s01\/s02 候选/)
    assert.match(renderAudioRead(roundOneRead), /字段 · 选稿标准：自然、不拖音/) // audio_get text must show context.fields (feedback 20261217-1526)
    assert.equal(audioRead(task, ws, { detail: 'item', resultId: imported.resultId, index: 1 }).audio.name, 's01-take2')
    assert.match(renderAudioRead(outline), /共 1 轮 · 3 条音频/)
    assert.match(renderAudioRead(audioRead(task, ws, { detail: 'round' })), /s01-take2/)

    progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next.id, 'layers'); assert.equal(progress.next.label, '选择音频')
    assert.equal(computeTaskStatus(task, ws).nextAction.action, 'select-audio')
    const taskGet = createTaskToolDefs({
      text: (value) => String(value), sessionOf: () => 'session-audio-test',
      resolveWorkspace: () => ({ workspaceDir: ws }), getTask, openJobs: () => [],
      isConfirmed: deliverableState, reviewStale: () => ({ stale: false, changed: [] }),
    }).find((item) => item.name === 'task_get')
    const card = await taskGet.execute({ taskId: created.taskId }, {})
    assert.equal(card.task.deliverableKind, 'audio')
    assert.equal(card.next.id, 'layers'); assert.equal(card.next.label, '选择音频')
    assert.match(card.summary, /音频任务 1 轮 \/ 3 条/)
    assert.match(String(taskGet.output.render({}, card)), /音频任务/)
    assert.match(card.hint, /audio_get/)

    // keep 第 1 轮的 #0 / #2；候选 #1 不参与 digest
    let theTask = getTask(ws, created.taskId)
    setAudioKeep({ workspaceDir: ws, task: theTask, resultId: imported.resultId, index: 0, on: true })
    theTask = getTask(ws, created.taskId)
    setAudioKeep({ workspaceDir: ws, task: theTask, resultId: imported.resultId, index: 2, on: true })
    task = getTask(ws, created.taskId)
    assert.equal(task.keeps.length, 2)
    assert.equal(task.keeps[0].index, 0); assert.equal(task.keeps[1].index, 2)
    assert.match(audioDigestOf(task, ws), /^audio-v1:[0-9a-f]{64}$/)
    progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next.id, 'confirm')

    const beforeConfirm = audioDeliverableState(task, ws)
    assert.equal(beforeConfirm.confirmed, false); assert.equal(beforeConfirm.audio.keptCount, 2)

    const confirmedOutcome = await confirmDeliverable({ workspaceDir: ws, task, note: '选 s01-take1 与 s02-take1', by: 'agent' })
    assert.equal(confirmedOutcome.decision.kind, 'audio')
    assert.equal(confirmedOutcome.decision.audio.keptCount, 2)
    assert.equal(confirmedOutcome.decision.digest, beforeConfirm.digest)
    task = getTask(ws, created.taskId)
    assert.equal(audioDeliverableState(task, ws).confirmed, true)
    progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next.id, 'export')

    const exported = await exportDeliverable({ workspaceDir: ws, task, by: 'agent' })
    assert.equal(exported.kind, 'audio-export')
    assert.equal(exported.fileCount, 2); assert.equal(exported.audioCount, 2)
    assert.equal(exported.audioAssets.length, 2)
    assert.ok(exported.audioAssets.every((asset) => /^as-\d+$/.test(asset.assetId) && asset.version === 1))
    assert.ok(fs.existsSync(path.join(ws, exported.manifest)))
    const manifestDoc = JSON.parse(fs.readFileSync(path.join(ws, exported.manifest), 'utf8'))
    assert.equal(manifestDoc.kind, 'audio-export'); assert.equal(manifestDoc.items.length, 2)
    assert.equal(manifestDoc.items[0].name, 's01-take1'); assert.equal(manifestDoc.items[1].name, 's02-take1')
    const assets = listAssets(ws, { assetType: 'audio' })
    assert.equal(assets.length, 2)
    assert.equal(assets[0].assetType, 'audio'); assert.equal(assets[0].role, 'audio')
    assert.equal(assets[0].versions[0].source.kind, 'audio-export')
    assert.ok(assets.every((asset) => asset.versions[0].durationMs > 0))
    // context update 只改说明/参考音频，不改 digest / 旧确认
    task = getTask(ws, created.taskId)
    const digestBeforeContext = audioDigestOf(task, ws)
    const ctxUpdated = await updateAudioRoundContext({
      workspaceDir: ws, taskId: created.taskId, resultId: imported.resultId,
      context: {
        title: 's01/s02 候选 · 带参考', note: '反复试听后选 s01-take1 / s02-take1。',
        fields: [{ label: '选稿标准', value: '自然、不拖音' }, { label: '备注', value: '这是一段较长的字段值。' }],
        refs: [
          { kind: 'asset', assetId: exported.audioAssets[0].assetId, version: exported.audioAssets[0].version, label: '参考声线' },
          { kind: 'audio', resultId: imported.resultId, index: 0, label: '本轮第一条' },
        ],
      },
    })
    assert.equal(ctxUpdated.context.refs.length, 2)
    task = getTask(ws, created.taskId)
    assert.equal(audioDigestOf(task, ws), digestBeforeContext)
    assert.equal(audioDeliverableState(task, ws).confirmed, true)
    const roundReadWithRefs = audioRead(task, ws, { detail: 'round', resultId: imported.resultId })
    assert.equal(roundReadWithRefs.round.context.refs.length, 2)
    assert.equal(roundReadWithRefs.round.context.refs[0].exists, true)
    assert.ok(roundReadWithRefs.round.context.refs[0].abs)
    assert.equal(roundReadWithRefs.round.context.refs[1].kind, 'audio')
    await assert.rejects(() => updateAudioRoundContext({
      workspaceDir: ws, taskId: created.taskId, resultId: imported.resultId,
      context: { refs: [{ kind: 'asset', assetId: 'as-9999', version: 1 }] },
    }), /参考音频 asset 不存在/)
    // 导出的 audio asset 能被导演台直接 add_clip（scene 不改）
    const sceneTask = createTask(ws, { title: '导演台消费', createdBy: 'test', deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 48 }) }).task
    await applySceneOps({ workspaceDir: ws, task: sceneTask, expectedSceneRevision: 0, ops: [{ op: 'add_clip', assetId: exported.audioAssets[0].assetId, startFrame: 0 }] })
    assert.equal(getTask(ws, sceneTask.id).scene.audioClips.length, 1)
    assert.equal(getTask(ws, sceneTask.id).scene.audioClips[0].assetId, exported.audioAssets[0].assetId)

    task = getTask(ws, created.taskId)
    assert.equal(isDeliverableExportCurrent(task, task.stages.find((stage) => stage.id === 'export').results.at(-1), ws), true)
    progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next.id, 'deliver')
    assert.equal(computeTaskStatus(task, ws).nextAction.action, 'deliver')
    assert.equal(computeTaskStatus(task, ws).kind, 'audio')
    assert.match(renderTaskStatus(computeTaskStatus(task, ws)), /音频交付闭环/)

    const delivered = await deliverDeliverable({ workspaceDir: ws, task, note: '交付给导演台', by: 'agent' })
    assert.ok(delivered.id)
    assert.ok(fs.existsSync(path.join(ws, delivered.dir, 'deliver.json')))
    const deliverDoc = JSON.parse(fs.readFileSync(path.join(ws, delivered.dir, 'deliver.json'), 'utf8'))
    assert.equal(deliverDoc.deliverableKind, 'audio'); assert.equal(deliverDoc.files.length, 2)
    task = getTask(ws, created.taskId)
    assert.equal(audioDeliverableState(task, ws).confirmed, true)
    progress = taskProgress(task, deliverableState(task, ws))
    assert.equal(progress.next, null); assert.equal(progress.stateLabel, '已交付')
    assert.equal(computeTaskStatus(task, ws).nextAction.action, 'done')

    // 新候选轮次不改变 digest / 旧确认 / 旧导出
    const digestBefore = audioDigestOf(task, ws)
    const imported2 = await importAudioRound({ workspaceDir: ws, taskId: created.taskId, items: [{ path: d, name: 's01-take3' }] })
    task = getTask(ws, created.taskId)
    assert.equal(audioDigestOf(task, ws), digestBefore)
    assert.equal(audioDeliverableState(task, ws).confirmed, true)
    assert.equal(isDeliverableExportCurrent(task, task.stages.find((stage) => stage.id === 'export').results.at(-1), ws), true)
    assert.equal(audioRead(task, ws).roundCount, 2)

    // 改 keep：digest 变 → 旧确认过期、旧导出不再当前
    const newestRound = audioRoundsOf(task).find((round) => round.id === imported2.resultId)
    setAudioKeep({ workspaceDir: ws, task, resultId: imported2.resultId, index: newestRound.audios[0].index, on: true })
    task = getTask(ws, created.taskId)
    assert.notEqual(audioDigestOf(task, ws), digestBefore)
    assert.equal(audioDeliverableState(task, ws).confirmed, false)
    assert.equal(isDeliverableExportCurrent(task, task.stages.find((stage) => stage.id === 'export').results.at(-1), ws), false)

    // 其它读面不崩
    const detail = buildTaskDetail(ws, task)
    assert.equal(detail.deliverableKind, 'audio'); assert.equal(detail.progress.stateLabel, '待确认')
    assert.equal(detail.audioTask.keptCount, 3)
    const detailRound = detail.stages.find((stage) => stage.id === 'layers').results[0]
    assert.equal(detailRound.audios.length, 3); assert.ok(detailRound.audios[0].abs)
    assert.equal(detailRound.audios[0].actualSha256.length, 64)
    assert.equal(detailRound.context.title, 's01/s02 候选 · 带参考')
    assert.ok(detailRound.context.refs[0].abs)
    const context = buildTaskContext({ workspaceDir: ws, task, includeCapabilities: false })
    assert.equal(context.deliverable.kind, 'audio')
    assert.equal(context.deliverable.keptCount, 3)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('audio-op 能力：audio_run 产出多音频轮次（脚本 ABI / 溯源 / 非 audio-op 拒绝）', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-audio-op-'))
  try {
    const ws = makeWorkspace(root)
    const srcDir = path.join(root, 'src'); fs.mkdirSync(srcDir)
    const a = makeWav(srcDir, 'take-a.wav', { freq: 330 })
    const b = makeWav(srcDir, 'take-b.wav', { freq: 380, durationMs: 240 })
    fs.writeFileSync(path.join(ws, 'scripts', 'fake-audio-op.mjs'), [
      "import fs from 'node:fs'",
      "import path from 'node:path'",
      "const argv = process.argv.slice(2)",
      "const at = (name) => argv[argv.indexOf(name) + 1]",
      "const out = at('--out'); const params = JSON.parse(at('--params') || '{}')",
      "const outs = (params.files || []).map((src, i) => { const name = 'take-' + (i + 1) + '.wav'; fs.copyFileSync(src, path.join(out, name)); return { path: name, name: (params.names || [])[i] || name, label: i === 0 ? 'first' : 'second', note: i === 0 ? '首条试听说明' : '', meta: { from: i } } })",
      "console.log(JSON.stringify({ ok: true, outputs: outs }))",
    ].join('\n'))
    registerCapability(ws, 'fake-audio-op', { kind: 'audio-op', script: './scripts/fake-audio-op.mjs', label: '假音频算子', paramsHint: { files: 'paths[]', names: 'names[]' } })
    const created = createTaskWithReference(ws, { title: '能力轮次', deliverableKind: 'audio', createdBy: 'agent' })
    const run = await runAudioCapability({
      workspaceDir: ws, taskId: created.taskId, capability: 'fake-audio-op', params: { files: [a, b], names: ['s01-take1', 's01-take2'] },
      context: { title: '能力轮次 · 首轮', note: '这是能力产出的上下文草稿。', fields: [{ label: '来源', value: 'fake-audio-op' }] },
    })
    assert.equal(run.capability, 'fake-audio-op'); assert.equal(run.audioCount, 2)
    assert.ok(run.resultId)
    assert.equal(run.context.title, '能力轮次 · 首轮')
    assert.deepEqual(JSON.parse(JSON.stringify(run)), run)
    const round = audioRoundsOf(getTask(ws, created.taskId))[0]
    assert.equal(round.kind, 'audio'); assert.equal(round.op, 'audio-op'); assert.equal(round.capability, 'fake-audio-op')
    assert.equal(round.script, 'fake-audio-op.mjs'); assert.match(round.scriptSha256, /^[0-9a-f]{64}$/)
    assert.equal(round.audios.length, 2)
    assert.deepEqual(round.audios.map((item) => item.name), ['s01-take1', 's01-take2'])
    assert.equal(round.audios[0].label, 'first'); assert.deepEqual(round.audios[1].meta, { from: 1 })
    assert.equal(round.audios[0].note, '首条试听说明')
    assert.equal(round.context.title, '能力轮次 · 首轮')
    assert.ok(round.audios.every((item) => item.durationMs > 0 && item.sampleRate === 8000))
    const state = audioDeliverableState(getTask(ws, created.taskId), ws)
    assert.equal(state.audio.audioCount, 2)

    const context = buildTaskContext({ workspaceDir: ws, task: getTask(ws, created.taskId), includeCapabilities: true })
    assert.ok(context.capabilities.some((entry) => entry.name === 'fake-audio-op' && entry.capabilityKind === 'audio-op'))
    assert.equal(context.deliverable.kind, 'audio')
    const contextTool = createTaskToolDefs({
      text: (value) => String(value), sessionOf: () => 'session-audio-op-test',
      resolveWorkspace: () => ({ workspaceDir: ws }), getTask, openJobs: () => [],
      isConfirmed: deliverableState, reviewStale: () => ({ stale: false, changed: [] }),
    }).find((item) => item.name === 'task_context')
    const contextResult = await contextTool.execute({ taskId: created.taskId, capabilityDetails: true }, {})
    const contextText = String(contextTool.output.render({}, contextResult))
    assert.match(contextText, /audio-op/)
    assert.match(contextText, /paramsHint/)
    assert.match(contextText, /files.*paths/)
    assert.match(contextText, /音频：1 轮 \/ 2 条/)

    registerCapability(ws, 'not-audio-op', { kind: 'layer-op', script: './scripts/not-audio.py' })
    await assert.rejects(() => runAudioCapability({ workspaceDir: ws, taskId: created.taskId, capability: 'not-audio-op', params: {} }), /不是 audio-op/)

    const task = getTask(ws, created.taskId)
    const status = computeTaskStatus(task, ws)
    assert.equal(status.kind, 'audio')
    assert.equal(status.facts.audioCount, 2)
    assert.equal(audioRead(task, ws).keptCount, 0)

    // audio task 可让 audio 资产进入输入池（参考音）
    const audioAssets = listAssets(ws, { assetType: 'audio' })
    assert.equal(audioAssets.length, 0)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
