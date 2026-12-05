"""Builds Day 1 reel: 1080x1920 MP4 from text scenes (PIL + ffmpeg)."""
import os, subprocess, textwrap, sys
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
W, H = 1080, 1920
BG, INK, RED, GREEN, GOLD = (18, 24, 48), (255, 255, 255), (255, 82, 82), (64, 220, 140), (255, 200, 60)
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
f = lambda p, s: ImageFont.truetype(p, s)

# (tag, tag colour, main text, main colour, sub text, seconds)
scenes = [
    ("DAY 1/100", GOLD, "STOP saying this at work!", INK, "Native speakers find it strange", 2.5),
    ("✗  WRONG", RED, "“Please do the needful.”", RED, "Outdated, vague & unclear", 3),
    ("WHY?", GOLD, "Nobody knows what “the needful” is", INK, "Be specific instead ↓", 3),
    ("✓  SAY THIS", GREEN, "“Could you please take care of this?”", GREEN, "Polite & clear", 3),
    ("✓  OR THIS", GREEN, "“Please let me know the next steps.”", GREEN, "Professional", 3),
    ("✓  OR THIS", GREEN, "“Could you help me with this?”", GREEN, "Friendly", 3),
    ("YOUR TURN", GOLD, "Comment your own version below", INK, "SAVE this  •  FOLLOW for Day 2", 3.5),
]

def draw_center(d, text, font, y, color, width):
    lines = textwrap.wrap(text, width)
    for ln in lines:
        w = d.textlength(ln, font=font)
        d.text(((W - w) / 2, y), ln, font=font, fill=color)
        y += font.size * 1.25
    return y

clips = []
for i, (tag, tc, main, mc, sub, dur) in enumerate(scenes):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 14], fill=GOLD)
    tf = f(B, 54); tw = d.textlength(tag, font=tf)
    d.rounded_rectangle([(W - tw) / 2 - 40, 560, (W + tw) / 2 + 40, 660], 50, outline=tc, width=5)
    d.text(((W - tw) / 2, 578), tag, font=tf, fill=tc)
    y = draw_center(d, main, f(B, 92), 760, mc, 18)
    draw_center(d, sub, f(R, 52), y + 60, (190, 200, 230), 32)
    # progress bar
    d.rectangle([80, 1700, 80 + (W - 160) * (i + 1) / len(scenes), 1712], fill=GOLD)
    draw_center(d, "@your_handle", f(R, 40), 1760, (140, 150, 190), 40)
    png = f"{OUT}/s{i}.png"; img.save(png)
    mp4 = f"{OUT}/s{i}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", str(dur),
        "-vf", f"zoompan=z='1+0.0006*on':d={int(dur*30)}:s={W}x{H}:fps=30,fade=in:0:6,fade=out:{int(dur*30)-6}:6",
        "-pix_fmt", "yuv420p", "-c:v", "libx264", mp4], check=True)
    clips.append(mp4)

with open(f"{OUT}/list.txt", "w") as fh:
    fh.writelines(f"file '{os.path.basename(c)}'\n" for c in clips)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest", "-c:v", "copy", "-c:a", "aac",
    f"{OUT}/../day01_do_the_needful.mp4"], check=True)
for c in clips: os.remove(c)
os.remove(f"{OUT}/list.txt")
