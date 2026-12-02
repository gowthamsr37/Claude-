"""overthinking. EP001 — procedural sound design (no samples, fully original).
Every cue is timed to the same timeline as src/episode001.js.
usage: python3 scripts/sound.py out/sfx.wav
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 35.0
N = int(SR * DUR)
rng = np.random.default_rng(1)
L = np.zeros(N); R = np.zeros(N)


def t_(d): return np.arange(int(d * SR)) / SR


def env(n, a=0.005, r=0.05):
    e = np.ones(n); ai = max(1, int(a * SR)); ri = max(1, int(r * SR))
    e[:ai] = np.linspace(0, 1, ai); e[-ri:] *= np.linspace(1, 0, ri); return e


def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); j = min(N, i + len(sig)); s = sig[: j - i] * gain
    L[i:j] += s * np.sqrt(0.5 * (1 - pan)); R[i:j] += s * np.sqrt(0.5 * (1 + pan))


def lowpass(x, a):  # one-pole, a in (0,1): smaller = darker
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y


def lp_fast(x, k):  # moving-average low-pass (vectorised)
    k = max(1, int(k)); c = np.cumsum(np.concatenate([[0], x, np.zeros(k - 1)])); return (c[k:] - c[:-k]) / k


def noise(d): return rng.standard_normal(int(d * SR))


def beep(f, d, shape='square'):
    t = t_(d); s = np.sign(np.sin(2 * np.pi * f * t)) * 0.6 + np.sin(2 * np.pi * f * 2 * t) * 0.2 if shape == 'square' else np.sin(2 * np.pi * f * t)
    return s * env(len(t), 0.002, 0.01)


def thud(d=0.35, f0=90):
    t = t_(d); f = f0 * np.exp(-t * 9); ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 14) + lp_fast(noise(d), 6)[: len(t)] * 0.25 * np.exp(-t * 40))


def stamp():
    d = 0.5; t = t_(d)
    clack = lp_fast(noise(d), 3)[: len(t)] * np.exp(-t * 60) * 0.9
    return thud(d, 120) * 0.9 + clack


def alarm(start, stop, pitch=1960):
    """classic 4-beep digital alarm, cut sharply at `stop`"""
    t = start
    while t < stop:
        for k in range(4):
            if t + k * 0.11 >= stop: break
            put(beep(pitch, 0.07), t + k * 0.11, 0.16, 0.25)
        t += 0.75


def rustle(at, d, g=0.3):
    n = noise(d); n = n - lp_fast(n, 40)[: len(n)]  # high-pass-ish
    put(lp_fast(n, 3)[: len(n)] * env(len(n), d * 0.4, d * 0.5), at, g, -0.3)


def whoosh(at, d, g=0.4, up=True):
    n = noise(d); e = np.sin(np.linspace(0, np.pi, len(n))) ** 2
    k = np.linspace(30, 4, len(n)) if up else np.linspace(4, 30, len(n))
    out = np.empty_like(n); c = 0.0
    for i in range(len(n)): c += (1 / k[i]) * (n[i] - c); out[i] = c
    put(out * e * 3, at, g)


def pad(freqs, at, d, g=0.05, pan=0.0):
    t = t_(d); s = sum(np.sin(2 * np.pi * f * t + i) * (1 / (1 + i)) + np.sin(2 * np.pi * f * 1.003 * t) * 0.5 / (1 + i) for i, f in enumerate(freqs))
    put(s * env(len(t), min(1.2, d / 3), min(1.5, d / 3)), at, g, pan)


def pluck(f, at, g=0.12, pan=0.0):
    d = 0.6; t = t_(d); s = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7)
    put(s * env(len(t), 0.003, 0.05), at, g, pan)


# ---------------- SCENE 1: bedroom (0–4) ----------------
alarm(0.0, 1.15)
rustle(0.55, 0.6, 0.35)                       # hand from under the blanket
put(thud(0.3, 140), 1.15, 0.7); put(beep(900, 0.03, 'sine'), 1.16, 0.08)   # slap + button
room = lp_fast(noise(4.0), 60)[: int(4 * SR)] * 0.6     # room tone
put(room * env(len(room), 0.1, 0.4), 0.0, 0.25)
for i in range(14):                            # glitch crackle
    at = 3.15 + i * 0.06 + rng.random() * 0.03
    put(np.sign(noise(0.03)) * env(int(0.03 * SR), 0.001, 0.01), at, 0.05 + 0.02 * (i / 14), rng.uniform(-0.6, 0.6))
whoosh(3.5, 0.9, 0.35)

# ---------------- SCENE 2: factory (4–10) ----------------
rum = lp_fast(noise(1.4), 200)[: int(1.4 * SR)]          # heavy door rumble
put(rum * env(len(rum), 0.05, 0.5) * 6, 4.0, 0.5)
put(thud(0.6, 55), 4.95, 0.6)                             # door hits its stop
put(beep(420, 0.5, 'sine') * np.exp(-t_(0.5) * 6), 4.97, 0.05)  # metal ring
amb = lp_fast(noise(20), 400)[: int(20 * SR)] * 18        # vast warehouse air
put(amb * env(len(amb), 1.0, 1.5), 4.2, 0.3)
for k in range(5):                                        # distant hum of lamps
    pad([60, 120], 4.2, 19.8, 0.012)
pad([220.0, 277.2, 329.6], 4.6, 5.6, 0.04)                # A major-ish, airy
pad([196.0, 246.9, 293.7, 392.0], 7.4, 3.0, 0.045)       # title swell (G)
for i in range(10): pluck(880 * 2 ** (i / 12 * 2 % 1), 7.6 + i * 0.1, 0.03, 0.4 - i * 0.08)  # counter tick-up

# ---------------- SCENE 3: dispatch (10–16) ----------------
for i, f in enumerate([392, 494, 587, 494]): pluck(f, 10.05 + i * 0.25, 0.09, -0.2)   # comedic pizzicato
whoosh(10.15, 0.55, 0.15)                                 # box lifted
put(thud(0.2, 160), 10.75, 0.4)                           # box lands on belt
put(beep(2400, 0.09, 'sine'), 11.0, 0.22, -0.3)           # BEEP
put(beep(3000, 0.06, 'sine'), 11.12, 0.12, -0.3)
mot = np.sin(2 * np.pi * 52 * t_(1.6)) * 0.5 + lp_fast(noise(1.6), 30)[: int(1.6 * SR)] * 2
put(mot * env(len(mot), 0.15, 0.2), 11.4, 0.18)           # conveyor motor
for i in range(9): put(thud(0.06, 300), 11.45 + i * 0.18, 0.12, -0.3 + i * 0.08)   # roller clacks
put(thud(0.25, 130), 13.15, 0.45, 0.4)                    # box drops on desk
put(np.sin(2 * np.pi * 180 * t_(0.6) * np.linspace(1, 0.7, int(0.6 * SR))) * env(int(0.6 * SR), 0.05, 0.3), 13.5, 0.05, 0.4)  # worker's sigh-tone
whoosh(14.2, 0.3, 0.2, up=False)
put(stamp(), 14.5, 0.9)                                   # USED
put(beep(1200, 0.04, 'sine'), 14.55, 0.05)                # counter flip
pluck(196, 14.6, 0.12); pluck(185, 14.85, 0.12)           # deadpan "bwomp"

# ---------------- SCENE 4: time-lapse (16–24) ----------------
pad([146.8, 220.0, 293.7], 16.0, 4.2, 0.05)               # reflective, not sad: D sus
pad([164.8, 246.9, 329.6, 440.0], 20.0, 4.0, 0.05)        # opens up to E
tk = 16.1
while tk < 23.9:                                          # ticking that slowly accelerates
    put(beep(3200, 0.012, 'sine') * 1.0, tk, 0.06, 0.5 if int(tk * 8) % 2 else -0.5)
    tk += 0.125 * (1 - 0.3 * (tk - 16) / 8)
for i, age_t in enumerate([17.6, 19.4, 21.2, 23.0]):      # soft chime at each decade
    pluck(659.3 * (1 + 0 * i), age_t, 0.06, 0.0); pluck(987.8, age_t + 0.02, 0.03)
whoosh(23.4, 0.6, 0.3)

# ---------------- SCENE 5: punchline (24–30) ----------------
alarm(24.05, 26.0, 1960)
rustle(24.6, 1.2, 0.25)
put(beep(1500, 0.05, 'sine') * 0.5, 25.8, 0.1)            # clerk pops in
# 26.0 → 28.7 : TIME STOPS. near-silence is the joke.
put(lp_fast(noise(2.7), 300)[: int(2.7 * SR)] * env(int(2.7 * SR), 0.3, 0.3) * 4, 26.0, 0.05)
put(thud(0.12, 400), 28.75, 0.35)                          # snooze click
put(beep(700, 0.05, 'sine'), 28.77, 0.06)
sig = noise(0.7); sig = lp_fast(sig, 12)[: len(sig)] * env(len(sig), 0.15, 0.4)
put(sig * 2, 29.0, 0.25)                                  # the clerk's long sigh
put(stamp(), 29.55, 0.75)                                 # TYPICAL
pluck(147, 29.6, 0.08)

# ---------------- SCENE 6: end (30–35) ----------------
pad([196.0, 293.7, 392.0], 32.5, 2.4, 0.04)               # brand sting, warm
pluck(784, 32.6, 0.05); pluck(1175, 32.8, 0.04)
for k in range(2): put(beep(1960, 0.07), 34.62 + k * 0.11, 0.1, 0.25)   # alarm returns → loop

# ---------------- master ----------------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.6) / np.tanh(1.6)                   # gentle glue
mix /= max(1e-9, np.abs(mix).max()) / 0.89
fade = int(0.01 * SR); mix[:fade] *= np.linspace(0, 1, fade)[:, None]
out = sys.argv[1] if len(sys.argv) > 1 else 'out/sfx.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print(out)
