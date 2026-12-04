"""Render THE KNN EXPERIENCE.

  python3 src/render.py stills 2.0 9.5 ...      # PNG stills at given times
  python3 src/render.py video --res 1080 --fps 60 --out build/video.mp4
"""
import argparse
import multiprocessing as mp
import os
import subprocess
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
BUILD = os.path.join(HERE, "..", "build")

DIRECTOR = None


def make(res, fps):
    global DIRECTOR
    from engine import kernels as K
    K.warmup()
    from scenes import Director
    W = res
    H = res * 16 // 9
    DIRECTOR = Director(W, H, fps)
    return DIRECTOR


def stills(args):
    import cv2
    d = make(args.res, args.fps)
    os.makedirs(args.dir, exist_ok=True)
    for ts in args.times:
        t = float(ts)
        t0 = time.time()
        img = d.frame(int(round(t * args.fps)), t)
        p = os.path.join(args.dir, f"still_{t:06.2f}.png")
        cv2.imwrite(p, img[:, :, ::-1])
        print(f"{p}  {time.time() - t0:.2f}s", flush=True)


def _worker(job):
    i0, i1, path, fps, crf = job
    d = DIRECTOR
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{d.W}x{d.H}",
           "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
           "-pix_fmt", "yuv444p", "-threads", "1", path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    for i in range(i0, i1):
        img = d.frame(i)
        p.stdin.write(np.ascontiguousarray(img).tobytes())
        if (i - i0) % 60 == 0:
            el = time.time() - t0
            print(f"[{i0}-{i1}] frame {i} ({(i - i0 + 1) / max(el, 1e-6):.2f} fps)", flush=True)
    p.stdin.close()
    p.wait()
    return path


def video(args):
    d = make(args.res, args.fps)
    n = int(round(d.T_END * args.fps)) if args.end is None else int(round(args.end * args.fps))
    i_start = int(round((args.start or 0) * args.fps))
    os.makedirs(os.path.join(BUILD, "seg"), exist_ok=True)
    chunk = max(1, (n - i_start + args.jobs * 3 - 1) // (args.jobs * 3))
    jobs = []
    for k, i0 in enumerate(range(i_start, n, chunk)):
        jobs.append((i0, min(n, i0 + chunk), os.path.join(BUILD, "seg", f"seg_{args.tag or args.res}_{k:03d}.mp4"), args.fps, args.crf))
    t0 = time.time()
    ctx = mp.get_context("fork")
    with ctx.Pool(args.jobs) as pool:
        paths = pool.map(_worker, jobs, chunksize=1)
    lst = os.path.join(BUILD, "seg", f"list_{args.tag or args.res}.txt")
    with open(lst, "w") as fh:
        for p in paths:
            fh.write(f"file '{os.path.abspath(p)}'\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy",
                    args.out], check=True)
    print(f"rendered {n - i_start} frames in {time.time() - t0:.1f}s -> {args.out}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd")
    a = sub.add_parser("stills")
    a.add_argument("times", nargs="+")
    a.add_argument("--res", type=int, default=540)
    a.add_argument("--fps", type=int, default=60)
    a.add_argument("--dir", default=os.path.join(BUILD, "stills"))
    b = sub.add_parser("video")
    b.add_argument("--res", type=int, default=1080)
    b.add_argument("--fps", type=int, default=60)
    b.add_argument("--jobs", type=int, default=4)
    b.add_argument("--crf", type=int, default=10)
    b.add_argument("--start", type=float, default=None)
    b.add_argument("--end", type=float, default=None)
    b.add_argument("--out", default=os.path.join(BUILD, "video_silent.mp4"))
    b.add_argument("--tag", default=None, help="segment-name prefix (default: the resolution)")
    args = ap.parse_args()
    {"stills": stills, "video": video}[args.cmd](args)
