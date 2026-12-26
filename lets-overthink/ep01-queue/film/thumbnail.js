// node thumbnail.js <font> <out.png>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+path.join(__dirname,'index.html'));
const u=await p.evaluate(async([c,f])=>{await init(c,f,1);t=1;g.setTransform(1,0,0,1,0,0);BG=YEL;FG=INK;g.fillStyle=YEL;g.fillRect(0,0,1920,1080);
rr(0,0,1920,430,0,INK);FG=WHT;[[1690,1],[1330,.8],[970,.6],[610,.42],[250,.25]].forEach(([x,a],i)=>{for(let k=5;k>0;k--)al(.10*a+.05,()=>eye(x-k*34,215,128,{c:YEL,open:1,look:[1,0]}));eye(x,215,128,{c:YEL,open:1,look:[1,-.1]})});
for(let i=0;i<9;i++)al(.55,()=>line([[60+H(i)*1300,40+i*44],[360+H(i)*1300+200*H(i,2),40+i*44]],WHT,9));
FG=INK;eye(1690,800,150,{c:INK,open:1,look:[1,.1]});eye(1230,790,225,{c:RED,open:1,look:[-.15,-1],brow:1});circ(1475,650,30,'#7CC8FF');circ(1500,745,20,'#7CC8FF');
T('WHY',60,640,330,{a:'left'});T('ME?',60,915,330,{a:'left',c:RED});return cv.toDataURL('image/png').slice(22)},[JSON.parse(fs.readFileSync(path.join(__dirname,'../cues.json'))),fs.readFileSync(process.argv[2]).toString('base64')]);fs.writeFileSync(process.argv[3],Buffer.from(u,'base64'));await b.close()})()
