// Deterministic frame renderer: drives web/index.html in headless Chromium,
// one frame at a time, and pipes PNG frames into FFmpeg.
//
//   node src/render.cjs stills 0.5,3.2,10 [scale]      -> build/stills/t_XX.png
//   node src/render.cjs video  <start> <end> <out.mp4> -> lossless-ish chunk
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

async function open(scale, extra = '') {
  const srv = await serve();
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--disable-gpu-vsync', '--force-color-profile=srgb', '--font-render-hinting=none'],
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: scale });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text()); });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/web/index.html?scale=${scale}${extra}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const cdp = await page.context().newCDPSession(page);
  return { srv, browser, page, cdp };
}

async function grab(ctx, t, scale) {
  await ctx.page.evaluate(async (tt) => { await window.renderFrame(tt); }, t);
  const r = await ctx.cdp.send('Page.captureScreenshot', {
    format: 'png', optimizeForSpeed: true, captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: 1080, height: 1920, scale: scale },
  });
  return Buffer.from(r.data, 'base64');
}

(async () => {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === 'stills') {
    const scale = +(b || 1);
    const ctx = await open(scale, c === 'cover' ? '&cover=1' : '');
    const dir = path.join(ROOT, 'build', 'stills'); fs.mkdirSync(dir, { recursive: true });
    for (const s of a.split(',')) {
      const t = +s; const t0 = Date.now();
      const png = await grab(ctx, t, scale);
      const f = path.join(dir, `${c === 'cover' ? 'cover' : 't'}_${t.toFixed(2).padStart(6, '0')}${scale > 1 ? '_x' + scale : ''}.png`);
      fs.writeFileSync(f, png);
      console.log(f, Date.now() - t0, 'ms');
    }
    await ctx.browser.close(); ctx.srv.close();
  } else if (mode === 'video') {
    const fps = 60; const start = +a, end = +b, out = c;
    const ctx = await open(1);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out],
      { stdio: ['pipe', 'inherit', 'inherit'] });
    const f0 = Math.round(start * fps), f1 = Math.round(end * fps);
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      const png = await grab(ctx, f / fps, 1);
      if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 60 === 0) {
        const el = (Date.now() - t0) / 1000, done = f - f0 + 1;
        console.log(`${out}: frame ${f} (${done}/${f1 - f0})  ${(el / done).toFixed(2)} s/frame`);
      }
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    await ctx.browser.close(); ctx.srv.close();
    console.log('done', out, ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
})().catch(e => { console.error(e); process.exit(1); });
