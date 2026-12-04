"""Reel cover: rendered with the same engine and the same dataset.

The golden query point with its seven real nearest neighbours, the true
distance rings (1.0 ... 2.2) and the K=3 / K=7 neighbourhoods.
Outputs deliverables/cover_2160x3840.png and cover_1080x1920.png.
"""
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from engine import core as C, kernels as K, text as T  # noqa: E402
from engine.core import LIN, RGB8  # noqa: E402
from scenes import CLS, R_H, R_P, Director, Rows  # noqa: E402

OUT = os.path.join(HERE, "..", "deliverables")


def render(W=2160):
    K.warmup()
    H = W * 16 // 9
    d = Director(W, H, 60)
    S = d.S
    st = dict(tx=0.15, ty=0.25, tz=0.0, az=-74.0, el=50.0, dist=13.0, scale=200.0, ox=540.0, oy=1035.0, roll=0.0)
    cam = C.Camera(W, H, S, **st)
    d.st = st
    buf = d.background(8.0, cam, st) * 1.15
    K.plane_uv(d.U, d.V, cam.array())
    grid = d.grid_params(1.0, st)
    grid[5] = 0.30
    R = Rows()
    L = T.Layer(S)
    GO, CY, OR, WH = LIN["gold"], LIN["cyan"], LIN["orange"], LIN["white"]
    order, dist, P, Lb = d.sets.order, d.sets.dist, d.sets.P, d.sets.L
    # true distance rings: every neighbour distance, K=3 and K=7 emphasised
    for j in range(7):
        r = dist[order[j]]
        strong = j in (2, 6)
        col = GO * 0.7 + WH * 0.3
        R.rings.append((0, 0, r, (1.4 if strong else 0.6) * S, *col, 0.95 if strong else 0.30, (9 if strong else 5) * S,
                        0.45 if strong else 0.2, 0.0, 3))
    R.pools.append((0, 0, 0.55, *GO, 0.14))
    pos = np.c_[P, np.zeros(len(P))]
    sx, sy, zc, k = cam.project(pos)
    hx, hy, hz, hk = cam.project1(0, 0, 0)
    zf = st["dist"]
    ap = 9 * S
    for i in range(len(P)):
        rk = d.sets.rank[i]
        near = rk < 7
        blur = 0 if near else ap * abs(zc[i] - zf) / zc[i]
        inten = 1.45 if near else 0.55
        rad = R_P * k[i] * (1.25 if near else 1.0)
        c = CLS[int(Lb[i])]
        R.orbs.append((sx[i], sy[i], rad, *c, inten, blur, 1.2 if near else 0.6, 0.9))
        if near:
            R.segs.append((hx, hy, sx[i], sy[i], 1.6 * S, *GO, *c, 1.0, 8 * S, 0.5, 0, 0, 0))
    # dust
    dp = d.dust
    dx, dy, dz, dk = cam.project(dp)
    for i in range(len(dp)):
        if dz[i] > 0.1:
            R.orbs.append((dx[i], dy[i], min(d.dust_r[i] * dk[i], 60 * S), *d.dust_c[i], d.dust_i[i],
                           ap * abs(dz[i] - zf) / dz[i], 0.8, 0.0))
    K.plane_fx(buf, d.U, d.V, cam.array(), grid, R._arr(R.rings, 12, np.float64), R._arr(R.pools, 7, np.float64),
               R._arr(R.waves, 8, np.float64))
    K.segments(buf, R._arr(R.segs, 17))
    K.orbs(buf, R._arr(R.orbs, 10))
    K.hero(buf, hx, hy, R_H * 1.35 * hk, GO, GO, 0.0, 0.0, -1.0, 1.6, 1.3, 1.7, 0.0)
    # typography
    T.draw_line(L, [("THE", RGB8["white"]), ("AI", RGB8["white"]), ("THAT", RGB8["white"])], "black", 104 * S,
                540 * S, 410 * S, 10, S, tracking=-0.01, glow=WH, glow_amt=0.12)
    T.draw_line(L, [("NEVER", RGB8["gold"]), ("TRAINS", RGB8["gold"])], "black", 128 * S, 540 * S, 548 * S, 10, S,
                tracking=-0.01, glow=GO, glow_amt=0.55)
    items, width = T.layout([("KNN VISUALIZED", RGB8["white"])], "black", 86 * S, 0.06)
    m, xo, rgb, base, adv = items[0]
    h, w = m.shape
    L.add(m, 540 * S - width / 2 + xo, 1508 * S - base, d.grad_rgb(w, h), glow=LIN["violet"] * 0.6 + CY * 0.4,
          glow_amt=0.5)
    m, base, adv, pad = T.mask("DATA SCIENCE VISUALIZED  ·  CURIOUS DATA SCIENTIST", "semi", int(25 * S), 0.16)
    L.add(m, 540 * S - adv / 2 - pad, 1584 * S - base, (190, 182, 255), shadow=0.7)
    # distance tags on the K=3 and K=7 rings
    for j, txt in ((2, "K = 3"), (6, "K = 7")):
        r = dist[order[j]]
        a = np.linspace(0, 2 * np.pi, 720)
        rx, ry, _, _ = cam.project(np.c_[r * np.cos(a), r * np.sin(a), np.zeros_like(a)])
        i = int(np.argmin(ry))  # far side of the ring, above the scene
        m, base, adv, pad = T.mask(txt, "monoxb", int(26 * S))
        L.add(m, rx[i] - 60 * S - adv - pad, ry[i] - 6 * S - base, RGB8["gold"], shadow=0.9)
    L.glow_pass(buf)
    d.post.bloom(buf, strength=0.72, streak=0.35, streak_col=GO)
    img = d.post.output(buf, 0, exposure=1.05, grain=1.2)
    img = d.ldr_fx(img, dict(desat=0, flash=0, scrim_top=0.6, scrim_bot=0.45, scrim_mid=0.0))
    img = L.fill_pass(img)
    os.makedirs(OUT, exist_ok=True)
    cv2.imwrite(os.path.join(OUT, f"cover_{W}x{H}.png"), img[:, :, ::-1])
    if W == 2160:
        small = cv2.resize(img, (1080, 1920), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(OUT, "cover_1080x1920.png"), small[:, :, ::-1])
        # profile-grid preview (3:4 centre crop)
        cv2.imwrite(os.path.join(HERE, "..", "build", "cover_grid_crop.png"), small[240:1680, :, ::-1])


if __name__ == "__main__":
    render(int(sys.argv[1]) if len(sys.argv) > 1 else 2160)
