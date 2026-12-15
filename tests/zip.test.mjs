/**
 * ZIP 写入器（store 模式）：结构正确、条目可读、内容一字不差。
 *
 * 交付包依赖它；一旦 EOCD/中央目录写错，Windows 资源管理器能打开但解压工具会失败，
 * 所以这里直接校验本地头 + 中央目录 + EOCD 的三处一致。
 */
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import test from 'node:test'

import { createZipBuffer, listZipEntries } from '../lib/core/zip.js'

test('写出的 zip 有正确签名与条目名', () => {
  const buffer = createZipBuffer([
    { name: 'a/one.txt', data: Buffer.from('hello') },
    { name: 'b/two.bin', data: Buffer.from([0, 1, 2, 3]) },
  ])
  assert.equal(buffer.readUInt32LE(0), 0x04034b50, '本地头签名')
  assert.deepEqual(listZipEntries(buffer), ['a/one.txt', 'b/two.bin'])
  // EOCD 在尾部：条目数 = 2
  const eocd = buffer.length - 22
  assert.equal(buffer.readUInt32LE(eocd), 0x06054b50)
  assert.equal(buffer.readUInt16LE(eocd + 8), 2)
  assert.equal(buffer.readUInt16LE(eocd + 10), 2)
})

test('store 模式内容原样可读（CRC 与长度自洽）', () => {
  const text = 'layer payload ' + 'x'.repeat(64)
  const data = Buffer.from(text)
  const buffer = createZipBuffer([{ name: 'layer.txt', data }])
  const nameLength = Buffer.byteLength('layer.txt')
  const dataStart = 30 + nameLength
  const stored = buffer.slice(dataStart, dataStart + data.length)
  assert.equal(stored.toString('utf8'), text)
  const crc = buffer.readUInt32LE(14)
  assert.equal(crc, zlib.crc32(data), 'CRC32 与 zlib 一致')
  assert.equal(buffer.readUInt32LE(18), data.length, '压缩后大小 = 原始（store）')
  assert.equal(buffer.readUInt32LE(22), data.length)
})

test('同输入同输出（时间固定时字节一致）', () => {
  const at = new Date(2026, 0, 2, 3, 4, 6)
  const one = createZipBuffer([{ name: 'x.txt', data: Buffer.from('a'), mtime: at }])
  const two = createZipBuffer([{ name: 'x.txt', data: Buffer.from('a'), mtime: at }])
  assert.equal(one.equals(two), true)
})
