#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
按 alpha 边界裁剪单层（P3）。留 pad 像素余量，避免边缘被切。

用法：python trim_layer.py --in <png> [--out <png>] [--pad 1]
stdout 末行：{"ok": true, "bbox": {"x","y","w","h"}, "size": {"w","h"}, "file": "..."}
bbox 是相对原画布的偏移与尺寸（裁剪后文件就是 bbox 大小）。
"""
import argparse
import json
import os
import sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--out", dest="dst", default="")
    ap.add_argument("--pad", type=int, default=1)
    ap.add_argument("--alpha-threshold", dest="alpha_threshold", type=int, default=8)
    a = ap.parse_args()

    try:
        from PIL import Image
    except Exception as exc:  # pragma: no cover
        print(json.dumps({"ok": False, "error": "Pillow 不可用：%s" % exc}, ensure_ascii=False))
        return 2

    src = os.path.abspath(a.src)
    if not os.path.isfile(src):
        print(json.dumps({"ok": False, "error": "找不到文件：%s" % src}, ensure_ascii=False))
        return 2

    im = Image.open(src).convert("RGBA")
    # 模型输出的边缘常有 alpha=1~3 的极淡像素，直接 getbbox 会退化成整画布；
    # 低于阈值的像素按透明处理。
    alpha = im.getchannel("A")
    threshold = max(1, int(a.alpha_threshold))
    mask = alpha.point(lambda v: 255 if v >= threshold else 0)
    bbox = mask.getbbox()
    if bbox is None:
        print(json.dumps({"ok": False, "error": "整层全透明，无法裁剪", "file": src}, ensure_ascii=False))
        return 3

    pad = max(0, int(a.pad))
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    box = (x0, y0, x1, y1)
    cropped = im.crop(box)

    dst = os.path.abspath(a.dst) if a.dst else src
    tmp = dst + ".tmp.png"
    cropped.save(tmp)
    os.replace(tmp, dst)

    print(json.dumps({
        "ok": True,
        "bbox": {"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0},
        "size": {"w": cropped.width, "h": cropped.height},
        "file": dst,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
