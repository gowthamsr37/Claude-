"""The director: builds every frame of THE KNN EXPERIENCE from the time t.

Each frame is a pure function of t (no state between frames), so frames can
be rendered in any order and in parallel. All geometry, distances, votes and
classification maps come from data.py / assets.py (real KNN).
"""
import math
import os
import sys

import cv2
import numpy as np
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import data as D  # noqa: E402
from engine import assets as AS  # noqa: E402
from engine import core as C  # noqa: E402
from engine import kernels as K  # noqa: E402
from engine import text as T  # noqa: E402
from engine.core import (LIN, RGB8, back_out, clamp, ease_in, ease_io, ease_out, ease_q,  # noqa: E402
                         env, lin, pulse, smooth)
from timeline import Timeline  # noqa: E402

CY, OR, GO, VI, WH = LIN["cyan"], LIN["orange"], LIN["gold"], LIN["violet"], LIN["white"]
GRID = LIN["grid"]
R_P = 0.085          # data particle radius (world units)
R_H = 0.155          # query sphere radius
CLS = {D.CYAN: CY, D.ORANGE: OR}
CLS8 = {D.CYAN: RGB8["cyan"], D.ORANGE: RGB8["orange"]}
W8 = RGB8["white"]
G8 = RGB8["gold"]
LAV8 = (178, 168, 255)
DIM8 = (150, 156, 190)


def top(**kw):
    d = dict(tx=0.0, ty=0.0, tz=0.0, az=-90.0, el=90.0, dist=60.0, scale=120.0, ox=540.0, oy=905.0, roll=0.0)
    d.update(kw)
    return d


class Rows:
    """Per-frame draw lists."""

    def __init__(self):
        self.orbs, self.segs, self.circs, self.rings, self.pools, self.waves, self.darks = [], [], [], [], [], [], []
        self.heros = []

    @staticmethod
    def _arr(lst, n, dt=np.float32):
        return np.array(lst, dt).reshape(-1, n) if lst else np.zeros((0, n), dt)


class Director:
    def __init__(self, W=1080, H=1920, fps=60):
        self.W, self.H, self.fps = W, H, fps
        self.S = W / 1080.0
        self.tl = Timeline()
        self.A = self.tl.A
        self.T_END = self.tl.duration
        self.post = C.Post(W, H, self.S)
        self.maps = AS.Maps()
        self.sets = AS.Sets()
        self.neb = AS.nebula(W, H)
        self.U = np.empty((H, W), np.float32)
        self.V = np.empty((H, W), np.float32)
        self._init_times()
        self._init_particles()
        self._init_dust()

    # ------------------------------------------------------------ timing
    def _init_times(self):
        A = self.A
        E = self.tl.E
        self.s = E["s"]
        self.t_land = E["t_land"]
        self.t_freeze, self.t_unfreeze = E["t_freeze"], E["t_unfreeze"]
        self.freeze_len = self.t_unfreeze - self.t_freeze
        self.P_loop = self.T_END - self.freeze_len
        # scanning ring for K=3 / expansion to K=7: the ring reaches each
        # neighbour exactly at its true distance, in true distance order
        d = self.sets.dist[self.sets.order[:7]]
        self.det3, self.det7 = E["det3"], E["det7"]
        self.ring3 = PchipInterpolator([A["closest"] + 0.04] + self.det3, [0.0, d[0], d[1], d[2]])
        self.ring7 = PchipInterpolator([E["roll0"]] + self.det7, [d[2], d[3], d[4], d[5], d[6]])
        self.t_det = list(self.det3) + list(self.det7)
        self.t_rev = E["t_rev"]
        self.k_morph = E["k_morph"]
        self.t_reveal0 = E["t_reveal0"]
        self.beam_t = E["beam_t"]
        self.beam_dur = E["beam_dur"]

    def tau(self, t):
        """Animation clock that stops during the 'BUT WAIT' freeze."""
        if t < self.t_freeze:
            return t
        if t < self.t_unfreeze:
            return self.t_freeze
        return t - self.freeze_len

    # --------------------------------------------------------- particles
    def _init_particles(self):
        P, L = self.sets.P, self.sets.L
        n = len(P)
        rng = np.random.default_rng(42)
        self.base = np.c_[P, np.zeros(n)]
        off = np.c_[rng.normal(0, 2.4, n), rng.normal(0, 2.4, n), rng.uniform(-1.8, 5.2, n)]
        self.off = off
        self.swirl = np.c_[-off[:, 1], off[:, 0], np.zeros(n)] * 0.45
        self.delay = rng.uniform(-1.7, 1.3, n)
        self.dur = rng.uniform(2.4, 3.6, n)
        self.kbreath = rng.integers(7, 19, n)
        self.phase = rng.uniform(0, 2 * np.pi, n)
        self.size = rng.uniform(0.9, 1.1, n)
        self.col = np.array([CLS[int(c)] for c in L], np.float32)
        self.s0 = self._conv(0.0)
        # map particles (finale)
        mp = self.sets.mp
        self.mp_col = np.where(self.sets.mp_cyan[:, None], CY[None, :], OR[None, :]).astype(np.float32)
        self.mp_h = rng.uniform(0.25, 1.7, len(mp))
        self.mp_t = 0.11 * np.hypot(mp[:, 0], mp[:, 1]) + rng.uniform(0, 0.15, len(mp))
        self.mp_sz = rng.uniform(0.022, 0.05, len(mp))
        # lattice reveal threshold (same organic front as the map shader)
        Q = self.sets.lattice
        self.lat_r = (np.hypot(Q[:, 0], Q[:, 1]) + 0.55 * np.sin(1.3 * Q[:, 0] + 0.7) * np.cos(1.1 * Q[:, 1] - 0.4)
                      + 0.3 * np.sin(2.7 * Q[:, 1] + 1.9 * Q[:, 0]))

    def _conv_tau(self, t):
        # time slows after the landing, then catches up
        tl = self.t_land
        if t < tl:
            return t
        if t < tl + 1.0:
            return tl + 0.3 * (t - tl)
        return tl + 0.3 + 1.35 * (t - tl - 1.0)

    def _conv(self, t):
        tt = self._conv_tau(t)
        return np.clip((tt - self.delay) / self.dur, 0, 1)

    def conv_progress(self, t):
        A = self.A
        s8 = self.s[7]
        if t < s8 + 1.0:
            return self._conv(t)
        u = ease_io(lin(t, s8 + 1.0, self.T_END - 0.12))
        return 1 - (1 - self.s0) * u

    def positions(self, t):
        s = self.conv_progress(t)
        e = s * s * (3 - 2 * s)
        pos = self.base + self.off * (1 - e)[:, None] + self.swirl * (np.sin(np.pi * e) * (1 - e))[:, None]
        # scene 4: the three nearest neighbours rise above the plane
        rise = ease_io(lin(t, self.s[3] + 0.1, self.s[3] + 0.75)) * (1 - ease_io(lin(t, self.A["change"] + 0.05,
                                                                                     self.A["change"] + 0.75)))
        if rise > 0:
            pos[self.sets.order[:3], 2] += 0.5 * rise
        return pos

    def _init_dust(self):
        rng = np.random.default_rng(9)
        n = 420
        z = np.where(rng.random(n) < 0.7, rng.uniform(-10, -1.5, n), rng.uniform(1.5, 8, n))
        self.dust = np.c_[rng.uniform(-18, 18, n), rng.uniform(-24, 24, n), z]
        self.dust_k = rng.integers(1, 4, n)
        self.dust_ph = rng.uniform(0, 2 * np.pi, (n, 3))
        self.dust_r = rng.uniform(0.016, 0.045, n)
        self.dust_i = rng.uniform(0.25, 0.7, n)
        tint = rng.random(n)
        c = np.ones((n, 3), np.float32) * np.array([0.75, 0.78, 1.0], np.float32)
        c[tint < 0.18] = np.array([0.45, 0.85, 1.0])
        c[tint > 0.88] = np.array([1.0, 0.6, 0.9])
        self.dust_c = c

    # ------------------------------------------------------------ camera
    def cam1(self, t):
        """Scene 1: continuous flight through the particle universe."""
        s2 = self.s[1]
        u = clamp(t / s2)
        az = -58 - 30 * ease_io(u)
        el = 11 + 17 * ease_in(u, 2)
        if t < 2.6:
            dist = 10.5 - 3.0 * (t / 2.6)
        else:
            dist = 7.5 * (3.0 / 7.5) ** ease_io(lin(t, 2.6, s2))
        scale = 190 * (10.5 / dist) ** 0.9
        e = ease_io(u)
        shake = pulse(t, self.t_land, 0.45)
        return dict(tx=-0.9 * (1 - e), ty=-2.4 * (1 - e), tz=0.5 * (1 - u) + 0.03, az=az + 0.6 * shake * math.sin(70 * t),
                    el=el + 0.5 * shake * math.sin(53 * t + 1), dist=dist, scale=scale, ox=540, oy=930 - 30 * e,
                    roll=-4 * (1 - e))

    def cam_state(self, t):
        A, s = self.A, self.s
        if t < s[1]:
            return self.cam1(t)
        q2 = self.sets.q2
        tf, tu = self.t_freeze, self.t_unfreeze
        keys = [
            (s[1], self.cam1(s[1]), None),
            (6.75, top(scale=118), ease_q),
            (A["which"], top(scale=118), lambda x: x),
            (s[2], top(scale=134), ease_io),
            (s[2] + 0.5, top(scale=148), ease_io),
            (s[2] + 1.5, top(tx=0.4, ty=0.3, scale=420, oy=940), ease_io),
            (A["knn_end"] + 0.05, top(tx=0.42, ty=0.31, scale=432, oy=940), lambda x: x),
            (A["closest"] + 0.42, top(scale=255, oy=905), ease_q),
            (s[3], top(scale=255, oy=905), lambda x: x),
            (s[3] + 0.8, dict(el=62, az=-84, dist=22, scale=244, oy=935), ease_q),
            (tf, dict(el=60, az=-80.5, dist=22, scale=250, oy=935), lambda x: x),
            (tu, dict(el=60, az=-80.5, dist=22, scale=250, oy=935), lambda x: x),
            (tu + 0.9, top(scale=240, oy=905), ease_q),
            (self.ring7.x[0], top(scale=240, oy=905), lambda x: x),
            (self.det7[-1] + 0.2, top(scale=188, oy=905), ease_io),
            (self.t_rev - 0.05, top(scale=188, oy=905), lambda x: x),
            (self.t_rev + 0.45, top(scale=203, oy=905), lambda x: ease_out(x, 3)),
            (A["same"] - 0.05, top(scale=203, oy=905), lambda x: x),
            (A["same"] + 0.6, top(scale=166, oy=1010), ease_q),
            (s[5] - 0.15, top(scale=164, oy=1010), lambda x: x),
            (s[5] + 1.25, top(scale=78, oy=960), ease_io),
            (s[6] - 0.25, top(scale=86, oy=960), lambda x: x),
            (s[6] + 0.85, top(tx=q2[0], ty=q2[1] - 0.15, scale=112, oy=690), ease_q),
            (s[7], top(tx=q2[0], ty=q2[1] - 0.15, scale=116, oy=690), lambda x: x),
            (self.T_END - 0.12, self.cam1(0.0), ease_io),
        ]
        st = C.cam_path(t, keys)
        # reversal shake
        sh = pulse(t, self.t_rev, 0.4)
        if sh > 0:
            st["tx"] += 0.03 * sh * math.sin(80 * t)
            st["ty"] += 0.03 * sh * math.sin(67 * t + 2)
        return st

    def camera(self, t):
        st = self.cam_state(t)
        return C.Camera(self.W, self.H, self.S, **st), st

    # ------------------------------------------------------------ frame
    def frame(self, idx, t=None):
        t = idx / self.fps if t is None else t
        S = self.S
        cam, st = self.camera(t)
        R = Rows()
        layer = T.Layer(S)
        fx = dict(bloom=0.62, streak=0.0, streak_col=None, desat=0.0, flash=0.0, exposure=1.0,
                  scrim_top=0.0, scrim_bot=0.0, scrim_mid=0.0, scrim_band=0.0, darken_orbs=0.0, captions=True)
        self.st = st
        buf = self.background(t, cam, st)
        K.plane_uv(self.U, self.V, cam.array())
        mapp = self.map_params(t)
        if mapp is not None:
            self.draw_map(buf, t, mapp)
        grid = self.grid_params(t, st)
        self.scene_overlays(t, cam, st, R, layer, fx)
        K.plane_fx(buf, self.U, self.V, cam.array(), grid, R._arr(R.rings, 12, np.float64),
                   R._arr(R.pools, 7, np.float64), R._arr(R.waves, 8, np.float64))
        self.particles(t, cam, st, R, fx)
        if R.darks:
            K.darken(buf, R._arr(R.darks, 4))
        K.segments(buf, R._arr(R.segs, 17))
        K.circles(buf, R._arr(R.circs, 11))
        K.orbs(buf, R._arr(R.orbs, 10))
        for h in R.heros:
            K.hero(buf, *h)
        layer.glow_pass(buf)
        self.post.bloom(buf, strength=fx["bloom"], streak=fx["streak"], streak_col=fx["streak_col"])
        img = self.post.output(buf, idx, exposure=fx["exposure"], grain=1.5)
        img = self.ldr_fx(img, fx)
        if fx["captions"]:
            self.captions(t, layer)
        img = layer.fill_pass(img)
        return img

    # -------------------------------------------------------- background
    def background(self, t, cam, st):
        W, H = self.W, self.H
        neb = self.neb
        nh, nw = neb.shape[:2]
        ch, cw = H // 4, W // 4
        ta = self.tau(t)
        px = (st["az"] + 90) * 2.2 + st["tx"] * 6 + 10 * math.sin(2 * math.pi * ta / self.P_loop)
        py = (90 - st["el"]) * 1.6 - st["ty"] * 6 + 8 * math.cos(2 * math.pi * ta / self.P_loop)
        z = clamp(math.log(st["scale"] / 120.0) * 0.08, -0.12, 0.2)
        cwz, chz = int(cw / (1 + z)), int(ch / (1 + z))
        x0 = int(clamp((nw - cwz) / 2 + px * self.S / 4 * 4, 0, nw - cwz))
        y0 = int(clamp((nh - chz) / 2 + py * self.S / 4 * 4, 0, nh - chz))
        crop = neb[y0:y0 + chz, x0:x0 + cwz]
        return cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC)

    # -------------------------------------------------------------- grid
    def grid_params(self, t, st):
        A, s = self.A, self.s
        S = self.S
        g = 0.34
        g = C.mixc(g, 0.22, smooth(lin(t, s[1], s[1] + 2.0)))
        g = C.mixc(g, 0.17, smooth(lin(t, s[4], s[4] + 1)))
        g = C.mixc(g, 0.10, smooth(lin(t, s[5], s[5] + 1)))
        g = C.mixc(g, 0.15, smooth(lin(t, s[6], s[6] + 1)))
        g = C.mixc(g, 0.34, smooth(lin(t, s[7] + 0.5, self.T_END - 0.3)))
        minor = 0.45 * env(t, s[2] + 0.9, s[2] + 1.5, A["knn_end"], A["closest"] + 0.4)
        el = st["el"]
        fogf = 1 - smooth((el - 30) / 45)
        fog_d = 24.0 / max(1e-3, fogf) if fogf > 1e-3 else 0.0
        # grid fade radius: eased out for the map scenes, eased back for the ending (seamless loop)
        fade_r = 15.0 + 7.0 * smooth(lin(t, s[5] - 0.2, s[5] + 0.6)) - 7.0 * smooth(lin(t, s[7] + 1.2, self.T_END - 0.3))
        return np.array([1.0, 0.55 * S, GRID[0] * 1.2, GRID[1] * 1.2, GRID[2] * 1.2, g, fade_r, fog_d, minor, 0, 0],
                        np.float64)

    # --------------------------------------------------------------- map
    def map_params(self, t):
        A, s = self.A, self.s
        if t < s[5] or (s[6] + 1.2 < t < s[7] + 0.1) or t > s[7] + 3.2:
            return None
        if t < s[6] + 1.2:
            # scene 6: reveal, then morph K = 1 -> 3 -> 7 -> 15, then drain away
            ka, kb, mix = 1, 1, 0.0
            for (tm, k0, k1) in self.k_morph:
                if t >= tm:
                    ka, kb = k0, k1
                    mix = ease_io(lin(t, tm, tm + 0.72))
            rev = 17.0 * ease_io(lin(t, self.t_reveal0, self.t_reveal0 + 1.7))
            drain = ease_io(lin(t, s[6] - 0.15, s[6] + 0.9))
            fi = 0.26 * (1 - smooth(lin(t, self.t_reveal0 + 1.5, self.t_reveal0 + 2.0)))
            if drain > 0:
                fi = 0.0
            vor = 0.75 * env(t, self.t_reveal0 + 0.8, self.t_reveal0 + 1.6, self.k_morph[0][0], self.k_morph[0][0] + 0.5)
            return dict(ka=ka, kb=kb, mix=mix, alpha=0.9 * (1 - drain), reveal=rev, rw=0.8, vor=vor, edge=0.55, bright=1.0, fi=fi)
        # scene 8: the K=15 map returns in perspective, then dissolves into particles
        a = smooth(lin(t, s[7] + 0.3, s[7] + 0.8)) * (1 - smooth(lin(t, s[7] + 0.95, s[7] + 2.6)))
        return dict(ka=15, kb=15, mix=0.0, alpha=0.85 * a, reveal=-1, rw=1.0, vor=0.0, edge=0.5, bright=1.0, fi=0.0)

    def draw_map(self, buf, t, p):
        M = self.maps
        mx, my = M.coords(self.U, self.V)
        fA = M.sample(M.frac[p["ka"]], mx, my)
        bA = M.sample(M.blur[p["ka"]], mx, my)
        if p["mix"] > 0 and p["kb"] != p["ka"]:
            fB = M.sample(M.frac[p["kb"]], mx, my)
            bB = M.sample(M.blur[p["kb"]], mx, my)
        else:
            fB, bB = fA, bA
        vor = M.sample(M.vor, mx, my) if p["vor"] > 0.01 else np.zeros((1, 1), np.float32)
        upp = 1.0 / (self.st["scale"] * self.S)
        if p["vor"] > 0.01:
            vor = vor / max(p["vor"], 1e-3)          # weaker edges = wider apparent distance
        K.mapshade(buf, self.U, self.V, fA, fB, bA, bB, p["mix"], p["alpha"], CY * 0.55, OR * 0.55, p["edge"], vor,
                   p["reveal"], p["rw"], self.tau(t), upp, p["bright"], p["fi"])

    # ---------------------------------------------------------- particles
    def particles(self, t, cam, st, R, fx):
        A, s, S = self.A, self.s, self.S
        ta = self.tau(t)
        pos = self.positions(t)
        n = len(pos)
        sx, sy, zc, k = cam.project(pos)
        # depth of field
        ap = 17 * S * (1 - smooth(lin(t, s[1] - 0.2, s[1] + 1.6))) + 17 * S * smooth(lin(t, s[7] + 1.2, self.T_END - 0.3))
        zf = st["dist"]
        blur = ap * np.abs(zc - zf) / np.maximum(zc, 1e-3)
        # brightness
        br = 1.0 + 0.13 * np.sin(2 * np.pi * self.kbreath * ta / self.P_loop + self.phase)
        inten = np.ones(n) * br
        rad = R_P * self.size * k
        order = self.sets.order
        rank = self.sets.rank
        # group pulses: scene 1 (after landing) and scene 2 ("two groups")
        dq = np.hypot(self.base[:, 0], self.base[:, 1])
        for (t0, cls) in ((self.t_land + 0.25, D.CYAN), (self.t_land + 0.55, D.ORANGE),
                          (A["two_groups"] - 0.05, D.CYAN), (A["groups"] - 0.02, D.ORANGE)):
            if t0 - 0.1 < t < t0 + 2.0:
                m = (self.sets.L == cls)
                ph = np.clip(t - t0 - 0.045 * dq[m], 0, None)
                inten[m] *= 1 + 1.4 * np.exp(-((ph - 0.12) / 0.16) ** 2) * (ph > 0)
        # dimming of non-neighbours
        top3 = rank < 3
        top7 = rank < 7
        dim = np.ones(n)
        d3 = smooth(lin(t, self.det3[-1] + 0.1, self.det3[-1] + 0.6))
        dim = np.where(top3, 1.0, 1 - 0.78 * d3)
        # triangle: everything but #1 recedes a little
        tri = env(t, s[2] + 1.0, s[2] + 1.5, A["knn_end"], A["closest"] + 0.3)
        dim = dim * np.where(rank == 0, 1.0, 1 - 0.72 * tri)
        # scene 4 deeper dim
        d4 = env(t, s[3], s[3] + 0.6, A["change"], A["change"] + 0.6)
        dim = dim * np.where(top3, 1.0, 1 - 0.3 * d4)
        # scene 5: neighbours 4..7 light up as the ring reaches them
        for j in range(3, 7):
            i = order[j]
            dim[i] = max(dim[i], smooth(lin(t, self.det7[j - 3] - 0.05, self.det7[j - 3] + 0.15)) * (t < s[5] + 1))
        # restore for scene 6+
        rest = smooth(lin(t, s[4] + 0.0, s[5] + 0.8))
        dim = dim + (1 - dim) * rest
        inten *= dim
        # detection pulses
        for j in range(7):
            i = order[j]
            td = self.t_det[j]
            p = pulse(t, td, 0.45)
            if p > 0:
                inten[i] *= 1 + 2.2 * p
                rad[i] *= 1 + 0.4 * p
        # highlight neighbours (scene 3-5)
        hl = env(t, self.det3[0], self.det3[0] + 0.2, s[5] - 0.2, s[5] + 0.6)
        rad[top7] *= 1 + 0.12 * hl
        # vote highlight pulses
        for (t0, cls, lim) in ((A["two_cyan"] - 0.1, D.CYAN, 3), (A["one_orange"] - 0.1, D.ORANGE, 3),
                               (A["four_orange"] - 0.05, D.ORANGE, 7), (A["three_cyan"] - 0.05, D.CYAN, 7)):
            if t0 < t < t0 + 1:
                m = (rank < lim) & (self.sets.L == cls)
                inten[m] *= 1 + 0.9 * pulse(t, t0, 0.5)
        # scene 6: unusual points & the missed cluster pulse
        if s[5] < t < s[6]:
            out = self.sets.OUT
            inten[out] *= 1 + 1.3 * pulse(t, A["individual"] - 0.05, 0.6)
            mc = self.missed_cluster()
            inten[mc] *= 1 + 1.3 * pulse(t, A["but"] + 0.1, 0.7) + 0.6 * env(t, A["but"], A["but"] + 0.3, s[6] - 0.3, s[6])
        # scene 7: stored-examples pulse + demo neighbours
        if s[6] < t < s[7] + 1:
            inten *= 1 + 0.7 * pulse(t, A["examples"] - 0.05, 0.55) * np.clip(1 - 0.06 * np.hypot(*(self.base[:, :2] - self.sets.q2).T), 0, 1)
            nb = self.sets.q2_order[:3]
            dd = smooth(lin(t, A["distances2"] + 0.4, A["distances2"] + 0.8)) * (1 - smooth(lin(t, s[7], s[7] + 0.6)))
            m = np.ones(n, bool)
            m[nb] = False
            inten[m] *= 1 - 0.55 * dd
            inten[nb] *= 1 + 1.6 * pulse(t, A["distances2"] + 0.45, 0.5)
        # near-camera fade, size clamp
        inten *= np.clip(zc / 1.2, 0, 1)
        rad = np.minimum(rad, 150 * S)
        # halo strength: eased down for the map scenes, eased back for the ending (seamless loop)
        glow = np.ones(n) * (1.0 - 0.3 * smooth(lin(t, s[5] - 0.2, s[5] + 0.6))
                             + 0.3 * smooth(lin(t, s[7] + 1.2, self.T_END - 0.3)))
        if fx.get("darken_orbs", 0) > 0:
            for i in range(n):
                if zc[i] > 0.1:
                    R.darks.append((sx[i], sy[i], rad[i] + 0.5 * blur[i], fx["darken_orbs"]))
        cols = self.col
        for i in range(n):
            if zc[i] <= 0.05:
                continue
            R.orbs.append((sx[i], sy[i], rad[i], cols[i, 0], cols[i, 1], cols[i, 2], inten[i], blur[i], glow[i], 0.9))
        # reflections on the glossy plane (oblique views)
        refl = smooth((48 - st["el"]) / 28)
        if refl > 0.01:
            rp = pos.copy()
            rp[:, 2] = -rp[:, 2]
            m = pos[:, 2] > 0.06
            rx, ry, rz, rk = cam.project(rp[m])
            ii = np.where(m)[0]
            for j, i in enumerate(ii):
                if rz[j] > 0.05:
                    R.orbs.append((rx[j], ry[j], min(R_P * self.size[i] * rk[j], 150 * S), cols[i, 0], cols[i, 1],
                                   cols[i, 2], 0.16 * refl * inten[i] * min(1, pos[i, 2] / 0.3),
                                   2.5 * S + ap * abs(rz[j] - zf) / max(rz[j], 1e-3), 0.4, 0.0))
        # dust
        dp = self.dust.copy()
        w = 2 * np.pi * self.dust_k * ta / self.P_loop
        dp[:, 0] += 0.4 * np.sin(w + self.dust_ph[:, 0])
        dp[:, 1] += 0.4 * np.cos(w + self.dust_ph[:, 1])
        dp[:, 2] += 0.25 * np.sin(w + self.dust_ph[:, 2])
        dx, dy, dz, dk = cam.project(dp)
        dblur = ap * np.abs(dz - zf) / np.maximum(dz, 1e-3)
        di = self.dust_i * (0.75 + 0.25 * np.sin(3 * w + self.dust_ph[:, 0])) * np.clip(dz / 1.5, 0, 1)
        for i in range(len(dp)):
            if dz[i] > 0.1 and -50 < dx[i] < self.W + 50 and -50 < dy[i] < self.H + 50:
                R.orbs.append((dx[i], dy[i], min(self.dust_r[i] * dk[i], 60 * S), *self.dust_c[i], di[i], dblur[i],
                               0.8, 0.0))
        self.lattice_dots(t, cam, R)
        self.map_particles(t, cam, st, R, ap, zf)
        self.query_sphere(t, cam, st, R, fx, ap, zf)

    def missed_cluster(self):
        if not hasattr(self, "_mc"):
            P = self.sets.P
            c = np.array([3.52, -4.0])
            m = np.array([i for i in self.sets.missed if np.hypot(*(P[i] - c)) < 1.4], int)
            self._mc = m
            self._mc_c = P[m].mean(0) if len(m) else c
            self._mc_r = (np.max(np.hypot(*(P[m] - self._mc_c).T)) + 0.45) if len(m) else 1.2
        return self._mc

    # ------------------------------------------------------ query sphere
    def hero_state(self, t):
        """Returns (x, y, z, radius, colA, colB, sweep, intensity, crack) or None."""
        A, s = self.A, self.s
        if t < 0.55 or t > s[6] + 0.5:
            return None
        tl = self.t_land
        if t < tl:
            e = ease_in(lin(t, 0.55, tl), 2.2)
            x, y, z = 0.7 * (1 - e), 1.1 * (1 - e), 6.5 * (1 - e)
        else:
            x, y, z = 0.0, 0.0, 0.0
        r = R_H
        inten = smooth(lin(t, 0.55, 0.8)) * (1 + 2.6 * pulse(t, tl, 0.55))
        ca, cb, sw, crack = GO, GO, 0.0, 0.0
        tw = A["wins"] + 0.08
        if t >= tw:
            ca, cb = GO, CY
            sw = ease_io(lin(t, tw, tw + 0.55))
            inten *= 1 + 1.5 * pulse(t, tw + 0.3, 0.5)
        tr = self.t_rev
        if t >= tr - 0.45:
            ca, cb = CY, CY
            crack = smooth(lin(t, tr - 0.45, tr - 0.05)) * (1 - smooth(lin(t, tr, tr + 0.2)))
            r *= 1 - 0.14 * smooth(lin(t, tr - 0.45, tr - 0.02)) + 0.14 * smooth(lin(t, tr - 0.02, tr + 0.25))
            sw = 0.0
        if t >= tr:
            ca, cb = CY, OR
            sw = ease_out(lin(t, tr, tr + 0.32), 2)
            inten *= 1 + 2.8 * pulse(t, tr, 0.6)
        if t >= s[5] + 0.25:
            ca, cb = OR, GO
            sw = ease_io(lin(t, s[5] + 0.25, s[5] + 0.9))
            r = R_H * (1 - 0.3 * smooth(lin(t, s[5] + 0.2, s[5] + 1.0)))
        inten *= 1 - smooth(lin(t, s[6] - 0.1, s[6] + 0.4))
        return x, y, z, r, ca, cb, sw, inten, crack

    def query_sphere(self, t, cam, st, R, fx, ap, zf):
        A, s, S = self.A, self.s, self.S
        hs = self.hero_state(t)
        if hs is not None:
            x, y, z, r, ca, cb, sw, inten, crack = hs
            hx, hy, hz, hk = cam.project1(x, y, z)
            if hz > 0.05:
                rpx = r * hk
                blur = ap * abs(hz - zf) / max(hz, 1e-3)
                rpx_eff = rpx + 0.5 * blur
                ta = self.tau(t)
                R.heros.append((hx, hy, rpx_eff, ca.astype(np.float32), cb.astype(np.float32), float(sw), 0.0, -1.0,
                                float(inten * (rpx / rpx_eff) ** 1.2), 1.0, float(ta), float(crack)))
                # trail while descending
                if 0.6 < t < self.t_land + 0.05:
                    pts = []
                    for j in range(16):
                        tj = max(0.55, t - j * 0.024)
                        e = ease_in(lin(tj, 0.55, self.t_land), 2.2)
                        pts.append(cam.project1(0.7 * (1 - e), 1.1 * (1 - e), 6.5 * (1 - e))[:2])
                    for j in range(15):
                        a = (1 - j / 15) ** 1.5
                        R.segs.append((*pts[j], *pts[j + 1], rpx * 0.55 * a + 0.5 * S, *GO, *GO, 0.9 * a, 10 * S, 0.5,
                                       0, 0, 0))
                # reflection
                refl = smooth((48 - st["el"]) / 28)
                if refl > 0.01 and z > 0.02:
                    rx_, ry_, rz_, rk_ = cam.project1(x, y, -z)
                    R.orbs.append((rx_, ry_, r * rk_, *GO, 0.3 * refl * min(1, z / 0.4), 3 * S, 0.8, 0.0))
            # light pool on the plane under the sphere
            col = ca + (cb - ca) * sw
            R.pools.append((x, y, 0.6, *col, 0.10 * min(inten, 2.5) * clamp(1 - z / 4)))
        # landing shockwave
        tl = self.t_land
        if tl <= t < tl + 2.0:
            u = (t - tl) / 1.8
            rr = 10 * ease_out(u, 2.4)
            a = (1 - u) ** 1.5
            R.rings.append((0, 0, rr, 1.2 * S, *GO, 1.6 * a, 12 * S, 0.6, 0.10, 3.0))
            R.waves.append((0, 0, rr, 0.7, 4.0 * a, *GO))
            fx["streak"] = 0.5 * pulse(t, tl, 0.6)
            fx["streak_col"] = GO
        # scene 7: the new query
        self.demo_query(t, cam, R, fx)

    # ------------------------------------------------------ lattice dots
    def lattice_dots(self, t, cam, R):
        A, s, S = self.A, self.s, self.S
        t0 = s[5] + 0.65
        if not (t0 < t < self.t_reveal0 + 3.6):
            return
        Q = self.sets.lattice
        sx, sy, zc, k = cam.project(np.c_[Q, np.zeros(len(Q))])
        appear = np.clip((20 * ease_out(lin(t, t0, t0 + 0.9), 2) - np.hypot(Q[:, 0], Q[:, 1])) / 2.0, 0, 1)
        front = 17.0 * ease_io(lin(t, self.t_reveal0, self.t_reveal0 + 1.7))
        passed = np.clip((front - self.lat_r) / 0.6, 0, 1)
        # after the front passes, each dot glows in its predicted class (K=1), then melts into the map
        tpass = self.t_reveal0 + 1.7 * self._inv_ease(np.clip(self.lat_r / 17.0, 0, 1))
        age = t - tpass
        melt = np.clip(1 - (age - 0.35) / 0.9, 0, 1)
        cyan = self.sets.lat_pred[1] == 1
        for i in range(len(Q)):
            a = appear[i]
            if a <= 0.01 or not (-5 < sx[i] < self.W + 5 and -5 < sy[i] < self.H + 5):
                continue
            p = passed[i]
            if p > 0:
                a *= melt[i]
                if a <= 0.01:
                    continue
                c = CY if cyan[i] else OR
                col = WH * (1 - p) + c * p
                inten = 0.5 * a * (1 + 0.6 * math.exp(-((age[i] - 0.05) / 0.15) ** 2))
            else:
                col = WH
                inten = 0.3 * a
            R.orbs.append((sx[i], sy[i], 1.35 * S, *col, inten, 0.0, 0.0, 0.0))

    @staticmethod
    def _inv_ease(y):
        # numeric inverse of ease_io on [0,1]
        xs = np.linspace(0, 1, 512)
        ys = np.array([ease_io(x) for x in xs])
        return np.interp(y, ys, xs)

    # ---------------------------------------------------- map particles
    def map_particles(self, t, cam, st, R, ap, zf):
        s = self.s
        t0 = s[7] + 0.95
        if t < t0:
            return
        S = self.S
        mp = self.sets.mp
        u = t - (t0 + self.mp_t)
        live = u > 0
        if not live.any():
            return
        uu = np.clip(u, 0, None)
        rr = np.hypot(mp[:, 0], mp[:, 1])
        ang = np.arctan2(mp[:, 1], mp[:, 0]) + 0.42 * uu / (1 + 0.12 * rr)
        rad = rr * (1 + 0.035 * uu)
        z = 3.6 * (1 - np.exp(-uu / 1.5)) * self.mp_h
        P3 = np.c_[rad * np.cos(ang), rad * np.sin(ang), z]
        sx, sy, zc, k = cam.project(P3)
        a = np.clip(uu / 0.25, 0, 1) * (1 - smooth(lin(t, self.T_END - 1.6, self.T_END - 0.25)))
        flash = 1 + 1.6 * np.exp(-((uu - 0.08) / 0.12) ** 2)
        blur = ap * np.abs(zc - zf) / np.maximum(zc, 1e-3)
        for i in np.where(live)[0]:
            if zc[i] > 0.1 and -20 < sx[i] < self.W + 20 and -20 < sy[i] < self.H + 20 and a[i] > 0.01:
                R.orbs.append((sx[i], sy[i], min(self.mp_sz[i] * k[i], 40 * S), *self.mp_col[i], 0.7 * a[i] * flash[i],
                               blur[i], 0.9, 0.0))

    # ------------------------------------------------------- scene 7 demo
    def demo_query(self, t, cam, R, fx):
        A, s, S = self.A, self.s, self.S
        ta, tb = A["stored"] + 0.1, s[7] + 0.5
        if not (ta < t < tb):
            return
        q = self.sets.q2
        e = ease_in(lin(t, ta, ta + 0.45), 2)
        z = 2.5 * (1 - e)
        hx, hy, hz, hk = cam.project1(q[0], q[1], z)
        nb = self.sets.q2_order[:3]
        pred_cyan = self.sets.q2_cyan >= 2
        tp = A["votes"] + 0.42
        sw = ease_io(lin(t, tp, tp + 0.45))
        inten = smooth(lin(t, ta, ta + 0.15)) * (1 + 2.0 * pulse(t, ta + 0.45, 0.4) + 1.5 * pulse(t, tp + 0.2, 0.5))
        inten *= 1 - smooth(lin(t, s[7] + 0.0, s[7] + 0.45))
        R.heros.append((hx, hy, R_H * 0.85 * hk, GO.astype(np.float32), (CY if pred_cyan else OR).astype(np.float32),
                        float(sw), 0.0, -1.0, float(inten), 1.0, float(self.tau(t)), 0.0))
        R.pools.append((q[0], q[1], 0.5, *GO, 0.08 * inten))
        if t > ta + 0.45:
            R.rings.append((q[0], q[1], 3 * ease_out(lin(t, ta + 0.45, ta + 1.3)), 1.0 * S, *GO,
                            1.2 * (1 - lin(t, ta + 0.45, ta + 1.3)), 8 * S, 0.5, 0.0, 3))
        # step 1: measure distances (ring to the 3rd neighbour + lines to nearby points)
        t1 = A["distances2"] - 0.1
        d = self.sets.q2_dist
        if t > t1:
            r = d[nb[2]] * ease_out(lin(t, t1, t1 + 0.5), 2)
            fade = 1 - smooth(lin(t, s[7], s[7] + 0.5))
            R.rings.append((q[0], q[1], r, 1.1 * S, *(GO * 0.6 + WH * 0.4), 1.0 * fade, 9 * S, 0.45, 0.1 * fade, 3))
            near = [i for i in self.sets.q2_order[:9]]
            for j, i in enumerate(near):
                p = ease_out(lin(t, t1 + 0.04 * j, t1 + 0.04 * j + 0.25))
                if p <= 0:
                    continue
                isn = j < 3
                a = (1.0 if isn else 0.35 * (1 - smooth(lin(t, t1 + 0.5, t1 + 0.9)))) * fade
                px, py, _, _ = cam.project1(*self.sets.P[i], 0)
                ex, ey = hx + (px - hx) * p, hy + (py - hy) * p
                c1 = CLS[int(self.sets.L[i])] if isn else WH * 0.6
                R.segs.append((hx, hy, ex, ey, (1.2 if isn else 0.6) * S, *GO, *c1, 0.9 * a, 6 * S, 0.35, 0, 0, 0))
        # step 3: the votes travel into the query
        t3 = A["votes"] + 0.0
        for j, i in enumerate(nb):
            tb0 = t3 + 0.08 * j
            u = lin(t, tb0, tb0 + 0.32)
            if 0 < u < 1:
                px, py, _, _ = cam.project1(*self.sets.P[i], 0)
                c = CLS[int(self.sets.L[i])]
                ee = ease_in(u, 2)
                bx, by = px + (hx - px) * ee, py + (hy - py) * ee
                R.orbs.append((bx, by, 7 * S, *c, 2.0, 0, 1.2, 0))

    # ------------------------------------------------------ overlays
    def scene_overlays(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        self.ov_scene1(t, cam, st, R, L, fx)
        self.ov_scene2(t, cam, st, R, L, fx)
        self.ov_neighbours(t, cam, st, R, L, fx)
        self.ov_votes(t, cam, st, R, L, fx)
        self.ov_scene6(t, cam, st, R, L, fx)
        self.ov_scene7(t, cam, st, R, L, fx)
        self.ov_scene8(t, cam, st, R, L, fx)
        self.ov_rulers(t, cam, st, R, L, fx)

    # scene 1 -------------------------------------------------------
    def ov_scene1(self, t, cam, st, R, L, fx):
        S = self.S
        if t > self.s[1] + 0.5:
            return
        out = 1 - smooth(lin(t, self.A["hook_end"] - 0.1, self.A["hook_end"] + 0.3))
        if out <= 0:
            return
        size = 96 * S
        y1, y2 = 352 * S, 455 * S
        drift = 1 + 0.02 * t / 4
        # snaps in over the first ~0.23 s, so frame 0 equals the last frame (seamless loop)
        T.draw_line(L, [("CAN", W8), ("AI", G8), ("PREDICT", W8)], "black", size * drift, 540 * S, y1, 2.4 * t, S,
                    tracking=-0.01, alpha=out, glow=GO * 0.3, glow_amt=0.0)
        T.draw_line(L, [("WITHOUT", W8), ("TRAINING?", G8)], "black", size * drift, 540 * S, y2, t * 1.6 - 0.25, S,
                    tracking=-0.01, alpha=out, glow=GO, glow_amt=0.25)
        fx["scrim_top"] = max(fx["scrim_top"], 0.35 * out * smooth(lin(t, 0.0, 0.3)))
        fx["captions"] = False

    # scene 2 -------------------------------------------------------
    def ov_scene2(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        # floating question mark above the golden point
        a = env(t, A["golden"] - 0.2, A["golden"] + 0.3, s[2] + 0.05, s[2] + 0.35)
        if a > 0:
            hx, hy, hz, hk = cam.project1(0, 0, 0)
            pop = back_out(lin(t, A["golden"] - 0.2, A["golden"] + 0.25), 2.2)
            bob = math.sin(3.2 * t) * 6 * S
            m, base, adv, pad = T.mask("?", "black", int(118 * S))
            h, w = m.shape
            y = hy - R_H * hk - 78 * S - h / 2 + bob
            beat = 1 + 0.10 * pulse(t, A["which_end"] + 0.05, 0.3) + 0.10 * pulse(t, A["which_end"] + 0.45, 0.3)
            L.add(m, hx - w / 2, y, G8, alpha=a, shadow=0.5, glow=GO, glow_amt=0.9, scale=max(0.05, pop) * beat)
        # headline: CYAN OR ORANGE?
        t0 = A["which"] + 0.05
        a = 1 - smooth(lin(t, s[2] - 0.05, s[2] + 0.25))
        if t > t0 and a > 0:
            T.draw_line(L, [("CYAN", RGB8["cyan"]), ("OR", W8), ("ORANGE?", RGB8["orange"])], "black", 100 * S,
                        540 * S, 400 * S, t - t0, S, alpha=a, glow=WH, glow_amt=0.18, stagger=0.12)
            fx["scrim_top"] = max(fx["scrim_top"], 0.3 * a * smooth(lin(t, t0, t0 + 0.35)))  # eased in, no pop

    # rulers ----------------------------------------------------------
    def ov_rulers(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        a = env(t, 6.0, 6.8, s[3], s[3] + 0.4) + env(t, self.t_unfreeze + 0.8, self.t_unfreeze + 1.3, A["same"] - 0.2,
                                                     A["same"] + 0.3)
        if a <= 0.01 or st["el"] < 85:
            return
        draw = ease_io(lin(t, 6.0, 6.8)) if t < 8 else 1.0
        x_l, y_b = 66 * S, 1338 * S
        y_top, x_right = 560 * S, 900 * S
        col = VI * 0.9 + CY * 0.25
        # axes lines
        yb = y_b - (y_b - y_top) * draw
        R.segs.append((x_l, y_b, x_l, yb, 0.9 * S, *col, *col, 0.9 * a, 6 * S, 0.35, 0, 0, 0))
        xr = x_l + (x_right - x_l) * draw
        R.segs.append((x_l, y_b, xr, y_b, 0.9 * S, *col, *col, 0.9 * a, 6 * S, 0.35, 0, 0, 0))
        sc = st["scale"] * S
        step = 1 if st["scale"] >= 100 else 2
        # ticks follow the world coordinates (equal scale on both axes)
        tx, ty = st["tx"], st["ty"]
        ox, oy = cam.ox, cam.oy
        for v in range(-30, 31, step):
            X = ox + (v - tx) * sc
            if x_l + 20 * S < X < xr - 4 * S:
                R.segs.append((X, y_b, X, y_b - 12 * S, 0.8 * S, *col, *col, 0.8 * a, 4 * S, 0.2, 0, 0, 0))
                m, base, adv, pad = T.mask(f"{v}", "monos", int(22 * S))
                L.add(m, X - adv / 2 - pad, y_b - 20 * S - base, LAV8, alpha=0.75 * a, shadow=0.6)
            Y = oy - (v - ty) * sc
            if yb + 4 * S < Y < y_b - 20 * S:
                R.segs.append((x_l, Y, x_l + 12 * S, Y, 0.8 * S, *col, *col, 0.8 * a, 4 * S, 0.2, 0, 0, 0))
                m, base, adv, pad = T.mask(f"{v}", "monos", int(22 * S))
                L.add(m, x_l + 18 * S - pad, Y - base + 8 * S, LAV8, alpha=0.75 * a, shadow=0.6)
        m, base, adv, pad = T.mask("FEATURE 1", "semi", int(24 * S), 0.12)
        L.add(m, x_right - adv - pad, y_b + 10 * S - pad, LAV8, alpha=a * draw, shadow=0.6)
        m, base, adv, pad = T.mask("FEATURE 2", "semi", int(24 * S), 0.12)
        L.add(m, x_l - pad, y_top - 36 * S - pad, LAV8, alpha=a * draw, shadow=0.6)

    # scenes 3-5: neighbours -----------------------------------------
    def ov_neighbours(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        P, Lb = self.sets.P, self.sets.L
        order = self.sets.order
        dist = self.sets.dist
        s3 = s[2]
        if not (s3 < t < s[5] + 1.2):
            return
        hx, hy, _, hk = cam.project1(0, 0, 0)
        pos = self.positions(t)
        fade_all = 1 - smooth(lin(t, s[5] - 0.1, s[5] + 0.7))
        # (a) distances to everything: lines radiate from the query
        if t < s3 + 1.5:
            near = np.where(dist < 5.5)[0]
            for i in near:
                t0 = s3 + 0.05 + 0.085 * dist[i]
                p = ease_out(lin(t, t0, t0 + 0.24), 2)
                if p <= 0:
                    continue
                a = 1 - smooth(lin(t, s3 + 0.9, s3 + 1.35))
                if self.sets.rank[i] == 0:
                    a = 1 - smooth(lin(t, s3 + 1.2, s3 + 1.4))
                px, py, _, _ = cam.project1(*pos[i])
                ex, ey = hx + (px - hx) * p, hy + (py - hy) * p
                R.segs.append((hx, hy, ex, ey, 0.55 * S, *(WH * 0.55 + VI * 0.45), *CLS[int(Lb[i])], 0.55 * a,
                               5 * S, 0.3, 0, 0, 0))
                if p >= 1:
                    R.circs.append((px, py, R_P * hk * 1.7, 0.7 * S, *WH, 0.5 * a * pulse(t, t0 + 0.24, 0.35), 4 * S, 0.4, 0))
        # (b) the triangle on the nearest neighbour
        self.ov_triangle(t, cam, st, R, L, fx)
        # (c) scanning ring (K = 3) and the expansion (K = 7)
        r = None
        if t >= A["closest"] + 0.04:
            if t < self.det3[-1]:
                r = float(self.ring3(t))
            elif t < self.ring7.x[0]:
                r = dist[order[2]]
            elif t < self.det7[-1]:
                r = float(self.ring7(t))
            else:
                r = dist[order[6]]
        if r is not None and fade_all > 0:
            scanning = t < self.det3[-1] or (self.ring7.x[0] <= t < self.det7[-1])
            col = GO * 0.65 + WH * 0.35
            lock = pulse(t, self.det3[-1], 0.5) + pulse(t, self.det7[-1], 0.6)
            inten = (1.25 if scanning else 0.85) * fade_all * (1 + 1.2 * lock)
            R.rings.append((0, 0, r, 1.3 * S, *col, inten, 11 * S, 0.55, (0.16 if scanning else 0.05) * fade_all, 3.0))
            if t < self.det3[-1]:
                for lag, a in ((0.11, 0.35), (0.22, 0.18)):
                    rl = float(self.ring3(max(A["closest"] + 0.04, t - lag)))
                    R.rings.append((0, 0, rl, 0.8 * S, *col, a * fade_all, 6 * S, 0.3, 0, 3))
            if self.ring7.x[0] <= t < self.det7[-1] + 0.1:
                for lag, a in ((0.1, 0.35), (0.2, 0.18)):
                    rl = float(self.ring7(max(self.ring7.x[0], t - lag)))
                    R.rings.append((0, 0, rl, 0.8 * S, *col, a * fade_all, 6 * S, 0.3, 0, 3))
            # shockwave when the K=7 ring locks
            tk = self.det7[-1]
            if tk < t < tk + 1.4:
                u = (t - tk) / 1.4
                R.rings.append((0, 0, r + 7 * ease_out(u, 2), 1.0 * S, *col, 1.2 * (1 - u) ** 1.6, 10 * S, 0.5, 0, 3))
                R.waves.append((0, 0, r + 7 * ease_out(u, 2), 0.6, 3.0 * (1 - u) ** 1.6, *GO))
        # (d) detections: connection lines, rank badges, distance labels
        for j in range(7):
            td = self.t_det[j]
            if t < td:
                continue
            i = order[j]
            c = CLS[int(Lb[i])]
            px, py, pz, pk = cam.project1(*pos[i])
            p = ease_out(lin(t, td, td + 0.22), 2)
            a = fade_all
            if t > s[4] + 0.0 and j < 7:
                pass
            ex, ey = hx + (px - hx) * p, hy + (py - hy) * p
            R.segs.append((hx, hy, ex, ey, 1.25 * S, *GO, *c, 1.0 * a, 7 * S, 0.45, 0, 0, 0))
            # burst ring
            u = lin(t, td, td + 0.55)
            if u < 1:
                R.circs.append((px, py, R_P * pk * (1.3 + 2.6 * ease_out(u)), 1.2 * S, *c, 1.4 * (1 - u) ** 1.5 * a,
                                6 * S, 0.5, 0))
            # badge + label
            ap = back_out(lin(t, td + 0.08, td + 0.38), 2.0)
            if ap > 0 and a > 0:
                self.badge(L, R, px, py, pk, j + 1, f"{dist[i]:.1f}", CLS8[int(Lb[i])], ap, a, i)

    def badge(self, L, R, px, py, pk, rank, label, rgb, pop, alpha, i):
        S = self.S
        P = self.sets.P[i]
        # place labels away from the query (outward), sideways for points on the axes
        ang = math.atan2(-P[1], P[0])
        ox, oy = math.cos(ang), math.sin(ang)
        rr = R_P * pk
        bx = px + ox * (rr + 34 * S) - oy * 0.0
        by = py + oy * (rr + 34 * S)
        if abs(P[1]) < 1e-6:             # on the horizontal axis: badge above, label below
            bx, by = px, py - rr - 34 * S
        if abs(P[0]) < 1e-6:             # on the vertical axis: badge right
            bx, by = px + rr + 36 * S, py
        sc = max(0.05, pop)
        rad = 24 * S
        col = np.array(rgb, np.float32) / 255
        R.circs.append((bx, by, rad * sc, 1.4 * S, *LIN["white"], 0.9 * alpha * min(1, pop), 5 * S, 0.25, 0))
        m, base, adv, pad = T.mask(f"{rank}", "monoxb", int(28 * S))
        h, w = m.shape
        L.add(m, bx - adv / 2 - pad, by - base + 10 * S, W8, alpha=alpha * min(1, pop), shadow=0.0, scale=sc)
        m2, base2, adv2, pad2 = T.mask(label, "mono", int(31 * S))
        if abs(P[1]) < 1e-6:
            lx, ly = px - adv2 / 2, py + rr + 36 * S
        elif abs(P[0]) < 1e-6:
            lx, ly = px - adv2 - rr - 16 * S, py + 11 * S
        else:
            lx, ly = bx + rad + 8 * S, by + 11 * S
        L.add(m2, lx - pad2, ly - base2, rgb, alpha=alpha * min(1, pop), shadow=0.7)

    def ov_triangle(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        s3 = s[2]
        t0 = s3 + 1.15
        a = env(t, t0, t0 + 0.2, A["closest"] + 0.1, A["closest"] + 0.45)
        if a <= 0:
            return
        i = self.sets.order[0]
        x1, y1 = self.sets.P[i]
        P0 = cam.project1(0, 0, 0)
        P1 = cam.project1(x1, y1, 0)
        Pc = cam.project1(x1, 0, 0)
        # hypotenuse
        R.segs.append((P0[0], P0[1], P1[0], P1[1], 2.0 * S, *GO, *CY, 1.1 * a, 9 * S, 0.5, 0, 0, 0))
        # legs, drawn on
        ph = ease_io(lin(t, t0 + 0.15, t0 + 0.45))
        pv = ease_io(lin(t, t0 + 0.42, t0 + 0.72))
        lc = WH * 0.75 + VI * 0.25
        if ph > 0:
            R.segs.append((P0[0], P0[1], P0[0] + (Pc[0] - P0[0]) * ph, P0[1], 1.6 * S, *lc, *lc, 0.95 * a, 6 * S, 0.3,
                           10 * S, 8 * S, 0))
        if pv > 0:
            R.segs.append((Pc[0], Pc[1], Pc[0], Pc[1] + (P1[1] - Pc[1]) * pv, 1.6 * S, *lc, *lc, 0.95 * a, 6 * S, 0.3,
                           10 * S, 8 * S, 0))
        if pv > 0.9:
            q = 0.075 * st["scale"] * S
            R.segs.append((Pc[0] - q, Pc[1], Pc[0] - q, Pc[1] - q, 1.1 * S, *lc, *lc, 0.8 * a, 3 * S, 0.2, 0, 0, 0))
            R.segs.append((Pc[0] - q, Pc[1] - q, Pc[0], Pc[1] - q, 1.1 * S, *lc, *lc, 0.8 * a, 3 * S, 0.2, 0, 0, 0))
        # labels
        def lab(txt, x, y, rgb, tt, size=34):
            p = ease_out(lin(t, tt, tt + 0.3))
            if p <= 0:
                return
            m, base, adv, pad = T.mask(txt, "mono", int(size * S))
            L.add(m, x - adv / 2 - pad, y - base + (1 - p) * 10 * S, rgb, alpha=a * p, shadow=0.75)
        lab("Δx = 0.8", (P0[0] + Pc[0]) / 2, P0[1] + 50 * S, W8, t0 + 0.4)
        lab("Δy = 0.6", Pc[0] + 98 * S, (Pc[1] + P1[1]) / 2 + 12 * S, W8, t0 + 0.7)
        mx, my = (P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2
        lab("d = 1.0", mx - 92 * S, my - 30 * S, G8, A["distances"] + 0.15, 38)
        # formula
        fa = env(t, s3 + 1.05, s3 + 1.35, A["closest"] + 0.15, A["closest"] + 0.5)
        if fa > 0:
            m = T.mathmask(r"$d=\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}$", int(70 * S))
            h, w = m.shape
            p = ease_out(lin(t, s3 + 1.05, s3 + 1.4))
            L.add(m, 540 * S - w / 2, 300 * S - h / 2 + (1 - p) * 16 * S, W8, alpha=fa * p, shadow=0.6, glow=WH,
                  glow_amt=0.15)
            p2 = ease_out(lin(t, A["distances"] - 0.05, A["distances"] + 0.3))
            if p2 > 0:
                m2 = T.mathmask(r"$=\sqrt{0.8^2+0.6^2}=1.0$", int(66 * S))
                h2, w2 = m2.shape
                L.add(m2, 540 * S - w2 / 2, 395 * S - h2 / 2 + (1 - p2) * 16 * S, G8, alpha=fa * p2, shadow=0.6,
                      glow=GO, glow_amt=0.3)
            p3 = ease_out(lin(t, A["distances"] + 0.35, A["distances"] + 0.7))
            if p3 > 0:
                m3, b3, a3, pd3 = T.mask("Features share one scale here · real data often needs scaling", "semi", int(30 * S))
                L.add(m3, 540 * S - a3 / 2 - pd3, 490 * S - b3, LAV8, alpha=fa * p3 * 0.95, shadow=0.6)
            fx["scrim_top"] = max(fx["scrim_top"], 0.62 * fa)

    # votes / K label / statement (scenes 3-5) -------------------------
    def ov_votes(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        order, Lb, P = self.sets.order, self.sets.L, self.sets.P
        if not (A["k_word"] - 0.1 < t < s[5] + 0.8):
            return
        # ---- K label
        k_show = env(t, A["k_word"] - 0.05, A["k_word"] + 0.25, A["same"] - 0.15, A["same"] + 0.15)
        if k_show > 0:
            # size/position: big in scene 3, small during voting, big for the change, small again
            big = 1 - smooth(lin(t, self.s[3] - 0.1, self.s[3] + 0.4)) + smooth(lin(t, self.t_unfreeze + 0.2,
                                                                                     self.t_unfreeze + 0.7)) \
                - smooth(lin(t, self.det7[-1] + 0.25, self.det7[-1] + 0.7))
            big = clamp(big)
            size = (64 + 62 * big) * S
            yb = (300 + 100 * big) * S
            kval = 3
            roll = 0.0
            for j, td in enumerate(self.det7):
                if t >= td - 0.09:
                    kval = 4 + j
                    roll = lin(t, td - 0.09, td + 0.09)
            # hide during the freeze card
            hide = env(t, self.t_freeze, self.t_freeze + 0.15, self.t_unfreeze - 0.05, self.t_unfreeze + 0.3)
            a = k_show * (1 - hide)
            p = t - (A["k_word"] - 0.05)
            items, width = T.layout([("K", W8), ("=", DIM8), (str(kval), G8)], "black", size, 0.0, 0.32)
            x0 = 540 * S - width / 2
            beat = 1 + 0.12 * pulse(t, A["number"], 0.45)
            e = ease_out(clamp(p / 0.4))
            for n_, (m, xo, rgb, base, adv) in enumerate(items):
                if n_ < 2:
                    L.add(m, x0 + xo, yb - base + (1 - e) * 20 * S, rgb, alpha=a * e, shadow=0.6)
                else:
                    if roll < 1 and kval > 3:
                        mo, bo, ao, po = T.mask(str(kval - 1), "black", int(size))
                        L.add(mo, x0 + xo, yb - bo - roll * 40 * S, rgb, alpha=a * (1 - roll), shadow=0.6, glow=GO,
                              glow_amt=0.4)
                        L.add(m, x0 + xo, yb - base + (1 - roll) * 40 * S, rgb, alpha=a * roll, shadow=0.6, glow=GO,
                              glow_amt=0.6)
                    else:
                        L.add(m, x0 + xo, yb - base, rgb, alpha=a * e, shadow=0.6, glow=GO, glow_amt=0.5, scale=beat)
            fx["scrim_top"] = max(fx["scrim_top"], 0.3 * a)
        # ---- tally
        self.ov_tally(t, cam, st, R, L, fx)
        # ---- BUT WAIT
        tf = self.t_freeze
        if tf - 0.05 < t < self.t_unfreeze + 0.4:
            fr = env(t, tf, tf + 0.08, self.t_unfreeze, self.t_unfreeze + 0.3)
            fx["desat"] = 0.55 * fr
            fx["exposure"] = 1 - 0.25 * fr
            fx["flash"] = 0.18 * pulse(t, tf, 0.18)
            fx["scrim_mid"] = 0.55 * fr
            pt = t - (tf + 0.12)
            if pt > 0:
                p = ease_out(clamp(pt / 0.22), 4)
                sc = 1.25 - 0.25 * p
                out = 1 - smooth(lin(t, self.t_unfreeze, self.t_unfreeze + 0.25))
                m, base, adv, pad = T.mask("BUT WAIT...", "black", int(128 * S), -0.01)
                h, w = m.shape
                L.add(m, 540 * S - w / 2, 985 * S - base - (1 - out) * 30 * S, W8, alpha=p * out, shadow=0.8,
                      glow=WH, glow_amt=0.35, scale=sc)
        # ---- statement
        if t > A["same"] - 0.05:
            out = 1 - smooth(lin(t, s[5] - 0.1, s[5] + 0.35))
            T.draw_line(L, [("SAME", W8), ("DATA.", W8)], "black", 82 * S, 540 * S, 330 * S, t - A["same"] + 0.05, S,
                        alpha=out, glow=WH, glow_amt=0.12)
            if t > A["diffk"] - 0.05:
                T.draw_line(L, [("DIFFERENT", W8), ("K.", G8)], "black", 82 * S, 540 * S, 428 * S,
                            t - A["diffk"] + 0.05, S, alpha=out, glow=GO, glow_amt=0.2)
            if t > A["completely"] - 0.05:
                T.draw_line(L, [("DIFFERENT", W8), ("ANSWER.", RGB8["orange"])], "black", 82 * S, 540 * S, 526 * S,
                            t - A["completely"] + 0.05, S, alpha=out, glow=OR, glow_amt=0.35)
            fx["scrim_top"] = max(fx["scrim_top"], 0.45 * out)

    def ov_tally(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        order, Lb = self.sets.order, self.sets.L
        a = env(t, s[3] + 0.2, s[3] + 0.6, self.t_freeze, self.t_freeze + 0.15) + \
            env(t, self.det7[-1] + 0.3, self.det7[-1] + 0.7, A["same"] - 0.15, A["same"] + 0.15)
        if a <= 0.01:
            return
        rows_y = {D.CYAN: 398 * S, D.ORANGE: 470 * S}
        names = {D.CYAN: "CYAN", D.ORANGE: "ORANGE"}
        x_lab, x_dot, step = 470 * S, 530 * S, 62 * S
        for c in (D.CYAN, D.ORANGE):
            m, base, adv, pad = T.mask(names[c], "black", int(44 * S), 0.04)
            L.add(m, x_lab - adv - pad, rows_y[c] - base + 15 * S, CLS8[c], alpha=a, shadow=0.6, glow=CLS[c],
                  glow_amt=0.2)
        slot = {D.CYAN: 0, D.ORANGE: 0}
        hx, hy, _, hk = cam.project1(0, 0, 0)
        pos = self.positions(t)
        win3 = A["wins"] + 0.0
        for j in range(7):
            i = order[j]
            c = int(Lb[i])
            k = slot[c]
            slot[c] += 1
            tb = self.beam_t[j]
            if t < tb:
                continue
            tx_, ty_ = x_dot + k * step, rows_y[c]
            px, py, _, _ = cam.project1(*pos[i])
            u = lin(t, tb, tb + self.beam_dur)
            col = CLS[c]
            if u < 1:
                # comet along a curve to its slot
                pts = []
                for q in range(14):
                    uu = max(0.0, u - q * 0.03)
                    e = ease_in(uu, 1.6)
                    cx_, cy_ = (px + tx_) / 2 + (110 if c == D.ORANGE else -110) * S, min(py, ty_) - 40 * S
                    bx = (1 - e) ** 2 * px + 2 * (1 - e) * e * cx_ + e * e * tx_
                    by = (1 - e) ** 2 * py + 2 * (1 - e) * e * cy_ + e * e * ty_
                    pts.append((bx, by))
                for q in range(13):
                    w = (1 - q / 13) ** 1.6
                    R.segs.append((*pts[q], *pts[q + 1], 3.2 * S * w + 0.6 * S, *col, *col, 1.4 * w * a, 9 * S, 0.5, 0, 0, 0))
                R.orbs.append((pts[0][0], pts[0][1], 8 * S, *col, 2.5 * a, 0, 1.4, 0))
            else:
                pop = back_out(lin(t, tb + self.beam_dur, tb + self.beam_dur + 0.25), 2.5)
                flash = pulse(t, tb + self.beam_dur, 0.3)
                win = 0.0
                if c == D.CYAN and j < 3:
                    win = pulse(t, win3, 0.6)
                if c == D.ORANGE:
                    win = pulse(t, self.t_rev - 0.35, 0.5)
                R.orbs.append((tx_, ty_, 15 * S * max(0.05, pop) * (1 + 0.3 * win), *col, (1.3 + 2 * flash + 2 * win) * a,
                               0, 1.0, 0.9))
                if flash > 0.01:
                    R.circs.append((tx_, ty_, 15 * S + 30 * S * (1 - flash), 1.2 * S, *col, flash * a, 5 * S, 0.5, 0))
        # winning energy into the sphere: cyan at "Cyan wins", orange at the reversal
        for (t0, cls, lim) in ((A["wins"] - 0.02, D.CYAN, 3), (self.t_rev - 0.4, D.ORANGE, 7)):
            u = lin(t, t0, t0 + 0.35)
            if 0 < u < 1:
                for j in range(lim):
                    i = order[j]
                    if int(Lb[i]) != cls:
                        continue
                    px, py, _, _ = cam.project1(*pos[i])
                    e = ease_in(u, 2)
                    bx, by = px + (hx - px) * e, py + (hy - py) * e
                    R.orbs.append((bx, by, 9 * S, *CLS[cls], 2.6, 0, 1.6, 0))
                    R.segs.append((px + (hx - px) * max(0, e - 0.25), py + (hy - py) * max(0, e - 0.25), bx, by, 2.5 * S,
                                   *CLS[cls], *CLS[cls], 1.2, 8 * S, 0.5, 0, 0, 0))
        # prediction label + colour wave over the plane
        for (t0, t1, word, cls) in ((A["wins"] + 0.3, self.t_freeze, "CYAN", D.CYAN),
                                    (self.t_rev + 0.1, A["same"] - 0.1, "ORANGE", D.ORANGE)):
            if t > t0 - 0.5:
                u = lin(t, t0 - 0.2, t0 + 1.6)
                if 0 < u < 1:
                    R.rings.append((0, 0, 12 * ease_out(u, 2), 1.6 * S, *CLS[cls], 1.5 * (1 - u) ** 1.4, 14 * S, 0.6, 0.0, 3))
                    R.waves.append((0, 0, 12 * ease_out(u, 2), 0.8, 4.5 * (1 - u) ** 1.4, *CLS[cls]))
                    fx["streak"] = max(fx["streak"], 0.45 * pulse(t, t0 - 0.2, 0.5))
                    fx["streak_col"] = CLS[cls]
            pa = env(t, t0, t0 + 0.3, t1, t1 + 0.15) * (a > 0.01)
            if pa > 0:
                T.draw_line(L, [("PREDICTION:", W8), (word, CLS8[cls])], "black", 52 * S, 540 * S, 552 * S, t - t0, S,
                            alpha=pa, glow=CLS[cls], glow_amt=0.4, stagger=0.06)

    # scene 6 -----------------------------------------------------------
    def ov_scene6(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        if not (s[5] - 0.2 < t < s[6] + 0.6):
            return
        a = env(t, s[5] + 0.4, s[5] + 0.9, s[6] - 0.25, s[6] + 0.2)
        fx["darken_orbs"] = 0.5 * smooth(lin(t, self.t_reveal0 + 0.3, self.t_reveal0 + 1.4)) * \
            (1 - smooth(lin(t, s[6] - 0.1, s[6] + 0.6)))
        fx["bloom"] = 0.5
        fx["scrim_top"] = max(fx["scrim_top"], 0.62 * a)
        fx["scrim_bot"] = max(fx["scrim_bot"], 0.5 * a)
        # K label with rolling digits
        kv, roll, prev = 1, 1.0, 1
        for (tm, k0, k1) in self.k_morph:
            if t >= tm:
                kv, prev = k1, k0
                roll = lin(t, tm, tm + 0.25)
        size = 112 * S
        items, width = T.layout([("K", W8), ("=", DIM8), (str(kv), G8)], "black", size, 0.0, 0.32)
        x0 = 540 * S - width / 2
        yb = 345 * S
        pa = ease_out(lin(t, s[5] + 0.5, s[5] + 0.9))
        for n_, (m, xo, rgb, base, adv) in enumerate(items):
            if n_ < 2:
                L.add(m, x0 + xo, yb - base + (1 - pa) * 20 * S, rgb, alpha=a * pa, shadow=0.7)
            else:
                if roll < 1:
                    mo, bo, ao, po = T.mask(str(prev), "black", int(size))
                    L.add(mo, x0 + xo, yb - bo - roll * 44 * S, rgb, alpha=a * (1 - roll), shadow=0.7, glow=GO, glow_amt=0.4)
                    L.add(m, x0 + xo, yb - base + (1 - roll) * 44 * S, rgb, alpha=a * roll, shadow=0.7, glow=GO,
                          glow_amt=0.6)
                else:
                    L.add(m, x0 + xo, yb - base + (1 - pa) * 20 * S, rgb, alpha=a * pa, shadow=0.7, glow=GO, glow_amt=0.5)
        # descriptors
        t1 = A["smaller"] + 0.35
        t2 = A["smoother"] + 0.05
        if t > t1:
            dimf = 1 - 0.55 * smooth(lin(t, t2, t2 + 0.3))
            T.draw_line(L, [("SMALL K:", RGB8["cyan"]), ("MORE", W8), ("SENSITIVE", W8)], "xbold", 50 * S, 540 * S,
                        440 * S, t - t1, S, alpha=a * dimf, stagger=0.07)
        if t > t2:
            T.draw_line(L, [("LARGE K:", RGB8["orange"]), ("MORE", W8), ("GENERALIZED", W8)], "xbold", 50 * S,
                        540 * S, 512 * S, t - t2, S, alpha=a, stagger=0.07)
        # 'thousands of query points' tag
        tq = s[5] + 0.7
        qa = env(t, tq, tq + 0.3, self.t_reveal0 + 1.0, self.t_reveal0 + 1.4)
        if qa > 0:
            n = len(self.sets.lattice)
            m, base, adv, pad = T.mask(f"{n:,} query points · each classified by KNN", "semi", int(33 * S))
            L.add(m, 540 * S - adv / 2 - pad, 1340 * S - base, W8, alpha=qa, shadow=0.8)
        # unusual points
        ua = env(t, A["individual"] - 0.6, A["individual"] - 0.2, self.k_morph[1][0], self.k_morph[1][0] + 0.4)
        if ua > 0:
            for i in np.where(self.sets.OUT)[0]:
                px, py, _, pk = cam.project1(*self.sets.P[i], 0)
                pp = pulse(t, A["individual"] - 0.05, 0.6)
                R.circs.append((px, py, 22 * S + 12 * S * pp, 1.6 * S, *(VI * 1.4), (1.0 + 1.5 * pp) * ua, 7 * S, 0.5, 0))
            m, base, adv, pad = T.mask("unusual points", "bold", int(32 * S))
            i0 = np.where(self.sets.OUT)[0]
            # label the most central unusual point
            j = i0[np.argmin(np.hypot(*(self.sets.P[i0] - np.array([0, 2])).T))]
            px, py, _, _ = cam.project1(*self.sets.P[j], 0)
            L.add(m, px - adv / 2 - pad, py + 50 * S - base, LAV8, alpha=ua, shadow=0.9)
        # the cluster that K = 15 overrules
        ma = env(t, A["but"] - 0.05, A["but"] + 0.3, s[6] - 0.3, s[6])
        if ma > 0:
            self.missed_cluster()
            c, r = self._mc_c, self._mc_r
            pp = pulse(t, A["but"] + 0.1, 0.7)
            R.rings.append((c[0], c[1], r * (1 + 0.15 * pp), 1.5 * S, *WH, (1.0 + pp) * ma, 8 * S, 0.5, 0.06 * ma, 2))
            px, py, _, pk = cam.project1(c[0], c[1] + r, 0)
            m, base, adv, pad = T.mask("a real cluster, outvoted", "bold", int(32 * S))
            L.add(m, min(px - adv / 2, 900 * S - adv) - pad, py - 22 * S - base, W8, alpha=ma, shadow=0.9)

    # scene 7 -----------------------------------------------------------
    def ov_scene7(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        if not (s[6] - 0.1 < t < s[7] + 0.7):
            return
        a = env(t, s[6] + 0.3, s[6] + 0.8, s[7] - 0.2, s[7] + 0.2)
        fx["scrim_top"] = max(fx["scrim_top"], 0.4 * a)
        fx["scrim_band"] = 0.6 * a
        # headline 1: TRAINING = STORING THE DATA
        t1 = A["training"] + 0.05
        h1 = 1 - smooth(lin(t, A["thats"] - 0.15, A["thats"] + 0.15))
        if t > t1:
            T.draw_line(L, [("TRAINING", G8), ("=", DIM8)], "black", 74 * S, 540 * S, 320 * S, t - t1, S, alpha=a * h1,
                        glow=GO, glow_amt=0.2)
            T.draw_line(L, [("STORING", W8), ("THE", W8), ("DATA", W8)], "black", 74 * S, 540 * S, 404 * S,
                        t - t1 - 0.25, S, alpha=a * h1)
        # headline 2: A LAZY LEARNING ALGORITHM
        t2 = A["thats"] + 0.05
        if t > t2:
            T.draw_line(L, [("A", W8), ("LAZY", G8), ("LEARNING", G8)], "black", 74 * S, 540 * S, 320 * S, t - t2, S,
                        alpha=a, glow=GO, glow_amt=0.25)
            T.draw_line(L, [("ALGORITHM", W8)], "black", 74 * S, 540 * S, 404 * S, t - t2 - 0.15, S, alpha=a)
            p = ease_out(lin(t, t2 + 0.4, t2 + 0.8))
            m, base, adv, pad = T.mask("Keeps the examples · computes only when asked to predict", "semi", int(31 * S))
            L.add(m, 540 * S - adv / 2 - pad, 458 * S - base, LAV8, alpha=a * p, shadow=0.7)
        # memory frame around the stored examples
        fa = a * ease_io(lin(t, s[6] + 0.6, s[6] + 1.2))
        if fa > 0:
            x0, x1, y0, y1 = 64 * S, 1016 * S, 500 * S, 905 * S
            pulse_ = 1 + 1.2 * pulse(t, A["examples"] - 0.05, 0.6)
            col = VI * 1.1 + CY * 0.2
            rr = 26 * S
            pts = []
            for (cx_, cy_, a0) in ((x1 - rr, y0 + rr, -90), (x1 - rr, y1 - rr, 0), (x0 + rr, y1 - rr, 90),
                                   (x0 + rr, y0 + rr, 180)):
                for q in range(7):
                    an = math.radians(a0 + q * 15)
                    pts.append((cx_ + rr * math.cos(an), cy_ + rr * math.sin(an)))
            n = len(pts)
            draw = ease_io(lin(t, s[6] + 0.6, s[6] + 1.3))
            m_ = int(n * draw)
            for q in range(m_):
                p0, p1 = pts[q], pts[(q + 1) % n]
                R.segs.append((*p0, *p1, 1.1 * S, *col, *col, 0.8 * fa * pulse_, 6 * S, 0.35, 0, 0, 0))
            m, base, adv, pad = T.mask(f"STORED EXAMPLES · {self.sets.N}", "mono", int(27 * S), 0.04)
            L.add(m, x0 + 26 * S - pad, y0 - 14 * S - base, LAV8, alpha=fa, shadow=0.8)
        # step list
        steps = [("MEASURE DISTANCES", A["distances2"] - 0.1), ("FIND K NEIGHBORS", A["distances2"] + 0.35),
                 ("COUNT THE VOTES", A["votes"] - 0.05), ("MAKE A PREDICTION", A["votes"] + 0.42)]
        for n_, (txt, ts) in enumerate(steps):
            if t < ts:
                continue
            y = (1030 + 88 * n_) * S
            p = ease_out(lin(t, ts, ts + 0.35))
            nxt = steps[n_ + 1][1] if n_ < 3 else A["thats"] + 0.6
            act = 1 - 0.4 * smooth(lin(t, nxt, nxt + 0.3))
            m, base, adv, pad = T.mask(f"0{n_ + 1}", "mono", int(28 * S))
            L.add(m, 150 * S - pad, y - base - 4 * S + (1 - p) * 14 * S, G8, alpha=a * p * act, shadow=0.6)
            m, base, adv, pad = T.mask(txt, "black", int(46 * S), 0.02)
            L.add(m, 300 * S - pad + (1 - p) * 30 * S, y - base, W8, alpha=a * p * act, shadow=0.6)
            self.step_icon(n_, 236 * S, y - 16 * S, a * p, act, t, R)
        rp = env(t, A["thats"] + 0.5, A["thats"] + 0.9, s[7] - 0.2, s[7] + 0.2)
        if rp > 0:
            m, base, adv, pad = T.mask("Regression: average the neighbours' values instead of voting", "semi", int(29 * S))
            L.add(m, 540 * S - adv / 2 - pad, 1380 * S - base, DIM8, alpha=rp, shadow=0.6)
        if s[6] < t < s[7]:
            fx["captions"] = True

    def step_icon(self, n, x, y, a, act, t, R):
        S = self.S
        i = a * act
        if n == 0:     # ring + radius
            R.circs.append((x, y, 20 * S, 1.3 * S, *GO, 1.1 * i, 5 * S, 0.4, 0))
            R.segs.append((x, y, x + 14 * S, y - 14 * S, 1.3 * S, *GO, *WH, 1.1 * i, 4 * S, 0.3, 0, 0, 0))
            R.orbs.append((x, y, 3.5 * S, *GO, 1.4 * i, 0, 0.8, 0))
        elif n == 1:   # query + 3 neighbours
            R.orbs.append((x, y, 4 * S, *GO, 1.4 * i, 0, 0.8, 0))
            for k, (dx, dy) in enumerate(((-16, -12), (17, -8), (2, 17))):
                c = CY if k < 1 else OR
                R.segs.append((x, y, x + dx * S, y + dy * S, 0.9 * S, *GO, *c, 0.9 * i, 3 * S, 0.3, 0, 0, 0))
                R.orbs.append((x + dx * S, y + dy * S, 4.5 * S, *c, 1.3 * i, 0, 0.8, 0.5))
        elif n == 2:   # tally dots
            for k in range(3):
                c = CY if k < self.sets.q2_cyan else OR
                R.orbs.append((x - 18 * S + 18 * k * S, y, 6 * S, *c, 1.4 * i, 0, 0.9, 0.6))
        else:          # prediction orb
            c = CY if self.sets.q2_cyan >= 2 else OR
            R.orbs.append((x, y, 13 * S, *c, 1.4 * i, 0, 1.4, 0.9))

    # scene 8 -----------------------------------------------------------
    def ov_scene8(self, t, cam, st, R, L, fx):
        A, s, S = self.A, self.s, self.S
        if t < s[7] + 0.2:
            return
        fx["captions"] = False
        out = 1 - smooth(lin(t, self.T_END - 1.25, self.T_END - 0.45))
        t1 = A["follow"] + 0.05
        fx["scrim_mid"] = max(fx["scrim_mid"], 0.45 * smooth(lin(t, t1 - 0.3, t1 + 0.4)) * out)
        if t > t1:
            g = self.grad_rgb
            T.draw_line(L, [("DATA", W8), ("SCIENCE", W8)], "black", 98 * S, 540 * S, 790 * S, t - t1, S, tracking=0.04,
                        alpha=out, glow=VI, glow_amt=0.35, stagger=0.1)
            items, width = T.layout([("VISUALIZED", W8)], "black", 98 * S, 0.04)
            m, xo, rgb, base, adv = items[0]
            p = ease_out(clamp((t - t1 - 0.22) / 0.45))
            if p > 0:
                h, w = m.shape
                L.add(m, 540 * S - width / 2 + xo, 898 * S - base + (1 - p) * 26 * S, g(w, h), alpha=out * p,
                      glow=VI * 0.6 + CY * 0.4, glow_amt=0.45, blur=(1 - p) * 6 * S)
            # divider
            dp = ease_io(lin(t, t1 + 0.35, t1 + 0.9))
            if dp > 0:
                R.segs.append((540 * S - 150 * S * dp, 958 * S, 540 * S + 150 * S * dp, 958 * S, 1.2 * S, *CY, *OR,
                               1.0 * out, 6 * S, 0.4, 0, 0, 0))
        t2 = A["curious"] - 0.05
        if t > t2:
            T.draw_line(L, [("Curious", G8), ("Data", G8), ("Scientist", G8)], "bold", 60 * S, 540 * S, 1048 * S,
                        t - t2, S, alpha=out, glow=GO, glow_amt=0.3, stagger=0.1)
        t3 = A["follow"] + 1.62
        if t > t3:
            T.draw_line(L, [("Follow", W8), ("to", W8), ("see", W8), ("algorithms", W8), ("come", W8), ("alive.", W8)],
                        "semi", 46 * S, 540 * S, 1152 * S, t - t3, S, alpha=out * 0.95, stagger=0.06)
            # 'Follow' underline accent
            p = ease_io(lin(t, t3 + 0.4, t3 + 0.8))
            if p > 0:
                items, width = T.layout([("Follow", W8), ("to", W8), ("see", W8), ("algorithms", W8), ("come", W8),
                                         ("alive.", W8)], "semi", 46 * S)
                x0 = 540 * S - width / 2
                fw = items[0][4]
                R.segs.append((x0, 1170 * S, x0 + fw * p, 1170 * S, 1.3 * S, *GO, *GO, 1.2 * out, 6 * S, 0.5, 0, 0, 0))

    def grad_rgb(self, w, h):
        x = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
        c1 = np.array(RGB8["cyan"], np.float32)
        c2 = np.array((170, 140, 255), np.float32)
        c3 = np.array(RGB8["orange"], np.float32)
        g = np.where(x < 0.5, c1 + (c2 - c1) * (x / 0.5), c2 + (c3 - c2) * ((x - 0.5) / 0.5))
        return np.broadcast_to(g, (h, w, 3))

    # ------------------------------------------------------- LDR effects
    def ldr_fx(self, img, fx):
        S = self.S
        H, W = self.H, self.W
        need = fx["desat"] > 0 or fx["flash"] > 0 or fx["scrim_top"] > 0 or fx["scrim_bot"] > 0 or fx["scrim_mid"] > 0 \
            or fx.get("scrim_band", 0) > 0
        if not need:
            return img
        f = img.astype(np.float32)
        if not hasattr(self, "_scrim_t"):
            y = np.arange(H, dtype=np.float32) / S
            self._scrim_t = np.clip(1 - (y - 160) / 520, 0, 1)[:, None, None] ** 1.3
            self._scrim_b = np.clip((y - 1300) / 300, 0, 1)[:, None, None] ** 1.2
            yy = (y - 980) / 420
            self._scrim_m = np.exp(-yy * yy)[:, None, None]
            self._scrim_band = (np.clip((y - 930) / 70, 0, 1) * np.clip((1480 - y) / 80, 0, 1))[:, None, None]
        if fx.get("scrim_band", 0) > 0:
            f *= 1 - fx["scrim_band"] * self._scrim_band
        if fx["desat"] > 0:
            g = f.mean(axis=2, keepdims=True)
            f = f + (g - f) * fx["desat"]
        if fx["scrim_top"] > 0:
            if not hasattr(self, "_scrim_t"):
                y = np.arange(H, dtype=np.float32) / S
                self._scrim_t = np.clip(1 - (y - 160) / 520, 0, 1)[:, None, None] ** 1.3
                self._scrim_b = np.clip((y - 1300) / 300, 0, 1)[:, None, None] ** 1.2
                yy = (y - 980) / 420
                self._scrim_m = np.exp(-yy * yy)[:, None, None]
            f *= 1 - fx["scrim_top"] * self._scrim_t
        if fx["scrim_bot"] > 0:
            if not hasattr(self, "_scrim_b"):
                self.ldr_fx(np.zeros((H, W, 3), np.uint8), dict(desat=0, flash=0, scrim_top=0.01, scrim_bot=0, scrim_mid=0))
            f *= 1 - fx["scrim_bot"] * self._scrim_b
        if fx["scrim_mid"] > 0:
            if not hasattr(self, "_scrim_m"):
                self.ldr_fx(np.zeros((H, W, 3), np.uint8), dict(desat=0, flash=0, scrim_top=0.01, scrim_bot=0, scrim_mid=0))
            f *= 1 - fx["scrim_mid"] * self._scrim_m
        if fx["flash"] > 0:
            f = f + (255 - f) * fx["flash"]
        return np.clip(f, 0, 255).astype(np.uint8)

    # ----------------------------------------------------------- captions
    def captions(self, t, L):
        S = self.S
        s = self.s
        if t < s[1] - 0.3 or t > s[7] - 0.1:
            return
        cur = None
        for c in self.tl.captions:
            if c["start"] <= t < c["end"]:
                cur = c
        if cur is None:
            return
        fade = min(1.0, (t - cur["start"]) / 0.12, (cur["end"] - t) / 0.12)
        words = []
        scales = []
        for w in cur["words"]:
            key = w["w"].lower().strip(".,!?")
            if key.startswith("cyan"):
                rgb = RGB8["cyan"]
            elif key.startswith("orange"):
                rgb = RGB8["orange"]
            elif key in ("golden",):
                rgb = G8
            elif key in ("k", "k-nearest", "neighbors"):
                rgb = G8
            else:
                rgb = W8
            active = w["start"] - 0.03 <= t
            if not active:
                rgb = tuple(int(v * 0.62) for v in rgb)
            pop = pulse(t, w["start"] - 0.03, 0.25)
            scales.append(1.0 + 0.07 * pop)
            words.append((w["w"], rgb))
        T.draw_line(L, words, "bold", 50 * S, 540 * S, 1452 * S, 10.0, S, alpha=fade, shadow=0.85, word_scale=scales)
