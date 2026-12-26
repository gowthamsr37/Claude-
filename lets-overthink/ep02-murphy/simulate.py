"""Every number the video says that is not from a cited study. Run: python3 simulate.py"""
import numpy as np
from math import comb
r = np.random.default_rng(1)
# 2) socks: 10 different pairs, 6 socks vanish at random
T = comb(20, 6); print('socks: P(6 orphans, only 4 pairs left) %.1f%%, P(3 whole pairs vanish, no orphans) %.2f%%, ratio %.0f' % (100*comb(10, 6)*2**6/T, 100*comb(10, 3)/T, comb(10, 6)*2**6/comb(10, 3)))
x = np.argsort(r.random((400_000, 20)), 1)[:, :6]//2; x.sort(1); d = 1+(np.diff(x, axis=1) > 0).sum(1); print('  simulated: %.1f%% worst, %.2f%% best' % (100*(d == 6).mean(), 100*(d == 3).mean()))
# 3) traffic lights: 10 lights, each red half the time, independent
print('lights: all ten green 1 in %d; at least one red %.1f%%' % (2**10, 100*(1-.5**10)))
# 4) shuttle that comes every 10 min ON AVERAGE at random, and you arrive at a random moment
g = r.exponential(10, 2_000_000); e = g.cumsum(); a = r.random(1_000_000)*e[-2]; i = np.searchsorted(e, a); w = e[i]-a
print('bus: mean gap %.2f, mean wait %.2f, the gap you landed in %.1f, share of gaps longer than average %.0f%%, share of arrivals landing in one %.0f%%' % (g.mean(), w.mean(), g[i].mean(), 100*(g > 10).mean(), 100*(g[i] > 10).mean()))
# 5) forecast that is right 83% of the time, in a place where it rains 1 hour in 12
b = 1/12; q = .83*b/(.83*b+.17*(1-b)); print('forecast: when it says rain, it is right %.0f%%, wrong %.0f%%' % (100*q, 100-100*q))
# 6) car wash: 30% chance of rain each day
print('car wash: rain within 7 days %.0f%%, within 3 days %.0f%%' % (100*(1-.7**7), 100*(1-.7**3)))
# 7) one elevator sweeping a 10-floor building without stopping, you are on floor 2 and want to go up
F = 10; ph = r.random(1_000_000)*2*(F-1); pos = np.where(ph < F-1, 1+ph, F-(ph-(F-1))); up = ph < F-1; f = 2
first_down = np.where(up, pos > f, pos > f); print('elevator: first car to reach floor 2 is heading down %.0f%% (exact 8/9)' % (100*first_down.mean()))
# 8) a day of 100 small things, each fine 99% of the time; the DMV with 6 documents at 95%
print('perfect day: %.0f%% (100 things at 99%%); 300 things: %.0f%%; 20 of 30 days have a glitch: %.0f; DMV: missing something %.0f%%' % (100*.99**100, 100*.99**300, 30*(1-.99**100), 100*(1-.95**6)))
print('heart: %d beats a day at 70 a minute' % (70*60*24))
# 9) one million simulated days, each with 100 small things that go wrong 1% of the time
d = r.binomial(100, .01, 1_000_000); print('1,000,000 simulated days: perfect %.1f%%, average glitches a day %.2f, three or more %.0f%%' % (100*(d == 0).mean(), d.mean(), 100*(d >= 3).mean()))
