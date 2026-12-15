#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""并发分块下载器（支持断点续传）。

用法:
  python dl.py --url URL --out PATH [--threads 6] [--chunk-mb 32]

特性:
  - 每个分块单独下载后按偏移写入同一文件，失败只重下该块
  - 进度写 <out>.dlstate（JSON lines），中断后重跑自动跳过已完成块
  - 只接受 206 响应（服务端必须支持 Range），否则直接报错退出
"""
import argparse
import json
import os
import sys
import threading
import time
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) dsh-dl/1.0"}


def head_size(url):
    """取总大小。ModelScope 的 HEAD 不给 Content-Length，用 Range 0-0 的 Content-Range 兜底。"""
    req = urllib.request.Request(url, headers=UA, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            cl = r.headers.get("Content-Length")
            if cl:
                return int(cl), r.geturl()
    except Exception:
        pass
    req = urllib.request.Request(url, headers={**UA, "Range": "bytes=0-0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        cr = r.headers.get("Content-Range") or ""
        if "/" in cr:
            return int(cr.rsplit("/", 1)[-1]), r.geturl()
        cl = r.headers.get("Content-Length")
        if cl:
            return int(cl), r.geturl()
        raise RuntimeError("无法确定文件大小（无 Content-Length / Content-Range）")


def load_state(path):
    done = set()
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    try:
                        done.add(int(json.loads(line)["i"]))
                    except Exception:
                        pass
    return done


class Downloader:
    def __init__(self, url, out, total, chunk, threads):
        self.url = url
        self.out = out
        self.total = total
        self.chunk = chunk
        self.threads = threads
        self.state_path = out + ".dlstate"
        self.done = load_state(self.state_path)
        self.lock = threading.Lock()
        self.written = 0
        self.failed = []
        self.bytes_total = sum(
            min(chunk, total - i * chunk) for i in range((total + chunk - 1) // chunk)
        )

    def chunk_count(self):
        return (self.total + self.chunk - 1) // self.chunk

    def fetch(self, idx):
        start = idx * self.chunk
        end = min(start + self.chunk, self.total) - 1
        for attempt in range(4):
            try:
                req = urllib.request.Request(
                    self.url, headers={**UA, "Range": f"bytes={start}-{end}"}
                )
                with urllib.request.urlopen(req, timeout=120) as r:
                    if r.status != 206:
                        raise RuntimeError(f"server ignored Range (status {r.status})")
                    data = r.read()
                if len(data) != end - start + 1:
                    raise RuntimeError(f"short read {len(data)} != {end - start + 1}")
                with self.lock:
                    with open(self.out, "r+b") as f:
                        f.seek(start)
                        f.write(data)
                    with open(self.state_path, "a", encoding="utf-8") as sf:
                        sf.write(json.dumps({"i": idx}) + "\n")
                    self.done.add(idx)
                    self.written += len(data)
                return True
            except Exception as e:
                if attempt == 3:
                    with self.lock:
                        self.failed.append((idx, str(e)[:160]))
                    return False
                time.sleep(2 * (attempt + 1))

    def run(self):
        n = self.chunk_count()
        pending = [i for i in range(n) if i not in self.done]
        if not pending:
            print("[dl] all chunks already done", flush=True)
            return True
        print(f"[dl] {n} chunks, {len(pending)} pending", flush=True)

        idx_lock = threading.Lock()
        queue = list(pending)
        t0 = time.time()
        stop = threading.Event()

        def worker():
            while not stop.is_set():
                with idx_lock:
                    if not queue:
                        return
                    idx = queue.pop()
                self.fetch(idx)
                with self.lock:
                    pct = 100.0 * (len(self.done)) / n
                    speed = self.written / 1024 ** 2 / max(time.time() - t0, 0.001)
                    print(
                        f"\r[dl] {len(self.done)}/{n} chunks {pct:5.1f}%  "
                        f"{self.written/1024**3:6.2f}GB  {speed:5.1f}MB/s",
                        end="",
                        flush=True,
                    )

        threads = [threading.Thread(target=worker, daemon=True) for _ in range(self.threads)]
        [t.start() for t in threads]
        for t in threads:
            t.join()
        print(flush=True)
        if self.failed:
            print(f"[dl] FAILED chunks: {self.failed[:5]}", flush=True)
            return False
        return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--threads", type=int, default=6)
    ap.add_argument("--chunk-mb", type=int, default=32)
    a = ap.parse_args()

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if os.path.exists(a.out) and os.path.exists(a.out + ".done"):
        print(f"[dl] already complete: {a.out}", flush=True)
        return 0

    total, final_url = head_size(a.url)
    print(f"[dl] {total/1024**3:.2f} GB  {final_url[:120]}", flush=True)

    if os.path.exists(a.out):
        have = os.path.getsize(a.out)
        if have != total:
            with open(a.out, "r+b") as f:
                f.truncate(total)
    else:
        with open(a.out, "wb") as f:
            f.truncate(total)

    d = Downloader(final_url, a.out, total, a.chunk_mb * 1024 * 1024, a.threads)
    ok = d.run()
    if not ok:
        print("[dl] incomplete - rerun to resume", flush=True)
        return 2

    size = os.path.getsize(a.out)
    if size != total:
        print(f"[dl] size mismatch {size} != {total}", flush=True)
        return 3
    with open(a.out + ".done", "w", encoding="utf-8") as f:
        f.write(str(total))
    if os.path.exists(a.out + ".dlstate"):
        os.remove(a.out + ".dlstate")
    print(f"[dl] DONE {a.out} {size/1024**3:.2f} GB", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
