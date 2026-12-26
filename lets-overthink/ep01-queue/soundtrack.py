"""Original music + effects, mixed under the narration. Usage: soundtrack.py <narr.wav> <intro.wav> <out.wav>"""
import sys, re, json, pathlib, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly
SR = 48000; D = pathlib.Path(__file__).parent; C = json.load(open(D/'cues.json')); N = int(C['END']*SR); rng = np.random.default_rng(3)
mus = np.zeros((N, 2), 'f4'); fx = np.zeros((N, 2), 'f4'); tt = lambda s: np.arange(int(s*SR))/SR
def put(b, t, x, g=1, pan=0):
    i = int(t*SR)
    if i < 0 or i >= N: return
    x = x[:N-i]; b[i:i+len(x), 0] += x*g*(1-max(0, pan)); b[i:i+len(x), 1] += x*g*(1+min(0, pan))
nz = lambda s, lo, hi: sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), rng.standard_normal(int(s*SR)))
def pop(f=600, s=.12): t = tt(s); return np.sin(2*np.pi*(f*t+f*3*t*t))*np.exp(-t*38)*np.minimum(1, t*600)
def thud(f=80, s=.35): t = tt(s); return np.sin(2*np.pi*(f*t+f*.09*(1-np.exp(-t*30))))*np.exp(-t*14)*np.minimum(1, t*900)
def beep(f=1250): t = tt(.09); return np.sin(2*np.pi*f*t)*np.minimum(1, t*400)*np.minimum(1, (.09-t)*200)
def tick(f=2300): t = tt(.03); return np.sin(2*np.pi*f*t)*np.exp(-t*170)
def ding(f=1319, s=1.): t = tt(s); return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*9))*np.exp(-t*5)*np.minimum(1, t*600)
def whoosh(s=.5): t = tt(s); return nz(s, 300, 5000)*np.sin(np.pi*(t/s)**1.4)**2
def horn(): t = tt(1.1); f = 330*(1-.35*(t/1.1)**2)*(1+.012*np.sin(2*np.pi*6*t)); p = 2*np.pi*np.cumsum(f)/SR; return sum(np.sin(k*p)/k for k in range(1, 9))*np.minimum(1, t*25)*np.minimum(1, (1.1-t)*5)
def riser(s, a=150, b=600): t = tt(s); p = 2*np.pi*np.cumsum(a*(b/a)**(t/s))/SR; return (np.sin(p)+.3*np.sin(2*p))*(t/s)**1.5*np.minimum(1, (s-t)*30)
P = lambda id, x, g=.3, o=0, pan=0: put(fx, C[id]+o, x, g, pan)
# --- effects, tied to the same cues as the picture ---
def flow(a, b, gap, g=.07, f=1250):
    k = 0
    while a+k*gap < b: put(fx, a+k*gap, beep(f), g, .35); k += 1
kev = lambda id, o=0, g=.16: [put(fx, C[id]+o+k*.085, ding(f, .5), g, .2) for k, f in enumerate((784, 988, 1175, 1568))]     # Kevin's little theme
P('c1', pop(520), .3, -.02); P('c2', whoosh(.3), .3, -.1); kev('c2', .25); P('c3', whoosh(.5), .15); flow(C['c3']+1, C['c3.1'], .35); kev('c3.1', .3, .11); P('c4', thud(80), .4, 1.55); P('c4.1', thud(110), .5, .15)
P('q1', thud(120), .35, -.05); P('q2', thud(90), .45, -.05); P('q3', thud(45, .9), .95, -.08); P('c5', whoosh(.6), .3, .75); P('c5', thud(100), .35, 1.35); flow(C['c5']+.1, C['c5.1']-.1, .2); flow(C['c5.1'], C['c5.1']+1.6, .16, f=1100); P('c5.1', thud(60), .5, 1.0)
[P('c6', pop(420+90*i), .28, .1+i*.27) for i in range(4)]; P('c6.1', whoosh(.22), .35, .6); P('c6.1', thud(48, .8), .95, 1.08); P('c6.1', ding(784), .18, 1.1); P('c7', riser(2.5, 110, 500), .12, .05); P('c7', ding(988), .2, 2.6); P('c7.1', ding(1319), .2, .1); P('c7.2', thud(50, .7), .8); [P('c7.2', whoosh(.25), .32, 1.0+i*.3) for i in range(2)]; P('c8', riser(1.1, 90, 420), .16, .05)
kev('a1.2', .25); kev('a7.2', .1, .2); P('s1', pop(420), .22, .6); P('s1.1', riser(.5, 200, 500), .14, -.1); P('s1.1', whoosh(.5), .35, .35); P('s2', thud(42, 1.0), .8, -.12); P('s3', pop(500), .2); [P('s3', tick(1700), .14, 1.9+i*.12) for i in range(3)]; [P('s4', tick(1000+12*i), .07, 1.0+i*.028) for i in range(35)]; P('s4.1', thud(50, .7), .9, 1.5); [P('s4.1', tick(1900), .12, i*.25) for i in range(6)]
flow(C['s5'], C['s5.2']-.2, .62); P('s5', pop(500), .15, .3); kev('s5.1', .3, .12); P('s5.1', whoosh(.5), .25, 1.35); P('s5.1', thud(90), .4, 1.95); [P('s5.2', pop(500-30*i), .2, .8+i*.08) for i in range(7)]; P('s6.1', whoosh(1.1), .22, -.3); P('s6.1', thud(70), .4, .3); kev('k5', -.3)
P('x1', pop(450), .25, .2); P('x1', thud(70), .5, 1.7); [P('x1.1', pop(420+40*i), .18, i*.09) for i in range(6)]; P('x1.1', ding(440), .16, 1.4); [P('x2', pop(420+60*i), .2, i*.09) for i in range(2)]; P('x2', ding(1047), .2, 1.5)
P('w1', ding(523, 2), .16, .35); P('w1', whoosh(1.2), .14, .3); P('w2', riser(1.0, 60, 400), .22, -.1); P('w2', thud(40, 1.2), 1.0, .9); P('w2', horn(), .05, 1.0)
P('L6', riser(1.25, 120, 1400), .2, 0); put(fx, C['L6']+1.25, thud(38, 1.4), 1.1); put(fx, C['L6']+1.25, nz(.5, 800, 9000)*np.exp(-tt(.5)*9), .35); [put(fx, C['L6']+1.7+k*.16, ding(f, 1.4), .13) for k, f in enumerate((440, 554, 622, 880))]
P('z1', thud(60), .5, .1); [P('z1.1', thud(90), .5, o) for o in (0, .5)]; [P('z2', whoosh(.3), .22, .7+i*.35) for i in range(3)]; P('z2.1', whoosh(.6), .22); P('z2.1', thud(65), .7, .65); P('z3', riser(.8, 150, 500), .14); P('z3.1', ding(1319, 1.5), .24, .1); P('z3.1', thud(75), .4, .4); P('z4', pop(700), .25, .75); P('z4.1', whoosh(.4), .26, .35); P('z4.1', pop(420), .25, .85); P('z4.2', whoosh(.35), .26, .9); P('z4.2', pop(320), .25, 1.3)
[P('z5', tick(1500), .12, .5+i*.5) for i in range(8)]; P('z5.1', ding(1760), .16); [P('z5.1', pop(700+(i*97) % 500), .13, .05+i*.05) for i in range(14)]; P('z6', whoosh(1.0), .2, 2.0); P('z6', ding(1175), .16, 3.0); P('z6.1', thud(80), .4, 1.4); P('z7', ding(1047), .15, 2.2); P('z7.1', riser(1.3, 200, 900), .12); P('z7.1', thud(50, .8), .7, -.05); kev('k6', -.3, .24); P('z8', thud(38, 1.4), 1.0, -.1); P('z8', nz(1.6, 60, 240), .10); P('z8', thud(70), .5, 1.1)
kev('m1', .5, .14); P('m2', ding(659, 1.4), .14, .3); P('m2.1', thud(100), .35, .35); flow(C['m3'], C['m3.1'], .25); P('m3.1', whoosh(1.2), .2, .2); P('m4', thud(40, 1.4), .9, -.05); P('m5', pop(500), .2, .3); P('m5', whoosh(.5), .14, 1.0); P('m5.1', ding(1047, 1.6), .22, 1.15); P('m5.1', ding(1319, 1.6), .18, 1.25); P('m6', ding(523, 2.4), .16, .1); P('m6.1', ding(784, 2.4), .2, 0); P('m6.1', ding(988, 2.4), .16, .12); P('m6.1', thud(55, .7), .5, 1.3)
[P('a1', pop(380+90*i), .25, .9+i*.18) for i in range(3)]; P('a1.1', pop(800), .3, 1.3); [P('a2', pop(450+80*i), .2, .3+i*.25) for i in range(3)]; P('a3', thud(80), .55); P('a3', ding(784), .16)
a, e = C['a4'], C['a5']
for x in (a+1.2, a+2.4, a+4, a+5.1, a+1.6, a+3.1, a+4.3, a+6.3, a+.9, a+3.3, a+4.9, a+7): put(fx, x, beep(), .06)
put(fx, e+.6, ding(1047), .14); put(fx, e+2.15, pop(500), .25); put(fx, e+2.8, pop(350), .2)
[P('a6', pop(400+50*i), .13, .3+i*.16) for i in range(7)]; flow(C['a6.1']+1.2, C['a6.1']+3.4, .16, .05, 1500); flow(C['a7.1']+.2, C['a8']-.1, .3, .06); P('a7', pop(300), .3); P('a8.1', pop(620), .25); P('a8.1', thud(90), .45, .9)
[P('b1', pop(700 if i % 3 == 1 else 380), .15, .3+i*.12) for i in range(9)]; P('b1.1', whoosh(.5), .2, .75); P('b2', riser(2.7, 110, 520), .1, .1); P('b2', ding(988), .14, 2.85); [P('b2.1', pop(450+60*i), .2, i*.13) for i in range(4)]; P('b2.2', pop(760), .2)
P('b3.1', whoosh(.3), .2, -.15); P('b4', whoosh(.8), .2, .1); P('b4', thud(80), .3, .9); P('b5', whoosh(.6), .18, .1); P('b5', thud(95), .3, .75); P('b6.1', pop(880), .3); P('b7', thud(60, .5), .8); P('b7', horn(), .075, .4)
P('b8.1', pop(300), .3, .3); flow(C['b9']+.35, C['b9']+1.4, .22, .08, 1450); P('b9', whoosh(.5), .22, 1.2); P('b9.1', pop(600), .2, .9); P('b9.1', whoosh(.5), .15, 1.7); P('b10', thud(75), .45, .6); P('b10.1', pop(500), .25, .4); P('b10.2', whoosh(.4), .22); P('b10.2', ding(1568, .6), .12, .45)
P('b11', pop(700), .2, .3); P('b11', riser(1.6, 140, 80), .1, 1.6); P('b12', thud(75), .5, .2); [P('b12', tick(1200+18*i), .06, .3+i*.03) for i in range(50)]
P('d1', whoosh(.8), .28, 1.1); P('d2', thud(80), .4); P('d2', whoosh(.6), .22, .9); P('d3', pop(420), .25); P('d3', pop(760), .22, 3.2); P('d4', thud(75), .5); [P('d4', pop(420+30*i), .14, .3+i*.08) for i in range(10)]; P('d5', ding(1047), .16); P('d5.1', pop(400), .22, .3)
P('d6', whoosh(1.3), .4, 2.1); P('d6.1', thud(85), .35)
for i in ('d8', 'd8.1', 'd8.2'): P(i, thud(110), .3)
P('d9', thud(60), .3, .7); P('d10', whoosh(1.3), .16, .3); P('d10.1', whoosh(.9), .22, .1); P('d10.1', thud(65), .4, 1.0)
P('e1', whoosh(.5), .2, .45); P('e1', ding(1760, .7), .13, 1.0); P('e1.1', whoosh(.25), .3, 1.5); P('e2', thud(80), .5); P('e2', ding(784), .15); [P('e2.1', pop(300+20*(i % 14)), .07, .65+i*.045) for i in range(28)]; P('e2.1', thud(50, .7), .4, 3.0); [P('e3', pop(420+70*i), .22, .5+i*.17) for i in range(4)]
c0 = C['e4_end']+.05
for k in range(3): put(fx, c0+k*1.03, thud(140), .45); [put(fx, c0+k*1.03+j*.2575, tick(1900), .16) for j in range(4)]
P('e5', pop(700), .3, .95); P('e5', horn(), .05, 1.0) if False else None; P('e5.1', thud(60, .5), .6); P('e6.1', pop(650), .25, .4); P('e7', whoosh(1.4), .2, .5); P('e7', thud(80), .4, 1.9)
for i, f in enumerate(('e8', 'e8.1', 'v1', 'v1.1', 'v2')): P(f, pop(480+60*i), .16)
P('e9', riser(2.5, 120, 330), .09, .2); P('e9', thud(85), .35, 2.7); P('e9.1', riser(2.2, 120, 420), .09, .2); P('e9.1', thud(85), .35, 2.35); P('e10', ding(1047), .2, .3); P('e10', thud(80), .4, .3)
P('e11', ding(1319), .18, .5); [P('e11.1', pop(400+35*i), .15, 1.1+i*.05) for i in range(14)]; P('e12', pop(520), .28, .6); P('e12.1', pop(700), .28, .3); P('e12.1', ding(1047), .14, 1.2)
P('e13', pop(330), .25, .7); P('e13.1', pop(480), .25, 3.3); P('e14.1', riser(.75, 200, 700), .1); P('e14.1', ding(1319, 1.4), .22, .7); P('e15', whoosh(.8), .14, .2); P('e15', thud(80), .4, 2.2); [P('e16', tick(1500+90*i), .1, i*.2) for i in range(11)]; P('e16.1', ding(1047), .2); P('e16.1', thud(80), .4)
P('f1', thud(42, 1.2), .9); P('f2.1', thud(50, .8), .6); P('f2.1', whoosh(.4), .2, -.1); P('f3', whoosh(1.5), .26, 1.5); P('f3.1', pop(420), .25)
for i in range(4): put(fx, C['f4']+.1+i*.62, pop(620), .16)
P('f5.1', pop(500), .25, 1); P('f5.1', ding(1568, .7), .13, 2.6); P('f7.1', thud(80), .4); P('f8.1', thud(95), .4); P('f9', thud(60, .5), .6); P('f10', pop(380), .2, 1.2); [P('f11', tick(900+20*i), .16, 1.6+i*.09) for i in range(31)]; P('f12.1', ding(1047, 1.4), .26); P('f12.1', thud(60, .6), .5); P('f13.1', ding(784, 1.6), .18, .4); P('f13.1', whoosh(.3), .25, .9)
[P('g1.1', pop(400+(i*137) % 400), .13, .35+i*.2) for i in range(7)]; P('g2', whoosh(2), .16, 1.6); [P('g3', pop(700-60*i), .13, .4+i*.15) for i in range(7)]; P('g4', thud(65, .5), .8, 1.9); P('g6', thud(50, .8), .4); P('g6.1', thud(50, .8), .5);
P('h1', pop(520), .28, .5); kev('h4', 3.0, .14); P('h2', pop(600), .28, .2); P('h3', pop(700), .28, .2); 
# the ending: a fall, a landing on the button, a bell, cheers
P('h4', whoosh(.9), .22, .1); P('h4', thud(55, .6), .95, 1.0); P('h4', pop(520), .3, 1.0); [P('h4', ding(f, 1.5), .16, 1.9+i*.09) for i, f in enumerate((1047, 1319, 1568))]
for i in range(3): P('h4', ding(1760, .5), .07, 2.6+i*.18)
[P('h4', pop(500+(i*173) % 500, .08), .10, 1.4+i*.13, (-1)**i*.5) for i in range(16)]; put(fx, C['END']-.75, whoosh(.5), .2); put(fx, C['END']-.22, thud(55, .2), .5)
# title cards: whoosh in, dial swing, landing chord that climbs one step per level
for i in range(5):
    k = f'L{i+1}'; P(k, whoosh(.5), .3, -.12); P(k, thud(70), .6, .3); [P(k, tick(1300+120*j), .14, .38+j*.05) for j in range(8)]; [P(k, ding([523, 587, 659, 784, 554][i]*m, 1.2), .11, .5) for m in (1, 1.25 if i < 4 else 1.189, 1.5)]
# a soft whoosh under every scene change
for k, tr in re.findall(r"^\['([^']+)',\{tr:'(\w+)'", open(D/'film/scenes.js').read(), re.M):
    if k[0] != 'L': P(k, whoosh({'iris': .45, 'push': .4, 'whip': .3, 'zoom': .3}[tr]), {'whip': .2}.get(tr, .12), -.14)
P('e2.1', pop(640), .2, 2.4); P('e3', whoosh(.4), .15, -.2); [P('f6', tick(1700), .07, .8+i*.449) for i in range(20)]; P('f11', pop(300), .2, .75); P('b8', thud(110), .3, 1.75); P('b8', thud(110), .3, 1.95); P('g5.1', thud(55, .5), .6, 1.1); P('a7.1', whoosh(.5), .2, .9)
# --- music: a small band. Swung drums, bass, electric-piano chords and a plucked hook; every section has its own mood ---
hz = lambda m: 440*2**((m-69)/12); cache = {}
def note(kind, *a):
    k = (kind.__name__,)+a
    if k not in cache: cache[k] = kind(*a).astype('f4')
    return cache[k]
def kick(): t = tt(.32); return np.sin(2*np.pi*(48*t+7.5*(1-np.exp(-t*34))))*np.exp(-t*11)*np.minimum(1, t*900)
def snare(): t = tt(.22); return (nz(.22, 900, 9000)*.9*np.exp(-t*24)+np.sin(2*np.pi*190*t)*np.exp(-t*30)*.5)
def hat(o=0): d = .22 if o else .05; return nz(d, 6500, 15000)*np.exp(-tt(d)*(16 if o else 75))
def clap(): t = tt(.18); return nz(.18, 1000, 6000)*(np.exp(-t*30)+.6*np.exp(-np.maximum(0, t-.012)*60)*(t > .012))*.6
def pluck(m): t = tt(.7); f = hz(m); return (np.sin(2*np.pi*f*t+1.6*np.exp(-t*16)*np.sin(4*np.pi*f*t))+.25*np.sin(4*np.pi*f*t)*np.exp(-t*12))*np.exp(-t*6.5)*np.minimum(1, t*500)
def bass(m, s=.34): t = tt(s); f = hz(m); return np.tanh(2.2*(np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*9)))*np.exp(-t*3.4)*np.minimum(1, t*250)*np.minimum(1, (s-t)*60)
def ep(m, s=.9): t = tt(s); f = hz(m); return np.sin(2*np.pi*f*t+.9*np.exp(-t*5)*np.sin(2*np.pi*f*t)+.18*np.exp(-t*22)*np.sin(14*np.pi*f*t))*np.exp(-t*3.2)*np.minimum(1, t*220)*np.minimum(1, (s-t)*12)*(1+.12*np.sin(2*np.pi*5*t))
def pad(m, s): t = tt(s); f = hz(m); return sum(np.sin(2*np.pi*f*d*t+i) for i, d in enumerate((1, 1.004, .996, 2.003, .5)))*.2*np.minimum(1, t*.9)*np.minimum(1, (s-t)*.9)
PRG = {'sun': [(48, [64, 67, 71, 74]), (45, [64, 67, 69, 72]), (50, [62, 65, 69, 72]), (43, [62, 65, 71, 76])],
       'sly': [(45, [60, 64, 67, 71]), (41, [60, 64, 65, 69]), (38, [60, 62, 65, 69]), (40, [59, 62, 64, 68])],
       'run': [(40, [59, 62, 67, 71]), (43, [59, 62, 67, 74]), (45, [60, 64, 67, 72]), (47, [59, 63, 66, 69])],
       'odd': [(42, [58, 61, 64, 69]), (43, [59, 62, 65, 70]), (42, [58, 61, 64, 69]), (47, [57, 63, 66, 71])],
       'heart': [(41, [60, 64, 69, 72]), (43, [59, 62, 67, 71]), (45, [60, 64, 67, 72]), (48, [59, 64, 67, 72])]}
HOOK = [0, None, 2, None, 3, 2, None, 1, None, 2, None, 0, 1, None, None, None]
def band(a, b, mood, bpm, lv=1, seed=0, dr=1, hook=1, sw=.14):
    st = 60/bpm/4; ch = PRG[mood]; r = np.random.default_rng(seed); n = int((b-a)/st); a0 = a
    for i in range(n):
        T = a0+i*st+(st*sw*2 if i % 2 else 0); s = i % 16; bar = i//16; root, c = ch[bar % 4]; last = bar % 4 == 3 and s >= 12
        if T > b-.05: break
        if dr:
            if s in (0, 7, 10): put(mus, T, note(kick), .34*lv)
            if s in (4, 12): put(mus, T, note(snare) if dr > 1 else note(clap), .13*lv, .08)
            if last and r.random() < .7: put(mus, T, note(snare), .06*lv, .1)
            if i % 2 == 0: put(mus, T, note(hat, 1 if s == 14 else 0), (.085 if i % 4 == 2 else .05)*lv, -.25)
            elif r.random() < .3: put(mus, T, note(hat, 0), .03*lv, -.25)
        if s in (0, 6, 10, 14): put(mus, T, note(bass, root-12+{0: 0, 6: 12, 10: 7, 14: (2 if bar % 2 else 10)}[s] if s else root-12), .19*lv)
        if s in (4, 11): [put(mus, T+k*.008, note(ep, m), .055*lv, (-.4, -.1, .15, .4)[k]) for k, m in enumerate(c)]
        h = HOOK[s]
        if hook and h is not None and bar % 4 != 3: put(mus, T, note(pluck, c[(h+bar) % 4]+12), .085*lv, .35*(-1)**i)
def drone(a, b, mood, lv=1, every=6.):
    k = 0
    while a+k*every < b-.5:
        s = min(every+.8, b-a-k*every); root, c = PRG[mood][k % 4]; [put(mus, a+k*every, pad(m, s), .06*lv, p) for m, p in ((root-12, 0), (root, 0), (c[0], -.4), (c[2], .4), (c[3], .2))]; k += 1
E_ = lambda k: C[k+'_end']
band(C['c2']-.1, C['c4.1']-.05, 'sun', 112, 1, 1); band(C['c5']-.05, C['c5.1']+.9, 'run', 132, 1, 2, 2); band(C['c6'], C['c6.1']+.05, 'sly', 104, .8, 3); band(C['c7'], C['c8']-.1, 'run', 124, .9, 4, 2)
band(C['a1'], C['a2']-.1, 'sun', 104, 1, 5); band(C['a4'], C['a7']-.2, 'run', 120, .95, 6, 2); band(C['a7'], C['a7.2']-.1, 'sly', 104, .8, 7, 1, 0); band(C['a7.2'], C['a8']-.1, 'sun', 112, 1, 8, 2)
band(C['b1'], C['b6.1']-.1, 'sly', 104, .95, 9); band(C['b8'], C['s1.1']+.3, 'sun', 104, .95, 10); band(C['s3'], C['k5']-.4, 'sly', 108, .95, 11, 2)
band(C['d1'], E_('d5')+.4, 'run', 112, .9, 12); band(C['d6'], E_('d6'), 'run', 140, 1, 13, 2); drone(C['d10']-.1, C['L4'], 'sly', 1.2)
band(C['e1'], C['e4']-.1, 'sun', 108, 1, 14, 2); band(C['e6'], E_('e10'), 'sly', 108, .9, 15); band(C['e11'], C['x1']-.1, 'run', 116, 1, 16, 2); band(C['x1'], C['e15']-.1, 'sly', 104, .95, 17); band(C['e15'], C['e16.1']-.15, 'sun', 112, 1, 18, 2)
drone(C['f1'], C['f3']-.2, 'odd', 1.2, 4); band(C['f3'], C['f9']-.05, 'sly', 100, .75, 19, 1, 0); band(C['f10'], C['f12']-.1, 'sly', 100, .8, 20); drone(C['f12'], C['w1']-.1, 'heart', 1.2, 4)
band(C['z1'], C['z3']-.05, 'odd', 112, .95, 21, 2); band(C['z3.1'], C['z7']-.1, 'odd', 124, 1, 22, 2); drone(C['z7'], C['z7.1']+.2, 'odd', 1.3, 4)
band(C['g1'], C['g4']-.1, 'sun', 96, .8, 23); drone(C['g5'], C['m1']-.2, 'heart', 1.4, 4.5); band(C['m1'], C['m3.1']-.05, 'sun', 100, .75, 24, 1, 0); drone(C['m4'], C['h1']-.2, 'heart', 1.7, 3.6)
for i, (o, m) in enumerate(((.3, 76), (1.1, 72), (1.9, 79), (2.9, 76), (3.9, 74), (4.9, 72), (6.0, 76), (7.2, 84))): put(mus, C['m4']+o, note(ep, m, 1.8), .11, .2*(-1)**i)
band(C['h1'], C['END']-.35, 'sun', 112, 1, 25, 2)
from scipy.signal import fftconvolve                       # a short room around band and effects
ir = rng.standard_normal((int(.9*SR), 2))*np.exp(-np.arange(int(.9*SR))/SR*7.5)[:, None]; ir = sosfilt(butter(2, [350, 5200], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir**2).sum(0))
mus = (mus+.16*fftconvolve(mus, ir, axes=0)[:N])*1.0; fx = fx+.10*fftconvolve(fx, ir, axes=0)[:N]
# --- mix: duck music under the voice ---
v, r0 = sf.read(sys.argv[1]); v = resample_poly(v, 2, 1)[:N]; v = np.pad(v, (0, N-len(v)))
v = sosfilt(butter(2, 75, 'high', fs=SR, output='sos'), v); rms = np.sqrt(np.mean(v[np.abs(v) > .01]**2)); v *= .16/rms
env = np.sqrt(sosfilt(butter(1, 5, fs=SR, output='sos'), v**2).clip(0)); duck = 1/(1+env*13)
IN, r1 = sf.read(sys.argv[2]); i0 = round(round(C['INTRO']*60)/60*SR); IN = IN[int(1.6*SR):int(3.0*SR)]; IN = IN*np.minimum(1, np.arange(len(IN))/600)[:, None]; bus = mus*duck[:, None]*.84+fx*(.55+.45*duck[:, None])*.75; bus[i0:i0+len(IN)] += IN*.62
y = np.tanh((bus+v[:, None])*1.05); y[-int(.05*SR):] *= np.linspace(1, 0, int(.05*SR))[:, None]
sf.write(sys.argv[3], y, SR, subtype='PCM_24')
q = env > .03; R = lambda x: 20*np.log10(np.sqrt(np.mean(x**2))+1e-9); print('voice %.1f dB, music+fx under voice %.1f dB, in gaps %.1f dB, peak %.2f' % (R(v[q]), R(bus[q]), R(bus[~q]), np.abs(y).max()))
