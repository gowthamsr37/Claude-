"""Generative score for Ep.01. Sound is driven by the same simulation as the picture:
every Galton ball that lands plays a note tuned to its bin. Writes score.wav (48 kHz stereo)."""
import numpy as np, wave
from scipy.signal import fftconvolve, butter, sosfilt
import render as V

SR = 48000; N = int(V.DUR * SR)
rng = np.random.default_rng(7)
L = np.zeros(N); Rr = np.zeros(N)   # dry
VL = np.zeros(N); VR = np.zeros(N)  # reverb send
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def add(sig, t, pan=0.0, gain=1.0, verb=.4):
    i = int(t * SR); n = min(len(sig), N - i)
    if n <= 0: return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    s = sig[:n] * gain
    L[i:i+n] += s * l; Rr[i:i+n] += s * r; VL[i:i+n] += s * l * verb; VR[i:i+n] += s * r * verb

# ── pads: chord per story beat, detuned partials, slow crossfades ──
chords = [(0, 14, [38, 45, 50, 52, 53]), (14, 24, [34, 41, 45, 50]), (24, 34, [36, 43, 46, 50, 55]),
          (34, 51, [31, 43, 46, 50, 57]), (51, 68, [38, 45, 50, 53, 57]), (68, 78, [29, 41, 45, 48, 57]),
          (78, 86, [28, 40, 43, 48, 55]), (86, 98, [38, 45, 50, 53, 60, 64]),
          (98, 112, [38, 45, 50, 54, 57, 62, 66]), (112, 122, [38, 45, 50, 52, 57, 62])]
for a, b, notes in chords:
    a0 = max(0, a - 1.5); n = int((b + 1.5 - a0) * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / 2.5) * np.minimum(1, (n / SR - t) / 2.5)
    for m in notes:
        f = hz(m); s = np.zeros(n)
        for d in (-.12, 0, .11): s += np.sin(2*np.pi*f*(1+d/100)*t + rng.uniform(0, 6)) + .18*np.sin(4*np.pi*f*t)
        s *= (.7 + .3*np.sin(2*np.pi*.08*t + rng.uniform(0, 6))) * env * (.05 if m > 40 else .07)
        add(s, a0, rng.uniform(-.5, .5), 1, .6)

# ── air bed ──
air = sosfilt(butter(2, [300, 2500], 'band', fs=SR, output='sos'), rng.normal(0, 1, N)) * .012
L += air; Rr += air[::-1]

def pluck(f, dur=1.4):
    t = np.arange(int(dur*SR)) / SR
    s = (np.sin(2*np.pi*f*t)*np.exp(-t*4) + .35*np.sin(4*np.pi*f*t)*np.exp(-t*9)
         + .12*np.sin(2*np.pi*f*3.98*t)*np.exp(-t*16))
    return s * np.minimum(1, t/.003)

def bell(f):
    t = np.arange(int(4*SR)) / SR
    return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*d) for r, a, d in ((1,1,1.2),(2.76,.5,2.5),(5.4,.25,4),(8.9,.1,6))) * np.minimum(1, t/.002)

def thump(t0, g=1.0):
    t = np.arange(int(2*SR)) / SR
    f = 38 + 50*np.exp(-t*18)
    add(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.2), t0, 0, .55*g, .15)

def swell(t0, dur, g=1.0):   # reversed-noise riser into a hit at t0
    n = int(dur*SR); t = np.arange(n)/SR
    s = sosfilt(butter(2, 1800, fs=SR, output='sos'), rng.normal(0, 1, n)) * (t/dur)**3
    add(s, t0-dur, 0, .25*g, .8)

# heartbeat → birth
for tb in (1.0, 1.9): thump(tb, .7)
swell(2.5, 1.2); thump(2.5, 1.2)
# cold-open condensation shimmer: soft plucks along the bell
for i in range(60):
    tt = 7.6 + i*.06 + rng.uniform(0, .05); z = rng.normal()
    add(pluck(hz(74 + int(np.clip(z*3, -7, 7)) )), tt, np.clip(z/3, -1, 1), .03, .7)
swell(8.2, 2); thump(8.2)
# dice: ticks on landing (subset) and a whoosh on the morph
tick = lambda: sosfilt(butter(2, 4000, 'high', fs=SR, output='sos'), rng.normal(0, 1, 400)) * np.exp(-np.arange(400)/60)
land = V.D_T0 + .9
for i in rng.choice(V.ND, 700, replace=False):
    add(tick(), land[i], (V.X1x[i]-V.CX)/600, .05, .3)
swell(24.6, 1.4, .7)
for i in rng.choice(V.ND, 400, replace=False):
    add(tick(), V.D_ST[i] + 2.2, (V.X2x[i]-V.CX)/600, .04, .3)
# Galton: every landing is a note; pentatonic D minor tuned by bin
pent = [0, 3, 5, 7, 10]
notes = [62 + 12*(k//5) + pent[k % 5] - 12 for k in range(15)]
plk = [pluck(hz(m)) for m in notes]
dens = np.histogram(V.G_LAND, bins=np.arange(30, 70, .25))[0]
for i in range(V.NG):
    tl = V.G_LAND[i]; d = dens[min(len(dens)-1, max(0, int((tl-30)/.25)))]
    add(plk[V.K[i]], tl, (V.K[i]-7)/8, .16/np.sqrt(max(d, 1)), .5)
swell(59.0, 2.5); thump(59.0); add(bell(hz(74)), 59.0, 0, .12, .9)
# convergence: a rising bell at each n step
for tn, m in zip(V.N_TIMES, (69, 72, 74, 76, 81)):
    add(bell(hz(m)), tn + .1, 0, .09, .9); thump(tn + .1, .35)
# the law
swell(99.0, 3); thump(99.0, 1.3)
for m in (62, 66, 69, 74): add(bell(hz(m)), 99.0 + (m-62)*.05, (m-68)/10, .07, 1)
add(bell(hz(62)), 104.2, 0, .06, 1)
swell(112.4, 1.5, .6); thump(112.4, .8); add(bell(hz(74)), 114.4, 0, .1, 1)

# ── reverb: stereo exponentially-decaying noise hall ──
nt = int(3.2*SR); te = np.arange(nt)/SR
ir = lambda: rng.normal(0, 1, nt) * np.exp(-te*2.1) * np.minimum(1, te/.02)
VL = fftconvolve(VL, ir())[:N] * .06; VR = fftconvolve(VR, ir())[:N] * .06
mix = np.stack([L + VL, Rr + VR], 1)
fade = np.ones(N); fe = int(1.5*SR); fade[-fe:] = np.linspace(1, 0, fe)
mix *= fade[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.6) * .89
with wave.open("score.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("ok", mix.shape)
