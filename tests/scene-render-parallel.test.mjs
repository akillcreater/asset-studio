import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { getConfig } from '../lib/core/store.js'
import { resolvePython } from '../lib/io/engine.js'

const PYTHON = resolvePython(getConfig())
const RANGE = path.resolve('engines/scene-render')

test('scene renderer 并行 workers：自动阈值合理，小 plan 并行输出与串行逐字节一致', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-scene-parallel-'))
  const scriptPath = path.join(dir, 'probe.py')
  try {
    const script = [
      'import io, json, os, sys, tempfile',
      'sys.path.insert(0, r"' + RANGE.replace(/\\/g, '\\\\') + '")',
      'import render_scene as r',
      'if __name__ == "__main__":',
      '    w, h, frames = 64, 64, 18',
      '    draws = [[',
      '        {"type":"rect","x":3,"y":3,"w":30,"h":20,"fill":"#ff000080"},',
      '        {"type":"circle","cx":42,"cy":36,"r":9,"fill":"#00ff0080","stroke":"#0000ff80","strokeWidth":2},',
      '        {"type":"text","x":4,"y":40,"text":str(i),"size":16,"color":"#ffffff80","font":"monospace"},',
      '    ] for i in range(frames)]',
      '    plan = {"width":w,"height":h,"fps":24,"durationFrames":frames,"background":"#000000","clips":[],"audioClips":[],"codeLayers":[],"codeDraws":draws}',
      '    plan_path = os.path.join(tempfile.mkdtemp(), "plan.json")',
      '    with open(plan_path, "w", encoding="utf-8") as f: json.dump(plan, f)',
      '    serial = b"".join(r.draw_visual_frame(plan, i, {}).tobytes() for i in range(frames))',
      '    out = io.BytesIO(); timing = {}',
      '    ok = r._scene_render_parallel(plan_path, out, frames, w, h, 2, timing)',
      '    auto_big = r._scene_worker_count(0, 1920, 1080, 178)',
      '    auto_small = r._scene_worker_count(0, 64, 64, 178)',
      '    auto_short = r._scene_worker_count(0, 1920, 1080, 5)',
      '    print(json.dumps({"ok": ok, "same": out.getvalue() == serial, "mode": timing.get("mode"), "workers": timing.get("workers"), "frameMs": len(timing.get("frameMs", [])), "autoBig": auto_big, "autoSmall": auto_small, "autoShort": auto_short}))',
    ].join('\n')
    fs.writeFileSync(scriptPath, script, 'utf8')
    const raw = execFileSync(PYTHON, [scriptPath], { encoding: 'utf8', timeout: 120000 }).trim().split(/\r?\n/).pop()
    const out = JSON.parse(raw)
    assert.equal(out.ok, true)
    assert.equal(out.same, true, '并行共享内存分帧必须和串行逐字节一致（帧顺序/共享槽复用正确）')
    assert.equal(out.mode, 'parallel')
    assert.equal(out.workers, 2)
    assert.equal(out.frameMs, 18, '并行路径也要记录逐帧耗时')
    assert.ok(out.autoBig >= 2, '1080p 178 帧应自动并行')
    assert.equal(out.autoSmall, 1, '小画布不自动起 worker')
    assert.equal(out.autoShort, 1, '过短帧数不自动起 worker')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
