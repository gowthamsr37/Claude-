// node thumbnail.js <font> <out prefix>  -> <prefix>main.png
const {chromium}=require('playwright'),fs=require('fs');
const D=__dirname+'/../';
const lib=`
const grd=(x,y,r0,r1,st)=>{const q=g.createRadialGradient(x,y,r0,x,y,r1);st.forEach(([a,c])=>q.addColorStop(a,c));return q};
const full=c=>{g.fillStyle=c;g.fillRect(0,0,1920,1080)};
const glow=(x,y,r,c,a=1)=>S(()=>{g.globalCompositeOperation='screen';g.globalAlpha=a;g.fillStyle=grd(x,y,0,r,[[0,c],[1,'rgba(0,0,0,0)']]);g.fillRect(0,0,1920,1080)});
const blur=(px,f)=>S(()=>{const d=document.createElement('canvas');d.width=1920;d.height=1080;const o=g;g=d.getContext('2d');f();g=o;g.filter='blur('+px+'px)';g.drawImage(d,0,0);g.filter='none'});
const sh=(b,c,f,y=14)=>S(()=>{const d=document.createElement('canvas');d.width=1920;d.height=1080;const o=g;g=d.getContext('2d');f();g=o;g.shadowColor=c;g.shadowBlur=b;g.shadowOffsetY=y;g.drawImage(d,0,0)});
const word=(s,x,y,size,c,rot=0,al_='center')=>S(()=>{g.translate(x,y);g.rotate(rot);setF(size);g.textAlign=al_;g.textBaseline='middle';g.lineJoin='round';g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=30;g.shadowOffsetY=16;g.strokeStyle='#120A1C';g.lineWidth=size*.20;g.strokeText(s,0,0);g.shadowColor='transparent';g.strokeStyle=c;g.lineWidth=size*.035;g.fillStyle=c;g.strokeText(s,0,0);g.fillText(s,0,0)});
const ball=(x,y,r,c1,c2,c3)=>{circ(x,y,r*1.055,WHT);circ(x,y,r,c2);g.fillStyle=grd(x-r*.35,y-r*.45,r*.1,r*1.5,[[0,c1],[.5,c2],[1,c3]]);g.beginPath();g.arc(x,y,r,0,7);g.fill()};
const veins=(x,y,r,n,c)=>{for(let i=0;i<n;i++){const a=i/n*6.283+H(i)*.5,p=[];for(let k=0;k<5;k++){const q=r*(.98-k*.10);p.push([x+Math.cos(a+(H(i*5+k)-.5)*.16)*q,y+Math.sin(a+(H(i*5+k)-.5)*.16)*q])}line(p,c,r*.022);line([p[2],[p[2][0]+(H(i,3)-.5)*r*.18,p[2][1]+(H(i,4)-.5)*r*.18]],c,r*.014)}};
const lane=(n,x,y,k,c)=>at2(x,y,k,0,()=>{rr(-12,90,24,600,0,'#1B1526');rr(-105,-105,210,210,40,'#1B1526');rr(-88,-88,176,176,30,c);T(n,0,6,150,{c:'#FFFFFF'})});
const tuft=(cx,cy,w,h,n,c,seed)=>{g.fillStyle=c;g.beginPath();g.moveTo(cx-w,cy+h*.2);for(let i=0;i<n;i++){const u=(i+.5)/n,v=(i+1)/n,A=q=>Math.sin(q*3.14);g.quadraticCurveTo(cx-w+u*2*w-w*.09,cy-h*(.45+A(u)*.75+H(i,seed)*.35),cx-w+v*2*w,cy-h*A(v)*.62+h*.2*(1-A(v)))}for(let i=n;i>0;i--){const u=(i-.5)/n,v=(i-1)/n,A=q=>Math.sin(q*3.14);g.quadraticCurveTo(cx-w+u*2*w+w*.06,cy+h*(.35+A(u)*.42+H(i,seed+1)*.3),cx-w+v*2*w,cy+h*.2+h*A(v)*.12)}g.fill()};
const floor=(y,c1,c2,vx)=>{const q=g.createLinearGradient(0,y,0,1080);q.addColorStop(0,c1);q.addColorStop(1,c2);g.fillStyle=q;g.fillRect(0,y,1920,1080-y);S(()=>{g.beginPath();g.rect(0,y,1920,1080-y);g.clip();for(let i=-9;i<14;i++)line([[vx+i*110,y],[vx+i*420,1080]],'rgba(255,255,255,.10)',5);[.12,.34,.68].forEach(k=>line([[0,y+(1080-y)*k],[1920,y+(1080-y)*k]],'rgba(255,255,255,.10)',5))})};
const shelves=(c1,c2,cols)=>{full(c1);for(let j=0;j<5;j++){const y=170+j*150;for(let i=0;i<34;i++)rr(i*60+H(i,j+3)*14,y-50-H(i,j)*62,34+H(i,j+9)*18,50+H(i,j)*62,6,cols[Math.floor(H(i,j+20)*cols.length)]);rr(0,y,1920,18,0,c2)}};`;
const V={
main:`t=1.3;bg('yel');store();
const strip=(y0,y1,a,b)=>{const q=g.createLinearGradient(0,y0,0,y1);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,y0,1920,y1-y0);S(()=>{g.beginPath();g.rect(0,y0,1920,y1-y0);g.clip();for(let i=-12;i<16;i++)line([[960+i*150,y0],[960+i*230,y1]],'rgba(255,255,255,.16)',6)})};
strip(330,640,'#2FE07F','#0FA958');strip(640,1080,'#8A1238','#3A0420');rr(0,628,1920,24,0,INK);
S(()=>{g.translate(330,196);g.scale(.8,.8);for(let i=0;i<14;i++)line([[300+H(i)*140,325+i*15],[440+H(i)*140+H(i,2)*60,325+i*15]],'rgba(255,255,255,.55)',9);
till(1330,345,92,{busy:1,mood:'happy'});
sh(24,'rgba(0,40,10,.45)',()=>{person(560,400,92,{c:'#FFD21F',s:2,hat:8,open:1,look:[1,.1],mood:'happy',mv:1,ph:.4,lg:INK,noSh:1});person(960,383,108,{c:KEV,hat:11,s:90,open:1,look:[-.8,.8],mood:'smug',mv:1,ph:1.2,lg:INK,noSh:1,poseL:'wave',pose:'fwd'});cart(1165,505,1.15,12,4)},8);person(1875,398,88,{noArms:1,c:'#FFB45E',s:1,open:1,look:[1,0],mood:'happy',mv:1,ph:1.2,lg:INK,noSh:1});});
till(1440,880,96,{busy:0,open:.1,mood:'sad',goods:0});
word('Z',1765,745,80,'#FFFFFF',.15);word('z',1690,700,56,'#FFFFFF',.2);
sh(26,'rgba(20,0,10,.6)',()=>{person(690,800,104,{c:'#8EE3C8',s:4,open:.4,look:[1,.3],lg:INK,noSh:1,hat:3});cart(1060,1010,2.05,78,5,1,'#F4EFFF')},8);
sh(40,'rgba(50,0,0,.6)',()=>person(290,830,240,{c:RED,s:3,open:1,look:[.75,-.75],mood:'angry',sweat:1,lg:INK,noSh:1,noLegs:1,pose:'idle'}));
rr(-20,-20,1960,350,0,INK);rr(-20,322,1960,14,0,YEL);circ(1714,392,46,INK);circ(1714,392,35,'#5BE49B');
S(()=>{setF(168);const a='WHY THE ',b='OTHER LINE',w=g.measureText(a).width,W=w+g.measureText(b).width;const k=Math.min(1,1820/W);g.translate(960-W*k/2,95);g.scale(k,k);T(a,0,0,168,{a:'left',c:WHT,flat:1});T(b,w,0,168,{a:'left',c:'#3BE88A',flat:1})});
S(()=>{setF(168);const a='ALWAYS MOVES ',b='FASTER',w=g.measureText(a).width,W=w+g.measureText(b).width;const k=Math.min(1,1820/W);g.translate(960-W*k/2,240);g.scale(k,k);T(a,0,0,168,{a:'left',c:WHT,flat:1});T(b,w,0,168,{a:'left',c:YEL,flat:1})});`};
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+D+'film/index.html');const f=fs.readFileSync(process.argv[2]).toString('base64'),c=JSON.parse(fs.readFileSync(D+'cues.json'));
for(const k of Object.keys(V)){const u=await p.evaluate(async([c,f,src])=>{await init(c,f,1);t=1.3;g.setTransform(1,0,0,1,0,0);eval(src);return cv.toDataURL('image/png').slice(22)},[c,f,lib+V[k]]);fs.writeFileSync(process.argv[3]+k+'.png',Buffer.from(u,'base64'))}await b.close()})()
