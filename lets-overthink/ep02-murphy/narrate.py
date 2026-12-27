"""Voices lines.txt with Kokoro (narrator af_heart, plus a small cast). Usage: narrate.py <kokoro.onnx> <voices.bin> <out.wav>. Writes cues.json + subtitles.srt here."""
import sys, json, re, pathlib, numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import onnxruntime as ort
from kokoro_onnx import Kokoro
D = pathlib.Path(__file__).parent; k = Kokoro(sys.argv[1], sys.argv[2]); SR = 24000
BAR = re.compile(r' \|(?:([\d.]+)\|)? ')                     # " | " or " |.7| "
SPOKEN = lambda q: BAR.sub(' ', q); PARTS = lambda q: BAR.split(q)[::2]; GAPS = lambda q: [float(z or .16) for z in BAR.split(q)[1::2]]
# how Heart delivers a line: speed, pitch, loudness in dB, how much longer her pauses between sentences get
MOOD = {'n': (.92, 1.0, 0, .22), 'h': (.86, .972, -2.6, .34), 'b': (.95, 1.018, .8, .16), 'd': (.88, .985, -.6, .30), 's': (.89, .99, -.8, .30), 'q': (1.0, 1.01, .5, .10)}
rows = [l.strip().split(' ~ ') for l in (D/'lines.txt').read_text().splitlines() if l.strip() and l[0] != '#']
def trim(x):
    i = np.flatnonzero(np.abs(x) > .012); return x[max(0, i[0]-480):i[-1]+1700]
CAST = {'N': ('af_heart', 'en-us'), 'K': ('am_puck', 'en-us'), 'J': ('am_onyx', 'en-us'), 'W': ('am_adam', 'en-us'), 'C': ('af_bella', 'en-us')}
def breathe(x, extra):
    """Lengthens the silences a sentence end leaves inside a line, so the listener can catch up."""
    h = 120; e = np.sqrt(np.array([np.mean(x[i:i+h]**2) for i in range(0, len(x)-h, h)])); q = np.r_[False, e < .010, False]; d = np.flatnonzero(np.diff(q.astype(int)))
    out = []; last = 0
    for a, b in zip(d[::2], d[1::2]):
        if (b-a)*h/SR > .11 and a > 8 and b*h < len(x)-2000: m = (a+b)//2*h; out += [x[last:m], np.zeros(int(extra*SR*min(1, (b-a)*h/SR/.25)), 'f4')]; last = m
    return np.concatenate(out+[x[last:]])
def voice(r):
    """A "+" after the delivery voices each beat on its own, for lists and short beats."""
    if len(r) > 4 and r[4][-1] == '+': return np.concatenate([np.r_[_say(r[:1]+[p]+r[2:4]+[r[4][:-1]]), np.zeros(4800, 'f4')] for p in PARTS(r[1])])
    return _say(r)
def _say(r):
    v, lang = CAST[r[3] if len(r) > 3 else 'N']; m = r[4] if len(r) > 4 else 'n'; sp, pit, db, ex = MOOD[m] if m in MOOD else (float(m), 1.0, 0, .12)
    x, _ = k.create(SPOKEN(r[1]), voice=v, speed=sp/pit, lang=lang); x = trim(x.astype('f4'))
    if pit != 1: n = int(len(x)/pit); x = np.interp(np.arange(n)*pit, np.arange(len(x)), x).astype('f4')
    if len(r) > 3 and r[3] == 'W': x = x*np.sign(np.sin(2*np.pi*55*np.arange(len(x))/SR))*.6+x*.5         # the printer talks like a printer
    return breathe(x*(.075/np.sqrt(np.mean(x[np.abs(x) > .01]**2))), ex)*10**(db/20)
C = pathlib.Path(sys.argv[3]).with_suffix('.cache'); C.mkdir(exist_ok=True); import hashlib
_v = voice
def voice(r):
    if len(r) == 1: return None
    f = C/(hashlib.md5('~'.join([r[1]]+r[3:]+['v5']).encode()).hexdigest()+'.npy')
    if not f.exists(): np.save(f, _v(r))
    return np.load(f)
with ThreadPoolExecutor(3) as ex: audio = list(ex.map(voice, rows))
from faster_whisper import WhisperModel
import difflib
from scipy.signal import resample_poly
W = WhisperModel('base.en', compute_type='int8', cpu_threads=1, num_workers=4); norm = lambda q: re.sub(r"[^a-z0-9']", '', q.lower())
def gaps(x, parts):
    """Sample index of the pause before each part after the first, located with speech recognition."""
    if len(parts) == 1: return []
    ws = [w for s in W.transcribe(resample_poly(x, 2, 3).astype('f4'), word_timestamps=True)[0] for w in s.words]
    A = [norm(w) for p in parts for w in p.split()]; B = [norm(w.word) for w in ws]
    at = {a+i: b+i for a, b, n in difflib.SequenceMatcher(None, A, B, False).get_matching_blocks() for i in range(n)}
    h = 120; e = np.sqrt(np.array([np.mean(x[i:i+h]**2) for i in range(0, len(x)-h, h)])); q = np.r_[e < .012, False]; g = []; s = None
    for i, v in enumerate(q):
        if v and s is None: s = i
        if not v and s is not None:
            if i-s >= 8: g.append((s*h/SR, i*h/SR))
            s = None
    out = []; idx = 0; lo = 0
    for p in parts[:-1]:
        idx += len(p.split()); j = at.get(idx); k0 = at.get(idx-1)
        if j is None: j = k0+1 if k0 is not None else round(len(ws)*idx/len(A))
        j = min(max(j, 1), len(ws)-1)
        w = (ws[j-1].end+ws[j].start)/2
        z = min((z for z in g if z[0] >= lo), key=lambda z: (0 if z[0]-.12 <= w <= z[1]+.12 else abs((z[0]+z[1])/2-w)) - .3*(z[1]-z[0]))
        out.append(int((z[0]+z[1])/2*SR)); lo = z[1]
    return out
def cgaps(r, x):
    if len(r) > 4 and r[4][-1] == '+': return list(np.cumsum([len(_say(r[:1]+[p]+r[2:4]+[r[4][:-1]]))+4800 for p in PARTS(r[1])][:-1]).tolist())
    f = C/(hashlib.md5('~'.join(r[1:]+['cut5']).encode()).hexdigest()+'.json')
    if not f.exists(): f.write_text(json.dumps(gaps(x, PARTS(r[1]))))
    return json.loads(f.read_text())
with ThreadPoolExecutor(4) as ex: cuts = list(ex.map(lambda q: cgaps(*q) if q[1] is not None else None, zip(rows, audio)))
t = 0.35; out = [np.zeros(int(t*SR), 'f4')]; cues = {}; subs = []
def add(x):
    global t; out.append(x.astype('f4')); t += len(x)/SR
for r, x, cut in zip(rows, audio, cuts):
    if x is None: cues[r[0]] = round(t, 3); add(np.zeros(int(({'INTRO': 1.4, 'L6': 3.4}.get(r[0], 1.5))*SR))); continue
    parts, gp = PARTS(r[1]), GAPS(r[1]); b = [0]+cut+[len(x)]
    for i, p in enumerate(parts):
        key = r[0]+(f'.{i}' if i else ''); on = b[i]+int(np.argmax(np.abs(x[b[i]:b[i+1]]) > .02)); cues[key] = round(t+(on-b[i])/SR, 3); s = t
        add(x[b[i]:b[i+1]]); subs.append((cues[key], t, p))
        if i < len(parts)-1: add(np.zeros(int(gp[i]*SR)))
    cues[r[0]+'_end'] = round(t, 3); add(np.zeros(int(float(r[2])*SR)))
cues['END'] = round(t, 3); y = np.concatenate(out); y *= .7/np.abs(y).max(); sf.write(sys.argv[3], y, SR)
json.dump(cues, open(D/'cues.json', 'w'), indent=0)
f = lambda s: '%02d:%02d:%02d,%03d' % (s//3600, s//60 % 60, s % 60, s*1000 % 1000)
srt = []
for a, z, p in subs:                                       # long sentences become two-line-friendly chunks
    p = re.sub('nineteen fifty-four', '1954', re.sub('Nineteen forty-nine', '1949', p))
    w = p.split(); n = max(1, round(len(p)/62)); c = [' '.join(w[len(w)*i//n:len(w)*(i+1)//n]) for i in range(n)]; tot = sum(map(len, c)); s = a
    for q in c: e = s+(z-a)*len(q)/tot; srt.append((s, e, q)); s = e
(D/'subtitles.srt').write_text('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{q}\n' for i, (a, b, q) in enumerate(srt)))
for i in range(len(subs)):
    d = subs[i][1]-subs[i][0]; r = len(subs[i][2])/max(d, .01)
    if not 7 < r < 24: print('odd pace', subs[i][2], round(d, 2), round(r, 1))
print('total', round(t, 1), 's')
