"""Build SRT subtitles from the real narration clip timings."""
import json

TL = json.load(open("src/timeline.json"))
D = json.load(open("build/vo_durations.json"))

# Long lines are split into two caption cards, timed in proportion to their length.
SPLITS = {
    "s2a": ["Imagine every possible combination of model parameters,", "forming a landscape of errors."],
    "s2b": ["Higher means worse predictions.", "Lower means better."],
    "s3a": ["The gradient tells the model which direction", "increases its error fastest."],
    "s4c": ["Too large, and it can overshoot,", "or even diverge."],
    "s4d": ["The right learning rate helps the model", "converge efficiently."],
    "s5b": ["Predictions improve, errors shrink,", "and the model gradually learns from the data."],
    "s7a": ["Follow Curious Data Scientist", "to see machine learning differently."],
}
# Short scene-6 words are merged into readable cards
MERGE = [["s6a", "s6b"], ["s6c"], ["s6d", "s6e"], ["s6f"]]


def wrap(p, n=38):
    """Split a caption into single-line cards of at most n characters (at a comma or space)."""
    if len(p) <= n:
        return [p]
    mid = len(p) // 2
    cands = [i for i, ch in enumerate(p) if ch == ' ']
    commas = [i + 1 for i, ch in enumerate(p) if ch == ',' and abs(i - mid) < len(p) * 0.3]
    cut = min(commas or cands, key=lambda i: abs(i - mid))
    return wrap(p[:cut].strip(), n) + wrap(p[cut:].strip(), n)


def ts(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


cues = []
merged = {k for g in MERGE for k in g}
for key, t0 in TL["vo"].items():
    if key in merged:
        continue
    dur = D[key]["dur"]
    parts = []
    for p in SPLITS.get(key, [D[key]["text"]]):
        parts += wrap(p)
    total = sum(len(p) for p in parts)
    t = t0
    for p in parts:
        d = dur * len(p) / total
        cues.append((t, t + d, p))
        t += d
for g in MERGE:
    t0 = TL["vo"][g[0]]
    t1 = TL["vo"][g[-1]] + D[g[-1]]["dur"]
    cues.append((t0, t1, " ".join(D[k]["text"] for k in g)))
cues.sort()
with open("subtitles/gradient_descent.srt", "w") as f:
    for i, (a, b, s) in enumerate(cues, 1):
        nxt = cues[i][0] - 0.02 if i < len(cues) else b + 0.5
        f.write(f"{i}\n{ts(a)} --> {ts(min(b + 0.25, nxt))}\n{s}\n\n")
print(len(cues), "cues")
