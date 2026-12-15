import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  capabilityLibraryDir, listGlobalCapabilities, parseGlobalCapabilityUse,
  resolveGlobalCapabilityUse, removeGlobalCapability,
} from '../lib/core/capability-library.js'
import { bindGlobalCapability, publishGlobalCapability, readRouting, route } from '../lib/core/capabilities.js'
import { capabilitySummary } from '../lib/domain/context.js'

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function tempWorkspace(root) {
  const dir = fs.mkdtempSync(path.join(root, 'ws-'))
  fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
  return dir
}

test('global capability：发布→版本递增→工作区 pin 到指定版本→route/capabilitySummary 可见', () => {
  const dataDir = tempDir('ls-cap-lib-data-')
  const sourceWs = tempWorkspace(dataDir)
  const otherWs = tempWorkspace(dataDir)
  try {
    fs.mkdirSync(path.join(sourceWs, 'scripts'), { recursive: true })
    fs.writeFileSync(path.join(sourceWs, 'scripts', 'recolor.mjs'), 'console.log(JSON.stringify({ok:true, outputs:[]}))\n', 'utf8')
    const first = publishGlobalCapability(sourceWs, 'recolor', { script: './scripts/recolor.mjs', label: '全局重着色', paramsHint: { gain: '数值' } }, { dataDir })
    assert.equal(first.version, 1)
    assert.equal(first.ref, 'global:recolor@1')
    assert.equal(fs.existsSync(path.join(capabilityLibraryDir(dataDir), 'recolor', '1', 'recolor.mjs')), true)
    assert.equal(listGlobalCapabilities(dataDir).length, 1)

    const bound = bindGlobalCapability(otherWs, 'recolor', 'global:recolor@1', { dataDir })
    assert.equal(bound.capability.use, 'global:recolor@1')
    const resolved = route({}, otherWs, 'recolor', {}, { dataDir })
    assert.equal(resolved.mode, 'global')
    assert.equal(resolved.decl.kind, 'layer-op')
    assert.equal(resolved.script, path.join(capabilityLibraryDir(dataDir), 'recolor', '1', 'recolor.mjs'))
    assert.equal(resolved.global.ref, 'global:recolor@1')

    fs.writeFileSync(path.join(sourceWs, 'scripts', 'recolor.mjs'), 'console.log(JSON.stringify({ok:true, outputs:[{path:"x"}]}))\n', 'utf8')
    const second = publishGlobalCapability(sourceWs, 'recolor', { script: './scripts/recolor.mjs' }, { dataDir })
    assert.equal(second.version, 2)
    assert.equal(route({}, otherWs, 'recolor', {}, { dataDir }).script.includes(path.join('recolor', '1')), true)
    bindGlobalCapability(otherWs, 'recolor2', 'global:recolor', { dataDir })
    assert.equal(readRouting(otherWs).routing.recolor2.use, 'global:recolor@2')
    const summary = capabilitySummary(otherWs, { dataDir })
    assert.equal(summary.find((entry) => entry.name === 'recolor').scope, 'global')
    assert.equal(summary.find((entry) => entry.name === 'recolor').scriptName, 'recolor.mjs')
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true })
  }
})

test('global capability：错 ref/缺失版本/sha 被改 都返回 unavailable', () => {
  const dataDir = tempDir('ls-cap-lib-data-')
  const ws = tempWorkspace(dataDir)
  try {
    fs.writeFileSync(path.join(ws, 'op.mjs'), 'export default 1\n', 'utf8')
    const first = publishGlobalCapability(ws, 'my-op', { script: './op.mjs' }, { dataDir })
    assert.equal(first.version, 1)
    assert.equal(parseGlobalCapabilityUse('global:my-op@1').version, 1)
    assert.equal(parseGlobalCapabilityUse('global:bad name@1'), null)
    assert.equal(resolveGlobalCapabilityUse('global:my-op@99', dataDir).ok, false)
    assert.throws(() => bindGlobalCapability(ws, 'my-op', 'global:my-op@99', { dataDir }), /没有/)

    const script = path.join(capabilityLibraryDir(dataDir), 'my-op', '1', 'op.mjs')
    fs.appendFileSync(script, '\n// tampered\n', 'utf8')
    assert.equal(resolveGlobalCapabilityUse('global:my-op@1', dataDir).ok, false)
    assert.equal(route({}, ws, 'my-op', {}, { dataDir }).mode, 'unregistered')
  } finally { fs.rmSync(dataDir, { recursive: true, force: true }) }
})

test('global capability：可摘除某个全局版本（索引与目录）', () => {
  const dataDir = tempDir('ls-cap-lib-data-')
  const ws = tempWorkspace(dataDir)
  try {
    fs.writeFileSync(path.join(ws, 'op.mjs'), 'x', 'utf8')
    publishGlobalCapability(ws, 'my-op', { script: './op.mjs' }, { dataDir })
    assert.equal(removeGlobalCapability('my-op', 1, { dataDir }).removed, 'my-op@1')
    assert.equal(listGlobalCapabilities(dataDir).length, 0)
    assert.equal(fs.existsSync(path.join(capabilityLibraryDir(dataDir), 'my-op', '1')), false)
    assert.throws(() => removeGlobalCapability('my-op', 1, { dataDir }), /没有/)
  } finally { fs.rmSync(dataDir, { recursive: true, force: true }) }
})
