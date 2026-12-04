"""Generate the narration with Kokoro (neural TTS) and time every word with Whisper.

Outputs (in build/):
  narration.wav     - the full narration track, 48 kHz mono
  narration.json    - per-line start/end and per-word timestamps (seconds)

The animation timeline is derived from narration.json, so the voice is
generated first and the pictures are timed to it.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from narration import LINES, VOICE, LANG, LEAD_IN, TAIL  # noqa: E402

BUILD = os.path.join(HERE, "..", "build")
MODELS = os.environ.get("KOKORO_MODELS", os.path.join(HERE, "..", "models"))
SR = 48000


def trim(x, sr, thresh_db=-45, pad=0.03):
    """Trim leading/trailing silence, keeping a short pad."""
    env = np.abs(x)
    win = int(0.01 * sr)
    env = np.convolve(env, np.ones(win) / win, mode="same")
    thr = 10 ** (thresh_db / 20) * env.max()
    idx = np.where(env > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(pad * sr))
    b = min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]


def main():
    from kokoro_onnx import Kokoro
    os.makedirs(BUILD, exist_ok=True)
    kok = Kokoro(os.path.join(MODELS, "kokoro-v1.0.onnx"), os.path.join(MODELS, "voices-v1.0.bin"))

    clips = []
    for lid, text, speed, pause in LINES:
        samples, sr = kok.create(text, voice=VOICE, speed=speed, lang=LANG)
        x = np.asarray(samples, dtype=np.float64)
        x = resample_poly(x, SR, sr)            # 24 kHz -> 48 kHz
        x = trim(x, SR)
        # 8 ms fades so clip edges never click
        f = int(0.008 * SR)
        x[:f] *= np.linspace(0, 1, f)
        x[-f:] *= np.linspace(1, 0, f)
        clips.append((lid, text, x, pause))
        sf.write(os.path.join(BUILD, f"line_{lid}.wav"), x.astype(np.float32), SR)
        print(f"{lid:10s} {len(x)/SR:5.2f}s  {text}")

    total = LEAD_IN + sum(len(c[2]) / SR + c[3] for c in clips) + TAIL
    track = np.zeros(int(total * SR) + SR)
    t = LEAD_IN
    meta = []
    for lid, text, x, pause in clips:
        i = int(round(t * SR))
        track[i:i + len(x)] += x
        meta.append({"id": lid, "text": text, "start": round(t, 4), "end": round(t + len(x) / SR, 4)})
        t += len(x) / SR + pause
    end = t + TAIL
    track = track[: int(end * SR)]
    peak = np.abs(track).max()
    track = track / peak * 0.89  # -1 dBFS peak; loudness is set in the mix
    sf.write(os.path.join(BUILD, "narration.wav"), track.astype(np.float32), SR)

    # Word timestamps with Whisper, run per line (exact boundaries, and a
    # transcript we can check against the script).
    from faster_whisper import WhisperModel
    wm = WhisperModel("small.en", device="cpu", compute_type="int8")
    for m, (lid, text, x, pause) in zip(meta, clips):
        a16 = resample_poly(x, 16000, SR).astype(np.float32)
        segs, _ = wm.transcribe(a16, language="en", word_timestamps=True, beam_size=5,
                                initial_prompt="K-Nearest Neighbors, cyan, orange, AI.")
        words = []
        heard = []
        for s in segs:
            heard.append(s.text.strip())
            for w in s.words:
                words.append({"w": w.word.strip(), "start": round(m["start"] + w.start, 4),
                              "end": round(m["start"] + w.end, 4)})
        m["heard"] = " ".join(heard)
        m["words"] = words
        print(f"  heard: {m['heard']}")

    out = {"sr": SR, "duration": round(end, 4), "voice": VOICE, "lines": meta}
    with open(os.path.join(BUILD, "narration.json"), "w") as fh:
        json.dump(out, fh, indent=1)
    print(f"total duration {end:.2f}s")


if __name__ == "__main__":
    main()
