"""The dataset and every KNN calculation shown in the video.

Nothing in the video is drawn by hand: neighbour order, distances, votes
and classification maps all come from the functions in this file.

Feature space: two features already on comparable scales, so plain
Euclidean distance is meaningful without scaling.
"""
import numpy as np

CYAN, ORANGE = 0, 1
NAMES = {CYAN: "cyan", ORANGE: "orange"}

QUERY = np.array([0.0, 0.0])

# The seven closest observations, fixed by the brief.
FIXED = np.array([
    [0.8, 0.6, CYAN],
    [-1.2, 0.0, CYAN],
    [0.0, -1.4, ORANGE],
    [1.6, 0.0, ORANGE],
    [0.0, 1.8, ORANGE],
    [-2.0, 0.0, ORANGE],
    [0.0, -2.2, CYAN],
])

SEED = 20261204
# Every other observation is at least this far from the query (> 2.2).
EXCLUSION = 2.6
# Domain of the generated observations (portrait, to fill a 9:16 frame).
DOMAIN_X = 6.8
DOMAIN_Y = 11.8


def _territory(x, y):
    """Smooth two-arm spiral field: > 0 leans cyan, < 0 leans orange.

    Gives two irregular, interlocking groups that meet near the query.
    """
    r = np.hypot(x, y)
    th = np.arctan2(y, x)
    return np.sin(th - 0.40 * r + 2.3) + 0.30 * np.sin(0.7 * x + 1.3) * np.cos(0.45 * y)


def _density(x, y):
    """Relative point density: clustered blobs, thinner near the query."""
    blobs = [(-3.0, 5.2, 2.2), (2.4, 7.4, 1.9), (-4.4, -1.0, 1.8), (-1.6, -7.2, 2.4),
             (3.8, -4.6, 2.3), (4.6, 2.2, 1.7), (0.6, -10.0, 1.8), (-2.8, 10.0, 1.7),
             (4.2, 9.8, 1.5), (-5.2, -6.0, 1.6), (5.0, -9.4, 1.6)]
    d = 0.32 * np.ones_like(x)
    for bx, by, s in blobs:
        d = d + np.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * s * s))
    r = np.hypot(x, y)
    return d * (0.55 + 0.45 * np.clip((r - EXCLUSION) / 2.5, 0, 1))


def generate():
    """Reproducible dataset: returns (points Nx2, labels N, outlier mask N)."""
    rng = np.random.default_rng(SEED)
    pts = [tuple(p[:2]) for p in FIXED]
    labels = [int(p[2]) for p in FIXED]

    # Dart throwing with a density-dependent minimum spacing.
    tries = 0
    while len(pts) < 330 and tries < 400000:
        tries += 1
        x = rng.uniform(-DOMAIN_X, DOMAIN_X)
        y = rng.uniform(-DOMAIN_Y, DOMAIN_Y)
        if np.hypot(x, y) < EXCLUSION:
            continue
        dens = _density(np.array(x), np.array(y))
        if rng.uniform() > dens / 1.35:
            continue
        spacing = 0.62 / np.sqrt(max(dens, 0.3)) * 0.78
        P = np.array(pts)
        if np.min(np.hypot(P[:, 0] - x, P[:, 1] - y)) < max(spacing, 0.5):
            continue
        t = _territory(np.array(x), np.array(y))
        p_cyan = 1 / (1 + np.exp(-3.4 * t))
        labels.append(CYAN if rng.uniform() < p_cyan else ORANGE)
        pts.append((x, y))

    P = np.array(pts)
    L = np.array(labels)

    # A few unusual observations: points sitting deep inside the other
    # class's territory. They create islands when K is small.
    t_all = _territory(P[:, 0], P[:, 1])
    r_all = np.hypot(P[:, 0], P[:, 1])
    out = np.zeros(len(P), bool)
    cand_c = np.where((t_all > 0.9) & (r_all > 4.0) & (np.abs(P[:, 0]) < 5.6) & (np.abs(P[:, 1]) < 9.6))[0]
    cand_o = np.where((t_all < -0.9) & (r_all > 4.0) & (np.abs(P[:, 0]) < 5.6) & (np.abs(P[:, 1]) < 9.6))[0]
    rng2 = np.random.default_rng(SEED + 1)
    chosen = []
    for cand in (cand_c, cand_o):
        order = rng2.permutation(cand)
        picked = []
        for i in order:
            if all(np.hypot(*(P[i] - P[j])) > 4.0 for j in picked + chosen):
                picked.append(i)
            if len(picked) == 3:
                break
        chosen += picked
    for i in chosen:
        L[i] = ORANGE if t_all[i] > 0 else CYAN
        out[i] = True
    # Make sure the territory labelling did not leave other strays that
    # look like outliers: deep-territory points take the territory class.
    for i in range(len(FIXED), len(P)):
        if out[i]:
            continue
        if t_all[i] > 0.95:
            L[i] = CYAN
        elif t_all[i] < -0.95:
            L[i] = ORANGE
    return P, L, out


# ---------------------------------------------------------------- KNN core

def distances(points, q):
    """Euclidean distance from q to every point: sqrt(dx^2 + dy^2)."""
    d = points - np.asarray(q)[None, :]
    return np.sqrt(d[:, 0] ** 2 + d[:, 1] ** 2)


def neighbours(points, q):
    """Indices of all points sorted by distance to q (stable sort)."""
    return np.argsort(distances(points, q), kind="stable")


def vote(points, labels, q, k):
    """Uniform-weight majority vote of the k nearest neighbours."""
    idx = neighbours(points, q)[:k]
    n_cyan = int(np.sum(labels[idx] == CYAN))
    n_orange = k - n_cyan
    pred = CYAN if n_cyan > n_orange else ORANGE
    return idx, n_cyan, n_orange, pred


def grid_maps(points, labels, x0, x1, y0, y1, nx, ny, ks=(1, 3, 7, 15)):
    """Classify every cell centre of a dense grid with real KNN.

    Returns dict k -> cyan vote count (uint8, ny x nx), and the distances
    to the nearest and second-nearest observation (for Voronoi edges).
    """
    from scipy.spatial import cKDTree
    tree = cKDTree(points)
    xs = x0 + (np.arange(nx) + 0.5) * (x1 - x0) / nx
    ys = y1 - (np.arange(ny) + 0.5) * (y1 - y0) / ny      # row 0 = top (max y)
    kmax = max(ks)
    counts = {k: np.zeros((ny, nx), np.uint8) for k in ks}
    d1 = np.zeros((ny, nx), np.float32)
    d2 = np.zeros((ny, nx), np.float32)
    nn1 = np.zeros((ny, nx), np.int32)
    is_cyan = (labels == CYAN).astype(np.uint8)
    rows = 256
    for r0 in range(0, ny, rows):
        yy = ys[r0:r0 + rows]
        gx, gy = np.meshgrid(xs, yy)
        q = np.stack([gx.ravel(), gy.ravel()], 1)
        dd, ii = tree.query(q, k=kmax, workers=-1)
        lab = is_cyan[ii]
        csum = np.cumsum(lab, axis=1)
        for k in ks:
            counts[k][r0:r0 + rows] = csum[:, k - 1].reshape(gx.shape)
        d1[r0:r0 + rows] = dd[:, 0].reshape(gx.shape)
        d2[r0:r0 + rows] = dd[:, 1].reshape(gx.shape)
        nn1[r0:r0 + rows] = ii[:, 0].reshape(gx.shape)
    return counts, d1, d2, nn1


DATA = None


def get():
    global DATA
    if DATA is None:
        DATA = generate()
    return DATA
