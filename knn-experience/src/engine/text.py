"""Typography: cached glyph masks (Inter / JetBrains Mono), animated word
layout, LDR compositing with soft shadows, HDR glow, and LaTeX-style
formulas via matplotlib mathtext."""
import io
import os
from functools import lru_cache

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Debian/Ubuntu packages fonts-inter and fonts-jetbrains-mono; override with env vars
FONT_DIR = os.environ.get("KNN_INTER_DIR", "/usr/share/fonts/opentype/inter/")
MONO_DIR = os.environ.get("KNN_MONO_DIR", "/usr/share/fonts/truetype/jetbrains-mono/")
FONTS = {
    "black": FONT_DIR + "InterDisplay-Black.otf",
    "xbold": FONT_DIR + "InterDisplay-ExtraBold.otf",
    "bold": FONT_DIR + "InterDisplay-Bold.otf",
    "semi": FONT_DIR + "InterDisplay-SemiBold.otf",
    "med": FONT_DIR + "InterDisplay-Medium.otf",
    "light": FONT_DIR + "InterDisplay-Light.otf",
    "mono": MONO_DIR + "JetBrainsMono-Bold.ttf",
    "monoxb": MONO_DIR + "JetBrainsMono-ExtraBold.ttf",
    "monos": MONO_DIR + "JetBrainsMono-SemiBold.ttf",
}


@lru_cache(maxsize=64)
def font(name, size):
    return ImageFont.truetype(FONTS[name], size)


@lru_cache(maxsize=2048)
def mask(text, fname, size, tracking=0.0):
    """Alpha mask (float32 0..1) for one line of text, plus the baseline y.

    Returns (mask, baseline, advance). The mask has `pad` px margin."""
    size = int(round(size))
    f = font(fname, size)
    asc, desc = f.getmetrics()
    pad = int(size * 0.35) + 4
    if tracking == 0:
        adv = f.getlength(text)
    else:
        adv = sum(f.getlength(c) for c in text) + tracking * size * (len(text) - 1)
    W = int(adv + 2 * pad + 2)
    H = asc + desc + 2 * pad
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)
    if tracking == 0:
        d.text((pad, pad + asc), text, font=f, fill=255, anchor="ls")
    else:
        x = pad
        for c in text:
            d.text((x, pad + asc), c, font=f, fill=255, anchor="ls")
            x += f.getlength(c) + tracking * size
    m = np.asarray(im, np.float32) / 255.0
    return m, pad + asc, adv, pad


@lru_cache(maxsize=64)
def mathmask(tex, size, fontset="cm"):
    """Render a mathtext formula to an alpha mask (height ~ size px)."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    matplotlib.rcParams["mathtext.fontset"] = fontset
    fig = plt.figure(figsize=(0.01, 0.01), dpi=100)
    fig.text(0, 0, tex, fontsize=size * 0.72, color="white")
    buf = io.BytesIO()
    fig.savefig(buf, dpi=100, transparent=True, bbox_inches="tight", pad_inches=0.12)
    plt.close(fig)
    buf.seek(0)
    im = np.asarray(Image.open(buf).convert("RGBA"), np.float32) / 255.0
    return im[..., 3].copy()


def _blur(m, sigma):
    if sigma <= 0.3:
        return m, 0
    pad = int(sigma * 3) + 1
    mp = np.pad(m, pad)
    return cv2.GaussianBlur(mp, (0, 0), sigma), pad


class Layer:
    """Collects text draws for one frame: glows go into HDR before the tone
    map, crisp fills + shadows are composited after."""

    def __init__(self, S):
        self.S = S
        self.items = []      # (mask, x, y, rgb8, alpha, shadow, glow_lin, glow_amt, blur)

    def add(self, m, x, y, rgb, alpha=1.0, shadow=0.55, glow=None, glow_amt=0.0, blur=0.0, scale=1.0):
        if alpha <= 0.003:
            return
        if scale != 1.0:
            h, w = m.shape
            nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
            cx, cy = x + w / 2, y + h / 2
            m = cv2.resize(m, (nw, nh), interpolation=cv2.INTER_LINEAR if scale > 1 else cv2.INTER_AREA)
            x, y = cx - nw / 2, cy - nh / 2
        self.items.append((m, x, y, rgb, alpha, shadow, glow, glow_amt, blur))

    # -- HDR glow pass
    def glow_pass(self, buf):
        H, W = buf.shape[:2]
        for m, x, y, rgb, a, sh, g, ga, bl in self.items:
            if g is None or ga <= 0:
                continue
            sig = 9 * self.S
            mb, pad = _blur(m, sig)
            _add(buf, mb * (a * ga), int(round(x)) - pad, int(round(y)) - pad, g)

    # -- LDR pass
    def fill_pass(self, img):
        out = img.astype(np.float32)
        for m, x, y, rgb, a, sh, g, ga, bl in self.items:
            ix, iy = int(round(x)), int(round(y))
            if bl > 0.3:
                m2, pad = _blur(m, bl)
                ix -= pad; iy -= pad
            else:
                m2 = m
            if isinstance(rgb, np.ndarray) and rgb.shape[:2] != m2.shape:
                py_ = (m2.shape[0] - rgb.shape[0]) // 2
                px_ = (m2.shape[1] - rgb.shape[1]) // 2
                rgb = np.pad(rgb, ((py_, m2.shape[0] - rgb.shape[0] - py_), (px_, m2.shape[1] - rgb.shape[1] - px_),
                                   (0, 0)), mode="edge")
            if sh > 0:
                ms, pad = _blur(m2, 5 * self.S)
                _mul(out, 1 - ms * (sh * a), ix - pad, iy + int(3 * self.S) - pad)
            _over(out, m2 * a, ix, iy, rgb)
        return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def _clip(H, W, m, x, y):
    h, w = m.shape
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return None
    return (slice(y0, y1), slice(x0, x1)), m[y0 - y:y1 - y, x0 - x:x1 - x]


def _add(buf, m, x, y, col):
    r = _clip(buf.shape[0], buf.shape[1], m, x, y)
    if r is None:
        return
    sl, mm = r
    buf[sl] += mm[..., None] * col[None, None, :]


def _mul(img, m, x, y):
    r = _clip(img.shape[0], img.shape[1], m, x, y)
    if r is None:
        return
    sl, mm = r
    img[sl] *= mm[..., None]


def _over(img, m, x, y, rgb):
    r = _clip(img.shape[0], img.shape[1], m, x, y)
    if r is None:
        return
    sl, mm = r
    if isinstance(rgb, np.ndarray) and rgb.ndim == 3:
        h, w = m.shape
        y0, x0 = sl[0].start - y, sl[1].start - x
        c = rgb[y0:y0 + mm.shape[0], x0:x0 + mm.shape[1]].astype(np.float32)
    else:
        c = np.array(rgb, np.float32)[None, None, :]
    img[sl] = img[sl] * (1 - mm[..., None]) + c * mm[..., None]


# ------------------------------------------------------- word layout
def layout(words, fname, size, tracking=0.0, space=0.28):
    """words: list of (text, rgb). Returns list of (mask, xoff, rgb, baseline) and width."""
    out = []
    x = 0.0
    sp = size * space
    for i, (w, rgb) in enumerate(words):
        m, base, adv, pad = mask(w, fname, int(round(size)), tracking)
        out.append((m, x - pad, rgb, base, adv))
        x += adv + sp
    return out, x - sp


def draw_line(layer, words, fname, size, cx, baseline_y, prog, S, tracking=0.0, shadow=0.55,
              glow=None, glow_amt=0.0, stagger=0.09, rise=26, align="center", alpha=1.0, word_scale=None):
    """Animated line of words. prog: time since the line started (s); each word
    animates in over 0.38 s, staggered. alpha: global fade."""
    items, width = layout(words, fname, size, tracking)
    if align == "center":
        x0 = cx - width / 2
    elif align == "left":
        x0 = cx
    else:
        x0 = cx - width
    for i, (m, xo, rgb, base, adv) in enumerate(items):
        p = (prog - i * stagger) / 0.38
        if p <= 0:
            continue
        p = min(1.0, p)
        e = 1 - (1 - p) ** 3
        a = e * alpha
        y = baseline_y - base + (1 - e) * rise * S
        sc = 1.0
        if word_scale is not None:
            sc = word_scale[i]
        layer.add(m, x0 + xo, y, rgb, alpha=a, shadow=shadow, glow=glow, glow_amt=glow_amt * a,
                  blur=(1 - e) * 7 * S, scale=sc)
    return width
