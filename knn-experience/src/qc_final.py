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
        # loop seam: first frame vs last frame
        f0 = frame_at(main_file, 0.0).astype(np.float32)
        f1 = frame_at(main_file, 0.0, last=True).astype(np.float32)
        seam = float(np.abs(f0 - f1).mean())
        lines += ["## Loop seam", "", f"* mean |first - last frame| = {seam:.2f} / 255 "
                  f"({'seamless' if seam < 4 else 'visible cut'})", ""]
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
