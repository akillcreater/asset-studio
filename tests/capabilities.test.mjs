/**
 * 单元测试：能力路线与注册校验（纯逻辑 + 临时目录）。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  BUILTIN_CAPABILITIES,
  publishGlobalCapability,
  readRouting,
  registerCapability,
  removeCapability,
  route,
} from '../lib/core/capabilities.js'

function tempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-cap-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  return dir
}

test('没有路线表时：能力是 unregistered（不隐式兜底）', () => {
  const dir = tempWorkspace()
  const resolved = route({}, dir, 'split', { file: 'qwen_layers.py' })
  assert.equal(resolved.mode, 'unregistered')
  assert.match(resolved.error, /capabilities\.json/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('plugin-default 走引擎目录，工作区脚本走工作区', () => {
  const dir = tempWorkspace()
  fs.writeFileSync(path.join(dir, '.assetstudio/capabilities.json'), JSON.stringify({
    schemaVersion: 1,
    capabilities: { split: { use: 'plugin-default' }, clean: { use: './scripts/my.mjs' } },
  }))
  const split = route({}, dir, 'split', { file: 'qwen_layers.py' })
  assert.equal(split.mode, 'plugin-default')
  assert.match(split.script, /qwen-comfyui[\\/]qwen_layers\.py$/)
  const clean = route({}, dir, 'clean', { file: 'layer-op.stub.mjs' })
  assert.equal(clean.mode, 'workspace')
  assert.match(clean.script, /my\.mjs$/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('注册能力：合法声明可注册，非法产物类型被拒', () => {
  const dir = tempWorkspace()
  const decl = registerCapability(dir, 'upscale', { script: './scripts/up.py', label: '超分', input: 'layer', outputType: 'layers' })
  assert.equal(decl.label, '超分')
  const routing = readRouting(dir).routing
  assert.equal(routing.upscale.script, './scripts/up.py')

  assert.throws(() => registerCapability(dir, 'video', { script: './v.py', outputType: 'video' }), /只支持|outputType/)
  assert.throws(() => registerCapability(dir, 'BadName', { script: './x.py' }), /能力名/)
  assert.throws(() => registerCapability(dir, 'trim', { script: './x.py' }), /内置能力/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('注册 sprite I/O 能力：kind 契约独立于 layer-op，缺省仍为 layer-op', () => {
  const dir = tempWorkspace()
  const decl = registerCapability(dir, 'sprite-import-fake', { script: './scripts/import.mjs', label: '外部精灵导入', kind: 'sprite-import' })
  assert.equal(decl.kind, 'sprite-import')
  assert.equal(decl.contractVersion, 1)
  assert.equal(decl.outputType, undefined)
  const exp = registerCapability(dir, 'sprite-export-fake', { script: './scripts/export.mjs', kind: 'sprite-export' })
  assert.equal(exp.kind, 'sprite-export')
  assert.throws(() => registerCapability(dir, 'bad-kind', { script: './x.mjs', kind: 'video' }), /kind/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('注册 audio-pipeline：工作区音频管线 manifest 可注册/发现；不套 layer 契约，不发全局库', () => {
  const dir = tempWorkspace()
  fs.mkdirSync(path.join(dir, 'scripts/audio-pipeline'), { recursive: true })
  const manifest = path.join(dir, 'scripts/audio-pipeline/manifest.json')
  fs.writeFileSync(manifest, JSON.stringify({ id: 'ep02-audio-pipeline', kind: 'workspace-script-archive' }))
  const decl = registerCapability(dir, 'ep02-audio-pipeline', {
    kind: 'audio-pipeline',
    script: './scripts/audio-pipeline/manifest.json',
    label: 'EP02 音频管线',
    paramsHint: { readme: 'scripts/audio-pipeline/README.md', entrypoints: ['tts/voice_index.py', 'ep02/ep02_sentence_build.py'] },
  })
  assert.equal(decl.kind, 'audio-pipeline')
  assert.equal(decl.label, 'EP02 音频管线')
  assert.equal(decl.contractVersion, 1)
  assert.equal(decl.input, undefined)
  assert.equal(decl.outputType, undefined)
  const resolved = route({}, dir, 'ep02-audio-pipeline', {})
  assert.equal(resolved.mode, 'workspace')
  assert.match(resolved.script, /audio-pipeline[\\/]manifest\.json$/)
  assert.deepEqual(decl.paramsHint.entrypoints, ['tts/voice_index.py', 'ep02/ep02_sentence_build.py'])
  const routing = readRouting(dir).routing
  assert.equal(routing['ep02-audio-pipeline'].kind, 'audio-pipeline')
  assert.throws(
    () => publishGlobalCapability(dir, 'ep02-audio-pipeline', { kind: 'audio-pipeline', script: manifest, label: 'EP02 音频管线' }, { dataDir: path.join(dir, 'global') }),
    /audio-pipeline.*工作区|工作区.*音频/,
  )
  fs.rmSync(dir, { recursive: true, force: true })
})

test('注册能力出现在 route 里；移除后回到 unregistered', () => {
  const dir = tempWorkspace()
  registerCapability(dir, 'recolor', { script: './scripts/rc.py' })
  const resolved = route({}, dir, 'recolor', {})
  assert.equal(resolved.mode, 'workspace')
  removeCapability(dir, 'recolor')
  assert.equal(route({}, dir, 'recolor', {}).mode, 'unregistered')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('内置能力不可删除', () => {
  const dir = tempWorkspace()
  assert.throws(() => removeCapability(dir, BUILTIN_CAPABILITIES[0]), /内置能力/)
  fs.rmSync(dir, { recursive: true, force: true })
})
