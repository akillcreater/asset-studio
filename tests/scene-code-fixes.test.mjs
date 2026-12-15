import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { getConfig } from '../lib/core/store.js'
import { createTask, getTask } from '../lib/core/workspace.js'
import { applySceneOps, initialScene, sceneRenderPlan } from '../lib/domain/scene-deliverable.js'
import { validateSceneCodeOps } from '../lib/domain/scene-code.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())
const RANGE = path.resolve('engines/scene-render')

test('scene code: stroke-only circle 合法；无 fill/stroke 拒绝；透明色按 source-over 混合', () => {
  const ops = validateSceneCodeOps([{ type: 'circle', cx: 5, cy: 5, r: 3, stroke: '#ffffff', strokeWidth: 2 }])
  assert.equal(ops[0].type, 'circle')
  assert.throws(() => validateSceneCodeOps([{ type: 'circle', cx: 5, cy: 5, r: 3 }]), /需要 fill 或 stroke/)
  assert.throws(() => validateSceneCodeOps([{ type: 'rect', x: 0, y: 0, w: 4, h: 4 }]), /需要 fill 或 stroke/)
  const script = [
    'import sys, json',
    'sys.path.insert(0, r"' + RANGE.replace(/\\/g, '\\\\') + '")',
    'from PIL import Image',
    'import render_scene as r',
    'im=Image.new("RGBA",(8,8),(255,255,255,255)); r.draw_code_ops(im,[{"type":"rect","x":0,"y":0,"w":8,"h":8,"fill":"#00000080"}]); alpha=list(im.getpixel((4,4)))',
    'circle=Image.new("RGBA",(8,8),(255,255,255,255)); r.draw_code_ops(circle,[{"type":"circle","cx":4,"cy":4,"r":3,"stroke":"#ff0000","strokeWidth":2}]); edge=list(circle.getpixel((1,4))); center=list(circle.getpixel((4,4)))',
    'print(json.dumps({"alpha":alpha,"edge":edge,"center":center}))',
  ].join('\n')
  const out = JSON.parse(execFileSync(PYTHON, ['-c', script], { encoding: 'utf8', timeout: 30000 }).trim().split(/\r?\n/).pop())
  assert.equal(out.alpha[3], 255)
  assert.ok(out.alpha[0] >= 125 && out.alpha[0] <= 130)
  assert.deepEqual(out.edge, [255, 0, 0, 255])
  assert.deepEqual(out.center, [255, 255, 255, 255])
})

test('scene_apply: 代码层在写入前逐帧校验；无效 update 不推进 revision、不覆盖旧代码', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-code-validate-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-code-validate', name: 'test', git: { enabled: false }, tasks: [] }))
    const task = createTask(dir, { title: '验证时机', createdBy: 'test', canvas: { w: 32, h: 24 }, deliverableKind: 'scene', scene: initialScene({ fps: 8, durationFrames: 4 }) }).task
    await assert.rejects(() => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_code_layer', code: 'return [{ type: "circle", cx: 10, cy: 10, r: 3 }]' }] }), /需要 fill 或 stroke/)
    let now = getTask(dir, task.id)
    assert.equal(now.scene.revision, 0); assert.equal(now.scene.codeLayers.length, 0)

    const valid = 'return [{ type: "circle", cx: 16, cy: 12, r: 5, stroke: "#ffffff", strokeWidth: 2 }]'
    await applySceneOps({ workspaceDir: dir, task: now, expectedSceneRevision: 0, ops: [{ op: 'add_code_layer', code: valid }] })
    now = getTask(dir, task.id)
    const original = fs.readFileSync(path.join(dir, now.scene.codeLayers[0].file), 'utf8')
    await assert.rejects(() => applySceneOps({ workspaceDir: dir, task: now, expectedSceneRevision: 1, ops: [{ op: 'update_code_layer', layerId: 'code-1', code: 'return [{ type: "rect", x: 0, y: 0, w: 3, h: 3 }]' }] }), /需要 fill 或 stroke/)
    now = getTask(dir, task.id)
    assert.equal(now.scene.revision, 1)
    assert.equal(fs.readFileSync(path.join(dir, now.scene.codeLayers[0].file), 'utf8'), original)
    assert.equal(sceneRenderPlan(now, dir).codeDraws.length, 4)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
