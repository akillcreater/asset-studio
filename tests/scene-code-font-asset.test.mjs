import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { getConfig } from '../lib/core/store.js'
import { importAsset } from '../lib/core/assets.js'
import { createTask, getTask, readManifest } from '../lib/core/workspace.js'
import { applySceneOps, initialScene, sceneRenderPlan, sceneTaskView } from '../lib/domain/scene-deliverable.js'
import { validateSceneCodeOps } from '../lib/domain/scene-code.js'
import { findFontAssetUsage } from '../lib/domain/font-usage.js'
import { installEngineRunner, resolvePython } from '../lib/io/engine.js'

installEngineRunner()
const PYTHON = resolvePython(getConfig())
const RANGE = path.resolve('engines/scene-render')
const USER_FONT = ['consola.ttf', 'arial.ttf', 'segoeui.ttf'].map((name) => path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', name)).find((file) => fs.existsSync(file)) || ''

test('B-111 自定义字体资产：font 引用、写入校验、sceneRenderPlan.fontFiles 和 Pillow 实渲染', { skip: !USER_FONT }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-code-font-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-font', name: 'font-test', git: { enabled: false }, tasks: [] }))
    const font = importAsset(dir, USER_FONT, { alias: 'test-font' }).asset
    assert.equal(font.assetType, 'font')
    assert.equal(font.versions[0].w, null); assert.equal(font.versions[0].h, null)
    const bad = path.join(dir, 'bad.ttf'); fs.writeFileSync(bad, 'not a font')
    assert.throws(() => importAsset(dir, bad, { alias: 'bad-font' }), /不是有效的 TTF\/OTF/)
    const imageFile = path.join(dir, 'pixel.png')
    fs.writeFileSync(imageFile, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'))
    const image = importAsset(dir, imageFile, { alias: 'not-font' }).asset
    const ref = 'asset:' + font.id + '@v1'
    assert.match(fs.readFileSync(new URL('../lib/io/routes.js', import.meta.url), 'utf8'), /ttf: 'font\/ttf', otf: 'font\/otf'/)
    assert.equal(validateSceneCodeOps([{ type: 'text', x: 2, y: 2, text: '字', size: 20, color: '#ffffff', font: ref }])[0].font, ref)
    assert.throws(() => validateSceneCodeOps([{ type: 'text', x: 2, y: 2, text: '字', size: 20, color: '#ffffff', font: 'Comic Sans' }]), /asset:as-0001@v1/)

    let task = createTask(dir, { title: '自定义字体', createdBy: 'test', canvas: { w: 64, h: 36 }, deliverableKind: 'scene', scene: initialScene({ fps: 8, durationFrames: 4 }) }).task
    const code = 'return [{ type:"text", x:2, y:2, text:"字月", size:20, color:"#ffffff", font:"' + ref + '" }]'
    await applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 0, ops: [{ op: 'add_code_layer', code, startFrame: 0, durationFrames: 4 }] })
    task = getTask(dir, task.id)
    const view = sceneTaskView(task, dir)
    assert.ok(view.fontAssets.some((item) => item.assetId === font.id && item.family === 'asfont-' + font.id + '-v1'))
    const usage = findFontAssetUsage(dir, readManifest(dir), font.id)
    assert.equal(usage.length, 1); assert.equal(usage[0].taskId, task.id); assert.equal(usage[0].layerId, view.codeLayers[0].layerId); assert.deepEqual(usage[0].assetVersions, [1])
    const plan = sceneRenderPlan(task, dir)
    assert.equal(plan.fontFiles[ref], path.join(dir, font.versions[0].file))

    const planFile = path.join(dir, 'plan.json'); fs.writeFileSync(planFile, JSON.stringify({ codeDraws: plan.codeDraws.slice(0, 1), fontFiles: plan.fontFiles }))
    const script = [
      'import sys, json',
      'sys.path.insert(0, r"' + RANGE.replace(/\\/g, '\\\\') + '")',
      'from PIL import Image',
      'import render_scene as r',
      'p=json.load(open(r"' + planFile.replace(/\\/g, '\\\\') + '", encoding="utf-8"))',
      'op=p["codeDraws"][0][0]',
      'font=r.font_for(op, p["fontFiles"])',
      'im=Image.new("RGBA",(64,36),(0,0,0,0)); r.draw_code_ops(im, p["codeDraws"][0], p["fontFiles"])',
      'print(json.dumps({"family":font.getname()[0],"ink":sum(im.tobytes()[3::4])}))',
    ].join('\n')
    const out = JSON.parse(execFileSync(PYTHON, ['-c', script], { encoding: 'utf8', timeout: 30000 }).trim().split(/\r?\n/).pop())
    assert.ok(out.family.length > 0); assert.ok(out.ink > 0)

    await assert.rejects(() => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'add_code_layer', code: code.replace(ref, 'asset:' + image.id + '@v1') }] }), /不是 font 资产/)
    await assert.rejects(() => applySceneOps({ workspaceDir: dir, task, expectedSceneRevision: 1, ops: [{ op: 'add_code_layer', code: code.replace(ref, 'asset:as-9999@v1') }] }), /没有这个资产/)
    assert.equal(getTask(dir, task.id).scene.revision, 1)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
