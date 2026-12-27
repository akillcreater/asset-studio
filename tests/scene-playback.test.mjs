import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

import {
  actorStateFrame, collectStageDraws, collectPlaybackPreload, playbackLookaheadFrames, playbackTargetFrame,
  createPlaybackMonitor, ensurePlaybackImage, summarizePlayback, audioSeekableAt,
} from '../client/src/views/scene-playback.js'

const api = { image: (abs, version) => abs + '|' + version }

function imageClip(overrides = {}) {
  return {
    clipId: 'c-image', assetId: 'as-img', assetVersion: 1, visible: true, startFrame: 10, durationFrames: 5,
    fileAbs: '/img.png', asset: { assetType: 'image' }, version: { sha256: 'shaI' },
    transform: { x: 5, y: 2, scale: 0.5, rotation: 10 }, opacity: 0.7, ...overrides,
  }
}

test('B-114 collectStageDraws：clip 起止边界/sprite 源帧/VFR 及 25D 判定与原 stageDraws 等价', () => {
  const image = imageClip()
  const onlyImage = { clips: [image], actorClips: [], actors: [], fps: 24, api }
  assert.equal(collectStageDraws({ ...onlyImage, frame: 9 }).length, 0)
  const first = collectStageDraws({ ...onlyImage, frame: 10 })[0]
  assert.deepEqual({ src: first.src, x: first.x, y: first.y, scale: first.scale, rotation: first.rotation, opacity: first.opacity, smooth: first.smooth, depth: first.depth }, { src: '/img.png|shaI', x: 5, y: 2, scale: 0.5, rotation: 10, opacity: 0.7, smooth: true, depth: undefined })
  assert.equal(collectStageDraws({ ...onlyImage, frame: 14 }).length, 1)
  assert.equal(collectStageDraws({ ...onlyImage, frame: 15 }).length, 0)
  assert.equal(collectStageDraws({ ...onlyImage, frame: 10, clips: [imageClip({ visible: false })] }).length, 0)
  assert.equal(collectStageDraws({ ...onlyImage, frame: 10, clips: [imageClip({ opacity: 0 })] }).length, 0)
  assert.equal(collectStageDraws({ ...onlyImage, frame: 10, clips: [imageClip({ transform: { x: 0, y: 0, scale: 1, rotation: 0, z: 30 } })] })[0].depth, true)

  const sprite = {
    clipId: 'c-sprite', assetId: 'as-spr', assetVersion: 1, visible: true, startFrame: 0, durationFrames: 5,
    asset: { assetType: 'sprite' }, version: { fps: 12, loop: true, sha256: 'sh' }, frames: [{ abs: '/f0.png', sha256: 's0' }, { abs: '/f1.png', sha256: 's1' }],
    inFrame: 0, speed: 1, loop: 'inherit', transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  }
  const sourceAt = (frame, edits = {}) => collectStageDraws({ clips: [{ ...sprite, ...edits }], actorClips: [], actors: [], fps: 24, api, frame })[0]?.src || ''
  assert.deepEqual([0, 1, 2, 3, 4].map((f) => sourceAt(f)), ['/f0.png|s0', '/f0.png|s0', '/f1.png|s1', '/f1.png|s1', '/f0.png|s0'])
  assert.equal(sourceAt(4, { loop: 'once' }), '')

  const video = { clipId: 'c-video', assetId: 'as-vid', assetVersion: 1, visible: true, startFrame: 5, durationFrames: 2, fileAbs: '/v.mp4', asset: { assetType: 'video' }, videoFrames: ['/v0.png', '/v1.png'], version: {}, transform: {}, opacity: 1 }
  assert.deepEqual([5, 6].map((frame) => collectStageDraws({ clips: [video], actorClips: [], actors: [], fps: 24, api, frame })[0]?.src), ['/v0.png|', '/v1.png|'])
})

test('B-114 actorStateFrame / collectStageDraws：actor 源帧与嘴型 patch 仍随当前帧注入', () => {
  const actor = {
    actorId: 'a1', states: { idle: { loop: 'loop', resolved: { fps: 24, frames: [{ abs: '/a0.png', sha256: 'a0', index: 0 }, { abs: '/a1.png', sha256: 'a1', index: 1 }] } } },
    mouth: { slot: { x: 3, y: 4 }, shapes: { open: { resolved: { fileAbs: '/mouth.png', sha256: 'm0', assetId: 'as-mouth' } } } },
  }
  assert.equal(actorStateFrame(actor, 'idle', 1, 24).sha256, 'a1')
  const actorClip = { actorClipId: 'ac1', actorId: 'a1', startFrame: 1, durationFrames: 2, visible: true, transform: { x: 30, y: 40, scale: 2, rotation: 0 }, opacity: 1, trace: [{ state: 'idle', stateFrame: 0 }, { state: 'idle', stateFrame: 1 }], mouthKeys: ['', 'open'], mouthAnchors: [null, { x: 5, y: 6 }] }
  const draws = collectStageDraws({ clips: [], actorClips: [actorClip], actors: [actor], fps: 24, api, frame: 2 })
  assert.equal(draws.length, 2)
  assert.equal(draws[0].clipId, 'actor:ac1'); assert.equal(draws[0].src, '/a1.png|a1')
  assert.equal(draws[1].clipId, 'actor-mouth:ac1'); assert.equal(draws[1].src, '/mouth.png|m0')
  assert.equal(draws[1].x, 5 * 2 + 30); assert.equal(draws[1].y, 6 * 2 + 40)
  assert.equal(collectStageDraws({ clips: [], actorClips: [actorClip], actors: [actor], fps: 24, api, frame: 0 }).length, 0)
})

test('B-114 预载窗口：按 1.25s 提前发现未来 clip sources，去重且不把过去素材列入', () => {
  assert.deepEqual([1, 24, 30, 100].map(playbackLookaheadFrames), [12, 30, 38, 90])
  const base = imageClip({ clipId: 'base', startFrame: 0, durationFrames: 60, fileAbs: '/base.png', version: { sha256: 'b' } })
  const late = imageClip({ clipId: 'late', startFrame: 20, durationFrames: 5, fileAbs: '/late.png', version: { sha256: 'l' } })
  const input = { clips: [base, late], actorClips: [], actors: [], fps: 24, api }
  const from0 = collectPlaybackPreload(input, 0, 60)
  assert.ok(from0.some((item) => item.src === '/late.png|l' && item.frame === 20))
  assert.equal(new Set(from0.map((item) => item.src)).size, from0.length)
  assert.ok(!collectPlaybackPreload(input, 35, 60).some((item) => item.src === '/late.png|l'))
  assert.ok(collectPlaybackPreload(input, 35, 60).some((item) => item.src === '/base.png|b'))
})

test('B-114 时间驱动时钟 + 监控：按经过时间取帧，跳帧计数并记录最近播放 fps', () => {
  assert.equal(playbackTargetFrame({ startFrame: 10, startTime: 1000, now: 1041, fps: 24, duration: 100 }), 10)
  assert.equal(playbackTargetFrame({ startFrame: 10, startTime: 1000, now: 1042, fps: 24, duration: 100 }), 11)
  assert.equal(playbackTargetFrame({ startFrame: 10, startTime: 1000, now: 1050, fps: 24, duration: 100 }), 11, '多出来的毫秒归还给下一个目标时间')
  assert.equal(playbackTargetFrame({ startFrame: 10, startTime: 1000, now: 999999, fps: 24, duration: 100 }), 99)
  const m = createPlaybackMonitor()
  m.reset(0, 0, 24)
  m.observe(42, 1); m.observe(84, 2)
  assert.equal(m.snapshot(84).actualFps, 23.8)
  assert.equal(m.snapshot(84).droppedFrames, 0)
  m.observe(300, 5)
  const snap = m.snapshot(300)
  assert.equal(snap.droppedFrames, 2); assert.equal(snap.maxJumpFrames, 2); assert.equal(snap.observedFrames, 3)
  assert.equal(snap.actualFps, 10, '实测 fps 按实际观察到的新帧数算；跳帧不能让实测 fps 虚报为目标值')
  assert.equal(snap.stalledMs, 0)
  assert.equal(m.snapshot(500).stalledMs, 200)
})

test('B-114 ensurePlaybackImage：重复 src 只建一个 Image，loaded/error 均触发重绘回调', () => {
  const oldImage = globalThis.Image
  try {
    globalThis.Image = class { constructor() { this.onload = null; this.onerror = null; this.width = 2; this.height = 2 } set src(value) { this._src = value } }
    const cache = new Map(); const ticks = []
    const first = ensurePlaybackImage(cache, '/x.png|s1', () => ticks.push('ok'))
    assert.equal(cache.size, 1); assert.equal(first.img._src, '/x.png|s1'); assert.equal(first.loaded, false)
    assert.equal(ensurePlaybackImage(cache, '/x.png|s1', () => ticks.push('dup')), first)
    first.img.onload(); assert.equal(first.loaded, true); assert.equal(ticks.length, 1)
    const broken = ensurePlaybackImage(cache, '/bad.png|s2', () => ticks.push('bad'))
    broken.img.onerror(); assert.equal(broken.error, true); assert.equal(ticks.length, 2)
    assert.equal(cache.size, 2)
  } finally { if (oldImage === undefined) delete globalThis.Image; else globalThis.Image = oldImage }
})

test('B-114 audioSeekableAt：暂停恢复遇到 seekable=[0,0] 时不能直接 currentTime，应触发 load 后重试', () => {
  const bad = { seekable: { length: 1, start: () => 0, end: () => 0 } }
  const good = { seekable: { length: 1, start: () => 0, end: () => 34.125 } }
  assert.equal(audioSeekableAt(bad, 19.5), false)
  assert.equal(audioSeekableAt(bad, 0), true)
  assert.equal(audioSeekableAt(good, 19.5), true)
  assert.equal(audioSeekableAt(good, 34.125), true, '端点容差允许直接 seek 到末尾')
  assert.equal(audioSeekableAt(good, 34.3), false)
  assert.equal(audioSeekableAt({ seekable: { length: 1, start: () => 0, end: () => Infinity } }, 19.5), true, 'duration/seekable=Infinity 时可 currentTime seek，不应触发多余 reload')
  assert.equal(audioSeekableAt({ seekable: { length: 0 } }, 12.5), false)
  assert.equal(audioSeekableAt(null, 12.5), false)
  assert.equal(audioSeekableAt(good, NaN), true, '非法目标按 0 处理，不触发无限 reload')
})

test('B-114 summarizePlayback：诊断文本报告本帧已载/未就绪/失败、缓存加载中与等待素材', () => {
  const m = createPlaybackMonitor(); m.reset(0, 0, 24)
  const cache = new Map([
    ['a', { loaded: true, requestedAt: 0, loadedAt: 5 }],
    ['b', { loaded: false, error: false }],
    ['c', { loaded: false, error: true }],
  ])
  const stageDraws = [{ src: 'a', clipId: 'c1' }, { src: 'b', clipId: 'c2' }, { src: 'c', clipId: 'c3' }, { src: 'e', clipId: 'c4' }]
  const diag = summarizePlayback({ stageDraws, cache, monitor: m, now: 500, playing: true, fps: 24, frame: 0, duration: 10 })
  assert.equal(diag.loaded, 1); assert.equal(diag.missing, 2); assert.equal(diag.failed, 1)
  assert.equal(diag.pendingSources, 1); assert.equal(diag.loadedSources, 1); assert.equal(diag.failedSources, 1)
  assert.equal(diag.waiting, true)
  assert.match(diag.text, /播放诊断 · 播放中 · 实测 0\.0 \/ 24 fps/)
  assert.match(diag.text, /本帧素材 1\/4 · 未就绪 2（c2、c4） · 失败 1（c3）/)
  assert.match(diag.text, /预载队列 1 · 缓存 1 已载 \/ 1 失败 \/ 平均 5ms/)
  assert.equal(summarizePlayback({ stageDraws, cache, monitor: m, now: 500, playing: false, fps: 24, frame: 0, duration: 10 }).waiting, false)
})

test('B-114 SceneTaskView 接线：时间驱动 rAF、门控等素材、预载 ahead、同一帧诊断 visible', () => {
  const src = fs.readFileSync(new URL('../client/src/views/SceneTaskView.js', import.meta.url), 'utf8')
  assert.match(src, /collectStageDraws\(\{ clips, actorClips, actors, fps, frame: safeFrame, api, dragPreview \}\)/)
  assert.match(src, /collectPlaybackPreload\(\{ clips, actorClips, actors, fps, api \}, safeFrame, duration\)/)
  assert.match(src, /requestAnimationFrame\(tick\)/)
  assert.match(src, /if \(blocked\) \{ raf = requestAnimationFrame\(tick\); return \}/)
  assert.match(src, /for \(const wanted of preloadSources\) ensurePlaybackImage/)
  assert.match(src, /'data-probe': 'scene-big-diagnostics'/)
  assert.match(src, /'data-probe': 'scene-playback-diagnostics'/)
  assert.match(src, /playbackDiag\.text/)
  assert.match(src, /if \(!audioSeekableAt\(el, wanted\)\) \{/)
  assert.match(src, /addEventListener\('loadedmetadata', \(\) => setImageTick/)
  assert.match(src, /const tries = audioSeekRetryRef\.current\.get\(clip\.clipId\) \|\| 0/)
  assert.match(src, /\}, \[safeFrame, playing, fps, audioClips, imageTick\]\)/)
})
