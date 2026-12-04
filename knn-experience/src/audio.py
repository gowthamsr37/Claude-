"""Original score, sound design and final mix, synthesised from scratch
(additive pads, FM bells and plucks, filtered noise, convolution reverb).
No samples or third-party audio are used.

Every cue is placed from the same event times as the picture
(timeline.Timeline.A / .E), so sound and image stay locked.

Outputs: build/music.wav, build/sfx.wav, build/mix.wav (48 kHz stereo,
-14 LUFS integrated, peaks below -1 dBFS).
"""
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt, sosfilt_zi

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from timeline import Timeline  # noqa: E402

BUILD = os.path.join(HERE, "..", "build")
SR = 48000
RNG = np.random.default_rng(1234)

NOTE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8,
        "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def hz(n):
    name, octv = n[:-1], int(n[-1])
    return 440.0 * 2 ** ((NOTE[name] + 12 * (octv + 1) - 69) / 12)


class Bus:
    def __init__(self, dur):
        self.x = np.zeros((int(dur * SR) + SR * 4, 2))

    def add(self, t0, sig, gain=1.0, pan=0.0):
        if sig.ndim == 1:
            l = np.cos((pan + 1) * np.pi / 4)
            r = np.sin((pan + 1) * np.pi / 4)
            sig = np.stack([sig * l * 1.414, sig * r * 1.414], 1)
        i = int(round(t0 * SR))
        if i < 0:
            sig = sig[-i:]
            i = 0
        n = min(len(sig), len(self.x) - i)
        if n > 0:
            self.x[i:i + n] += sig[:n] * gain


def env_adsr(n, a, d, s, r, sus_len=None):
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    sl = n - a - d - r if sus_len is None else int(sus_len * SR)
    sl = max(0, sl)
    e = np.concatenate([np.linspace(0, 1, max(a, 1)) ** 1.5, np.linspace(1, s, max(d, 1)), np.full(sl, s),
                        np.linspace(s, 0, max(r, 1)) ** 1.6])
    if len(e) < n:
        e = np.pad(e, (0, n - len(e)))
    return e[:n]


# ------------------------------------------------------------ voices
def pad(notes, dur, bright=6.0, attack=1.4, release=1.8, detune=7.0, seed=0):
    """Lush additive pad (stereo)."""
    rng = np.random.default_rng(seed)
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for f0 in notes:
        for v, cents in enumerate((-detune, 0.0, detune)):
            f = f0 * 2 ** (cents / 1200)
            lfo = 1 + 0.0018 * np.sin(2 * np.pi * rng.uniform(0.1, 0.3) * t + rng.uniform(0, 6))
            ph = 2 * np.pi * f * np.cumsum(lfo) / SR
            sig = np.zeros(n)
            for k in range(1, 14):
                if f * k > 9000:
                    break
                a = (1 / k ** 1.25) * np.exp(-(k - 1) / bright)
                sig += a * np.sin(k * ph + rng.uniform(0, 6.28))
            pan = (v - 1) * 0.6
            out[:, 0] += sig * np.cos((pan + 1) * np.pi / 4)
            out[:, 1] += sig * np.sin((pan + 1) * np.pi / 4)
    e = env_adsr(n, attack, 0.5, 0.85, release, sus_len=max(0.0, dur - attack - 0.5))
    out *= e[:, None] / (len(notes) * 3)
    return out


def fm_bell(f, dur=2.5, ratio=3.5, index=3.0, decay=1.2, idecay=0.35, attack=0.002):
    n = int(dur * SR)
    t = np.arange(n) / SR
    I = index * np.exp(-t / idecay)
    y = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * ratio * t))
    y += 0.25 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / (decay * 0.4))
    e = np.minimum(1, t / attack) * np.exp(-t / decay)
    return y * e


def pluck(f, dur=0.9, bright=2.5, decay=0.32):
    n = int(dur * SR)
    t = np.arange(n) / SR
    I = bright * np.exp(-t / 0.08)
    y = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t))
    return y * np.minimum(1, t / 0.003) * np.exp(-t / decay)


def noise(n):
    return RNG.standard_normal(n)


def bandsweep(dur, f0, f1, q=1.5, amp_env=None, curve=2.0):
    """Noise through a band-pass whose centre sweeps f0 -> f1 (block-wise)."""
    n = int(dur * SR)
    x = noise(n)
    y = np.zeros(n)
    blk = 256
    zi = None
    for i in range(0, n, blk):
        u = i / n
        fc = f0 * (f1 / f0) ** (u ** (1 / curve) if f1 > f0 else u)
        lo, hi = fc / (1 + 1 / q), min(fc * (1 + 1 / q), SR / 2 - 100)
        sos = butter(2, [lo, hi], btype="band", fs=SR, output="sos")
        if zi is None:
            zi = sosfilt_zi(sos) * 0
        seg, zi = sosfilt(sos, x[i:i + blk], zi=zi)
        y[i:i + blk] = seg
    if amp_env is not None:
        y *= amp_env(np.arange(n) / n)
    return y / (np.abs(y).max() + 1e-9)


def lowpass(x, fc, order=2):
    sos = butter(order, fc, btype="low", fs=SR, output="sos")
    return sosfilt(sos, x, axis=0)


def highpass(x, fc, order=2):
    sos = butter(order, fc, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x, axis=0)


def boom(dur=2.2, f0=95, f1=32, amp_noise=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / 0.75) * np.minimum(1, t / 0.004)
    nz = lowpass(noise(n), 900) * np.exp(-t / 0.09) * amp_noise
    return np.tanh(1.6 * (y + nz)) * 0.8


def tick(f=2400, dur=0.06):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012) + 0.4 * highpass(noise(n), 3000) * np.exp(-t / 0.004)
    return y


def whoosh(dur, f0=300, f1=3000, peak=0.6):
    def ev(u):
        return np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.5)
    return bandsweep(dur, f0, f1, q=1.2, amp_env=ev)


def riser(dur, f0=200, f1=4000):
    y = bandsweep(dur, f0, f1, q=2.0, amp_env=lambda u: u ** 2.2)
    n = len(y)
    t = np.arange(n) / SR
    f = 110 * (8 ** (t / dur))
    y = y * 0.7 + 0.3 * np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / dur) ** 2
    return y


def reverse_swell(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = highpass(noise(n), 1500) * (t / dur) ** 3
    return lowpass(y, 9000)


def shimmer(dur, density=18, fmin=1500, fmax=5200, seed=3):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros((n + SR, 2))
    for _ in range(int(density * dur)):
        t0 = rng.uniform(0, dur)
        f = rng.uniform(fmin, fmax)
        b = fm_bell(f, dur=0.6, ratio=2.01, index=0.6, decay=0.18, idecay=0.1) * rng.uniform(0.2, 0.6)
        i = int(t0 * SR)
        pan = rng.uniform(-0.8, 0.8)
        out[i:i + len(b), 0] += b * np.cos((pan + 1) * np.pi / 4)
        out[i:i + len(b), 1] += b * np.sin((pan + 1) * np.pi / 4)
    return out[:n]


def reverb_ir(sec=2.8, seed=5):
    rng = np.random.default_rng(seed)
    n = int(sec * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for c in range(2):
        x = rng.standard_normal(n) * np.exp(-t / (sec / 6.9) * 1.0)
        x = lowpass(x, 7000) * 0.6 + x * 0.4 * np.exp(-t / 0.3)
        ir[:, c] = x
    # early reflections
    for d, g in ((0.011, 0.5), (0.019, 0.4), (0.027, 0.32), (0.041, 0.25)):
        i = int(d * SR)
        ir[i, 0] += g
        ir[int(i * 1.13), 1] += g
    return ir / np.sqrt((ir ** 2).sum(0)).max()


def apply_reverb(x, ir, wet=0.35):
    y = np.zeros_like(x)
    for c in range(2):
        y[:, c] = fftconvolve(x[:, c], ir[:, c])[:len(x)]
    return x * (1 - wet * 0.3) + y * wet


# ------------------------------------------------------------- score
def compose(tl):
    A, E = tl.A, tl.E
    s = E["s"]
    T = tl.duration
    mus = Bus(T)     # music: tape-stopped at the freeze, ducked under the voice
    sfx = Bus(T)     # effects
    tf, tu = E["t_freeze"], E["t_unfreeze"]

    Dm9 = [hz(n) for n in ("D2", "A2", "F3", "C4", "E4", "A4")]
    Bbmaj7 = [hz(n) for n in ("Bb1", "F2", "D3", "A3", "D4", "F4")]
    Fmaj7 = [hz(n) for n in ("F2", "C3", "A3", "E4", "G4")]
    C6 = [hz(n) for n in ("C2", "G2", "E3", "A3", "D4", "G4")]
    Gm9 = [hz(n) for n in ("G1", "D2", "Bb2", "F3", "A3", "D4")]
    Asus = [hz(n) for n in ("A1", "E2", "D3", "E3", "A3", "B3")]
    Fmaj9 = [hz(n) for n in ("F1", "C2", "A2", "E3", "G3", "C4", "E4")]

    # ---------------- scene 1: the impossible prediction
    sfx.add(0.0, boom(2.6, 80, 30), 0.55)
    sfx.add(0.0, shimmer(4.0, 10, 2500, 6000, 11), 0.35)
    mus.add(0.0, pad(Dm9, 4.6, bright=4, attack=0.3, release=1.5, seed=1), 0.9)
    tl_ = E["t_land"]
    sfx.add(0.45, whoosh(tl_ - 0.45, 400, 3000, 0.85), 0.35, -0.3)
    sfx.add(tl_ - 0.6, reverse_swell(0.6), 0.18)
    sfx.add(tl_, boom(2.4, 110, 34, 0.6), 0.75)
    for k, n in enumerate(("D5", "A5", "D6", "F6")):
        sfx.add(tl_ + 0.01 * k, fm_bell(hz(n), 3.5, 3.5, 2.0, 1.6, 0.4), 0.10, (k - 1.5) * 0.4)
    # the two groups pulse (time slows)
    sfx.add(tl_ + 0.25, fm_bell(hz("E6"), 2.0, 2.0, 1.2, 0.9), 0.12, -0.5)
    sfx.add(tl_ + 0.55, fm_bell(hz("A4"), 2.0, 1.41, 1.5, 0.9), 0.14, 0.5)
    sfx.add(2.65, whoosh(1.8, 200, 2400, 0.8), 0.32, 0.2)

    # ---------------- scene 2: the unknown point
    mus.add(s[1] - 0.3, pad(Bbmaj7, 3.0, bright=5, seed=2), 0.85)
    mus.add(s[1] + 2.6, pad(Dm9, 3.4, bright=5, seed=3), 0.85)
    for k, n in enumerate(("A4", "F5", "D5")):
        sfx.add(A["golden"] - 0.05 + 0.18 * k, fm_bell(hz(n), 2.5, 3.0, 1.4, 1.0), 0.12, 0.2 * (k - 1))
    for k in range(9):   # axes drawing
        sfx.add(6.0 + 0.09 * k, tick(1800 + 160 * k, 0.04), 0.05, -0.6 + 0.15 * k)
    sfx.add(A["two_groups"] - 0.05, fm_bell(hz("E6"), 1.8, 2.0, 1.0, 0.8), 0.10, -0.4)
    sfx.add(A["groups"] - 0.02, fm_bell(hz("B4"), 1.8, 1.41, 1.2, 0.8), 0.12, 0.4)
    sfx.add(A["which_end"] + 0.05, fm_bell(hz("A5"), 1.5, 3.5, 1.0, 0.6), 0.09)
    sfx.add(A["which_end"] + 0.45, fm_bell(hz("A5"), 1.5, 3.5, 1.0, 0.6), 0.07)
    mus.add(A["which"], pad(Gm9, 3.0, bright=4, seed=4), 0.7)

    # ---------------- scene 3: finding the nearest neighbours
    s3 = s[2]
    mus.add(s3 - 0.2, pad(Dm9, 5.6, bright=5, seed=5), 0.8)
    beat = 60 / 100 / 2      # 8ths at 100 BPM
    t = s3
    k = 0
    while t < tf - 0.05:
        f = hz("D3") if (k % 8) not in (5, 6) else hz("F3")
        if t > A["closest"]:
            f = f if (k % 4) != 3 else hz("A3")
        g = 0.13 + 0.06 * min(1, (t - s3) / 4)
        mus.add(t, lowpass(pluck(f, 0.5, 1.8, 0.16), 2500), g, 0.15 if k % 2 else -0.15)
        t += beat
        k += 1
    # radiating distance lines: a quick glissando of tiny blips
    for j in range(16):
        sfx.add(s3 + 0.06 + 0.03 * j, tick(1200 + 140 * j, 0.03), 0.04, -0.7 + 0.09 * j)
    sfx.add(s3 + 1.1, whoosh(0.7, 300, 1800, 0.5), 0.18)
    sfx.add(s3 + 1.3, fm_bell(hz("D6"), 1.0, 5.0, 1.0, 0.4), 0.05, -0.2)
    sfx.add(s3 + 1.58, fm_bell(hz("A5"), 1.0, 5.0, 1.0, 0.4), 0.05, 0.2)
    sfx.add(A["distances"], shimmer(1.2, 14, 3000, 7000, 21), 0.18)
    # sonar ping at the start of the scan
    sfx.add(A["closest"] + 0.04, fm_bell(hz("A4"), 3.0, 1.0, 0.8, 1.6, 0.6), 0.12)
    sfx.add(A["closest"] + 0.04, whoosh(1.5, 600, 2400, 0.3), 0.10)
    for j, td in enumerate(E["det3"]):
        sfx.add(td, fm_bell(hz(("A5", "C6", "E6")[j]), 2.2, 3.5, 2.5, 1.1, 0.25), 0.22, (-0.4, 0.4, 0.0)[j])
    sfx.add(E["det3"][-1] + 0.02, boom(1.2, 140, 60, 0.2), 0.18)
    sfx.add(A["k_word"], fm_bell(hz("D5"), 2.0, 2.0, 1.0, 1.2), 0.10)

    # ---------------- scene 4: the neighbours vote
    s4 = s[3]
    mus.add(s4 - 0.1, pad(Bbmaj7, tf - s4 + 0.3, bright=5, seed=6), 0.75)
    sfx.add(s4 + 0.05, whoosh(0.8, 200, 900, 0.6), 0.22)          # camera tilt / rise
    for j in range(3):
        tb = E["beam_t"][j]
        cyan = j < 2
        sfx.add(tb, whoosh(E["beam_dur"] + 0.05, 800, 4000, 0.9), 0.14, -0.3 if cyan else 0.3)
        notes = ("E6", "G6") if cyan else ("D5",)
        n = notes[j] if cyan else notes[0]
        sfx.add(tb + E["beam_dur"], fm_bell(hz(n), 2.0, 3.5 if cyan else 1.41, 2.0, 1.0, 0.3), 0.22,
                -0.3 if cyan else 0.3)
    tw = A["wins"]
    for k, n in enumerate(("F3", "A3", "C4", "F4", "A4", "C5")):
        mus.add(tw + 0.05, fm_bell(hz(n), 3.0, 1.0, 0.8, 1.6, 0.6), 0.09, (k - 2.5) * 0.25)
    sfx.add(tw + 0.05, whoosh(1.0, 300, 5000, 0.4), 0.22)
    sfx.add(tw + 0.1, shimmer(1.4, 20, 2500, 7000, 31), 0.28)
    sfx.add(tw + 0.1, boom(1.6, 90, 40, 0.2), 0.3)
    # freeze: the music stops (tape stop is applied in render()), a soft hit
    sfx.add(tf, boom(1.8, 70, 30, 0.35), 0.45)
    sfx.add(tf + 0.12, highpass(noise(int(0.25 * SR)), 2000) * np.exp(-np.arange(int(0.25 * SR)) / SR / 0.04), 0.08)

    # ---------------- scene 5: the unexpected twist
    # near silence, then a low drone and a rising tension tone
    n = int((E["t_rev"] - tu + 0.2) * SR)
    tt = np.arange(n) / SR
    drone = np.sin(2 * np.pi * hz("D1") * tt) + 0.5 * np.sin(2 * np.pi * hz("D2") * tt + 0.3)
    drone *= np.minimum(1, tt / 2.5) * 0.5
    mus.add(tu + 0.1, drone, 0.35)
    ten_f = hz("A4") * (1 + 0.06 * (tt / tt[-1]) ** 2)
    ten = np.sin(2 * np.pi * np.cumsum(ten_f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(ten_f) / SR)
    ten *= (tt / tt[-1]) ** 2.5 * 0.25
    mus.add(tu + 0.1, np.stack([ten, np.roll(ten, 400)], 1), 0.5)
    sfx.add(A["number"], tick(1400, 0.05), 0.12)
    # K roll 3 -> 7: ticks rising + ring expansion
    sfx.add(E["roll0"], whoosh(E["det7"][-1] - E["roll0"] + 0.2, 250, 3500, 0.85), 0.26)
    for j, td in enumerate(E["det7"]):
        sfx.add(td - 0.09, tick(1600 + 300 * j, 0.06), 0.26, -0.2 + 0.13 * j)
        sfx.add(td, fm_bell(hz(("D5", "C5", "Bb4", "A4")[j]), 1.8, 1.41, 2.0, 0.8, 0.3), 0.18, (0.4, -0.4, 0.3, -0.3)[j])
    sfx.add(E["det7"][-1], boom(1.6, 120, 40, 0.35), 0.45)
    mus.add(E["det7"][-1] - 0.1, pad(Asus, E["t_rev"] - E["det7"][-1] - 0.25, bright=3, attack=0.6, release=0.15,
                                     seed=7), 0.6)
    # the new votes
    for j in range(3, 7):
        tb = E["beam_t"][j]
        cyan = j == 6
        sfx.add(tb, whoosh(E["beam_dur"] + 0.05, 700, 3500, 0.9), 0.12, -0.3 if cyan else 0.3)
        n = "A6" if cyan else ("D5", "C5", "A4")[j - 3]
        sfx.add(tb + E["beam_dur"], fm_bell(hz(n), 1.8, 3.5 if cyan else 1.41, 2.0, 0.9, 0.3), 0.2,
                -0.3 if cyan else 0.3)
    # silence, then the reversal hits
    tr = E["t_rev"]
    sfx.add(tr - 0.45, reverse_swell(0.42), 0.35)
    sfx.add(tr, boom(3.0, 120, 28, 0.7), 0.95)
    for k, n in enumerate(("D2", "A2", "D3", "F3", "A3", "D4")):
        mus.add(tr, fm_bell(hz(n), 4.0, 1.0, 1.4, 2.2, 0.8), 0.12, (k - 2.5) * 0.25)
    sfx.add(tr, shimmer(1.6, 22, 1800, 5000, 41), 0.25)
    mus.add(tr + 0.05, pad([hz(x) for x in ("D2", "A2", "D3", "F3", "A3", "E4")], s[5] - tr + 0.2, bright=6,
                           attack=0.05, release=1.2, seed=8), 1.0)
    # statement hits + pulse
    for tt0 in (A["same"], A["diffk"], A["completely"]):
        sfx.add(tt0 - 0.02, boom(0.9, 150, 70, 0.15), 0.22)
    t = tr + 0.4
    k = 0
    while t < s[5] - 0.1:
        mus.add(t, lowpass(pluck(hz("D2") if k % 4 else hz("D3"), 0.4, 1.5, 0.12), 1800), 0.18)
        t += beat
        k += 1

    # ---------------- scene 6: the invisible classification map
    s6 = s[5]
    prog = [(Dm9, 2.6), (Bbmaj7, 2.4), (Fmaj7, 2.4), (C6, 2.6)]
    t = s6 - 0.2
    for ch, d in prog:
        mus.add(t, pad(ch, d + 0.3, bright=7, attack=0.8, release=1.6, seed=int(t * 10)), 1.0)
        t += d
    # arpeggio
    arp = {0: ("D4", "A4", "E5", "F5"), 1: ("D4", "F4", "A4", "D5"), 2: ("C4", "F4", "A4", "E5"), 3: ("C4", "E4", "G4",
                                                                                                      "D5")}
    t = A["smaller"] - 0.2
    k = 0
    while t < s[6] + 0.1:
        idx = min(3, int((t - (s6 - 0.2)) / 2.5))
        n = arp[idx][k % 4]
        g = 0.07 + 0.05 * min(1, (t - s6) / 4)
        mus.add(t, pluck(hz(n) * (2 if k % 8 >= 4 else 1), 0.7, 2.2, 0.22), g, 0.5 if k % 2 else -0.5)
        t += beat / 2
        k += 1
    sfx.add(s6 + 0.65, shimmer(1.0, 40, 3000, 8000, 51), 0.18)            # query points appear
    sfx.add(E["t_reveal0"], whoosh(2.0, 150, 4500, 0.6), 0.3)            # liquid reveal
    sfx.add(E["t_reveal0"] + 0.2, shimmer(2.0, 25, 1500, 6000, 52), 0.3)
    for (tm, k0, k1) in E["k_morph"]:
        sfx.add(tm - 0.5, reverse_swell(0.5), 0.2)
        sfx.add(tm, fm_bell(hz({3: "A5", 7: "C6", 15: "E6"}[k1]), 2.2, 2.0, 1.5, 1.2, 0.4), 0.16)
        sfx.add(tm, whoosh(0.9, 400, 3000, 0.3), 0.14)
    sfx.add(A["individual"] - 0.05, fm_bell(hz("F#5"), 1.5, 3.5, 1.5, 0.7), 0.1, -0.3)
    sfx.add(A["but"] + 0.1, fm_bell(hz("Bb3"), 2.5, 1.41, 1.8, 1.4), 0.14, 0.3)

    # ---------------- scene 7: the big revelation
    s7 = s[6]
    mus.add(s7 - 0.1, pad(Gm9, 2.2, bright=5, seed=71), 0.8)
    mus.add(s7 + 2.0, pad(Bbmaj7, 2.6, bright=5, seed=72), 0.8)
    mus.add(s7 + 4.4, pad(Asus, 2.3, bright=5, seed=73), 0.8)
    t = s7 + 0.3
    k = 0
    while t < s[7] - 0.2:
        mus.add(t, lowpass(pluck(hz("D3") if k % 4 != 2 else hz("A2"), 0.4, 1.6, 0.14), 2200), 0.12)
        t += beat
        k += 1
    sfx.add(E["demo_drop"], boom(1.2, 130, 50, 0.25), 0.3)
    sfx.add(E["demo_drop"], fm_bell(hz("A5"), 1.6, 3.5, 1.5, 0.8), 0.1)
    for j, ts in enumerate(E["steps"]):
        sfx.add(ts, fm_bell(hz(("D5", "F5", "A5", "D6")[j]), 2.0, 2.0, 1.6, 1.0, 0.3), 0.2, (-0.3, -0.1, 0.1, 0.3)[j])
        sfx.add(ts, tick(2600, 0.04), 0.06)
    for k, n in enumerate(("D3", "A3", "D4", "F4", "A4")):
        mus.add(A["thats"] + 0.05, fm_bell(hz(n), 3.0, 1.0, 0.8, 1.5, 0.6), 0.08, (k - 2) * 0.3)

    # ---------------- scene 8: the follow-worthy ending
    s8 = s[7]
    mus.add(s8 - 0.2, pad(Fmaj9, 3.2, bright=8, attack=1.0, release=1.6, seed=81), 1.1)
    mus.add(s8 + 2.8, pad(Dm9, T - s8 - 2.8 + 0.1, bright=6, attack=1.2, release=0.8, seed=82), 0.9)
    sfx.add(s8 + 0.9, whoosh(2.2, 200, 5000, 0.5), 0.25)
    sfx.add(s8 + 1.0, shimmer(3.5, 26, 2000, 7500, 61), 0.32)
    sfx.add(A["follow"] + 0.05, boom(2.0, 80, 32, 0.3), 0.35)
    for k, n in enumerate(("F4", "A4", "C5", "E5", "G5", "A5", "C6", "E6")):
        sfx.add(s8 + 1.3 + 0.16 * k, fm_bell(hz(n), 2.2, 2.0, 1.2, 1.0, 0.3), 0.08, (k - 3.5) * 0.2)
    return mus, sfx


def tape_stop(x, t0, length=0.42):
    """Pitch-down stop of the music bus at t0, silence afterwards."""
    i0 = int(t0 * SR)
    n = int(length * SR)
    tau = np.arange(n) / SR
    rate = (1 - tau / length) ** 1.6
    pos = i0 + np.cumsum(rate)
    seg = np.stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in range(2)], 1)
    seg *= np.linspace(1, 0, n)[:, None] ** 0.5
    y = x.copy()
    y[i0:i0 + n] = seg
    return y


def true_peak_env(x, os_=4):
    """Per-sample peak of the 4x-oversampled signal (inter-sample peaks, as in BS.1770)."""
    from scipy.signal import resample_poly
    up = resample_poly(x, os_, 1, axis=0)
    return np.abs(up[:len(x) * os_]).reshape(len(x), os_, -1).max(axis=(1, 2))


def limiter(x, ceiling=0.89, look=0.004, release=0.08):
    a = true_peak_env(x)
    la = int(look * SR)
    # peak hold over the look-ahead window
    from scipy.ndimage import maximum_filter1d
    pk = maximum_filter1d(a, size=2 * la + 1)
    g = np.minimum(1, ceiling / np.maximum(pk, 1e-9))
    # smooth release
    out = np.empty_like(g)
    c = np.exp(-1 / (release * SR))
    cur = 1.0
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * c
        out[i] = cur
    return x * out[:, None]


def render():
    import pyloudnorm as pyln
    tl = Timeline()
    E = tl.E
    T = tl.duration
    mus, sfx = compose(tl)
    ir = reverb_ir(2.8)
    m = apply_reverb(mus.x, ir, 0.42)
    fx = apply_reverb(sfx.x, ir, 0.30)
    # the music pauses at the freeze ("BUT WAIT") and restarts with the twist
    m = tape_stop(m, E["t_freeze"], 0.42)
    i0 = int((E["t_freeze"] + 0.42) * SR)
    i1 = int((E["t_unfreeze"] + 0.05) * SR)
    m[i0:i1] = 0
    # fades
    n = int(T * SR)
    m, fx = m[:n], fx[:n]
    fo = int(0.5 * SR)
    m[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    fx[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    # voice
    v, sr = sf.read(os.path.join(BUILD, "narration.wav"))
    assert sr == SR
    v = v[:n]
    if len(v) < n:
        v = np.pad(v, (0, n - len(v)))
    v = highpass(v, 80)
    # gentle presence boost + compression-ish levelling on the voice
    pres = highpass(v, 2500) * 0.18
    v = v + pres
    venv = np.abs(v)
    w = int(0.03 * SR)
    venv = np.convolve(venv, np.ones(w) / w, mode="same")
    venv = np.maximum.accumulate(venv[::-1])[::-1] * 0 + venv
    rel = int(0.35 * SR)
    sm = np.convolve(venv, np.ones(rel) / rel, mode="same")
    duck = np.clip(sm / (sm.max() * 0.25), 0, 1)
    m = m * (1 - 0.55 * duck)[:, None]
    fx = fx * (1 - 0.25 * duck)[:, None]
    # balance: music bed ~ -12 dB under the voice, effects in between
    meter = pyln.Meter(SR)
    lv = meter.integrated_loudness(v)
    lm = meter.integrated_loudness(m)
    lf = meter.integrated_loudness(fx)
    m = m * 10 ** ((lv - 12.0 - lm) / 20)
    fx = fx * 10 ** ((lv - 9.0 - lf) / 20)
    voice = np.stack([v, v], 1)
    mix = voice + m + fx
    # master: loudness -14 LUFS, then a true-peak limiter at -1.5 dBTP (headroom for AAC encoding)
    l = meter.integrated_loudness(mix)
    mix = mix * 10 ** ((-14.0 - l) / 20)
    mix = limiter(mix, 10 ** (-1.5 / 20))
    print(f"voice {lv:.1f} LUFS, music {lm:.1f}, sfx {lf:.1f}; final {meter.integrated_loudness(mix):.2f} LUFS, "
          f"sample peak {20 * np.log10(np.abs(mix).max()):.2f} dBFS, "
          f"true peak {20 * np.log10(true_peak_env(mix).max()):.2f} dBTP")
    sf.write(os.path.join(BUILD, "music.wav"), (m / max(1e-9, np.abs(m).max()) * 0.8).astype(np.float32), SR)
    sf.write(os.path.join(BUILD, "sfx.wav"), (fx / max(1e-9, np.abs(fx).max()) * 0.8).astype(np.float32), SR)
    sf.write(os.path.join(BUILD, "mix.wav"), mix.astype(np.float32), SR)


if __name__ == "__main__":
    render()
