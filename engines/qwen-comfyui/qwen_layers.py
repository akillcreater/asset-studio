#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Qwen-Image-Layered 图层拆分（ComfyUI 后端，本地串行）。

把一张平面图拆成 N 个可独立编辑的 RGBA 图层（全画布尺寸、各自带透明通道）。

用法:
  python qwen_layers.py 输入图.png --layers 3 --name 我的拆层
  python qwen_layers.py 输入图.png --layers 4 --steps 24 --max-side 1024 --json

输出: qwen_out/<时间戳>_<name>_layers/
  layer_00.png ... layer_NN.png   每个图层（RGBA）
  contact.png                     叠在棋盘格上的预览拼图
  manifest.json                   参数、尺寸、alpha 统计
"""
import argparse
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import uuid

COMFY = "http://127.0.0.1:8188"
HERE = os.path.dirname(os.path.abspath(__file__))
LOCK = os.path.join(HERE, ".lock")
OUT_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "qwen_out"))

UNET = "qwen-image-layered-Q4_K_M.gguf"
CLIP = "HunyuanVideo_1.5_repackaged\\qwen_2.5_vl_7b_fp8_scaled.safetensors"
VAE = "qwen_image_layered_vae.safetensors"


# ---------- Excel 风格的小工具 ----------
def http_json(path, payload=None, timeout=60):
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(f"{COMFY}{path}", data=data, headers=headers, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def resolve_model_name(kind, wanted):
    """把配置里的模型名解析成 ComfyUI 列表里的**精确字符串**。

    Windows 上 ComfyUI 返回的是反斜杠相对路径（如 HunyuanVideo_1.5_repackaged\\qwen_2.5_vl_7b_fp8_scaled.safetensors），
    而配置里常写成正斜杠；直接提交会被校验拒绝（HTTP 400）。这里按"分隔符无关 + 不区分大小写"匹配，
    找不到就保留原值（让 ComfyUI 报它自己的错），只是尽量先对齐。
    """
    nodes = {"unet": ("UnetLoaderGGUF", "unet_name"), "clip": ("CLIPLoader", "clip_name"), "vae": ("VAELoader", "vae_name")}
    if kind not in nodes:
        return wanted
    node, field = nodes[kind]
    try:
        info = http_json(f"/object_info/{node}", timeout=15)
        pool = info[node]["input"]["required"][field][0]
    except Exception:
        return wanted
    def norm(s):
        return str(s).replace("\\", "/").replace("/", "/").lower()
    target = norm(wanted)
    if target in [norm(item) for item in pool]:
        return pool[[norm(item) for item in pool].index(target)]
    base = target.split("/")[-1]
    hits = [item for item in pool if norm(item).split("/")[-1] == base]
    if len(hits) == 1:
        return hits[0]
    return wanted


def http_error_body(err):
    """把 ComfyUI 的 400 响应体读出来——只报 "HTTP 400" 没法排查（模型名/节点/参数哪项错都不知道）。"""
    try:
        body = err.read().decode("utf-8", "replace")
        return body[:600]
    except Exception:
        return ""


def upload_image(path, remote_name):
    boundary = "----dsh" + uuid.uuid4().hex
    with open(path, "rb") as f:
        raw = f.read()
    parts = []
    def field(k, v):
        parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
    parts.append(
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{remote_name}\"\r\n"
        f"Content-Type: application/octet-stream\r\n\r\n".encode() + raw + b"\r\n"
    )
    field("overwrite", "true")
    field("type", "input")
    parts.append(f"--{boundary}--\r\n".encode())
    body = b"".join(parts)
    req = urllib.request.Request(
        f"{COMFY}/upload/image", data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}, method="POST")
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def build_prompt(image_name, width, height, layers, steps, cfg, seed, prompt, negative,
                 unet=UNET, clip=CLIP, vae=VAE):
    N = {}
    N["unet"] = {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": unet}}
    N["shift"] = {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["unet", 0], "shift": 1.0}}
    N["clip"] = {"class_type": "CLIPLoader", "inputs": {"clip_name": clip, "type": "qwen_image", "device": "default"}}
    N["vae"] = {"class_type": "VAELoader", "inputs": {"vae_name": vae}}
    N["img"] = {"class_type": "LoadImage", "inputs": {"image": image_name}}
    N["scale"] = {"class_type": "ImageScale", "inputs": {
        "image": ["img", 0], "upscale_method": "lanczos",
        "width": width, "height": height, "crop": "disabled"}}
    N["size"] = {"class_type": "GetImageSize", "inputs": {"image": ["scale", 0]}}
    N["enc"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["scale", 0], "vae": ["vae", 0]}}
    N["pos"] = {"class_type": "CLIPTextEncode", "inputs": {"clip": ["clip", 0], "text": prompt}}
    N["neg"] = {"class_type": "CLIPTextEncode", "inputs": {"clip": ["clip", 0], "text": negative}}
    N["refpos"] = {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["pos", 0], "latent": ["enc", 0]}}
    N["refneg"] = {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["neg", 0], "latent": ["enc", 0]}}
    N["empty"] = {"class_type": "EmptyQwenImageLayeredLatentImage", "inputs": {
        "width": ["size", 0], "height": ["size", 1], "layers": layers, "batch_size": 1}}
    N["sampler"] = {"class_type": "KSampler", "inputs": {
        "model": ["shift", 0], "positive": ["refpos", 0], "negative": ["refneg", 0],
        "latent_image": ["empty", 0], "seed": seed, "steps": steps, "cfg": cfg,
        "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}}
    N["cut"] = {"class_type": "LatentCut", "inputs": {
        "samples": ["sampler", 0], "dim": "t", "index": 1, "amount": 16384}}
    N["cutb"] = {"class_type": "LatentCutToBatch", "inputs": {
        "samples": ["cut", 0], "dim": "t", "slice_size": 1}}
    N["decode"] = {"class_type": "VAEDecode", "inputs": {"samples": ["cutb", 0], "vae": ["vae", 0]}}
    N["save"] = {"class_type": "SaveImage", "inputs": {
        "images": ["decode", 0], "filename_prefix": "qlayer/dsh_tmp"}}
    return N


def wait_prompt(prompt_id, timeout=3600):

    t0 = time.time()
    while time.time() - t0 < timeout:
        h = http_json(f"/history/{prompt_id}", timeout=30)
        if prompt_id in h:
            entry = h[prompt_id]
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                raise RuntimeError(f"ComfyUI 执行出错: {json.dumps(status.get('messages', []), ensure_ascii=False)[:600]}")
            if status.get("completed") or entry.get("outputs"):
                return entry
        time.sleep(2)
    raise TimeoutError(f"等待超时（{timeout}s）")


def fetch_image(img):
    q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""), "type": img.get("type", "output")})
    with urllib.request.urlopen(f"{COMFY}/view?{q}", timeout=120) as r:
        return r.read()


def acquire_lock(wait_s=1800):
    t0 = time.time()
    while time.time() - t0 < wait_s:
        try:
            fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode())
            os.close(fd)
            return True
        except FileExistsError:
            try:
                if time.time() - os.path.getmtime(LOCK) > 7200:
                    os.remove(LOCK)
                    continue
            except OSError:
                pass
            time.sleep(3)
    return False


def release_lock():
    try:
        os.remove(LOCK)
    except OSError:
        pass


def snap(v, mult=16, lo=256):
    return max(lo, int(round(v / mult)) * mult)


def main():
    ap = argparse.ArgumentParser(description="Qwen-Image-Layered 图层拆分")
    ap.add_argument("image", nargs="?", help="输入图片路径")
    ap.add_argument("--layers", type=int, default=3, help="拆成几层（默认 3）")
    ap.add_argument("--requires", action="store_true", help="只打印所需模型清单（JSON），供体检核对；不跑生成")
    ap.add_argument("--unet", default=UNET, help="unet 文件名（默认取内置常量，可由插件配置覆盖）")
    ap.add_argument("--clip", default=CLIP, help="clip 文件名/相对路径")
    ap.add_argument("--vae", default=VAE, help="vae 文件名")
    ap.add_argument("--steps", type=int, default=20)
    ap.add_argument("--cfg", type=float, default=2.5)
    ap.add_argument("--seed", type=int, default=-1, help="-1 = 随机")
    ap.add_argument("--prompt", default="", help="正向提示词；中文可直接传（控制台显示乱码属显示问题，落盘是好的）")
    ap.add_argument("--prompt-file", default=None, help="UTF-8 文本文件，内容作为正向提示词（长提示词推荐）")
    ap.add_argument("--negative", default="")
    ap.add_argument("--max-side", type=int, default=1024, help="长边上限（默认 1024，越大越慢）")
    ap.add_argument("--name", default="layers")
    ap.add_argument("--out", default=None)
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--no-lock", action="store_true")
    a = ap.parse_args()

    # 引擎自报所需模型：插件不硬编码模型清单，只核对"这个引擎要的东西在不在"
    if a.requires:
        import json as _json
        print(_json.dumps({"ok": True, "engine": "qwen-layered", "models": [
            {"kind": "unet", "name": a.unet},
            {"kind": "clip", "name": a.clip},
            {"kind": "vae", "name": a.vae},
        ]}, ensure_ascii=False))
        raise SystemExit(0)

    if not a.image:
        ap.error("缺少输入图片路径")

    if a.seed < 0:
        a.seed = int.from_bytes(os.urandom(4), "big") & 0x7FFFFFFF

    if a.prompt_file:
        with open(a.prompt_file, "r", encoding="utf-8") as f:
            a.prompt = f.read().strip()
    if "\ufffd" in a.prompt:
        print(json.dumps({"ok": False, "error": "提示词含替换字符（编码确实坏了），可改用 --prompt-file 传 UTF-8 文件"},
                         ensure_ascii=False))
        return 2

    if not os.path.exists(a.image):
        print(json.dumps({"ok": False, "error": f"输入图不存在: {a.image}"}, ensure_ascii=False))
        return 2

    try:
        from PIL import Image
    except ImportError:
        print(json.dumps({"ok": False, "error": "缺少 Pillow"}, ensure_ascii=False))
        return 2

    with Image.open(a.image) as im:
        w0, h0 = im.size
        k = min(1.0, a.max_side / max(w0, h0))
        w, h = snap(w0 * k), snap(h0 * k)

    if not a.no_lock and not acquire_lock():
        print(json.dumps({"ok": False, "error": "等待生成锁超时（别的会话在跑）"}, ensure_ascii=False))
        return 3

    t0 = time.time()
    try:
        ts = time.strftime("%Y%m%d-%H%M%S")
        out_dir = a.out or os.path.join(OUT_ROOT, f"{ts}_{a.name}_layers")
        os.makedirs(out_dir, exist_ok=True)

        # 模型名对齐 ComfyUI 实际列表（Windows 返回反斜杠路径，分隔符不合会被 400 拒绝）
        a.unet = resolve_model_name("unet", a.unet)
        a.clip = resolve_model_name("clip", a.clip)
        a.vae = resolve_model_name("vae", a.vae)
        upload_name = f"ql_{ts}_{a.name}{os.path.splitext(a.image)[1] or '.png'}"
        upload_image(a.image, upload_name)
        prompt = build_prompt(upload_name, w, h, a.layers, a.steps, a.cfg, a.seed, a.prompt, a.negative,
                          unet=a.unet, clip=a.clip, vae=a.vae)

        try:
            resp = http_json("/prompt", {"prompt": prompt, "client_id": uuid.uuid4().hex}, timeout=180)
        except urllib.error.HTTPError as err:
            raise RuntimeError(f"提交被拒（HTTP {err.code}）：{http_error_body(err)}")
        prompt_id = resp.get("prompt_id")
        if not prompt_id:
            raise RuntimeError(f"提交失败: {json.dumps(resp, ensure_ascii=False)[:400]}")

        entry = wait_prompt(prompt_id, timeout=3600)

        files = []
        for node_out in entry.get("outputs", {}).values():
            for img in node_out.get("images", []):
                blob = fetch_image(img)
                idx = len(files)
                fp = os.path.join(out_dir, f"layer_{idx:02d}.png")
                with open(fp, "wb") as f:
                    f.write(blob)
                files.append(fp)

        if not files:
            raise RuntimeError("ComfyUI 没有返回任何图像")

        # alpha 统计 + 棋盘格拼图
        stats = []
        thumbs = []
        for fp in files:
            with Image.open(fp) as im:
                im = im.convert("RGBA")
                alpha = im.getchannel("A")
                lo, hi = alpha.getextrema()
                bbox = alpha.getbbox()
                stats.append({"file": os.path.basename(fp), "size": list(im.size),
                              "alpha_min": lo, "alpha_max": hi,
                              "content_bbox": list(bbox) if bbox else None})
                thumbs.append(im.copy())

        try:
            make_contact(thumbs, os.path.join(out_dir, "contact.png"))
            contact = os.path.join(out_dir, "contact.png")
        except Exception as e:
            contact = None
            stats.append({"contact_error": str(e)[:200]})

        # 合成还原度：按 00→NN 顺序 alpha 叠加，与原图（缩放到渲染尺寸）比
        recon = {}
        try:
            from PIL import ImageChops, ImageStat
            canvas = Image.new("RGBA", (w, h), (255, 255, 255, 255))
            for im in thumbs:
                canvas.alpha_composite(im)
            with Image.open(a.image) as src:
                ref = src.convert("RGB").resize((w, h), Image.LANCZOS)
            diff = ImageChops.difference(canvas.convert("RGB"), ref)
            st = ImageStat.Stat(diff)
            recon = {"mean_abs_diff": round(sum(st.mean) / 3, 2),
                     "max_diff": diff.convert("L").getextrema()[1],
                     "note": "0-255 尺度，越低越接近原图"}
        except Exception as e:
            recon = {"error": str(e)[:200]}

        manifest = {
            "ok": True, "engine": "Qwen-Image-Layered (GGUF Q4_K_M)",
            "input": os.path.abspath(a.image), "input_size": [w0, h0],
            "render_size": [w, h], "layers": len(files),
            "steps": a.steps, "cfg": a.cfg, "seed": a.seed,
            "prompt": a.prompt, "elapsed_s": round(time.time() - t0, 1),
            "out_dir": out_dir, "files": files, "contact": contact,
            "layer_stats": stats, "reconstruction": recon,
        }
        with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)

        if a.json:
            print(json.dumps(manifest, ensure_ascii=False))
        else:
            print(f"OK  {len(files)} 层 / {w}x{h} / {manifest['elapsed_s']}s")
            for s in stats:
                if "file" in s:
                    print(f"  {s['file']}  alpha {s['alpha_min']}-{s['alpha_max']}  bbox {s['content_bbox']}")
            print(f"输出目录: {out_dir}")
        return 0
    except Exception as e:
        print(json.dumps({"ok": False, "error": f"{type(e).__name__}: {e}"}, ensure_ascii=False))
        return 1
    finally:
        if not a.no_lock:
            release_lock()


def make_contact(images, out_path, pad=8, checker=16):
    from PIL import Image
    n = len(images)
    cell_w = max(im.width for im in images)
    cell_h = max(im.height for im in images)
    cols = 2 if n > 1 else 1
    rows = (n + cols - 1) // cols
    W = cols * cell_w + (cols + 1) * pad
    H = rows * cell_h + (rows + 1) * pad
    sheet = Image.new("RGB", (W, H), (30, 30, 34))
    for idx, im in enumerate(images):
        r, c = divmod(idx, cols)
        x = pad + c * (cell_w + pad)
        y = pad + r * (cell_h + pad)
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        for yy in range(0, im.height, checker):
            for xx in range(0, im.width, checker):
                if (xx // checker + yy // checker) % 2 == 0:
                    bg.paste((205, 205, 210, 255), (xx, yy, min(xx + checker, im.width), min(yy + checker, im.height)))
        bg.alpha_composite(im)
        sheet.paste(bg.convert("RGB"), (x, y))
    sheet.save(out_path)


if __name__ == "__main__":
    sys.exit(main())
