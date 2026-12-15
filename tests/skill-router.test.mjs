import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SKILL_DIR = path.join(ROOT, 'skills', 'asset-studio')

test('asset-studio skill: 按 deliverableKind 只读对应 reference；路由页为入口约 2.9k 字', () => {
  const router = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
  assert.ok(router.length < 5000, 'router should stay small')
  for (const kind of ['layer-stack', 'sprite', 'scene']) {
    assert.ok(router.includes('references/' + kind + '.md'), 'router missing ' + kind)
    assert.ok(fs.existsSync(path.join(SKILL_DIR, 'references', kind + '.md')))
  }
  assert.match(router, /不要一次加载三份/)
  assert.ok(router.includes('references/scene-cookbook.md'))
  assert.ok(fs.existsSync(path.join(SKILL_DIR, 'references', 'scene-cookbook.md')))
  assert.equal(fs.readFileSync(path.join(SKILL_DIR, 'references', 'scene-cookbook.md'), 'utf8'), fs.readFileSync(path.join(ROOT, 'docs', 'SCENE_COOKBOOK.md'), 'utf8'))
  const scene = fs.readFileSync(path.join(SKILL_DIR, 'references', 'scene.md'), 'utf8')
  assert.match(scene, /scene_apply/)
  assert.match(scene, /scene_review/)
  const sprite = fs.readFileSync(path.join(SKILL_DIR, 'references', 'sprite.md'), 'utf8')
  assert.match(sprite, /sprite_review/)
  assert.match(sprite, /sprite_get/)
  const layer = fs.readFileSync(path.join(SKILL_DIR, 'references', 'layer-stack.md'), 'utf8')
  assert.match(layer, /task_run/)
  assert.match(layer, /layer_review/)
})
