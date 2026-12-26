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
def gav(): t = tt(.35); return (np.sin(2*np.pi*(150*t+12*(1-np.exp(-t*60))))*np.exp(-t*22)+nz(.35, 700, 3500)*np.exp(-t*70)*.8)*np.minimum(1, t*2500)
def noise(s, lo, hi, a=.3, r=.4): t = tt(s); return nz(s, lo, hi)*np.minimum(1, t/a)*np.minimum(1, (s-t)/r)
def glass(): t = tt(.6); return nz(.6, 2500, 12000)*np.exp(-t*13)+sum(np.sin(2*np.pi*f*t)*np.exp(-t*q) for f, q in ((3100, 12), (4700, 16), (6200, 20)))*.25
def slide(a, b, s): t = tt(s); return np.sin(2*np.pi*np.cumsum(a*(b/a)**(t/s))/SR)*np.minimum(1, t*30)*np.minimum(1, (s-t)*30)
def buzz(s=.3, f=110): t = tt(s); return np.sign(np.sin(2*np.pi*f*t))*.5*np.minimum(1, t*200)*np.minimum(1, (s-t)*60)
def splat(): t = tt(.25); return nz(.25, 150, 1400)*np.exp(-t*24)+np.sin(2*np.pi*70*t)*np.exp(-t*20)
E_ = lambda k: C[k+'_end']; span = lambda a, b: max(.5, C[b]-C[a])
# court
def verdict(id, o=0, sad=0):
    P(id, gav(), .95, o, .25); P(id, gav(), .55, o+.16, .25); P(id, thud(48, .7), .8, o); P(id, ding((523, 392)[sad], 1.2), .13, o+.05); P(id, pop(700), .2, o+.38)
verdict('j1'); verdict('j2.1'); verdict('j3'); verdict('j4', .1); verdict('j5', .1, 1); verdict('j6'); verdict('j7', .1, 1); verdict('j8', .1, 1); verdict('j9'); verdict('j10.1'); verdict('j11', .15, 1); verdict('j12'); P('j12', horn(), .05, .5); [P('j0', gav(), 1.0, o, .25) for o in (.04, .24, .44)]
# cold open
P('c1', slide(900, 420, 1.6), .05, -.2); P('c1.1', thud(60), .7, -.02); P('c1.1', ding(1568), .16, .1); P('c2', slide(1100, 300, max(.4, C['c2.1']+.7-C['c2'])), .05, 0); P('c2.1', glass(), .4, .75); P('c2.1', thud(55), .9, .75)
for o in (-.1, 1.25, 2.45): P('c3', thud(90), .45, o); P('c3', whoosh(.25), .25, o-.1)
P('c3', noise(1.6, 1500, 9000), .05, 2.5); P('c3', buzz(.35), .06, .1); P('c4', thud(45, 1), .7, 1.4); P('c4.1', thud(60), .6, .2); [P('c4.1', pop(300+60*(i % 3)), .1, 1.1+i*.13) for i in range(10)]
P('c5', riser(2.4, 110, 520), .13); P('c5.1', thud(42, 1), 1.1, 0); P('c5.1', ding(784, 1.5), .16, .02); [P('c6', tick(900), .1, i*.3) for i in range(7)]; P('c6.1', whoosh(.4), .4, -.1); P('c6.1', thud(50, .9), .9, .5); P('c6.1', nz(.4, 900, 9000)*np.exp(-tt(.4)*10), .2, .5)
[P('c7', pop(380+45*i), .18, i*.08) for i in range(12)]; P('c7.1', thud(60), .6); P('c7.2', thud(80), .5); P('c7.2', slide(500, 1200, .4), .05, .1); P('c8', slide(160, 210, 1.1), .09, .6); P('c8.1', whoosh(.5), .3, -.1); kev('c8.1', .2, .2); P('c9', whoosh(.5), .25); P('c9', ding(1760, .3), .12, .1); P('c9.1', thud(70), .5); P('c10', riser(1.1, 90, 420), .16, .05)
kev('k2', -.1, .1); P('k2', gav(), .6, .02); kev('k3', 0, .2); [P('k3', pop(500+90*(i % 4)), .1, .1+i*.05) for i in range(12)]; kev('k6', 0, .14); kev('k5', -.4, .16)
# breakfast
P('t1', ding(880, .5), .12, .1); P('t1', pop(500), .3, .5); P('t2', slide(300, 900, .3), .06, .2); [P('t2', whoosh(.3), .13, .3+i*.45) for i in range(6)]; P('t2.1', ding(784), .14, .1); P('t3.1', noise(1.8, 400, 1800, .8), .05, .2); P('t3.1', thud(80), .5, 1.2); P('t4', slide(220, 420, 2.2), .05, .3); P('t4.1', slide(420, 260, 2.2), .05, .1)
P('t5', pop(700), .25); P('t5.1', pop(520), .25); P('t5.2', splat(), .8, .25); P('t5.2', thud(60), .7, .25); P('t6', pop(500), .25, .4); [P('t6.1', splat(), .1+.1*(i % 3), i*.13, (-1)**i*.5) for i in range(16)]; P('t6.1', riser(1.7, 150, 700), .1); P('t7', thud(48, .8), 1.0, .1); P('t7', ding(622, 1.4), .16, .12); [P('t7', tick(1200), .05, .1+i*.02) for i in range(40)]
P('t8', riser(.9, 120, 480), .13, .1); P('t8.1', slide(1000, 240, 1.4), .05, -.2); P('t8.1', splat(), .4, 1.3); P('t8.1', ding(1319), .16, 1.35); P('t9.1', buzz(.4, 98), .09, .8); P('t9.1', thud(55), .8, .8); P('p1.1', slide(900, 260, 2.4), .05, .2); P('p1.1', glass(), .45, 2.7); P('p1.1', thud(60), .8, 2.7); P('p2', pop(500), .2, .2); [P('p2.1', pop(900+60*i), .13, .3+i*.08) for i in range(9)]
# laundry
[P('s1', pop(420+40*i), .12, .1+i*.06) for i in range(10)]; [P('s2.1', slide(400, 900, .25), .09, .7+i*.45) for i in range(3)]; P('s2', noise(3.0, 60, 260), .3, .2); [P('s3', pop(700-60*i), .2, .8+i*.18) for i in range(6)]; P('s3.1', thud(50, 1), .6); P('s3.1', ding(233, 2.4), .16, .2); P('s3.1', ding(277, 2.4), .12, .5)
P('s4.1', pop(900), .16, .2); P('s5.1', riser(.7, 120, 500), .16); P('s5.1', thud(50, .8), .9, .65); P('s6', thud(46, .8), .9, .95); P('s7', slide(700, 300, .5), .08, 1.0); [P('s7', pop(600+40*i), .1, 2.2+i*.05) for i in range(9)]
P('n1', noise(.8, 500, 3000, .1), .1, 0); P('n1', thud(70), .5, .1); [P('n2', thud(100+15*(i % 3)), .3, i*.625) for i in range(int(span('n2', 'n3')/.625))]; P('n2.1', riser(1.2, 200, 700), .1); P('n3', slide(260, 720, 1.4), .07, .2); P('n3', ding(784), .15, .4); [P('n3.1', tick(800+9*i), .06, .2+i*.022) for i in range(60)]; P('n3.1', thud(55), .8, 1.6)
P('n4', ding(1568, 2), .16, .3); [P('n4.1', pop(300+(i*83) % 600), .09, i*.05) for i in range(40)]; P('n5.1', thud(60), .7, .02); [P('n5', thud(130), .2, i*.4) for i in range(6)]; [P('n6.1', noise(.12, 400, 2500, .02, .05), .16, i*.16) for i in range(9)]
# traffic, shuttle, weather
P('r1', noise(2.5, 60, 300), .3, 0); P('r1.1', horn(), .06, .3); [P('r1.1', pop(260), .3, .1+i*.12) for i in range(4)]; [P('r2.1', ding(660+40*i, .35), .1, .2+i*.13) for i in range(10)]; P('r2.1', thud(50, .8), .9, 1.7); P('r3', whoosh(1.0), .45, .5); P('r3', ding(1319), .12, 1.0); P('r3.1', noise(.7, 900, 4000, .05), .07); [P('r3.1', tick(1500), .12, .4+i*.5) for i in range(10)]; P('r3.2', pop(420), .25)
[P('r4', noise(.09, 1500, 6000, .02, .04), .12, .3+i*.09) for i in range(14)]; P('r5', pop(500), .2); P('r5.1', pop(400), .25, .9); P('b1', noise(2.0, 80, 400), .16); P('b1.1', ding(988, .5), .13, 2.1); P('b2', riser(2.2, 110, 500), .12); P('b3', thud(52, .8), .9, .1); P('b3.1', thud(42, 1), 1.0, .02); [P('b4', pop(400+50*i), .16, .3+i*.12) for i in range(9)]; [P('b4.1', pop(300+(i*37) % 300), .07, .3+i*.07) for i in range(30)]; P('b5', ding(784), .15, .1)
P('u1', noise(2.0, 1500, 9000), .025); P('u1.1', noise(max(1, C['u2']-C['u1.1']), 1200, 9000), .075); P('u1.1', thud(45, 1.4), .7, .1); [P('u2', pop(400+30*i), .13, .2+i*.06) for i in range(12)]; [P('u2.1', tick(1800), .12, i*.4) for i in range(int(span('u2.1', 'u3')/.4))]; P('u3', thud(46, 1), 1.0, .1); P('u3', ding(622, 1.4), .15, .1); [P('u4', tick(1400), .05, .2+i*.02) for i in range(80)]; P('u4', buzz(.2), .05, 2.3)
[P('u5', pop(520+40*i), .15, i*.12) for i in range(5)]; P('u5', whoosh(.8), .2, 2.6); P('u5.1', noise(span('u5.1', 'j7'), 300, 1500, .4), .035); P('w1', ding(1568, .8), .13, .6); P('w1', ding(2093, .8), .1, .8); P('w1.1', thud(42, 1.6), .8, 1.3); P('w1.1', noise(1.6, 1200, 9000), .09, 1.35); [P('w2', ding(520+50*i, .4), .12, 1.4+i*.37) for i in range(7)]; P('w2', thud(50, .8), .8, 4.1); P('w3.1', noise(2.0, 1200, 8000, 1), .06)
# office
P('e1', ding(1047, .8), .16, 1.1); P('e1.1', ding(784, .8), .16, .1); P('e1.1', noise(.5, 100, 700), .18, .35); [P('e3', pop(300+40*i), .15, i*.05) for i in range(10)]; P('e3.1', slide(300, 800, .7), .07, .6); P('e4.1', slide(500, 200, 1.4), .08, -.5); P('e4.1', ding(784), .16, 1.0); P('e5', thud(46, 1), 1.0, .12); P('e5', ding(784, 1.4), .15, .12)
[P('d1', noise(.35, 600, 3000, .05, .1), .09, .5+i*.5) for i in range(5)]; P('d1.1', buzz(.6, 70), .16, 1.6); P('d1.1', thud(60), .8, 1.6); P('q1', buzz(.25, 180), .08, -.25); P('q2', buzz(.4, 120), .11, -.3); P('d3', thud(40, 1.4), .8, .8); P('d4.1', slide(300, 500, .8), .07, .2); P('d4.2', slide(300, 800, 1.0), .07, .1); P('d4.2', thud(70), .5, 1.1); [P('d5', pop(420+40*i), .15, i*.07) for i in range(10)]; P('d5', ding(988), .14, .85); P('d6', ding(660, 1.2), .1, .2)
[P('y1', noise(.2, 500, 2500, .05, .1), .1, .1+i*.35) for i in range(6)]; P('y1.1', ding(1568, 1), .2, 1.6); P('y1.1', ding(2093, 1), .16, 1.72); P('k4', gav(), .4, -.1); P('k4.1', whoosh(.3), .25, -.1); P('y2', thud(38, 1.2), .6, -.1)
P('x1', noise(1.0, 1500, 7000, .1), .06, .6); P('x2', ding(1319, .5), .18, 1.4); P('x3', noise(1.2, 2000, 8000), .03, .2); P('x4', ding(784, .5), .15, 1.75); P('x4', ding(1175, .5), .15, 1.85); P('x5', pop(600), .25, .2); P('x5.1', thud(55), .8, .4); P('x5.1', horn(), .05, .5); [P('x6', thud(60), .35, .3+i*.4) for i in range(5)]; flow(C['x7'], C['x7.1']-.1, .28, .06); P('x7.1', thud(46, .9), 1.0, .42); [P('x8', pop(360+(i % 10)*30), .09, .9+i*.035) for i in range(40)]; P('x8.1', thud(48, .9), .7); [P('x9', tick(600), .16, i*.4545) for i in range(10)]; P('j13', gav(), .95, .75, .25); P('j13', thud(48, .8), .8, .75); P('j13', noise(.8, 1500, 7000, .02), .06, .8)
# everything
P('a1.1', thud(40, 1.6), 1.0, 0); P('a1.1', nz(.8, 400, 6000)*np.exp(-tt(.8)*5), .16); [P('a2', pop(500-40*i), .22, .3+i*.28) for i in range(5)]; [P('a3', tick(900+8*i), .06, .3+i*.045) for i in range(90)]; P('a4', thud(55), .8, 1.95); P('a5', riser(max(.8, C['a6']-C['a5']-.1), 120, 640), .13); P('a6', thud(40, 1.3), 1.15, .1); P('a6', ding(523, 1.8), .17, .1); [P('a7', pop((280 if H % 3 else 620)), .08, .7+H*.06) for H in range(30)]; P('a7', thud(70), .5, 2.4); [P('a8.1', pop(480+40*i), .18, .1+i*.13) for i in range(6)]; P('c1x', ding(440, .7), .12, -.15); P('a9', ding(784), .1, .7); P('a9', buzz(.35), .09, .8); P('a10.1', riser(1.9, 90, 500), .16); P('a10.1', thud(40, 1.3), 1.0, 1.95)
P('v1', whoosh(.5), .25); [P('v1.1', pop(400+(i*71) % 700), .12, i*.05) for i in range(24)]; [P('v1.1', ding(f, 1.4), .15, k*.1) for k, f in enumerate((523, 659, 784, 1047))]; P('v3.1', thud(38, 1.6), 1.0, 0)
# 1949
P('L6', slide(1400, 120, 1.3), .10); P('L6', noise(1.3, 500, 6000), .10); P('L6', thud(38, 1.4), 1.1, 1.35); [P('m1', noise(2.5, 200, 900, 1, 1), .06, o) for o in (0, 2)]; P('m2', noise(2.0, 80, 2500, .8, .05), .32); P('m2', noise(1.0, 1800, 6000, .02, .8), .10, 2.0); P('m2', thud(42, 1), 1.0, 2.0); P('m3', pop(420), .25, .7); P('m4', pop(700), .22, 1.2)
P('m4.1', noise(max(1.5, C['m5']-C['m4.1']), 80, 3500, .6, .1), .34); [P('m5', tick(1100), .14, i*.18) for i in range(int(max(1, span('m5', 'm5.1')/.18)))]; P('m5.1', thud(45, 1), .9, .1); P('m5.1', slide(400, 180, .9), .07, .25); P('m6', noise(.3, 900, 4000, .03), .1, .2); P('m6', buzz(.4, 90), .1, 1.2); P('m6', thud(60), .7, 1.2); P('m7.1', pop(420), .3); P('m8', noise(.25, 1500, 7000, .02), .12, 2.9); P('m8.1', thud(60), .7, .1); [P('m9', pop(400+60*i), .22, .5+i*.4) for i in range(4)]; P('m9.1', thud(55), .8, 1.5)
[P('m10.1', noise(.1, 1500, 6000, .02, .04), .16, .3+i*.35) for i in range(6)]; P('m11', noise(.4, 700, 3000, .1, .1), .1, .2); P('m11', gav(), .7, .9); P('m12.1', noise(max(1.5, C['m12.2']-C['m12.1']+.05), 60, 4500, .5, .03), .55, -.1); P('m12.1', riser(max(1.5, C['m12.2']-C['m12.1']), 90, 700), .2, -.1); P('m12.2', thud(34, 1.8), 1.3, -.1); P('m12.2', noise(1.4, 1600, 7000, .02, 1.0), .14, -.1); P('m13', thud(40, 1.2), 1.0, .05); P('m13.1', slide(2600, 2500, 2.2), .012, .1); P('m14', ding(784, 2), .14, .7)
P('o1', ding(1175, 1.4), .16, .1); P('o2', ding(988, .3), .1, 1.3); P('o2', thud(90), .5, 1.4); P('o2.1', buzz(.2, 80), .06, .6); P('o2.1', noise(1.0, 60, 400, .1), .4, 1.5); [P('o3', thud(120), .35, 1.2+i*.75) for i in range(4)]; P('o3.1', gav(), .5, .85); P('o3.1', ding(1319, 1), .18, .95); P('o4.1', ding(880, 2), .15, .5)
kev('g1', .1, .2); [P('g2.1', noise(.1, 1500, 6000, .02, .04), .15, .1+i*.16) for i in range(5)]; [P('g3', pop(420+20*i), .1, .1+i*.04) for i in range(20)]; P('g4', thud(90), .4, -.1); P('g4.1', thud(90), .4, -.1); P('g4.2', thud(90), .4, -.1); [P('g5.1', noise(.1, 1500, 6000, .02, .04), .15, .4+i*.4) for i in range(4)]
P('z1', noise(1.5, 100, 700), .05); hb = 1/1.17
for i in range(int(span('z2', 'z3')/hb)): P('z2', thud(52, .4), .75, i*hb+.43); P('z2', thud(46, .4), .5, i*hb+.60)
[P('z3', ding(f, 2), .13, o) for f, o in ((523, 0), (659, 1.0), (784, 2.0))]; [P('z4', ding(700+(i*137) % 900, 1.2), .035, .2+i*.09, (-1)**i*.6) for i in range(26)]; P('z5', ding(1047, 2.5), .15, 2.7); P('z5', ding(1568, 2.5), .1, 2.8)
[P('h1', pop(420+90*i), .28, o) for i, o in enumerate((.5, 1.9, 2.9))]; P('h2.1', ding(1047), .16); hit = C['h3']+1.0; put(fx, hit, thud(48, .8), 1.0); put(fx, hit, ding(1319, 1.2), .2); put(fx, hit+.9, ding(1568, 1.2), .2); [put(fx, hit+.05+i*.05, pop(400+(i*97) % 700), .1) for i in range(16)]; kev('h3', 3.0, .14)
for i in range(1, 6): put(fx, C[f'L{i}'], whoosh(.5), .3); put(fx, C[f'L{i}']+.5, thud(55, .7), .8); [put(fx, C[f'L{i}']+.15+k*.09, ding(f*(1+.06*i), .7), .1) for k, f in enumerate((523, 659, 784))]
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
PRG['noir'] = [(45, [60, 64, 67, 72]), (44, [59, 63, 68, 71]), (43, [58, 62, 67, 70]), (42, [57, 61, 66, 69])]
PRG['west'] = [(40, [59, 64, 67, 71]), (43, [59, 62, 67, 71]), (38, [57, 62, 66, 69]), (40, [59, 64, 67, 71])]
def B(a, b, mood, bpm, lv=1, dr=1, hook=1, e=.08): band(C[a]-.03, C[b]-e, mood, bpm, lv, sum(map(ord, a)), dr, hook)
drone(0, C['c2']-.05, 'odd', 1.1, 3); band(C['c3']-.1, C['c4.1']-.1, 'run', 132, .95, 1, 2); B('c4.1', 'c5', 'sly', 104, .8); band(C['c5'], C['c5.1']-.2, 'run', 126, .9, 3, 2); band(C['c6'], C['j0']-.15, 'noir', 112, .95, 4, 2); band(C['c7'], C['c8']-.1, 'noir', 116, .95, 5, 2); band(C['c8.1'], C['c9']-.05, 'sun', 112, 1, 6, 2); band(C['c9'], C['c10']-.1, 'noir', 116, .9, 7)
B('t1', 't3', 'sun', 104, .95); B('t3', 't4.1', 'sly', 100, .85); B('t6', 't7', 'run', 128, .95, 2); B('t7', 't9.1', 'sun', 108, .9, 2); B('p1', 'k2', 'sly', 108, .95, 2)
B('s1', 's3.1', 'sun', 112, .95, 2); drone(C['s3.1'], C['s4']-.1, 'noir', 1.2, 4); B('s4', 's5.1', 'sly', 104, .85); B('s6', 'j3', 'run', 116, .9, 2); B('n1', 'n4', 'odd', 118, .95, 2); drone(C['n4'], C['n5']-.1, 'heart', 1.3, 4); B('n5', 'j4', 'sun', 108, .9)
B('r1', 'r3', 'noir', 120, .95, 2); B('r3', 'r3.1', 'run', 140, 1, 2); B('r3.1', 'j5', 'sly', 92, .85); B('b1', 'b3', 'sun', 104, .9); B('b4', 'j6', 'sly', 108, .9, 2); B('u1', 'u2.1', 'noir', 104, .9); B('u4', 'u5.1', 'sly', 108, .9); drone(C['u5.1'], C['j7']-.1, 'odd', 1.2, 4); B('w1', 'j8', 'sun', 112, .95, 2)
B('e1', 'e3', 'sun', 96, .9); B('e3', 'e4.1', 'sly', 108, .9, 2); band(C['e5']+.05, C['j9']-.1, 'run', 120, .9, 31, 2); B('d1', 'q1', 'run', 124, .9, 2, e=.4); B('d4', 'j10', 'sly', 104, .9, 2); B('y1', 'k4', 'odd', 124, .95, 2)
B('x1', 'x7', 'run', 132, .95, 2); B('x7', 'x7.1', 'noir', 112, .9); B('x8', 'j13', 'sly', 104, .9)
drone(C['a1'], C['a2']-.1, 'odd', 1.4, 3); B('a2', 'a5', 'run', 118, .95, 2); B('a7', 'c1x', 'sun', 108, .95, 2, e=.3); B('a9', 'a10', 'sly', 108, .9); drone(C['a10'], C['j12']-.15, 'noir', 1.4, 4); band(C['v1.1'], C['v2']-.1, 'sun', 126, 1.1, 44, 2); drone(C['v2'], C['v3.1']-.1, 'heart', 1.3, 4)
B('m1', 'm4.1', 'west', 92, .85, 1); B('m6', 'm9', 'west', 100, .85, 1); B('m9', 'm10', 'odd', 112, .85); B('m10', 'm11', 'west', 104, .9, 2); drone(C['m11'], C['m12.1']-.1, 'noir', 1.2, 3); drone(C['m13.1'], C['m14']-.1, 'heart', 1.0, 4); drone(C['m14'], C['o1']-.2, 'heart', 1.6, 4)
B('o1', 'o4', 'sun', 108, .95, 2); drone(C['o4'], C['g1']-.15, 'heart', 1.5, 4); band(C['g1'], C['g5']-.1, 'sun', 112, .95, 51, 2); drone(C['g5'], C['z1']-.1, 'heart', 1.4, 4); drone(C['z1'], C['h1']-.2, 'heart', 1.7, 4)
for i, (o, m) in enumerate(((.2, 76), (1.2, 72), (2.2, 79), (3.4, 76), (4.6, 74), (5.8, 72), (7.0, 76), (8.4, 84), (9.8, 79), (11.2, 76))): put(mus, C['z3']+o, note(ep, m, 1.8), .11, .2*(-1)**i)
band(C['h1'], C['END']-.35, 'sun', 112, 1, 60, 2)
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
