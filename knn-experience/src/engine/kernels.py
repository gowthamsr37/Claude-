"""Compiled drawing kernels (Numba). All drawing is additive light in a
linear HDR float32 buffer (H, W, 3); pixel (x, y) has its centre at
(x + 0.5, y + 0.5).
"""
import math

import numpy as np
from numba import njit


@njit(cache=True, fastmath=True)
def _clamp(x, a, b):
    return a if x < a else (b if x > b else x)


# ------------------------------------------------------------------ orbs
# ORB rows: x, y, r, R, G, B, intensity, defocus, glow, specular
@njit(cache=True, fastmath=True)
def orbs(buf, P):
    H = buf.shape[0]
    W = buf.shape[1]
    for i in range(P.shape[0]):
        cx = P[i, 0]; cy = P[i, 1]; r = P[i, 2]
        cr = P[i, 3]; cg = P[i, 4]; cb = P[i, 5]
        inten = P[i, 6]; b = P[i, 7]; g = P[i, 8]; sp = P[i, 9]
        if inten < 1e-4 or r <= 0.0:
            continue
        if r < 1.6:
            # tiny: soft gaussian dot (+ faint halo)
            sig = max(0.75, r * 0.85) + 0.5 * b
            amp = inten * min(1.6, (r * r) / (sig * sig) * 1.2 + 0.25)
            hs = sig * 3.2
            ext = sig * 3.5 + (hs * 2.5 if g > 0 else 0.0)
            x0 = max(0, int(cx - ext)); x1 = min(W - 1, int(cx + ext) + 1)
            y0 = max(0, int(cy - ext)); y1 = min(H - 1, int(cy + ext) + 1)
            for py in range(y0, y1 + 1):
                dy = py + 0.5 - cy
                for px in range(x0, x1 + 1):
                    dx = px + 0.5 - cx
                    d2 = dx * dx + dy * dy
                    v = amp * math.exp(-d2 / (2 * sig * sig))
                    if g > 0:
                        v += inten * g * 0.12 * math.exp(-d2 / (hs * hs))
                    buf[py, px, 0] += cr * v
                    buf[py, px, 1] += cg * v
                    buf[py, px, 2] += cb * v
            continue
        ra = r + b
        f = _clamp((b / r - 0.25) / 1.2, 0.0, 1.0)      # bokeh amount
        aa = 0.8 + b
        e = inten * (r / ra) * (r / ra)
        hr1 = 1.55 * ra
        hr2 = 3.4 * ra
        ext = ra + aa + 1.0
        if g > 0:
            ext = max(ext, hr2 * 2.0)
        x0 = max(0, int(cx - ext)); x1 = min(W - 1, int(cx + ext) + 1)
        y0 = max(0, int(cy - ext)); y1 = min(H - 1, int(cy + ext) + 1)
        sx = -0.36 * r; sy = -0.40 * r
        ss2 = 2.0 * (0.16 * r) ** 2
        cs2 = 2.0 * (0.27 * r) ** 2
        core2 = 0.20 * ra * ra
        for py in range(y0, y1 + 1):
            dy = py + 0.5 - cy
            for px in range(x0, x1 + 1):
                dx = px + 0.5 - cx
                d2 = dx * dx + dy * dy
                vc = 0.0
                vw = 0.0
                if g > 0:
                    wn = 1.0 - d2 / (ext * ext)
                    if wn > 0:
                        vc += g * wn * wn * (0.30 * math.exp(-d2 / (hr1 * hr1)) + 0.085 * math.exp(-d2 / (hr2 * hr2)))
                d = math.sqrt(d2)
                if d < ra + aa:
                    cov = _clamp((ra - d) / aa + 0.5, 0.0, 1.0)
                    q = min(1.0, d / ra)
                    q2 = q * q
                    glass = 0.15 + 1.0 * q2 * q2 + 0.9 * math.exp(-d2 / core2)
                    bok = 0.55 + 0.35 * q2 * q2
                    body = glass * (1.0 - f) + bok * f
                    ux = dx - 0.26 * r; uy = dy - 0.33 * r
                    caus = 0.32 * math.exp(-(ux * ux + uy * uy) / cs2) * (1.0 - f)
                    vc += cov * (body + caus)
                    if sp > 0:
                        wx = dx - sx; wy = dy - sy
                        vw += cov * sp * math.exp(-(wx * wx + wy * wy) / ss2) * (1.0 - f)
                buf[py, px, 0] += e * (cr * vc + vw)
                buf[py, px, 1] += e * (cg * vc + vw)
                buf[py, px, 2] += e * (cb * vc + vw)


# ------------------------------------------------------- hero sphere
# The golden query sphere: richer glass, swirling energy inside, and a
# colour sweep (colour A -> colour B across a moving front).
@njit(cache=True, fastmath=True)
def hero(buf, cx, cy, r, ca, cb_, sweep, sdx, sdy, inten, glow, t, crack):
    H = buf.shape[0]
    W = buf.shape[1]
    ext = r * 13.0
    x0 = max(0, int(cx - ext)); x1 = min(W - 1, int(cx + ext) + 1)
    y0 = max(0, int(cy - ext)); y1 = min(H - 1, int(cy + ext) + 1)
    e2 = ext * ext
    for py in range(y0, y1 + 1):
        dy = py + 0.5 - cy
        for px in range(x0, x1 + 1):
            dx = px + 0.5 - cx
            d2 = dx * dx + dy * dy
            if d2 >= e2:
                continue
            win = (1.0 - d2 / e2) ** 2
            d = math.sqrt(d2)
            # sweep position in [-1.3, 1.3] across the sphere along (sdx, sdy)
            proj = (dx * sdx + dy * sdy) / r
            m = _clamp((sweep * 2.6 - 1.3 - proj) / 0.35 + 0.5, 0.0, 1.0)
            c0 = ca[0] + (cb_[0] - ca[0]) * m
            c1 = ca[1] + (cb_[1] - ca[1]) * m
            c2 = ca[2] + (cb_[2] - ca[2]) * m
            v = glow * win * (0.42 * math.exp(-d2 / (2.2 * r * r)) + 0.16 * math.exp(-d2 / (9.0 * r * r))
                              + 0.05 * math.exp(-d2 / (30.0 * r * r)))
            w = 0.0
            if d < r + 1.0:
                cov = _clamp(r - d + 0.5, 0.0, 1.0)
                q = d / r
                q2 = q * q
                ang = math.atan2(dy, dx)
                swirl = 0.5 + 0.5 * math.sin(3.0 * ang + 6.0 * q - 2.2 * t) * math.sin(2.0 * ang - 4.0 * q + 1.3 * t)
                energy = 0.55 + 0.45 * swirl * (1 - q2)
                glass = 0.25 + 1.25 * q2 * q2 + 1.6 * math.exp(-d2 / (0.16 * r * r)) + 0.55 * energy
                v += cov * glass
                wx = dx + 0.36 * r; wy = dy + 0.40 * r
                w += cov * 1.4 * math.exp(-(wx * wx + wy * wy) / (2 * (0.15 * r) ** 2))
                # sweep front glows white
                fr = math.exp(-((sweep * 2.6 - 1.3 - proj) / 0.12) ** 2) * (1.0 if 0.0 < sweep < 1.0 else 0.0)
                w += cov * 1.8 * fr
                if crack > 0:
                    cr = math.sin(7.0 * ang + 3.0) * math.sin(5.0 * ang - 1.0 + 4 * q)
                    w += cov * crack * 3.0 * math.exp(-((cr - 0.8) / 0.08) ** 2) * q
            buf[py, px, 0] += inten * (c0 * v + w)
            buf[py, px, 1] += inten * (c1 * v + w)
            buf[py, px, 2] += inten * (c2 * v + w)


# --------------------------------------------------------- segments
# SEG rows: ax, ay, bx, by, halfwidth, r0, g0, b0, r1, g1, b1,
#           intensity, glow_width, glow_intensity, dash, gap, phase
@njit(cache=True, fastmath=True)
def segments(buf, S):
    H = buf.shape[0]
    W = buf.shape[1]
    for i in range(S.shape[0]):
        ax = S[i, 0]; ay = S[i, 1]; bx = S[i, 2]; by = S[i, 3]
        hw = S[i, 4]; inten = S[i, 11]; gw = S[i, 12]; gi = S[i, 13]
        dash = S[i, 14]; gap = S[i, 15]; ph = S[i, 16]
        if inten < 1e-4:
            continue
        vx = bx - ax; vy = by - ay
        L2 = vx * vx + vy * vy
        if L2 < 1e-6:
            continue
        L = math.sqrt(L2)
        ext = hw + 1.5 + (3.0 * gw if gi > 0 else 0.0)
        x0 = max(0, int(min(ax, bx) - ext)); x1 = min(W - 1, int(max(ax, bx) + ext) + 1)
        y0 = max(0, int(min(ay, by) - ext)); y1 = min(H - 1, int(max(ay, by) + ext) + 1)
        nx = -vy / L; ny = vx / L
        for py in range(y0, y1 + 1):
            pyc = py + 0.5
            for px in range(x0, x1 + 1):
                pxc = px + 0.5
                wx = pxc - ax; wy = pyc - ay
                # quick reject by perpendicular distance
                pd = abs(wx * nx + wy * ny)
                if pd > ext:
                    continue
                t = (wx * vx + wy * vy) / L2
                t = _clamp(t, 0.0, 1.0)
                qx = ax + t * vx - pxc; qy = ay + t * vy - pyc
                d = math.sqrt(qx * qx + qy * qy)
                core = _clamp(hw + 0.5 - d, 0.0, 1.0)
                if dash > 0 and core > 0:
                    s = t * L + ph
                    per = dash + gap
                    mm = s - per * math.floor(s / per)
                    if mm > dash:
                        core = 0.0
                v = core
                if gi > 0:
                    v += gi * math.exp(-(d * d) / (gw * gw))
                if v <= 0:
                    continue
                c0 = S[i, 5] + (S[i, 8] - S[i, 5]) * t
                c1 = S[i, 6] + (S[i, 9] - S[i, 6]) * t
                c2 = S[i, 7] + (S[i, 10] - S[i, 7]) * t
                buf[py, px, 0] += inten * c0 * v
                buf[py, px, 1] += inten * c1 * v
                buf[py, px, 2] += inten * c2 * v


# ------------------------------------------------------ screen rings
# CIRC rows: cx, cy, radius, halfwidth, R, G, B, intensity, glow_w, glow_i, fill
@njit(cache=True, fastmath=True)
def circles(buf, C):
    H = buf.shape[0]
    W = buf.shape[1]
    for i in range(C.shape[0]):
        cx = C[i, 0]; cy = C[i, 1]; rad = C[i, 2]; hw = C[i, 3]
        inten = C[i, 7]; gw = C[i, 8]; gi = C[i, 9]; fill = C[i, 10]
        if inten < 1e-4:
            continue
        ext = rad + hw + 2 + 3 * gw
        x0 = max(0, int(cx - ext)); x1 = min(W - 1, int(cx + ext) + 1)
        y0 = max(0, int(cy - ext)); y1 = min(H - 1, int(cy + ext) + 1)
        for py in range(y0, y1 + 1):
            dy = py + 0.5 - cy
            for px in range(x0, x1 + 1):
                dx = px + 0.5 - cx
                d = math.sqrt(dx * dx + dy * dy)
                e = abs(d - rad)
                v = _clamp(hw + 0.5 - e, 0.0, 1.0)
                if gi > 0:
                    v += gi * math.exp(-(e * e) / (gw * gw))
                if fill > 0 and d < rad:
                    v += fill * _clamp(rad - d, 0.0, 1.0)
                buf[py, px, 0] += inten * C[i, 4] * v
                buf[py, px, 1] += inten * C[i, 5] * v
                buf[py, px, 2] += inten * C[i, 6] * v


# --------------------------------------------------- plane (z = 0)
@njit(cache=True, fastmath=True)
def plane_uv(U, V, cam):
    """Ray-cast every pixel onto the feature plane z=0 -> world (U, V).
    cam: [Cx,Cy,Cz, rx,ry,rz, ux,uy,uz, fx,fy,fz, F, ox, oy]. NaN = miss."""
    H = U.shape[0]
    W = U.shape[1]
    Cx = cam[0]; Cy = cam[1]; Cz = cam[2]
    rx = cam[3]; ry = cam[4]; rz = cam[5]
    ux = cam[6]; uy = cam[7]; uz = cam[8]
    fx = cam[9]; fy = cam[10]; fz = cam[11]
    F = cam[12]; ox = cam[13]; oy = cam[14]
    for py in range(H):
        sy = py + 0.5 - oy
        for px in range(W):
            sx = px + 0.5 - ox
            dx = fx * F + rx * sx - ux * sy
            dy = fy * F + ry * sx - uy * sy
            dz = fz * F + rz * sx - uz * sy
            if dz > -1e-7:
                U[py, px] = np.nan
                V[py, px] = np.nan
                continue
            t = -Cz / dz
            U[py, px] = Cx + t * dx
            V[py, px] = Cy + t * dy


@njit(cache=True, fastmath=True)
def plane_fx(buf, U, V, cam, grid, rings, pools, waves):
    """Grid, rings, light pools and grid light-waves on the plane.

    grid: [spacing, halfwidth_px, R,G,B, intensity, fade_r, fog_d, minor_i, cx, cy]
    rings rows: [cx, cy, radius, halfwidth_px, R,G,B, intensity, glow_px, glow_i, fill_i, fill_pow]
    pools rows: [cx, cy, sigma, R,G,B, intensity]
    waves rows: [cx, cy, radius, width, boost, R,G,B]
    """
    H = buf.shape[0]
    W = buf.shape[1]
    Cx = cam[0]; Cy = cam[1]; Cz = cam[2]
    sp = grid[0]; ghw = grid[1]; gR = grid[2]; gG = grid[3]; gB = grid[4]
    gI = grid[5]; fade_r = grid[6]; fog_d = grid[7]; minor_i = grid[8]
    gcx = grid[9]; gcy = grid[10]
    nr = rings.shape[0]; npl = pools.shape[0]; nw = waves.shape[0]
    for py in range(H):
        py2 = py + 1 if py + 1 < H else py - 1
        for px in range(W):
            X = U[py, px]
            if X != X:
                continue
            Y = V[py, px]
            px2 = px + 1 if px + 1 < W else px - 1
            X2 = U[py, px2]; Y2 = V[py, px2]
            X3 = U[py2, px]; Y3 = V[py2, px]
            if X2 != X2 or X3 != X3:
                continue
            gUx = X2 - X; gUy = X3 - X
            gVx = Y2 - Y; gVy = Y3 - Y
            gu = math.sqrt(gUx * gUx + gUy * gUy) + 1e-9
            gv = math.sqrt(gVx * gVx + gVy * gVy) + 1e-9
            upp = math.sqrt(0.5 * (gu * gu + gv * gv))
            dist = math.sqrt((X - Cx) ** 2 + (Y - Cy) ** 2 + Cz * Cz)
            fog = math.exp(-dist / fog_d) if fog_d > 0 else 1.0
            r0 = 0.0; g0 = 0.0; b0 = 0.0
            if gI > 0:
                rr = math.sqrt((X - gcx) ** 2 + (Y - gcy) ** 2)
                fade = _clamp((fade_r - rr) / (0.45 * fade_r), 0.0, 1.0)
                if fade > 0:
                    fu = X / sp
                    fv = Y / sp
                    du = abs(fu - math.floor(fu + 0.5)) * sp / gu
                    dv = abs(fv - math.floor(fv + 0.5)) * sp / gv
                    mu = _clamp((sp / gu - 3.0) / 9.0, 0.0, 1.0)
                    mv = _clamp((sp / gv - 3.0) / 9.0, 0.0, 1.0)
                    lu = (_clamp(ghw + 0.5 - du, 0.0, 1.0) + 0.22 * math.exp(-du * du / 9.0)) * mu
                    lv = (_clamp(ghw + 0.5 - dv, 0.0, 1.0) + 0.22 * math.exp(-dv * dv / 9.0)) * mv
                    line = max(lu, lv)
                    if minor_i > 0:
                        sp2 = sp * 0.2
                        fu2 = X / sp2; fv2 = Y / sp2
                        du2 = abs(fu2 - math.floor(fu2 + 0.5)) * sp2 / gu
                        dv2 = abs(fv2 - math.floor(fv2 + 0.5)) * sp2 / gv
                        mu2 = _clamp((sp2 / gu - 4.0) / 10.0, 0.0, 1.0)
                        mv2 = _clamp((sp2 / gv - 4.0) / 10.0, 0.0, 1.0)
                        l2 = max(_clamp(1.0 - du2, 0.0, 1.0) * mu2, _clamp(1.0 - dv2, 0.0, 1.0) * mv2)
                        line = max(line, minor_i * l2)
                    wr = 0.0; wg = 0.0; wb = 0.0
                    for k in range(nw):
                        dd = math.sqrt((X - waves[k, 0]) ** 2 + (Y - waves[k, 1]) ** 2) - waves[k, 2]
                        a = waves[k, 4] * math.exp(-(dd * dd) / (waves[k, 3] ** 2))
                        if dd < 0:
                            a += waves[k, 4] * 0.18 * math.exp(dd / (waves[k, 3] * 4))
                        wr += a * waves[k, 5]; wg += a * waves[k, 6]; wb += a * waves[k, 7]
                    v = gI * line * fade * fog
                    r0 += v * (gR + wr); g0 += v * (gG + wg); b0 += v * (gB + wb)
            for k in range(nr):
                ddx = X - rings[k, 0]; ddy = Y - rings[k, 1]
                d = math.sqrt(ddx * ddx + ddy * ddy)
                rad = rings[k, 2]
                e = abs(d - rad) / upp
                v = _clamp(rings[k, 3] + 0.5 - e, 0.0, 1.0)
                if rings[k, 9] > 0:
                    v += rings[k, 9] * math.exp(-(e * e) / (rings[k, 8] ** 2))
                if rings[k, 10] > 0 and d < rad and rad > 0:
                    v += rings[k, 10] * (d / rad) ** rings[k, 11]
                v *= rings[k, 7] * (0.35 + 0.65 * fog)
                r0 += v * rings[k, 4]; g0 += v * rings[k, 5]; b0 += v * rings[k, 6]
            for k in range(npl):
                ddx = X - pools[k, 0]; ddy = Y - pools[k, 1]
                v = pools[k, 6] * math.exp(-(ddx * ddx + ddy * ddy) / (2 * pools[k, 2] ** 2))
                r0 += v * pools[k, 3]; g0 += v * pools[k, 4]; b0 += v * pools[k, 5]
            buf[py, px, 0] += r0
            buf[py, px, 1] += g0
            buf[py, px, 2] += b0


# multiplicative dark discs behind orbs (contrast on bright maps)
# rows: x, y, radius, strength
@njit(cache=True, fastmath=True)
def darken(buf, P):
    H = buf.shape[0]
    W = buf.shape[1]
    for i in range(P.shape[0]):
        cx = P[i, 0]; cy = P[i, 1]; r = P[i, 2]; a = P[i, 3]
        if a <= 0:
            continue
        ext = r * 1.8 + 2
        x0 = max(0, int(cx - ext)); x1 = min(W - 1, int(cx + ext) + 1)
        y0 = max(0, int(cy - ext)); y1 = min(H - 1, int(cy + ext) + 1)
        for py in range(y0, y1 + 1):
            dy = py + 0.5 - cy
            for px in range(x0, x1 + 1):
                dx = px + 0.5 - cx
                d = math.sqrt(dx * dx + dy * dy)
                m = a * _clamp((r * 1.65 - d) / (0.5 * r + 1.0), 0.0, 1.0)
                buf[py, px, 0] *= 1 - m
                buf[py, px, 1] *= 1 - m
                buf[py, px, 2] *= 1 - m


# ------------------------------------------------- classification map
@njit(cache=True, fastmath=True)
def mapshade(buf, U, V, fA, fB, bA, bB, mix, alpha, cyan, orange, edge, vor, reveal_r, reveal_w, t,
             upp, bright, front_i):
    """Colour the plane by KNN vote fractions (already sampled to screen).

    fA/fB: cyan vote fraction for the two K values being blended.
    bA/bB: blurred majority fields (for the glowing boundary).
    vor:   Voronoi edge distance field (d2 - d1) in world units, or empty.
    reveal_r: radius of the liquid reveal front (world units), <0 = all.
    """
    H = buf.shape[0]
    W = buf.shape[1]
    hasv = vor.shape[0] > 1
    for py in range(H):
        for px in range(W):
            X = U[py, px]
            if X != X:
                continue
            Y = V[py, px]
            a = alpha
            front = 0.0
            if reveal_r >= 0:
                rr = math.sqrt(X * X + Y * Y) + 0.55 * math.sin(1.3 * X + 0.7) * math.cos(1.1 * Y - 0.4) \
                    + 0.3 * math.sin(2.7 * Y + 1.9 * X)
                s = (reveal_r - rr) / reveal_w
                a *= _clamp(s, 0.0, 1.0)
                front = math.exp(-((s - 0.5) * 2.2) ** 2) * (1.0 if s > -0.6 else 0.0)
            if a <= 0 and front <= 0:
                continue
            f = fA[py, px] * (1 - mix) + fB[py, px] * mix
            b = bA[py, px] * (1 - mix) + bB[py, px] * mix
            m = _clamp((f - 0.5) * 28.0 + 0.5, 0.0, 1.0)     # cyan weight (AA edge)
            conf = abs(2 * f - 1)
            lvl = (0.42 + 0.58 * math.sqrt(conf)) * bright
            # slow liquid shimmer inside regions (does not move boundaries)
            sh = 0.88 + 0.12 * math.sin(2.1 * X + 1.7 * Y + 1.3 * t) * math.sin(1.3 * X - 2.3 * Y - 0.9 * t)
            lvl *= sh
            cr = orange[0] + (cyan[0] - orange[0]) * m
            cg = orange[1] + (cyan[1] - orange[1]) * m
            cb = orange[2] + (cyan[2] - orange[2]) * m
            bd = 4.0 * b * (1.0 - b)
            bd = bd * bd
            e = edge * bd
            vv = 0.0
            if hasv:
                ev = vor[py, px] / (2.0 * upp)
                vv = 0.55 * math.exp(-ev * ev / 1.2)
            buf[py, px, 0] = buf[py, px, 0] * (1 - 0.82 * a) + a * (cr * lvl + e * 1.0 + vv * 0.85) + front * 0.9 * front_i
            buf[py, px, 1] = buf[py, px, 1] * (1 - 0.82 * a) + a * (cg * lvl + e * 0.95 + vv * 0.8) + front * 0.8 * front_i
            buf[py, px, 2] = buf[py, px, 2] * (1 - 0.82 * a) + a * (cb * lvl + e * 1.1 + vv * 1.0) + front * 1.25 * front_i


# ---------------------------------------------------------- output
@njit(cache=True, fastmath=True)
def tonemap(buf, out, exposure, lut, vig, grain, gamt):
    """ACES filmic tone map + sRGB (LUT) + vignette + film grain -> uint8."""
    H = buf.shape[0]
    W = buf.shape[1]
    n = lut.shape[0] - 1
    gh = grain.shape[0]; gw = grain.shape[1]
    for py in range(H):
        vy = vig[py, 0] if vig.shape[1] == 1 else 0.0
        for px in range(W):
            vv = vig[py, px] if vig.shape[1] > 1 else vy
            gr = grain[py % gh, px % gw] * gamt
            for c in range(3):
                x = buf[py, px, c] * exposure * vv
                if x < 0:
                    x = 0.0
                y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
                if y > 1.0:
                    y = 1.0
                s = lut[int(y * n)] + gr
                if s < 0:
                    s = 0.0
                if s > 255.0:
                    s = 255.0
                out[py, px, c] = np.uint8(s + 0.5)


def warmup():
    """Compile every kernel once (before worker processes fork)."""
    b = np.zeros((8, 8, 3), np.float32)
    orbs(b, np.array([[4, 4, 2, 1, 1, 1, 1, 0, 1, 1], [4, 4, 1, 1, 1, 1, 1, 0, 1, 0]], np.float32))
    hero(b, 4.0, 4.0, 2.0, np.ones(3, np.float32), np.ones(3, np.float32), 0.5, 0.0, 1.0, 1.0, 1.0, 0.0, 0.0)
    segments(b, np.ones((1, 17), np.float32))
    circles(b, np.ones((1, 11), np.float32))
    U = np.zeros((8, 8), np.float32); V = np.zeros((8, 8), np.float32)
    cam = np.array([0, 0, 10, 1, 0, 0, 0, 1, 0, 0, 0, -1, 10, 4, 4], np.float64)
    plane_uv(U, V, cam)
    plane_fx(b, U, V, cam, np.ones(11, np.float64), np.ones((1, 12), np.float64), np.ones((1, 7), np.float64),
             np.ones((1, 8), np.float64))
    darken(b, np.ones((1, 4), np.float32))
    z = np.zeros((8, 8), np.float32)
    mapshade(b, U, V, z, z, z, z, 0.5, 1.0, np.ones(3, np.float32), np.ones(3, np.float32), 1.0,
             np.zeros((8, 8), np.float32), 1.0, 1.0, 0.0, 0.01, 1.0, 0.5)
    out = np.zeros((8, 8, 3), np.uint8)
    tonemap(b, out, 1.0, np.linspace(0, 255, 4096).astype(np.float32), np.ones((8, 1), np.float32),
            np.zeros((4, 4), np.float32), 1.0)
