"""按给定顺序（自底向上）合成多层为一张 RGBA。纯本地、确定性。

用法：
  python merge_layers.py --layers '["layer_a.png","layer_b.png"]' --out merged.png [--flatten]

stdout 最后一行：{"ok": true, "file": "...", "w": 512, "h": 512, "sha256": "..."}
"""
import argparse
import hashlib
import json
import os


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", required=True, help="JSON 数组，路径按自底向上顺序")
    ap.add_argument("--out", required=True)
    ap.add_argument("--canvas", default="", help="JSON {w,h}，合并画布尺寸")
    ap.add_argument("--flatten", action="store_true", help="拍平到白底（丢弃 alpha）")
    a = ap.parse_args()

    from PIL import Image

    items = json.loads(a.layers)
    if not items:
        print(json.dumps({"ok": False, "error": "没有输入层"}, ensure_ascii=False))
        return 2

    # 兼容字符串与对象两种格式；对象带摆放位置，绝不缩放
    entries = []
    for item in items:
        if isinstance(item, str):
            entries.append({"path": item, "x": 0, "y": 0})
        else:
            entries.append({
                "path": item.get("path") or item.get("file"),
                "x": int(item.get("x") or 0),
                "y": int(item.get("y") or 0),
            })
    images = [(Image.open(row["path"]).convert("RGBA"), row["x"], row["y"]) for row in entries]
    canvas_size = json.loads(a.canvas) if a.canvas else {}
    w = max([int(canvas_size.get("w") or 0)] + [x + im.width for im, x, y in images])
    h = max([int(canvas_size.get("h") or 0)] + [y + im.height for im, x, y in images])
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for im, x, y in images:
        canvas.alpha_composite(im, (x, y))
    if a.flatten:
        flat = Image.new("RGB", (w, h), (255, 255, 255))
        flat.paste(canvas, mask=canvas.split()[3])
        canvas = flat.convert("RGBA")

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    canvas.save(a.out)
    digest = hashlib.sha256(open(a.out, "rb").read()).hexdigest()
    print(json.dumps({"ok": True, "file": a.out, "w": w, "h": h, "sha256": digest}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
