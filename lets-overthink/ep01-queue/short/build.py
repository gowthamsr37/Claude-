"""Voice, captions and sound for the vertical Short, reusing the long video's tools.
Usage: build.py voice <kokoro.onnx> <voices.bin> <narr.wav>  |  build.py sound <narr.wav> <out.wav>"""
import sys, json, re, pathlib
D = pathlib.Path(__file__).resolve().parent; P = D.parent; mode, *a = sys.argv[1:]
G = {'__file__': str(D/'x.py'), '__name__': 'short'}
if mode == 'voice':
    src = (P/'narrate.py').read_text(); keys = {l.split(' ~ ')[0] for l in (D/'lines.txt').read_text().splitlines()}
    src = src.replace("RECHECK = {'c4', 'z7'}", f'RECHECK = {keys!r}').replace('t = 0.35;', 't = 0.10;'); sys.argv = ['x', *a]; exec(src, G)
    ws = [w for s in G['W'].transcribe(G['resample_poly'](G['y'], 2, 3).astype('f4'), word_timestamps=True)[0] for w in s.words]; norm = G['norm']; caps = []
    for on, end, text in G['subs']:                        # word times: matched to the recognised words, the rest shared out by length
        w = text.split(); near = [q for q in ws if on-.15 <= q.start <= end+.05]; T = [None]*len(w)
        for i, j, n in G['difflib'].SequenceMatcher(None, [norm(q) for q in w], [norm(q.word) for q in near], False).get_matching_blocks():
            for k in range(n): T[i+k] = max(on, near[j+k].start)
        T[0] = on; T.append(end); known = [i for i, q in enumerate(T) if q is not None]
        for p, q in zip(known, known[1:]):
            L = [len(z)+1 for z in w[p:q]]; tot = sum(L)
            for i in range(p+1, q): T[i] = T[p]+(T[q]-T[p])*sum(L[:i-p])/tot
        ph = [[]]
        for i, q in enumerate(w):
            ph[-1].append(i)
            if re.search(r'[.,?:!]$', q) and i < len(w)-1: ph.append([])
        for p in ph:                                       # each phrase becomes even chunks that fit one line
            size = len(' '.join(w[i] for i in p)); n = -(-size//23); c = [[] for _ in range(n)]; run = 0
            for i in p: c[min(n-1, int((run+len(w[i])/2)/size*n))].append([w[i], round(T[i], 3)]); run += len(w[i])+1
            c = [q for q in c if q]; nxt = T[p[-1]+1]
            for q, e in zip(c, [q[0][1] for q in c[1:]]+[round(nxt, 3)]): caps.append([q[0][1], e, q])
    json.dump(caps, open(D/'captions.json', 'w'))
else:
    src = (P/'soundtrack.py').read_text(); sys.argv = ['x', a[0], '-', a[1]]
    i, j, k, m = (src.index(q) for q in ('# --- effects, tied', 'def note(', "band(C['c2']-.1", 'from scipy.signal import fftconvolve')); end = src[m:]
    x = end.index('IN, r1 = sf.read'); z = end.index('bus = mus*duck'); end = end[:x]+end[z:]; end = re.sub(r'; bus\[i0:.*', '', end)
    fl = re.search(r'def flow\(.*?(?=\nkev = )', src, re.S)[0]; kv = re.search(r'^kev = .*$', src, re.M)[0]
    cache = 'cache = {}\n' if 'cache = {}' not in src[j:k] else ''; hz = '' if 'hz = ' in src[j:k] else 'hz = lambda m: 440*2**((m-69)/12)\n'
    exec(src[:i]+fl+'\n'+kv+'\n'+cache+hz+src[j:k]+(D/'sound.py').read_text()+'\n'+end, G)
