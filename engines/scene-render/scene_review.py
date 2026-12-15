#!/usr/bin/env python3
"""Low-cost whole-scene contact sheet for scene_review (5.40.69).

Reuses draw_visual_frame from the canonical render_scene.py so review frames
come from the same Pillow composition path as export, without encoding MP4.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from render_scene import draw_visual_frame, emit


def _font(size):
    try:
        return ImageFont.truetype("arial.ttf", size=size)
    except Exception:
        try:
            return ImageFont.load_default(size=size)
        except Exception:
            return ImageFont.load_default()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--frames", required=True)
    parser.add_argument("--cols", type=int, default=3)
    parser.add_argument("--tile-width", type=int, default=480)
    args = parser.parse_args()

    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    width = int(plan.get("width") or 0)
    height = int(plan.get("height") or 0)
    fps = float(plan.get("fps") or 24)
    duration = int(plan.get("durationFrames") or 1)
    frames = [int(value) for value in args.frames.split(",") if value.strip() != ""]
    if not frames:
        raise RuntimeError("scene_review 需要至少一个采样帧")
    if len(frames) > 12:
        raise RuntimeError("scene_review 最多 12 个采样帧")
    if any(frame < 0 or frame >= duration for frame in frames):
        raise RuntimeError(f"采样帧必须在 0–{duration - 1} 内")
    cols = max(1, min(int(args.cols or 3), len(frames)))
    tile_width = max(120, min(int(args.tile_width or 480), 960))
    tile_height = max(1, int(round(tile_width * height / width)))
    label_height = max(18, int(round(tile_width * 0.06)))
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tile_width, rows * (tile_height + label_height)), (18, 18, 22))
    draw = ImageDraw.Draw(sheet)
    font = _font(max(12, int(label_height * 0.62)))
    cache = {}
    for index, frame in enumerate(frames):
        image = draw_visual_frame(plan, frame, cache)
        thumb = image.convert("RGB").resize((tile_width, tile_height), Image.Resampling.BILINEAR)
        x = (index % cols) * tile_width
        y = (index // cols) * (tile_height + label_height)
        sheet.paste(thumb, (x, y))
        draw.rectangle([x, y + tile_height, x + tile_width, y + tile_height + label_height], fill=(20, 20, 26))
        draw.text((x + 8, y + tile_height + 2), f"f{frame}  {frame / fps:.2f}s", fill=(235, 235, 240), font=font)
    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, format="PNG", optimize=True)
    emit({
        "ok": True,
        "path": str(out),
        "width": sheet.width, "height": sheet.height,
        "cols": cols, "rows": rows, "frames": frames,
        "tileWidth": tile_width, "tileHeight": tile_height, "labelHeight": label_height,
        "fps": fps, "durationFrames": duration,
    })


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        emit({"ok": False, "error": str(error)})
        sys.exit(1)
