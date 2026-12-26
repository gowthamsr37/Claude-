"""Numbers for Episode 1. Service time = 41 s per customer + 3 s per item, with +-25% cashier noise."""
import numpy as np, heapq
from concurrent.futures import ProcessPoolExecutor as Ex
FIX, ITEM = 41, 3
def items(r, s): return 1 + np.floor(r.exponential(19.5, s))            # mean ~20, many small baskets, few huge
def serve(r, it): return (FIX+ITEM*it)*r.uniform(.75, 1.25, it.shape)
def race(_=0):
    r = np.random.default_rng(1); N = 1_000_000; K = 5
    c = serve(r, items(r, (N, 3, K))).cumsum(2); T = c[:, :, -1]; me = T[:, 0]; best = T.min(1)
    print(f"A) {N:,} trips, 3 equal lines of {K}: mine fastest {np.mean(me==best):.2%}, slowest {np.mean(me==T.max(1)):.2%}, mean wait {me.mean()/60:.2f} min, fastest line {best.mean()/60:.2f} min, slowest {T.max(1).mean()/60:.2f}, loss vs fastest {(me-best).mean()/60:.2f} min")
    print(f"   share of waiting minutes spent in a line that was not fastest: {me[me>best].sum()/me.sum():.2%}")
    m = 100_000; t = r.uniform(0, 1, (m, 40))*me[:m, None]                 # random instants, weighted by minutes waited
    done = (c[:m, :, :, None] <= t[:, None, None, :]).sum(2); o = done[:, 1:].max(1); w = me[:m, None]*np.ones(40)
    print(f"   of waiting time: some line ahead {np.average(o>done[:,0],weights=w):.2%}, tied for lead {np.average(o==done[:,0],weights=w):.2%}, strictly winning {np.average(o<done[:,0],weights=w):.2%}")
    for k in (2, 3, 5, 10): print(f"   {k} lines -> chance yours is fastest {1/k:.1%}")
def pick(_=0):
    r = np.random.default_rng(2); N = 1_000_000
    n = r.integers(2, 7, (N, 3)); mask = np.arange(6) < n[:, :, None]; it = items(r, (N, 3, 6))
    T = (serve(r, it)*mask).sum(2); I = (it*mask).sum(2); idx = np.arange(N); best = T.min(1).mean()
    for name, s in (("random", r.random((N, 3))), ("fewest people", n+r.random((N, 3))*.01), ("fewest items", I+r.random((N, 3))*.01), ("items + 14 per person", I+14*n), ("items + 10 per person", I+10*n), ("perfect foresight", T)):
        p = s.argmin(1); print(f"B) {name}: mean wait {T[idx, p].mean()/60:.2f} min, picked fastest {np.mean(T[idx,p]==T.min(1)):.1%}")
def switch(_=0):
    """After 2 minutes another line is ahead, so you jump to it, with one newcomer already in front of you there."""
    r = np.random.default_rng(7); n = 300_000; K = 5; c = serve(r, items(r, (n, 3, K+3))).cumsum(2); done = (c <= 120).sum(2)
    me, o, w = done[:, 0], done[:, 1:].max(1), 1+done[:, 1:].argmax(1); jump = (o > me) & (me < K); stay = c[:, 0, K-1]; own = stay-c[:, 0, K-2]
    sw = np.maximum(c[np.arange(n), w, K], 120)+own
    print(f"D) switching after 2 min behind one newcomer: slower {np.mean(sw[jump] > stay[jump]):.1%} of the time, {np.mean((sw-stay)[jump]):.0f} s worse on average")
def shop(a):
    mode, seed = a; r = np.random.default_rng(seed); n = 400_000; S = 3; rho = .85
    s = serve(r, items(r, n)); arr = np.cumsum(r.exponential(s.mean()/(S*rho), n)); free = [0.]*S; q = [[] for _ in range(S)]; start = np.empty(n)
    rnd = r.integers(0, S, n); tie = r.random((n, S))
    for i in range(n):
        t = arr[i]
        if mode == "single": k = min(range(S), key=free.__getitem__)
        elif mode == "random": k = rnd[i]
        else:
            for x in q:
                while x and x[0] <= t: heapq.heappop(x)
            k = min(range(S), key=lambda j: (len(q[j]), tie[i, j]))
        b = max(t, free[k]); start[i] = b; free[k] = b+s[i]
        if mode == "shortest": heapq.heappush(q[k], free[k])
    w = (start-arr)[5000:]; st = start[5000:]
    later = np.minimum.accumulate(st[::-1])[::-1]; over = np.mean(st[:-1] > later[1:])
    return mode, w.mean()/60, w.std()/60, np.percentile(w, 95)/60, np.mean(w > 600), over
if __name__ == "__main__":
    modes = ("random", "shortest", "single")
    with Ex() as ex:
        a, b = ex.submit(race), ex.submit(pick); d = ex.submit(switch); res = list(ex.map(shop, [(m, s) for m in modes for s in range(4)])); a.result(); b.result(); d.result()
    for m in modes:
        v = np.mean([x[1:] for x in res if x[0] == m], 0)
        print(f"C) 3 tills 85% busy, {m}: mean wait {v[0]:.2f} min, sd {v[1]:.2f}, 95th pct {v[2]:.2f}, over 10 min {v[3]:.1%}, someone who came later served first {v[4]:.1%}")
