// node thumbnail.js <font> <out.png>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+path.join(__dirname,'index.html'));
const u=await p.evaluate(async([c,f])=>{await init(c,f,1);t=1.3;g.setTransform(1,0,0,1,0,0);bg('yel');
rr(0,0,1920,455,0,'#5334C9');for(let i=0;i<16;i++)al(.5,()=>line([[H(i)*1900,30+i*26],[H(i)*1900+260+260*H(i,2),30+i*26]],'#8F7BFF',10));
[[1650,'#8EE3C8',9],[1290,'#FFB45E',1],[570,'#8EE3C8',2],[210,'#FFB45E',7]].forEach(([x,c,s],i)=>{for(let k=3;k>0;k--)al(.13,()=>person(x-k*46,190,112,{c,s,look:[1,0],open:1,mv:1,ph:t*12+i,noSh:1}));person(x,190,112,{c,s,look:[1,0],open:1,mv:1,ph:t*12+i,mood:'happy',lg:INK})});
rr(0,440,1920,26,0,INK);person(930,215,165,{c:KEV,hat:11,s:90,open:1,look:[-.1,1],mood:'smug',pose:'idle',noSh:1,lg:INK});rr(0,440,1920,26,0,INK);person(1330,755,215,{c:RED,s:3,open:1,look:[-.2,-1],sweat:1,mood:'sad',pose:'up'});
T('WHY',70,640,320,{a:'left'});T('ME?',70,910,320,{a:'left',c:RED});return cv.toDataURL('image/png').slice(22)},[JSON.parse(fs.readFileSync(path.join(__dirname,'../cues.json'))),fs.readFileSync(process.argv[2]).toString('base64')]);fs.writeFileSync(process.argv[3],Buffer.from(u,'base64'));await b.close()})()
