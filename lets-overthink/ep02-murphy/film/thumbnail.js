// node thumbnail.js <font> <out.png>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+path.join(__dirname,'index.html'));
const u=await p.evaluate(async([c,f])=>{await init(c,f,1);t=1.3;g.setTransform(1,0,0,1,0,0);
S(()=>{g.beginPath();g.moveTo(0,0);g.lineTo(1010,0);g.lineTo(850,1080);g.lineTo(0,1080);g.fill();g.clip();bg('yel');rays(430,640,'#FFE680',18,0);person(430,700,250,{c:RED,s:3,open:1,look:[1,-.35],mood:'angry',pose:'pt',poseL:'hip',noSh:1})});
S(()=>{g.beginPath();g.moveTo(1010,0);g.lineTo(1920,0);g.lineTo(1920,1080);g.lineTo(850,1080);g.closePath();g.clip();bg('pur');galaxy(1420,640,400,{look:[-1,.05],mood:'smug',open:1});toastF(1090,370,1.2,-.4);phone(1760,300,.95,.4,1);umb(1740,880,1.0,'#2E6FE8',.5)});
line([[1010,-20],[850,1100]],WHT,22);T('IT HATES ME',960,130,215,{c:WHT,ln:INK});return cv.toDataURL('image/png').slice(22)},[JSON.parse(fs.readFileSync(path.join(__dirname,'../cues.json'))),fs.readFileSync(process.argv[2]).toString('base64')]);fs.writeFileSync(process.argv[3],Buffer.from(u,'base64'));await b.close()})()
