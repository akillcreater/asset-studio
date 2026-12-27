#!/usr/bin/env python3
"""Scene renderer for Asset Studio 5.40.53.

Reads a render plan JSON (produced by lib/domain/scene-deliverable.js), composes
frames with Pillow, mixes audio clips into a 48 kHz stereo PCM16 WAV, and asks
ffmpeg to encode H.264/AAC MP4 from the same frames.
"""
import argparse
import hashlib
import json
import math
import os
import shutil
import subprocess
import sys
import time
import wave
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import shared_memory
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


SAMPLE_RATE = 48000


def emit(value):
    print(json.dumps(value, ensure_ascii=False), flush=True)


def color_rgba(value):
    text = str(value or "").lower()
    if len(text) == 7 and text.startswith("#") and all(c in "0123456789abcdef" for c in text[1:]):
        return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    return (0, 0, 0, 255)


def parse_color(value):
    text = str(value or "").lower()
    if len(text) == 9 and text.startswith("#") and all(c in "0123456789abcdef" for c in text[1:]):
        return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5)) + (int(text[7:9], 16),)
    return color_rgba(text)


def paint_color(value, alpha=1.0):
    r, g, b, a = parse_color(value)
    return (r, g, b, max(0, min(255, int(round(a * float(alpha))))))


FONT_CANDIDATES = {
    ("sans-serif", "normal"): ["msyh.ttc", "segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"],
    ("sans-serif", "bold"): ["msyhbd.ttc", "segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"],
    ("serif", "normal"): ["simsun.ttc", "times.ttf", "DejaVuSerif.ttf"],
    ("serif", "bold"): ["simsun.ttc", "timesbd.ttf", "DejaVuSerif-Bold.ttf"],
    ("monospace", "normal"): ["consola.ttf", "cour.ttf", "DejaVuSansMono.ttf"],
    ("monospace", "bold"): ["consolab.ttf", "courbd.ttf", "DejaVuSansMono-Bold.ttf"],
}
_font_cache = {}


def font_for(op, font_files=None):
    family = str(op.get("font") or "sans-serif")
    weight = str(op.get("weight") or "normal")
    size = max(1, int(round(float(op.get("size") or 16))))
    key = (family, weight, size)
    if key in _font_cache:
        return _font_cache[key]
    if family.startswith("asset:"):
        path = (font_files or {}).get(family)
        if not path:
            raise RuntimeError("自定义字体文件未提供：" + family)
        font = ImageFont.truetype(str(path), size)
        _font_cache[key] = font
        return font
    font_dirs = []
    windir = os.environ.get("WINDIR")
    if windir:
        font_dirs.append(Path(windir) / "Fonts")
    font_dirs.append(Path("/usr/share/fonts"))
    font = None
    for name in FONT_CANDIDATES.get((family, weight), []):
        for directory in font_dirs:
            candidate = directory / name
            if candidate.exists():
                try:
                    font = ImageFont.truetype(str(candidate), size)
                    break
                except Exception:
                    pass
        if font is not None:
            break
    if font is None:
        try:
            font = ImageFont.load_default(size=size)
        except Exception:
            font = ImageFont.load_default()
    _font_cache[key] = font
    return font


def _draw_paint(base, paint, painter, state=None, bounds=None):
    """Draw with source-over alpha like Canvas globalAlpha; Pillow's direct RGBA draw replaces pixels.

    Alpha ops reuse one transparent layer per draw_code_ops() call and only composite/clear the
    touched bbox.  The old path allocated a fresh full-canvas RGBA layer per op (1920x1080
    digital rain = hundreds of 8.3MB allocations per frame, ~2.7s/frame).
    """
    if paint is None or paint[3] <= 0:
        return
    if paint[3] >= 255:
        draw = state.get("base_draw") if state is not None else None
        if draw is None:
            draw = ImageDraw.Draw(base)
            if state is not None:
                state["base_draw"] = draw
        painter(draw, paint)
        return
    if state is not None:
        layer = state.get("layer")
        if layer is None:
            layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
            state["layer"] = layer
            state["draw"] = ImageDraw.Draw(layer)
        painter(state["draw"], paint)
        # Code ops know their shape bounds; avoid a full-canvas getbbox() scan per op
        # (it was ~70% of the remaining per-frame cost on 1920x1080 digital rain).
        if bounds is None:
            box = layer.getbbox()
        else:
            width, height = base.size
            box = (
                max(0, min(width, int(bounds[0]))), max(0, min(height, int(bounds[1]))),
                max(0, min(width, int(bounds[2]))), max(0, min(height, int(bounds[3]))),
            )
            if box[2] <= box[0] or box[3] <= box[1]:
                box = None
        if box:
            base.alpha_composite(layer, dest=(box[0], box[1]), source=box)
            layer.paste((0, 0, 0, 0), box)
        return
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    painter(ImageDraw.Draw(layer), paint)
    base.alpha_composite(layer)


def draw_code_ops(base, ops, font_files=None):
    if not ops:
        return
    # One reusable alpha layer / ImageDraw for the whole frame (see _draw_paint).
    state = {}
    def paint(paint_value, painter, bounds=None):
        _draw_paint(base, paint_value, painter, state, bounds)
    measure_draw = None
    def bounds_of(x0, y0, x1, y1, pad):
        return (math.floor(min(x0, x1) - pad), math.floor(min(y0, y1) - pad),
                math.ceil(max(x0, x1) + pad) + 1, math.ceil(max(y0, y1) + pad) + 1)
    def text_bounds(lines, x, y, size, font, anchor):
        nonlocal measure_draw
        if measure_draw is None:
            measure_draw = ImageDraw.Draw(Image.new("L", (1, 1)))
        try:
            box = None
            for index, line in enumerate(lines):
                part = measure_draw.textbbox((x, y + index * size * 1.2), line, font=font, anchor=anchor)
                box = part if box is None else (min(box[0], part[0]), min(box[1], part[1]), max(box[2], part[2]), max(box[3], part[3]))
            if box is None:
                return None
            return (box[0] - 4, box[1] - 4, box[2] + 5, box[3] + 5)
        except Exception:
            return None
    for op in ops:
        kind = op.get("type")
        alpha = float(op.get("alpha", 1) if op.get("alpha") is not None else 1)
        fill = paint_color(op["fill"], alpha) if op.get("fill") is not None else None
        stroke = paint_color(op["stroke"], alpha) if op.get("stroke") is not None else None
        width = max(1, int(round(float(op.get("strokeWidth", 1) or 1))))
        if kind == "rect":
            box = [float(op["x"]), float(op["y"]), float(op["x"]) + float(op["w"]), float(op["y"]) + float(op["h"])]
            bounds = bounds_of(box[0], box[1], box[2], box[3], width + 4)
            paint(fill, lambda d, p, box=box: d.rectangle(box, fill=p), bounds)
            paint(stroke, lambda d, p, box=box, width=width: d.rectangle(box, outline=p, width=width), bounds)
        elif kind == "circle":
            cx, cy, r = float(op["cx"]), float(op["cy"]), float(op["r"])
            box = [cx - r, cy - r, cx + r, cy + r]
            bounds = bounds_of(box[0], box[1], box[2], box[3], width + 4)
            paint(fill, lambda d, p, box=box: d.ellipse(box, fill=p), bounds)
            paint(stroke, lambda d, p, box=box, width=width: d.ellipse(box, outline=p, width=width), bounds)
        elif kind == "line":
            pts = [(float(op["x1"]), float(op["y1"])), (float(op["x2"]), float(op["y2"]))]
            xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
            paint(stroke, lambda d, p, pts=pts, width=width: d.line(pts, fill=p, width=width), bounds_of(min(xs), min(ys), max(xs), max(ys), width + 4))
        elif kind == "polygon":
            points = [(float(p[0]), float(p[1])) for p in op.get("points") or []]
            xs = [p[0] for p in points]; ys = [p[1] for p in points]
            bounds = bounds_of(min(xs), min(ys), max(xs), max(ys), width + 4) if points else None
            paint(fill, lambda d, p, points=points: d.polygon(points, fill=p), bounds)
            if points:
                paint(stroke, lambda d, p, points=points, width=width: d.line(points + [points[0]], fill=p, width=width, joint="curve"), bounds)
        elif kind == "polyline":
            points = [(float(p[0]), float(p[1])) for p in op.get("points") or []]
            if points:
                xs = [p[0] for p in points]; ys = [p[1] for p in points]
                paint(stroke, lambda d, p, points=points, width=width: d.line(points, fill=p, width=width, joint="curve"), bounds_of(min(xs), min(ys), max(xs), max(ys), width + 4))
        elif kind == "text":
            font = font_for(op, font_files)
            color = paint_color(op.get("color") or "#ffffff", alpha)
            anchor = {"left": "lt", "center": "mt", "right": "rt"}.get(str(op.get("align") or "left"), "lt")
            lines = str(op.get("text") or "").split("\n")
            def _text(draw, paint, x=float(op["x"]), y=float(op["y"]), size=float(op["size"]), font=font, anchor=anchor, lines=lines):
                for index, line in enumerate(lines):
                    draw.text((x, y + index * size * 1.2), line, font=font, fill=paint, anchor=anchor)
            paint(color, _text, text_bounds(lines, float(op["x"]), float(op["y"]), float(op["size"]), font, anchor))


def pick_ffmpeg():
    if os.environ.get("ASSET_STUDIO_FFMPEG"):
        return os.environ["ASSET_STUDIO_FFMPEG"]
    found = shutil.which("ffmpeg")
    if not found:
        raise RuntimeError("找不到 ffmpeg（需要在本机 PATH 或 ASSET_STUDIO_FFMPEG）")
    return found


def pick_ffprobe(ffmpeg):
    sibling = str(Path(ffmpeg).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe"))
    if os.path.exists(sibling):
        return sibling
    found = shutil.which("ffprobe")
    if not found:
        raise RuntimeError("找不到 ffprobe")
    return found


def run_quiet(argv, **kwargs):
    return subprocess.run(argv, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kwargs)


def blank_image(width, height, background):
    # MP4/H.264 has no alpha. A transparent scene is flattened on black only
    # for the encoded video; the scene snapshot keeps its transparent setting.
    fill = (0, 0, 0, 255) if background == "transparent" else color_rgba(background)
    return Image.new("RGBA", (width, height), fill)


def sprite_frame(clip, frame, fps):
    frames = clip.get("frames") or []
    if not frames:
        return ""
    local = frame - int(clip.get("startFrame", 0))
    source_fps = float(clip.get("sourceFps") or fps or 24)
    at = int(clip.get("inFrame", 0)) + math.floor(local * float(clip.get("speed", 1) or 1) * source_fps / float(fps or 24))
    loops = clip.get("loop") == "loop" or (clip.get("loop") == "inherit" and clip.get("assetLoop") is True)
    if loops:
        at %= len(frames)
    if at < 0 or at >= len(frames):
        return ""
    return str(frames[at] or "")


def _has_25d_transform(t):
    """Same trigger as client scene-25d.js: z/rotationX/rotationY non-zero."""
    return (abs(float(t.get("z") or 0)) > 1e-9
            or abs(float(t.get("rotationX") or 0)) > 1e-9
            or abs(float(t.get("rotationY") or 0)) > 1e-9)


def _project_clip_point(local_x, local_y, t, canvas_w, canvas_h):
    """Mirror lib/domain/scene-25d.js projectClipPoint (degrees, y-down)."""
    scale = 1.0 if t.get("scale") is None else float(t.get("scale"))
    def rad(value):
        return (float(value) if value is not None else 0.0) * math.pi / 180.0
    zr, xr, yr = rad(t.get("rotation")), rad(t.get("rotationX")), rad(t.get("rotationY"))
    x = float(local_x) * scale
    y = float(local_y) * scale
    x1 = x * math.cos(zr) - y * math.sin(zr)
    y1 = x * math.sin(zr) + y * math.cos(zr)
    x2 = x1 * math.cos(yr)
    z2 = -x1 * math.sin(yr)
    y3 = y1 * math.cos(xr) - z2 * math.sin(xr)
    z3 = y1 * math.sin(xr) + z2 * math.cos(xr)
    perspective = 1200.0 if t.get("perspective") is None else float(t.get("perspective"))
    depth = perspective - (z3 + float(t.get("z") or 0))
    if depth <= 1e-9:
        return None
    k = perspective / depth
    return (canvas_w / 2.0 + (x2 + float(t.get("x") or 0)) * k,
            canvas_h / 2.0 + (y3 + float(t.get("y") or 0)) * k)


def _project_clip_image(src, t, canvas_w, canvas_h, resample):
    """Projective quad → Pillow Image.transform(PERSPECTIVE) output→source coeffs."""
    w, h = float(src.width), float(src.height)
    corners = [(0.0, 0.0), (w, 0.0), (w, h), (0.0, h)]
    dest = [_project_clip_point(cx - w / 2.0, cy - h / 2.0, t, canvas_w, canvas_h) for cx, cy in corners]
    if any(point is None for point in dest):
        return None
    rows = []
    rhs = []
    for (x, y), (u, v) in zip(dest, corners):
        rows.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y]); rhs.append(u)
        rows.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y]); rhs.append(v)
    try:
        coeff = np.linalg.solve(np.asarray(rows, dtype=np.float64), np.asarray(rhs, dtype=np.float64))
    except np.linalg.LinAlgError:
        return None
    if not np.all(np.isfinite(coeff)):
        return None
    try:
        return src.transform((canvas_w, canvas_h), Image.Transform.PERSPECTIVE,
                             tuple(float(value) for value in coeff), resample=resample)
    except Exception:
        return None


def draw_visual_frame(plan, frame, cache):
    width = int(plan["width"])
    height = int(plan["height"])
    fps = float(plan.get("fps") or 24)
    base = blank_image(width, height, plan.get("background", "transparent"))
    for clip in plan.get("clips") or []:
        if clip.get("visible") is False:
            continue
        start = int(clip.get("startFrame", 0))
        if frame < start or frame >= start + int(clip.get("durationFrames", 0)):
            continue
        if clip.get("assetType") == "video":
            local = frame - start
            video_frames = clip.get("videoFrames") or []
            source = str(video_frames[local] or "") if 0 <= local < len(video_frames) else ""
        elif clip.get("assetType") == "sprite":
            source = sprite_frame(clip, frame, fps)
        else:
            source = str(clip.get("file") or "")
        if not source or not os.path.exists(source):
            continue
        if source not in cache:
            cache[source] = Image.open(source).convert("RGBA")
        src = cache[source]
        transform = clip.get("transform") or {}
        motion = clip.get("motionFrames")
        if isinstance(motion, list) and motion:
            local = frame - start
            if 0 <= local < len(motion) and isinstance(motion[local], dict):
                transform = motion[local]
        scale_value = transform.get("scale", 1)
        scale = float(1.0 if scale_value is None else scale_value)
        rotation = float(transform.get("rotation", 0) or 0)
        opacity_value = transform.get("opacity", clip.get("opacity", 1))
        opacity = float(1.0 if opacity_value is None else opacity_value)
        if opacity <= 0 or scale <= 1e-9:
            continue
        pixel_art = clip.get("assetType") == "sprite" or clip.get("pixelArt") is True
        resample = Image.Resampling.NEAREST if pixel_art else Image.Resampling.BILINEAR
        if _has_25d_transform(transform):
            projected = _project_clip_image(src, transform, width, height, resample)
            if projected is not None:
                if abs(opacity - 1.0) > 1e-9:
                    alpha = projected.getchannel("A").point(lambda value: max(0, min(255, int(round(value * opacity)))))
                    projected = projected.copy()
                    projected.putalpha(alpha)
                try:
                    base.alpha_composite(projected, dest=(0, 0))
                except ValueError:
                    pass
            continue
        if abs(scale - 1.0) > 1e-9:
            nw = max(1, int(round(src.width * scale)))
            nh = max(1, int(round(src.height * scale)))
            src = src.resize((nw, nh), resample)
        if abs(rotation) > 1e-9:
            src = src.rotate(-rotation, resample=resample, expand=True)
        if abs(opacity - 1.0) > 1e-9:
            alpha = src.getchannel("A").point(lambda value: max(0, min(255, int(round(value * opacity)))))
            src = src.copy()
            src.putalpha(alpha)
        dx = int(round(width / 2 + float(transform.get("x", 0) or 0) - src.width / 2))
        dy = int(round(height / 2 + float(transform.get("y", 0) or 0) - src.height / 2))
        try:
            base.alpha_composite(src, dest=(dx, dy))
        except ValueError:
            # Pillow refuses a source that is entirely outside. It contributes
            # nothing to this frame, same as the Canvas getImageData result.
            pass
    code_draws = plan.get("codeDraws") or []
    draw_code_ops(base, code_draws[frame] if 0 <= frame < len(code_draws) else [], plan.get("fontFiles") or {})
    return base.convert("RGB")


def decode_audio(ffmpeg, file, cache):
    if file in cache:
        return cache[file]
    proc = run_quiet([
        ffmpeg, "-v", "error", "-i", file, "-f", "f32le", "-acodec", "pcm_f32le",
        "-ac", "2", "-ar", str(SAMPLE_RATE), "-",
    ])
    if proc.returncode != 0:
        raise RuntimeError("解码音频失败：" + str(file) + "\n" + proc.stderr.decode("utf-8", "replace")[-800:])
    data = np.frombuffer(proc.stdout, dtype="<f4")
    data = data[: (len(data) // 2) * 2].reshape((-1, 2)).copy()
    cache[file] = data
    return data


def mix_audio(plan, wav_path, ffmpeg):
    fps = float(plan.get("fps") or 24)
    duration_frames = int(plan.get("durationFrames") or 1)
    total = max(1, int(round(duration_frames / fps * SAMPLE_RATE)))
    mix = np.zeros((total, 2), dtype=np.float32)
    decoded = {}
    for clip in plan.get("audioClips") or []:
        file = str(clip.get("file") or "")
        if not file or not os.path.exists(file):
            continue
        data = decode_audio(ffmpeg, file, decoded)
        start = int(round(float(clip.get("startFrame", 0)) / fps * SAMPLE_RATE))
        in_sample = int(round(float(clip.get("inFrame", 0)) / fps * SAMPLE_RATE))
        count = max(1, int(round(float(clip.get("durationFrames", 1)) / fps * SAMPLE_RATE)))
        if clip.get("loop") is True and len(data) > 0:
            indices = (np.arange(count, dtype=np.int64) + in_sample) % len(data)
            piece = data[indices]
        else:
            piece = np.zeros((count, 2), dtype=np.float32)
            available = max(0, len(data) - in_sample)
            take = min(count, available)
            if take > 0:
                piece[:take] = data[in_sample:in_sample + take]
        gain = 10.0 ** (float(clip.get("gainDb", 0) or 0) / 20.0)
        end = min(total, start + count)
        if end > start and start < total:
            mix[start:end] += piece[: end - start] * np.float32(gain)
    np.clip(mix, -1.0, 1.0, out=mix)
    pcm = np.rint(mix * 32767.0).astype("<i2")
    with wave.open(str(wav_path), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes(pcm.tobytes())
    return total


def probe(ffprobe, file):
    proc = run_quiet([
        ffprobe, "-v", "error", "-show_entries",
        "format=duration,size:stream=index,codec_type,codec_name,pix_fmt,width,height,r_frame_rate,nb_frames,sample_rate,channels",
        "-of", "json", file,
    ])
    if proc.returncode != 0:
        raise RuntimeError("ffprobe 失败：" + file + "\n" + proc.stderr.decode("utf-8", "replace")[-800:])
    return json.loads(proc.stdout.decode("utf-8", "replace"))


def sha256_file(file):
    digest = hashlib.sha256()
    with open(file, "rb") as handle:
        for part in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(part)
    return digest.hexdigest()


def parse_fraction(text):
    if isinstance(text, (int, float)):
        return float(text)
    if "/" in str(text):
        a, b = str(text).split("/", 1)
        return float(a) / float(b) if float(b or 0) else 0.0
    return float(text or 0)


_SCENE_WORKER_PLAN = None
_SCENE_WORKER_CACHE = None
_SCENE_WORKER_FRAMES = None
_SCENE_WORKER_SHM = None


def _scene_worker_init(plan_path, shm_name, shape):
    global _SCENE_WORKER_PLAN, _SCENE_WORKER_CACHE, _SCENE_WORKER_FRAMES, _SCENE_WORKER_SHM
    with open(plan_path, encoding="utf-8") as handle:
        _SCENE_WORKER_PLAN = json.load(handle)
    _SCENE_WORKER_CACHE = {}
    _SCENE_WORKER_SHM = shared_memory.SharedMemory(name=shm_name)
    _SCENE_WORKER_FRAMES = np.ndarray(shape, dtype=np.uint8, buffer=_SCENE_WORKER_SHM.buf)


def _scene_worker_render(frame):
    started = time.perf_counter()
    image = draw_visual_frame(_SCENE_WORKER_PLAN, frame, _SCENE_WORKER_CACHE)
    elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
    _SCENE_WORKER_FRAMES[frame % _SCENE_WORKER_FRAMES.shape[0]] = np.asarray(image, dtype=np.uint8)
    return frame, elapsed_ms


def _scene_worker_count(requested, width, height, duration_frames):
    """0 = auto; also honors ASSET_STUDIO_SCENE_WORKERS for a quick override."""
    try:
        count = int(requested or 0)
    except Exception:
        count = 0
    env = os.environ.get("ASSET_STUDIO_SCENE_WORKERS", "").strip()
    if count <= 0 and env.isdigit():
        count = int(env)
    if count <= 0:
        # Tiny exports are faster serial; only auto-parallel when there is enough work to amortize spawn.
        if duration_frames < 16 or width * height < 200000:
            return 1
        count = min(8, os.cpu_count() or 1)
    return max(1, min(count, duration_frames))


def _scene_render_parallel(plan_path, stdin, duration_frames, width, height, workers, timing):
    """Render independent frames in processes into a bounded shared-memory batch, keep display order."""
    frame_bytes = width * height * 3
    if frame_bytes <= 0:
        return False
    # Cap the shared batch at ~512MB (1080p = 64 frames) so long scenes don't allocate the full
    # frame sequence at once. Workers keep their image cache across batches.
    batch = max(2, min(64, (512 * 1024 * 1024) // frame_bytes, duration_frames))
    workers = min(workers, batch)
    if workers <= 1:
        return False
    shape = (batch, height, width, 3)
    shm = None
    try:
        shm = shared_memory.SharedMemory(create=True, size=batch * frame_bytes)
        frames = np.ndarray(shape, dtype=np.uint8, buffer=shm.buf)
        timing["mode"] = "parallel"
        timing["workers"] = workers
        timing["batchFrames"] = batch
        frame_ms = timing.setdefault("frameMs", [0.0] * duration_frames)
        with ProcessPoolExecutor(
            max_workers=workers,
            initializer=_scene_worker_init,
            initargs=(str(plan_path), shm.name, shape),
        ) as pool:
            for start in range(0, duration_frames, batch):
                end = min(duration_frames, start + batch)
                for frame, elapsed_ms in pool.map(_scene_worker_render, range(start, end), chunksize=1):
                    frame_ms[frame] = elapsed_ms
                for frame in range(start, end):
                    stdin.write(frames[frame - start].tobytes())
        return True
    finally:
        if shm is not None:
            try:
                shm.close()
            finally:
                try:
                    shm.unlink()
                except FileNotFoundError:
                    pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan", required=True)
    parser.add_argument("--workers", type=int, default=0, help="parallel frame workers; 0=auto")
    args = parser.parse_args()
    started_at = time.perf_counter()
    timing = {}
    plan_path = Path(args.plan).resolve()
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    out_dir = plan_path.parent
    width = int(plan.get("width") or 0)
    height = int(plan.get("height") or 0)
    fps = int(plan.get("fps") or 24)
    duration_frames = int(plan.get("durationFrames") or 1)
    if width <= 0 or height <= 0 or fps <= 0 or duration_frames <= 0:
        raise RuntimeError("场景规格无效：width / height / fps / durationFrames")
    if width % 2 or height % 2:
        raise RuntimeError(f"MP4 H.264/yuv420p 需要偶数画布：当前 {width}×{height}")
    ffmpeg = pick_ffmpeg()
    ffprobe = pick_ffprobe(ffmpeg)
    wav_path = out_dir / "audio.wav"
    mp4_path = out_dir / "final.mp4"
    mix_started = time.perf_counter()
    total_samples = mix_audio(plan, wav_path, ffmpeg)
    timing["audioMs"] = int(round((time.perf_counter() - mix_started) * 1000))

    command = [
        ffmpeg, "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(fps), "-i", "-",
        "-i", str(wav_path), "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", str(SAMPLE_RATE), "-ac", "2",
        "-frames:v", str(duration_frames), "-shortest", "-movflags", "+faststart", str(mp4_path),
    ]
    proc = subprocess.Popen(command, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    cache = {}
    workers = _scene_worker_count(args.workers, width, height, duration_frames)
    timing["workers"] = 1
    timing["mode"] = "serial"
    render_started = time.perf_counter()
    try:
        if workers > 1 and _scene_render_parallel(plan_path, proc.stdin, duration_frames, width, height, workers, timing):
            pass
        else:
            frame_ms = timing.setdefault("frameMs", [0.0] * duration_frames)
            for frame in range(duration_frames):
                frame_started = time.perf_counter()
                image = draw_visual_frame(plan, frame, cache)
                frame_ms[frame] = round((time.perf_counter() - frame_started) * 1000, 2)
                proc.stdin.write(image.tobytes())
        timing["renderMs"] = int(round((time.perf_counter() - render_started) * 1000))
        encode_wait_started = time.perf_counter()
        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", "replace")
        code = proc.wait()
        timing["ffmpegWaitMs"] = int(round((time.perf_counter() - encode_wait_started) * 1000))
        if code != 0:
            raise RuntimeError("ffmpeg 编码失败：\n" + stderr[-1600:])
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass
        raise

    video_probe = probe(ffprobe, str(mp4_path))
    audio_probe = probe(ffprobe, str(wav_path))
    streams = video_probe.get("streams") or []
    v = next((item for item in streams if item.get("codec_type") == "video"), {})
    a = next((item for item in streams if item.get("codec_type") == "audio"), {})
    actual_frames = int(v.get("nb_frames") or 0)
    if actual_frames and actual_frames != duration_frames:
        raise RuntimeError(f"导出帧数不符：期望 {duration_frames}，实际 {actual_frames}")
    if int(v.get("width") or 0) != width or int(v.get("height") or 0) != height:
        raise RuntimeError(f"导出分辨率不符：期望 {width}×{height}，实际 {v.get('width')}×{v.get('height')}")
    duration_seconds = duration_frames / fps
    video_info = {
        "path": "final.mp4", "codec": str(v.get("codec_name") or ""), "audioCodec": str(a.get("codec_name") or ""), "pixFmt": str(v.get("pix_fmt") or ""),
        "width": int(v.get("width") or 0), "height": int(v.get("height") or 0), "fps": fps,
        "frameCount": actual_frames or duration_frames, "durationMs": int(round(duration_seconds * 1000)),
        "bytes": mp4_path.stat().st_size, "sha256": sha256_file(mp4_path),
    }
    audio_info = {
        "path": "audio.wav", "codec": "pcm_s16le", "sampleRate": SAMPLE_RATE, "channels": 2,
        "sampleCount": total_samples, "durationMs": int(round(total_samples / SAMPLE_RATE * 1000)),
        "bytes": wav_path.stat().st_size, "sha256": sha256_file(wav_path),
    }
    output = {
        "ok": True,
        "video": video_info, "audio": audio_info,
        "ffmpeg": {"video": str(v.get("codec_name") or ""), "audio": str(a.get("codec_name") or "")},
        "backgroundFlattened": "transparent" if plan.get("background") == "transparent" else plan.get("background"),
        "timings": {**timing, "totalMs": int(round((time.perf_counter() - started_at) * 1000))},
    }
    emit(output)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        emit({"ok": False, "error": str(error)})
        sys.exit(1)
