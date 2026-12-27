import test from 'node:test'
import assert from 'node:assert/strict'

import { formatJavaScriptPreview, isJavaScriptPreviewPath, unwrapFormattedPreview } from '../client/src/views/code-format.js'

test('TextViewer JS 格式化：函数体包装/剥离、不写回、输出与原文语义一致、坏语法回退', async () => {
  const raw = 'var f=args.frame;var out=[];for(var i=0;i<3;i++){out.push({type:"circle",cx:i*10,cy:f,r:2,fill:"#ffffff"})}return out;'
  const result = await formatJavaScriptPreview(raw)
  assert.equal(result.ok, true)
  assert.ok(result.text.split('\n').length > 3)
  assert.match(result.text, /for \(/)
  assert.doesNotMatch(result.text, /__assetStudioPreview/)
  assert.equal(result.changed, true)
  const args = { frame: 7 }
  const originalOps = new Function('args', raw)(args)
  const formattedOps = new Function('args', result.text)(args)
  assert.deepEqual(formattedOps, originalOps)

  const brokenRaw = 'return ;;; {'
  const broken = await formatJavaScriptPreview(brokenRaw)
  assert.equal(broken.ok, false); assert.equal(broken.text, brokenRaw); assert.ok(broken.error.length > 0)
  const empty = await formatJavaScriptPreview('')
  assert.equal(empty.ok, true); assert.equal(empty.text, '')

  assert.equal(isJavaScriptPreviewPath('tasks/t/code-1.js'), true)
  assert.equal(isJavaScriptPreviewPath('tasks/t/code-1.mjs'), true)
  assert.equal(isJavaScriptPreviewPath('tasks/t/code-1.cjs'), true)
  assert.equal(isJavaScriptPreviewPath('tasks/t/scene.json'), false)
  assert.equal(isJavaScriptPreviewPath('tasks/t/readme.md'), false)

  // 浏览器 bundle 实测会多一层 4 空格的基础缩进；包装剥离必须 tolerant 并统一 dedent。
  const overIndented = 'function __assetStudioPreview(args) {\n      var x = 1\n      if (x) {\n        x += 1\n      }\n      return x\n    }\n    '
  assert.equal(unwrapFormattedPreview(overIndented), 'var x = 1\nif (x) {\n  x += 1\n}\nreturn x')
  assert.equal(unwrapFormattedPreview('not wrapped'), null)
})
