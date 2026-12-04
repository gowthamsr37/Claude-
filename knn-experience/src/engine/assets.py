"""Precomputed assets: nebula background, real KNN classification maps
(cached to build/maps.npz) and the derived point sets used on screen."""
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import data as D  # noqa: E402

BUILD = os.path.join(HERE, "..", "..", "build")
MAP_EXTENT = (-7.6, 7.6, -13.2, 13.2)   # x0, x1, y0, y1 (world units)
MAP_PPU = 150                            # texels per world unit
KS = (1, 3, 7, 15)


def fractal_noise(h, w, seed, octaves=6, persistence=0.55):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    total = 0.0
    for o in range(octaves):
        gh, gw = max(2, h >> (octaves - o)), max(2, w >> (octaves - o))
        g = rng.random((gh, gw)).astype(np.float32)
        out += cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC) * amp
        total += amp
        amp *= persistence
    out /= total
    out = (out - out.min()) / (out.max() - out.min())
    return out


def nebula(W, H):
    """Large colourful nebula texture (linear HDR), 1.7x the frame, low res."""
    w, h = int(W * 1.7 / 4), int(H * 1.7 / 4)
    n1 = fractal_noise(h, w, 11)
    n2 = fractal_noise(h, w, 23)
    n3 = fractal_noise(h, w, 37, octaves=7)
    violet = np.array([0.050, 0.020, 0.140], np.float32)
    teal = np.array([0.004, 0.050, 0.075], np.float32)
    magenta = np.array([0.070, 0.008, 0.055], np.float32)
    a = np.clip((n1 - 0.45) * 2.4, 0, 1) ** 1.6
    b = np.clip((n2 - 0.5) * 2.6, 0, 1) ** 1.8
    c = np.clip((n3 - 0.55) * 3.0, 0, 1) ** 2.0
    img = a[..., None] * violet + b[..., None] * teal + c[..., None] * magenta
    # fine dust lanes
    d = fractal_noise(h, w, 41, octaves=8, persistence=0.7)
    img *= (0.65 + 0.7 * d)[..., None]
    base = np.array([0.0045, 0.0042, 0.0115], np.float32)
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    img += base * (1.25 - 0.5 * yy)
    return img.astype(np.float32)


def compute_maps():
    P, L, _ = D.get()
    x0, x1, y0, y1 = MAP_EXTENT
    nx, ny = int((x1 - x0) * MAP_PPU), int((y1 - y0) * MAP_PPU)
    counts, d1, d2, nn1 = D.grid_maps(P, L, x0, x1, y0, y1, nx, ny, KS)
    os.makedirs(BUILD, exist_ok=True)
    np.savez_compressed(os.path.join(BUILD, "maps.npz"), extent=np.array(MAP_EXTENT),
                        vor=(d2 - d1).astype(np.float16), **{f"k{k}": counts[k] for k in KS})


class Maps:
    def __init__(self):
        path = os.path.join(BUILD, "maps.npz")
        if not os.path.exists(path):
            compute_maps()
        z = np.load(path)
        self.extent = tuple(z["extent"])
        self.frac = {}
        self.blur = {}
        for k in KS:
            c = z[f"k{k}"].astype(np.float32)
            f = c / k
            self.frac[k] = f
            maj = (f > 0.5).astype(np.float32)
            self.blur[k] = cv2.GaussianBlur(maj, (0, 0), 3.2)
        self.vor = z["vor"].astype(np.float32)
        self.ny, self.nx = self.vor.shape

    def coords(self, U, V):
        x0, x1, y0, y1 = self.extent
        mx = ((U - x0) * (self.nx / (x1 - x0)) - 0.5).astype(np.float32)
        my = ((y1 - V) * (self.ny / (y1 - y0)) - 0.5).astype(np.float32)
        mx[np.isnan(mx)] = -10
        my[np.isnan(my)] = -10
        return mx, my

    def sample(self, field, mx, my):
        return cv2.remap(field, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


class Sets:
    """Point sets derived from the dataset with real KNN."""

    def __init__(self):
        from scipy.spatial import cKDTree
        P, L, OUT = D.get()
        self.P, self.L, self.OUT = P, L, OUT
        self.N = len(P)
        self.order = D.neighbours(P, D.QUERY)
        self.dist = D.distances(P, D.QUERY)
        self.rank = np.empty(self.N, int)
        self.rank[self.order] = np.arange(self.N)
        tree = cKDTree(P)
        self.tree = tree
        # lattice of "invisible query points" for scene 6
        xs = np.arange(-7.4, 7.41, 0.3)
        ys = np.arange(-13.0, 13.01, 0.3)
        gx, gy = np.meshgrid(xs, ys)
        Q = np.stack([gx.ravel(), gy.ravel()], 1)
        _, ii = tree.query(Q, k=15)
        self.lattice = Q
        self.lat_pred = {k: ((L[ii[:, :k]] == D.CYAN).sum(1) * 2 > k).astype(int) for k in KS}  # 1 = cyan
        # genuine observations that K=15 overrules (not the marked outliers)
        _, jj = tree.query(P, k=16)
        own_cyan = (L == D.CYAN)
        k15_cyan = (L[jj[:, 1:16]] == D.CYAN).sum(1) * 2 > 15     # neighbours excluding itself
        k15_cyan_incl = (L[jj[:, :15]] == D.CYAN).sum(1) * 2 > 15
        self.missed = np.where((k15_cyan_incl != own_cyan) & (~OUT))[0]
        # map particles for the finale (colour = K=15 prediction)
        rng = np.random.default_rng(5)
        M = np.stack([rng.uniform(-7.4, 7.4, 2600), rng.uniform(-13, 13, 2600)], 1)
        _, kk = tree.query(M, k=15)
        self.mp = M
        self.mp_cyan = ((L[kk] == D.CYAN).sum(1) * 2 > 15)
        # the summary demo query (scene 7): a new point, K = 3
        self.q2 = np.array([2.35, 4.25])
        d2 = D.distances(P, self.q2)
        self.q2_order = np.argsort(d2, kind="stable")
        self.q2_dist = d2
        nb = self.q2_order[:3]
        self.q2_cyan = int((L[nb] == D.CYAN).sum())
