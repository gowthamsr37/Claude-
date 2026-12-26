// Drawing kit. Logical canvas 1920x1080. Everything is a pure function of time t.
const YEL='#FFD21F',INK='#17131F',RED='#FF4B33',WHT='#FFFFFF',GRY='#4A4358';
const TH={ // one colour world per level: bg, foreground, accent, two background tones, crowd colours, leg colour
yel:{bg:YEL,fg:INK,acc:RED,s1:'#F8C60C',s2:'#EFB800',cr:[INK,'#6B4DE6','#16806F','#2E6FE8','#7A4A1E'],lg:INK},
org:{bg:'#FF9F45',fg:INK,acc:'#8F1606',s1:'#F79233',s2:'#EB8422',cr:[INK,'#5334C9','#0B5E5B','#1C55BF','#FFF1D6'],lg:INK},
crm:{bg:'#FFF1D6',fg:INK,acc:RED,s1:'#F8E4BE',s2:'#EFD5A4',cr:[INK,'#6B4DE6','#16806F','#2E6FE8','#E09A00'],lg:INK},
tea:{bg:'#0D5C5E',fg:WHT,acc:YEL,s1:'#115F62',s2:'#1B7173',cr:[YEL,'#FFF1D6','#8EE3C8','#B9A5FF','#FFB45E'],lg:'#06393B'},
drk:{bg:INK,fg:WHT,acc:RED,s1:'#1E1929',s2:'#2B243B',cr:[YEL,'#8EE3C8','#B9A5FF','#7CC8FF','#FFB45E'],lg:'#6A6080'},
sky:{bg:'#A9DCF5',fg:INK,acc:RED,s1:'#9BD2EE',s2:'#87C4E3',cr:[INK,'#6B4DE6','#16806F','#2E6FE8','#7A4A1E'],lg:INK}};
let g,Q=TH.yel,FG=INK,BG=YEL,ACC=RED,C={},t=0,K=1;
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,p)=>a+(b-a)*p,io=p=>{p=cl(p);return p*p*p*(p*(p*6-15)+10)},out=p=>1-Math.pow(1-cl(p),3),inn=p=>Math.pow(cl(p),3);
const back=p=>{p=cl(p);return p===0?0:1+2.7*Math.pow(p-1,3)+1.7*Math.pow(p-1,2)};
const spring=p=>p<=0?0:p>=1.6?1:1-Math.exp(-5.2*p)*Math.cos(9.5*p); // overshoots and settles
const boing=p=>{p=cl(p);const n=7.5625,d=2.75;return p<1/d?n*p*p:p<2/d?n*(p-=1.5/d)*p+.75:p<2.5/d?n*(p-=2.25/d)*p+.9375:n*(p-=2.625/d)*p+.984375};
const at=(id,d=.35,o=0)=>cl((t-C[id]-o)/d),on=(id,o=0)=>t>=C[id]+o,since=(id,o=0)=>t-C[id]-o;
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let x=Math.imul(s^s>>>15,1|s);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296};
const H=(i,k=1)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};
const S=f=>{g.save();f();g.restore()},al=(a,f)=>{if(a<=.004)return;S(()=>{g.globalAlpha*=cl(a);f()})};
const cam=(x,y,z,f)=>S(()=>{g.translate(960,540);g.scale(z,z);g.translate(-x,-y);f()});
const at2=(x,y,s,r,f)=>{if(s<=.001)return;S(()=>{g.translate(x,y);if(r)g.rotate(r);g.scale(s,s);f()})};
const shake=(id,o,amp,f)=>{const s=since(id,o);if(s<0||s>.6)return f();const a=amp*Math.exp(-s*8);S(()=>{g.translate(Math.sin(s*95)*a,Math.cos(s*83)*a);f()})};
const bg=n=>{Q=TH[n];BG=Q.bg;FG=Q.fg;ACC=Q.acc;g.fillStyle=BG;g.fillRect(-400,-400,2720,1880)};
const LAY={};const layer=(key,f)=>{let c=LAY[key];if(!c){c=LAY[key]=document.createElement('canvas');c.width=1920*K;c.height=1080*K;const o=g;g=c.getContext('2d');g.scale(K,K);f();g=o}g.drawImage(c,0,0,1920,1080);if(key[0]==='s')g.drawImage(c,1919,0,1920,1080)};
const rr=(x,y,w,h,r,c)=>{if(w<=0||h<=0)return;g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,Math.min(r,w/2,h/2));g.fill()};
const line=(pts,c,w,p=1,cap='round')=>{if(p<=0)return;let L=0;const d=[];for(let i=1;i<pts.length;i++){d.push(Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));L+=d[i-1]}let k=L*cl(p);g.strokeStyle=c;g.lineWidth=w;g.lineCap=cap;g.lineJoin='round';g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length&&k>0;i++){const q=Math.min(1,k/(d[i-1]||1));g.lineTo(mix(pts[i-1][0],pts[i][0],q),mix(pts[i-1][1],pts[i][1],q));k-=d[i-1]}g.stroke()};
const circ=(x,y,r,c)=>{if(r<=0)return;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
const ell=(x,y,a,b,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,Math.max(0,a),Math.max(0,b),0,0,7);g.fill()};
const poly=(p,c)=>{g.fillStyle=c;g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill()};
const spiral=(x,y,R,turns,w,c,rot=0,p=1)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.beginPath();const n=turns*40*p;for(let i=0;i<=n;i++){const a=i/40*6.283,r=R*(i/40/turns);g.lineTo(x+Math.cos(a+rot)*r,y+Math.sin(a+rot)*r)}g.stroke()};
const setF=(size)=>{g.font=`800 ${size}px Bri`;g.letterSpacing=(-size*.012)+'px'};
const TW=(s,size)=>{setF(size);return g.measureText(s).width};
const T=(s,x,y,size,o={})=>{const p=o.p===undefined?1:o.p;if(p<=0)return;S(()=>{g.translate(x,y);if(o.rot)g.rotate(o.rot);const k=o.flat?1:back(p);if(o.flat)g.globalAlpha*=cl(p);g.scale(k||.001,k||.001);setF(size);g.textAlign=o.a||'center';g.textBaseline='middle';if(o.ln){g.strokeStyle=o.ln;g.lineWidth=size*.14;g.lineJoin='round';g.strokeText(s,0,0)}g.fillStyle=o.c||FG;g.fillText(s,0,0)})};
// headline whose letters arrive one by one. s0 = seconds since it began
const TL=(s,x,y,size,s0,o={})=>{if(s0<=0)return;const w=TW(s,size);let cx=o.a==='left'?x:x-w/2;const st=o.st||.028;[...s].forEach((ch,i)=>{setF(size);const pre=g.measureText(s.slice(0,i)).width,cw=g.measureText(ch).width,p=(s0-i*st)/.42;if(p<=0||ch===' ')return;const q=spring(p);S(()=>{g.translate(cx+pre+cw/2,y+(1-q)*size*.55+(o.wave?Math.sin(t*5+i*.6)*size*.04:0));g.rotate((1-q)*(i%2?.35:-.35));g.scale(Math.max(.01,q),Math.max(.01,q));if(o.fall){const f=Math.max(0,o.fall-i*.03);g.translate((H(i,4)-.5)*300*f,1500*f*f);g.rotate((H(i,5)-.5)*7*f)}g.textAlign='center';g.textBaseline='middle';g.fillStyle=o.c||FG;if(o.sh){g.fillStyle=o.sh;for(let k=6;k>0;k--)g.fillText(ch,k*size*.009,k*size*.011);g.fillStyle=o.c||FG}g.fillText(ch,0,0)})})};
const pill=(s,x,y,size,o={})=>{const p=o.p===undefined?1:o.p;if(p<=0)return;const w=TW(s,size)+size*1.2,h=size*1.75;at2(x,y,back(p),o.rot||0,()=>{rr(-w/2+size*.09,-h/2+size*.13,w,h,h*.3,'rgba(0,0,0,.18)');rr(-w/2,-h/2,w,h,h*.3,o.bg||FG);T(s,0,size*.03,size,{c:o.c||BG})})};
const bubble=(x,y,s,size,p,o={})=>{if(p<=0)return;const w=TW(s,size)+size*1.3,h=size*1.9;at2(x,y,back(p),Math.sin(t*2+x)*.012,()=>{const bx=o.left?-w+50:-50;const c=o.c||WHT;g.globalAlpha*=1;rr(bx+6,-h-34,w,h,h*.42,'rgba(0,0,0,.14)');poly([[-6,0],[-22,-54],[26,-54]],c);rr(bx,-h-42,w,h,h*.42,c);T(s,bx+w/2,-h/2-40,size,{c:o.tc||INK})})};
const confetti=(id,o,n,x,y,sp=1)=>{const s=since(id,o);if(s<0||s>3.4)return;const cs=[RED,WHT,'#6B4DE6','#16A08A',YEL===BG?INK:YEL,'#7CC8FF'];for(let i=0;i<n;i++){const a=-Math.PI/2+(H(i,1)-.5)*2.3,v=(700+H(i,2)*1100)*sp,px=x+Math.cos(a)*v*s*Math.exp(-s*.55),py=y+Math.sin(a)*v*s*Math.exp(-s*.55)+560*s*s;if(py>1140)continue;S(()=>{g.translate(px,py);g.rotate(s*(4+H(i,3)*8)+i);g.scale(1,Math.cos(s*9+i));rr(-13,-8,26,16,3,cs[i%6])})}};
const dust=(x,y,s,r=40,c)=>{if(s<0||s>.6)return;for(let i=0;i<7;i++){const a=Math.PI*(1+i/6),d=r*(1+2.1*out(s/.6));al(.5*(1-s/.6),()=>circ(x+Math.cos(a)*d,y+Math.sin(a)*d*.35,r*.3*(1-s/.8),c||WHT))}};
const blink=s=>{const per=2.6+H(s)*2.4,ph=((t+H(s,2)*per)%per);return ph<.14?Math.abs(1-ph/.07):1};
// ---- the cast ----
const hat=(k,r,c)=>{const l=FG===WHT?WHT:INK;switch(k){
case 1:g.fillStyle='#2E6FE8';g.beginPath();g.arc(0,-r*.52,r*.72,Math.PI,0);g.fill();rr(r*.1,-r*.66,r*1.0,r*.2,r*.1,'#1C55BF');break;
case 2:g.fillStyle='#16A08A';g.beginPath();g.arc(0,-r*.5,r*.76,Math.PI,0);g.fill();rr(-r*.82,-r*.66,r*1.64,r*.28,r*.14,'#F4F0E6');circ(0,-r*1.3,r*.2,'#F4F0E6');break;
case 3:circ(0,-r*1.18,r*.36,c);circ(r*.12,-r*1.26,r*.08,'rgba(255,255,255,.4)');break;
case 4:poly([[0,-r*.98],[-r*.55,-r*1.36],[-r*.5,-r*.72]],'#FF7DB0');poly([[0,-r*.98],[r*.55,-r*1.36],[r*.5,-r*.72]],'#FF7DB0');circ(0,-r*1.0,r*.15,'#E0508A');break;
case 5:rr(-r*.5,-r*1.75,r,r*.95,r*.08,'#3A3348');rr(-r*.85,-r*.95,r*1.7,r*.19,r*.09,'#3A3348');rr(-r*.5,-r*1.14,r,r*.17,0,YEL);break;
case 6:g.strokeStyle='#8A8298';g.lineWidth=r*.17;g.beginPath();g.arc(0,-r*.1,r*1.08,Math.PI*1.08,-Math.PI*.08);g.stroke();rr(-r*1.28,-r*.42,r*.36,r*.68,r*.15,'#FFB45E');rr(r*.92,-r*.42,r*.36,r*.68,r*.15,'#FFB45E');break;
case 7:for(let i=-2;i<=2;i++)line([[i*r*.13,-r*.9],[i*r*.3,-r*1.42]],c,r*.13);break;
case 8:poly([[-r*.5,-r*.82],[r*.5,-r*.82],[r*.05,-r*1.95]],'#6B4DE6');for(let i=0;i<3;i++)circ((i-1)*r*.2,-r*(1.0+i*.24),r*.085,YEL);circ(r*.05,-r*1.98,r*.15,YEL);break;
case 9:g.strokeStyle=c;g.lineWidth=r*.13;g.lineCap='round';g.beginPath();g.moveTo(0,-r*.95);g.quadraticCurveTo(-r*.05,-r*1.35,r*.28,-r*1.42);g.moveTo(-r*.02,-r*.95);g.quadraticCurveTo(-r*.2,-r*1.2,-r*.36,-r*1.2);g.stroke();break;
case 10:g.fillStyle=RED;g.beginPath();g.arc(0,-r*.5,r*.74,Math.PI,0);g.fill();rr(-r*.95,-r*.64,r*1.2,r*.18,r*.09,'#C2301C');break}};
const eye=(x,y,r,o={})=>{if(r<.6)return;const c=o.c||FG,me=c===RED,m0=o.mood,lk=o.look||[1,0],m=Math.max(1,Math.hypot(...lk));let open=o.open===undefined?blink(o.s||1):o.open;
 S(()=>{g.translate(x,y);if(o.rot)g.rotate(o.rot);const q=o.sq||1;g.scale((o.flip?-1:1)/Math.sqrt(q),q);if(me&&r>10)circ(0,0,r*1.09,WHT);circ(0,0,r,c);
 if(r>18){g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=r*.09;g.lineCap='round';g.beginPath();g.arc(0,0,r*.84,Math.PI*1.12,Math.PI*1.42);g.stroke()}
 if(open>.03)S(()=>{g.beginPath();g.ellipse(0,0,r*.68,r*.68*open,0,0,7);g.clip();circ(0,0,r*.7,WHT);const px=lk[0]/m*r*.27,py=lk[1]/m*r*.27,pr=r*(o.pup||.39);if(o.hyp){spiral(0,0,r*.68,2.6,r*.11,INK,t*7)}else{circ(px,py,pr,INK);if(r>12)circ(px-pr*.32,py-pr*.36,pr*.26,WHT)}
  if(m0==='tired')rr(-r,-r,2*r,r*.92,0,c);if(m0==='angry')poly([[-r,-r],[r,-r],[r,-r*.12],[-r,-r*.62]],c);if(m0==='sad')poly([[-r,-r],[r,-r],[r,-r*.62],[-r,-r*.12]],c);if(m0==='sus'){rr(-r,-r,2*r,r*.72,0,c);rr(-r,r*.32,2*r,r,0,c)}});
 else if(r>9)line([[-r*.5,0],[r*.5,0]],me?'#C2301C':'rgba(255,255,255,.5)',r*.09);
 if(r>16&&(m0==='happy'||m0==='sad')){const up=m0==='happy';g.strokeStyle=c===INK||c==='#8F1606'?WHT:INK;g.lineWidth=r*.075;g.lineCap='round';g.beginPath();if(up)g.arc(0,r*.42,r*.43,Math.PI*.24,Math.PI*.76);else g.arc(0,r*1.2,r*.43,Math.PI*1.27,Math.PI*1.73);g.stroke()}
 if(o.hat)hat(o.hat,r,c);
 if(o.brow)line([[-r*.7,-r*(1.12+.2*o.brow)],[r*.55,-r*(1.32-.25*o.brow)]],c,r*.15);
 if(o.glasses){const gc=o.gc||INK;g.strokeStyle=gc;g.lineWidth=r*.12;g.beginPath();g.roundRect(-r*.88,-r*.66,r*1.76,r*1.3,r*.36);g.stroke();line([[-r*.88,-r*.1],[-r*1.2,-r*.24]],gc,r*.12);line([[r*.88,-r*.1],[r*1.2,-r*.24]],gc,r*.12);al(.5,()=>line([[-r*.5,-r*.4],[-r*.2,-r*.5]],WHT,r*.09))}});
 if(o.sweat)for(let i=0;i<2;i++){const s=(t*1.2+(o.s||0)*.3+i*.5)%1;al(cl((1-s)*2.5),()=>{const sx=x+r*(.95+.25*s)*(i?1:-1),sy=y-r*.75+s*s*r*1.3;g.fillStyle='#56B4F5';g.beginPath();g.arc(sx,sy,r*.13,-.42,Math.PI+.42);g.quadraticCurveTo(sx-r*.03,sy-r*.17,sx,sy-r*.33);g.quadraticCurveTo(sx+r*.03,sy-r*.17,sx+r*.13*Math.cos(.42),sy-r*.13*Math.sin(.42));g.fill()})}};
const crowd=s=>Q.cr[Math.floor(H(s,11)*5)];
// full character: legs walk with distance travelled, arms take poses
const person=(x,y,r,o={})=>{if(r<1||x<-r*3||x>2400)return;const s=o.s||1,c=o.c||crowd(s),me=c===RED,mv=cl(o.mv||0),ph=o.ph===undefined?x/(r*.62):o.ph,gy=y+r*1.55,air=o.air||0,lg=o.lg||(me?(FG===WHT&&BG!==TH.tea.bg?'#C2301C':INK):Q.lg);
 const bob=-Math.abs(Math.sin(ph))*r*.16*mv+Math.sin(t*2.4+s*1.7)*r*.03,yy=y+bob-air;
 if(!o.noSh)ell(x,gy,r*(.95-.4*cl(air/200)),r*.2,`rgba(0,0,0,${.17*(1-.6*cl(air/200))})`);
 if(r>11&&!o.noLegs)[0,1].forEach(k=>{const a=ph+k*Math.PI,hx=x+(k?1:-1)*r*.3,fx=hx+Math.sin(a)*r*.55*mv,fy=gy-air-Math.max(0,Math.cos(a))*r*.34*mv+(air>4?-r*.12:0);line([[hx,yy+r*.8],[(hx+fx)/2+r*.08*mv,(yy+r*.8+fy)/2],[fx,fy]],lg,r*.17);line([[fx,fy],[fx+r*.26*(o.face||1),fy]],lg,r*.19)});
 const arm=(k,p)=>{const sx=x+k*r*.92,sy=yy+r*.22;let e,h;const w=Math.sin(ph+(k>0?0:Math.PI))*mv;switch(p){case'up':e=[sx+k*r*.42,sy-r*.35];h=[sx+k*r*(.45+.12*Math.sin(t*11+k)),sy-r*1.15];break;case'wave':e=[sx+k*r*.45,sy-r*.2];h=[sx+k*r*(.55+.3*Math.sin(t*10)),sy-r*.95];break;case'hip':e=[sx+k*r*.5,sy+r*.28];h=[sx+k*r*.05,sy+r*.6];break;case'shrug':e=[sx+k*r*.3,sy+r*.4];h=[sx+k*r*.78,sy+r*.02];break;case'fwd':e=[sx+r*.35,sy+r*.35];h=[sx+r*.95,sy+r*.05];break;case'pt':e=[sx+k*r*.5,sy-r*.05];h=[sx+k*r*1.15,sy-r*.35];break;case'chin':e=[sx+r*.1,sy+r*.7];h=[sx-k*r*.5,sy+r*.55];break;default:e=[sx+k*r*.14+w*r*.2,sy+r*.42];h=[sx+k*r*.1+w*r*.55,sy+r*.8]}line([[sx-k*r*.08,sy],e,h],lg,r*.155);circ(h[0],h[1],r*.13,c);return h};
 if(r>20&&!o.noArms){const ps=o.pose||'idle',L=o.poseL||ps;const hl=arm(-1,L),hr=arm(1,ps);if(o.hold)o.hold(hr[0],hr[1],r)}
 const hk=o.hat!==undefined?o.hat:me?9:Math.floor(H(s,12)*9);
 eye(x,yy,r,{...o,c,s,hat:hk,rot:(o.rot||0)+mv*.09,glasses:o.glasses||(!me&&H(s,13)<.14&&hk!==6),gc:o.gc||(FG===WHT?'#06393B':INK),sq:o.sq||1+.03*Math.sin(t*2.4+s*1.7)})};
// ---- places ----
const store=(o={})=>{layer('store'+BG,()=>{const r=rng(9);g.fillStyle=Q.s1;g.fillRect(0,0,1920,232);for(let j=0;j<2;j++){const y=106+j*112;let x=-10;while(x<1930){const w=26+r()*46,h=34+r()*48,k=r();al(.75,()=>{if(k<.55)rr(x,y-h,w,h,7,Q.s2);else if(k<.8){rr(x,y-h*.75,w*.8,h*.75,12,Q.s2);rr(x+w*.25,y-h,w*.3,h*.3,3,Q.s2)}else{circ(x+22,y-22,22,Q.s2)}});x+=w+9+(r()<.12?60:0)}rr(-10,y,1940,13,0,Q.s2)}
  g.fillStyle=Q.s1;for(let i=-3;i<16;i++)poly([[960+(i-6)*150,232],[960+(i-6)*150+7,232],[960+(i-6)*330+14,1080],[960+(i-6)*330,1080]],Q.s1)})};
const lane=(y,r)=>rr(-60,y+r*1.55-r*.34,2700,r*.72,r*.3,Q.s2);
const till=(x,y,r,o={})=>{const F=FG===WHT?'#06393B':INK,gy=y+r*1.45,busy=o.busy===undefined?1:o.busy;const cx=x+r*2.55;
 line([[x+r*4.35,gy],[x+r*4.35,y-r*2.05]],F,r*.13);circ(x+r*4.35,y-r*2.3,r*.46,F);circ(x+r*4.35,y-r*2.3,r*.36,busy?'#5BE49B':RED);if(o.n)T(o.n,x+r*4.35,y-r*2.26,r*.48,{c:INK});
 person(cx,y-r*.75+(busy?Math.sin(t*9+y)*r*.05:0),r*.72,{s:90+Math.round(y),c:o.cc||(FG===WHT?'#8EE3C8':'#16806F'),hat:10,look:o.look||[-1,.5],mood:o.mood,open:o.open,noSh:1,noLegs:1,noArms:1});
 rr(x-r*1.0,y-r*.12,r*5.1,r*1.6,r*.2,F);rr(x-r*.85,y+r*.32,r*4.8,r*1.0,r*.12,FG===WHT?'#0A4B4D':'#2B243B');rr(x-r*1.1,y-r*.22,r*5.3,r*.3,r*.15,'#8A8298');
 if(o.goods!==0){const cs=[RED,YEL,'#8EE3C8',WHT,'#B9A5FF'];for(let i=0;i<4;i++){const u=((i/4+(busy?t*.55:0)+H(y))%1),gx=x-r*.8+u*r*2.5;al(cl(u*8)*cl((1-u)*8),()=>rr(gx-r*.13,y-r*(.52+.16*(i%2)),r*.28,r*(.34+.16*(i%2)),r*.05,cs[i%5]))}}
 rr(x+r*3.3,y-r*.85,r*.75,r*.55,r*.08,F);rr(x+r*3.38,y-r*.77,r*.59,r*.36,r*.05,busy&&Math.sin(t*14+y)>0?'#5BE49B':'#2B6B4C')};
const pos=(i,D,tt=t)=>{let k=i;for(let j=0;j<i&&j<D.length;j++)k-=io((tt-D[j]-.04-.05*Math.min(6,i-j))/.42);return k};
// one checkout line; D[i] = moment customer i is done. returns where "you" stand
const queue=o=>{const r=o.r||44,x0=o.x||1430,gap=o.gap||r*2.65,D=o.D||[];let me=null;if(!o.noLane)lane(o.y,r);if(!o.noTill)till(x0,o.y,r,{n:o.num,...(o.till||{})});
 const xs=(i,tt)=>{const gone=D[i]!==undefined?tt-D[i]:-1;return gone>0?x0+gone*gone*2300+gone*420:x0-pos(i,D,tt)*gap};
 for(let i=o.n-1;i>=0;i--){let x=xs(i,t);if(x>2050||x<-100)continue;const v=Math.abs(xs(i,t+.02)-x)/.02,isMe=i===o.me,mv=cl(v/160);let y=o.y,air=0;if(o.inP!==undefined){const p=cl((o.inP-Math.min(i,8)*.09)/.6);if(p<=0)continue;air=(1-boing(p))*700}
  if(isMe){me=[x,y];if(o.hideMe)continue}person(x,y,r,{s:(o.seed||Math.round(o.y))+i*7,c:isMe?RED:o.c,look:isMe&&o.look?o.look:[1,(H(i,o.y)-.5)*.5],mv,air,...(isMe?o.mine||{}:o.other||{})})}return me};
const speed=(y,n=9,c=FG,h=150)=>{for(let i=0;i<n;i++){const L=170+160*H(i),x=2100-((t*(2600+900*H(i,6))+H(i,y)*2600)%(2500));al(.3,()=>line([[x,y+(H(i,3)-.5)*h],[x-L,y+(H(i,3)-.5)*h]],c,5+5*H(i,7)))}};
const cloud=(x,y,k,c=WHT)=>{[[-70,0,38],[-24,-24,50],[36,-12,46],[82,4,32],[0,12,44]].forEach(q=>circ(x+q[0]*k,y+q[1]*k,q[2]*k,c))};
const road=(y,h,v,o={})=>{const L=(sp,f)=>f(t*v*sp);if(!o.noSky){for(let i=0;i<4;i++)cloud(((i*560+H(i)*200-t*(12+v*.02))%2300+2300)%2300-180,150+H(i,2)*90,.8+H(i,3)*.5,FG===WHT?Q.s2:WHT);
 [[.10,Q.s1,210,150],[.22,Q.s2,130,120]].forEach(([sp,c,hh,w],k)=>{const off=t*v*sp;const i0=Math.floor(off/w)-1;for(let i=i0;i<i0+2200/w+2;i++){const bh=hh*(.45+.9*H(i,20+k)),x=i*w-off;rr(x,y-bh,w-10,bh+10,8,c);if(k)for(let a=0;a<2;a++)for(let b=0;b<Math.floor(bh/40)-0;b++)if(H(i*7+a,b+3)>.35)rr(x+22+a*42,y-bh+18+b*36,22,16,3,Q.s1)}});}
 rr(-400,y,2720,h,0,'#2B243B');rr(-400,y,2720,12,0,'#4A4358');rr(-400,y+h-12,2720,12,0,'#4A4358');const st=230,off=(t*v)%st;for(let x=-off-st;x<2100;x+=st)rr(x,y+h/2-7,120,14,7,YEL)};
const car=(x,y,c,o={})=>{const w=o.dist===undefined?x:o.dist,b=Math.sin(t*23+x*.01)*1.6;if(x<-260||x>2200)return;S(()=>{g.translate(x,y+b);if(o.k)g.scale(o.k,o.k);ell(0,52-b,130,13,'rgba(0,0,0,.35)');const dk=o.dk||'rgba(0,0,0,.22)';
 g.fillStyle=c;if(c===RED){g.strokeStyle=WHT;g.lineWidth=12;g.lineJoin='round'}const body=()=>{g.beginPath();g.moveTo(-122,28);g.lineTo(-122,-8);g.quadraticCurveTo(-120,-28,-88,-30);g.lineTo(-62,-72);g.quadraticCurveTo(-56,-82,-40,-82);g.lineTo(30,-82);g.quadraticCurveTo(44,-82,52,-72);g.lineTo(78,-30);g.quadraticCurveTo(120,-26,124,-4);g.lineTo(124,28);g.closePath()};body();if(c===RED)g.stroke();g.fill();
 rr(-122,8,246,22,8,dk);poly([[-52,-34],[-34,-70],[26,-70],[56,-34]],'#CFEBFA');S(()=>{poly([[-52,-34],[-34,-70],[26,-70],[56,-34]],'#CFEBFA');g.beginPath();g.rect(-70,-140,160,107);g.clip();eye(2,-46,29,{c:o.dc||(c===RED?RED:INK),look:o.look||[1,0],s:o.s||3,open:o.open,mood:o.mood})});
 rr(112,-14,14,18,5,'#FFF3B0');rr(-124,-14,12,18,4,o.brake?'#FF2A12':'#B53A2A');if(o.brake)al(.35,()=>circ(-126,-4,26,'#FF2A12'));
 [-68,70].forEach(a=>{circ(a,30,28,INK);circ(a,30,14,'#B9B0CC');const q=w/28;for(let i=0;i<3;i++)line([[a,30],[a+Math.cos(q+i*2.09)*13,30+Math.sin(q+i*2.09)*13]],INK,4)});if(o.puff)for(let i=0;i<3;i++){const u=(t*2+i/3)%1;al(.4*(1-u),()=>circ(-140-u*90,22-u*20,8+u*18,WHT))}})};
const cart=(x,y,k,n,seed=1,p=1,cc)=>S(()=>{g.translate(x,y);g.scale(k,k);const r=rng(seed);const cols=[RED,YEL,WHT,'#B9A5FF','#8EE3C8','#FFB45E'],F=cc||FG;const per=n>50?13:7;for(let i=0;i<n;i++){const row=Math.floor(i/per),c=(i%per)-(per-1)/2,xx=c*22*(1-row*.035)+(r()-.5)*8,yy=-30-row*21-r()*6,rot=(r()-.5)*.7,q=r(),u=cl((p*n*1.15-i)/(n*.12));if(u<=0)continue;S(()=>{g.translate(xx,yy-(1-boing(u))*420);g.rotate(rot);const cx=cols[(i*7)%6];if(q<.35){rr(-11,-13,22,26,4,cx);rr(-11,-4,22,7,0,'rgba(0,0,0,.18)')}else if(q<.6){circ(0,0,12,cx);line([[0,-11],[4,-17]],'#16806F',3)}else if(q<.85){rr(-7,-10,14,26,5,cx);rr(-4,-18,8,9,2,cx)}else{rr(-13,-8,26,18,3,cx);rr(-13,-2,26,5,0,WHT)}})}
 const w=n>50?160:96;g.strokeStyle=F;g.lineWidth=9;g.lineJoin='round';g.lineCap='round';g.beginPath();g.moveTo(-w-26,-66);g.lineTo(-w,-40);g.lineTo(-w+22,34);g.lineTo(w-14,34);g.lineTo(w,-40);g.closePath();g.stroke();for(let i=1;i<5;i++){g.lineWidth=5;g.beginPath();g.moveTo(-w+2*w*i/5,-38);g.lineTo(-w+22+(2*w-36)*i/5,32);g.stroke()}circ(-w+45,60,15,F);circ(w-40,60,15,F);circ(-w+45,60,6,BG);circ(w-40,60,6,BG)});
const clock=(x,y,r,v,o={})=>{circ(x+r*.06,y+r*.1,r*1.12,'rgba(0,0,0,.15)');circ(x,y,r*1.12,o.c||INK);circ(x,y,r*.93,WHT);for(let i=0;i<12;i++){const a=i*Math.PI/6;line([[x+Math.sin(a)*r*.78,y-Math.cos(a)*r*.78],[x+Math.sin(a)*r*.86,y-Math.cos(a)*r*.86]],INK,r*.05)}line([[x,y],[x+Math.sin(v/12)*r*.45,y-Math.cos(v/12)*r*.45]],INK,r*.11);line([[x,y],[x+Math.sin(v)*r*.68,y-Math.cos(v)*r*.68]],RED,r*.08);circ(x,y,r*.09,INK)};
const milk=(x,y,k,rot=0)=>at2(x,y,k,rot,()=>{g.fillStyle=WHT;g.strokeStyle=INK;g.lineWidth=7;g.lineJoin='round';g.beginPath();g.moveTo(-34,60);g.lineTo(-34,-22);g.lineTo(-16,-58);g.lineTo(-16,-76);g.lineTo(16,-76);g.lineTo(16,-58);g.lineTo(34,-22);g.lineTo(34,60);g.closePath();g.fill();g.stroke();rr(-31,4,62,34,0,'#7CC8FF');T('MILK',0,22,23,{c:INK})});
const LEV=['','NORMAL PERSON','SLIGHTLY CONCERNED','DRAWING DIAGRAMS','HAS A SPREADSHEET','PLEASE GO OUTSIDE'];
const gauge=(X,Y,R,v)=>{const cs=['#5BC28A','#B7D350','#FFC93C','#FF8A3C',RED];g.lineCap='butt';circ(X,Y,0,INK);g.fillStyle=INK;g.beginPath();g.arc(X,Y,R*1.36,Math.PI-.0,0);g.lineTo(X+R*1.36,Y+R*.3);g.lineTo(X-R*1.36,Y+R*.3);g.fill();for(let i=0;i<5;i++){g.strokeStyle=cs[i];g.globalAlpha*=1;al(i<v?1:.28,()=>{g.strokeStyle=cs[i];g.lineWidth=R*.34;g.beginPath();g.arc(X,Y,R,Math.PI*(1+i/5)+.035,Math.PI*(1+(i+1)/5)-.035);g.stroke()})}const a=Math.PI*(1+cl(v/5,-.02,1.02));line([[X,Y],[X+Math.cos(a)*R*.78,Y+Math.sin(a)*R*.78]],WHT,R*.11);circ(X,Y,R*.16,WHT)};
const meter=(lv,o={})=>{const jit=lv>=4?Math.sin(t*31)*.05*(lv-3):Math.sin(t*3)*.03;const v=o.fall!==undefined?mix(4.65,.4,io(o.fall)):lv-.35+jit,X=1796,Y=112;const nm=o.name||LEV[lv];setF(36);const w=Math.max(TW(nm,36),TW('OVERTHINKING LEVEL',20))+44;al(.94,()=>rr(X-104-w,34,w+14,96,22,INK));gauge(X,Y,62,v);T('OVERTHINKING LEVEL',X-122,60,20,{a:'right',c:'#B9B0CC'});T(nm,X-122,98,36,{a:'right',c:lv>=4&&!o.name?'#FF7A66':WHT})};
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60+1e-6)).padStart(2,'0'),num=n=>Math.round(n).toLocaleString('en-US');
