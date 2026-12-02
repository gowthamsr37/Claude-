/* overthinking. — reusable deterministic 2.5D engine
 * Pure Canvas 2D, no dependencies. Every frame is a pure function of time,
 * so any frame can be rendered in any order (parallel rendering, previews).
 */
(function (root) {
  const OT = (root.OT = root.OT || {});

  // ---------- brand ----------
  OT.W = 1080; OT.H = 1920; OT.FPS = 60;
  OT.COL = { char: '#111116', ivory: '#F5F1E8', lav: '#B9A7F5', amber: '#E7B768' };
  OT.RGB = { char: [17, 17, 22], ivory: [245, 241, 232], lav: [185, 167, 245], amber: [231, 183, 104] };
  OT.FONT = {
    serif: '"Liberation Serif", "DejaVu Serif", Georgia, serif',
    sans: '"DejaVu Sans", "Liberation Sans", Helvetica, sans-serif',
    mono: '"DejaVu Sans Mono", "Liberation Mono", monospace',
  };

  // ---------- maths / easing ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inv = (a, b, v) => clamp((v - a) / (b - a));
  const ease = {
    io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };
  OT.clamp = clamp; OT.lerp = lerp; OT.inv = inv; OT.ease = ease;
  OT.mixRGB = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  OT.rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  // deterministic hash noise
  OT.hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  OT.rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---------- timezone-independent calendar arithmetic (UTC day numbers) ----------
  const DAY = 86400000;
  OT.DAY = DAY;
  OT.utc = (y, m, d) => Date.UTC(y, m - 1, d);
  /** All Mondays m with start <= m < end (ms, UTC midnight). */
  OT.mondays = (start, end) => {
    const out = [];
    const dow = new Date(start).getUTCDay(); // 0 = Sun, 1 = Mon
    for (let t = start + ((1 - dow + 7) % 7) * DAY; t < end; t += 7 * DAY) out.push(t);
    return out;
  };
  /** count of sorted timestamps >= ms */
  OT.countFrom = (arr, ms) => {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < ms) lo = m + 1; else hi = m; }
    return arr.length - lo;
  };
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  OT.fmtDate = (ms) => { const d = new Date(ms); return `${String(d.getUTCDate()).padStart(2, '0')} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  OT.fmtMonthYear = (ms) => { const d = new Date(ms); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  OT.fmtInt = (n) => Math.round(n).toLocaleString('en-US');

  // ---------- camera ----------
  OT.camera = (p) => ({ f: 1100, yaw: 0, pitch: 0, ...p,
    cy: Math.cos(p.yaw || 0), sy: Math.sin(p.yaw || 0), cp: Math.cos(p.pitch || 0), sp: Math.sin(p.pitch || 0) });
  // yaw > 0 turns right, pitch > 0 looks down
  OT.toCam = (c, x, y, z) => {
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const x1 = dx * c.cy - dz * c.sy, z1 = dx * c.sy + dz * c.cy;
    return [x1, dy * c.cp + z1 * c.sp, -dy * c.sp + z1 * c.cp];
  };
  const NEAR = 0.08;
  OT.screen = (c, v) => [OT.W / 2 + (c.f * v[0]) / v[2], OT.H / 2 - (c.f * v[1]) / v[2]];

  /** clip camera-space polygon against near plane, return screen points or null */
  OT.clipPoly = (c, pts) => {
    let allIn = true;
    for (const p of pts) if (p[2] < NEAR) { allIn = false; break; }
    let poly = pts;
    if (!allIn) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const ain = a[2] >= NEAR, bin = b[2] >= NEAR;
        if (ain) out.push(a);
        if (ain !== bin) {
          const t = (NEAR - a[2]) / (b[2] - a[2]);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
        }
      }
      if (out.length < 3) return null;
      poly = out;
    }
    return poly.map((v) => OT.screen(c, v));
  };
  OT.pathPoly = (ctx, sp) => { ctx.beginPath(); ctx.moveTo(sp[0][0], sp[0][1]); for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i][0], sp[i][1]); ctx.closePath(); };

  /** world quad (4 world points) */
  OT.quad = (ctx, c, wpts, fill) => {
    const sp = OT.clipPoly(c, wpts.map((p) => OT.toCam(c, p[0], p[1], p[2])));
    if (!sp) return null;
    OT.pathPoly(ctx, sp); ctx.fillStyle = fill; ctx.fill();
    return sp;
  };
  OT.line3 = (ctx, c, a, b) => {
    let A = OT.toCam(c, ...a), B = OT.toCam(c, ...b);
    if (A[2] < NEAR && B[2] < NEAR) return;
    if (A[2] < NEAR) { const t = (NEAR - A[2]) / (B[2] - A[2]); A = A.map((v, i) => v + (B[i] - v) * t); }
    if (B[2] < NEAR) { const t = (NEAR - B[2]) / (A[2] - B[2]); B = B.map((v, i) => v + (A[i] - v) * t); }
    const p = OT.screen(c, A), q = OT.screen(c, B);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  };

  // axis-aligned box: faces [normal, vertex indices]
  const FACES = [
    [[0, 0, -1], [0, 1, 2, 3]], [[0, 0, 1], [5, 4, 7, 6]],
    [[-1, 0, 0], [4, 0, 3, 7]], [[1, 0, 0], [1, 5, 6, 2]],
    [[0, 1, 0], [3, 2, 6, 7]],
  ];
  /**
   * Draw an axis-aligned box. shade(normal, fogT) -> css colour.
   * onFace(normal, screenPts, fogT) optional decorator (labels, dates…).
   */
  OT.box = (ctx, c, cx, cy, cz, hx, hy, hz, shade, onFace) => {
    const V = [
      [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz],
      [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz],
    ];
    let cv = null;
    for (const [n, idx] of FACES) {
      const fx = cx + n[0] * hx, fy = cy + n[1] * hy, fz = cz + n[2] * hz;
      if (n[0] * (c.x - fx) + n[1] * (c.y - fy) + n[2] * (c.z - fz) <= 0) continue;
      if (!cv) cv = V.map((p) => OT.toCam(c, p[0], p[1], p[2]));
      const sp = OT.clipPoly(c, idx.map((i) => cv[i]));
      if (!sp) continue;
      const dz = Math.max(NEAR, (cv[idx[0]][2] + cv[idx[2]][2]) / 2);
      OT.pathPoly(ctx, sp); ctx.fillStyle = shade(n, dz); ctx.fill();
      if (onFace) onFace(n, sp, dz);
    }
  };

  // ---------- post-processing: film grain + vignette ----------
  let grain = null;
  OT.grain = (ctx, t, amount = 0.07) => {
    if (!grain) {
      grain = [];
      for (let k = 0; k < 4; k++) {
        const g = document.createElement('canvas'); g.width = g.height = 256;
        const gx = g.getContext('2d'); const im = gx.createImageData(256, 256); const r = OT.rng(99 + k);
        for (let i = 0; i < im.data.length; i += 4) { const v = (r() * 255) | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
        gx.putImageData(im, 0, 0); grain.push(g);
      }
    }
    const fi = Math.floor(t * OT.FPS);
    const g = grain[fi % 4];
    ctx.save(); ctx.globalAlpha = amount; ctx.globalCompositeOperation = 'overlay';
    const ox = Math.floor(OT.hash(fi) * 256), oy = Math.floor(OT.hash(fi + 7) * 256);
    for (let y = -oy; y < OT.H; y += 256) for (let x = -ox; x < OT.W; x += 256) ctx.drawImage(g, x, y);
    ctx.restore();
  };
  OT.vignette = (ctx, strength = 0.65) => {
    const g = ctx.createRadialGradient(OT.W / 2, OT.H * 0.48, OT.H * 0.25, OT.W / 2, OT.H * 0.5, OT.H * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${strength})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, OT.W, OT.H);
  };

  // ---------- typography helpers ----------
  OT.text = (ctx, str, x, y, { size = 40, font = 'sans', weight = '', color = OT.COL.ivory, align = 'center', alpha = 1, track = 0, italic = false, base = 'middle' } = {}) => {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${OT.FONT[font] || font}`;
    if (track) { try { ctx.letterSpacing = track + 'px'; } catch (e) {} }
    ctx.fillText(str, x, y); ctx.restore();
  };
  OT.roundRect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

  // ---------- timeline ----------
  /** scenes: [{name, from, to, draw(ctx, t, local, scene)}] */
  OT.timeline = (scenes) => (ctx, t) => {
    for (const s of scenes) if (t >= s.from && t < s.to) s.draw(ctx, t, t - s.from, s);
  };
})(typeof window !== 'undefined' ? window : globalThis);
