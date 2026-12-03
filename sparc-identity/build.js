const { chromium } = require('playwright');
const fs = require('fs');
const FULL = 'Service-contract Portfolio Analytics &amp; Risk Console';
const C = [
{ id:'01-keystone', bg:'radial-gradient(circle at 50% 35%,#f4ede2,#e2d6c3)', ink:'#3b3128', sub:'#7a6a58',
  name:'Keystone', note:'Architectural sculpture · cast ceramic',
  svg:`<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe6d8"/><stop offset="1" stop-color="#cbbba4"/></linearGradient>
  <linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8957b"/><stop offset="1" stop-color="#8a775f"/></linearGradient>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#e8551e"/></linearGradient>
  <filter id="s"><feGaussianBlur stdDeviation="14"/></filter></defs>
  <ellipse cx="200" cy="352" rx="150" ry="16" fill="#00000030" filter="url(#s)"/>
  <!-- low long slab (trailer) -->
  <polygon points="60,250 300,250 330,232 90,232" fill="#f6efe4"/><polygon points="60,250 300,250 300,340 60,340" fill="url(#a)"/><polygon points="300,250 330,232 330,322 300,340" fill="url(#b)"/>
  <!-- tall block (cab) cantilevered -->
  <polygon points="190,90 300,90 330,72 220,72" fill="#f9f3ea"/><polygon points="190,90 300,90 300,222 190,222" fill="url(#a)"/><polygon points="300,90 330,72 330,204 300,222" fill="url(#b)"/>
  <!-- the gap of light -->
  <polygon points="190,222 300,222 330,204 330,232 300,250 190,250" fill="url(#g)"/>
  <rect x="190" y="222" width="110" height="28" fill="url(#g)"/>`},
{ id:'02-continuum', bg:'linear-gradient(160deg,#f3efe8,#e6ddd0)', ink:'#5a2a1c', sub:'#9a6a55',
  name:'Continuum', note:'Impossible geometry · glazed terracotta',
  svg:`<defs><linearGradient id="t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2774f"/><stop offset="1" stop-color="#b8492a"/></linearGradient>
  <linearGradient id="t2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e3219"/><stop offset="1" stop-color="#6e2410"/></linearGradient>
  <linearGradient id="t3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3a27f"/><stop offset="1" stop-color="#d9714c"/></linearGradient></defs>
  <g transform="translate(200,215)">
  <polygon points="0,-150 130,75 95,95 0,-70 -35,-10 -70,-10" fill="url(#t1)"/>
  <polygon points="130,75 -130,75 -95,55 60,55 25,-5 95,95" fill="url(#t2)"/>
  <polygon points="-130,75 0,-150 0,-70 -95,55 60,55 -55,55" fill="url(#t3)"/>
  <polygon points="-35,-10 0,-70 25,-5 60,55 -55,55" fill="#f3efe8"/>
  <circle cx="2" cy="22" r="12" fill="#f4b23c"/></g>`},
{ id:'03-axle', bg:'linear-gradient(180deg,#e9efe8,#cfdccf)', ink:'#123d2c', sub:'#4d7262',
  name:'Axle Line', note:'Automotive abstraction · vitreous enamel on steel',
  svg:`<defs><linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7a5a"/><stop offset="1" stop-color="#0f3b2a"/></linearGradient>
  <radialGradient id="w" cx=".35" cy=".3"><stop offset="0" stop-color="#f6f1e6"/><stop offset="1" stop-color="#c9c1ae"/></radialGradient>
  <filter id="s"><feGaussianBlur stdDeviation="10"/></filter></defs>
  <ellipse cx="200" cy="330" rx="160" ry="12" fill="#0003" filter="url(#s)"/>
  <path d="M40 290 L40 150 Q40 110 80 110 L150 110 L150 190 L360 190 L360 290 Z" fill="url(#e)"/>
  <path d="M160 180 L360 80" stroke="#f0c94a" stroke-width="16" stroke-linecap="round"/>
  <circle cx="360" cy="80" r="14" fill="#f0c94a"/>
  <circle cx="110" cy="290" r="34" fill="url(#w)"/><circle cx="290" cy="290" r="34" fill="url(#w)"/>
  <circle cx="110" cy="290" r="10" fill="#123d2c"/><circle cx="290" cy="290" r="10" fill="#123d2c"/>`},
{ id:'04-bloom', bg:'radial-gradient(circle at 40% 30%,#f2eef7,#d9d1e6)', ink:'#3a2f52', sub:'#7b6f94',
  name:'Bloom', note:'Intelligence organism · frosted glass spheres',
  svg:(()=>{let s=`<defs><radialGradient id="f" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#b9aee0" stop-opacity=".7"/><stop offset="1" stop-color="#6f5fa8" stop-opacity=".8"/></radialGradient>
  <radialGradient id="c" cx=".35" cy=".3"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#f08a24"/></radialGradient></defs>`;
  const n=120,G=2.39996;for(let i=n;i>0;i--){const r=9*Math.sqrt(i),a=i*G;const x=200+r*Math.cos(a),y=200+r*Math.sin(a)*0.92;const rad=2+ i*0.11;
  s+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="url(#f)"/>`;}
  s+=`<path d="M265 290 L300 350 L235 300 Z" fill="url(#f)"/><circle cx="200" cy="200" r="13" fill="url(#c)"/>`;return s;})()},
{ id:'05-aperture', bg:'#f1ece1', ink:'#141414', sub:'#6b655a',
  name:'Aperture', note:'Negative space · honed basalt block',
  svg:`<defs><linearGradient id="k" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#0d0d0d"/></linearGradient><filter id="s"><feGaussianBlur stdDeviation="12"/></filter></defs>
  <rect x="80" y="340" width="260" height="14" rx="7" fill="#0003" filter="url(#s)"/>
  <polygon points="70,80 330,80 350,62 90,62" fill="#4a4a4a"/><polygon points="330,80 350,62 350,322 330,340" fill="#050505"/>
  <path d="M70 80 H330 V340 H70 Z M110 300 L200 140 L230 196 L290 120 L290 300 Z" fill="url(#k)" fill-rule="evenodd"/>
  <path d="M110 300 L200 140 L230 196 L290 120 L290 300 Z" fill="#f1ece1"/>
  <path d="M110 300 L290 300 L200 245 Z" fill="#e2dccd"/>
  <circle cx="290" cy="120" r="9" fill="#e5462b"/>`},
{ id:'06-bore', bg:'linear-gradient(180deg,#e7e7e4,#cfcfcb)', ink:'#2a2a2a', sub:'#6d6d68',
  name:'Bore', note:'Industrial minimalism · anodised machined aluminium',
  svg:`<defs><linearGradient id="top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb07a"/><stop offset="1" stop-color="#e5602a"/></linearGradient>
  <linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8401a"/><stop offset=".5" stop-color="#d6612e"/><stop offset="1" stop-color="#8a3313"/></linearGradient>
  <radialGradient id="h" cx=".6" cy=".7"><stop offset="0" stop-color="#fff6d0"/><stop offset=".4" stop-color="#ffcf6a"/><stop offset="1" stop-color="#6b2a0e"/></radialGradient>
  <filter id="s"><feGaussianBlur stdDeviation="14"/></filter></defs>
  <ellipse cx="200" cy="300" rx="160" ry="30" fill="#0004" filter="url(#s)"/>
  <path d="M60 200 v60 a140 50 0 0 0 280 0 v-60" fill="url(#side)"/>
  <ellipse cx="200" cy="200" rx="140" ry="50" fill="url(#top)"/>
  <g stroke="#ffffff40" stroke-width="1.2"><line x1="120" y1="168" x2="280" y2="232"/><line x1="140" y1="160" x2="300" y2="224"/><line x1="100" y1="176" x2="260" y2="240"/></g>
  <ellipse cx="250" cy="190" rx="22" ry="8" fill="url(#h)"/>`},
{ id:'07-resolve', bg:'linear-gradient(135deg,#fbf6ee,#efe4d4)', ink:'#1f3b3f', sub:'#5f7a7c',
  name:'Resolve', note:'Data transformation · tinted cast polymer',
  svg:(()=>{let s='';const cols=['#1f8a8a','#3a9a86','#6aa77d','#a7b06f','#d9a95a','#ee8d3c'];
  for(let c=0;c<6;c++)for(let r=0;r<5;r++){const t=c/5;const sz=26-c*1.5;const x=60+c*50, y0=110+r*40; const y=y0+(200-y0-sz/2)*t*t; const rot=t*45; const op=1- (c==5&&r!=2?1:0);
  if(c==5&&r!=2)continue; const S=c==5?54:sz;
  s+=`<g transform="translate(${x},${(c==5?200:y).toFixed(1)}) rotate(${rot})"><rect x="${-S/2}" y="${-S/2}" width="${S}" height="${S}" rx="${c==5?6:3}" fill="${cols[c]}" fill-opacity="${c==5?1:.85}"/><rect x="${-S/2}" y="${-S/2}" width="${S}" height="${S*0.35}" rx="3" fill="#fff" fill-opacity=".25"/></g>`;}
  s+=`<circle cx="310" cy="200" r="8" fill="#fff8e6"/>`;return s;})()},
{ id:'08-wordmark', bg:'linear-gradient(160deg,#d8402a,#a82a1a)', ink:'#fbf3e6', sub:'#f6cdbf', type:true,
  name:'Open Gate', note:'Typographic identity · layered ivory resin', svg:''}
];
(async()=>{
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:2});
for(const c of C){
 const mark = c.type ? `<svg viewBox="0 0 1000 260" width="1100">
  <defs><filter id="d"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#4a0d04" flood-opacity=".45"/></filter>
  <g id="L" font-family="'Helvetica Neue',Arial,sans-serif" font-weight="700" font-size="250">
   <text x="20" y="220">S</text><text x="210" y="220">P</text>
   <path d="M390 220 L465 35 L495 35 L570 220 L528 220 L480 98 L432 220Z"/>
   <text x="595" y="220">R</text>
   <path d="M960 75 A92 92 0 1 0 960 185" stroke-width="42" fill="none"/></g></defs>
  <g filter="url(#d)">
   <use href="#L" fill="#e9d9c2" stroke="#e9d9c2" transform="translate(10,12)" style="stroke-width:0"/>
   <use href="#L" fill="#fbf3e6"/>
   <path d="M960 75 A92 92 0 1 0 960 185" stroke="#e9d9c2" stroke-width="42" fill="none" transform="translate(10,12)"/>
   <path d="M960 75 A92 92 0 1 0 960 185" stroke="#fbf3e6" stroke-width="42" fill="none"/>
   <circle cx="480" cy="170" r="16" fill="#ffd166"/></g></svg>` : `<svg viewBox="0 0 400 400" width="520" height="520">${c.svg}</svg>`;
 const html=`<html><body style="margin:0;width:1600px;height:1000px;background:${c.bg};display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:${c.ink}">
 ${mark}
 ${c.type?'':`<div style="font-size:84px;font-weight:300;letter-spacing:.42em;margin:18px 0 0 .42em">SPARC</div>`}
 <div style="font-size:19px;letter-spacing:.18em;text-transform:uppercase;color:${c.sub};margin-top:${c.type?40:14}px">${FULL}</div>
 <div style="position:absolute;bottom:36px;left:48px;font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:${c.sub}">${c.id.slice(0,2)} — ${c.name} · ${c.note}</div>
 </body></html>`;
 await p.setContent(html);await p.screenshot({path:c.id+'.png'});}
await b.close();})();
