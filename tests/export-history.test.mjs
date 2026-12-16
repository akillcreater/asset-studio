import test from 'node:test'
import assert from 'node:assert/strict'

import { isExportCurrent } from '../client/src/views/ExportHistoryPanel.js'

test('导出历史有效性：按选定导出的 digest 判断，不按新旧', () => {
  assert.equal(isExportCurrent({ id: 'sr-0002', deliverableDigest: 'sha256:new' }, true, 'sha256:new'), true)
  assert.equal(isExportCurrent({ id: 'sr-0001', deliverableDigest: 'sha256:old' }, true, 'sha256:new'), false)
  assert.equal(isExportCurrent({ id: 'sr-0001', keepsDigest: 'sha256:same' }, true, 'sha256:same'), true)
  assert.equal(isExportCurrent({ deliverableDigest: 'sha256:new' }, false, 'sha256:new'), false)
  assert.equal(isExportCurrent(null, true, 'sha256:new'), false)
})
