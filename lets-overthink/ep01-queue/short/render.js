// node render.js <font.woff2> stills <outDir> <t,cue+s,...>   |   node render.js <font.woff2> video <out.mp4> <fps> <scale> <firstFrame> <lastFrame>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');const[,,font,mode,out,...a]=process.argv,D=__dirname,rd=f=>fs.readFileSync(path.join(D,f),'utf8');
// the long video's drawing kit, turned to portrait
let lib=rd('../film/lib.js');const sw=(a,b)=>{if(!lib.includes(a))throw Error('lib.js changed: '+a);lib=lib.replace(a,b)};
sw('g.translate(960,540);g.scale(z,z)','g.translate(540,960);g.scale(z,z)');sw('g.fillRect(-400,-400,2720,1880)};','g.fillRect(-400,-400,1880,2720)};');sw('if(py>1140)continue','if(py>2000)continue');
sw("createRadialGradient(960,500,520,960,540,1250)","createRadialGradient(540,900,700,540,960,1350)");sw("g.fillRect(-10,-10,1940,1100)};\n// from above","g.fillRect(-10,-10,1100,1940)};\n// from above");
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.setContent('<canvas id="c"></canvas>');for(const c of [lib,rd('scenes.js')])await p.addScriptTag({content:c});
await p.evaluate(([c,w,f,l,s])=>init(c,w,f,l,s),[JSON.parse(rd('cues.json')),JSON.parse(rd('captions.json')),fs.readFileSync(font).toString('base64'),fs.readFileSync(path.join(D,'../../logo/wordmark-on-dark.svg')).toString('base64'),mode==='stills'?.5:+a[1]]);
if(mode==='stills'){const cues=JSON.parse(rd('cues.json'));for(const s of a[0].split(',')){const tt=isNaN(s)?cues[s.split('+')[0]]+(+s.split('+')[1]||0):+s;fs.writeFileSync(`${out}/${String(Math.round(tt*100)).padStart(5,'0')}.jpg`,Buffer.from(await p.evaluate(x=>grab(x),tt),'base64'))}}
else{const[fps,,s,e]=a.map(Number);const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',fps,'-c:v','mjpeg','-i','-','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','18','-threads','2','-g',fps*2,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','90000',out],{stdio:['pipe','inherit','inherit']});
for(let i=s;i<e;i++){const d=Buffer.from(await p.evaluate(x=>grab(x),i/fps),'base64');if(!ff.stdin.write(d))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
if(errs.length){console.log(errs);process.exitCode=1}await b.close()})().catch(e=>{console.error(e.message);process.exit(1)})
