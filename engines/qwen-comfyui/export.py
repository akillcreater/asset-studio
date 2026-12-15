#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把一次拆层运行（qwen_layers.py 的产物）导出成素材包。

用法:
  python export.py --run-dir DIR --library DIR --indices 1,2,3 --name 材质名 \
                   [--formats png|atlas|both] [--note 备注]

产物（<library>/<name>/）:
  layers/layer_XX.png     每层原样 RGBA（formats 含 png 时）
  atlas.png               图集（每格一层，格内是原尺寸，其余透明）
  masks/mask_XX.png       单通道 alpha 遮罩（8bit 灰度）
  atlas.json              图集描述：每层的格子坐标 + 遮罩路径
  preview.png             选中层叠在棋盘格上的预览
  manifest.json           溯源：原图、sha256、拆层参数、每层 alpha 统计

stdout 最后一行是 JSON 结果。
"""
import argparse
import hashlib
import json
import math
import os
import shutil
import sys
import time


def sha256_of(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def rel_path(abs_path, base):
    """包内引用：相对包根、正斜杠，保证整包可搬移。"""
    return os.path.relpath(abs_path, base).replace(os.sep, '/')


def paste_box(base, im, box, w, h):
    """按 bbox 放图：超出画布的部分裁掉（负坐标、比画布大的图都不能直接 alpha_composite）。"""
    bx = int(box.get("x", 0) or 0)
    by = int(box.get("y", 0) or 0)
    bw = int(box.get("w") or im.width)
    bh = int(box.get("h") or im.height)
    if bw <= 0 or bh <= 0:
        return
    scaled = im if im.size == (bw, bh) else im.resize((bw, bh))
    left, top = max(0, bx), max(0, by)
    right, bottom = min(w, bx + bw), min(h, by + bh)
    if right <= left or bottom <= top:
        return
    crop = scaled.crop((left - bx, top - by, right - bx, bottom - by))
    base.alpha_composite(crop, dest=(left, top))


def checker(size, cell=16):
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", size, (255, 255, 255, 255))
    d = ImageDraw.Draw(im)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2 == 0:
                d.rectangle([x, y, min(x + cell - 1, size[0] - 1), min(y + cell - 1, size[1] - 1)],
                            fill=(205, 205, 210, 255))
    return im


def slugify(name):
    keep = []
    for ch in name.strip():
        if ch.isalnum() or ch in "-_":
            keep.append(ch)
        elif ch in " .":
            keep.append("_")
    s = "".join(keep).strip("_")
    return s or "material"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run-dir", default="")
    ap.add_argument("--library", required=True)
    ap.add_argument("--indices", default="", help="逗号分隔，如 1,2,3")
    ap.add_argument("--stack", default="", help="有序层栈 JSON（跨轮合并）；给了就忽略 run-dir/indices")
    ap.add_argument("--name", default=None)
    ap.add_argument("--formats", default="both", choices=["png", "atlas", "both"])
    ap.add_argument("--note", default="")
    ap.add_argument("--names", default="", help='层改名，JSON：{"1":"喇叭","2":"底座"}')
    a = ap.parse_args()

    from PIL import Image

    stack_entries = None
    stack_canvas = None
    if a.stack:
        with open(os.path.abspath(a.stack), "r", encoding="utf-8") as f:
            _stack_doc = json.load(f)
        stack_entries = _stack_doc.get("entries", [])
        stack_canvas = _stack_doc.get("canvas") or None
        if not stack_entries:
            print(json.dumps({"ok": False, "error": "层栈为空"}, ensure_ascii=False))
            return 2
        run = {"input": stack_entries[0].get("sourceImage", ""), "files": [], "engine": "Qwen-Image-Layered"}
        run_dir = ""
        all_layers = []
        picked = []
    if stack_entries is None:
        run_dir = os.path.abspath(a.run_dir)
        run_manifest_path = os.path.join(run_dir, "manifest.json")
        if not os.path.exists(run_manifest_path):
            print(json.dumps({"ok": False, "error": f"找不到运行清单: {run_manifest_path}"}, ensure_ascii=False))
            return 2
        with open(run_manifest_path, "r", encoding="utf-8") as f:
            run = json.load(f)

        all_layers = run.get("files", [])
        picked = []
    for part in a.indices.split(","):
        part = part.strip()
        if not part:
            continue
        try:
            idx = int(part)
        except ValueError:
            print(json.dumps({"ok": False, "error": f"层号必须是整数: {part!r}"}, ensure_ascii=False))
            return 2
        if idx < 0 or idx >= len(all_layers):
            print(json.dumps({"ok": False, "error": f"层号越界: {idx}（共 {len(all_layers)} 层，0..{len(all_layers)-1}）"},
                             ensure_ascii=False))
            return 2
        picked.append(idx)
    if stack_entries is None and not picked:
        print(json.dumps({"ok": False, "error": "没有选中任何层"}, ensure_ascii=False))
        return 2

    ts = time.strftime("%Y%m%d-%H%M%S")
    name = slugify(a.name or os.path.basename(run_dir.rstrip("/\\")) or "material")
    pkg_dir = os.path.join(os.path.abspath(a.library), name)
    os.makedirs(pkg_dir, exist_ok=True)

    # 层改名：导出文件名、图集帧名、遮罩名都用它
    names = {}
    if a.names:
        try:
            parsed = json.loads(a.names)
            if isinstance(parsed, dict):
                names = {int(k): str(v) for k, v in parsed.items() if str(v).strip()}
        except Exception:
            print(json.dumps({"ok": False, "error": "--names 不是合法 JSON 对象"}, ensure_ascii=False))
            return 2

    def base_of(idx):
        return slugify(names.get(idx, "") or "") if names.get(idx) else f"layer_{idx:02d}"

    # 同名去重，避免两层都叫"底座"时互相覆盖
    seen = {}
    def unique_base(idx):
        base = base_of(idx)
        count = seen.get(base, 0) + 1
        seen[base] = count
        return base if count == 1 else f"{base}_{count}"

    stats_by_file = {s.get("file"): s for s in run.get("layer_stats", []) if isinstance(s, dict)}
    layers_info = []
    imgs = []
    if stack_entries is not None:
        # 跨轮有序层栈：严格按 entries 顺序（自底向上），不排序、不改顺序
        for i, entry in enumerate(stack_entries):
            src = os.path.abspath(entry["src"])
            im = Image.open(src).convert("RGBA")
            idx = int(entry.get("index", i))
            imgs.append((idx, src, im, f"layer_{i:02d}"))
    else:
        # 必须按层号升序：底板（层号小、不透明）先叠，上层后叠；否则白底会盖住前景
        for idx in sorted(picked):
            src = all_layers[idx]
            im = Image.open(src).convert("RGBA")
            base = unique_base(idx)
            imgs.append((idx, src, im, base))
        st = stats_by_file.get(os.path.basename(src), {})
        layers_info.append({
            "index": idx,
            "name": base,
            "source": os.path.basename(src),
            "size": list(im.size),
            "alpha_min": st.get("alpha_min"),
            "alpha_max": st.get("alpha_max"),
            "content_bbox": st.get("content_bbox"),
        })

    if stack_canvas and stack_canvas.get("w") and stack_canvas.get("h"):
        w, h = int(stack_canvas["w"]), int(stack_canvas["h"])
    else:
        w, h = imgs[0][2].size
    out = {"layers": [], "masks": [], "atlas": None, "preview": None}

    # 1) 原样 PNG
    if a.formats in ("png", "both"):
        ldir = os.path.join(pkg_dir, "layers")
        os.makedirs(ldir, exist_ok=True)
        for idx, _src, im, base in imgs:
            dst = os.path.join(ldir, f"{base}.png")
            im.save(dst)
            out["layers"].append(rel_path(dst, pkg_dir))

    # 2) 预览：两张
    #    preview.png       透明合成（RGBA，交付目录用这张，避免被当成"素材自带棋盘底"）
    #    preview_checker.png  棋盘封面（RGB，给人看透明边界用）
    bbox_by_index = {}
    if stack_entries is not None:
        for i, entry in enumerate(stack_entries):
            bbox_by_index[i] = entry.get("bbox") or None

    def compose(base):
        for pos, (_idx, _src, im, _base) in enumerate(imgs):
            box = bbox_by_index.get(pos) if stack_entries is not None else None
            if box:
                paste_box(base, im, box, w, h)
            else:
                base.alpha_composite(im)
        return base

    alpha_path = os.path.join(pkg_dir, "preview.png")
    compose(Image.new("RGBA", (w, h), (0, 0, 0, 0))).save(alpha_path)
    out["preview"] = rel_path(alpha_path, pkg_dir)

    checker_path = os.path.join(pkg_dir, "preview_checker.png")
    compose(checker((w, h))).convert("RGB").save(checker_path)
    out["previewChecker"] = rel_path(checker_path, pkg_dir)

    # 3) 图集 + 遮罩
    if a.formats in ("atlas", "both"):
        n = len(imgs)
        cols = max(1, int(math.ceil(math.sqrt(n))))
        rows = int(math.ceil(n / cols))
        aw, ah = cols * w, rows * h
        if aw > 8192 or ah > 8192:
            print(json.dumps({"ok": False,
                              "error": f"图集会超 8192px（{aw}x{ah}），请减层数或降 --max-side"},
                             ensure_ascii=False))
            return 3
        atlas = Image.new("RGBA", (aw, ah), (0, 0, 0, 0))
        mdir = os.path.join(pkg_dir, "masks")
        os.makedirs(mdir, exist_ok=True)
        frames = []
        for i, (idx, _src, im, base) in enumerate(imgs):
            r, c = divmod(i, cols)
            x, y = c * w, r * h
            atlas.alpha_composite(im, dest=(x, y))
            mask_rel = f"masks/{base}_mask.png"
            mask_abs = os.path.join(pkg_dir, "masks", f"{base}_mask.png")
            im.getchannel("A").save(mask_abs)
            out["masks"].append(rel_path(mask_abs, pkg_dir))
            frames.append({"name": base, "x": x, "y": y, "w": w, "h": h,
                           "alphaMask": mask_rel, "source": os.path.basename(_src)})
        atlas_path = os.path.join(pkg_dir, "atlas.png")
        atlas.save(atlas_path)
        atlas_json = os.path.join(pkg_dir, "atlas.json")
        with open(atlas_json, "w", encoding="utf-8") as f:
            json.dump({
                "app": "layer-studio",
                "sourceImage": os.path.basename(run.get("input") or ""),
                "runName": os.path.basename(run_dir),
                "generatedAt": ts,
                "size": [aw, ah],
                "cell": [w, h],
                "frames": frames,
            }, f, ensure_ascii=False, indent=2)
        out["atlas"] = {"image": rel_path(atlas_path, pkg_dir), "json": rel_path(atlas_json, pkg_dir), "size": [aw, ah], "cols": cols, "rows": rows}
        out["masks"] = out["masks"]

    # 4) 溯源清单
    src_image = run.get("input")
    pkg_manifest = {
        "app": "layer-studio",
        "version": 1,
        "material": name,
        "generatedAt": ts,
        "note": a.note,
        "paths": "relative-to-package",
        "sourceImage": os.path.basename(src_image or ""),
        "sourceSha256": sha256_of(src_image) if src_image and os.path.exists(src_image) else None,
        "provenance": {
            "sourcePath": src_image,
            "runDir": run_dir,
            "exportedAt": ts,
        },
        "renderSize": run.get("render_size"),
        "engine": run.get("engine"),
        "params": {"layers": run.get("layers"), "steps": run.get("steps"),
                   "cfg": run.get("cfg"), "seed": run.get("seed"), "prompt": run.get("prompt")},
        "reconstruction": run.get("reconstruction"),
        "selected": layers_info,
        "stack": ([{"order": i, "name": entry.get("name") or f"layer_{i:02d}",
                    "source": {"resultId": entry.get("resultId"), "index": entry.get("index")},
                    "bbox": entry.get("bbox"),
                    **({"op": entry["op"], "sources": entry.get("sources"), "method": entry.get("method") or None} if entry.get("op") else {}),
                    "src": os.path.basename(entry.get("src", ""))} for i, entry in enumerate(stack_entries)]
                  if stack_entries is not None else None),
        "formats": a.formats,
        "files": {k: v for k, v in out.items() if v},
    }
    if stack_entries is not None:
        # --stack 导出可能来自多轮/派生层：旧的单轮 run 元数据在这里已无意义，直接删掉，
        # 不留下 params=null / selected=[] 这种会误导人的空壳。逐层来源以 stack + src 为准。
        for legacy_key in ("sourceImage", "sourceSha256", "renderSize", "engine",
                           "params", "reconstruction", "selected"):
            pkg_manifest.pop(legacy_key, None)
        pkg_manifest["provenance"] = {"mode": "stack", "exportedAt": ts}
    with open(os.path.join(pkg_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(pkg_manifest, f, ensure_ascii=False, indent=2)

    print(json.dumps({"ok": True, "packageDir": pkg_dir, "name": name,
                      "formats": a.formats, "files": {k: v for k, v in out.items() if v},
                      "selected": [i for i, _, _, _ in imgs]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
