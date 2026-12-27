// node thumbnail.js <font> <out prefix>  -> <prefix>day.png (main), <prefix>no.png (A/B test)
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
day:`t=1.3;bg('drk');blur(9,()=>shelves('#2B2350','#1D1738',['#4B3F86','#6A4B94','#3E5C93','#7A4B7E','#4A7A8E']));
glow(360,600,820,'#23D67F',.95);glow(1420,480,900,'#A03BFF',.55);floor(840,'#3A2A78','#150E30',800);glow(330,930,520,'#23D67F',.55);lane('1',118,440,.9,'#16C172');
blur(1.2,()=>{[[905,715,82,'#FFB45E',1],[690,722,98,'#8EE3C8',2]].forEach(([x,y,r,c,s])=>person(x,y,r,{c,s,open:1,look:[-1,.1],mood:'happy',mv:1,ph:t*9+s,lg:'#0E0A18'}))});
person(400,735,150,{c:KEV,hat:11,s:90,open:1,look:[.9,-.2],mood:'smug',mv:1,ph:1.2,lg:'#0E0A18',pose:'wave'});
const X=1370,Y=560,R=345;sh(60,'rgba(0,0,0,.75)',()=>{
 ball(X,Y,R,'#FF9A7E','#F5553A','#8E1F1B');
 circ(X-20,Y-6,R*.68,'#E9D9C8');g.fillStyle=grd(X-60,Y-60,20,R*.75,[[0,'#FFFDF5'],[.7,'#F6E6D0'],[1,'#D9A98C']]);g.beginPath();g.arc(X-20,Y-6,R*.68,0,7);g.fill();veins(X-20,Y-6,R*.68,13,'#D8432F');
 circ(X-105,Y+22,R*.30,'#2A1712');circ(X-105,Y+22,R*.17,'#08050C');circ(X-140,Y-14,R*.075,WHT);
 S(()=>{g.beginPath();g.arc(X-20,Y-6,R*.70,0,7);g.clip();poly([[X-300,Y-320],[X+300,Y-320],[X+300,Y-20],[X-300,Y-62]],'#E04A32');line([[X-300,Y-62],[X+300,Y-20]],'#8E1F1B',14);poly([[X-300,Y+190],[X+260,Y+170],[X+260,Y+400],[X-300,Y+400]],'#E04A32');line([[X-300,Y+190],[X+260,Y+170]],'#8E1F1B',12)});
 for(let k=0;k<2;k++){g.strokeStyle='#A02A20';g.lineWidth=12;g.lineCap='round';g.beginPath();g.arc(X-30,Y+120+k*34,R*.52,Math.PI*.3,Math.PI*.68);g.stroke()}
 tuft(X-24,Y-112,262,92,9,'#B9B0CC',3);tuft(X-24,Y-124,258,84,9,'#FFFFFF',3);
 g.fillStyle='#CFC8DC';const bd=(o,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(X-300+o,Y+130);g.bezierCurveTo(X-330+o,Y+420,X-210,Y+520,X-120,Y+700);g.lineTo(X+190,Y+700);g.bezierCurveTo(X+250,Y+480,X+330-o,Y+400,X+296-o,Y+130);g.bezierCurveTo(X+190,Y+300,X+90,Y+246,X-10,Y+262);g.bezierCurveTo(X-110,Y+246,X-210,Y+300,X-300+o,Y+130);g.fill()};bd(0,'#CFC8DC');bd(26,'#FFFFFF');
 for(let i=0;i<9;i++){g.strokeStyle='#D5CEE2';g.lineWidth=9;g.beginPath();const x=X-200+i*50;g.moveTo(x,Y+392);g.quadraticCurveTo(x+(i%2?24:-24),Y+460,x*.8+X*.2,Y+580);g.stroke()}
 S(()=>{for(const k of[-1,1])for(const [d,c] of[[12,'#B9B0CC'],[0,'#FFFFFF']]){g.fillStyle=c;g.beginPath();g.moveTo(X-10,Y+236+d);g.bezierCurveTo(X-10+k*90,Y+176+d,X-10+k*200,Y+250+d,X-10+k*262,Y+372+d);g.bezierCurveTo(X-10+k*170,Y+360+d,X-10+k*60,Y+372+d,X-10,Y+300+d);g.fill()}});g.strokeStyle='#7A241E';g.lineWidth=22;g.beginPath();g.arc(X-10,Y+430,58,Math.PI*1.12,Math.PI*1.88);g.stroke();
 g.strokeStyle='#DCD6E6';g.lineWidth=36;g.lineCap='round';g.beginPath();g.moveTo(X,Y-R+6);g.quadraticCurveTo(X-10,Y-R-90,X-100,Y-R-86);g.stroke();g.beginPath();g.moveTo(X+6,Y-R+6);g.quadraticCurveTo(X+20,Y-R-120,X+120,Y-R-120);g.stroke()});
S(()=>{const wx=1920,wy=0;g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=5;const n=6,A=i=>Math.PI*.5+i*Math.PI*.5/n;for(let i=0;i<=n;i++)line([[wx,wy],[wx+Math.cos(A(i))*440,wy+Math.sin(A(i))*440]],'rgba(255,255,255,.8)',5);for(let k=1;k<5;k++){g.beginPath();for(let i=0;i<=n;i++){const q=k*92,x=wx+Math.cos(A(i))*q,y=wy+Math.sin(A(i))*q;if(!i)g.moveTo(x,y);else{const m=(A(i)+A(i-1))/2;g.quadraticCurveTo(wx+Math.cos(m)*q*.86,wy+Math.sin(m)*q*.86,x,y)}}g.stroke()}});
word('DAY 47',560,172,300,'#FFD21F',-.035);`,
no:`t=1.3;full('#C4160F');g.fillStyle=grd(1250,560,80,1250,[[0,'#FF9A1F'],[.45,'#F0401C'],[1,'#7A0A18']]);g.fillRect(0,0,1920,1080);for(let i=0;i<26;i++){const a=i/26*6.283;poly([[1250,580],[1250+Math.cos(a)*1900,580+Math.sin(a)*1900],[1250+Math.cos(a+.12)*1900,580+Math.sin(a+.12)*1900]],'rgba(255,220,90,.16)')}
floor(880,'#8E1420','#4A0614',900);
lane('1',92,585,.72,'#16C172');[[690,790,76,'#8EE3C8',2],[500,790,88,'#FFB45E',1]].forEach(([x,y,r,c,s])=>{for(let k=4;k>0;k--)al(0,()=>person(x+k*40,y,r,{c,s,open:1,noSh:1,lg:INK}));person(x,y,r,{c,s,open:1,look:[-1,0],mood:'happy',mv:1,ph:t*9+s,lg:INK})});person(265,790,118,{c:KEV,hat:11,s:90,open:1,look:[1,-.2],mood:'smug',mv:1,ph:1.2,lg:INK});
const X=1340,Y=575,R=430;sh(60,'rgba(40,0,10,.8)',()=>{ball(X,Y,R,'#FF8E74','#FF4B33','#A61A1A');
 g.fillStyle=grd(X-60,Y-140,20,R*.72,[[0,'#FFFFFF'],[.75,'#FFF3EC'],[1,'#F3B9A6']]);g.beginPath();g.arc(X,Y-70,R*.66,0,7);g.fill();veins(X,Y-70,R*.66,18,'#E8321F');
 circ(X-95,Y-60,R*.17,'#120A1C');circ(X-120,Y-88,R*.055,WHT);
 g.fillStyle='#3A0610';g.beginPath();g.ellipse(X,Y+318,170,108,0,0,7);g.fill();S(()=>{g.beginPath();g.ellipse(X,Y+318,170,108,0,0,7);g.clip();ell(X,Y+410,130,70,'#FF7D8E');rr(X-120,Y+200,240,42,12,WHT)});
 for(const k of[-1,1]){line([[X+k*470,Y+700],[X+k*585,Y+330],[X+k*455,Y+110]],INK,64);circ(X+k*440,Y+90,104,WHT);circ(X+k*440,Y+90,86,'#FF4B33');circ(X+k*440-24,Y+62,24,'#FF9A85')}
 g.strokeStyle='#FF4B33';g.lineCap='round';g.lineWidth=46;g.beginPath();g.moveTo(X,Y-R+20);g.quadraticCurveTo(X-10,Y-R-60,X-110,Y-R-50);g.stroke();g.beginPath();g.moveTo(X+8,Y-R+20);g.quadraticCurveTo(X+20,Y-R-90,X+130,Y-R-90);g.stroke()});
word('NOT',330,150,260,'#FFFFFF',-.04);word('AGAIN!',395,365,235,'#FFD21F',-.04);`};
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+D+'film/index.html');const f=fs.readFileSync(process.argv[2]).toString('base64'),c=JSON.parse(fs.readFileSync(D+'cues.json'));
for(const k of Object.keys(V)){const u=await p.evaluate(async([c,f,src])=>{await init(c,f,1);t=1.3;g.setTransform(1,0,0,1,0,0);eval(src);return cv.toDataURL('image/png').slice(22)},[c,f,lib+V[k]]);fs.writeFileSync(process.argv[3]+k+'.png',Buffer.from(u,'base64'))}await b.close()})()
