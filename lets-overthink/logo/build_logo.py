"""Builds the Let's Overthink logo SVGs. Usage: build_logo.py <Bricolage Grotesque 800 .woff2/.woff>"""
import math, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
OUT = pathlib.Path(__file__).parent
YEL, INK, RED, WHT = "#FFD21F", "#17131F", "#FF4B33", "#FFFFFF"
font = TTFont(sys.argv[1]); gs = font.getGlyphSet(); cmap = font.getBestCmap(); upm = font["head"].unitsPerEm

def mark(line, eye=WHT, pupil=INK, ring=None):
    """Spiral question mark in a 1024 box: Archimedean spiral r=a+b*t flowing into the stem."""
    cx, cy, W = 512, 388, 86
    t0, t1 = math.radians(-150), math.radians(360 + 52)
    r0, r1 = 36, 268
    b = (r1 - r0) / (t1 - t0)
    P = lambda t: (cx + (r0+b*(t-t0))*math.cos(t), cy + (r0+b*(t-t0))*math.sin(t))
    D = lambda t: (b*math.cos(t)-(r0+b*(t-t0))*math.sin(t), b*math.sin(t)+(r0+b*(t-t0))*math.cos(t))
    n = 28; h = (t1-t0)/n
    d = "M%.1f %.1f" % P(t0)
    for i in range(n):
        a, c = t0+i*h, t0+(i+1)*h
        p, q, u, v = P(a), P(c), D(a), D(c)
        d += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (p[0]+u[0]*h/3, p[1]+u[1]*h/3, q[0]-v[0]*h/3, q[1]-v[1]*h/3, *q)
    x, y = P(t1); u = D(t1); m = math.hypot(*u); k = 95
    ex, ey = 512, 694
    d += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (x+u[0]/m*k, y+u[1]/m*k, ex, ey-60, ex, ey)
    s = f'<path d="{d}" fill="none" stroke="{line}" stroke-width="{W}" stroke-linecap="round" stroke-linejoin="round"/>'
    # the dot is an eye, looking up at its own thought
    s += f'<circle cx="512" cy="872" r="94" fill="{ring or line}"/><circle cx="512" cy="872" r="64" fill="{eye}"/><circle cx="524" cy="846" r="37" fill="{pupil}"/>'
    return s

def text(s, x, y, size, fill, track=0.004):
    k = size/upm; pen = SVGPathPen(gs, lambda v: f"{v:.1f}"); bp = BoundsPen(gs)
    for ch in s:
        g = gs[cmap[ord(ch)]]; T = (k, 0, 0, -k, x, y)
        g.draw(TransformPen(pen, T)); g.draw(TransformPen(bp, T)); x += g.width*k + track*size
    return f'<path d="{pen.getCommands()}" fill="{fill}"/>', bp.bounds

def svg(name, w, h, body, bg=None):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    (OUT/f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{r}{body}</svg>')

def lockup(line, accent):
    a, _ = text("let’s", 530, 300, 200, accent)
    c, b = text("overthink", 520, 590, 370, line)
    return f'<g transform="translate(-110 -20) scale(.74)">{mark(line)}</g>', a + c, b

svg("icon", 1024, 1024, f'<g transform="translate(32 18) scale(.92)">{mark(INK)}</g>', YEL)
svg("mark-dark", 1024, 1024, mark(INK)); svg("mark-yellow", 1024, 1024, mark(YEL, ring=YEL))
for name, line, accent, bg in (("wordmark-on-light", INK, RED, None), ("wordmark-on-dark", YEL, WHT, None)):
    m, t, b = lockup(line, accent); svg(name, math.ceil(b[2])+60, 740, m+t, bg)
