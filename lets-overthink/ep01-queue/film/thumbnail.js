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
strip(330,690,'#2FE07F','#0FA958');strip(690,1080,'#8A1238','#3A0420');rr(0,680,1920,22,0,INK);
const sign=(y,n,c)=>{circ(1763,y,76,INK);circ(1763,y,61,c);T(n,1763,y+5,92,{c:INK,flat:1})};
const TC=['#FFB45E','#FFD21F',KEV,'#B9A5FF','#FFFFFF','#8EE3C8'],TH_=[0,8,11,4,1,2];
till(1450,560,72,{busy:1,mood:'happy',goods:1});sign(425,'1','#5BE49B');
sh(16,'rgba(0,40,10,.4)',()=>{for(let i=0;i<6;i++){const x=1300-i*158,k=i===2;for(let q=0;q<4;q++)line([[x-92-q%2*14,520+q*30],[x-128-H(i,q)*20,520+q*30]],'rgba(255,255,255,.85)',8);person(x,555,k?80:72,{c:TC[i],hat:TH_[i],s:k?90:[1,2,0,4,5,6][i],glasses:0,open:1,look:k?[-.8,.8]:[1,0],mood:k?'smug':'happy',mv:1,ph:1.1+i*.9,lg:INK,noSh:1,pose:k?'wave':'idle'})}},6);
till(1450,935,72,{busy:0,open:.1,mood:'sad',goods:0});sign(795,'2','#FF4B33');word('Z',1660,800,60,'#FFFFFF',.15);word('z',1625,750,42,'#FFFFFF',.2);
sh(16,'rgba(20,0,10,.6)',()=>{const c=['#8EE3C8','#FFFFFF','#FFB45E','#B9A5FF','#FFD21F'],h=[2,0,3,5,1];for(let i=4;i>=0;i--)person(1300-i*160,932,72,{c:c[i],hat:h[i],s:[4,5,7,12,14][i],glasses:0,open:.42,look:[1,.35],mood:'sad',lg:'#0D0812',noSh:1})},6);
sh(36,'rgba(20,0,10,.7)',()=>person(300,865,200,{c:RED,s:3,open:1,look:[.75,-.7],mood:'angry',sweat:1,lg:'#0D0812',noSh:1,noLegs:1}));
rr(-20,-20,1960,350,0,INK);rr(-20,322,1960,14,0,YEL);rr(24,358,392,150,30,INK);g.drawImage(LOGO,42,368,356,356*740/2179);
S(()=>{setF(168);const a='WHY THE ',b='OTHER LINE',w=g.measureText(a).width,W=w+g.measureText(b).width;const k=Math.min(1,1820/W);g.translate(960-W*k/2,95);g.scale(k,k);T(a,0,0,168,{a:'left',c:WHT,flat:1});T(b,w,0,168,{a:'left',c:'#3BE88A',flat:1})});
S(()=>{setF(168);const a='ALWAYS MOVES ',b='FASTER',w=g.measureText(a).width,W=w+g.measureText(b).width;const k=Math.min(1,1820/W);g.translate(960-W*k/2,240);g.scale(k,k);T(a,0,0,168,{a:'left',c:WHT,flat:1});T(b,w,0,168,{a:'left',c:YEL,flat:1})});`};
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+D+'film/index.html');const f=fs.readFileSync(process.argv[2]).toString('base64'),c=JSON.parse(fs.readFileSync(D+'cues.json'));
for(const k of Object.keys(V)){const u=await p.evaluate(async([c,f,src,logo])=>{await init(c,f,1);window.LOGO=new Image();LOGO.src='data:image/svg+xml;base64,'+logo;await LOGO.decode();t=1.3;g.setTransform(1,0,0,1,0,0);eval(src);return cv.toDataURL('image/png').slice(22)},[c,f,lib+V[k],fs.readFileSync(D+'../logo/wordmark-on-dark.svg').toString('base64')]);fs.writeFileSync(process.argv[3]+k+'.png',Buffer.from(u,'base64'))}await b.close()})()
