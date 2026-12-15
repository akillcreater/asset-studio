#!/usr/bin/env python3
"""Layer-round contact sheet + deterministic layer facts (5.40.77)."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from render_scene import emit
from sprite_review import _checker, _font


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    layers = plan.get("layers") or []
    cols = max(1, min(int(plan.get("cols") or 3), len(layers) or 1, 6))
    tile = max(64, min(int(plan.get("tileWidth") or 240), 960))
    label_height = max(24, int(round(tile * 0.16)))
    rows = (len(layers) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tile, rows * (tile + label_height)), (18, 18, 22))
    draw = ImageDraw.Draw(sheet)
    font = _font(max(12, int(label_height * 0.45)))
    facts_layers = []
    missing = []
    empty = []
    coverages = []
    total_bytes = 0
    for slot, layer in enumerate(layers):
        index = int(layer.get("index"))
        path = str(layer.get("file") or "")
        image = None
        try:
            image = Image.open(path).convert("RGBA") if path else None
        except Exception:
            image = None
        x = (slot % cols) * tile
        y = (slot // cols) * (tile + label_height)
        tile_img = _checker(tile, tile)
        if image is None:
            missing.append(index)
            ImageDraw.Draw(tile_img).text((8, 8), "missing", fill=(255, 120, 110), font=font)
            facts_layers.append({"index": index, "empty": True, "missing": True})
        else:
            arr = np.asarray(image)
            alpha = arr[:, :, 3]
            coverage = float((alpha > 0).mean()) if alpha.size else 0.0
            coverages.append(coverage)
            if coverage <= 0:
                empty.append(index)
            ys, xs = np.where(alpha > 0)
            bbox = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if len(xs) else None
            facts_layers.append({
                "index": index, "width": image.width, "height": image.height,
                "alphaCoverage": round(coverage, 5), "bbox": bbox,
                "empty": coverage <= 0, "kept": bool(layer.get("kept")),
                "bytes": int(layer.get("bytes") or 0),
            })
            total_bytes += int(layer.get("bytes") or 0)
            stretched = image.copy()
            stretched.thumbnail((tile, tile), Image.Resampling.LANCZOS)
            tile_img.paste(stretched, ((tile - stretched.width) // 2, (tile - stretched.height) // 2), stretched)
        sheet.paste(tile_img, (x, y))
        draw.rectangle([x, y + tile, x + tile, y + tile + label_height], fill=(20, 20, 26))
        label = f"#{index}"
        if layer.get("name"):
            label += " " + str(layer.get("name"))
        if layer.get("kept"):
            label += " *kept"
        if image is not None:
            label += f" {image.width}×{image.height}"
        draw.text((x + 5, y + tile + 2), label[:42], fill=(235, 235, 240), font=font)

    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, format="PNG", optimize=True)
    emit({
        "ok": True, "path": str(out), "width": sheet.width, "height": sheet.height,
        "cols": cols, "rows": rows, "tileWidth": tile, "layers": [int(layer.get("index")) for layer in layers],
        "facts": {
            "layerCount": len(layers), "readableLayers": len(layers) - len(missing),
            "missingLayers": missing, "emptyLayers": empty,
            "alphaCoverage": {
                "avg": round(float(np.mean(coverages)), 5) if coverages else None,
                "min": round(float(np.min(coverages)), 5) if coverages else None,
                "max": round(float(np.max(coverages)), 5) if coverages else None,
                "byLayer": facts_layers,
            } if coverages else None,
            "totalBytes": total_bytes,
        },
    })


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        emit({"ok": False, "error": str(error)})
        sys.exit(1)
