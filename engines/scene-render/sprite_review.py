#!/usr/bin/env python3
"""Low-cost sprite review contact sheet + deterministic image facts (5.40.76)."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from render_scene import emit


def _font(size):
    try:
        return ImageFont.truetype("arial.ttf", size=size)
    except Exception:
        try:
            return ImageFont.load_default(size=size)
        except Exception:
            return ImageFont.load_default()


def _checker(width, height, cell=12):
    bg = Image.new("RGB", (width, height), (42, 42, 48))
    draw = ImageDraw.Draw(bg)
    for y in range(0, height, cell):
        for x in range(0, width, cell):
            if ((x // cell) + (y // cell)) % 2 == 0:
                draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(62, 62, 70))
    return bg


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    frames = plan.get("frames") or []
    sample = [int(value) for value in plan.get("sampleFrames") or []]
    cols = max(1, min(int(plan.get("cols") or 4), len(sample) or 1, 6))
    tile_width = max(32, min(int(plan.get("tileWidth") or 96), 960))
    canvas = plan.get("canvas") or {}
    cw, ch = int(canvas.get("w") or 1), int(canvas.get("h") or 1)
    tile_height = max(1, int(round(tile_width * ch / cw)))
    label_height = max(18, int(round(tile_width * 0.22)))
    rows = (len(sample) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tile_width, rows * (tile_height + label_height)), (18, 18, 22))
    draw = ImageDraw.Draw(sheet)
    font = _font(max(12, int(label_height * 0.52)))
    by_index = {int(frame.get("index")): frame for frame in frames}

    coverages = []
    boxes = []
    empty = []
    missing = []
    loaded = {}
    for frame in frames:
        index = int(frame.get("index"))
        path = str(frame.get("file") or "")
        try:
            image = Image.open(path).convert("RGBA") if path else None
        except Exception:
            image = None
        if image is None:
            missing.append(index)
            continue
        arr = np.asarray(image)
        alpha = arr[:, :, 3]
        coverage = float((alpha > 0).mean()) if alpha.size else 0.0
        coverages.append(coverage)
        ys, xs = np.where(alpha > 0)
        if len(xs):
            box = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
            boxes.append(box)
        else:
            empty.append(index)
        loaded[index] = image

    bbox_ranges = None
    if boxes:
        arr_boxes = np.asarray(boxes)
        bbox_ranges = {
            "left": int(arr_boxes[:, 0].max() - arr_boxes[:, 0].min()),
            "top": int(arr_boxes[:, 1].max() - arr_boxes[:, 1].min()),
            "right": int(arr_boxes[:, 2].max() - arr_boxes[:, 2].min()),
            "bottom": int(arr_boxes[:, 3].max() - arr_boxes[:, 3].min()),
        }

    alpha_facts = None
    if coverages:
        alpha_facts = {
            "avgCoverage": round(float(np.mean(coverages)), 5),
            "minCoverage": round(float(np.min(coverages)), 5),
            "maxCoverage": round(float(np.max(coverages)), 5),
        }

    loop_seam = None
    if len(frames) > 1 and 0 in loaded and (len(frames) - 1) in loaded:
        first = np.asarray(loaded[0], dtype=np.float32)
        last = np.asarray(loaded[len(frames) - 1], dtype=np.float32)
        if first.shape == last.shape:
            diff = np.abs(first - last)
            loop_seam = {
                "from": len(frames) - 1, "to": 0,
                "meanAbsDiff": round(float(diff.mean()), 3),
                "changedPixelRatio": round(float((diff.max(axis=2) > 8).mean()), 4),
            }

    for slot, index in enumerate(sample):
        frame = by_index.get(index) or {}
        image = loaded.get(index)
        x = (slot % cols) * tile_width
        y = (slot // cols) * (tile_height + label_height)
        dice = _checker(tile_width, tile_height)
        if image is not None:
            resample = Image.Resampling.NEAREST if tile_width == cw else Image.Resampling.LANCZOS
            scaled = image.resize((tile_width, tile_height), resample)
            dice.paste(scaled, (0, 0), scaled)
        else:
            ImageDraw.Draw(dice).text((8, 8), "missing", fill=(255, 120, 110), font=font)
        sheet.paste(dice, (x, y))
        draw.rectangle([x, y + tile_height, x + tile_width, y + tile_height + label_height], fill=(20, 20, 26))
        flags = []
        if frame.get("changed"):
            flags.append("changed")
        if frame.get("pending"):
            flags.append("pending")
        label = f"f{index}"
        if plan.get("fps"):
            label += f" {index / float(plan.get('fps') or 24):.2f}s"
        if flags:
            label += " *" + "/".join(flags)
        draw.text((x + 5, y + tile_height + 2), label[:34], fill=(235, 235, 240), font=font)

    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, format="PNG", optimize=True)
    emit({
        "ok": True, "path": str(out), "width": sheet.width, "height": sheet.height,
        "cols": cols, "rows": rows, "frames": sample, "tileWidth": tile_width, "tileHeight": tile_height,
        "facts": {
            "frameCount": len(frames),
            "readableFrames": len(loaded),
            "missingFrames": missing,
            "emptyFrames": empty,
            "alphaCoverage": alpha_facts,
            "bboxRanges": bbox_ranges,
            "loopSeam": loop_seam,
        },
    })


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        emit({"ok": False, "error": str(error)})
        sys.exit(1)
