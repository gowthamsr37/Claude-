"""Voices lines.txt with Kokoro (narrator af_heart, plus a small cast). Usage: narrate.py <kokoro.onnx> <voices.bin> <out.wav>. Writes cues.json + subtitles.srt here."""
import sys, json, re, pathlib, numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import onnxruntime as ort
from kokoro_onnx import Kokoro
D = pathlib.Path(__file__).parent; k = Kokoro(sys.argv[1], sys.argv[2]); SR = 24000
rows = [l.strip().split(' ~ ') for l in (D/'lines.txt').read_text().splitlines() if l.strip() and l[0] != '#']
def trim(x):
    i = np.flatnonzero(np.abs(x) > .012); return x[max(0, i[0]-480):i[-1]+1700]
CAST = {'N': ('af_heart', 'en-us'), 'K': ('am_puck', 'en-us'), 'C': ('af_bella', 'en-us'), 'M': ('am_michael', 'en-us'), 'B': ('am_onyx', 'en-us'), 'V': ('af_nova', 'en-us')}
def voice(r):
    v, lang = CAST[r[3] if len(r) > 3 else 'N']; x, _ = k.create(r[1].replace(' | ', ' '), voice=v, speed=float(r[4]) if len(r) > 4 else 1.0, lang=lang)
    x = trim(x.astype('f4')); return x*(.075/np.sqrt(np.mean(x[np.abs(x) > .01]**2)))
C = pathlib.Path(sys.argv[3]).with_suffix('.cache'); C.mkdir(exist_ok=True); import hashlib
_v = voice
def voice(r):
    if len(r) == 1: return None
    f = C/(hashlib.md5('~'.join([r[1]]+r[3:]+['v3']).encode()).hexdigest()+'.npy')
    if not f.exists(): np.save(f, _v(r))
    return np.load(f)
with ThreadPoolExecutor(3) as ex: audio = list(ex.map(voice, rows))
from faster_whisper import WhisperModel
import difflib
from scipy.signal import resample_poly
W = WhisperModel('base.en', compute_type='int8', cpu_threads=1, num_workers=4); norm = lambda q: re.sub(r"[^a-z0-9']", '', q.lower())
RECHECK = {'c4', 'z7'}
def gaps(x, parts, key=''):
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
    if len(parts) > 1 and key in RECHECK:                 # these two once got a pause inside a word: take the silences whose pieces read back best
        import itertools
        def said(a, b): return norm(''.join(s.text for s in W.transcribe(resample_poly(np.pad(x[a:b], 6000), 2, 3).astype('f4'), temperature=0)[0]))
        num = lambda q: norm(q).replace('2009', 'twothousandnine')
        mids = [int((a+b)/2*SR) for a, b in g if a > .15 and b < len(x)/SR-.15]; memo = {}
        def score(c):
            e = [0, *c, len(x)]; tot = 0
            for p, a, b in zip(parts, e, e[1:]):
                if (a, b) not in memo: memo[a, b] = said(a, b).replace('2009', 'twothousandnine')
                tot += difflib.SequenceMatcher(None, num(p), memo[a, b], False).ratio()
            return tot
        best = max(itertools.combinations(mids, len(parts)-1), key=score); print(key, 'cuts', [round(c/SR, 2) for c in best], 'of', [round(c/SR, 2) for c in mids], round(score(best)/len(parts), 3)); return list(best)
    out = []; idx = 0; lo = 0
    for p in parts[:-1]:
        idx += len(p.split()); j = at.get(idx); k0 = at.get(idx-1)
        if j is None: j = k0+1 if k0 is not None else round(len(ws)*idx/len(A))
        j = min(max(j, 1), len(ws)-1)
        w = (ws[j-1].end+ws[j].start)/2
        z = min((z for z in g if z[0] >= lo), key=lambda z: (0 if z[0]-.12 <= w <= z[1]+.12 else abs((z[0]+z[1])/2-w)) - .3*(z[1]-z[0]))
        out.append(int((z[0]+z[1])/2*SR)); lo = z[1]
    return out
with ThreadPoolExecutor(4) as ex: cuts = list(ex.map(lambda q: gaps(q[1], q[0][1].split(' | '), q[0][0]) if q[1] is not None else None, zip(rows, audio)))
t = 0.35; out = [np.zeros(int(t*SR), 'f4')]; cues = {}; subs = []
def add(x):
    global t; out.append(x.astype('f4')); t += len(x)/SR
for r, x, cut in zip(rows, audio, cuts):
    if x is None: cues[r[0]] = round(t, 3); add(np.zeros(int(({'INTRO': 1.4, 'L6': 3.4}.get(r[0], 1.5))*SR))); continue
    parts = r[1].split(' | '); b = [0]+cut+[len(x)]
    for i, p in enumerate(parts):
        key = r[0]+(f'.{i}' if i else ''); on = b[i]+int(np.argmax(np.abs(x[b[i]:b[i+1]]) > .02)); cues[key] = round(t+(on-b[i])/SR, 3); s = t
        add(x[b[i]:b[i+1]]); subs.append((cues[key], t, p))
        if i < len(parts)-1: add(np.zeros(int(.16*SR)))
    cues[r[0]+'_end'] = round(t, 3); add(np.zeros(int(float(r[2])*SR)))
cues['END'] = round(t, 3); y = np.concatenate(out); y *= .7/np.abs(y).max(); sf.write(sys.argv[3], y, SR)
json.dump(cues, open(D/'cues.json', 'w'), indent=0)
f = lambda s: '%02d:%02d:%02d,%03d' % (s//3600, s//60 % 60, s % 60, s*1000 % 1000)
srt = []
for a, z, p in subs:                                       # long sentences become two-line-friendly chunks
    p = p.replace('nineteen ninety-nine', '1999')
    w = p.split(); n = max(1, round(len(p)/62)); c = [' '.join(w[len(w)*i//n:len(w)*(i+1)//n]) for i in range(n)]; tot = sum(map(len, c)); s = a
    for q in c: e = s+(z-a)*len(q)/tot; srt.append((s, e, q)); s = e
(D/'subtitles.srt').write_text('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{q}\n' for i, (a, b, q) in enumerate(srt)))
for i in range(len(subs)):
    d = subs[i][1]-subs[i][0]; r = len(subs[i][2])/max(d, .01)
    if not 7 < r < 24: print('odd pace', subs[i][2], round(d, 2), round(r, 1))
print('total', round(t, 1), 's')
