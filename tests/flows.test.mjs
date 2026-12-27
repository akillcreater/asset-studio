import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, confirmSceneDeliverable, initialScene } from '../lib/domain/scene-deliverable.js'
import { applyFlowOps, flowContextForTask, flowContextForTaskSafe, getFlowView, listFlowViews } from '../lib/domain/flows.js'
import { shouldQueueRoute, shouldQueueToolCall } from '../lib/domain/write-scope.js'
import { createTaskToolDefs } from '../lib/tools/task.js'

const RECT = 'return [{ type:"rect", x:0, y:0, w:4, h:4, fill:"#ff0000" }]'
const RECT2 = 'return [{ type:"rect", x:1, y:1, w:4, h:4, fill:"#00ff00" }]'

async function sceneTask(dir, title) {
  const created = createTask(dir, {
    title, createdBy: 'test', canvas: { w: 32, h: 32 }, deliverableKind: 'scene',
    scene: initialScene({ fps: 24, durationFrames: 24 }),
  }).task
  let task = getTask(dir, created.id)
  await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_code_layer', code: RECT, startFrame: 0, durationFrames: 12 }] })
  return getTask(dir, created.id)
}

test('B-86 Flow v0（agent-first DAG）：创建/边 pin/确认→needs_pin→rebind→stale/insert_between/cycle/write-scope', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-flows-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({
      schemaVersion: 9, revision: 1, workspaceId: 'ws-flows', name: 'flows-test', git: { enabled: false }, tasks: [],
    }))
    const a = await sceneTask(dir, '源分镜'); const b = await sceneTask(dir, '下游装配'); const m = await sceneTask(dir, '中间补镜头')

    const created = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'create_flow', title: 'EP 正片', goal: '7 步串起来', taskIds: [a.id, b.id] }], by: 'test' })
    const flowId = created.flowId
    assert.equal(created.flowRevision, 1); assert.equal(flowId, 'fl-0001'); assert.equal(created.flow.progress.total, 2)
    let view = getFlowView(dir, flowId)
    assert.equal(view.flowId, flowId); assert.equal(view.revision, undefined); assert.equal(view.flowRevision, 1)
    assert.deepEqual(view.nodes.map((n) => [n.taskId, n.state]), [[a.id, 'ready'], [b.id, 'ready']])
    assert.equal(view.counts.ready, 2); assert.equal(view.progress.done, 0)
    assert.equal(view.ready[0].taskId, a.id)
    assert.equal(listFlowViews(dir).flows[0].progress.total, 2)

    // 计划阶段：源任务还没确认 → 边的 fromDigest 留空，下游 waiting，不是 stale。
    const addEdge = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'add_edge', flowId, fromTaskId: a.id, toTaskId: b.id, artifact: '分镜图' }], expectedFlowRevision: 1, by: 'test' })
    assert.equal(addEdge.flowRevision, 2); assert.equal(addEdge.edgeIds.length, 1)
    let edge = getFlowView(dir, flowId).edges[0]
    assert.equal(edge.artifact, '分镜图'); assert.equal(edge.state, 'waiting_source'); assert.equal(edge.fromDigest, '')
    assert.equal(getFlowView(dir, flowId).nodes.find((n) => n.taskId === b.id).state, 'waiting')
    assert.throws(() => applyFlowOps({ workspaceDir: dir, ops: [{ op: 'rebind_edge', flowId, edgeId: edge.edgeId }] }), /尚未确认/)

    // 上游确认后：边从 waiting_source → needs_pin；显式 rebind 后才 ready。
    await confirmSceneDeliverable({ workspaceDir: dir, task: getTask(dir, a.id), note: 'flows test', by: 'test' })
    view = getFlowView(dir, flowId)
    edge = view.edges[0]; assert.equal(edge.state, 'needs_pin'); assert.ok(edge.currentDigest)
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'needs_pin')
    assert.match(view.nodes.find((n) => n.taskId === b.id).stateReason, /rebind_edge/)
    const rebound = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'rebind_edge', flowId, edgeId: edge.edgeId }], expectedFlowRevision: view.flowRevision, by: 'test' })
    assert.equal(rebound.flowRevision, 3)
    view = getFlowView(dir, flowId)
    assert.equal(view.edges[0].state, 'ok'); assert.equal(view.edges[0].fromDigest, view.edges[0].currentDigest)
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'ready')
    assert.match(getFlowView(dir, flowId, { detail: 'node', taskId: b.id }).taskStatus.nextAction.action, /./)

    // 变更上游 → 摘要已不等 pin，立刻 stale（即使新摘要还没确认）；确认新版本后仍 stale；显式 rebind 后恢复。
    await applySceneOps({ workspaceDir: dir, task: getTask(dir, a.id), expectedSceneRevision: 1, ops: [{ op: 'update_code_layer', layerId: 'code-1', code: RECT2 }] })
    assert.equal(getFlowView(dir, flowId).edges[0].state, 'stale')
    await confirmSceneDeliverable({ workspaceDir: dir, task: getTask(dir, a.id), note: 'flows test v2', by: 'test' })
    view = getFlowView(dir, flowId)
    assert.equal(view.edges[0].state, 'stale'); assert.notEqual(view.edges[0].fromDigest, view.edges[0].currentDigest)
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'stale')
    assert.equal(flowContextForTask(dir, b.id)[0].nodeState, 'stale')
    assert.match(view.nodes.find((n) => n.taskId === b.id).stateReason, /rebind_edge/)
    const rebound2 = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'rebind_edge', flowId, edgeId: edge.edgeId }], by: 'test' })
    assert.equal(rebound2.flowRevision, 4)
    assert.equal(getFlowView(dir, flowId).edges[0].state, 'ok')
    const edgeOk = getFlowView(dir, flowId).edges[0].edgeId

    // 中途插任务：A→B 自动改为 A→M→B；原 A→M pin 保留，M→B 待 M 确认后 rebind。
    const inserted = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'insert_between', flowId, edgeId: edgeOk, taskId: m.id }], expectedFlowRevision: 4, by: 'test' })
    assert.equal(inserted.flowRevision, 5); assert.equal(inserted.edgeIds.length, 2)
    view = getFlowView(dir, flowId)
    assert.deepEqual(view.nodes.map((n) => n.taskId), [a.id, m.id, b.id])
    assert.equal(view.edges.length, 2); assert.equal(view.edges.some((e) => e.edgeId === edgeOk), false)
    const aToM = view.edges.find((e) => e.fromTaskId === a.id && e.toTaskId === m.id)
    const mToB = view.edges.find((e) => e.fromTaskId === m.id && e.toTaskId === b.id)
    assert.equal(aToM.state, 'ok'); assert.equal(mToB.state, 'waiting_source')
    assert.equal(view.nodes.find((n) => n.taskId === m.id).state, 'ready')
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'waiting')
    await confirmSceneDeliverable({ workspaceDir: dir, task: getTask(dir, m.id), note: 'flows middle', by: 'test' })
    view = getFlowView(dir, flowId)
    assert.equal(view.edges.find((e) => e.edgeId === mToB.edgeId).state, 'needs_pin')
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'needs_pin')
    applyFlowOps({ workspaceDir: dir, ops: [{ op: 'rebind_edge', flowId, edgeId: mToB.edgeId }], by: 'test' })
    view = getFlowView(dir, flowId)
    assert.equal(view.edges.every((e) => e.state === 'ok'), true)
    assert.equal(view.nodes.find((n) => n.taskId === b.id).state, 'ready')

    // 防环 + 乐观锁 + 同秒无写：失败不应改 flowRevision
    const revBefore = view.flowRevision
    assert.throws(() => applyFlowOps({ workspaceDir: dir, ops: [{ op: 'add_edge', flowId, fromTaskId: b.id, toTaskId: a.id }] }), /循环依赖/)
    assert.throws(() => applyFlowOps({ workspaceDir: dir, ops: [{ op: 'update_flow', flowId, goal: 'stale lock' }], expectedFlowRevision: revBefore - 1 }), /flowRevision 已变化/)
    assert.equal(getFlowView(dir, flowId).flowRevision, revBefore)
    assert.throws(() => applyFlowOps({ workspaceDir: dir, ops: [{ op: 'add_edge', flowId, fromTaskId: a.id, toTaskId: m.id }] }), /已经有一条依赖边/)

    // 元数据/移边/移节点；移节点只改图不删任务。
    const updated = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'update_flow', flowId, title: 'EP 正片 v2', goal: '改目标' }], by: 'test' })
    assert.equal(updated.flowRevision, revBefore + 1)
    assert.equal(getFlowView(dir, flowId).title, 'EP 正片 v2')
    assert.equal(getFlowView(dir, flowId).goal, '改目标')
    assert.equal(listFlowViews(dir).flows[0].title, 'EP 正片 v2')
    assert.ok(flowContextForTask(dir, m.id)[0].flowId === flowId)
    const beforeStep = updated.flowRevision
    const afterRmEdge = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'remove_edge', flowId, edgeId: aToM.edgeId }], expectedFlowRevision: beforeStep, by: 'test' })
    assert.equal(afterRmEdge.flowRevision, beforeStep + 1)
    view = getFlowView(dir, flowId)
    assert.equal(view.edges.length, 1); assert.equal(view.edges[0].edgeId, mToB.edgeId)
    const afterRm = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'remove_node', flowId, taskId: m.id }], expectedFlowRevision: afterRmEdge.flowRevision, by: 'test' })
    assert.equal(afterRm.flowRevision, afterRmEdge.flowRevision + 1)
    view = getFlowView(dir, flowId)
    assert.equal(view.nodes.length, 2); assert.equal(view.edges.length, 0)
    assert.ok(getTask(dir, m.id), '移除流程节点不得删任务')
    assert.equal(getFlowView(dir, flowId, { detail: 'edges' }).edges.length, 0)

    // 健壮性：同一个 task 可在多个流程；缺失 task 只是节点 missing；坏 flows.json 不拖垮 task read 辅助上下文。
    const second = applyFlowOps({ workspaceDir: dir, ops: [{ op: 'create_flow', title: '并行流程', taskIds: [a.id] }], by: 'test' })
    assert.equal(second.flowId, 'fl-0002')
    assert.equal(flowContextForTask(dir, a.id).length, 2)
    const flowFile = path.join(dir, '.assetstudio', 'flows.json')
    const savedFlows = fs.readFileSync(flowFile, 'utf8')
    const withMissing = JSON.parse(savedFlows)
    withMissing.flows[0].nodes.push({ taskId: 't-999' })
    fs.writeFileSync(flowFile, JSON.stringify(withMissing))
    assert.equal(getFlowView(dir, flowId).nodes.find((node) => node.taskId === 't-999').state, 'missing')
    fs.writeFileSync(flowFile, '{not-json')
    assert.throws(() => listFlowViews(dir), /flows\.json 无法解析/)
    const safe = flowContextForTaskSafe(dir, a.id)
    assert.deepEqual(safe.flows, []); assert.match(safe.error, /flows\.json 无法解析/)
    const statusTool = createTaskToolDefs({
      sessionOf: () => 's1', resolveWorkspace: () => ({ workspaceDir: dir }), text: (value) => [{ type: 'text', text: String(value) }], getTask,
    }).find((tool) => tool.name === 'task_status')
    const badStatus = await statusTool.execute({ taskId: a.id }, {})
    assert.equal(badStatus.flows.length, 0); assert.match(badStatus.flowContextError, /flows\.json 无法解析/)
    assert.match(badStatus.text, /Flow 上下文不可读（不影响任务本身）/)
    fs.writeFileSync(flowFile, savedFlows)

    // flow-status 文本给 agent 的 NEXT / attention 在 ready 节点存在
    const textView = getFlowView(dir, flowId)
    assert.equal(textView.ready.length, 2)
    assert.equal(shouldQueueToolCall('flow_get', {}), false)
    assert.equal(shouldQueueToolCall('flow_apply', {}), true)
    assert.equal(shouldQueueRoute('flows', 'POST', {}), false)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
