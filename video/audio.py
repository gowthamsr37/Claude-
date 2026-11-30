# Synthesises the soundtrack: ambient pad + train/point-machine SFX, synced to scene.html timings.
import numpy as np, wave, sys
SR=44100; T=96; N=SR*T; t=np.arange(N)/SR
out=np.zeros((N,2))
def add(sig,start,gain=1.0,pan=0.0):
    i=int(start*SR); j=min(N,i+len(sig)); s=sig[:j-i]*gain
    out[i:j,0]+=s*(1-pan)/1; out[i:j,1]+=s*(1+pan)/1
# pad: Am F C G, 4s each
chords=[[220,261.6,329.6],[174.6,220,261.6],[196,261.6,329.6],[196,246.9,293.7]]
pad=np.zeros(N); rng=np.random.default_rng(1)
for k in range(T//4):
    ch=chords[k%4]; seg=np.arange(int(SR*4.6))/SR; env=np.minimum(1,seg/1.2)*np.minimum(1,(4.6-seg)/1.2)
    s=sum(np.sin(2*np.pi*f*seg+rng.random()*6)+.4*np.sin(2*np.pi*f*2.003*seg)+.3*np.sin(2*np.pi*f/2*seg) for f in ch)
    i=k*4*SR; j=min(N,i+len(seg)); pad[i:j]+=(s*env)[:j-i]
out+=np.stack([pad,pad],1)*0.035
# sub pulse every beat (90bpm) for drive
beat=60/90
for b in np.arange(0,T-1,beat):
    d=np.arange(int(SR*.25))/SR; add(np.sin(2*np.pi*55*d)*np.exp(-d*14),b,.08)
def clack(): d=np.arange(int(SR*.09))/SR; n=rng.standard_normal(len(d)); return (n*.6+np.sin(2*np.pi*180*d))*np.exp(-d*55)
def clacks(a,b,period):
    x=a
    while x<b:
        add(clack(),x,.22,-.2); add(clack(),x+.11,.18,.2); x+=period
clacks(0.3,7,.55); clacks(45,54,.5); clacks(73.5,88,.55)
# rumble under trains
for a,b in [(0,7),(44.8,54),(73.2,88)]:
    d=np.arange(int(SR*(b-a)))/SR; n=np.convolve(rng.standard_normal(len(d)),np.ones(200)/200,'same')
    env=np.minimum(1,d/1)*np.minimum(1,(b-a-d)/1); add(n*env*3,a,.25)
def whirr(dur):
    d=np.arange(int(SR*dur))/SR; f=120+40*np.sin(np.pi*d/dur)
    return (np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*.3+np.sin(2*np.pi*np.cumsum(f*2)/SR))*np.minimum(1,d/.1)*np.minimum(1,(dur-d)/.1)
def clunk(): d=np.arange(int(SR*.3))/SR; return (np.sin(2*np.pi*90*d)+.5*rng.standard_normal(len(d))*np.exp(-d*40))*np.exp(-d*12)
def chime(f=880): d=np.arange(int(SR*1.2))/SR; return (np.sin(2*np.pi*f*d)+.5*np.sin(2*np.pi*f*1.5*d))*np.exp(-d*3)
def click(): d=np.arange(int(SR*.03))/SR; return np.sin(2*np.pi*2000*d)*np.exp(-d*150)
add(whirr(2.0),38+2.4,.12); add(clunk(),38+4.4,.35); add(chime(1046),38+4.6,.08)
add(click(),54+1.5,.3); add(whirr(1.2),54+5.1,.1); add(clunk(),54+6.3,.3)
for k,tt in enumerate([2.7,4.5,6.3,8.1,9.9]): add(chime(660+k*110),54+tt,.05)
add(chime(1318),54+10,.07)
add(whirr(1.2),72+1.2,.08); add(clunk(),72+2.4,.25)
for k in range(4): add(chime(523*(1.25**k)),88+.5+k*.6,.05)
# transition whooshes
for s in [7,22,38,54,72,88]:
    d=np.arange(int(SR*.8))/SR; n=np.convolve(rng.standard_normal(len(d)),np.ones(30)/30,'same')
    add(n*np.sin(np.pi*d/.8)**2,s-.4,.25)
# master fade
fade=np.minimum(1,t/1.5)*np.minimum(1,(T-t)/2.5); out*=fade[:,None]
out/=np.max(np.abs(out))*1.12
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
