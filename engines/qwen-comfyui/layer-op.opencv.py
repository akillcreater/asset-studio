"""Tier 1 参照实现：纯算法修复（镜像镜像填充 + 羽化），不依赖生成模型，也不依赖 OpenCV。

契约：
  python layer-op.<tier>.py --op clean --in <图层png> --mask <mask|图层自身> \
         --prompt "…" --seed N --out <out.png>

mask 取法：--mask 指向的 png 的 alpha（<=16 视为要修的区域）。
做法：把洞的包围盒按竖直/水平镜像从对侧取样贴回，再对贴入区域羽化；随后把该区域 alpha 置 255。
输出：RGBA；stdout 末行 {"ok":true,"file":…,"method":"mirror",…}

适用：洞较小、背景近似对称/平坦（墙、地板、天空）。
不适用：大面积结构（家具、透视、影子）——换 LaMa 或生成式脚本（接口相同）。
"""
import argparse
import hashlib
import json
import os
import sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--op", default="clean")
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--mask", default="")
    ap.add_argument("--prompt", default="")
    ap.add_argument("--seed", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--feather", type=int, default=6)
    a = ap.parse_args()

    from PIL import Image, ImageFilter

    img = Image.open(a.src).convert("RGBA")
    m = Image.open(a.mask or a.src).convert("RGBA")
    if m.size != img.size:
        m = m.resize(img.size)
    hole = Image.eval(m.split()[3], lambda v: 255 if v <= 16 else 0)
    box = hole.getbbox()
    if box is None:
        print(json.dumps({"ok": False, "error": "mask 里没有需要修复的区域"}, ensure_ascii=False))
        return 2

    w, h = img.size
    x0, y0, x1, y1 = box
    patch_w, patch_h = x1 - x0, y1 - y0
    # 从洞的下方（越界则上方）镜像取一块同尺寸补丁
    src_y0 = y1 if y1 + patch_h <= h else max(0, y0 - patch_h)
    patch = img.crop((x0, src_y0, x0 + patch_w, src_y0 + patch_h)).transpose(Image.FLIP_TOP_BOTTOM)
    patched = img.copy()
    patched.paste(patch, (x0, y0), hole.crop(box))

    # 羽化：只模糊洞区，避免硬接缝
    softened = patched.filter(ImageFilter.GaussianBlur(a.feather)) if a.feather > 0 else patched
    out = Image.composite(softened, patched, hole.filter(ImageFilter.GaussianBlur(a.feather)))
    out.putalpha(Image.eval(patched.split()[3], lambda v: 255) if hole.getextrema()[1] else patched.split()[3])

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    out.save(a.out)
    digest = hashlib.sha256(open(a.out, "rb").read()).hexdigest()
    print(json.dumps({
        "ok": True, "file": a.out, "method": "mirror",
        "display": {"title": "clean（镜像填充）", "rows": [
            {"label": "方法", "value": "mirror + blur %dpx" % a.feather},
            {"label": "洞尺寸", "value": "%dx%d" % (patch_w, patch_h)},
        ]},
        "sha256": digest,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
