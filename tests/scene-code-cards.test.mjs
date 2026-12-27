import test from 'node:test'
import assert from 'node:assert/strict'

import { codeLayerCardFacts, codeSourcePath } from '../client/src/views/SceneCodeLayers.js'

test('scene 代码层卡片 facts：帧范围/当前帧生效/问题优先/行数/参数键/sha', () => {
  const layer = {
    layerId: 'code-1', file: 'tasks/t-023/scene/code/code-1.js', startFrame: 10, durationFrames: 20,
    params: { color: '#fff', size: 16 }, sha256: 'abcdef0123456789', problems: [],
    code: 'const f = args.frame;\nreturn [];\n',
  }
  const active = codeLayerCardFacts(layer, 15, 24)
  assert.equal(active.state, 'active'); assert.equal(active.stateLabel, '本帧生效')
  assert.equal(active.start, 10); assert.equal(active.end, 29); assert.equal(active.seconds, 20 / 24)
  assert.equal(active.lineCount, 3); assert.equal(active.fileName, 'code-1.js')
  assert.deepEqual(active.paramKeys, ['color', 'size']); assert.equal(active.sha, 'abcdef0123456789')
  assert.equal(codeLayerCardFacts(layer, 30, 24).state, 'idle')
  assert.equal(codeLayerCardFacts(layer, 9, 24).state, 'idle')
  assert.equal(codeLayerCardFacts(layer, 0, 0).seconds, 0)

  const broken = codeLayerCardFacts({ ...layer, problems: ['缺少文件'] }, 15, 24)
  assert.equal(broken.state, 'problem'); assert.equal(broken.stateLabel, '有问题 · 未执行')
  assert.deepEqual(broken.problems, ['缺少文件'])

  const empty = codeLayerCardFacts({ layerId: 'code-2', startFrame: 0, durationFrames: 0 }, 0, 24)
  assert.equal(empty.state, 'idle'); assert.equal(empty.lineCount, 0); assert.deepEqual(empty.paramKeys, []); assert.equal(empty.sha, '')
  assert.equal(codeSourcePath('D:/workspace', 'tasks/t-023/scene/code/code-1.js'), 'D:/workspace/tasks/t-023/scene/code/code-1.js')
  assert.equal(codeSourcePath('D:\\workspace\\', 'tasks\\t-023\\scene\\code\\code-1.js'), 'D:\\workspace/tasks/t-023/scene/code/code-1.js')
  assert.equal(codeSourcePath('D:/workspace', 'D:/other/code.js'), 'D:/other/code.js')
  assert.equal(codeSourcePath('', 'tasks/t-023/scene/code/code-1.js'), 'tasks/t-023/scene/code/code-1.js')
})
