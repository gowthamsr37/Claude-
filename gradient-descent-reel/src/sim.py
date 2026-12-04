"""Gradient-descent mathematics for the reel.

Everything the video shows about the regression problem comes from this file:
data (fixed seed), the MSE loss surface, its exact gradient, the Hessian-based
learning-rate choice and every gradient-descent trajectory. Results are checked
numerically and written to build/sim.json, which the renderer reads.
"""
import json
import numpy as np

SEED = 7
N = 24
TRUE_W, TRUE_B, NOISE = 1.8, 0.6, 0.55

rng = np.random.default_rng(SEED)
x = np.sort(rng.uniform(-1.5, 2.5, N))
y = TRUE_W * x + TRUE_B + rng.normal(0, NOISE, N)


def loss(w, b):
    """L(w,b) = mean((w x + b - y)^2)."""
    w = np.asarray(w, float)[..., None]
    b = np.asarray(b, float)[..., None]
    return np.mean((w * x + b - y) ** 2, axis=-1)


def grad(w, b):
    """Exact partial derivatives of the MSE."""
    r = w * x + b - y
    return np.array([2 * np.mean(r * x), 2 * np.mean(r)])


def descend(w0, b0, lr, steps):
    """Plain gradient descent with simultaneous updates."""
    p = np.array([w0, b0], float)
    path = [p.copy()]
    for _ in range(steps):
        g = grad(*p)          # gradient at the OLD parameters
        p = p - lr * g        # w and b updated together
        path.append(p.copy())
    path = np.array(path)
    return path, loss(path[:, 0], path[:, 1])


# Closed-form optimum and curvature
X = np.stack([x, np.ones_like(x)], 1)
w_star, b_star = np.linalg.lstsq(X, y, rcond=None)[0]
H = 2 * X.T @ X / N                     # Hessian of the MSE (constant)
eig = np.linalg.eigvalsh(H)
lam_min, lam_max = eig
lr_crit = 2 / lam_max                   # GD diverges for lr > 2/lambda_max

# Learning rates chosen from the curvature
LR_SMALL = round(0.05 / lam_max, 3)      # tiny: ~0.05/lambda_max
LR_GOOD = round(1.0 / lam_max, 3)        # ~1/lambda_max: fast, stable
LR_LARGE = round(1.03 * lr_crit, 3)      # just beyond 2/lambda_max: oscillates then diverges

STEPS_CMP = 30
INIT_CMP = (-1.3, 3.6)
INIT_FIT = (-1.0, 3.9)
LR_FIT = round(0.55 / lam_max, 3)
STEPS_FIT = 26

cmp = {}
for name, lr in [("small", LR_SMALL), ("large", LR_LARGE), ("good", LR_GOOD)]:
    path, L = descend(*INIT_CMP, lr, STEPS_CMP)
    cmp[name] = {"lr": lr, "path": path.round(6).tolist(), "loss": L.round(6).tolist()}
fit_path, fit_loss = descend(*INIT_FIT, LR_FIT, STEPS_FIT)

L_star = float(loss(w_star, b_star))

# ---------- numerical verification ----------
# 1. gradient vs central differences
for (w, b) in [(0.3, -0.7), (-1.3, 3.6), (2.2, 1.1)]:
    h = 1e-6
    num = np.array([(loss(w + h, b) - loss(w - h, b)) / (2 * h),
                    (loss(w, b + h) - loss(w, b - h)) / (2 * h)])
    assert np.allclose(num, grad(w, b), atol=1e-6), (num, grad(w, b))
# 2. gradient zero at closed-form optimum
assert np.linalg.norm(grad(w_star, b_star)) < 1e-9
# 3. learning-rate behaviours
Ls, Ll, Lg = (np.array(cmp[k]["loss"]) for k in ("small", "large", "good"))
assert np.all(np.diff(Ls) < 0), "small lr must decrease monotonically"
assert Ls[-1] - L_star > 0.5 * (Ls[0] - L_star) * 0.2, "small lr must still be far from optimum"
assert Lg[-1] - L_star < 1e-3 * (Lg[0] - L_star), "good lr must converge"
assert Ll[-1] > Ll[0], "large lr must diverge"
# overshoot: sign of the stiff-direction component flips every step
v = np.linalg.eigh(H)[1][:, 1]
proj = (np.array(cmp["large"]["path"]) - [w_star, b_star]) @ v
assert np.all(np.sign(proj[1:]) != np.sign(proj[:-1])), "large lr should overshoot each step"
assert fit_loss[-1] - L_star < 0.02 * (fit_loss[0] - L_star)

report = {
    "seed": SEED, "n": N, "x": x.round(5).tolist(), "y": y.round(5).tolist(),
    "w_star": float(w_star), "b_star": float(b_star), "L_star": L_star,
    "moments": {"xx": float(np.mean(x * x)), "x": float(np.mean(x)), "xy": float(np.mean(x * y)),
                "y": float(np.mean(y)), "yy": float(np.mean(y * y))},
    "hessian": H.tolist(), "lam_min": float(lam_min), "lam_max": float(lam_max), "lr_crit": float(lr_crit),
    "cmp": cmp, "init_cmp": INIT_CMP,
    "fit": {"lr": LR_FIT, "path": fit_path.round(6).tolist(), "loss": fit_loss.round(6).tolist()},
}
json.dump(report, open("build/sim.json", "w"))

print(f"optimum w*={w_star:.4f} b*={b_star:.4f}  L*={L_star:.4f}")
print(f"Hessian eigenvalues {lam_min:.4f}, {lam_max:.4f}; critical lr 2/lmax = {lr_crit:.4f}")
for k in ("small", "good", "large"):
    L = cmp[k]["loss"]
    print(f"{k:6s} lr={cmp[k]['lr']:.3f}  L0={L[0]:.3f} L10={L[10]:.3f} L20={L[20]:.3f} L30={L[30]:.3f}")
print(f"fit    lr={LR_FIT:.3f}  L0={fit_loss[0]:.3f} -> L{STEPS_FIT}={fit_loss[-1]:.4f}")
print("large path |p-p*| per step:", np.round(np.linalg.norm(np.array(cmp['large']['path'])-[w_star,b_star],axis=1),2).tolist())
print("ALL CHECKS PASSED")
