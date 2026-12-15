#!/usr/bin/env python3
"""导演台口型通道 v0：把音频解码成 16k mono，输出 60Hz 的归一化 RMS levels。

这个脚本只做「音量包络」，不是语音识别/音素对齐。levels 是全音频源时间轴上
等间隔的 0..1 值；scene-mouth.js 按 audioClip 的 startFrame/inFrame/loop 取样。
"""
import argparse
import array
import json
import math
import os
import shutil
import subprocess
import sys

SAMPLE_RATE = 16000


def fail(message):
    print(json.dumps({"ok": False, "error": str(message)}, ensure_ascii=False))
    sys.exit(1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--fps", type=float, default=60.0)
    args = parser.parse_args()
    if not os.path.isfile(args.audio):
        fail("音频文件不存在：" + args.audio)
    if args.fps <= 0 or args.fps > 240:
        fail("--fps 超出范围（0, 240]")
    ffmpeg = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if not ffmpeg:
        fail("需要 ffmpeg 在 PATH 或 FFMPEG 环境变量")
    command = [
        ffmpeg, "-v", "error", "-i", args.audio, "-vn", "-ac", "1",
        "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ]
    try:
        proc = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
    except Exception as exc:  # noqa: BLE001
        fail("ffmpeg 启动失败：" + str(exc))
    if proc.returncode != 0:
        fail("ffmpeg 解码失败：" + proc.stderr.decode("utf-8", "replace")[-800:])
    samples = array.array("h")
    samples.frombytes(proc.stdout)
    if sys.byteorder != "little":
        samples.byteswap()
    n = len(samples)
    if n == 0:
        fail("音频没有可解码的样本")

    hop = SAMPLE_RATE / float(args.fps)
    frame_count = max(1, int(math.ceil(n / hop)))
    rms_values = []
    for i in range(frame_count):
        start = int(round(i * hop))
        end = min(n, int(round((i + 1) * hop)))
        if end <= start:
            rms_values.append(0.0)
            continue
        total = 0
        for value in samples[start:end]:
            total += value * value
        rms_values.append(math.sqrt(total / (end - start)) / 32768.0)
    ordered = sorted(rms_values)
    p95 = ordered[min(len(ordered) - 1, int(round((len(ordered) - 1) * 0.95)))]
    divisor = max(p95, 0.012)
    levels = [round(max(0.0, min(1.0, value / divisor)), 4) for value in rms_values]
    print(json.dumps({
        "ok": True, "kind": "scene-lips-envelope", "version": 1,
        "fps": float(args.fps), "levels": levels, "frames": len(levels),
        "durationMs": round(n / SAMPLE_RATE * 1000.0, 1),
        "sampleRate": SAMPLE_RATE, "rmsP95": round(p95, 5),
        "suggestedThresholds": [0.12, 0.42],
    }, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001
        fail(str(exc))
