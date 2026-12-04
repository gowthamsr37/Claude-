"""
DATA SCIENCE VISUALIZED  ·  Episode 01  ·  "The Shape of Chance"
A Curious Data Scientist production.

Procedural renderer. Every frame is computed from simulation state; nothing is
keyframed by hand except the story timeline. Visual grammar is defined in
../SERIES_BIBLE.md.

  python3 render.py frames <start> <end> <out.mp4>   render a chunk
  python3 render.py still <t> <out.png>              render one frame
"""
import math, sys, subprocess
import numpy as np
import cairo, cv2
from scipy.signal import fftconvolve
from scipy.stats import norm, binom

W, H, FPS = 1920, 1080, 30
DUR = 122.0
NF = int(DUR * FPS)
CX, CY = W / 2, H / 2

# ── Series palette (sRGB 0..1). Rule: warm = observed data, cool = theory. ──
VOID    = (0.020, 0.019, 0.040)
INDIGO  = (0.075, 0.085, 0.190)
EMBER   = (1.000, 0.690, 0.300)
EMBER_H = (1.000, 0.880, 0.700)
GLACIER = (0.430, 0.880, 1.000)
BONE    = (0.925, 0.900, 0.850)

F_THIN, F_XL, F_LIGHT = "Inter Display Thin", "Inter Display ExtraLight", "Inter Display Light"
F_MED, F_MONO, F_SERIF = "Inter Medium", "DejaVu Sans Mono", "DejaVu Serif"

rng = np.random.default_rng(1733)   # de Moivre's year: the series seed


# ── easing ─────────────────────────────────────────────────────────────────
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease(x): x = clamp(x); return x * x * (3 - 2 * x)
def eio(x):
    x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def eout(x): x = clamp(x); return 1 - (1 - x) ** 3
def win(t, a, b, fi=.8, fo=.8): return ease((t - a) / fi) * (1 - ease((t - (b - fo)) / fo))
def veio(x):
    x = np.clip(x, 0, 1); return np.where(x < .5, 4 * x ** 3, 1 - (-2 * x + 2) ** 3 / 2)


# ── drawing primitives ─────────────────────────────────────────────────────
def text(ctx, s, x, y, size, col, alpha=1.0, font=F_LIGHT, anchor=.5, track=0.0, reveal=1.0):
    """Tracked text. `reveal` sweeps characters in with a soft per-glyph fade."""
    if alpha <= .003 or not s: return
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    adv = [ctx.text_extents(c).x_advance for c in s]
    total = sum(adv) + track * size * (len(s) - 1)
    cx = x - total * anchor
    n = len(s)
    for i, (c, a) in enumerate(zip(s, adv)):
        k = clamp(reveal * (n + 4) - i, 0, 4) / 4 if reveal < 1 else 1
        if k > 0:
            ctx.set_source_rgba(*col, alpha * k)
            ctx.move_to(cx, y + (1 - k) * size * .25)
            ctx.show_text(c)
        cx += a + track * size
    return total

def text_width(ctx, s, size, font, track=0.0):
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    return sum(ctx.text_extents(c).x_advance for c in s) + track * size * (len(s) - 1)

def splat(buf, x, y, col, w):
    """Additive bilinear point splat into a float HxWx3 light buffer."""
    x = np.asarray(x, np.float64).ravel(); y = np.asarray(y, np.float64).ravel()
    w = np.broadcast_to(np.asarray(w, np.float64), x.shape)
    m = (x >= 0) & (x < W - 1) & (y >= 0) & (y < H - 1) & (w > 0)
    if not m.any(): return
    x, y, w = x[m], y[m], w[m]
    x0 = x.astype(np.int64); y0 = y.astype(np.int64); fx = x - x0; fy = y - y0
    acc = np.zeros(W * H)
    for dx, dy, ww in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)),
                       (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        acc += np.bincount((y0 + dy) * W + x0 + dx, weights=ww * w, minlength=W * H)
    buf += acc.reshape(H, W)[..., None] * np.asarray(col)


class Cam:
    """Slow cinematic push. Same transform for vector (cairo) and light (splat) layers."""
    def __init__(self, z=1.0, ox=0.0, oy=0.0): self.z, self.ox, self.oy = z, ox, oy
    def apply(self, ctx):
        ctx.translate(CX + self.ox, CY + self.oy); ctx.scale(self.z, self.z); ctx.translate(-CX, -CY)
    def xy(self, x, y):
        return (np.asarray(x) - CX) * self.z + CX + self.ox, (np.asarray(y) - CY) * self.z + CY + self.oy


# ── persistent background: void + indigo breath + probability lattice ──────
LAT_X, LAT_Y = np.meshgrid(np.arange(30, W, 60), np.arange(30, H, 60))
LAT_X, LAT_Y = LAT_X.ravel().astype(float), LAT_Y.ravel().astype(float)
LAT_D = np.hypot(LAT_X - CX, LAT_Y - H * .62)

def draw_bg(ctx, t, lattice=1.0):
    ctx.set_source_rgb(*VOID); ctx.paint()
    g = cairo.RadialGradient(CX, H * .9, 40, CX, H * .9, 1250)
    b = .85 + .15 * math.sin(t * .35)
    g.add_color_stop_rgba(0, *INDIGO, .95 * b); g.add_color_stop_rgba(.55, *INDIGO, .25 * b)
    g.add_color_stop_rgba(1, *INDIGO, 0)
    ctx.set_source(g); ctx.paint()
    if lattice > .01:
        a = (.045 + .04 * np.sin(LAT_D / 85 - t * 1.1)) * lattice
        for x, y, aa in zip(LAT_X, LAT_Y, a):
            ctx.set_source_rgba(*GLACIER, aa); ctx.rectangle(x - .8, y - .8, 1.6, 1.6); ctx.fill()

def draw_hud(ctx, t, label, alpha):
    """Series chrome: hairline corner brackets, episode tag, scene label, timecode."""
    if alpha <= 0: return
    m, L = 46, 28
    ctx.set_line_width(1); ctx.set_source_rgba(*BONE, .32 * alpha)
    for sx, sy in ((m, m), (W - m, m), (m, H - m), (W - m, H - m)):
        dx = 1 if sx < CX else -1; dy = 1 if sy < CY else -1
        ctx.move_to(sx + dx * L, sy); ctx.line_to(sx, sy); ctx.line_to(sx, sy + dy * L); ctx.stroke()
    text(ctx, "DSV — 01", m + 40, m + 22, 13, BONE, .55 * alpha, F_MONO, 0, .18)
    text(ctx, label, W - m - 40, m + 22, 13, BONE, .55 * alpha, F_MONO, 1, .18)
    mm, ss = divmod(t, 60)
    text(ctx, f"T {int(mm):02d}:{ss:05.2f}", m + 40, H - m - 12, 12, BONE, .38 * alpha, F_MONO, 0, .15)
    text(ctx, "SEED 1733", W - m - 40, H - m - 12, 12, BONE, .38 * alpha, F_MONO, 1, .15)


# ═══════════════════════════════════════════════════════════════════════════
# SCENE 0 · COLD OPEN  (0 – 14 s)   one point → Brownian cloud → a bell
# ═══════════════════════════════════════════════════════════════════════════
N0 = 6000
_ang = rng.uniform(0, 2 * np.pi, N0)
_spd = np.abs(rng.normal(0, 1, N0)) * 330 + 40
B_DIR = np.stack([np.cos(_ang), np.sin(_ang) * .62], 1) * _spd[:, None]
B_WALK = np.cumsum(rng.normal(0, 2.1, (int(14 * FPS) + 2, N0, 2)).astype(np.float32), 0)
_z = np.clip(rng.normal(0, 1, N0), -3.3, 3.3)
_v = rng.uniform(0, 1, N0) ** .9
BELL_TX = CX + _z * 235
BELL_TY = 770 - _v * norm.pdf(_z) / norm.pdf(0) * 270
B_STAG = rng.uniform(0, 1.3, N0)
B_INT = rng.uniform(.25, .85, N0)
B_WARM = rng.uniform(0, 1, N0)

def cold_open_particles(t, fi):
    u = t - 2.5
    burst = B_DIR * (1 - math.exp(-1.7 * u))
    p = np.array([CX, CY]) + burst + B_WALK[min(fi, len(B_WALK) - 1)] * min(1, u / 1.5)
    k = veio((t - 7.4 - B_STAG) / 2.3)[:, None]
    tgt = np.stack([BELL_TX, BELL_TY], 1) + B_WALK[min(fi, len(B_WALK) - 1)] * .05
    p = p * (1 - k) + tgt * k
    a = np.ones(N0) * min(1, u * 3)
    if t > 12.9:
        d = t - 12.9 - B_STAG * .25
        d = np.maximum(d, 0)
        p[:, 1] += 900 * d ** 2
        a *= np.clip(1 - d * 1.1, 0, 1)
    return p, a

def scene_cold_open(ctx, buf, t, fi):
    draw_bg(ctx, t, lattice=ease((t - 9) / 3) * .8)
    if t < 2.6:   # the single observation: heartbeat
        pulse = math.exp(-((t - 1.0) % .9) * 5) if t > .6 else 0
        a = ease(t / .8)
        r = 3 + 6 * pulse + 30 * ease((t - 2.3) / .3)
        g = cairo.RadialGradient(CX, CY, 0, CX, CY, r * 6)
        g.add_color_stop_rgba(0, *EMBER_H, a); g.add_color_stop_rgba(.15, *EMBER, .6 * a)
        g.add_color_stop_rgba(1, *EMBER, 0)
        ctx.set_source(g); ctx.arc(CX, CY, r * 6, 0, 2 * math.pi); ctx.fill()
        text(ctx, "ONE OBSERVATION", CX, CY + 70, 13, BONE, .55 * win(t, .8, 2.4, .5, .3), F_MONO, .5, .45)
    else:
        p, a = cold_open_particles(t, fi)
        for mask, col in ((B_WARM < .8, EMBER), (B_WARM >= .8, BONE)):
            splat(buf, p[mask, 0], p[mask, 1], col, (B_INT * a)[mask] * .9)
        if t < 3.2:  # birth flash
            f = 1 - ease((t - 2.5) / .7)
            g = cairo.RadialGradient(CX, CY, 0, CX, CY, 420)
            g.add_color_stop_rgba(0, *EMBER_H, .9 * f); g.add_color_stop_rgba(1, *EMBER, 0)
            ctx.set_source(g); ctx.paint()
    text(ctx, "A CURIOUS DATA SCIENTIST PRODUCTION", CX, 548, 15, BONE,
         .8 * win(t, 3.6, 6.9, 1.0, .9), F_MED, .5, .5, reveal=ease((t - 3.6) / 1.4))
    a = win(t, 8.2, 13.4, 1.2, .7)
    text(ctx, "DATA SCIENCE VISUALIZED", CX, 318, 22, BONE, .9 * a, F_MED, .5, .62,
         reveal=ease((t - 8.2) / 1.6))
    text(ctx, "The Shape of Chance", CX, 410, 76, BONE, a, F_XL, .5, .01,
         reveal=ease((t - 9.0) / 1.8))
    text(ctx, "EPISODE 01", CX, 462, 13, EMBER, .8 * win(t, 10.2, 13.4, 1, .7), F_MONO, .5, .5)


# ═══════════════════════════════════════════════════════════════════════════
# SCENE 1 · CHAOS  (14 – 34 s)   one die is flat; two dice grow a peak
# ═══════════════════════════════════════════════════════════════════════════
ND, CELL, PER = 3600, 5.0, 12
FLOOR1 = 790
d1 = rng.integers(1, 7, ND); d2 = d1 + rng.integers(1, 7, ND)

def _slots(vals, xfun):
    x = np.empty(ND); y = np.empty(ND)
    for v in np.unique(vals):
        idx = np.where(vals == v)[0]
        k = np.arange(len(idx))
        x[idx] = xfun(v) + (k % PER - (PER - 1) / 2) * CELL
        y[idx] = FLOOR1 - CELL / 2 - (k // PER) * CELL
    return x, y
X1x, X1y = _slots(d1, lambda v: CX + (v - 3.5) * 118)
X2x, X2y = _slots(d2, lambda v: CX + (v - 7) * 76)
D_T0 = 14.6 + np.sort(rng.uniform(0, 1, ND)) ** .8 * 5.0
D_T0 = np.sort(D_T0)[np.argsort(np.argsort(-X1y))]   # lower slots fill first
D_ST = 23.8 + rng.uniform(0, 1, ND) * 1.8 + (X1y - FLOOR1) * -.0015
D_SX = X1x + rng.normal(0, 40, ND)
D_INT = rng.uniform(.55, 1.0, ND)

def dice_state(t):
    u = np.clip((t - D_T0) / .9, 0, 1)
    x = D_SX + (X1x - D_SX) * u
    y = -30 + (X1y + 30) * u ** 2
    a = (t >= D_T0).astype(float)
    k = veio((t - D_ST) / 2.2)
    x = x * (1 - k) + X2x * k
    y = y * (1 - k) + X2y * k - np.sin(np.pi * k) * (90 + 60 * D_INT)
    return x, y, a, k

def bars(ctx, centers, heights, width, alpha, col=GLACIER):
    ctx.set_line_width(1.2)
    for c, h in zip(centers, heights):
        ctx.set_source_rgba(*col, .75 * alpha)
        ctx.move_to(c - width / 2, FLOOR1); ctx.line_to(c - width / 2, FLOOR1 - h)
        ctx.line_to(c + width / 2, FLOOR1 - h); ctx.line_to(c + width / 2, FLOOR1); ctx.stroke()
        ctx.set_source_rgba(*col, .08 * alpha); ctx.rectangle(c - width / 2, FLOOR1 - h, width, h); ctx.fill()

def scene_dice(ctx, buf, t, cam):
    draw_bg(ctx, t, .8)
    ctx.save(); cam.apply(ctx)
    x, y, a, k = dice_state(t)
    fade = 1 - ease((t - 33.0) / .9)
    sx, sy = cam.xy(x, y)
    splat(buf, sx, sy, EMBER, a * D_INT * 1.25 * fade)
    splat(buf, sx + 1, sy, EMBER, a * D_INT * .6 * fade)
    # floor hairline
    ctx.set_source_rgba(*BONE, .25 * fade); ctx.set_line_width(1)
    ctx.move_to(CX - 520, FLOOR1 + 6); ctx.line_to(CX + 520, FLOOR1 + 6); ctx.stroke()
    a1 = win(t, 20.8, 24.0, 1, .6)
    bars(ctx, [CX + (v - 3.5) * 118 for v in range(1, 7)], [ND / 6 / PER * CELL] * 6, PER * CELL + 8, a1)
    for v in range(1, 7):
        text(ctx, str(v), CX + (v - 3.5) * 118, FLOOR1 + 34, 15, BONE, .6 * win(t, 15, 24.2, 1, .6), F_MONO)
    text(ctx, "P = 1/6  each", CX, FLOOR1 - ND / 6 / PER * CELL - 30, 16, GLACIER, .9 * a1, F_MONO, .5, .1)
    a2 = win(t, 28.6, 33.6, 1.2, .7)
    h2 = [ND * (6 - abs(s - 7)) / 36 / PER * CELL for s in range(2, 13)]
    bars(ctx, [CX + (s - 7) * 76 for s in range(2, 13)], h2, PER * CELL + 6, a2)
    for s in range(2, 13):
        text(ctx, str(s), CX + (s - 7) * 76, FLOOR1 + 34, 15, BONE, .6 * win(t, 25.5, 33.6, 1, .7), F_MONO)
    text(ctx, "P(7) = 6/36", CX, FLOOR1 - max(h2) - 30, 16, GLACIER, .9 * a2, F_MONO, .5, .1)
    ctx.restore()
    text(ctx, "One die.", 150, 210, 54, BONE, win(t, 15.0, 23.2, 1, .7), F_XL, 0, 0, ease((t - 15) / 1.2))
    text(ctx, "Every face equally likely. No shape — only noise.", 152, 258, 22, BONE,
         .7 * win(t, 16.2, 23.2, 1, .7), F_LIGHT, 0, .01)
    text(ctx, "Add a second die.", 150, 210, 54, BONE, win(t, 24.4, 33.4, 1, .7), F_XL, 0, 0, ease((t - 24.4) / 1.2))
    text(ctx, "Thirty-six combinations, six of them sum to seven. A peak is born.", 152, 258, 22, BONE,
         .7 * win(t, 26.0, 33.4, 1, .7), F_LIGHT, 0, .01)
    text(ctx, f"{int(np.sum(a)):,} ROLLS", W - 150, 258, 14, EMBER, .7 * win(t, 15, 33.4, 1, .7), F_MONO, 1, .3)


# ═══════════════════════════════════════════════════════════════════════════
# SCENE 2 · THE QUINCUNX  (34 – 68 s)   physically timed Galton board
# ═══════════════════════════════════════════════════════════════════════════
NG, R, S, ROWY0, ROWDY = 2400, 14, 58.0, 175.0, 27.0
GCELL, GPER, GFLOOR = 6.6, 8, 1000.0
G_DROP, G_DT, G_GRAV = .28, .072, 2600.0
steps = rng.integers(0, 2, (NG, R))
RIGHTS = np.concatenate([np.zeros((NG, 1), int), np.cumsum(steps, 1)], 1)     # (NG, R+1)
PX = CX + (RIGHTS - np.arange(R + 1)[None, :] / 2) * S                       # x at each peg row
K = RIGHTS[:, -1]                                                            # bin index 0..14
_u = (np.arange(NG) + .5) / NG
G_T0 = 35.4 + 22.5 * _u ** .52
BOTTOM_Y = ROWY0 + R * ROWDY
_pre = G_T0 + G_DROP + R * G_DT
G_SLX = np.empty(NG); G_SLY = np.empty(NG)
for b in range(R + 1):
    idx = np.where(K == b)[0]
    idx = idx[np.argsort(_pre[idx])]
    k = np.arange(len(idx))
    G_SLX[idx] = CX + (b - 7) * S + (k % GPER - (GPER - 1) / 2) * GCELL
    G_SLY[idx] = GFLOOR - GCELL / 2 - (k // GPER) * GCELL
G_FALL = np.sqrt(2 * (G_SLY - BOTTOM_Y) / G_GRAV)
G_LAND = _pre + G_FALL
PEG_LIST = [(r, j) for r in range(R) for j in range(r + 1)]

def galton_state(t):
    u = t - G_T0
    x = np.full(NG, CX); y = np.full(NG, -50.0)
    vis = u >= 0
    ph0 = vis & (u < G_DROP)
    y[ph0] = 95 + (ROWY0 - 6 - 95) * (u[ph0] / G_DROP) ** 2
    up = u - G_DROP
    ph1 = vis & (up >= 0) & (up < R * G_DT)
    r = np.clip((up / G_DT).astype(int), 0, R - 1)
    tau = up / G_DT - r
    ii = np.arange(NG)
    xa, xb = PX[ii, r], PX[ii, np.minimum(r + 1, R)]
    x[ph1] = (xa + (xb - xa) * tau)[ph1]
    y[ph1] = (ROWY0 - 6 + r * ROWDY + ROWDY * tau ** 2 - 9 * np.sin(np.pi * tau))[ph1]
    uf = up - R * G_DT
    ph2 = vis & (uf >= 0) & (t < G_LAND)
    yf = BOTTOM_Y - 6 + .5 * G_GRAV * uf ** 2
    kk = np.clip(uf / np.maximum(G_FALL, 1e-3), 0, 1)
    x[ph2] = (PX[:, -1] + (G_SLX - PX[:, -1]) * kk ** 3)[ph2]
    y[ph2] = np.minimum(yf, G_SLY)[ph2]
    ph3 = t >= G_LAND
    x[ph3] = G_SLX[ph3]; y[ph3] = G_SLY[ph3]
    flash = np.zeros((R, R + 1))
    hit = ph1 & (tau < .3)
    np.add.at(flash, (r[hit], RIGHTS[hit, r[hit]]), 1 - tau[hit] / .3)
    return x, y, vis, ph3, flash

def scene_galton(ctx, buf, t, cam):
    draw_bg(ctx, t, .55)
    fade = ease((t - 34.0) / 1.2) * (1 - ease((t - 66.6) / 1.2))
    ctx.save(); cam.apply(ctx)
    x, y, vis, landed, flash = galton_state(t)
    # funnel
    ctx.set_line_width(1.2); ctx.set_source_rgba(*BONE, .35 * fade)
    ctx.move_to(CX - 70, 80); ctx.line_to(CX - 9, 140); ctx.move_to(CX + 70, 80); ctx.line_to(CX + 9, 140); ctx.stroke()
    # pegs
    for (r, j) in PEG_LIST:
        px = CX + (j - r / 2) * S; py = ROWY0 + r * ROWDY
        f = min(1.0, flash[r, j] * .8)
        ctx.set_source_rgba(*GLACIER, (.55 + .45 * f) * fade)
        ctx.arc(px, py, 2.3 + 1.6 * f, 0, 2 * math.pi); ctx.fill()
        if f > .05:
            g = cairo.RadialGradient(px, py, 0, px, py, 22)
            g.add_color_stop_rgba(0, *GLACIER, .35 * f * fade); g.add_color_stop_rgba(1, *GLACIER, 0)
            ctx.set_source(g); ctx.arc(px, py, 22, 0, 2 * math.pi); ctx.fill()
    # bin walls
    ctx.set_line_width(1); ctx.set_source_rgba(*GLACIER, .22 * fade)
    for b in range(R + 2):
        bx = CX + (b - 7.5) * S
        ctx.move_to(bx, BOTTOM_Y + 30); ctx.line_to(bx, GFLOOR); ctx.stroke()
    ctx.set_source_rgba(*BONE, .3 * fade); ctx.move_to(CX - 8 * S, GFLOOR + 1); ctx.line_to(CX + 8 * S, GFLOOR + 1); ctx.stroke()
    # balls
    for mask, col, rad in ((vis & landed, EMBER, 2.75), (vis & ~landed, EMBER_H, 3.1)):
        ctx.set_source_rgba(*col, .95 * fade)
        for xx, yy in zip(x[mask], y[mask]):
            ctx.move_to(xx + rad, yy); ctx.arc(xx, yy, rad, 0, 2 * math.pi)
        ctx.fill()
    # theory: the normal curve traces itself across the stacks
    tr = ease((t - 59.0) / 3.2)
    if tr > 0:
        sig = math.sqrt(R / 4)
        xs = np.linspace(CX - 7.9 * S, CX + 7.9 * S, 500)
        kb = (xs - CX) / S
        hs = NG * norm.pdf(kb / sig) / sig / GPER * GCELL
        n = max(2, int(len(xs) * tr))
        ctx.set_line_width(2.2); ctx.set_source_rgba(*GLACIER, .95 * fade)
        ctx.move_to(xs[0], GFLOOR - hs[0])
        for xx, hh in zip(xs[1:n], hs[1:n]): ctx.line_to(xx, GFLOOR - hh)
        ctx.stroke()
        hx, hy = xs[n - 1], GFLOOR - hs[n - 1]
        g = cairo.RadialGradient(hx, hy, 0, hx, hy, 40)
        g.add_color_stop_rgba(0, *GLACIER, .9 * fade * (1 - ease((t - 62.2) / .6))); g.add_color_stop_rgba(1, *GLACIER, 0)
        ctx.set_source(g); ctx.arc(hx, hy, 40, 0, 2 * math.pi); ctx.fill()
        la = win(t, 62.0, 67.4, .9, .8)
        text(ctx, "binomial(14, ½)  ≈  N(7, 3.5)", CX + 3.2 * S, GFLOOR - NG * norm.pdf(0) / sig / GPER * GCELL - 4,
             16, GLACIER, .95 * la, F_MONO, 0, .05)
    ctx.restore()
    # narrative
    text(ctx, "The quincunx.", 150, 210, 54, BONE, win(t, 35.2, 43.6, 1, .7), F_XL, 0, 0, ease((t - 35.2) / 1.2))
    text(ctx, "Fourteen rows of pegs. At every peg, a fair coin:", 152, 258, 22, BONE, .7 * win(t, 36.4, 43.6, 1, .7), F_LIGHT, 0, .01)
    text(ctx, "left or right.", 152, 290, 22, BONE, .7 * win(t, 37.0, 43.6, 1, .7), F_LIGHT, 0, .01)
    text(ctx, "No ball knows", 150, 210, 54, BONE, win(t, 44.6, 52.6, 1, .7), F_XL, 0, 0, ease((t - 44.6) / 1.2))
    text(ctx, "where it will land.", 150, 270, 54, BONE, win(t, 45.4, 52.6, 1, .7), F_XL, 0, 0, ease((t - 45.4) / 1.2))
    text(ctx, "Individually:", 150, 210, 54, BONE, win(t, 53.6, 66.4, 1, .8), F_XL, 0, 0, ease((t - 53.6) / 1.0))
    text(ctx, "unpredictable.", 150, 270, 54, EMBER, win(t, 54.3, 66.4, 1, .8), F_XL, 0, 0, ease((t - 54.3) / 1.0))
    text(ctx, "Collectively:", 150, 360, 54, BONE, win(t, 60.0, 66.4, 1, .8), F_XL, 0, 0, ease((t - 60.0) / 1.0))
    text(ctx, "inevitable.", 150, 420, 54, GLACIER, win(t, 60.8, 66.4, 1, .8), F_XL, 0, 0, ease((t - 60.8) / 1.0))
    # live readout from the simulation
    nl = int(landed.sum()); ra = win(t, 37, 66.6, 1, 1)
    kk = K[landed]
    text(ctx, f"LANDED  {nl:>5,} / {NG:,}", W - 150, 210, 14, EMBER, .8 * ra, F_MONO, 1, .2)
    if nl > 1:
        text(ctx, f"MEAN    {kk.mean():6.3f}   (7.000)", W - 150, 236, 14, BONE, .6 * ra, F_MONO, 1, .2)
        text(ctx, f"VAR     {kk.var():6.3f}   (3.500)", W - 150, 262, 14, BONE, .6 * ra, F_MONO, 1, .2)


# ═══════════════════════════════════════════════════════════════════════════
# SCENE 3 · CONVERGENCE  (68 – 98 s)   exact densities of standardized means
# ═══════════════════════════════════════════════════════════════════════════
ZG = np.linspace(-4, 4, 700)
PHI = norm.pdf(ZG)

def mean_density(pdf_fn, a, b, n, M=4096):
    """Exact (numerical) density of sqrt(n)(mean - mu)/sigma by repeated convolution."""
    xs = np.linspace(a, b, M); dx = xs[1] - xs[0]
    f = pdf_fn(xs); f /= f.sum() * dx
    mu = (xs * f).sum() * dx; sd = math.sqrt(((xs - mu) ** 2 * f).sum() * dx)
    g = f.copy()
    for _ in range(n - 1): g = np.maximum(fftconvolve(g, f) * dx, 0)
    sx = n * a + np.arange(len(g)) * dx
    z = (sx - n * mu) / (sd * math.sqrt(n))
    return np.interp(ZG, z, g * sd * math.sqrt(n), left=0, right=0)

DISTS = [
    ("UNIFORM",     lambda x: np.ones_like(x), 0.0, 1.0),
    ("EXPONENTIAL", lambda x: np.exp(-x), 0.0, 12.0),
    ("BIMODAL",     lambda x: norm.pdf(x, .2, .07) + norm.pdf(x, .8, .07), -.2, 1.2),
]
NS = [1, 2, 3, 5, 10, 30]
CURVES = np.array([[mean_density(f, a, b, n) for n in NS] for (_, f, a, b) in DISTS])  # (3, len(NS), Z)
N_TIMES = [74.0, 78.0, 82.0, 86.0, 90.0]     # morph starts
MORPH = 1.6
PAN_CX, PAN_W, PAN_B, PAN_SC = [395, 960, 1525], 470, 800, 360
NM = 900
M_U = rng.uniform(.002, .998, (3, NM)); M_V = rng.uniform(0, 1, (3, NM)) ** .8
M_PH = rng.uniform(0, 2 * np.pi, (3, NM))

def clt_index(t):
    s = 0.0
    for i, t0 in enumerate(N_TIMES):
        s = i + eio((t - t0) / MORPH) if t >= t0 else s
        if t < t0: break
    return s

def scene_clt(ctx, buf, t, cam):
    draw_bg(ctx, t, .6)
    fade = ease((t - 68.2) / 1.2) * (1 - ease((t - 96.8) / 1.2))
    s = clt_index(t); i0 = int(min(s, len(NS) - 2)); fr = s - i0
    grow = eout((t - 68.6) / 2.2)
    ctx.save(); cam.apply(ctx)
    for p in range(3):
        cxp = PAN_CX[p]
        f = CURVES[p, i0] * (1 - fr) + CURVES[p, i0 + 1] * fr
        xs = cxp + ZG / 4 * PAN_W / 2
        ys = PAN_B - f * PAN_SC * grow
        # axis
        ctx.set_line_width(1); ctx.set_source_rgba(*BONE, .28 * fade)
        ctx.move_to(cxp - PAN_W / 2, PAN_B + 1); ctx.line_to(cxp + PAN_W / 2, PAN_B + 1); ctx.stroke()
        for zt in (-3, -2, -1, 0, 1, 2, 3):
            xt = cxp + zt / 4 * PAN_W / 2
            ctx.move_to(xt, PAN_B + 1); ctx.line_to(xt, PAN_B + (8 if zt == 0 else 4)); ctx.stroke()
        # luminous fill
        g = cairo.LinearGradient(0, PAN_B - PAN_SC * 1.05, 0, PAN_B)
        g.add_color_stop_rgba(0, *EMBER, .30 * fade); g.add_color_stop_rgba(1, *EMBER, .02 * fade)
        ctx.set_source(g); ctx.move_to(xs[0], PAN_B)
        for xx, yy in zip(xs, ys): ctx.line_to(xx, yy)
        ctx.line_to(xs[-1], PAN_B); ctx.close_path(); ctx.fill()
        ctx.set_line_width(2.0); ctx.set_source_rgba(*EMBER_H, .95 * fade)
        ctx.move_to(xs[0], ys[0])
        for xx, yy in zip(xs[1:], ys[1:]): ctx.line_to(xx, yy)
        ctx.stroke()
        # theory ghost
        ga = ease((t - 71.0) / 1.5) * fade
        ctx.set_dash([5, 6]); ctx.set_line_width(1.4); ctx.set_source_rgba(*GLACIER, .85 * ga)
        ctx.move_to(xs[0], PAN_B - PHI[0] * PAN_SC)
        for xx, ph in zip(xs[1:], PHI[1:]): ctx.line_to(xx, PAN_B - ph * PAN_SC)
        ctx.stroke(); ctx.set_dash([])
        # samples living inside the density (inverse-CDF placed, so they ARE the distribution)
        c = np.cumsum(f) + 1e-12; c /= c[-1]
        zs = np.interp(M_U[p], c, ZG)
        fz = np.interp(zs, ZG, f)
        mx = cxp + zs / 4 * PAN_W / 2
        my = PAN_B - M_V[p] * fz * PAN_SC * grow - 2
        tw = .55 + .45 * np.sin(M_PH[p] + t * 2.3)
        sx, sy = cam.xy(mx, my)
        splat(buf, sx, sy, EMBER, tw * .9 * fade)
        dev = np.max(np.abs(f - PHI))
        text(ctx, DISTS[p][0], cxp, PAN_B + 46, 15, BONE, .75 * fade, F_MED, .5, .4)
        text(ctx, f"max |f − φ| = {dev:.3f}", cxp, PAN_B + 74, 14, GLACIER if dev < .02 else BONE,
             .65 * fade, F_MONO, .5, .02)
    ctx.restore()
    # n counter
    n_show = NS[min(int(s + .5), len(NS) - 1)]
    text(ctx, "AVERAGE OF", CX, 168, 13, BONE, .6 * fade, F_MONO, .5, .45)
    text(ctx, f"n = {n_show}", CX, 238, 58, BONE, fade, F_SERIF, .5, 0)
    text(ctx, "SAMPLES", CX, 270, 13, BONE, .6 * fade, F_MONO, .5, .45)
    text(ctx, "Three wildly different worlds.", 150, 380, 30, BONE, .85 * win(t, 69.0, 77.5, 1, .8), F_XL, 0, 0)
    text(ctx, "Average more draws, and their differences dissolve.", 150, 380, 30, BONE, .85 * win(t, 78.2, 88.8, 1, .8), F_XL, 0, 0)
    text(ctx, "Every one of them converges to the same curve.", 150, 380, 30, GLACIER, .9 * win(t, 89.6, 97.4, 1, .8), F_XL, 0, 0)
    text(ctx, "─ ─  N(0, 1)", W - 150, 380, 14, GLACIER, .8 * ease((t - 71) / 1.5) * fade, F_MONO, 1, .1)


# ═══════════════════════════════════════════════════════════════════════════
# SCENE 4 · THE LAW  (98 – 112 s)  and  END CARD  (112 – 122 s)
# ═══════════════════════════════════════════════════════════════════════════
LAW_TX = CX + _z * 260
LAW_TY = 690 - _v * norm.pdf(_z) / norm.pdf(0) * 200

def formula(ctx, x, y, size, alpha, reveal):
    parts = [("√n · (", F_SERIF), ("X", F_SERIF), ("ₙ − μ) / σ", F_SERIF), ("   ⟶   ", F_SERIF), ("N(0, 1)", F_SERIF)]
    tot = sum(text_width(ctx, s, size, f) for s, f in parts)
    cx = x - tot / 2; nch = sum(len(s) for s, _ in parts); done = 0
    for i, (s, f) in enumerate(parts):
        wpart = text_width(ctx, s, size, f)
        r = clamp(reveal * (nch + 4) - done, 0, len(s) + 4) / (len(s) + 4) if reveal < 1 else 1
        col = GLACIER if i == 4 else (EMBER if i == 1 else BONE)
        text(ctx, s, cx, y, size, col, alpha, f, 0, 0, reveal=r)
        if i == 1 and r > .3:
            ctx.set_source_rgba(*EMBER, alpha * ease((r - .3) / .5)); ctx.set_line_width(2.4)
            ctx.move_to(cx + 2, y - size * .80); ctx.line_to(cx + wpart - 2, y - size * .80); ctx.stroke()
        cx += wpart; done += len(s)

def scene_law(ctx, buf, t, cam, fi):
    draw_bg(ctx, t, .6 * (1 - ease((t - 111) / 1.5)))
    ctx.save(); cam.apply(ctx)
    a = win(t, 98.6, 111.6, 1.2, 1.0)
    # the opening particles return as the law's own bell
    k = veio((t - 98.4 - B_STAG * .8) / 2.6)
    wob = B_WALK[(fi % 400)] * .04
    px = CX + (LAW_TX - CX) * k + wob[:, 0]
    py = 1150 + (LAW_TY - 1150) * k + wob[:, 1]
    sx, sy = cam.xy(px, py)
    warm = B_WARM < .55
    splat(buf, sx[warm], sy[warm], EMBER, (B_INT * a)[warm] * .8)
    splat(buf, sx[~warm], sy[~warm], GLACIER, (B_INT * a)[~warm] * .8)
    ctx.restore()
    text(ctx, "THE CENTRAL LIMIT THEOREM", CX, 250, 16, GLACIER, .9 * a, F_MED, .5, .55, ease((t - 99.0) / 1.5))
    formula(ctx, CX, 360, 66, a, ease((t - 99.8) / 2.6))
    b = win(t, 104.2, 111.6, 1.2, 1.0)
    text(ctx, "Order is what randomness looks like at scale.", CX, 800, 44, BONE, b, F_XL, .5, 0, ease((t - 104.2) / 2.2))
    text(ctx, "DE MOIVRE 1733  ·  LAPLACE 1810  ·  GALTON 1889", CX, 852, 13, BONE, .5 * win(t, 106, 111.6, 1, 1), F_MONO, .5, .3)

def scene_end(ctx, buf, t):
    draw_bg(ctx, t, 0)
    a = win(t, 112.4, 121.2, 1.4, 1.6)
    # mark: a ring, a bell drawn inside it, one observation at its peak
    r = 64; cy = 470
    d = ease((t - 112.4) / 1.8)
    ctx.set_line_width(1.6); ctx.set_source_rgba(*BONE, .8 * a)
    ctx.arc(CX, cy, r, -math.pi / 2, -math.pi / 2 + 2 * math.pi * d); ctx.stroke()
    xs = np.linspace(-1, 1, 120); n = max(2, int(120 * ease((t - 113.2) / 1.4)))
    ctx.set_source_rgba(*GLACIER, a); ctx.set_line_width(2)
    for i in range(n):
        x = CX + xs[i] * r * .78; y = cy + r * .42 - math.exp(-(xs[i] * 2.4) ** 2 / 2) * r * .82
        (ctx.move_to if i == 0 else ctx.line_to)(x, y)
    ctx.stroke()
    pk = ease((t - 114.4) / .6)
    if pk > 0:
        g = cairo.RadialGradient(CX, cy - r * .4 - 6, 0, CX, cy - r * .4 - 6, 26)
        g.add_color_stop_rgba(0, *EMBER_H, a * pk); g.add_color_stop_rgba(.25, *EMBER, .6 * a * pk); g.add_color_stop_rgba(1, *EMBER, 0)
        ctx.set_source(g); ctx.arc(CX, cy - r * .4 - 6, 26, 0, 2 * math.pi); ctx.fill()
    text(ctx, "CURIOUS DATA SCIENTIST", CX, 610, 26, BONE, a, F_MED, .5, .55, ease((t - 114.0) / 1.6))
    text(ctx, "DATA SCIENCE VISUALIZED  ·  EPISODE 01  ·  THE SHAPE OF CHANCE", CX, 652, 13, BONE,
         .55 * win(t, 115.2, 121.2, 1.2, 1.6), F_MONO, .5, .3)


# ═══════════════════════════════════════════════════════════════════════════
# compositor
# ═══════════════════════════════════════════════════════════════════════════
_yy, _xx = np.mgrid[0:H, 0:W]
_r = np.hypot((_xx - CX) / CX, (_yy - CY) / CY)
VIG = (1 - .42 * np.clip(_r / 1.25, 0, 1) ** 2.3).astype(np.float32)[..., None]
del _yy, _xx, _r

def scene_cam(t, a, b, z0=1.0, z1=1.035, dx=0, dy=0):
    k = eio((t - a) / (b - a)); return Cam(z0 + (z1 - z0) * k, dx * k, dy * k)

def render(fi):
    t = fi / FPS
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    ctx = cairo.Context(surf); ctx.set_antialias(cairo.ANTIALIAS_BEST)
    fo = cairo.FontOptions(); fo.set_antialias(cairo.ANTIALIAS_GRAY); fo.set_hint_style(cairo.HINT_STYLE_NONE)
    fo.set_hint_metrics(cairo.HINT_METRICS_OFF); ctx.set_font_options(fo)
    buf = np.zeros((H, W, 3), np.float32)
    hud = 0.0; label = ""
    if t < 14:
        scene_cold_open(ctx, buf, t, fi)
    elif t < 34:
        scene_dice(ctx, buf, t, scene_cam(t, 14, 34, 1.0, 1.04, 0, -10)); hud, label = win(t, 14.3, 33.8, 1.2, .8), "01 · CHAOS"
    elif t < 68:
        scene_galton(ctx, buf, t, scene_cam(t, 34, 68, 1.0, 1.03)); hud, label = win(t, 34.3, 67.8, 1.2, .8), "02 · THE QUINCUNX"
    elif t < 98:
        scene_clt(ctx, buf, t, scene_cam(t, 68, 98, 1.0, 1.035, 0, 8)); hud, label = win(t, 68.3, 97.8, 1.2, .8), "03 · CONVERGENCE"
    elif t < 112:
        scene_law(ctx, buf, t, scene_cam(t, 98, 112, 1.0, 1.03), fi); hud, label = win(t, 98.3, 111.6, 1.2, .8), "04 · THE LAW"
    else:
        scene_end(ctx, buf, t)
    draw_hud(ctx, t, label, hud)
    surf.flush()
    a = np.ndarray((H, W, 4), np.uint8, surf.get_data())[..., [2, 1, 0]].astype(np.float32) / 255
    if buf.any():
        buf = cv2.GaussianBlur(buf, (0, 0), .75) * 2.2
    img = a + buf
    # bloom: three octaves of light scatter
    br = cv2.resize(np.maximum(img - .42, 0), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    bl = (cv2.GaussianBlur(br, (0, 0), 1.6) * .55 + cv2.GaussianBlur(br, (0, 0), 6) * .55
          + cv2.GaussianBlur(br, (0, 0), 22) * .75)
    img = img + cv2.resize(bl, (W, H), interpolation=cv2.INTER_LINEAR)
    # subtle lens chroma toward the edges
    img[..., 0] = cv2.resize(img[..., 0], None, fx=1.0015, fy=1.0015)[
        int(H * .00075):int(H * .00075) + H, int(W * .00075):int(W * .00075) + W]
    img *= VIG
    g = np.random.default_rng(fi).standard_normal((H // 2, W // 2)).astype(np.float32)
    img += cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)[..., None] * .014
    img = np.where(img < .82, img, .82 + .18 * np.tanh((img - .82) / .18))
    fin = 1 - ease((t - 121.0) / 1.0)
    return (np.clip(img * fin, 0, 1) * 255 + .5).astype(np.uint8)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "still":
        t = float(sys.argv[2]); cv2.imwrite(sys.argv[3], render(int(round(t * FPS)))[..., ::-1])
    elif mode == "frames":
        a, b, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                              "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow",
                              "-crf", "15", "-tune", "film", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
        for fi in range(a, min(b, NF)):
            p.stdin.write(render(fi).tobytes())
        p.stdin.close(); p.wait()
