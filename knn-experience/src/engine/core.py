"""Camera, colour, easing and post-processing (bloom, tone map, grain)."""
import math

import cv2
import numpy as np

from . import kernels as K

# ----------------------------------------------------------- palette
def srgb_to_lin(h):
    h = h.lstrip("#")
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


HEX = {
    "cyan": "#1EE6FF", "orange": "#FF8A1F", "gold": "#FFC94A", "violet": "#9070FF",
    "white": "#F4F6FF", "grid": "#5D50FF", "magenta": "#FF4FD8",
}
LIN = {k: srgb_to_lin(v) for k, v in HEX.items()}
RGB8 = {k: tuple(int(v.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) for k, v in HEX.items()}


def mixc(a, b, t):
    return a + (b - a) * t


# ----------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return a if x < a else (b if x > b else x)


def lin(t, a, b):
    """0 before a, 1 after b, linear between."""
    if b <= a:
        return 1.0 if t >= b else 0.0
    return clamp((t - a) / (b - a))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def ease_io(x):           # cubic in-out
    x = clamp(x)
    return 4 * x * x * x if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def ease_out(x, p=3):
    x = clamp(x)
    return 1 - (1 - x) ** p


def ease_in(x, p=3):
    x = clamp(x)
    return x ** p


def ease_q(x):            # quint in-out (cinematic)
    x = clamp(x)
    return 16 * x ** 5 if x < 0.5 else 1 - (-2 * x + 2) ** 5 / 2


def back_out(x, s=1.7):
    x = clamp(x)
    return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2


def env(t, a, b, c, d):
    """Trapezoid envelope: 0 -> 1 over [a,b], 1 -> 0 over [c,d] (smooth)."""
    return smooth(lin(t, a, b)) * (1 - smooth(lin(t, c, d)))


def pulse(t, t0, width=0.35):
    """Sharp attack, smooth decay pulse starting at t0."""
    if t < t0:
        return 0.0
    x = (t - t0) / width
    return math.exp(-x * x * 1.0) * min(1.0, (t - t0) / 0.04)


# ----------------------------------------------------------- camera
class Camera:
    """Orbit camera. scale = pixels per world unit at the target (1080 ref)."""

    def __init__(self, W, H, S, tx=0.0, ty=0.0, tz=0.0, az=-90.0, el=90.0, dist=60.0,
                 scale=120.0, ox=540.0, oy=900.0, roll=0.0):
        self.W, self.H, self.S = W, H, S
        a = math.radians(az)
        e = math.radians(el)
        o = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
        self.T = np.array([tx, ty, tz])
        self.C = self.T + dist * o
        f = -o
        r = np.array([-math.sin(a), math.cos(a), 0.0])
        u = np.cross(r, f)
        if roll:
            cr, sr = math.cos(math.radians(roll)), math.sin(math.radians(roll))
            r, u = r * cr + u * sr, -r * sr + u * cr
        self.f, self.r, self.u = f, r, u
        self.dist = dist
        self.F = scale * S * dist
        self.ox, self.oy = ox * S, oy * S
        self.scale = scale

    def project(self, P):
        """P: (n,3) -> sx, sy, depth, px-per-unit."""
        v = P - self.C[None, :]
        xc = v @ self.r
        yc = v @ self.u
        zc = v @ self.f
        zc_safe = np.where(zc > 1e-3, zc, 1e-3)
        k = self.F / zc_safe
        return self.ox + xc * k, self.oy - yc * k, zc, k

    def project1(self, x, y, z=0.0):
        sx, sy, zc, k = self.project(np.array([[x, y, z]]))
        return float(sx[0]), float(sy[0]), float(zc[0]), float(k[0])

    def array(self):
        return np.array([*self.C, *self.r, *self.u, *self.f, self.F, self.ox, self.oy], np.float64)


CAM_KEYS = ("tx", "ty", "tz", "az", "el", "dist", "scale", "ox", "oy", "roll")


def cam_lerp(a, b, s):
    out = {}
    for k in CAM_KEYS:
        va, vb = a.get(k, CAM_DEFAULT[k]), b.get(k, CAM_DEFAULT[k])
        if k in ("dist", "scale"):
            out[k] = math.exp(math.log(va) + (math.log(vb) - math.log(va)) * s)
        else:
            out[k] = va + (vb - va) * s
    return out


CAM_DEFAULT = dict(tx=0.0, ty=0.0, tz=0.0, az=-90.0, el=90.0, dist=60.0, scale=120.0, ox=540.0, oy=900.0, roll=0.0)


def cam_path(t, keys):
    """keys: list of (time, dict, easing). Holds at the ends."""
    if t <= keys[0][0]:
        return {**CAM_DEFAULT, **keys[0][1]}
    for (t0, a, _), (t1, b, ez) in zip(keys, keys[1:]):
        if t <= t1:
            s = (t - t0) / (t1 - t0) if t1 > t0 else 1.0
            return cam_lerp({**CAM_DEFAULT, **a}, {**CAM_DEFAULT, **b}, ez(s))
    return {**CAM_DEFAULT, **keys[-1][1]}


# ------------------------------------------------------ post process
class Post:
    def __init__(self, W, H, S):
        self.W, self.H, self.S = W, H, S
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        nx = (xx / W - 0.5) * 2
        ny = (yy / H - 0.5) * 2 * (H / W) * 0.62
        r2 = nx * nx + ny * ny
        self.vig = (1.0 - 0.30 * np.clip(r2 - 0.15, 0, None) ** 1.1).astype(np.float32)
        x = np.linspace(0, 1, 4096)
        s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)
        self.lut = (s * 255.0).astype(np.float32)
        rng = np.random.default_rng(3)
        self.grains = [cv2.GaussianBlur(rng.normal(0, 1, (256, 256)).astype(np.float32), (0, 0), 0.6 * max(S, 0.5))
                       * 1.5 for _ in range(12)]
        for g in self.grains:
            g /= g.std()

    def bloom(self, buf, strength=0.65, threshold=0.75, streak=0.0, streak_col=None):
        H, W = self.H, self.W
        small = cv2.resize(buf, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
        br = np.maximum(small - threshold, 0.0)
        levels = []
        cur = br
        for i in range(6):
            cur = cv2.resize(cur, (max(1, cur.shape[1] // 2), max(1, cur.shape[0] // 2)), interpolation=cv2.INTER_AREA)
            levels.append(cv2.GaussianBlur(cur, (0, 0), 1.6))
        acc = levels[-1]
        weights = [1.0, 0.95, 0.9, 0.85, 0.8, 0.75]
        for i in range(len(levels) - 2, -1, -1):
            acc = cv2.resize(acc, (levels[i].shape[1], levels[i].shape[0]), interpolation=cv2.INTER_LINEAR)
            acc = acc + levels[i] * weights[i]
        acc = cv2.resize(acc, (W, H), interpolation=cv2.INTER_LINEAR)
        buf += acc * (strength * 0.55)
        if streak > 0:
            q = cv2.resize(np.maximum(small - 2.0, 0), (W // 8, H // 8), interpolation=cv2.INTER_AREA)
            q = cv2.GaussianBlur(q, (0, 0), sigmaX=W / 8 * 0.09, sigmaY=0.6)
            q = cv2.resize(q, (W, H), interpolation=cv2.INTER_LINEAR)
            if streak_col is not None:
                q = q.mean(axis=2, keepdims=True) * streak_col[None, None, :]
            buf += q * streak

    def output(self, buf, frame_idx, exposure=1.0, grain=1.6):
        out = np.empty((self.H, self.W, 3), np.uint8)
        K.tonemap(buf, out, exposure, self.lut, self.vig, self.grains[frame_idx % 12], grain)
        return out
