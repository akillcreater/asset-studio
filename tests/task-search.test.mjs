import test from 'node:test'
import assert from 'node:assert/strict'

import { taskKindOf, taskMatchesSearch, taskProgressBucket, taskSearchActiveCount, TASK_SEARCH_KINDS, TASK_SEARCH_PROGRESS } from '../client/src/views/TaskSearchPanel.js'

test('B-90 任务检索：id/标题 AND 词、类型、进度桶、活跃条件计数', () => {
  const tasks = [
    { id: 't-023', title: 'EP02正片·①-3~5 铺·讲·陪', deliverableKind: 'scene', progress: { doneCount: 5, total: 5, stateLabel: '已交付' } },
    { id: 't-031', title: 'P4a 验收（临时）· audio asset add_clip', deliverableKind: 'scene', progress: { doneCount: 2, total: 5, stateLabel: '待确认' } },
    { id: 't-012', title: '大肥鱼-131-透明底', deliverableKind: 'layer-stack', progress: { doneCount: 0, total: 5, stateLabel: '待处理' } },
    { id: 't-099', title: '口型动画', deliverableKind: 'sprite', progress: { doneCount: 3, total: 5, stateLabel: '进行中' } },
    { id: 't-100', title: '音频任务', deliverableKind: 'audio', progress: { doneCount: 0, total: 5, stateLabel: '待处理' } },
  ]
  assert.equal(taskKindOf({ id: 'legacy' }), 'layer-stack')
  assert.equal(taskProgressBucket(tasks[0]), 'done')
  assert.equal(taskProgressBucket(tasks[1]), 'confirm')
  assert.equal(taskProgressBucket(tasks[2]), 'todo')
  assert.equal(taskProgressBucket(tasks[3]), 'doing')
  assert.deepEqual(TASK_SEARCH_KINDS.map((item) => item.value), ['all', 'scene', 'sprite', 'audio', 'layer-stack'])
  assert.deepEqual(TASK_SEARCH_PROGRESS.map((item) => item.value), ['all', 'todo', 'doing', 'confirm', 'done'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { query: 't-023' })).map((task) => task.id), ['t-023'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { query: 'ep02 铺' })).map((task) => task.id), ['t-023'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { kind: 'scene' })).map((task) => task.id), ['t-023', 't-031'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { query: 'audio', kind: 'scene' })).map((task) => task.id), ['t-031'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { progress: 'confirm' })).map((task) => task.id), ['t-031'])
  assert.deepEqual(tasks.filter((task) => taskMatchesSearch(task, { kind: 'layer-stack' })).map((task) => task.id), ['t-012'])
  assert.equal(tasks.filter((task) => taskMatchesSearch(task, { query: '不存在' })).length, 0)
  assert.equal(taskSearchActiveCount({ query: '  ', kind: 'all', progress: 'all' }), 0)
  assert.equal(taskSearchActiveCount({ query: ' ep02 ', kind: 'scene', progress: 'doing' }), 3)
})
