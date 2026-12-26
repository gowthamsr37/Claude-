// Drawing kit. Logical canvas 1920x1080. Everything is a pure function of time.
const YEL='#FFD21F',YL='#FFDF5C',INK='#17131F',RED='#FF4B33',WHT='#FFFFFF',GRY='#4A4358',DIM='#2A2436';
let g,FG=INK,BG=YEL,C={},t=0;
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,p)=>a+(b-a)*p,io=p=>{p=cl(p);return p*p*(3-2*p)},out=p=>1-Math.pow(1-cl(p),3);
const back=p=>{p=cl(p);return p===0?0:1+2.7*Math.pow(p-1,3)+1.7*Math.pow(p-1,2)};
const at=(id,d=.35,o=0)=>cl((t-C[id]-o)/d),on=(id,o=0)=>t>=C[id]+o,since=id=>t-C[id];
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let x=Math.imul(s^s>>>15,1|s);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296};
const H=(i,k=1)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};
const S=(f)=>{g.save();f();g.restore()};
const al=(a,f)=>{if(a<=0)return;S(()=>{g.globalAlpha*=cl(a);f()})};
const cam=(x,y,z,f)=>S(()=>{g.translate(960,540);g.scale(z,z);g.translate(-x,-y);f()});
const rr=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,Math.max(0,w),Math.max(0,h),Math.min(r,Math.max(0,w)/2,Math.max(0,h)/2));g.fill()};
const line=(pts,c,w,p=1)=>{if(p<=0)return;let L=0;const d=[];for(let i=1;i<pts.length;i++){d.push(Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));L+=d[i-1]}let k=L*cl(p);g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length&&k>0;i++){const q=Math.min(1,k/(d[i-1]||1));g.lineTo(mix(pts[i-1][0],pts[i][0],q),mix(pts[i-1][1],pts[i][1],q));k-=d[i-1]}g.stroke()};
const circ=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,7);g.fill()};
const T=(s,x,y,size,o={})=>{const p=o.p===undefined?1:o.p;if(p<=0)return;S(()=>{g.translate(x,y);if(o.rot)g.rotate(o.rot);const k=o.flat?1:back(p);if(o.flat)g.globalAlpha*=cl(p);g.scale(k||.001,k||.001);g.font=`800 ${size}px Bri`;g.textAlign=o.a||'center';g.textBaseline='middle';g.letterSpacing=(-size*.012)+'px';g.fillStyle=o.c||FG;g.fillText(s,0,0)})};
const TW=(s,size)=>{g.font=`800 ${size}px Bri`;g.letterSpacing=(-size*.012)+'px';return g.measureText(s).width};
const blinkAt=(tt,b)=>Math.abs(tt-b)<.08?Math.abs(tt-b)/.08:1;
const blink=(seed)=>{const per=2.6+H(seed)*2.4,ph=((t+H(seed,2)*per)%per);return ph<.14?Math.abs(1-ph/.07):1};
// a shopper: the eye from the logo
const eye=(x,y,r,o={})=>{if(r<.6)return;const c=o.c||FG,open=(o.open===undefined?blink(o.s||1):o.open),lk=o.look||[1,0],m=Math.max(1,Math.hypot(...lk));
 S(()=>{g.translate(x,y);if(o.rot)g.rotate(o.rot);const q=o.sq||1;g.scale(1/Math.sqrt(q),q);circ(0,0,r,c);if(open>.03)S(()=>{g.beginPath();g.ellipse(0,0,r*.68,r*.68*open,0,0,7);g.clip();circ(0,0,r*.7,WHT);circ(lk[0]/m*r*.27,lk[1]/m*r*.27,r*.39,INK)});
 if(o.brow)line([[-r*.75,-r*(1.05+.2*o.brow)],[r*.55,-r*(1.25-.25*o.brow)]],c,r*.15);
 if(o.sweat){const s=(t*1.3+(o.s||0))%1;g.globalAlpha*=1-s;circ(r*.95,-r*.7+s*r*1.2,r*.17,'#7CC8FF')}
 if(o.glasses){g.strokeStyle=o.gc||INK;g.lineWidth=r*.1;g.beginPath();g.roundRect(-r*.86,-r*.62,r*1.72,r*1.24,r*.34);g.stroke();line([[-r*.86,-r*.1],[-r*1.25,-r*.28]],o.gc||INK,r*.1);line([[r*.86,-r*.1],[r*1.25,-r*.28]],o.gc||INK,r*.1)}})};
const toward=(x,y,a,b)=>[a-x,b-y];
const bubble=(x,y,s,size,p,o={})=>{if(p<=0)return;const w=TW(s,size)+size*1.3,h=size*1.9;S(()=>{g.translate(x,y);const k=back(p)||.001;g.scale(k,k);const bx=o.left?-w+50:-50;g.fillStyle=o.c||WHT;g.beginPath();g.moveTo(-6,0);g.lineTo(-22,-52);g.lineTo(26,-52);g.fill();rr(bx,-h-42,w,h,h*.42,o.c||WHT);T(s,bx+w/2,-h/2-40,size,{c:o.tc||INK})})};
const pill=(s,x,y,size,o={})=>{const p=o.p===undefined?1:o.p;if(p<=0)return;const w=TW(s,size)+size*1.2,h=size*1.75;S(()=>{g.translate(x,y);if(o.rot)g.rotate(o.rot);const k=back(p)||.001;g.scale(k,k);rr(-w/2,-h/2,w,h,h*.3,o.bg||FG);T(s,0,size*.03,size,{c:o.c||BG})})};
// till + queue. D[i] = moment customer i leaves the till
const till=(x,y,r,o={})=>{rr(x-r*1.4,y+r*1.22,r*6.6,r*.3,r*.15,FG);rr(x+r*1.5,y-r*1.5,r*1.7,r*.75,r*.18,FG);eye(x+r*2.35,y-r*2.1,r*.62,{s:90+y,look:o.look||[-1,.5],c:FG,open:o.open})};
const pos=(i,D)=>{let k=i;for(let j=0;j<i&&j<D.length;j++)k-=io((t-D[j]-.05-.05*(i-j))/.38);return k};
const queue=(o)=>{const r=o.r||44,x0=o.x||1430,gap=o.gap||r*2.55,D=o.D||[];let me=null;if(!o.noTill)till(x0,o.y,r,o.till);
 for(let i=0;i<o.n;i++){const gone=D[i]!==undefined?t-D[i]:-1;let x=x0-pos(i,D)*gap,a=1;if(gone>0){x=x0+gone*gone*2600+gone*300;a=1-(x-x0-r*9)/300}
  if(x>2100||x<-120)continue;const isMe=i===o.me,hop=Math.abs(Math.sin(x/gap*Math.PI))*r*.16,p=o.inP?back(cl(o.inP*2.2-Math.min(i,6)*.18)):1;
  if(isMe)me=[x,o.y];al(a*(o.a===undefined?1:o.a),()=>eye(x,o.y-hop,r*p,{s:i+o.y,c:isMe?RED:(o.c||FG),look:isMe&&o.look?o.look:[1,(H(i,o.y)-.5)*.5],sweat:isMe&&o.sweat,open:isMe?o.open:undefined}))}return me};
const speed=(y,n=9,c=FG)=>{for(let i=0;i<n;i++){const x=1900-((t*2600+H(i,y)*2600)%2700);al(.35,()=>line([[x+0,y+(H(i,3)-.5)*130],[x-170-120*H(i),y+(H(i,3)-.5)*130]],c,7))}};
const LEV=['','NORMAL PERSON','SLIGHTLY CONCERNED','DRAWING DIAGRAMS','HAS A SPREADSHEET','PLEASE GO OUTSIDE'];
const meter=(lv,t0,o={})=>{const p=cl((t-t0)/.5);if(t<t0)return;S(()=>{const X=1790,Y=128,R=74;const ang=v=>Math.PI*(1+cl(v/5)),from=lv-1;let v=mix(from,lv,back(cl((t-t0-.35)/.6)))-.35;if(o.fall)v=mix(4.65,.3,io(o.fall));if(o.shake)v+=Math.sin(t*40)*.09;
 g.globalAlpha=out(p);if(o.box)rr(X-590,28,700,130,36,BG);g.lineCap='butt';for(let i=0;i<5;i++){g.strokeStyle=i<v?(i>=3?RED:FG):(BG===YEL?'#E3B400':'#3A3348');g.lineWidth=26;g.beginPath();g.arc(X,Y,R,Math.PI*(1+i/5)+.03,Math.PI*(1+(i+1)/5)-.03);g.stroke()}
 const a=ang(v);line([[X,Y],[X+Math.cos(a)*(R-20),Y+Math.sin(a)*(R-20)]],FG,9);circ(X,Y,13,FG);
 T('OVERTHINKING LEVEL',X-108,70,25,{a:'right'});T(o.name||LEV[lv],X-108,116,44,{a:'right',c:lv>=4&&!o.name?RED:FG,p:cl((t-t0-.3)/.35)})})};
const cart=(x,y,k,n,seed=1,p=1)=>S(()=>{g.translate(x,y);g.scale(k,k);const r=rng(seed);const cols=[RED,FG,WHT,FG===INK?GRY:'#B9B0CC'];const per=n>50?13:7;for(let i=0;i<Math.floor(n*p);i++){const row=Math.floor(i/per),w=n>50?22:22;const c=(i%per)-(per-1)/2;const xx=c*w*(1-row*.035)+(r()-.5)*8,yy=-30-row*21-r()*6;S(()=>{g.translate(xx,yy);g.rotate((r()-.5)*.7);const q=r();if(q<.4)rr(-11,-13,22,26,4,cols[i%4]);else if(q<.7)circ(0,0,12,cols[(i+1)%4]);else rr(-7,-16,14,32,5,cols[(i+2)%4])})}
 const w=n>50?160:96;g.strokeStyle=FG;g.lineWidth=9;g.lineJoin='round';g.beginPath();g.moveTo(-w-18,-62);g.lineTo(-w,-40);g.lineTo(-w+22,34);g.lineTo(w-14,34);g.lineTo(w,-40);g.closePath();g.stroke();for(let i=1;i<5;i++){g.lineWidth=5;g.beginPath();g.moveTo(-w+2*w*i/5,-38);g.lineTo(-w+2*w*i/5,32);g.stroke()}circ(-w+45,60,15,FG);circ(w-40,60,15,FG)});
const clock=(x,y,r,v,c=FG)=>{g.strokeStyle=c;g.lineWidth=r*.16;g.beginPath();g.arc(x,y,r,0,7);g.stroke();line([[x,y],[x+Math.sin(v)*r*.62,y-Math.cos(v)*r*.62]],c,r*.13);line([[x,y],[x+Math.sin(v/12)*r*.4,y-Math.cos(v/12)*r*.4]],c,r*.13)};
const milk=(x,y,k)=>S(()=>{g.translate(x,y);g.scale(k,k);g.fillStyle=WHT;g.strokeStyle=INK;g.lineWidth=7;g.lineJoin='round';g.beginPath();g.moveTo(-34,60);g.lineTo(-34,-22);g.lineTo(-16,-58);g.lineTo(-16,-76);g.lineTo(16,-76);g.lineTo(16,-58);g.lineTo(34,-22);g.lineTo(34,60);g.closePath();g.fill();g.stroke();line([[-34,-22],[34,-22]],INK,6);T('MILK',0,20,24,{c:RED})});
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60+1e-6)).padStart(2,'0');
const num=n=>Math.round(n).toLocaleString('en-US');
const car=(x,y,c,o={})=>{rr(x-105,y-46,210,92,30,c);rr(x-48,y-36,100,72,18,o.w||WHT);[[-70,-54],[52,-54],[-70,40],[52,40]].forEach(q=>rr(x+q[0],y+q[1],36,14,5,INK));eye(x+2,y,28,{c:INK,look:o.look||[1,0],s:o.s||x,open:o.open});if(o.brake){rr(x-110,y-36,14,22,5,RED);rr(x-110,y+14,14,22,5,RED)}};
