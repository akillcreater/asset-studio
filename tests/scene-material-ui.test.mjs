import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

test('B-110 P3：素材库 clip 创建入口 / approved 过滤 / 依赖详情 / asset insert 回调', () => {
  const lib = read('client/src/views/SceneMaterialLibrary.js')
  assert.match(lib, /'data-probe': 'scene-material-create-from-clips'/)
  assert.match(lib, /从场景 clip 建素材/)
  assert.match(lib, /assetMode: detail\.kind === 'asset'/)
  assert.match(lib, /detail\.kind === 'asset' \? '发新版本（选当前场景 clip）'/)
  assert.match(lib, /'data-probe': 'scene-material-asset-deps'/)
  assert.match(lib, /detail\.assetDependencies/)
  assert.match(lib, /clips: props\.clips \|\| \[\]/)

  const dialog = read('client/src/views/SceneMaterialCreateDialog.js')
  assert.match(dialog, /const clipMode = props\.assetMode === true/)
  assert.match(dialog, /clip\.asset\.status === 'approved'/)
  assert.match(dialog, /disabled: !approved/)
  assert.match(dialog, /clipIds: ids/)
  assert.match(dialog, /'data-probe': 'scene-material-clip-option-/)

  const scene = read('client/src/views/SceneTaskView.js')
  assert.match(scene, /layers: codeLayers, clips: allClips/)
  assert.match(scene, /Array\.isArray\(response\.insertedClipIds\)/)
  assert.match(scene, /setContentTab\(response\.materialKind === 'asset' \? 'clips' : 'codeLayers'\)/)
})
