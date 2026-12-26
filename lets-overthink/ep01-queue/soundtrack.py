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
P('c1', whoosh(.8), .12, .1); P('c1.1', thud(70), .5, .1); [P('c1.1', tick(), .12, .4+i*.5) for i in range(4)]
P('c2', pop(500), .25, 1.6); P('c2.1', thud(110), .35, .05); P('c3', pop(520), .2); P('c3', pop(430), .25, .7); P('c3.1', pop(300), .3, .7)
flow(C['c4.1']-.1, C['c5.1']-.1, .17); P('c4.1', whoosh(.6), .25, -.1); P('c5', whoosh(.6), .2, .2); P('c5.1', thud(70), .5, -.05); flow(C['c5.1'], C['c5_end']+.3, .17, f=1100)
[P(i, whoosh(.22), .3, o) for i, o in (('c6', .75), ('c6.1', .5))]; P('c7', riser(2.8, 110, 500), .12, .05); P('c7', ding(988), .2, 2.85); P('c8', pop(700), .3, .5); P('c9', riser(1.25, 90, 420), .16, .05)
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
for i, f in enumerate(('e8', 'e8.1', 'e8.2', 'e8.3', 'e8.4')): P(f, pop(480+60*i), .16)
P('e9', riser(2.5, 120, 330), .09, .2); P('e9', thud(85), .35, 2.7); P('e9.1', riser(2.2, 120, 420), .09, .2); P('e9.1', thud(85), .35, 2.35); P('e10', ding(1047), .2, .3); P('e10', thud(80), .4, .3)
P('e11', ding(1319), .18, .5); [P('e11.1', pop(400+35*i), .15, 1.1+i*.05) for i in range(14)]; P('e12', pop(520), .28, .6); P('e12.1', pop(700), .28, .3); P('e12.1', ding(1047), .14, 1.2)
P('e13', pop(330), .25, .7); P('e13.1', pop(480), .25, 3.3); P('e14.1', riser(.75, 200, 700), .1); P('e14.1', ding(1319, 1.4), .22, .7); P('e15', whoosh(.8), .14, .2); P('e15', thud(80), .4, 2.2); [P('e16', tick(1500+90*i), .1, i*.2) for i in range(11)]; P('e16.1', ding(1047), .2); P('e16.1', thud(80), .4)
P('f1', thud(42, 1.2), .9); P('f2.1', thud(50, .8), .6); P('f2.1', whoosh(.4), .2, -.1); P('f3', whoosh(1.5), .26, 1.5); P('f3.1', pop(420), .25)
for i in range(4): put(fx, C['f4']+.1+i*.62, pop(620), .16)
P('f5.1', pop(500), .25, 1); P('f5.1', ding(1568, .7), .13, 2.6); P('f7.1', thud(80), .4); P('f8.1', thud(95), .4); P('f9', thud(60, .5), .6); P('f10', pop(380), .2, 1.2); [P('f11', tick(900+20*i), .16, 1.6+i*.09) for i in range(31)]; P('f12.1', ding(1047, 1.4), .26); P('f12.1', thud(60, .6), .5); P('f13.1', ding(784, 1.6), .18, .4); P('f13.1', whoosh(.3), .25, .9)
[P('g1.1', pop(400+(i*137) % 400), .13, .35+i*.2) for i in range(7)]; P('g2', whoosh(2), .16, 1.6); [P('g3', pop(700-60*i), .13, .4+i*.15) for i in range(7)]; P('g4', thud(65, .5), .8, 1.9); P('g6', thud(50, .8), .4); P('g6.1', thud(50, .8), .5); flow(C['g7']+1.6, C['g8']+.6, .35, .05); P('g8', whoosh(1.6), .14, .3); P('g8.1', pop(560), .25); P('g8.1', pop(480), .25, .35)
P('h1.1', pop(520), .28, .2); P('h2', pop(600), .28, .2); P('h3', pop(700), .28, .2); 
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
P('e2.1', pop(640), .2, 2.4); P('e3', whoosh(.4), .15, -.2); [P('f6', tick(1700), .07, .8+i*.449) for i in range(20)]; P('f11', pop(300), .2, .75); P('c3.1', thud(60), .5, .75); P('b8', thud(110), .3, 1.75); P('b8', thud(110), .3, 1.95); P('g5.1', thud(55, .5), .6, 1.1); P('a7.1', whoosh(.5), .2, .9)
# --- music: plucked loop, a different mood for each level ---
def pluck(f, s=.5, b=.35): t = tt(s); return (np.sin(2*np.pi*f*t)+b*np.sin(4*np.pi*f*t)*np.exp(-t*14)+.12*np.sin(12*np.pi*f*t)*np.exp(-t*40))*np.exp(-t*8)*np.minimum(1, t*500)
def bass(f, s=.38): t = tt(s); return np.tanh(1.6*np.sin(2*np.pi*f*t))*np.exp(-t*6)*np.minimum(1, t*200)
def pad(f, s): t = tt(s); return sum(np.sin(2*np.pi*f*d*t) for d in (1, 1.003, .997, 2.001))*.25*np.minimum(1, t*1.2)*np.minimum(1, (s-t)*1.2)
shk = lambda: nz(.06, 5000, 12000)*np.exp(-tt(.06)*70); hz = lambda m: 440*2**((m-69)/12); cache = {}
def note(kind, m, *a):
    k = (kind.__name__, m)+a
    if k not in cache: cache[k] = kind(hz(m), *a).astype('f4')
    return cache[k]
MAJ = [(48, [60, 64, 67, 71]), (45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (43, [59, 62, 67, 69])]; MIN = [(45, [57, 60, 64, 71]), (41, [57, 60, 65, 69]), (38, [57, 62, 65, 69]), (40, [56, 59, 64, 68])]
def groove(a, b, ch, bpm, lv, seed, drums=1, bs=1, lead=0):
    st = 60/bpm/2; n = int((b-a)/st); r = np.random.default_rng(seed); pat = [0, None, 2, 1, None, 3, 2, None, 1, None, 3, 0, 2, None, 1, 3]
    for i in range(n):
        T = a+i*st+(st*.12 if i % 2 else 0); root, c = ch[(i//8) % 4]; p = pat[i % 16]
        if p is not None: put(mus, T, note(pluck, c[p]+12*(1 if i % 32 > 23 else 0)), .16*lv*(1 if i % 2 == 0 else .75), .3*(-1)**i)
        if bs and i % 8 in (0, 3, 6): put(mus, T, note(bass, root-12+(7 if i % 8 == 6 else 0)), .17*lv)
        if drums and i % 2: put(mus, T, shk(), .10*lv, .2)
        if drums and i % 8 == 4: put(mus, T, tick(900), .16*lv, -.2)
        if lead and r.random() < .22: put(mus, T, note(pluck, c[r.integers(4)]+24), .06*lv, r.uniform(-.6, .6))
groove(.3, C['c2']-.4, MAJ, 104, .9, 1); groove(C['c4']-.1, C['c6']-.2, MAJ, 126, .95, 2); groove(C['c7'], C['c9']-.1, MIN, 104, .8, 3)
groove(C['a1'], C['a8']-.1, MAJ, 100, 1, 4, lead=1); groove(C['b1'], C['b6_end'], MIN, 104, .95, 5, lead=1); groove(C['b8'], C['b12_end']-.2, MAJ, 100, .95, 6)
groove(C['d1'], C['d5_end']+.4, MIN, 112, .95, 7, lead=1); groove(C['d6'], C['d6_end'], MIN, 132, .95, 8); groove(C['e1'], C['e4']-.1, MAJ, 108, 1, 9, lead=1); groove(C['e6'], C['e10_end'], MAJ, 108, 1, 10); groove(C['e11'], C['e16.1']-.15, MAJ, 116, 1, 11, lead=1)
for i in range(int((C['g6']-1-C['f1'])/8)):       # level 5: low pulse and pads
    a = C['f1']+i*8; root, c = MIN[i % 4]
    for m in (root, c[0], c[2]): put(mus, a, note(pad, m, 8.6), .055, 0)
    for k in range(8): put(mus, a+k, thud(48, .4).astype('f4'), .16 if k % 4 == 0 else .10)
groove(C['f6'], C['f9'], MIN, 104, .6, 12, drums=1, bs=0); groove(C['g1'], C['g4']-.1, MAJ, 96, .8, 13)
for m in (36, 48, 55, 60, 64): put(mus, C['g6']-.1, note(pad, m, 5.2), .06)
groove(C['g7'], C['g8_end'], MAJ, 92, .75, 14, drums=0); groove(C['h1'], C['END']-.35, MAJ, 104, 1, 15, lead=1)
# --- mix: duck music under the voice ---
v, r0 = sf.read(sys.argv[1]); v = resample_poly(v, 2, 1)[:N]; v = np.pad(v, (0, N-len(v)))
v = sosfilt(butter(2, 75, 'high', fs=SR, output='sos'), v); rms = np.sqrt(np.mean(v[np.abs(v) > .01]**2)); v *= .16/rms
env = np.sqrt(sosfilt(butter(1, 5, fs=SR, output='sos'), v**2).clip(0)); duck = 1/(1+env*13)
IN, r1 = sf.read(sys.argv[2]); i0 = round(round(C['INTRO']*60)/60*SR); bus = mus*duck[:, None]*1.15+fx*(.55+.45*duck[:, None])*.75; bus[i0:i0+len(IN)] += IN*.62
y = np.tanh((bus+v[:, None])*1.05); y[-int(.05*SR):] *= np.linspace(1, 0, int(.05*SR))[:, None]
sf.write(sys.argv[3], y, SR, subtype='PCM_24')
q = env > .03; R = lambda x: 20*np.log10(np.sqrt(np.mean(x**2))+1e-9); print('voice %.1f dB, music+fx under voice %.1f dB, in gaps %.1f dB, peak %.2f' % (R(v[q]), R(bus[q]), R(bus[~q]), np.abs(y).max()))
