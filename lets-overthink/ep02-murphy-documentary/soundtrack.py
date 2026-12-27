"""Original score and sound design, mixed under the narration. Usage: soundtrack.py <narration.wav> <out.wav>"""
import sys, json, pathlib, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
SR = 48000; D = pathlib.Path(__file__).parent; C = json.load(open(D/'cues.json')); N = int(C['END']*SR); rng = np.random.default_rng(7)
mus, fx = np.zeros((N, 2), 'f4'), np.zeros((N, 2), 'f4'); tt = lambda s: np.arange(int(s*SR))/SR; W = 2*np.pi
def put(b, t, x, g=1, pan=0):
    i = int(t*SR)
    if i < 0 or i >= N: return
    x = x[:N-i]; b[i:i+len(x), 0] += x*g*(1-max(0, pan)); b[i:i+len(x), 1] += x*g*(1+min(0, pan))
flt = lambda x, f, k='low', o=2: sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
def nz(s, lo, hi, a=.01, r=.1): t = tt(s); return flt(rng.standard_normal(len(t)), [lo, hi], 'band')*np.minimum(1, t/a)*np.minimum(1, (s-t)/r)
def thud(f=50, s=1.2, d=5): t = tt(s); return (np.sin(W*(f*t+f*.10*(1-np.exp(-t*22))))+.25*np.sin(W*2*f*t)*np.exp(-t*8))*np.exp(-t*d)*np.minimum(1, t*700)*np.minimum(1, (s-t)*20)
def boom(): t = tt(4.5); return thud(36, 4.5, 1.2)+.35*flt(rng.standard_normal(len(t)), 300)*np.exp(-t*3.5)
def tick(f=2100): t = tt(.05); return (np.sin(W*f*t)+.5*np.sin(W*f*1.52*t))*np.exp(-t*150)
def ding(f=1319, s=1.2): t = tt(s); return (np.sin(W*f*t)+.35*np.sin(W*f*2.76*t)*np.exp(-t*9))*np.exp(-t*4.5)*np.minimum(1, t*500)
def whoosh(s=.6): t = tt(s); return nz(s, 200, 3500)*np.sin(np.pi*(t/s)**1.4)**2
def riser(s, a=70, b=420): t = tt(s); p = W*np.cumsum(a*(b/a)**(t/s))/SR; return (np.sin(p)+.4*np.sin(2.01*p)+.25*rng.standard_normal(len(t)))*(t/s)**2*np.minimum(1, (s-t)*40)
def buzz(s=.35, f=70): t = tt(s); return flt(np.sign(np.sin(W*f*t)), 900)*np.minimum(1, t*200)*np.minimum(1, (s-t)*60)
def glitch(): t = tt(.24); return nz(.24, 500, 7000, .002, .02)*(np.sin(W*31*t) > 0)+.5*buzz(.24, 55)
def heart(): x = np.zeros(int(.7*SR)); a = thud(48, .3, 13); x[:len(a)] += a; j = int(.24*SR); x[j:j+len(a)] += .65*a; return x
def horn(s=.9): t = tt(s); return flt(sum(np.sign(np.sin(W*f*t)) for f in (311, 392)), 1400)*np.minimum(1, t*30)*np.minimum(1, (s-t)*12)
def squeal(s=.7): t = tt(s); return np.sin(W*(1500*t-260*t*t)+3*np.sin(W*37*t))*np.exp(-t*3)*np.minimum(1, t*60)
def piano(f, s=4.):
    t = tt(s); x = sum(np.sin(W*f*k*np.sqrt(1+.0004*k*k)*t+k)/k**1.35*np.exp(-t*(.7+.45*k)) for k in range(1, 9)); return x*np.minimum(1, t*260)*np.minimum(1, (s-t)*4)
def pad(fs, s, lp=700, a=2., r=2.):
    t = tt(s); x = np.zeros(len(t))
    for f in fs:
        for d in (-.35, 0, .4): p = f*t+d*t*.6+.004*np.sin(W*.13*t+f); x += 2*((p+rng.random())%1)-1
    return flt(x/len(fs), lp)*np.minimum(1, t/a)*np.minimum(1, np.maximum(0, s-t)/r)
def pluck(f, s=.9): t = tt(s); return (np.sin(W*f*t)+.3*np.sin(W*2*f*t))*np.exp(-t*6)*np.minimum(1, t*300)
hz = lambda n: 440*2**((n-69)/12)
P = lambda k, x, g=.3, o=0, pan=0: put(fx, C[k]+o, x, g, pan)
def rng_(a, b, step, f):
    x, k = a, 0
    while x < b: f(x, k); x += step; k += 1
sp = lambda a, b: C[b]-C[a]
# ---------------------------------------------------------------- score
def chords(a, b, seq, dur, g, lp, lo=True):
    def f(x, k):
        n = seq[k % len(seq)]; s = min(dur+2.2, b-x+1.0)
        if s > 1.5: put(mus, x, pad([hz(m) for m in n], s, lp), g, .12*(-1)**k)
        if lo and s > 1.5: t = tt(s); put(mus, x, np.sin(W*hz(n[0]-12)*t)*np.minimum(1, t)*np.minimum(1, s-t), g*1.1)
    rng_(a, b, dur, f)
def arp(a, b, seq, dur, step, g, fn=pluck, oct=12): rng_(a, b, step, lambda x, k: put(mus, x, fn(hz(seq[int((x-a)//dur) % len(seq)][[0, 2, 1, 2][k % 4]]+oct)), g*(1, .7, .85, .6)[k % 4], .45*np.sin(k*1.7)))
dark = [(38, 45, 53), (38, 46, 53), (36, 45, 52), (37, 44, 52)]; hist = [(41, 48, 56), (39, 46, 55), (37, 44, 53), (36, 43, 52)]; surr = [(40, 47, 55), (40, 48, 55), (42, 48, 57), (39, 47, 54)]; run = [(43, 50, 58), (39, 46, 55), (46, 53, 62), (41, 48, 57)]; gold = [(41, 48, 57), (36, 43, 52), (38, 45, 53), (34, 41, 50)]
chords(.2, C['f10.1']+.6, dark, 7, .12, 420); chords(C['TITLE'], C['P2'], dark, 8, .10, 460); chords(C['P2']+.4, C['m15'], hist, 8, .085, 520); chords(C['m15'], C['p4'], dark, 7, .10, 420); chords(C['p5'], C['q4'], surr, 8, .085, 620); chords(C['q5'], C['q6.1']+1, surr, 6, .08, 640)
chords(C['q8'], C['P4'], hist, 7, .08, 600); chords(C['P4'], C['e9.1'], run, 4.8, .08, 800); chords(C['e10'], C['e12.2'], dark, 6, .10, 420); chords(C['e14'], C['e17.2'], dark, 7, .095, 480); chords(C['e17.2'], C['P5'], run, 4.8, .08, 900)
chords(C['P5'], C['t3'], hist, 7, .085, 560); chords(C['t4.1'], C['t10'], gold, 7, .075, 900); chords(C['t10'], C['t11.1'], dark, 7, .10, 420); chords(C['t11.1']+1.4, C['z5'], gold, 7, .08, 1000); chords(C['z5'], C['END']+1, gold, 9, .06, 800)
arp(C['p5']+1, C['q4'], surr, 8, .5, .035, oct=24); arp(C['P4']+2.6, C['e8'], run, 4.8, .3, .05); rng_(C['P4']+2.6, C['e8'], .6, lambda x, k: put(mus, x, thud(55, .35, 14), .16)); arp(C['e17.2'], C['e19'], run, 4.8, .3, .05); arp(C['t7'], C['t10'], gold, 7, .5, .04, oct=24)
def pno(a, b, seq, dur, g, pat=(0, 1, 2, 3)):
    def f(x, k):
        n = seq[k % len(seq)]; m = (n[0], n[1]+12, n[2]+12, n[0]+24)
        for j, i in enumerate(pat): put(mus, x+j*dur/len(pat)+rng.uniform(0, .012), piano(hz(m[i])), g*(1, .7, .8, .6)[j % 4], (.2, -.2, .3, -.3)[i])
    rng_(a, b, dur, f)
pno(C['m9'], C['m12'], hist, 7, .07); pno(C['m14'], C['m15']-1, hist, 5, .06); pno(C['t1'], C['t2'], hist, 6, .06); pno(C['t4.1']+.6, C['t7'], gold, 5, .085); pno(C['t11.1']+1.6, C['z4']+3, gold, 5.2, .10); pno(C['z5'], C['END']-3, gold, 5.2, .07)
put(mus, C['END']-2.6, piano(hz(41), 2.6), .12); put(mus, C['END']-2.6, piano(hz(65), 2.6), .07)
# ticking clock and heartbeat
def ticks(a, b, st=1., g=.05): rng_(a, b, st, lambda x, k: put(fx, x, tick(2100 if k % 2 else 1700), g, .3*(-1)**k))
def beats(a, b, st=1.05, g=.35): rng_(a, b, st, lambda x, k: put(fx, x, heart(), g*(.6+.4*min(1, (x-a)/4))))
ticks(.5, C['f2'], 1, .07); ticks(C['f3'], C['f9'], .5, .035); beats(C['f5'], C['f8.1']+2.6, .95, .28); ticks(C['a1'], C['a2'], 1, .06); beats(C['p3'], C['p4'], .9, .3); ticks(C['q4'], C['q5'], 1, .05); beats(C['e9.1']+.6, C['e10'], 1, .4); ticks(C['e12'], C['e12.2']+.3, 1, .08); beats(C['t3'], C['t3.1'], .8, .4); ticks(C['t10'], C['t11.1']-.5, 1, .05); ticks(C['z5']+1.4, C['END']-.8, 1, .05)
# ---------------------------------------------------------------- effects
rain = lambda a, b, g=.05: put(fx, a, nz(b-a, 900, 6500, .5, .5), g)
wind = lambda a, b, g=.10: put(fx, a, (lambda x: x*(.6+.4*np.sin(W*.17*np.arange(len(x))/SR)))(nz(b-a, 120, 700, .8, .8)), g)
rain(C['f6'], C['f9'], .06); rain(C['a1.1'], C['a2'], .04); rain(C['p3.1'], C['p4'], .035); rain(C['e6'], C['e7.1']+1.1, .05); rain(C['e19'], C['P5'], .05); rain(C['t10.1']+2.85, C['t11'], .05); wind(C['m1']-.4, C['m2']); wind(C['m13'], C['m15'], .06); wind(C['t1'], C['t2'], .08)
for x0, x1 in (('P2', 'p1'), ('t1', 't2'), ('t3', 't4')): put(fx, C[x0], nz(C[x1]-C[x0], 2500, 7000, .4, .4)*(rng.random(int(sp(x0, x1)*SR)) > .9985), .5)          # film crackle
P('f1.1', buzz(.3, 60), .05, .7); P('f2', whoosh(), .14); P('f3', ding(660, .5), .1, .2); P('f3', buzz(.3, 50), .14, C['f3_end']-C['f3']+.05); P('f4', nz(1.2, 200, 900, .05, .7), .09, .2)
for i in range(3): P('f4', ding(1500-i*160, .18), .05, 1.0+i*.32)
P('f5', whoosh(.8), .14); P('f6', nz(.35, 300, 2500, .01, .2), .12); P('f7', nz(1.8, 60, 420, .3, 1.2), .22); P('f8', horn(), .035, .5, -.5); P('f8', horn(.5), .03, 1.6, .5)
P('f9', thud(45, 1.5), .5); P('f9', glitch(), .16, 1.3); P('f10.1', riser(sp('f10.1', 'TITLE')-.35), .16); P('TITLE', boom(), 1.0); P('TITLE', whoosh(1.2), .12, -.5)
for k in ('a1', 'a2', 'a3', 'a4', 'a5', 'a7', 'm2', 'm5', 'p6', 'p7', 'p10', 'p14', 'q2', 'q3', 'q8', 'e2', 'e10', 'e16', 'e17', 't2', 't7', 't8', 'z4'): P(k, whoosh(.5), .09, -.2)
for i, k in enumerate(('a2.1', 'a2.2', 'a2.3')): P(k, thud(120-i*14, .3, 14), .4, .25)
P('a2.3', thud(60, .8), .6, .7); P('a4.1', thud(40, 2, 3), .7, .1); P('a6', nz(1.4, 80, 500, .3, .8), .16); P('a6.1', thud(38, 2.2, 2.5), .8); P('a7.1', thud(44, 1.2), .55); P('a8', nz(.15, 1500, 7000, .002, .1), .3, .15)
for k in ('P2', 'P3', 'P4', 'P5'): P(k, boom(), .75, .3); P(k, riser(.9), .07, -.6)
P('m1.1', thud(46, 1.2), .6); P('m2', thud(52, .8), .8, 1.9); P('m3', nz(1.4, 1800, 5000, .02, .3)*(np.sin(W*7*tt(1.4)) > -.3), .05, .3)
for i in range(3): P('m3', thud(150, .2, 20), .35, 1.95+i*.22)
P('m3.1', ding(740, 1.2), .08); P('m4.1', nz(max(2, sp('m4.1', 'm5')), 70, 1800, .8, .3), .16)
for i in range(4): P('m5.1', tick(1200), .22, .3+i*.25)
P('m5.1', nz(1.4, 80, 2500, .2, .1), .28, 2.1); P('m6', nz(2.42, 70, 3000, .05, .02), .30); P('m6', riser(2.4, 90, 600), .10); P('m6', squeal(), .05, 2.4); P('m6', thud(40, 1.6, 3), 1.0, 2.4)
P('m7', thud(34, 2.6, 2), .8, .05); P('m8', nz(.8, 900, 4000, .02, .3), .04)
for i in range(8): P('m8', tick(900+60*i), .1, .1+i*.13)
P('m8.2', buzz(.4, 60), .10, 2.2); P('m8.2', thud(60, .8), .7, 2.25); P('m9.1', thud(42, 1.6, 3), .6); P('m10.1', thud(48, 1), .5, 2.4); P('m11', thud(55, 1), .7); P('m11.1', nz(.3, 700, 3000), .14, .85); P('m11.1', nz(.3, 700, 3000), .14, 1.75); P('m11.2', ding(523, .8), .08)
for i in range(4): P('m12', ding(560+i*70, .2), .06, 2.8+i*.45)
P('m12.1', nz(.7, 100, 900, .1, .2), .16, .1); P('m12.1', thud(70, .5, 10), .35, .75); P('m13.1', nz(.4, 150, 900), .16, 0); P('m13.1', thud(60, .7), .5, .15); P('m15', thud(36, 2.4, 2.2), .7)
P('p1.1', thud(56, .8), .45, 2.2); P('p1.2', thud(50, 1), .5); P('p3.1', nz(4.0, 60, 340, .5, .1), .18); P('p3.1', thud(42, 1.6, 3), .9, 4.0); P('p3.1', squeal(.6), .03, 4.0); P('p4', ding(880, 1.2), .06, .1)
for i in range(14): P('p6.1', ding(1800-i*70, .25), .02, i*.1, .4*(-1)**i)
P('p7.1', thud(40, 1.4, 3), .9); P('p7.1', ding(1319, .5), .05, .9); P('p7.2', nz(.8, 200, 900, .2, .3), .07, .2); P('p8', thud(45, 1.6, 3), .3, 2.0); P('p8', ding(988, .8), .06, 3.7)
P('p9', nz(3.6, 70, 900, .4, 1.6), .26); P('p10.1', thud(50, .9), .5, 1.2)
for i in range(int(sp('p11', 'p11.1')/.16)): P('p11', tick(1300), .05, i*.16)
for i in range(5): P('p11.1', thud(46, .9, 5), .75, i*.75); P('p11.1', nz(.6, 200, 5000, .005, .5), .10, i*.75)
for i in range(int(sp('p17', 'p18')/.62)): put(fx, np.ceil(C['p17']/.62)*.62+i*.62, thud(105, .2, 24), .28, .3*(-1)**i)
P('p17.1', thud(40, 1.6, 3), .5, 2.7); P('p18.1', glitch(), .07); P('p12', thud(44, 1), .4, .6)
for i, o in enumerate((.6, 1.1, 1.7, 2.2)): P('p12', nz(.25, 300, 2000), .10, o, .5*(-1)**i)
for i in range(48): P('p13', ding(500+i*9, .12), .018, 5.2+i*.075)
P('p13.1', thud(48, 1.2), .8, .5); P('p14', thud(80, .5, 9), .45, 1.7); P('p15.1', nz(.4, 200, 1500), .09); P('p15.1', thud(42, 1.5, 3), .55); P('p16.1', whoosh(.7), .15); P('p16.1', thud(46, 1), .5, .5)
rng_(C['q1'], C['q1.2']-1, 1.35/.42, lambda x, k: put(fx, x+2.4, thud(95, .25, 18), .45)); P('q1.1', riser(2.5, 200, 700), .05); P('q1.2', thud(40, 1.6, 3), 1.0, .2); P('q2.1', nz(.8, 500, 2500, .1, .1), .05); P('q3.1', ding(622, .8), .08, .9); P('q3.1', ding(622, .8), .08, 1.1); P('q10', nz(sp('q10', 'q4'), 80, 450, 1, 1), .10)
for i in range(10): P('q10', buzz(.18, 60+i*4), .05, 4.7+i*.22, .5*(-1)**i)
P('q10.1', thud(40, 1.6, 3), .8, 1.3); P('q4.1', nz(1.5, 60, 300, .8, .5), .12)
for i in range(100): P('q5', tick(1500+i*10), .028, .3+i*.05, .4*np.sin(i))
for o in (5, 6.2, 7.4, 8.6): P('q5', ding(784, .25), .06, o)
P('q6', thud(60, .7), .6, 2.1); P('q7', riser(sp('q7', 'q7.1')-.6), .12); P('q7.1', boom(), 1.05, .05); P('q8.1', nz(.2, 1500, 5000, .002, .15), .10, 1.2); P('q9', glitch(), .09, 1.2); P('q9.1', buzz(.5, 50), .12, 1.6); P('q9.1', thud(40, 1.6, 3), .7, 1.6)
P('e1.1', thud(44, 1.4, 3), .8); [P('e2', thud(110, .22, 18), .4, o+.42) for o in (3, 4.7, 6.2, 7.1, 8.4)]; [P('e2', ding(1047, .3), .05, o+1) for o in (3, 4.7, 6.2, 7.1, 8.4)]; P('e3', thud(36, 2.4, 2.2), .8, .6); P('e3.1', glitch(), .06)
P('e4', buzz(.35, 50), .16, 1.95); [P('e4.1', ding(f, .25), .07, i*.16) for i, f in enumerate((1047, 1319, 1047, 1319, 1047, 1319))]
def win(k, o): [P(k, ding(f, .5), .07, o+i*.07) for i, f in enumerate((784, 988, 1175))]
win('e5.1', .3); win('e6.1', .35); win('e7.1', 1.45); win('e20.1', .4); P('e6.1', whoosh(.3), .2); P('e7.1', nz(1.6, 80, 900, .1, .5), .2, 1.15); P('e20', buzz(.3, 60), .10, .1); [P('e20.1', thud(130, .15, 24), .25, i*.23) for i in range(8)]
P('e8.1', nz(1.4, 300, 2500, .6, .4), .06, .5); P('e9.1', buzz(.25, 45), .22, .33); P('e9.1', thud(34, 3, 1.8), .9, .36)
for k, o in (('e10', .6), ('e10.1', 0), ('e10.2', 0), ('e10.3', 0)): P(k, thud(62, .7, 7), .6, o)
P('e11.1', riser(1.5), .10); P('e11.1', nz(1.1, 90, 2200, .01, .8), .3, 1.7); P('e11.1', thud(38, 2, 2.6), .9, 2.0)
for i in range(3): P('e12.1', ding(1175, .3), .08, .2+i*.35)
P('e12.2', whoosh(.5), .16, .2); P('e12.2', thud(34, 2.6, 2), .9, .55); P('e13', nz(.4, 600, 2600), .12, 1.3); P('e13.1', boom(), 1.0, .08); P('e14.1', thud(38, 1.8, 2.6), .9, 2.6); P('e15.1', riser(2.6), .08, .4); P('e15.1', nz(.9, 90, 2000, .01, .6), .28, 3.4); P('e15.1', thud(40, 1.6, 3), .85, 3.6)
P('e16.1', thud(110, .25, 16), .4, 2.4); P('e16.1', ding(1175, .5), .07, 3.6); P('e16.1', nz(.3, 1500, 6000), .06, 6.1); P('e17.1', thud(44, 1.2), .7)
for i in range(100): P('e17.2', tick(1700+i*8), .028, .6+i*.022, .4*np.sin(i))
P('e18', thud(44, 2, 2.4), .9, .05); [P('e18', ding(f, 1.6), .07, .1+i*.05) for i, f in enumerate((698, 880, 1047, 1397))]; P('e19.1', nz(.8, 200, 1200), .05, 1.0)
P('t3.1', nz(sp('t3.1', 't3.2'), 60, 3200, .2, .02), .36); P('t3.1', riser(sp('t3.1', 't3.2'), 80, 800), .14); P('t3.2', squeal(1.2), .05); P('t3.2', thud(34, 3, 1.8), 1.2); P('t4', (lambda t: np.sin(W*3900*t)*np.exp(-t*.9))(tt(3.4)), .012)
P('t2.1', ding(988, .3), .04, 4.5); [P('t2.1', nz(.15, 1200, 5000), .10, 4.5+i*.4) for i in range(5)]; P('t6.1', whoosh(.8), .10, 4.2); P('t7.1', thud(95, .3, 14), .4, 1.3); P('t7.1', ding(784, 1), .05, 1.35); P('t8', nz(3.6, 90, 260, .2, .02), .14); P('t8', thud(120, .25, 18), .45, 3.7); P('t8.1', thud(80, .3, 13), .45, 2.1); P('t8.1', ding(880, .5), .06, 2.2)
P('t10', thud(36, 2.6, 2), .7); [P('t10.1', thud(42, 1.4, 3.4), .55, o) for o in (0, 1.45, 2.85)]; P('t11.1', riser(1.8, 60, 240), .06, -.3); P('t11.1', thud(38, 2.6, 2), .8, 1.6); P('z2', thud(40, 2, 2.6), .6, .7); [P('z3', ding(620+i*50, .2), .05, 2.9+i*.5) for i in range(6)]; P('z4', tick(900), .3, 1.1); win('z4', 1.15); P('z5.1', thud(38, 2.4, 2.2), .55, 1.3)
# ---------------------------------------------------------------- mix
nv, r0 = sf.read(sys.argv[1]); v = resample_poly(nv, SR, r0) if r0 != SR else nv; v = np.pad(v, (0, max(0, N-len(v))))[:N]
v = flt(v, 65, 'high'); v = v+.28*flt(v, [110, 260], 'band')+.12*flt(v, [2800, 6000], 'band')           # closer, warmer voice
ir = lambda s, d, lp: flt(rng.standard_normal((int(s*SR), 2))*np.exp(-np.arange(int(s*SR))/SR*d)[:, None], lp) if 0 else np.stack([flt(rng.standard_normal(int(s*SR))*np.exp(-np.arange(int(s*SR))/SR*d), lp) for _ in (0, 1)], 1)
def rev(x, h): h = h/np.sqrt((h**2).sum(0)); return np.stack([fftconvolve(x[:, i], h[:, i])[:N] for i in (0, 1)], 1)
room = rev(np.stack([v, v], 1), ir(.45, 14, 4200)); hall = rev(mus+.35*fx, ir(2.6, 2.4, 3200))
env = np.sqrt(np.maximum(0, flt(v*v, 5))); env /= np.percentile(env, 95); duck = 1/(1+1.5*np.clip(env, 0, 1)); duck = np.minimum(1, duck)[:, None]
gate = np.ones(N, 'f4')                                                                                    # strategic silence
for a, b in ((C['f10_end']+99, 0), (C['TITLE']-.42, C['TITLE']-.02), (C['q7.1']-.5, C['q7.1']), (C['e13.1']-.45, C['e13.1']), (C['t4']-.05, C['t4']+.02), (C['t11.1']-.7, C['t11.1']-.32)):
    if b > a: i, j = int(a*SR), int(b*SR); f = int(.05*SR); gate[i:i+f] = np.linspace(1, 0, f); gate[i+f:j] = 0
bed = ((mus*.85+hall*.40)*duck*.36+fx*(.55+.45*duck)*.62)*gate[:, None]
rms = lambda x: np.sqrt((x**2).mean()); sv = np.abs(v) > .02; k = .115/np.sqrt((v[sv]**2).mean()); out = k*(v[:, None]+.055*room)+bed*.62
print('voice rms', round(20*np.log10(rms(k*v[sv])), 1), 'bed rms', round(20*np.log10(rms(bed*.62)), 1), 'peak', round(float(np.abs(out).max()), 2))
for a, b in zip(['f1', 'TITLE', 'P2', 'P3', 'q1', 'P4', 'e9', 'P5', 't10', 'z1'], ['TITLE', 'P2', 'P3', 'q1', 'P4', 'e9', 'P5', 't10', 'z1', 'END']):
    i, j = int(C[a]*SR), int(C[b]*SR); print(a, 'bed', round(20*np.log10(rms(bed[i:j]*.62)), 1), 'music', round(20*np.log10(rms((mus*.85+hall*.4)[i:j]*.22*duck[i:j])), 1))
sf.write(sys.argv[2], np.tanh(out*.9)/.9*.9, SR, subtype='PCM_24')
