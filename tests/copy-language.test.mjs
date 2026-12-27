import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (name) => fs.readFileSync(new URL('../client/src/' + name, import.meta.url), 'utf8')

test('B-108 UI 文案中文统一：看板/元信息/检索不再混用 NOW revision job id 等', () => {
  const board = read('views/ProjectBoard.js')
  assert.match(board, /当前重点 · /)
  assert.match(board, /等待中/)
  assert.match(board, /已完成/)
  assert.match(board, /版本号 /)
  assert.match(board, /工作区级/)
  assert.ok(!board.includes('NOW · '))
  assert.ok(!board.includes("workspace 级"))
  assert.ok(!board.includes('WIP=1'))
  assert.ok(!board.includes('completedAt + evidence'))
  const panel = read('containers/Panel.js')
  assert.match(panel, /版本号 '/)
  assert.match(panel, /Git '/)
  assert.match(panel, /智能体'/)
  const search = read('views/TaskSearchPanel.js')
  assert.ok(!search.includes('空格分词 AND'))
  assert.match(search, /任务编号 \/ 标题/)
  assert.match(search, /未归档 \/ 已归档/)
  const batch = read('containers/TaskBatchDialog.js')
  assert.ok(!batch.includes('个 job'))
  assert.ok(!batch.includes('创建新 job'))
  assert.ok(!batch.includes('dry-run'))
})
