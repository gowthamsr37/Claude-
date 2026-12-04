"""Final-file QC: format, duration, frame rate, audio, loudness, loop seam,
plus a contact sheet of every scene. Writes deliverables/qc_report.md."""
import json
import os
import re
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from timeline import Timeline  # noqa: E402

DELIV = os.environ.get("KNN_DELIV", os.path.join(HERE, "..", "deliverables"))


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def loudness(path):
    err = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    summ = err[err.rfind("Summary:"):]
    i = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
    lra = float(re.search(r"LRA:\s+(-?[\d.]+) LU", summ).group(1))
    tp = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ).group(1))
    return i, lra, tp


def frame_at(path, t, last=False):
    """Decoded RGB frame at time t, or the final frame of the file when last=True."""
    if last:
        cmd = ["ffmpeg", "-v", "error", "-sseof", "-0.4", "-i", path, "-an", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    else:
        cmd = ["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1", "-f", "rawvideo",
               "-pix_fmt", "rgb24", "-"]
    info = [s for s in probe(path)["streams"] if s["codec_type"] == "video"][0]
    W, H = info["width"], info["height"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = W * H * 3
    k = len(raw) // n
    return np.frombuffer(raw[(k - 1) * n:k * n] if last else raw[:n], np.uint8).reshape(H, W, 3)


def main():
    tl = Timeline()
    lines = ["# Final QC report", ""]
    files = sorted(f for f in os.listdir(DELIV) if f.endswith(".mp4"))
    for f in files:
        p = os.path.join(DELIV, f)
        d = probe(p)
        v = [s for s in d["streams"] if s["codec_type"] == "video"][0]
        a = [s for s in d["streams"] if s["codec_type"] == "audio"]
        num, den = map(int, v["r_frame_rate"].split("/"))
        I, lra, tp = loudness(p)
        size = os.path.getsize(p) / 1e6
        lines += [f"## {f}", "",
                  f"* video: {v['codec_name']} {v.get('profile', '')}, {v['width']}x{v['height']}, {v['pix_fmt']}, "
                  f"{num / den:.3f} fps, {v.get('nb_frames', '?')} frames, {float(v['duration']):.3f} s",
                  f"* audio: " + (f"{a[0]['codec_name']} {a[0]['sample_rate']} Hz, {a[0]['channels']} ch, "
                                  f"{float(a[0]['duration']):.3f} s" if a else "MISSING"),
                  f"* container: {float(d['format']['duration']):.3f} s, {size:.1f} MB, "
                  f"{int(d['format']['bit_rate']) / 1e6:.1f} Mbit/s",
                  f"* loudness: {I:.1f} LUFS integrated, LRA {lra:.1f} LU, true peak {tp:.1f} dBFS", ""]
    main_file = os.path.join(DELIV, "knn_experience_1080x1920_60fps.mp4")
    if os.path.exists(main_file):
        # whole-file scan: grain-free frame-to-frame change, loop seam, one-frame jumps
        W2, H2 = 270, 480
        n2 = W2 * H2 * 3
        proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", main_file, "-an", "-vf", f"scale={W2}:{H2}:flags=area",
                                 "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
        frames = []
        while True:
            raw = proc.stdout.read(n2)
            if len(raw) < n2:
                break
            frames.append(cv2.GaussianBlur(np.frombuffer(raw, np.uint8).reshape(H2, W2, 3).astype(np.float32), (0, 0), 1.2))
        d = np.array([float(np.abs(frames[i + 1] - frames[i]).mean()) for i in range(len(frames) - 1)])
        seam = float(np.abs(frames[0] - frames[-1]).mean())
        step0 = float(np.median(d[:30]))
        lines += ["## Loop seam", "",
                  f"* last frame -> first frame: {seam:.2f} (blurred mean abs difference, 0-255)",
                  f"* a normal frame step over the first 0.5 s: {step0:.2f}",
                  f"* verdict: {'seamless (the seam is smaller than a normal frame step)' if seam <= step0 else 'visible cut'}",
                  ""]
        E, A = tl.E, tl.A
        accents = {"neighbour 3 detected": E["det3"][2], "BUT WAIT freeze": E["t_freeze"], "K starts rolling": E["roll0"],
                   "neighbour 7 detected": E["det7"][3], "stored examples flash": A["examples"] - 0.05}
        for j, td in enumerate(E["det3"][:2]):
            accents[f"neighbour {j + 1} detected"] = td
        for j, td in enumerate(E["det7"][:3]):
            accents[f"neighbour {j + 4} detected"] = td
        lines += ["## One-frame jumps", "",
                  f"Median frame-to-frame change: {np.median(d):.2f}. Jumps more than 2.2x the local median:", ""]
        found = 0
        for i in range(len(d)):
            nb = np.r_[d[max(0, i - 6):i], d[i + 1:i + 7]]
            ref = float(np.median(nb))
            if d[i] > 2.2 * ref + 0.6:
                t = (i + 1) / 60
                name = next((k for k, v in accents.items() if -0.03 <= t - v <= 0.09), None)
                lines.append(f"* {t:6.3f} s: {d[i]:.2f} vs {ref:.2f} -> "
                             + (f"designed accent ({name})" if name else "UNEXPECTED"))
                found += 1
        if not found:
            lines.append("* none")
        lines.append("")
        # contact sheet: the middle of each scene
        tiles = []
        for name, a, b in tl.scenes:
            t = a + 0.62 * (b - a)
            img = frame_at(main_file, t)
            sm = cv2.resize(img, (270, 480), interpolation=cv2.INTER_AREA)
            cv2.putText(sm, f"{name.split()[0]}  {t:.1f}s", (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1,
                        cv2.LINE_AA)
            tiles.append(sm)
        sheet = np.vstack([np.hstack(tiles[:4]), np.hstack(tiles[4:])])
        cv2.imwrite(os.path.join(DELIV, "contact_sheet.jpg"), sheet[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
        lines += ["## Scenes", "", "`contact_sheet.jpg`: one frame from the middle of each of the 8 scenes.", ""]
    with open(os.path.join(DELIV, "qc_report.md"), "w") as fh:
        fh.write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
