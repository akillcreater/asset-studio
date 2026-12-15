import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { addAssetVersion, compactAssetForList, getAsset, importAsset, listAssets } from '../lib/core/assets.js'
import { probeAudioFile } from '../lib/core/audio-assets.js'

function makeWav(sampleRate = 8000, seconds = 0.5, channels = 1) {
  const frames = Math.round(sampleRate * seconds)
  const data = Buffer.alloc(frames * channels * 2)
  for (let i = 0; i < frames; i += 1) {
    const sample = Math.round(Math.sin((i / sampleRate) * Math.PI * 2 * 440) * 5000)
    for (let c = 0; c < channels; c += 1) data.writeInt16LE(sample, (i * channels + c) * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii'); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * channels * 2, 28)
  header.writeUInt16LE(channels * 2, 32); header.writeUInt16LE(16, 34); header.write('data', 36, 'ascii'); header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test('音频资产：导入 WAV 记录时长/采样率/声道，按 sha 去重并可追加版本', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-audio-asset-'))
  try {
    const ws = path.join(root, 'ws')
    fs.mkdirSync(path.join(ws, '.assetstudio'), { recursive: true })
    const wav = path.join(root, 'click.wav')
    fs.writeFileSync(wav, makeWav(8000, 0.5, 1))
    const facts = probeAudioFile(wav)
    assert.equal(facts.durationMs, 500)
    assert.equal(facts.sampleRate, 8000)
    assert.equal(facts.channels, 1)
    assert.equal(facts.mime, 'audio/wav')

    const first = importAsset(ws, wav, { alias: 'click', tags: ['sfx'] })
    assert.equal(first.created, true)
    assert.equal(first.asset.assetType, 'audio')
    assert.equal(first.asset.role, 'audio')
    assert.equal(first.asset.status, 'draft')
    assert.equal(first.version.durationMs, 500)
    assert.equal(first.version.sampleRate, 8000)
    assert.equal(first.version.channels, 1)
    assert.equal(first.version.mime, 'audio/wav')
    assert.deepEqual(listAssets(ws, { assetType: 'audio' }).map((row) => row.id), [first.asset.id])
    assert.equal(listAssets(ws, { assetType: 'image' }).length, 0)
    assert.equal(compactAssetForList(first.asset).durationMs, 500)

    const again = importAsset(ws, wav, { alias: 'different' })
    assert.equal(again.created, false)
    assert.equal(again.asset.id, first.asset.id)

    const longer = path.join(root, 'click2.wav')
    fs.writeFileSync(longer, makeWav(16000, 0.25, 2))
    const next = addAssetVersion(ws, first.asset.id, longer)
    assert.equal(next.created, true)
    assert.equal(next.version.version, 2)
    assert.equal(next.version.durationMs, 250)
    assert.equal(next.version.sampleRate, 16000)
    assert.equal(next.version.channels, 2)
    assert.equal(getAsset(ws, first.asset.id).asset.currentVersion, 2)
    assert.equal(compactAssetForList(listAssets(ws, { assetType: 'audio' })[0]).durationMs, 250)

    const png = path.join(root, 'not-audio.png')
    fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7ZxioAAAAASUVORK5CYII=', 'base64'))
    assert.throws(() => addAssetVersion(ws, first.asset.id, png), /资产类型不匹配/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
