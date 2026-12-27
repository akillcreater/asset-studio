import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const scene = fs.readFileSync(new URL('../client/src/views/SceneTaskView.js', import.meta.url), 'utf8')
const css = fs.readFileSync(new URL('../client/src/styles/parts/30-views.css', import.meta.url), 'utf8')

test('导演台播放条 token 化：主播放条和大窗播放条共用 dshas-scene-scrub，带进度/轨道/描边变量', () => {
  assert.equal((scene.match(/className: 'dshas-scene-scrub'/g) || []).length, 2)
  assert.equal((scene.match(/--dshas-scrub-progress/g) || []).length, 2)
  assert.equal((scene.match(/'--dshas-scrub-accent': S\.keepAccent/g) || []).length, 2)
  assert.doesNotMatch(scene, /accentColor:/)
  assert.match(css, /\.dshas-scene-scrub::-webkit-slider-runnable-track/)
  assert.match(css, /linear-gradient\(to right, var\(--dshas-scrub-accent\) 0 var\(--dshas-scrub-progress\)/)
  assert.match(css, /\.dshas-scene-scrub::-webkit-slider-thumb[\s\S]*?width: 12px;[\s\S]*?border: 2px solid var\(--dshas-scrub-halo\)/)
})

test('导演台播放头：从每行 1px 改为一根贯穿 overlay；2px accent + onAccent 外晕 + tip', () => {
  assert.doesNotMatch(scene, /width: 1, background: S\.accent/)
  assert.equal((scene.match(/className: 'dshas-scene-playhead'/g) || []).length, 1)
  assert.match(scene, /className: 'dshas-scene-playhead__tip'/)
  assert.match(scene, /'data-probe': 'scene-playhead'/)
  assert.match(scene, /'aria-hidden': true/)
  assert.match(scene, /'--dshas-playhead-color': S\.keepAccent, '--dshas-playhead-halo': S\.onAccent/)
  assert.match(css, /\.dshas-scene-playhead\s*\{[\s\S]*?width: 2px;[\s\S]*?box-shadow: 0 0 0 1px var\(--dshas-playhead-halo\)/)
  assert.match(css, /\.dshas-scene-playhead__tip\s*\{[\s\S]*?border-top: 7px solid var\(--dshas-playhead-color\)/)
})

test('导演台时间轴：固定 8 行高（16 + 4 + 8×30 + 7×4 = 288px）溢出滚动，刻度尺 sticky，选中行滚入视口', () => {
  assert.match(scene, /className: 'dshas-scene-timeline'/)
  assert.match(scene, /className: 'dshas-scene-timeline-ruler'/)
  assert.match(scene, /alignItems: 'center', background: S\.bg/)
  assert.match(scene, /document\.querySelector\('\[data-probe="scene-clip-' \+ selectedId \+ '"\]'\)/)
  assert.match(scene, /scrollIntoView\(\{ block: 'nearest', inline: 'nearest' \}\)/)
  assert.match(scene, /\}, \[selectedId\]\)/)
  assert.match(css, /\.dshas-scene-timeline\s*\{[\s\S]*?max-height: 288px;[\s\S]*?overflow-y: auto;[\s\S]*?overscroll-behavior: contain;/)
  assert.match(css, /\.dshas-scene-timeline::-webkit-scrollbar\s*\{\s*width: 8px; \}/)
  assert.match(css, /\.dshas-scene-timeline-ruler\s*\{[\s\S]*?position: sticky;[\s\S]*?top: 0;[\s\S]*?z-index: 5;/)
})

test('导演台时间轴文本与片段清单对应：#06 编号、长名 ellipsis + title、bar 只留 #06 · N 帧', () => {
  assert.match(scene, /import \{[^}]*clipRowNo[^}]*\} from '\.\/SceneContentTabs\.js'/)
  assert.match(scene, /const rowNo = clipRowNo\(index\)/)
  assert.match(scene, /title: \(audio \? '♪ ' : ''\) \+ rowNo \+ ' · ' \+ clipLabel\(clip\) \+ ' · ' \+ clip\.durationFrames \+ ' 帧 · ' \+ clip\.clipId/)
  assert.match(scene, /key: 'name', style: \{ minWidth: 0, flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis'/)
  assert.match(scene, /\}, \(audio \? '♪ ' : ''\) \+ rowNo \+ ' · ' \+ clip\.durationFrames \+ ' 帧'\),/)
  assert.doesNotMatch(scene, /^        \}, clipLabel\(clip\)\),$/m)
  assert.match(scene, /textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', '--scene-clip-bg'/)
  assert.doesNotMatch(scene, /textAlign: 'left', display: 'block', '--scene-clip-bg'/)
})
