"""Original score + sound design + narration mix, synthesised from scratch.

Every sound is generated here with NumPy (no samples, no third-party assets),
timed from src/timeline.json and build/sim.json so effects land on the exact
frames where the visuals change.  Output: audio/mix.wav (48 kHz stereo) and
audio/narration.wav (voice only).
"""
import json
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve

SR = 48000
TL = json.load(open("src/timeline.json"))
SIM = json.load(open("build/sim.json"))
DUR = TL["duration"]
N = int(DUR * SR)
EV, VO = TL["events"], TL["vo"]
rng = np.random.default_rng(42)


def t_axis(d):
    return np.arange(int(d * SR)) / SR


def env_adsr(n, a, r, curve=3.0):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** curve
    return e


def place(buf, sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[0]: return
    sig = sig[: buf.shape[0] - i]
    l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    if sig.ndim == 1:
        buf[i:i + len(sig), 0] += sig * gain * l
        buf[i:i + len(sig), 1] += sig * gain * r
    else:
        buf[i:i + len(sig)] += sig * gain


def add(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o


def lp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), 'low', output='sos'), x, axis=0)


def hp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), 'high', output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x, axis=0)


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def reverb(x, secs=2.8, mix=0.3, seed=1):
    r = np.random.default_rng(seed)
    n = int(secs * SR)
    tt = np.arange(n) / SR
    ir = np.stack([r.standard_normal(n), r.standard_normal(n)], 1) * np.exp(-tt * 6.9 / secs)[:, None]
    ir = lp(ir, 7000)
    ir /= np.sqrt((ir ** 2).sum(0))
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return x * (1 - mix) + wet * mix * 1.4


# ------------------------------------------------------------------ music
def pad_voice(f, d, bright=1.0):
    t = t_axis(d)
    s = np.zeros_like(t)
    for det in (-0.12, 0.0, 0.11):             # detuned unison (chorus)
        ff = f * 2 ** (det / 12)
        ph = rng.uniform(0, 2 * np.pi)
        for h in range(1, 9):
            s += np.sin(2 * np.pi * ff * h * t + ph * h) / h ** (1.6 - 0.4 * bright)
    return s / 6


def music():
    out = np.zeros((N, 2))
    # chords (MIDI) — A minor colour, warm and curious
    prog = [
        (0.0, [45, 57, 60, 64, 71]),      # Am(add9)
        (4.0, [41, 53, 57, 60, 64]),      # Fmaj7
        (8.3, [48, 55, 59, 64, 67]),      # Cmaj7
        (12.6, [43, 55, 59, 62, 69]),     # G6/9
        (16.4, [45, 57, 60, 64, 71]),     # Am9
        (20.2, [41, 53, 57, 60, 67]),     # Fmaj9
        (24.6, [43, 50, 59, 62, 66]),     # G/B colour
        (28.6, [48, 55, 60, 64, 71]),     # Cmaj7
        (33.4, [45, 57, 60, 64, 72]),     # Am
        (37.7, [41, 53, 60, 64, 69]),     # F(add9)
        (42.0, [43, 55, 62, 67, 71]),     # G
        (45.6, [40, 52, 59, 64, 67]),     # Em7
        (49.2, [41, 53, 57, 64, 72]),     # Fmaj7 -> lift
        (51.6, [48, 55, 60, 64, 67, 72]), # C major resolve
    ]
    for i, (t0, notes) in enumerate(prog):
        t1 = prog[i + 1][0] if i + 1 < len(prog) else DUR
        d = t1 - t0 + 1.6
        bright = 0.6 + 0.4 * np.sin(np.pi * min(1, t0 / DUR))
        for j, m in enumerate(notes):
            v = pad_voice(midi(m), d, bright) * env_adsr(int(d * SR), 1.2, 1.6, 1.5)
            g = 0.055 if j else 0.07
            place(out, v, t0, g, pan=(j - 2) * 0.25)
        # sub bass
        tt = t_axis(d)
        sub = np.sin(2 * np.pi * midi(notes[0] - 12) * tt) * env_adsr(len(tt), 0.6, 1.4)
        place(out, sub, t0, 0.10)
    out = lp(out, 3200)
    # gentle pulse/arp in the experiment and learning scenes (builds momentum)
    arp_notes = [69, 72, 76, 79, 76, 72]
    step = 60 / 104 / 2
    t = 20.6
    k = 0
    while t < 41.6:
        chord_idx = max(i for i, (tc, _) in enumerate(prog) if tc <= t)
        base = prog[chord_idx][1]
        m = base[1 + (k % (len(base) - 1))] + 12
        d = 0.5
        tt = t_axis(d)
        pl = (np.sin(2 * np.pi * midi(m) * tt) + 0.3 * np.sin(2 * np.pi * midi(m) * 2 * tt)) * np.exp(-tt * 9)
        ramp = 0.5 + 0.5 * min(1, (t - 20.6) / 6)
        fade = 1 - max(0, (t - 40.0) / 1.6)
        place(out, pl, t, 0.035 * ramp * fade, pan=0.4 * np.sin(k * 1.3))
        t += step
        k += 1
    # end bell chord
    for j, m in enumerate([72, 76, 79, 84, 88]):
        tt = t_axis(4.5)
        f = midi(m)
        bell = sum(np.sin(2 * np.pi * f * r * tt) * a for r, a in ((1, 1), (2.01, 0.4), (3.0, 0.2), (4.2, 0.1))) * np.exp(-tt * 1.3)
        place(out, bell, 51.25 + j * 0.06, 0.03, pan=(j - 2) * 0.3)
    out = reverb(out, 3.2, 0.35, 1)
    # global music envelope: soft start (with first frame impact), outro fade that lands for the loop
    g = np.ones(N)
    tt = np.arange(N) / SR
    g *= np.clip(tt / 0.25, 0, 1)
    g *= np.clip((DUR - tt) / 1.4, 0, 1) ** 0.7
    return out * g[:, None]


# ------------------------------------------------------------------ sound effects
def noise(d):
    return rng.standard_normal(int(d * SR))


def whoosh(d=1.2, f0=300, f1=4000, peak=0.6):
    n = int(d * SR)
    x = noise(d)
    # time-varying band via crossfaded bandpasses
    out = np.zeros(n)
    segs = 12
    for s in range(segs):
        f = f0 * (f1 / f0) ** (s / (segs - 1))
        y = bp(x, f * 0.7, min(f * 1.4, 20000))
        w = np.exp(-((np.arange(n) / n - s / (segs - 1)) ** 2) / 0.012)
        out += y * w
    tt = np.arange(n) / n
    e = np.where(tt < peak, (tt / peak) ** 2, ((1 - tt) / (1 - peak)) ** 1.5)
    return out * e / (np.abs(out).max() + 1e-9)


def sparkle(f, d=0.18):
    tt = t_axis(d)
    return np.sin(2 * np.pi * f * tt) * np.exp(-tt * 28) * (1 - np.exp(-tt * 900))


def tick(f=1800, d=0.09, body=0.0):
    tt = t_axis(d)
    s = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 60)
    s += 0.5 * np.sin(2 * np.pi * f * 1.5 * tt) * np.exp(-tt * 80)
    if body:
        s += body * np.sin(2 * np.pi * 160 * tt) * np.exp(-tt * 30)
    return s * (1 - np.exp(-tt * 2000))


def glide(f0, f1, d=0.6):
    tt = t_axis(d)
    f = f0 * (f1 / f0) ** (tt / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.25 * np.sin(2 * ph)) * env_adsr(len(tt), 0.02, d * 0.7, 2)


def chime(f=880, d=1.6):
    tt = t_axis(d)
    s = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * k) for r, a, k in ((1, 1, 2.5), (2.0, 0.5, 3.5), (3.01, 0.25, 5), (5.4, 0.12, 8)))
    return s * (1 - np.exp(-tt * 600))


def thud(f=70, d=0.5):
    tt = t_axis(d)
    fr = f * (1 + 1.5 * np.exp(-tt * 25))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 9)


def buzz(d=0.5):
    tt = t_axis(d)
    s = np.sign(np.sin(2 * np.pi * 110 * tt)) * 0.3 + np.sin(2 * np.pi * 116 * tt)
    return lp(s, 1200) * env_adsr(len(tt), 0.01, 0.35)


def riser(d, f0=200, f1=3000):
    x = whoosh(d, f0, f1, peak=0.97)
    tt = t_axis(d)
    sh = sum(np.sin(2 * np.pi * (1200 + 600 * k) * tt * (1 + tt / d)) for k in range(4)) * (tt / d) ** 2 * 0.15
    return x + sh


def sfx():
    out = np.zeros((N, 2))
    ev = []  # for the cue sheet
    # --- scene 1: scroll-stopping impact + particles forming
    place(out, thud(48, 1.4), 0.0, 0.55); ev.append((0.0, 'opening impact'))
    place(out, whoosh(2.8, 150, 6000, 0.8), 0.0, 0.18)
    for i in range(140):           # particle formation: density follows the formation curve
        u = rng.beta(2, 2.2)
        t = 0.1 + u * 2.7
        place(out, sparkle(rng.uniform(2500, 7000)), t, 0.035, pan=rng.uniform(-0.9, 0.9))
    ev.append((0.1, 'particle formation shimmer'))
    place(out, chime(1318.5, 1.8), 1.6, 0.10); ev.append((1.6, 'golden sphere appears'))
    place(out, whoosh(1.6, 200, 3000, 0.75), 2.4, 0.22); ev.append((2.4, 'camera rush'))
    # --- scene 2
    for i in range(3): place(out, sparkle(2200 + i * 400, 0.12), 4.6 + i * 0.35, 0.05)
    place(out, glide(300, 180, 0.5), 5.6, 0.06); ev.append((5.6, 'error measured'))
    place(out, whoosh(2.0, 120, 2500, 0.6), 6.4, 0.26); ev.append((6.4, 'transform into loss landscape'))
    for i in range(8): place(out, tick(2600 + 300 * (i % 3), 0.05), 7.4 + i * 0.14, 0.05, pan=rng.uniform(-.6, .6))
    place(out, add(thud(90, 0.4), tick(1400, 0.1)), 8.5, 0.25); ev.append((8.5, 'random initialisation lands'))
    place(out, glide(500, 700, 1.0), 9.6, 0.03)
    place(out, glide(400, 260, 1.0), 10.95, 0.03)
    # --- scene 3
    place(out, whoosh(1.2, 300, 2500, 0.6), 12.6, 0.18); ev.append((12.6, 'move in to the sphere'))
    place(out, glide(420, 1250, 0.7), 13.2, 0.10); ev.append((13.2, 'gradient vector'))
    place(out, glide(1250, 420, 0.7), 17.35, 0.10); ev.append((17.35, 'negative gradient vector'))
    for k in range(EV["s3_steps"]):
        place(out, tick(1500 - 120 * k, 0.12, 0.6), EV["s3_step_start"] + k * EV["s3_step_dur"] + 0.03, 0.22)
    ev.append((EV["s3_step_start"], 'parameter updates (3 steps)'))
    # --- scene 4
    place(out, whoosh(1.5, 150, 3000, 0.7), 20.2, 0.22); ev.append((20.2, 'surface morphs to real MSE'))
    place(out, whoosh(0.9, 800, 6000, 0.5), 21.6, 0.18); ev.append((21.6, 'split into three worlds'))
    Ll = SIM["cmp"]["large"]["loss"]
    for k in range(EV["cmp_steps"]):
        t = EV["cmp_start"] + k * EV["cmp_step"]
        place(out, tick(2300, 0.06), t, 0.06, pan=-0.2)                    # synchronized update tick
        if Ll[k + 1] > Ll[k] * 1.02:                                       # overshoot growing
            place(out, thud(58 + 4 * (k % 3), 0.3), t + 0.02, 0.10 + 0.004 * k, pan=0.2)
    ev.append((EV["cmp_start"], 'learning-rate experiment: 30 synchronized update ticks + overshoot thuds'))
    place(out, chime(1046.5, 2.0), 29.0, 0.07); ev.append((29.0, 'just-right highlight'))
    place(out, buzz(0.45), 32.05, 0.06); ev.append((32.05, 'diverged'))
    place(out, chime(1318.5, 2.0) + 0.6 * chime(1975.5, 2.0), 32.2, 0.09); ev.append((32.2, 'converged'))
    # --- scene 5
    place(out, whoosh(1.4, 200, 4000, 0.6), 33.4, 0.2); ev.append((33.4, 'transition to regression'))
    for i in range(24): place(out, sparkle(1800 + 90 * i, 0.12), 33.9 + i * 0.025, 0.03)
    Lf = SIM["fit"]["loss"]
    for k in range(EV["fit_steps"]):
        frac = (Lf[k] - Lf[-1]) / (Lf[0] - Lf[-1])
        place(out, tick(900 + 1300 * (1 - frac), 0.07), EV["fit_start"] + k * EV["fit_step"], 0.07 + 0.05 * frac)
    ev.append((EV["fit_start"], 'fit updates; tick pitch rises as loss falls'))
    tconv = EV["fit_start"] + EV["fit_steps"] * EV["fit_step"]
    place(out, chime(880, 2.2) + 0.5 * chime(1318.5, 2.2), tconv - 0.05, 0.08); ev.append((tconv, 'fit converged'))
    # --- scene 6
    place(out, riser(3.6, 200, 2600), 42.6, 0.10); ev.append((42.6, 'particles rise into network'))
    place(out, add(thud(55, 1.0), 0.5 * chime(659.3, 1.4)), 46.2, 0.18); ev.append((46.2, 'network formed'))
    for i, tw in enumerate(EV["word_times"]):
        place(out, chime([880, 987.8, 1046.5, 1174.7, 1318.5][i], 0.9), tw, 0.07)
    ev.append((EV["word_times"][0], 'word sync bells x5'))
    place(out, add(thud(45, 1.2), whoosh(0.8, 2000, 9000, 0.3) * 0.4), 47.95, 0.22); ev.append((47.95, "that's gradient descent"))
    # --- scene 7
    place(out, whoosh(2.5, 200, 5000, 0.5), 49.3, 0.2); ev.append((49.3, 'landscape becomes a galaxy'))
    place(out, sparkle(3500, 0.3) + sparkle(5200, 0.3), 51.2, 0.06); ev.append((51.2, 'brand reveal'))
    place(out, whoosh(1.8, 400, 4000, 0.9), DUR - 1.8, 0.10); ev.append((DUR - 1.8, 'loop whoosh into opening'))
    return reverb(out, 1.6, 0.22, 2), ev


# ------------------------------------------------------------------ narration
def narration():
    out = np.zeros((N, 2))
    for key, t0 in VO.items():
        x, sr = sf.read(f"audio/vo_{key}.wav")
        x = resample_poly(x, SR, sr)
        x = hp(x, 80)
        # light de-essing-ish tilt + presence
        x = x + 0.25 * bp(x, 2500, 5000)
        place(out, x, t0, 1.0)
    out = reverb(out, 0.6, 0.06, 3)
    return out


def main():
    vo = narration()
    mus = music()
    fx, ev = sfx()
    # sidechain duck the music under the voice
    env = np.abs(vo).max(1)
    win = int(0.25 * SR)
    env = np.convolve(env, np.ones(win) / win, mode='same')
    env = np.clip(env / (env.max() * 0.25), 0, 1)
    duck = 1 - 0.7 * env
    fxduck = 1 - 0.45 * env
    mix = vo * 1.0 + mus * duck[:, None] * 0.55 + fx * fxduck[:, None] * 0.5
    mix /= np.abs(mix).max() / 0.89
    sf.write("audio/mix_raw.wav", mix.astype(np.float32), SR, subtype='FLOAT')
    v = vo / (np.abs(vo).max() / 0.89)
    sf.write("audio/narration.wav", v.astype(np.float32), SR, subtype='PCM_24')
    sf.write("audio/music_only.wav", (mus / np.abs(mus).max() * 0.8).astype(np.float32), SR, subtype='PCM_24')
    with open("build/sfx_cues.txt", "w") as f:
        for t, d in sorted(ev):
            f.write(f"{t:6.2f}s  {d}\n")
    print("ok", mix.shape)


if __name__ == "__main__":
    main()
