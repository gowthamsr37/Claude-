E_ = lambda k: C[k+'_end']
CAPS = [w for q in json.load(open(D/'captions.json')) for w in q[2]]
def wt(id, w): return next((x[1] for x in CAPS if x[1] >= C[id]-.05 and x[0].lower().startswith(w)), C[id])
A = lambda t_, x, g=.3, pan=0: put(fx, t_, x, g, pan)
W_ = lambda id, o=0, g=.2: P(id, whoosh(.3), g, o-.18)
flow(.05, C['s1']-.2, .42, .06); P('h1.1', thud(70), .45); A(wt('h1.1', 'and'), pop(560), .3)
W_('s1'); P('s1', pop(420), .35, .35); W_('s1.1'); kev('s1.1', .25, .13); P('s1.2', pop(700), .3); P('s1.2', pop(820), .25, .1)
W_('s2'); P('s2.1', pop(500), .35); P('s2.1', whoosh(.5), .18, .1); P('s2.2', whoosh(.5), .18, .1); kev('s2.2', .5, .1); [P('s3', tick(1700+(i % 3)*250), .2, i*.38) for i in range(2, int((C['s3.1']+2.2-C['s3'])/.38))]; A(wt('s3.1', 'one'), thud(60, .6), .7); A(wt('s3.1', 'one'), ding(988), .2)
P('s4', thud(70), .5); A(wt('s4', 'another'), thud(48, .8), .7); flow(C['s4'], C['s5']-.4, 1.02, .08); P('s4.1', riser(1.8, 140, 300), .10, .1)
W_('s5'); P('s5', thud(70), .5, .2); P('s5', thud(60), .5, .35); P('s5', whoosh(.25), .35, .9); A(wt('s5', 'math')-.1, thud(45, .8), .9); A(wt('s5', 'math')-.05, ding(784), .22); P('s5.1', ding(1175), .22, .5)
W_('q1'); W_('q1.1'); A(wt('q1.1', 'one'), pop(560), .3); A(wt('q1.1', 'hundred'), thud(50, .7), .5); W_('q2'); [P('q2', pop(520+60*i), .25, .45+i*.13) for i in range(4)]; A(wt('q2', 'twenty'), pop(760), .3)
z = E_('q3')+.25; [A(z+i, beep(880), .3) for i in range(3)]; A(z, riser(2.95, 150, 520), .09)
W_('r1'); kev('r1', .9, .10); P('r1.1', whoosh(.6), .22, -.1); s0 = C['r1.2']+1.05; rate = 341/(C['r2']-.12-s0); A(s0, beep(1500), .3); A(s0-.05, whoosh(.5), .3)
[A(s0+i*.12, beep(1250 if i % 2 else 1050), .055, -.3 if i % 2 else .3) for i in range(int(300/rate/.12))]; [A(s0+101*i/rate, ding(660, .5), .13, .4) for i in (1, 2, 3, 4)]
P('r2', ding(1047, 1.4), .3); P('r2', ding(1319, 1.4), .25, .1); P('r2', ding(1568, 1.6), .25, .2); P('r2', thud(50, .8), .7); P('r2.1', pop(620), .3); P('r2.1', pop(420), .3, .3)
P('w1', whoosh(.35), .25, -.2); k = 0
while C['w1']+.75*k+.38 < C['w2']-.1: A(C['w1']+.75*k+.38, beep(1250), .16); k += 1
W_('w2'); [A(wt('w2', w)-.05, pop(480+70*i), .35) for i, w in enumerate(('hello', 'find', 'pay', 'leave'))]; [P('w2.1', tick(), .22, .2+.1*i) for i in range(13)]; P('w2.1', thud(50, .6), .5, 1.5); A(wt('w2.1', 'every'), pop(420), .3)
W_('w3'); A(wt('w3', 'same'), pop(520), .3); [A(wt('w3', 'fourteen')-.35+i*.05, pop(500+30*i), .14) for i in range(14)]; A(wt('w3', 'fourteen')+.4, ding(1175), .22)
P('w4', whoosh(.35), .25, -.2); A(wt('w4', 'hundred'), thud(60, .6), .5); A(wt('w4', 'plus')+.2, pop(520), .35); P('w4.1', ding(1175), .25); [P('w5', thud(90-6*i), .35, .5+i*.22) for i in range(4)]; [A(wt('w5', 'plus')+.15+i*.25, pop(480+60*i), .32) for i in range(4)]; P('w5.1', thud(48, .7), .6); P('w5.1', ding(1319), .28, 1.0)
W_('c1'); [P(q, pop(500+110*i), .35) for i, q in enumerate(('c1.1', 'c1.2', 'c1.3'))]; P('c1.3', ding(1319), .25, .15)
W_('e1'); P('e1', ding(1047), .22, .9); P('e1.1', pop(620), .3); P('e1.1', whoosh(.5), .3, .95); W_('e2'); P('e2', pop(560), .35, .05); P('e2.1', thud(60), .4); P('e2.1', riser(.9, 200, 600), .10, .1)
band(0, C['h1.1']-.05, 'run', 120, .9, 1, 2); band(C['h1.1'], C['s2']-.1, 'sun', 104, .95, 2); band(C['s2'], C['s4']-.1, 'sly', 104, .85, 3); band(C['s4'], C['s5']-.2, 'odd', 108, .85, 4)
band(C['s5.1'], C['q1']-.1, 'sun', 108, .95, 5); band(C['q1'], E_('q3')+.1, 'sly', 108, .9, 6); band(s0, C['r2']-.15, 'run', 138, 1.1, 7, 2); band(C['r2']+.1, C['w1']-.1, 'sun', 116, 1, 8, 2)
band(C['w1'], C['w3']-.1, 'sly', 104, .85, 9); band(C['w3'], C['c1']-.1, 'sun', 104, .85, 10); band(C['c1'], C['e1']-.1, 'run', 116, .95, 11, 2); band(C['e1'], C['e2.1']-.1, 'sun', 116, 1, 12, 2)
