// node render.js <intro.html> <framesDir> [startFrame endFrame] : 3840x2160 @60fps, 180 frames
const {chromium}=require('playwright');const[,,h,o,a=0,z=180]=process.argv;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2});await p.goto('file://'+h);
for(let i=+a;i<+z;i++){await p.evaluate(t=>draw(t),i/60);await p.screenshot({path:`${o}/f${String(i).padStart(3,'0')}.png`})}await b.close()})()
