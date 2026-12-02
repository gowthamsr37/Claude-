"""Two-character farm-interview comedy reel generator.

Usage: python3 make_video.py [script.txt] [out.mp4]
Script lines look like  "I: text"  (interviewer) or  "F: text"  (farmer).
Needs ffmpeg and espeak-ng.
"""
import os, sys, subprocess, wave, tempfile, math, random
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 24
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
VOICES = {"I": ("en-us+m3", 165, 55), "F": ("en-us+m7", 140, 30)}  # voice, speed, pitch
PAUSE = 0.35

def tts(text, who, path):
    v, s, p = VOICES[who]
    subprocess.run(["espeak-ng", "-v", v, "-s", str(s), "-p", str(p), "-w", path, text], check=True)
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()

def background():
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):  # sky gradient
        t = y / 700
        d.line([(0, y), (W, y)], fill=(int(150 + 60 * t), int(200 + 30 * t), 235) if y < 700 else (0, 0, 0))
    for cx, cy, r in [(200, 160, 60), (270, 140, 70), (340, 165, 55), (780, 230, 50), (850, 210, 65)]:
        d.ellipse([cx - r, cy - r * .7, cx + r, cy + r * .7], fill=(250, 250, 250))
    d.ellipse([-300, 520, 700, 950], fill=(150, 190, 110))
    d.ellipse([400, 480, 1500, 950], fill=(140, 182, 100))
    d.rectangle([0, 700, W, H], fill=(152, 196, 108))
    d.polygon([(120, 610), (180, 560), (240, 610)], fill=(140, 40, 40))  # barn
    d.rectangle([130, 610, 230, 690], fill=(180, 55, 50))
    d.rectangle([165, 645, 195, 690], fill=(110, 30, 30))
    d.rectangle([900, 520, 925, 650], fill=(110, 80, 50))  # tree
    d.ellipse([830, 420, 1000, 560], fill=(90, 140, 70))
    for x in range(560, W, 110):  # fence
        d.rectangle([x, 640, x + 14, 730], fill=(150, 110, 75), outline=(80, 55, 35), width=3)
    for y in (660, 700):
        d.rectangle([560, y, W, y + 12], fill=(160, 120, 85), outline=(80, 55, 35), width=3)
    rnd = random.Random(1)
    for _ in range(60):
        x, y = rnd.randint(0, W), rnd.randint(760, H)
        d.line([(x, y), (x - 6, y - 16)], fill=(120, 165, 85), width=3)
        d.line([(x, y), (x + 6, y - 14)], fill=(120, 165, 85), width=3)
    goat(d, 260, 960, (140, 95, 60), False)
    goat(d, 800, 960, (165, 165, 165), True)
    return im

def goat(d, cx, base, col, flip):
    o, k = (0, 0, 0), 1 if not flip else -1
    d.ellipse([cx - 230, base - 10, cx + 230, base + 30], fill=(130, 170, 95))  # shadow
    for dx in (-150, -90, 90, 150):
        d.rectangle([cx + dx - 14, base - 130, cx + dx + 14, base], fill=col, outline=o, width=5)
    d.rounded_rectangle([cx - 190, base - 290, cx + 190, base - 120], 80, fill=col, outline=o, width=6)
    hx = cx + 200 * k
    d.polygon([(cx + 140 * k, base - 260), (hx, base - 330), (hx + 20 * k, base - 230)], fill=col, outline=o)
    d.ellipse([hx - 70, base - 400, hx + 70, base - 290], fill=col, outline=o, width=6)
    d.line([(hx - 25, base - 395), (hx - 50 * k - 25, base - 460)], fill=o, width=8)  # horns
    d.line([(hx + 25, base - 395), (hx + 10 * k + 25, base - 465)], fill=o, width=8)
    d.ellipse([hx + 15 * k - 12, base - 365, hx + 15 * k + 12, base - 341], fill=o)
    d.polygon([(hx + 30 * k, base - 295), (hx + 45 * k, base - 245), (hx + 10 * k, base - 290)], fill=(230, 230, 230), outline=o)  # beard
    d.line([(cx - 190 * k, base - 260), (cx - 230 * k, base - 300)], fill=o, width=8)

def person(d, cx, top, shirt, pants, overalls, talking, phase, look, annoyed):
    o, skin = (0, 0, 0), (245, 205, 170)
    d.rectangle([cx - 85, top + 560, cx - 15, top + 900], fill=pants, outline=o, width=6)
    d.rectangle([cx + 15, top + 560, cx + 85, top + 900], fill=pants, outline=o, width=6)
    for sx in (-50, 50):
        d.ellipse([cx + sx - 55, top + 880, cx + sx + 55, top + 930], fill=(40, 40, 40))
    d.rounded_rectangle([cx - 130, top + 260, cx + 130, top + 600], 40, fill=shirt, outline=o, width=6)
    if overalls:
        d.rectangle([cx - 100, top + 380, cx + 100, top + 600], fill=pants, outline=o, width=6)
        d.line([(cx - 90, top + 270), (cx - 70, top + 385)], fill=pants, width=20)
        d.line([(cx + 90, top + 270), (cx + 70, top + 385)], fill=pants, width=20)
        d.rectangle([cx - 45, top + 420, cx + 45, top + 490], outline=o, width=4)
    d.line([(cx - 130, top + 300), (cx - 165, top + 600)], fill=o, width=10)
    d.ellipse([cx - 190, top + 580, cx - 140, top + 640], fill=skin, outline=o, width=4)
    hand = (cx + 175, top + 420) if not overalls else (cx + 165, top + 600)
    d.line([(cx + 130, top + 300), hand], fill=o, width=10)
    d.ellipse([hand[0] - 28, hand[1] - 28, hand[0] + 28, hand[1] + 28], fill=skin, outline=o, width=4)
    if not overalls:  # microphone
        d.rounded_rectangle([hand[0] - 14, hand[1] - 20, hand[0] + 14, hand[1] + 120], 8, fill=(30, 30, 30))
        d.ellipse([hand[0] - 34, hand[1] - 95, hand[0] + 34, hand[1] - 15], fill=(25, 25, 25))
    d.rectangle([cx - 30, top + 220, cx + 30, top + 275], fill=skin, outline=o, width=5)
    d.ellipse([cx - 135, top - 20, cx + 135, top + 250], fill=skin, outline=o, width=7)
    for ex in (-55, 45):
        d.ellipse([cx + ex - 38, top + 50, cx + ex + 38, top + 135], fill="white", outline=o, width=5)
        d.ellipse([cx + ex - 13 + look * 18, top + 80, cx + ex + 13 + look * 18, top + 108], fill=o)
    if annoyed:
        d.line([(cx - 95, top + 30), (cx - 20, top + 50)], fill=o, width=7)
        d.line([(cx + 10, top + 50), (cx + 85, top + 30)], fill=o, width=7)
    d.arc([cx - 10, top + 120, cx + 30, top + 160], 270, 90, fill=o, width=5)
    my = top + 195
    if talking:
        h = 12 + 22 * abs(math.sin(phase))
        d.ellipse([cx - 40, my - h / 2, cx + 40, my + h / 2], fill=(110, 30, 30), outline=o, width=5)
    elif annoyed:
        d.line([(cx - 40, my), (cx + 40, my)], fill=o, width=6)
    else:
        d.arc([cx - 40, my - 25, cx + 40, my + 15], 20, 160, fill=o, width=6)

def caption(d, words, t_frac, font):
    shown = words[: max(1, math.ceil(len(words) * min(1, t_frac * 1.15)))]
    chunk = shown[(len(shown) - 1) // 4 * 4:]
    text = " ".join(chunk)
    tw = d.textlength(text, font=font)
    d.text(((W - tw) / 2, 1040), text, font=font, fill=(255, 235, 60), stroke_width=8, stroke_fill=(0, 0, 0))

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "goats.txt")
    out = sys.argv[2] if len(sys.argv) > 2 else "goats.mp4"
    lines = [(l[0], l[2:].strip()) for l in open(src) if l.strip() and l[1] == ":"]
    tmp = tempfile.mkdtemp()
    bg, font = background(), ImageFont.truetype(FONT, 72)
    segs, wavs = [], []
    for i, (who, text) in enumerate(lines):
        p = os.path.join(tmp, f"{i}.wav")
        segs.append((who, text, tts(text.replace("*", ""), who, p)))
        wavs.append(p)
    frames = os.path.join(tmp, "f"); os.mkdir(frames)
    n = 0
    for i, (who, text, dur) in enumerate(segs):
        annoyed_i = i >= len(segs) // 2
        total = int((dur + PAUSE) * FPS)
        for f in range(total):
            t = f / FPS
            talking = t < dur
            im = bg.copy(); d = ImageDraw.Draw(im)
            person(d, 290, 1180, (150, 200, 235), (75, 75, 85), False, talking and who == "I", t * 14, 1, annoyed_i)
            person(d, 790, 1180, (150, 95, 60), (90, 120, 170), True, talking and who == "F", t * 11, -1, False)
            caption(d, text.split(), t / max(dur, .1), font)
            im.save(os.path.join(frames, f"{n:05d}.png")); n += 1
    with open(os.path.join(tmp, "list.txt"), "w") as fl:
        sil = os.path.join(tmp, "sil.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", str(PAUSE), sil], check=True)
        for (_, _, dur), w in zip(segs, wavs):
            fl.write(f"file '{w}'\nfile '{sil}'\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(frames, "%05d.png"),
                    "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "44100", "-shortest", out], check=True)
    print(out, n / FPS, "s")

if __name__ == "__main__":
    main()
