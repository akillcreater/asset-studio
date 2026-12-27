import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { boardView, readProjectBoard, renderProjectBoard } from '../lib/domain/project-board.js'
import { createWorkspaceToolDefs } from '../lib/tools/workspace.js'
import { shouldQueueToolCall } from '../lib/domain/write-scope.js'

test('workspace 项目看板：get/update、WIP=1、四格、DONE evidence、revision 冲突、持久文件与写队列', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-project-board-'))
  try {
    fs.mkdirSync(path.join(dir, '.assetstudio'), { recursive: true })
    fs.writeFileSync(path.join(dir, '.assetstudio', 'workspace.json'), JSON.stringify({ schemaVersion: 9, revision: 1, workspaceId: 'ws-board', name: 'board-test', git: { enabled: false }, tasks: [] }))
    let commits = 0
    const defs = createWorkspaceToolDefs({
      resolveWorkspace: () => ({ workspaceDir: dir }), sessionOf: () => '', text: (s) => ({ text: s }),
      commitWorkspace: async () => { commits += 1; return { ok: true, message: 'fake commit' } },
    })
    const get = defs.find((d) => d.name === 'workspace_board_get')
    const upd = defs.find((d) => d.name === 'workspace_board_update')
    assert.ok(get && upd)
    const initial = await get.execute({}, {})
    assert.equal(initial.board.revision, 0); assert.equal(initial.board.now, null)
    assert.deepEqual([initial.board.waiting.length, initial.board.backlog.length, initial.board.done.length], [0, 0, 0])
    assert.match(renderProjectBoard(initial.board), /NOW（1）\n  （空）/)
    assert.equal(initial.board.nextId, undefined)
    assert.equal(fs.existsSync(path.join(dir, '.assetstudio', 'project-board.json')), false)

    const upd1 = await upd.execute({ baseRevision: 0, action: 'add', bucket: 'backlog', text: '做第二条任务', taskId: 't-019', resultId: 'sr-0001', path: 'tasks/t-019/scene/x.json' }, {})
    assert.equal(upd1.revision, 1); assert.equal(upd1.board.backlog[0].id, 'pb-0001'); assert.equal(upd1.board.backlog[0].taskId, 't-019')
    assert.equal(commits, 1)
    assert.equal(upd1.board.revision, 1)
    assert.ok(fs.existsSync(path.join(dir, '.assetstudio', 'project-board.json')))
    assert.match(upd1.text, /变更：add backlog pb-0001/)
    assert.match(renderProjectBoard(upd1.board), /BACKLOG（1）[\s\S]*做第二条任务/)
    await upd.execute({ baseRevision: 1, action: 'add', bucket: 'waiting', text: '等主人确认口型' }, {})
    const setNow = await upd.execute({ baseRevision: 2, action: 'set_now', id: 'pb-0001' }, {})
    assert.equal(setNow.board.now.id, 'pb-0001'); assert.equal(setNow.board.backlog.length, 0); assert.equal(setNow.revision, 3)

    await assert.rejects(() => upd.execute({ baseRevision: 3, action: 'set_now', text: '想再塞一条 NOW' }, {}), /NOW 只能一条/)
    await assert.rejects(() => upd.execute({ baseRevision: 3, action: 'add', bucket: 'now', text: 'x' }, {}), /set_now/)
    await assert.rejects(() => upd.execute({ baseRevision: 3, action: 'add', bucket: 'done', text: '没证据' }, {}), /需要 evidence/)

    const moved = await upd.execute({ baseRevision: 3, action: 'move', id: 'pb-0001', bucket: 'backlog' }, {})
    assert.equal(moved.board.now, null); assert.equal(moved.board.backlog.length, 1); assert.equal(moved.revision, 4)
    const completed = await upd.execute({ baseRevision: 4, action: 'complete', id: 'pb-0001', evidence: '207 cases 全过' }, {})
    assert.equal(completed.board.now, null); assert.equal(completed.board.done[0].id, 'pb-0001')
    assert.equal(completed.board.done[0].evidence, '207 cases 全过'); assert.ok(completed.board.done[0].completedAt)
    assert.equal(completed.revision, 5)
    const movedDone = await upd.execute({ baseRevision: 5, action: 'move', id: 'pb-0002', bucket: 'done', evidence: '主人确认' }, {})
    assert.equal(movedDone.board.waiting.length, 0); assert.equal(movedDone.board.done.length, 2)
    assert.match(renderProjectBoard(movedDone.board), /DONE（2）[\s\S]*207 cases 全过/)
    const back = await upd.execute({ baseRevision: 6, action: 'move', id: 'pb-0002', bucket: 'backlog' }, {})
    assert.equal(back.board.backlog[0].completedAt, undefined); assert.equal(back.board.done.length, 1); assert.equal(back.revision, 7)
    const newNow = await upd.execute({ baseRevision: 7, action: 'set_now', text: '当前只做这一件' }, {})
    assert.equal(newNow.board.now.text, '当前只做这一件'); assert.equal(newNow.board.now.id, 'pb-0003')
    assert.equal(newNow.revision, 8); assert.equal(commits, 8)

    await assert.rejects(() => upd.execute({ baseRevision: 7, action: 'set_now', text: 'stale overwrite' }, {}), /revision 不一致/)
    await assert.rejects(() => upd.execute({ baseRevision: 8, action: 'update', id: 'pb-0003', text: '' }, {}), /text 不能为空/)
    await assert.rejects(() => upd.execute({ action: 'add', bucket: 'backlog', text: 'x' }, {}), /baseRevision/)
    const updated = await upd.execute({ baseRevision: 8, action: 'update', id: 'pb-0003', text: '已改文案', path: 'tasks/t-037' }, {})
    assert.equal(updated.board.now.text, '已改文案'); assert.equal(updated.board.now.path, 'tasks/t-037'); assert.equal(updated.revision, 9)
    const removed = await upd.execute({ baseRevision: 9, action: 'remove', id: 'pb-0002' }, {})
    assert.equal(removed.board.backlog.length, 0); assert.equal(removed.revision, 10)

    const latest = await get.execute({}, {})
    assert.equal(latest.board.revision, 10); assert.equal(latest.board.now.id, 'pb-0003')
    assert.equal(readProjectBoard(dir).nextId, 4)
    assert.equal(boardView(readProjectBoard(dir)).revision, 10)
    assert.equal(shouldQueueToolCall('workspace_board_get', {}), false)
    assert.equal(shouldQueueToolCall('workspace_board_update', {}), true)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
