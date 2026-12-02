// Deterministic frame renderer: headless Chromium -> JPEG frames -> ffmpeg (H.264)
// usage: node scripts/render.mjs [--workers 3] [--preview 1.0,5.5,...] [--cover]
import { createRequire } from 'module'; import { spawn } from 'child_process';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'out'); fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const FPS = 60, DUR = 35, N = FPS * DUR;
const url = 'file://' + path.join(ROOT, 'src/index.html');
const opts = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
const browser = await pw.chromium.launch(opts);
async function page() { const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('console', m => console.log('[page]', m.text())); p.on('pageerror', e => console.error('[pageerror]', e));
  await p.goto(url); await p.evaluate(() => document.fonts.ready); return p; }
const b64 = (d) => Buffer.from(d.split(',')[1], 'base64');
if (arg('preview')) {
  const p = await page(); const dir = path.join(OUT, 'preview'); fs.mkdirSync(dir, { recursive: true });
  for (const t of String(arg('preview')).split(',').map(Number)) fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.jpg`), b64(await p.evaluate(i => frameJPEG(i, 0.85), Math.round(t * FPS))));
  console.log(await p.evaluate(() => JSON.stringify({ ...OT.EP.data, sections: undefined, nSections: OT.EP.data.sections })));
} else if (arg('cover')) {
  const p = await page(); fs.writeFileSync(path.join(OUT, 'cover.png'), b64(await p.evaluate(() => coverPNG()))); console.log('out/cover.png');
} else {
  const workers = +arg('workers', 3), per = Math.ceil(N / workers), t0 = Date.now(); let done = 0;
  const parts = await Promise.all([...Array(workers)].map(async (_, w) => {
    const file = path.join(OUT, `part${w}.mp4`), p = await page();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), file], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) {
      const buf = b64(await p.evaluate(i => frameJPEG(i, 0.95), i));
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (++done % 120 === 0) console.log(`${done}/${N} frames  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); return file;
  }));
  fs.writeFileSync(path.join(OUT, 'parts.txt'), parts.map(f => `file '${f}'`).join('\n'));
  await new Promise(r => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'parts.txt'), '-c', 'copy', path.join(OUT, 'video_silent.mp4')], { stdio: 'inherit' }).on('close', r));
  parts.forEach(f => fs.unlinkSync(f)); console.log('out/video_silent.mp4');
}
await browser.close();
