import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { buildSceneSnapshot, clearSceneSnapshotCache, initialScene, sceneSnapshotCacheInfo } from '../lib/domain/scene-deliverable.js'

test('B-89 scene snapshot cache 能装下超过 8 个 scene 任务（避免整轮轮询互相逐出）', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-cache-'))
  try {
    clearSceneSnapshotCache()
    for (let i = 0; i < 16; i++) buildSceneSnapshot({ id: 'perf-' + i, title: 'cache ' + i, deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 8 }) }, dir)
    assert.equal(sceneSnapshotCacheInfo().snapshotSize, 16)
    assert.equal(sceneSnapshotCacheInfo().misses, 16)
    buildSceneSnapshot({ id: 'perf-0', title: 'cache 0', deliverableKind: 'scene', scene: initialScene({ fps: 24, durationFrames: 8 }) }, dir)
    assert.equal(sceneSnapshotCacheInfo().hits, 1)
  } finally { clearSceneSnapshotCache(); fs.rmSync(dir, { recursive: true, force: true }) }
})
