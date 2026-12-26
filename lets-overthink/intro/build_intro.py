"""Writes intro.html (window.draw(t) renders any instant, 0..3s) and intro.wav. Usage: build_intro.py <font> <outdir>"""
import sys, re, json, pathlib, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent/"logo"))
import build_logo as L
out = pathlib.Path(sys.argv[2])
d = re.search(r'd="([^"]+)"', L.mark(L.INK)).group(1)
letters = []
def add(s, x, y, size, tr, small):
    for ch in s:
        p, b = L.text(ch, x, y, size, "X"); letters.append(dict(d=re.search(r'd="([^"]+)"', p).group(1), cx=(b[0]+b[2])/2, y=y, small=small))
        x += L.gs[L.cmap[ord(ch)]].width*size/L.upm + tr*size
add("let’s", 530, 300, 200, .004, 1); add("overthink", 520, 590, 370, .004, 0)
T0 = 1.76; STEP = .034
for i, l in enumerate(letters): l["t"] = T0 + i*STEP
html = '''<style>*{margin:0}svg{display:block}</style><svg width="1920" height="1080" viewBox="0 0 1920 1080"><defs><clipPath id="iris"><circle id="ic" r="0"/></clipPath><clipPath id="lid"><ellipse id="le" cx="512" cy="872" rx="64"/></clipPath></defs><g id="A"></g><g id="B" clip-path="url(#iris)"></g></svg><script>
const D="%s",LET=%s,YEL="#FFD21F",INK="#17131F",$=i=>document.getElementById(i);
const cl=x=>Math.max(0,Math.min(1,x)),pr=(t,a,b)=>cl((t-a)/(b-a)),lerp=(a,b,p)=>a+(b-a)*p,io=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
const back=p=>p<=0?0:p>=1?1:1+2.9*Math.pow(p-1,3)+1.9*Math.pow(p-1,2);
const P=document.createElementNS("http://www.w3.org/2000/svg","path");P.setAttribute("d",D);const N=P.getTotalLength();
function drop(t){ // dot falls, lands .30, rebounds, settles .52
 if(t<.3){const p=t/.3;return[-1000*(1-p*p),1+.12*p]} if(t<.52){const p=(t-.3)/.22;return[-110*4*p*(1-p),1-.28*Math.exp(-p*14)]} return[0,1-.13*Math.exp(-(t-.52)*28)]}
const win=t=>{const p=pr(t,.66,1.38);return p*p*(2.2-1.2*p)};
function state(t){
 let o=back(pr(t,.54,.68)); for(const[a,b]of[[1.44,1.54],[2.46,2.6]])if(t>a&&t<b)o=Math.abs(1-2*(t-a)/(b-a));
 const w=win(t),tip=P.getPointAtLength(N*(1-w)); let tx=tip.x-512,ty=tip.y-872,m=Math.hypot(tx,ty)||1;
 let px=tx/m*26,py=ty/m*26; const s=pr(t,.54,.66);px*=s;py*=s;
 const g=io(pr(t,1.66,1.78)),h=io(pr(t,2.32,2.46)); px=lerp(px,27,g);py=lerp(py,-8,g);px=lerp(px,12,h);py=lerp(py,-26,h);
 const mv=io(pr(t,1.5,1.84)); const sh=t>1.3&&t<1.58?Math.sin((t-1.3)*105)*9*Math.sin(Math.PI*pr(t,1.3,1.58)):0;
 return{o,w,px,py,sc:lerp(.95,.575,mv),x:lerp(960-486.4,59.5,mv)+sh,y:lerp(540-511,230.5,mv)}}
function scene(t,s,bg,fg,small){const[dy,sq]=drop(t),v=N*s.w;
 const eye=`<g transform="translate(512 ${966+dy}) scale(${1/Math.sqrt(sq)} ${sq}) translate(-512 -966)"><circle cx="512" cy="872" r="94" fill="${fg}"/><g clip-path="url(#lid)"><circle cx="512" cy="872" r="64" fill="#fff"/><circle cx="${512+s.px}" cy="${872+s.py}" r="37" fill="${INK}"/></g></g>`;
 const line=v>1?`<path d="${D}" fill="none" stroke="${fg}" stroke-width="86" stroke-linecap="round" stroke-dasharray="${v} ${N*2}" stroke-dashoffset="${-(N-v)}"/>`:"";
 let w="";if(small)for(const l of LET){const p=pr(t,l.t,l.t+.24);if(p>0){const k=back(p);w+=`<path d="${l.d}" fill="${l.small?"#fff":YEL}" transform="translate(${l.cx} ${l.y+(1-k)*70}) scale(${Math.max(.01,k)}) translate(${-l.cx} ${-l.y})"/>`}}
 return`<rect width="1920" height="1080" fill="${bg}"/><g transform="translate(145 246) scale(.777)">${w}</g><g transform="translate(${s.x} ${s.y}) scale(${s.sc})">${line}${eye}</g>`}
window.draw=t=>{const s=state(t);$("le").setAttribute("ry",Math.max(0,64*s.o));$("A").innerHTML=scene(t,s,YEL,INK,0);
 const r=pr(t,1.52,1.84);$("ic").setAttribute("r",r>0?2100*r*r*r+37*s.sc*Math.min(1,r*8):0);$("ic").setAttribute("cx",s.x+s.sc*(512+s.px));$("ic").setAttribute("cy",s.y+s.sc*(872+s.py));$("B").innerHTML=r>0?scene(t,s,INK,YEL,1):""};draw(0)</script>''' 
(out/"intro.html").write_text(html.replace("%s", d, 1).replace("%s", json.dumps(letters), 1))
# --- original soundtrack, timed to the same events ---
sr = 48000; n = sr*3; mix = np.zeros((n, 2)); rng = np.random.default_rng(7)
def put(t, x, g=1, pan=0):
    i = int(t*sr); x = x[:n-i]; mix[i:i+len(x), 0] += x*g*(1-max(0, pan)); mix[i:i+len(x), 1] += x*g*(1+min(0, pan))
tt = lambda s: np.arange(int(s*sr))/sr
def thud(f, s=.3): t = tt(s); return np.sin(2*np.pi*(f*t+f*.09*(1-np.exp(-t*30))))*np.exp(-t*16)*np.minimum(1, t*900)
def pop(f, s=.12): t = tt(s); return np.sin(2*np.pi*(f*t+f*3*t*t))*np.exp(-t*38)*np.minimum(1, t*600)
def pluck(f, s=.7): t = tt(s); return (np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*12)+.15*np.sin(8*np.pi*f*t)*np.exp(-t*30))*np.exp(-t*7)*np.minimum(1, t*400)
def noise(s, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=sr, output="sos"), rng.standard_normal(int(s*sr)))
put(.30, thud(85), .8); put(.30, noise(.05, 800, 3000)*np.exp(-tt(.05)*90), .15); put(.52, thud(120), .35); put(.56, pop(620), .4)
win = lambda t: (lambda p: p*p*(2.2-1.2*p))(np.clip((t-.66)/.72, 0, 1))
t = tt(.92); p = np.clip(t/.72, 0, 1); f = 150*2**(2.3*p**1.6)*(1+.05*np.sin(2*np.pi*11*t)*p)
ph = 2*np.pi*np.cumsum(f)/sr; put(.66, (np.sin(ph)+.3*np.sin(2*ph))*np.sin(np.pi*np.clip(t/.92, 0, 1))**.7, .15)
g = np.arange(.66, 1.38, .0005); w = win(g)
for k in range(1, 27): put(g[np.searchsorted(w, k/27)], pop(900+55*k, .05), .13, (-1)**k*.4)
x = noise(.5, 300, 5000); e = np.sin(np.pi*np.minimum(1, tt(.5)/.5)**1.5)**2; put(1.44, x*e, .3)
put(1.84, thud(60, .5), .6)
sc = [523.25, 587.33, 659.26, 783.99, 880]
for i, l in enumerate(letters): put(l["t"]+.04, pluck(sc[i % 5]*(1 if i < 5 else 1.5 if i < 10 else 2)), .13, (i/13-.5)*.8)
for i, f in enumerate([130.81, 261.63, 392, 523.25, 659.26, 1046.5]): put(2.26, pluck(f, .8), .2 if i else .3, (i % 3-1)*.3)
put(2.53, pop(1100, .06), .22)
mix = np.tanh(mix*1.25); mix *= .84/np.abs(mix).max(); k = int(.18*sr); mix[-k:] *= np.linspace(1, 0, k)[:, None]**1.5
wavfile.write(out/"intro.wav", sr, (mix*32767).astype(np.int16))
