"""Timing: every animation event is anchored to a word of the narration.

build/narration.json holds Whisper word timestamps; this module turns them
into named anchors, scene windows and caption chunks (also used for the SRT).
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "..", "build")

NUM = {"4": "four", "3": "three", "2": "two", "1": "one", "7": "seven"}


def norm(w):
    w = w.lower().strip()
    w = NUM.get(w.strip(".,!?"), w)
    return re.sub(r"[^a-z0-9']", "", w)


class Timeline:
    def __init__(self, path=None):
        path = path or os.path.join(BUILD, "narration.json")
        with open(path) as fh:
            self.n = json.load(fh)
        self.duration = self.n["duration"]
        self.lines = {l["id"]: l for l in self.n["lines"]}
        self._align()
        L = self.lines
        w = self.word
        A = {}
        A["hook"], A["hook_end"] = L["hook"]["start"], L["hook"]["end"]
        A["golden"] = w("golden", "golden")
        A["two_groups"] = w("golden", "two")
        A["groups"] = w("golden", "groups")
        A["which"], A["which_end"] = L["which"]["start"], L["which"]["end"]
        A["knn"] = L["knn"]["start"]
        A["measures"] = w("knn", "measures")
        A["distances"] = w("knn", "distances")
        A["knn_end"] = L["knn"]["end"]
        A["closest"] = L["closest"]["start"]
        A["k_word"] = w("closest", "k")
        A["closest_end"] = L["closest"]["end"]
        A["two"] = L["two"]["start"]
        A["two_cyan"] = w("two", "cyan")
        A["one"] = L["one"]["start"]
        A["one_orange"] = w("one", "orange")
        A["wins"], A["wins_end"] = L["wins"]["start"], L["wins"]["end"]
        A["change"], A["change_end"] = L["change"]["start"], L["change"]["end"]
        A["change_w"] = w("change", "change")
        A["number"] = w("change", "number")
        A["four"] = L["four"]["start"]
        A["four_orange"] = w("four", "orange")
        A["three"] = w("four", "three")
        A["three_cyan"] = w("four", "cyan")
        A["four_end"] = L["four"]["end"]
        A["same"] = L["same"]["start"]
        A["diffk"] = w("same", "different")
        A["completely"] = w("same", "completely")
        A["same_end"] = L["same"]["end"]
        A["smaller"] = L["smaller"]["start"]
        A["individual"] = w("smaller", "individual")
        A["smaller_end"] = L["smaller"]["end"]
        A["larger"] = L["larger"]["start"]
        A["smoother"] = w("larger", "smoother")
        A["but"] = w("larger", "but")
        A["patterns"] = w("larger", "patterns")
        A["larger_end"] = L["larger"]["end"]
        A["training"] = L["training"]["start"]
        A["stored"] = L["stored"]["start"]
        A["examples"] = w("stored", "examples")
        A["distances2"] = w("stored", "distances")
        A["votes"] = w("stored", "votes")
        A["thats"], A["thats_end"] = L["thats"]["start"], L["thats"]["end"]
        A["follow"], A["follow_end"] = L["follow"]["start"], L["follow"]["end"]
        A["curious"] = w("follow", "curious")
        A["alive"] = w("follow", "alive")
        A["end"] = self.duration
        self.A = A
        # scene windows
        self.scenes = [
            ("1 The impossible prediction", 0.0, A["hook_end"] + 0.3),
            ("2 The unknown point", A["hook_end"] + 0.3, A["knn"] - 0.2),
            ("3 Finding the nearest neighbours", A["knn"] - 0.2, A["two"] - 0.25),
            ("4 The neighbours vote", A["two"] - 0.25, A["change"]),
            ("5 The unexpected twist", A["change"], A["smaller"] - 0.6),
            ("6 The invisible classification map", A["smaller"] - 0.6, A["training"] - 0.35),
            ("7 The big revelation", A["training"] - 0.35, A["follow"] - 0.45),
            ("8 The follow-worthy ending", A["follow"] - 0.45, self.duration),
        ]
        self.captions = self._chunks()
        self.E = self._events()

    def _events(self):
        """Derived event times shared by the picture and the sound."""
        A = self.A
        E = {}
        E["s"] = [x[1] for x in self.scenes] + [self.duration]
        E["t_land"] = 1.9
        E["t_freeze"] = A["wins_end"] + 0.08
        E["t_unfreeze"] = A["change"] - 0.05
        E["det3"] = [A["closest"] + 0.66, A["closest"] + 1.10, A["closest"] + 1.55]
        E["roll0"] = A["change_end"] + 0.05
        E["det7"] = [E["roll0"] + 0.22 + 0.43 * i for i in range(4)]
        E["t_rev"] = A["four_end"] - 0.12
        E["k_morph"] = [(A["larger"] - 0.6, 1, 3), (A["larger"] + 0.62, 3, 7), (A["smoother"] - 0.25, 7, 15)]
        E["t_reveal0"] = A["smaller"] + 0.55
        E["beam_t"] = {0: A["two"] + 0.08, 1: A["two_cyan"] + 0.02, 2: A["one_orange"] - 0.28,
                       3: A["four"] + 0.27, 4: A["four"] + 0.49, 5: A["four"] + 0.71, 6: A["three_cyan"] - 0.38}
        E["beam_dur"] = 0.38
        E["steps"] = [A["distances2"] - 0.1, A["distances2"] + 0.35, A["votes"] - 0.05, A["votes"] + 0.42]
        E["demo_drop"] = A["stored"] + 0.55
        return E

    # --- align script words with Whisper word timings
    def _align(self):
        for l in self.n["lines"]:
            ww = []
            for x in l["words"]:
                if x["w"].startswith("-") and ww:
                    ww[-1] = {"w": ww[-1]["w"] + x["w"], "start": ww[-1]["start"], "end": x["end"]}
                else:
                    ww.append(dict(x))
            script = l["text"].replace("...", " ").split()
            if len(script) != len(ww):
                # fall back: spread script words across the line
                n = len(script)
                d = (l["end"] - l["start"]) / n
                ww = [{"w": s, "start": l["start"] + i * d, "end": l["start"] + (i + 1) * d}
                      for i, s in enumerate(script)]
            else:
                for s, x in zip(script, ww):
                    x["w"] = s
            l["sw"] = ww

    def word(self, lid, target, nth=0):
        c = 0
        for x in self.lines[lid]["sw"]:
            if norm(x["w"]).replace("-nearest", "") == target or norm(x["w"]) == target:
                if c == nth:
                    return x["start"]
                c += 1
        raise KeyError(f"{target} not in {lid}")

    def _chunks(self, max_chars=26, max_words=5):
        out = []
        for l in self.n["lines"]:
            groups = []
            cur = []
            for x in l["sw"]:
                cand = cur + [x]
                txt = " ".join(c["w"] for c in cand)
                if cur and (len(txt) > max_chars or len(cand) > max_words):
                    groups.append(cur)
                    cand = [x]
                cur = cand
                if x["w"][-1] in ",.!?" and len(" ".join(c["w"] for c in cur)) >= 9:
                    groups.append(cur)
                    cur = []
            if cur:
                groups.append(cur)
            # no single-word orphans: merge into the previous chunk if it fits
            fixed = []
            for g in groups:
                if fixed and len(g) == 1 and len(" ".join(c["w"] for c in fixed[-1] + g)) <= 32:
                    fixed[-1] = fixed[-1] + g
                else:
                    fixed.append(g)
            out += fixed
        chunks = []
        for i, c in enumerate(out):
            start = c[0]["start"] - 0.06
            end = c[-1]["end"] + 0.35
            if i + 1 < len(out):
                end = min(end, out[i + 1][0]["start"] - 0.07)
            chunks.append({"start": start, "end": max(end, c[-1]["start"] + 0.25), "words": c})
        return chunks

    def write_srt(self, path):
        def ts(t):
            ms = int(round(t * 1000))
            return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
        caps = self.captions
        with open(path, "w") as fh:
            for i, c in enumerate(caps):
                start = max(0.0, c["start"])
                end = c["end"]
                if i + 1 < len(caps):
                    end = min(end, caps[i + 1]["start"] - 0.02)  # SRT cues must not overlap
                fh.write(f"{i + 1}\n{ts(start)} --> {ts(end)}\n{' '.join(w['w'] for w in c['words'])}\n\n")


if __name__ == "__main__":
    tl = Timeline()
    for k, v in tl.A.items():
        print(f"{k:12s} {v:7.3f}")
    for s in tl.scenes:
        print(s)
    for c in tl.captions:
        print(f"{c['start']:6.2f} {c['end']:6.2f} {' '.join(w['w'] for w in c['words'])}")
