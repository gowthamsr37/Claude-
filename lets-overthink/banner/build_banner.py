"""2560x1440 YouTube banner; key content inside the central 1546x423 safe area. Usage: build_banner.py <font>"""
import sys, math, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent/"logo"))
from build_logo import mark, text, YEL, INK, RED
pts = lambda f, a, b, n: "M" + "L".join("%.1f %.1f" % f(a+(b-a)*i/n) for i in range(n+1))
cx, cy = 1280, 720
big = pts(lambda t: (cx+40*t*math.cos(t), cy+40*t*math.sin(t)), 0, 14*math.pi, 1800)
def knot(t):  # loops that grow as the thought runs on
    b = 118*min(1, t/27)**1.1
    return 2098 + 17*t - b*math.sin(t)*.95, 720 + b*(1-math.cos(t)) - b
calm = "M-40 720H440"
k = .40
logo = mark(INK).join([f'<g transform="translate(-110 -20) scale(.74)">', '</g>'])
a, _ = text("let’s", 530, 300, 200, INK); c, b = text("overthink", 520, 590, 370, INK)
t1, b1 = text("Tiny questions.", 1392, 704, 77, INK, 0); t2, b2 = text("Taken way too far.", 1392, 794, 77, INK, 0)
print("tagline right edge", b2[2], "logo right", 526+(b[2]-45)*k)
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440" viewBox="0 0 2560 1440"><rect width="2560" height="1440" fill="{YEL}"/>
<path d="{big}" fill="none" stroke="#FFD93A" stroke-width="86"/>
<g fill="none" stroke="{INK}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"><path d="{calm}"/><path d="{pts(knot,0,40,900)}"/></g>
<g transform="translate({526-45*k} {720-378*k}) scale({k})">{logo}{a}{c}</g>{t1}{t2}</svg>'''
pathlib.Path(__file__).with_name("banner.svg").write_text(svg)
