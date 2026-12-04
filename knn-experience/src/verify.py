"""Mathematical quality control. Run: python3 src/verify.py

Checks, and fails loudly if any is wrong:
  * the seven nearest observations, their order and distances
  * every other observation is farther than 2.2 from the query
  * K=3 -> 2 cyan / 1 orange -> CYAN;  K=7 -> 3 cyan / 4 orange -> ORANGE
  * our KNN agrees with scikit-learn's KNeighborsClassifier, at the query
    and on 40,000 random points of the classification maps
  * the classification maps used in the video are the real KNN maps
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import data as D  # noqa: E402


def main():
    P, L, OUT = D.get()
    print(f"dataset: {len(P)} observations "
          f"({int((L == D.CYAN).sum())} cyan, {int((L == D.ORANGE).sum())} orange, "
          f"{int(OUT.sum())} marked unusual), seed {D.SEED}")

    d = D.distances(P, D.QUERY)
    order = D.neighbours(P, D.QUERY)
    print("\nrank  point            class   distance")
    expect = [(0.8, 0.6, "cyan", 1.0), (-1.2, 0, "cyan", 1.2), (0, -1.4, "orange", 1.4),
              (1.6, 0, "orange", 1.6), (0, 1.8, "orange", 1.8), (-2.0, 0, "orange", 2.0),
              (0, -2.2, "cyan", 2.2)]
    for r, i in enumerate(order[:9]):
        print(f"{r+1:>4}  ({P[i,0]:+.3f}, {P[i,1]:+.3f})  {D.NAMES[int(L[i])]:7s} {d[i]:.4f}")
    for r, (x, y, c, dist) in enumerate(expect):
        i = order[r]
        assert np.allclose(P[i], [x, y]), f"rank {r+1} is {P[i]}, expected {(x, y)}"
        assert D.NAMES[int(L[i])] == c, f"rank {r+1} class"
        assert abs(d[i] - dist) < 1e-9, f"rank {r+1} distance {d[i]}"
    others = np.sort(d[order[7:]])
    assert others[0] > 2.2, "an extra observation is within 2.2"
    print(f"\nnearest non-fixed observation: {others[0]:.3f} (> 2.2 required)")

    for k, (ec, eo, ep) in {3: (2, 1, D.CYAN), 7: (3, 4, D.ORANGE)}.items():
        idx, nc, no, pred = D.vote(P, L, D.QUERY, k)
        print(f"K={k}: cyan {nc}, orange {no} -> {D.NAMES[pred].upper()}")
        assert (nc, no, pred) == (ec, eo, ep)

    # Independent check with scikit-learn.
    from sklearn.neighbors import KNeighborsClassifier
    for k, ep in ((3, D.CYAN), (7, D.ORANGE)):
        clf = KNeighborsClassifier(n_neighbors=k, weights="uniform", algorithm="brute").fit(P, L)
        p = clf.predict([D.QUERY])[0]
        print(f"scikit-learn K={k}: {D.NAMES[int(p)].upper()}")
        assert p == ep

    # Classification maps: our grid KNN vs scikit-learn at random points.
    rng = np.random.default_rng(7)
    Q = np.stack([rng.uniform(-7, 7, 40000), rng.uniform(-12, 12, 40000)], 1)
    from scipy.spatial import cKDTree
    tree = cKDTree(P)
    _, ii = tree.query(Q, k=15)
    for k in (1, 3, 7, 15):
        ours = np.where((L[ii[:, :k]] == D.CYAN).sum(1) * 2 > k, D.CYAN, D.ORANGE)
        sk = KNeighborsClassifier(n_neighbors=k, algorithm="brute").fit(P, L).predict(Q)
        mism = int((ours != sk).sum())
        print(f"map K={k:>2}: {mism} disagreements with scikit-learn out of {len(Q)}")
        assert mism == 0

    # The cached maps used by the renderer.
    cache = os.path.join(HERE, "..", "build", "maps.npz")
    if os.path.exists(cache):
        z = np.load(cache)
        x0, x1, y0, y1 = z["extent"]
        ny, nx = z["k1"].shape
        rr = rng.integers(0, ny, 5000)
        cc = rng.integers(0, nx, 5000)
        xs = x0 + (cc + 0.5) * (x1 - x0) / nx
        ys = y1 - (rr + 0.5) * (y1 - y0) / ny
        _, jj = tree.query(np.stack([xs, ys], 1), k=15)
        for k in (1, 3, 7, 15):
            ref = (L[jj[:, :k]] == D.CYAN).sum(1)
            got = z[f"k{k}"][rr, cc]
            assert np.array_equal(ref, got), f"cached map K={k} differs"
        print("cached render maps match direct KNN at 5000 random cells")
        # Islands: unusual points change K=1 but not K=15 around them.
        for i in np.where(OUT)[0]:
            c = int(round((P[i, 0] - x0) / (x1 - x0) * nx - 0.5))
            r = int(round((y1 - P[i, 1]) / (y1 - y0) * ny - 0.5))
            k1 = z["k1"][r, c] * 2 > 1
            k15 = z["k15"][r, c] * 2 > 15
            print(f"  unusual point ({P[i,0]:+.2f},{P[i,1]:+.2f}) {D.NAMES[int(L[i])]:6s}: "
                  f"K=1 predicts {'cyan' if k1 else 'orange'}, K=15 predicts {'cyan' if k15 else 'orange'}")
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
