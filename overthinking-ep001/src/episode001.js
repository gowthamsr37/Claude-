/* overthinking. — EPISODE 001: HOW MANY MONDAYS DO YOU HAVE LEFT?
 * Every frame = pure function of t (seconds). Requires engine.js.
 */
(function () {
  const { W, H, COL, RGB, FONT, clamp, lerp, inv, ease, utc, DAY } = OT;
  const EP = (OT.EP = {});
  EP.DURATION = 35;

  // ======================================================================
  // DATA — computed, never typed in
  // ======================================================================
  const BIRTH_YEAR = 1996, BIRTH_M = 12, BIRTH_D = 2;           // turns 30 on 2 Dec 2026
  const AGE_NOW = 30, AGE_END = 80;                              // illustrative, NOT a prediction
  const birthday = (age) => utc(BIRTH_YEAR + age, BIRTH_M, BIRTH_D);
  const START = birthday(AGE_NOW), END = birthday(AGE_END);
  const MONDAYS = OT.mondays(START, END);                        // Mondays in [30th, 80th birthday)
  const remainingAtAge = (age) => OT.countFrom(MONDAYS, birthday(age));
  EP.data = {
    total: MONDAYS.length,
    first: OT.fmtDate(MONDAYS[0]), last: OT.fmtDate(MONDAYS[MONDAYS.length - 1]),
    at: Object.fromEntries([30, 40, 50, 60, 70].map((a) => [a, remainingAtAge(a)])),
  };
  const TOTAL = MONDAYS.length;

  // ---- the warehouse: 50 year-sections, each a shelf unit of 9 columns × 6 tiers ----
  const SEC_LEN = 9.6, PITCH = 0.9, TIERS = 6, AISLE = 1.9;
  const BOXES = [];
  const SECTIONS = [];
  for (let k = 0; k < AGE_END - AGE_NOW; k++) {
    const a = birthday(AGE_NOW + k), b = birthday(AGE_NOW + k + 1);
    const side = k % 2 === 0 ? -1 : 1, depth = Math.floor(k / 2);
    const list = MONDAYS.filter((m) => m >= a && m < b);
    SECTIONS.push({ k, age: AGE_NOW + k, side, z0: depth * SEC_LEN, count: list.length });
    list.forEach((ms, i) => {
      const col = Math.floor(i / TIERS), tier = (i + 1) % TIERS;
      BOXES.push({
        g: BOXES.length, ms, side, sec: k,
        x: side * (AISLE + 0.42), y: 0.44 + tier * 0.88, z: depth * SEC_LEN + 0.6 + col * PITCH,
        tint: OT.hash(BOXES.length * 3.1) * 0.12, label: OT.fmtDate(ms),
      });
    });
  }
  EP.data.sections = SECTIONS.length;
  EP.data.boxesBuilt = BOXES.length;
  console.assert(BOXES.length === TOTAL, 'every Monday must have exactly one box');

  // ======================================================================
  // WAREHOUSE RENDERER (reusable "physical number" environment)
  // ======================================================================
  const BG = [16, 16, 21];
  const SEASONS = [[150, 140, 215], [160, 205, 165], [240, 200, 120], [226, 138, 82], [150, 140, 215]];
  const seasonColor = (yearFrac) => {
    const f = ((yearFrac % 1) + 1) % 1 * 4, i = Math.floor(f);
    return OT.mixRGB(SEASONS[i], SEASONS[i + 1], f - i);
  };

  function drawWarehouse(ctx, cam, o = {}) {
    const fogD = o.fog || 55, lightMul = o.light == null ? 1 : o.light;
    const tint = o.tint || [255, 245, 230];
    const visible = o.visible || (() => 1);
    // background: deep charcoal with faint warm haze toward horizon
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0c0c10'); g.addColorStop(0.5, OT.rgb(OT.mixRGB(BG, tint, 0.05))); g.addColorStop(1, '#0d0d11');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const fogOf = (d) => 1 - Math.exp(-d / fogD);
    const zMax = 25 * SEC_LEN;

    // floor
    ctx.save();
    OT.quad(ctx, cam, [[-9, 0, -30], [9, 0, -30], [9, 0, zMax + 20], [-9, 0, zMax + 20]], '#131318');
    // light pools on the floor beneath lamps
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 25; k++) {
      const z = k * SEC_LEN + SEC_LEN / 2;
      const v = OT.toCam(cam, 0, 0, z); if (v[2] < 0.5) continue;
      const s = OT.screen(cam, v), r = (cam.f * 3.4) / v[2], f = 1 - fogOf(v[2]);
      if (f < 0.02) continue;
      const lg = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], r);
      lg.addColorStop(0, OT.rgb(OT.mixRGB(RGB.amber, tint, 0.3), 0.20 * f * lightMul)); lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg; ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(1, 0.35); ctx.translate(-s[0], -s[1]);
      ctx.fillRect(s[0] - r, s[1] - r, r * 2, r * 2); ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    // floor guide lines
    ctx.strokeStyle = 'rgba(185,167,245,0.13)'; ctx.lineWidth = 2;
    for (const x of [-AISLE + 0.05, AISLE - 0.05]) OT.line3(ctx, cam, [x, 0.001, -2], [x, 0.001, zMax]);
    ctx.strokeStyle = 'rgba(245,241,232,0.05)';
    for (let k = 0; k <= 25; k++) OT.line3(ctx, cam, [-AISLE, 0.001, k * SEC_LEN], [AISLE, 0.001, k * SEC_LEN]);
    ctx.restore();

    // clerestory windows (season clock)
    if (o.windows) {
      for (let k = 0; k < 25; k++) {
        const z = k * SEC_LEN + 1.6;
        for (const sd of [-1, 1]) {
          const x = sd * 6.5, d = Math.hypot(cam.x - x, cam.z - z - 3), f = fogOf(d);
          const col = OT.mixRGB(o.windows, BG, f * 0.92);
          OT.quad(ctx, cam, [[x, 6.2, z], [x, 6.2, z + 6.4], [x, 8.6, z + 6.4], [x, 8.6, z]], OT.rgb(col, 0.85));
          ctx.strokeStyle = OT.rgb(BG, 0.9); ctx.lineWidth = 3;
          OT.line3(ctx, cam, [x, 7.4, z], [x, 7.4, z + 6.4]);
          OT.line3(ctx, cam, [x, 6.2, z + 3.2], [x, 8.6, z + 3.2]);
        }
      }
    }

    // gather drawables (boxes, shelves, posts) and paint back-to-front
    const items = [];
    for (const s of SECTIONS) {
      const x = s.side * (AISLE + 0.42);
      for (let tier = 0; tier < TIERS; tier++) items.push({ kind: 'shelf', x, y: tier * 0.88 + 0.015, z: s.z0 + 0.15 + (SEC_LEN - 0.6) / 2, s });
      for (const zz of [s.z0 + 0.12, s.z0 + SEC_LEN - 0.42]) items.push({ kind: 'post', x: s.side * (AISLE + 0.05), y: 2.7, z: zz, s });
      items.push({ kind: 'back', x: s.side * (AISLE + 0.9), y: 2.7, z: s.z0 + 0.15 + (SEC_LEN - 0.6) / 2, s });
    }
    for (const b of BOXES) {
      const v = visible(b); if (v <= 0) continue;
      items.push({ kind: 'box', x: b.x, y: b.y, z: b.z, b, v });
    }
    for (const it of items) { const dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z; it.d = dx * dx + dy * dy + dz * dz; }
    items.sort((a, b) => b.d - a.d);

    const shadeSteel = (n, dz) => {
      const l = n[1] > 0 ? 1 : n[0] !== 0 ? 0.75 : 0.6;
      return OT.rgb(OT.mixRGB([44 * l, 44 * l, 54 * l], BG, fogOf(dz)));
    };
    for (const it of items) {
      if (it.kind === 'shelf') { OT.box(ctx, cam, it.x, it.y, it.z, 0.5, 0.025, (SEC_LEN - 0.6) / 2, shadeSteel); continue; }
      if (it.kind === 'post') { OT.box(ctx, cam, it.x, it.y, it.z, 0.05, 2.7, 0.05, shadeSteel); continue; }
      if (it.kind === 'back') { OT.box(ctx, cam, it.x, it.y, it.z, 0.02, 2.7, (SEC_LEN - 0.6) / 2, (n, dz) => OT.rgb(OT.mixRGB([24, 23, 30], BG, fogOf(dz)))); continue; }
      const b = it.b, sc = it.v;
      const hx = 0.37 * sc, hy = 0.36 * sc, hz = 0.38 * sc;
      const lampPos = (b.z % SEC_LEN) / SEC_LEN; // brighter under lamps
      const lamp = (0.78 + 0.28 * Math.cos((lampPos - 0.5) * Math.PI * 2)) * lightMul;
      const base = OT.mixRGB(OT.mixRGB(RGB.amber, RGB.ivory, 0.35 + b.tint), tint, 0.12);
      const hero = o.hero != null && b.g === o.hero ? o.heroGlow || 0 : 0;
      const shade = (n, dz) => {
        const facing = n[0] === -b.side;
        let l = n[1] > 0 ? 1.0 : facing ? 0.80 : 0.52;
        l *= lamp * (0.9 + 0.2 * (b.y / 5));
        let c = [base[0] * l, base[1] * l, base[2] * l];
        if (hero) c = OT.mixRGB(c, [255, 236, 190], hero * 0.5);
        return OT.rgb(OT.mixRGB(c, BG, fogOf(dz) * (1 - hero)));
      };
      const onFace = (n, sp, dz) => {
        if (n[0] !== -b.side || sp.length !== 4) return;
        const hgt = Math.abs(sp[2][1] - sp[1][1]);
        if (hgt < 9) return;
        const fade = 1 - fogOf(dz);
        // affine label frame: origin bottom-left as seen from aisle
        let O, U, V;
        if (b.side < 0) { O = sp[1]; U = [sp[0][0] - O[0], sp[0][1] - O[1]]; V = [sp[2][0] - O[0], sp[2][1] - O[1]]; }
        else { O = sp[1]; U = [sp[0][0] - O[0], sp[0][1] - O[1]]; V = [sp[2][0] - O[0], sp[2][1] - O[1]]; }
        ctx.save();
        ctx.transform(U[0] / 100, U[1] / 100, -V[0] / 100, -V[1] / 100, O[0] + V[0], O[1] + V[1]);
        ctx.globalAlpha = fade;
        // tape + label
        ctx.fillStyle = 'rgba(17,17,22,0.18)'; ctx.fillRect(44, 0, 12, 22);
        ctx.fillStyle = OT.rgb(OT.mixRGB(RGB.ivory, [255, 250, 235], hero));
        ctx.fillRect(12, 30, 76, 46);
        if (hgt > 40) {
          ctx.fillStyle = COL.char; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `bold 13px ${FONT.sans}`; ctx.fillText('MON', 50, 41);
          ctx.font = `bold 11px ${FONT.mono}`; ctx.fillText(b.label, 50, 56);
          ctx.fillStyle = 'rgba(17,17,22,0.75)';
          for (let i = 0; i < 18; i++) if (OT.hash(b.g * 31 + i) > 0.35) ctx.fillRect(22 + i * 3.2, 63, OT.hash(b.g + i) > 0.6 ? 2 : 1, 9);
        } else {
          ctx.fillStyle = 'rgba(17,17,22,0.55)'; ctx.fillRect(22, 42, 56, 5); ctx.fillRect(22, 56, 40, 4);
        }
        ctx.restore();
      };
      OT.box(ctx, cam, b.x, b.y - (0.36 - hy), b.z, hx, hy, hz, shade, onFace);
    }

    // section signs ("AGE 31")
    if (o.signs !== false) {
      for (const s of SECTIONS) {
        const v = OT.toCam(cam, s.side * (AISLE - 0.1), 5.75, s.z0 + 0.4);
        if (v[2] < 0.6) continue;
        const p = OT.screen(cam, v), sz = (cam.f * 0.32) / v[2], f = 1 - fogOf(v[2]);
        if (sz < 7 || f < 0.05) continue;
        ctx.save(); ctx.globalAlpha = f * 0.9;
        ctx.fillStyle = '#1d1c25'; ctx.fillRect(p[0] - sz * 2.2, p[1] - sz * 0.75, sz * 4.4, sz * 1.5);
        ctx.strokeStyle = COL.lav; ctx.lineWidth = Math.max(1, sz * 0.06); ctx.strokeRect(p[0] - sz * 2.2, p[1] - sz * 0.75, sz * 4.4, sz * 1.5);
        OT.text(ctx, `AGE ${s.age}`, p[0], p[1] + sz * 0.05, { size: sz * 0.8, weight: 'bold', color: COL.lav, track: sz * 0.08 });
        ctx.restore();
      }
    }

    // lamps + bloom
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 25; k++) {
      const v = OT.toCam(cam, 0, 7.0, k * SEC_LEN + SEC_LEN / 2); if (v[2] < 0.5) continue;
      const s = OT.screen(cam, v), f = 1 - fogOf(v[2] * 0.8); if (f < 0.03) continue;
      const r = (cam.f * 2.2) / v[2];
      const lg = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], r);
      lg.addColorStop(0, OT.rgb([255, 226, 170], 0.55 * f * lightMul)); lg.addColorStop(0.15, OT.rgb(RGB.amber, 0.16 * f * lightMul)); lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg; ctx.fillRect(s[0] - r, s[1] - r, r * 2, r * 2);
      ctx.fillStyle = OT.rgb([255, 240, 210], f); ctx.fillRect(s[0] - (cam.f * 0.5) / v[2], s[1] - 2, (cam.f * 1.0) / v[2], Math.max(2, (cam.f * 0.05) / v[2]));
    }
    ctx.restore();

    // volumetric haze
    const hz = ctx.createLinearGradient(0, H * 0.25, 0, H * 0.75);
    hz.addColorStop(0, 'rgba(231,183,104,0)'); hz.addColorStop(0.5, OT.rgb(OT.mixRGB(RGB.amber, tint, 0.5), 0.05 * lightMul)); hz.addColorStop(1, 'rgba(231,183,104,0)');
    ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
  }
  EP.drawWarehouse = drawWarehouse;

  // factory front wall + sliding door (scene 2 entrance and the cover)
  function drawFactoryWall(ctx, cam, open, t) {
    const Z = -3, D = 1.7, DH = 3.8, col = '#17161d';
    OT.quad(ctx, cam, [[-90, 0, Z], [-D, 0, Z], [-D, 90, Z], [-90, 90, Z]], col);
    OT.quad(ctx, cam, [[D, 0, Z], [90, 0, Z], [90, 90, Z], [D, 90, Z]], col);
    OT.quad(ctx, cam, [[-D, DH, Z], [D, DH, Z], [D, 90, Z], [-D, 90, Z]], col);
    // door panels slide outward
    const sl = open * D;
    OT.quad(ctx, cam, [[-D - sl, 0, Z - 0.05], [0 - sl, 0, Z - 0.05], [0 - sl, DH, Z - 0.05], [-D - sl, DH, Z - 0.05]], '#1d1c23');
    OT.quad(ctx, cam, [[0 + sl, 0, Z - 0.05], [D + sl, 0, Z - 0.05], [D + sl, DH, Z - 0.05], [0 + sl, DH, Z - 0.05]], '#1d1c23');
    ctx.strokeStyle = 'rgba(231,183,104,0.35)'; ctx.lineWidth = 2;
    for (const x of [-D, D]) OT.line3(ctx, cam, [x, 0, Z - 0.06], [x, DH, Z - 0.06]);
    OT.line3(ctx, cam, [-D, DH, Z - 0.06], [D, DH, Z - 0.06]);
    // sign
    const v = OT.toCam(cam, 0, DH + 1.3, Z - 0.1);
    if (v[2] > 0.3) {
      const p = OT.screen(cam, v), s = cam.f / v[2];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], s * 3);
      gl.addColorStop(0, 'rgba(231,183,104,0.22)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl; ctx.fillRect(p[0] - s * 3, p[1] - s * 3, s * 6, s * 6); ctx.restore();
      const flick = t != null && Math.sin(t * 53) > 0.97 ? 0.6 : 1;
      OT.text(ctx, 'THE MONDAY FACTORY', p[0], p[1] - s * 0.12, { size: s * 0.36, font: 'serif', color: COL.amber, track: s * 0.05, alpha: flick });
      OT.text(ctx, 'REMAINING INVENTORY · DEPT. 30–80', p[0], p[1] + s * 0.28, { size: s * 0.13, weight: 'bold', color: COL.ivory, track: s * 0.04, alpha: 0.7 * flick });
    }
  }

  // ======================================================================
  // CHARACTERS (original designs)
  // ======================================================================
  /** The Monday Dispatch Clerk: tiny, tired, very procedural. Feet at (x,y). */
  function drawClerk(ctx, x, y, s, o = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const slump = o.sigh ? 4 * o.sigh : 0, bob = o.bob || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2833'; ctx.fillRect(-15, -24, 11, 24); ctx.fillRect(4, -24, 11, 24);
    ctx.fillStyle = '#1b1a20'; OT.roundRect(ctx, -18, -6, 15, 7, 3); ctx.fill(); OT.roundRect(ctx, 3, -6, 15, 7, 3); ctx.fill();
    ctx.translate(0, bob + slump);
    // body: lavender overalls over ivory shirt
    ctx.fillStyle = '#d9d2c4'; OT.roundRect(ctx, -24, -78, 48, 34, 12); ctx.fill();
    ctx.fillStyle = COL.lav; OT.roundRect(ctx, -22, -64, 44, 42, 9); ctx.fill();
    ctx.fillStyle = '#9d8be0'; ctx.fillRect(-14, -76, 5, 14); ctx.fillRect(9, -76, 5, 14);
    ctx.fillStyle = COL.ivory; ctx.fillRect(-10, -55, 20, 10);
    ctx.fillStyle = COL.char; ctx.font = `bold 5px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DEPT. OF', 0, -52.5); ctx.fillText('MONDAYS', 0, -47.5);
    // arms
    ctx.strokeStyle = '#d9d2c4'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    const ra = o.armR != null ? o.armR : 0.3, la = o.armL != null ? o.armL : -0.2;
    ctx.beginPath(); ctx.moveTo(20, -70); ctx.lineTo(20 + Math.cos(ra) * 26, -70 + Math.sin(ra) * 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, -70); ctx.lineTo(-20 - Math.cos(la) * 24, -70 + Math.sin(la) * 24); ctx.stroke();
    const hx = 20 + Math.cos(ra) * 26, hy = -70 + Math.sin(ra) * 26;
    if (o.scanner) {
      ctx.fillStyle = '#1e1d24'; OT.roundRect(ctx, hx - 4, hy - 7, 20, 12, 3); ctx.fill();
      ctx.fillStyle = o.beam ? COL.lav : '#4a4658'; ctx.fillRect(hx + 13, hy - 4, 3, 6);
    }
    if (o.stamp) {
      ctx.fillStyle = '#5a4a2e'; ctx.fillRect(hx - 3, hy - 22, 6, 18);
      ctx.fillStyle = COL.amber; OT.roundRect(ctx, hx - 9, hy - 6, 18, 9, 2); ctx.fill();
    }
    // head
    ctx.translate(0, slump * 0.5);
    ctx.fillStyle = '#efe6d6'; ctx.beginPath(); ctx.arc(0, -100, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(17,17,22,0.12)'; ctx.beginPath(); ctx.arc(4, -97, 22, -0.4, 1.4); ctx.fill();
    // cap
    ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.arc(0, -108, 21, Math.PI, 0); ctx.fill();
    ctx.fillRect(-2, -110, 30, 5);
    ctx.fillStyle = '#c99a4f'; ctx.fillRect(-21, -110, 42, 3);
    // face
    ctx.strokeStyle = COL.char; ctx.fillStyle = COL.char; ctx.lineWidth = 2.4;
    const look = o.look || 0;
    if (o.sigh > 0.4 || o.blink) {
      ctx.beginPath(); ctx.moveTo(-10 + look, -98); ctx.lineTo(-3 + look, -97); ctx.moveTo(4 + look, -97); ctx.lineTo(11 + look, -98); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-6 + look, -99, 2.6, 0, Math.PI * 2); ctx.arc(7 + look, -99, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11 + look, -106 + (o.brow || 0)); ctx.lineTo(-2 + look, -105); ctx.moveTo(3 + look, -105); ctx.lineTo(12 + look, -106 + (o.brow || 0)); ctx.stroke();
    }
    if (o.talk) { ctx.beginPath(); ctx.ellipse(1 + look, -89, 3.5, 1 + o.talk * 3, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4 + look, -89); ctx.lineTo(6 + look, -89.5); ctx.stroke(); }
    if (o.sigh > 0.2) { // sigh puff
      ctx.globalAlpha = clamp(1 - o.sigh) * 0.8; ctx.strokeStyle = COL.ivory; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(14 + o.sigh * 14, -86 + o.sigh * 4, 4 + o.sigh * 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  EP.drawClerk = drawClerk;

  /** a Monday box drawn flat (used in close-ups) */
  function flatBox(ctx, x, y, w, h, label, o = {}) {
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    const d = w * 0.22;
    ctx.fillStyle = '#b98a49'; ctx.beginPath(); ctx.moveTo(w / 2, -h / 2); ctx.lineTo(w / 2 + d, -h / 2 - d * 0.6); ctx.lineTo(w / 2 + d, h / 2 - d * 0.6); ctx.lineTo(w / 2, h / 2); ctx.fill();
    ctx.fillStyle = '#f0cf91'; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(-w / 2 + d, -h / 2 - d * 0.6); ctx.lineTo(w / 2 + d, -h / 2 - d * 0.6); ctx.lineTo(w / 2, -h / 2); ctx.fill();
    const fg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); fg.addColorStop(0, '#e9be76'); fg.addColorStop(1, '#cf9f58');
    ctx.fillStyle = fg; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(17,17,22,0.15)'; ctx.fillRect(-w * 0.06, -h / 2, w * 0.12, h * 0.3);
    ctx.fillStyle = COL.ivory; ctx.fillRect(-w * 0.38, -h * 0.12, w * 0.76, h * 0.5);
    ctx.fillStyle = COL.char; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${w * 0.12}px ${FONT.sans}`; ctx.fillText('MON', 0, h * 0.0);
    ctx.font = `bold ${w * 0.1}px ${FONT.mono}`; ctx.fillText(label, 0, h * 0.15);
    for (let i = 0; i < 20; i++) if (OT.hash(i * 7 + label.length) > 0.3) ctx.fillRect(-w * 0.3 + i * w * 0.03, h * 0.24, w * 0.012 * (1 + (i % 3 === 0)), h * 0.1);
    if (o.glow) { ctx.strokeStyle = OT.rgb(RGB.lav, o.glow); ctx.lineWidth = 4; ctx.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); }
    ctx.restore();
  }

  function stampMark(ctx, x, y, word, a, size = 70, rot = -0.14) {
    if (a <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
    ctx.font = `bold ${size}px ${FONT.sans}`; try { ctx.letterSpacing = size * 0.12 + 'px'; } catch (e) {}
    const tw = ctx.measureText(word).width;
    ctx.strokeStyle = COL.lav; ctx.lineWidth = size * 0.07; ctx.strokeRect(-tw / 2 - size * 0.3, -size * 0.66, tw + size * 0.6, size * 1.3);
    ctx.fillStyle = COL.lav; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(word, size * 0.06, size * 0.04);
    // ink texture
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(0,0,0,${0.5 + OT.hash(i) * 0.5})`; ctx.fillRect((OT.hash(i * 3) - 0.5) * (tw + size * 0.6), (OT.hash(i * 5) - 0.5) * size * 1.3, 3, 3); }
    ctx.restore();
  }

  function stampTool(ctx, x, y, s, p) { // p: 0 up, 1 impact
    const yy = y - (1 - p) * 260 * s;
    ctx.save(); ctx.translate(x, yy); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-60, 6, 120, 10);
    ctx.fillStyle = '#6b5434'; OT.roundRect(ctx, -14, -150, 28, 110, 8); ctx.fill();
    ctx.fillStyle = '#7d6440'; ctx.beginPath(); ctx.arc(0, -158, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2932'; OT.roundRect(ctx, -70, -46, 140, 30, 6); ctx.fill();
    ctx.fillStyle = COL.lav; ctx.fillRect(-64, -16, 128, 12);
    ctx.restore();
  }

  /** person used in the life time-lapse; age in years */
  function drawPerson(ctx, x, y, s, age) {
    const a = inv(30, 75, age);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const stoop = a * a * 10;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 0, 40, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2a33'; ctx.fillRect(-16, -70, 13, 70); ctx.fillRect(3, -70, 13, 70);
    ctx.rotate(stoop * 0.012);
    const coat = OT.mixRGB([70, 64, 96], [96, 88, 120], a);
    ctx.fillStyle = OT.rgb(coat); OT.roundRect(ctx, -26, -150, 52, 86, 16); ctx.fill();
    ctx.fillStyle = OT.rgb(RGB.amber, 0.9); ctx.fillRect(-26, -112, 52, 6); // scarf-ish stripe
    // briefcase (work years) → cane (later, gently)
    if (age < 62) { ctx.fillStyle = '#3a2f22'; OT.roundRect(ctx, 26, -78, 30, 24, 4); ctx.fill(); ctx.strokeStyle = '#3a2f22'; ctx.lineWidth = 3; ctx.strokeRect(34, -84, 14, 8); }
    else { ctx.strokeStyle = '#6b5434'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(36, -84); ctx.quadraticCurveTo(34, -96, 24, -92); ctx.stroke(); }
    ctx.fillStyle = '#cdb49a'; ctx.beginPath(); ctx.arc(0, -172 + stoop * 0.3, 22, 0, Math.PI * 2); ctx.fill();
    const hair = OT.mixRGB([40, 34, 34], [225, 222, 215], clamp((age - 42) / 28));
    ctx.fillStyle = OT.rgb(hair); ctx.beginPath(); ctx.arc(0, -178 + stoop * 0.3, 23, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    if (age >= 58) { ctx.strokeStyle = COL.char; ctx.lineWidth = 2; ctx.strokeRect(-14, -176 + stoop * 0.3, 11, 7); ctx.strokeRect(3, -176 + stoop * 0.3, 11, 7); }
    ctx.restore();
  }

  // ======================================================================
  // BEDROOM (scenes 1 and 5)
  // ======================================================================
  const CLOCK = { x: 690, y: 880, w: 310, h: 180, btn: [835, 868] };
  function drawBedroom(ctx, t, o) {
    // wall
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e0e13'); g.addColorStop(1, '#09090c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // moonlit window + blind shadows
    ctx.save();
    ctx.fillStyle = '#1a1830'; ctx.fillRect(110, 250, 360, 520);
    const mg = ctx.createLinearGradient(110, 250, 470, 770); mg.addColorStop(0, 'rgba(185,167,245,0.35)'); mg.addColorStop(1, 'rgba(185,167,245,0.08)');
    ctx.fillStyle = mg; ctx.fillRect(110, 250, 360, 520);
    ctx.fillStyle = '#0d0d12'; for (let i = 0; i < 13; i++) ctx.fillRect(110, 262 + i * 40, 360, 22);
    ctx.strokeStyle = '#1d1c24'; ctx.lineWidth = 16; ctx.strokeRect(102, 242, 376, 536);
    ctx.globalAlpha = 0.07; ctx.fillStyle = COL.lav;
    for (let i = 0; i < 9; i++) { const y0 = 520 + i * 52; ctx.beginPath(); ctx.moveTo(560, y0); ctx.lineTo(1080, y0 + 230); ctx.lineTo(1080, y0 + 252); ctx.lineTo(560, y0 + 18); ctx.fill(); }
    ctx.restore();
    // alarm glow on the wall
    const ring = o.ring ? 0.5 + 0.5 * Math.sin(t * Math.PI * 8) : 0;
    const glowA = 0.18 + ring * 0.22;
    const ag = ctx.createRadialGradient(845, 960, 10, 845, 960, 520);
    ag.addColorStop(0, OT.rgb(RGB.amber, glowA)); ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag; ctx.fillRect(0, 300, W, 1300);
    // bedside table
    ctx.fillStyle = '#16151b'; ctx.fillRect(640, 1060, 400, 520);
    ctx.fillStyle = '#1f1d25'; ctx.fillRect(626, 1048, 428, 24);
    ctx.strokeStyle = '#0b0b0e'; ctx.lineWidth = 3; ctx.strokeRect(670, 1110, 340, 150);
    ctx.fillStyle = OT.rgb(RGB.amber, 0.5); ctx.fillRect(820, 1180, 40, 6);
    // the clock
    const sx = o.ring ? Math.sin(t * 90) * 4 : 0, sq = o.squash || 0;
    ctx.save(); ctx.translate(CLOCK.x + CLOCK.w / 2 + sx, CLOCK.y + CLOCK.h); ctx.scale(1 + sq * 0.05, 1 - sq * 0.08);
    ctx.translate(-CLOCK.w / 2, -CLOCK.h);
    ctx.fillStyle = '#25232c'; OT.roundRect(ctx, 0, 0, CLOCK.w, CLOCK.h, 26); ctx.fill();
    ctx.fillStyle = '#0c0b0f'; OT.roundRect(ctx, 18, 22, CLOCK.w - 36, CLOCK.h - 44, 14); ctx.fill();
    ctx.fillStyle = '#3a3742'; OT.roundRect(ctx, CLOCK.btn[0] - CLOCK.x - 50, -12 + (o.btnDown || 0) * 8, 100, 16, 6); ctx.fill();
    OT.text(ctx, 'SNOOZE', CLOCK.btn[0] - CLOCK.x, -26, { size: 15, weight: 'bold', color: '#6c6878', track: 3 });
    const dig = o.digits || '7:00', blinkOff = o.ring && Math.sin(t * Math.PI * 8) < -0.6;
    if (!blinkOff) {
      ctx.save(); ctx.shadowColor = COL.amber; ctx.shadowBlur = 30;
      OT.text(ctx, dig, CLOCK.w / 2 + 18, CLOCK.h / 2 + 6, { size: 104, font: 'mono', weight: 'bold', color: COL.amber });
      ctx.restore();
      OT.text(ctx, o.day || 'MONDAY', 40, 44, { size: 20, weight: 'bold', color: COL.amber, align: 'left', track: 3 });
      OT.text(ctx, 'AM', CLOCK.w - 38, CLOCK.h - 42, { size: 20, weight: 'bold', color: COL.amber, align: 'right' });
    }
    if (o.note) OT.text(ctx, o.note, CLOCK.w / 2, CLOCK.h - 32, { size: 15, weight: 'bold', color: COL.lav, track: 2 });
    ctx.restore();
    if (o.ring) { // vibration marks
      ctx.strokeStyle = OT.rgb(RGB.amber, 0.5 * ring + 0.2); ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
        const cx = 845 + sd * (190 + i * 26), cy = 960;
        ctx.beginPath(); ctx.arc(cx - sd * 160, cy, 160 + i * 26, sd > 0 ? -0.35 : Math.PI - 0.35, sd > 0 ? 0.35 : Math.PI + 0.35); ctx.stroke();
      }
    }
    if (o.extra) o.extra(ctx);
    // arm reaching from under the blanket
    const p = o.reach || 0;
    if (p > 0.001) {
      const s0 = [500, 1300], tgt = [CLOCK.btn[0] - 20, CLOCK.btn[1] - 30 + (o.btnDown || 0) * 8];
      const e = [lerp(s0[0], tgt[0], p), lerp(s0[1], tgt[1], p)];
      const cp = [lerp(s0[0], 640, p), lerp(s0[1], 900, p)];
      ctx.strokeStyle = '#7d6a5d'; ctx.lineCap = 'round'; ctx.lineWidth = 52;
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.quadraticCurveTo(cp[0], cp[1], e[0], e[1]); ctx.stroke();
      ctx.strokeStyle = '#9a8371'; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(s0[0] + 6, s0[1] - 10); ctx.quadraticCurveTo(cp[0] + 6, cp[1] - 12, e[0] + 4, e[1] - 10); ctx.stroke();
      ctx.fillStyle = '#8a7565'; ctx.beginPath(); ctx.ellipse(e[0] + 18, e[1] + 6, 46, 30, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a7565'; ctx.lineWidth = 16;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(e[0] + 20 + i * 14, e[1] + 10); ctx.lineTo(e[0] + 34 + i * 15, e[1] + 30 - (o.btnDown || 0) * 6); ctx.stroke(); }
    }
    // bed: pillow, hair, blanket
    ctx.fillStyle = '#2c2a33'; ctx.beginPath(); ctx.ellipse(250, 1215, 250, 75, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d1a1a'; ctx.beginPath(); ctx.ellipse(300, 1200, 90, 52, -0.2, Math.PI, Math.PI * 2.1); ctx.fill();
    const breath = Math.sin(t * 2.2) * 6;
    const bg2 = ctx.createLinearGradient(0, 1200, 0, H); bg2.addColorStop(0, '#3a3450'); bg2.addColorStop(1, '#17151f');
    ctx.fillStyle = bg2; ctx.beginPath(); ctx.moveTo(-20, 1260 + breath);
    ctx.bezierCurveTo(200, 1190 + breath, 420, 1250, 620, 1290); ctx.bezierCurveTo(820, 1330, 980, 1420, 1100, 1500);
    ctx.lineTo(1100, H); ctx.lineTo(-20, H); ctx.fill();
    ctx.strokeStyle = 'rgba(185,167,245,0.16)'; ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(60 + i * 170, 1330 + i * 30); ctx.quadraticCurveTo(160 + i * 170, 1420 + i * 40, 120 + i * 180, 1700 + i * 20); ctx.stroke(); }
  }

  // ======================================================================
  // CAPTIONS (= narration script; also exported as SRT)
  // ======================================================================
  EP.captions = [
    [0.35, 1.9, 'Another Monday. Wonderful.'],
    [2.05, 3.95, 'But have you ever counted how many you have left?'],
    [4.5, 7.3, "If you're thirty, and we're imagining a lifetime of eighty years…"],
    [7.45, 9.9, "…that's roughly twenty-six hundred Mondays."],
    [10.5, 12.5, 'Every week, you receive one.'],
    [12.8, 15.6, 'No refunds. No replacements.'],
    [16.3, 19.9, 'Somewhere between meetings, deadlines and waiting for Friday,'],
    [20.0, 23.5, 'the warehouse quietly gets emptier.'],
    [26.1, 28.2, 'Would you like to complain about this Monday too?'],
    [30.3, 32.3, "Anyway, it's too early to think about this."],
  ];
  const ON_SCREEN_ALREADY = new Set([8, 9]); // shown as story text, not subtitles
  function drawCaptions(ctx, t) {
    EP.captions.forEach(([a, b, txt], i) => {
      if (ON_SCREEN_ALREADY.has(i) || t < a || t > b) return;
      const al = Math.min(inv(a, a + 0.18, t), 1 - inv(b - 0.18, b, t));
      ctx.save(); ctx.font = `500 42px ${FONT.sans}`;
      const words = txt.split(' '), lines = []; let cur = '';
      for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (ctx.measureText(tst).width > 860) { lines.push(cur); cur = w; } else cur = tst; }
      lines.push(cur);
      lines.forEach((ln, j) => {
        const y = 1395 + j * 58 - (lines.length - 1) * 29;
        ctx.globalAlpha = al; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 18;
        OT.text(ctx, ln, W / 2, y, { size: 42, weight: '500', color: COL.ivory });
      });
      ctx.restore();
    });
  }

  // ======================================================================
  // SCENES
  // ======================================================================
  function s1Hook(ctx, t) {
    const reach = t < 0.55 ? 0 : t < 1.15 ? ease.in(inv(0.55, 1.15, t)) : t < 1.5 ? 1 : 1 - ease.io(inv(1.5, 2.3, t));
    const slap = t >= 1.15 && t < 1.45 ? Math.sin(inv(1.15, 1.45, t) * Math.PI) : 0;
    const glitch = inv(3.15, 4.0, t);
    const zoom = 1 + 0.32 * ease.io(inv(1.9, 4.0, t));
    ctx.save(); ctx.translate(845, 970); ctx.scale(zoom, zoom); ctx.translate(-845, -970);
    let digits = '7:00';
    if (glitch > 0 && OT.hash(Math.floor(t * 24)) < 0.25 + glitch * 0.6) digits = OT.hash(Math.floor(t * 30) + 3) > 0.5 ? '2609' : '????';
    drawBedroom(ctx, t, { ring: t < 1.15, reach, squash: slap, btnDown: slap, digits });
    ctx.restore();
    if (glitch > 0) {
      // rgb slices
      for (let i = 0; i < 9; i++) {
        if (OT.hash(i * 13 + Math.floor(t * 20)) > glitch * 0.9) continue;
        const y = OT.hash(i * 7 + Math.floor(t * 20)) * H, h = 20 + OT.hash(i * 3 + t) * 90, dx = (OT.hash(i * 11 + Math.floor(t * 30)) - 0.5) * 120 * glitch;
        ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
        ctx.fillStyle = OT.rgb(i % 2 ? RGB.lav : RGB.amber, 0.12 * glitch); ctx.fillRect(0, y, W, h * 0.2);
      }
      // walls dissolve into darkness, block by block
      const cs = 90;
      ctx.fillStyle = '#060608';
      for (let gy = 0; gy < H / cs; gy++) for (let gx = 0; gx < W / cs; gx++) {
        const edge = Math.hypot(gx * cs - 845, gy * cs - 970) / 1400;
        if (OT.hash(gx * 31 + gy * 97) * 0.6 + (1 - edge) * 0.4 < glitch * 1.15 - 0.15) ctx.fillRect(gx * cs, gy * cs, cs + 1, cs + 1);
      }
    }
  }

  function s2Factory(ctx, t, l) {
    // camera: approach door → enter → look at the first Mondays → epic pullback
    const a = ease.io(inv(0, 3.2, l)), b = ease.io(inv(3.3, 6.0, l));
    const look = Math.sin(inv(1.6, 3.6, l) * Math.PI);
    const cam = OT.camera({
      x: lerp(lerp(0, 0.35, look), 0, b), y: lerp(lerp(1.7, 1.75, a), 15, b), z: lerp(lerp(-11, 3.2, a), -14, b),
      yaw: lerp(-0.62 * look, 0, b), pitch: lerp(0.03, 0.5, b), f: lerp(1050, 950, b),
    });
    drawWarehouse(ctx, cam, { windows: SEASONS[0], hero: 0, heroGlow: look * 0.8 });
    if (l < 3.2) drawFactoryWall(ctx, cam, ease.io(inv(0.0, 1.0, l)), t);
    // darkness from the dissolve fades up
    if (l < 0.6) { ctx.fillStyle = `rgba(6,6,8,${1 - ease.out(l / 0.6)})`; ctx.fillRect(0, 0, W, H); }
    // title
    const ta = inv(3.6, 4.1, l), cnt = Math.round(TOTAL * ease.out(inv(3.6, 4.6, l)));
    if (ta > 0) {
      const dark = ctx.createLinearGradient(0, 230, 0, 860); dark.addColorStop(0, 'rgba(10,10,14,0)'); dark.addColorStop(0.5, `rgba(10,10,14,${0.55 * ta})`); dark.addColorStop(1, 'rgba(10,10,14,0)');
      ctx.fillStyle = dark; ctx.fillRect(0, 230, W, 630);
      ctx.save(); ctx.shadowColor = 'rgba(231,183,104,0.45)'; ctx.shadowBlur = 40;
      OT.text(ctx, OT.fmtInt(cnt), W / 2, 500 + (1 - ta) * 30, { size: 240, font: 'serif', color: COL.ivory, alpha: ta });
      ctx.restore();
      OT.text(ctx, 'MONDAYS', W / 2, 660, { size: 50, weight: 'bold', color: COL.amber, track: 22, alpha: inv(4.0, 4.5, l) });
      OT.text(ctx, 'ILLUSTRATIVE LIFESPAN: AGE 80', W / 2, 745, { size: 27, weight: 'bold', color: COL.lav, track: 5, alpha: inv(4.3, 4.8, l) * 0.95 });
      OT.text(ctx, 'from a 30th birthday on 2 Dec 2026 · an example, not a prediction', W / 2, 790, { size: 23, color: COL.ivory, alpha: inv(4.5, 5.0, l) * 0.7 });
    }
  }

  function counterUI(ctx, label, value, prev, flip, y = 300, alpha = 1) {
    OT.text(ctx, label, W / 2, y - 105, { size: 28, weight: 'bold', color: COL.lav, track: 9, alpha });
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - 110, W, 220); ctx.clip();
    if (flip > 0 && flip < 1) {
      const e = ease.out(flip);
      OT.text(ctx, OT.fmtInt(prev), W / 2, y + 20 - e * 120, { size: 170, font: 'serif', color: COL.ivory, alpha: alpha * (1 - e) });
      OT.text(ctx, OT.fmtInt(value), W / 2, y + 20 + (1 - e) * 120, { size: 170, font: 'serif', color: COL.ivory, alpha: alpha * e });
    } else OT.text(ctx, OT.fmtInt(flip >= 1 ? value : prev), W / 2, y + 20, { size: 170, font: 'serif', color: COL.ivory, alpha });
    ctx.restore();
  }

  function s3Dispatch(ctx, t, l) {
    const shake = l > 4.5 && l < 4.75 ? Math.sin(l * 140) * 10 * (1 - inv(4.5, 4.75, l)) : 0;
    ctx.save(); ctx.translate(0, shake);
    const cam = OT.camera({ x: 0, y: 2.0, z: -0.5 + l * 0.12, yaw: 0, pitch: 0.06, f: 820 });
    drawWarehouse(ctx, cam, { visible: (b) => (b.g === 0 ? 0 : 1), signs: false, fog: 40 });
    ctx.fillStyle = 'rgba(10,10,14,0.62)'; ctx.fillRect(-20, -20, W + 40, H + 40);
    // stage floor
    const fg = ctx.createLinearGradient(0, 1150, 0, H); fg.addColorStop(0, 'rgba(14,14,18,0.0)'); fg.addColorStop(0.15, '#121217'); fg.addColorStop(1, '#09090c');
    ctx.fillStyle = fg; ctx.fillRect(-20, 1150, W + 40, H);
    // spotlight
    const sg = ctx.createRadialGradient(540, 1150, 30, 540, 1150, 700); sg.addColorStop(0, 'rgba(231,183,104,0.16)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 400, W, 1400);
    // shelf with the next Mondays
    ctx.fillStyle = '#1a1920'; ctx.fillRect(70, 540, 560, 250);
    ctx.fillStyle = '#2c2b35'; ctx.fillRect(60, 785, 580, 18); ctx.fillRect(60, 530, 14, 270); ctx.fillRect(626, 530, 14, 270);
    for (let i = 1; i < 4; i++) flatBox(ctx, 150 + i * 135, 718, 104, 92, OT.fmtDate(MONDAYS[i]).slice(0, 6) + ' ' + OT.fmtDate(MONDAYS[i]).slice(-2));
    // the box: 1st Monday
    const lab = OT.fmtDate(MONDAYS[0]);
    let bx, by, rot = 0;
    if (l < 0.15) { bx = 150; by = 718; }
    else if (l < 0.75) { const p = ease.io(inv(0.15, 0.75, l)); bx = lerp(150, 400, p); by = lerp(718, 1170, p) - Math.sin(p * Math.PI) * 120; rot = Math.sin(p * Math.PI) * 0.3; }
    else if (l < 1.4) { bx = 400; by = 1170; }
    else if (l < 3.0) { const p = ease.io(inv(1.4, 3.0, l)); bx = lerp(400, 690, p); by = 1170; }
    else { const p = ease.out(inv(3.0, 3.3, l)); bx = lerp(690, 830, p); by = lerp(1170, 1152, p) - Math.sin(p * Math.PI) * 40; }
    // conveyor
    const moving = l > 1.4 && l < 3.0;
    ctx.fillStyle = '#25242c'; ctx.fillRect(300, 1225, 440, 34);
    ctx.fillStyle = '#16151a'; ctx.fillRect(310, 1259, 16, 120); ctx.fillRect(714, 1259, 16, 120);
    ctx.save(); ctx.beginPath(); ctx.rect(300, 1225, 440, 34); ctx.clip();
    const off = (moving ? (l - 1.4) : l < 1.4 ? 0 : 1.6) * 180;
    ctx.fillStyle = '#34323d'; for (let x = 300 - 60 + (off % 40); x < 760; x += 40) ctx.fillRect(x, 1225, 18, 34);
    ctx.restore();
    for (let i = 0; i < 9; i++) { ctx.fillStyle = '#3d3b47'; ctx.beginPath(); ctx.arc(320 + i * 50, 1259, 9, 0, Math.PI * 2); ctx.fill(); }
    // desk + sleeping office worker
    ctx.fillStyle = '#1f1d25'; ctx.fillRect(740, 1205, 320, 20); ctx.fillStyle = '#17161c'; ctx.fillRect(760, 1225, 20, 200); ctx.fillRect(1020, 1225, 20, 200);
    ctx.fillStyle = '#2b2a33'; ctx.fillRect(960, 1080, 90, 70); ctx.fillStyle = OT.rgb(RGB.lav, 0.25); ctx.fillRect(966, 1086, 78, 58); ctx.fillStyle = '#2b2a33'; ctx.fillRect(998, 1150, 14, 55);
    const wake = ease.out(inv(3.4, 3.9, l));
    ctx.save(); ctx.translate(900, 1205);
    ctx.fillStyle = '#5c5670'; OT.roundRect(ctx, -46, -90 + wake * -40, 92, 110, 22); ctx.fill(); // torso
    const hx = lerp(-30, 0, wake), hy = lerp(-40, -170, wake);
    ctx.fillStyle = '#5c5670'; ctx.fillRect(-70, -18, 120, 18); // arms on desk
    ctx.fillStyle = '#c9b097'; ctx.beginPath(); ctx.arc(hx, hy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2222'; ctx.beginPath(); ctx.arc(hx, hy - 8, 35, Math.PI * 1.0, Math.PI * 2.0); ctx.fill();
    if (wake > 0.5) {
      ctx.strokeStyle = COL.char; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx - 16, hy + 2); ctx.lineTo(hx - 6, hy + 4); ctx.moveTo(hx + 6, hy + 4); ctx.lineTo(hx + 16, hy + 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy + 24, 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    ctx.restore();
    if (l < 3.3) for (let i = 0; i < 3; i++) { const ph = (l * 0.6 + i / 3) % 1; OT.text(ctx, 'z', 900 + ph * 60 + i * 6, 1130 - ph * 120, { size: 30 + ph * 20, font: 'serif', italic: true, color: COL.lav, alpha: Math.sin(ph * Math.PI) * 0.8 }); }
    if (l > 3.9 && l < 5.8) OT.text(ctx, '…', 960, 960, { size: 60, font: 'serif', color: COL.ivory, alpha: inv(3.9, 4.1, l) });
    flatBox(ctx, bx, by, 110, 96, lab, { rot, glow: l < 1.4 ? 0.0 : 0 });
    // clerk with scanner
    const scanning = l > 0.85 && l < 1.35;
    drawClerk(ctx, 185, 1330, 2.3, { scanner: true, beam: scanning, armR: scanning ? -0.25 : 0.5, look: scanning ? 3 : 0, bob: Math.sin(l * 6) * 1.2, blink: Math.abs(l - 2.4) < 0.06 });
    if (scanning) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const sy = 1150 + Math.sin(inv(0.85, 1.35, l) * Math.PI * 2) * 30;
      ctx.strokeStyle = OT.rgb(RGB.lav, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(300, 1145); ctx.lineTo(360, sy); ctx.lineTo(450, sy); ctx.stroke();
      ctx.restore();
    }
    if (l > 1.0 && l < 3.0) { // scanner readout
      const a = Math.min(inv(1.0, 1.15, l), 1 - inv(2.8, 3.0, l));
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(17,17,22,0.85)'; OT.roundRect(ctx, 300, 960, 420, 110, 12); ctx.fill();
      ctx.strokeStyle = OT.rgb(RGB.lav, 0.7); ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      OT.text(ctx, 'BEEP. 1 MONDAY DISPATCHED', 510, 995, { size: 24, font: 'mono', weight: 'bold', color: COL.lav, alpha: a });
      OT.text(ctx, `MON ${lab} · NON-REFUNDABLE`, 510, 1035, { size: 21, font: 'mono', color: COL.ivory, alpha: a * 0.85 });
    }
    // stamp on the empty slot
    const sp = l < 4.2 ? 0 : l < 4.5 ? ease.in(inv(4.2, 4.5, l)) : l < 4.85 ? 1 : 1 - ease.io(inv(4.85, 5.4, l));
    stampMark(ctx, 160, 700, 'USED', l >= 4.5 ? 1 : 0, 60, -0.12);
    if (sp > 0) stampTool(ctx, 150, 740, 0.75, sp);
    // inventory counter (one box removed ↔ one tick)
    counterUI(ctx, 'REMAINING INVENTORY', TOTAL - 1, TOTAL, inv(4.5, 4.8, l), 300);
    ctx.restore();
  }

  // life time-lapse: age as a function of local time, holding at each decade
  const AGE_KEYS = [[0, 30], [0.5, 30], [1.6, 40], [2.3, 40], [3.4, 50], [4.1, 50], [5.2, 60], [5.9, 60], [7.0, 70], [8.0, 70]];
  const ageAt = (l) => {
    for (let i = 1; i < AGE_KEYS.length; i++) if (l <= AGE_KEYS[i][0]) {
      const [a0, v0] = AGE_KEYS[i - 1], [a1, v1] = AGE_KEYS[i];
      return lerp(v0, v1, ease.io(inv(a0, a1, l)));
    }
    return 70;
  };
  const dateAtAge = (age) => { const a = Math.floor(age); return lerp(birthday(a), birthday(a + 1), age - a); };
  EP.ageAt = ageAt;

  function s4Lapse(ctx, t, l) {
    const age = ageAt(l), simMs = dateAtAge(age);
    const left = OT.countFrom(MONDAYS, simMs);
    const yearFrac = (simMs - birthday(Math.floor(age))) / (365.2425 * DAY);
    const sky = seasonColor(yearFrac);
    const cam = OT.camera({ x: Math.sin(l * 0.4) * 0.6, y: 13 - l * 0.2, z: -15 + l * 1.3, yaw: Math.sin(l * 0.3) * 0.03, pitch: 0.6, f: 1000 });
    drawWarehouse(ctx, cam, {
      windows: sky, tint: OT.mixRGB([255, 245, 230], sky, 0.5), light: 0.95,
      visible: (b) => { const dd = (b.ms - simMs) / DAY; return dd >= 0 ? (dd < 30 ? 0.35 + 0.65 * dd / 30 : 1) : 0; },
    });
    const dk = ctx.createLinearGradient(0, 0, 0, 600); dk.addColorStop(0, 'rgba(10,10,14,0.8)'); dk.addColorStop(1, 'rgba(10,10,14,0)');
    ctx.fillStyle = dk; ctx.fillRect(0, 0, W, 600);
    const decade = Math.round(age);
    const hold = AGE_KEYS.some(([k, v], i) => i > 0 && v === AGE_KEYS[i - 1][1] && l >= AGE_KEYS[i - 1][0] && l <= k) && decade % 10 === 0 && decade > 30;
    OT.text(ctx, `AGE ${hold ? decade : Math.floor(age)}`, W / 2, 200, { size: 46, weight: 'bold', color: hold ? COL.amber : COL.lav, track: 14 });
    OT.text(ctx, OT.fmtInt(left), W / 2, 330, { size: 170, font: 'serif', color: COL.ivory });
    OT.text(ctx, 'MONDAYS LEFT', W / 2, 445, { size: 30, weight: 'bold', color: COL.ivory, track: 12, alpha: 0.8 });
    OT.text(ctx, OT.fmtMonthYear(simMs), W / 2, 500, { size: 24, font: 'mono', color: COL.lav, alpha: 0.75 });
    drawPerson(ctx, 140, 1790, 1.7, age);
    // ticking second-hand ring
    ctx.save(); ctx.translate(150, 1300); ctx.strokeStyle = OT.rgb(RGB.ivory, 0.25); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(Math.floor(l * 8) * Math.PI / 6); ctx.strokeStyle = COL.amber; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke(); ctx.restore();
    if (l < 0.25) { ctx.fillStyle = `rgba(10,10,14,${1 - l / 0.25})`; ctx.fillRect(0, 0, W, H); }
    if (l > 7.75) { ctx.fillStyle = OT.rgb(RGB.amber, inv(7.75, 8.0, l) * 0.6); ctx.fillRect(0, 0, W, H); }
  }

  function s5Punchline(ctx, t, l) {
    const ringing = l < 2.0 || (l > 4.75 && l < 4.7);
    const reach = l < 0.6 ? 0 : l < 2.0 ? 0.88 * ease.io(inv(0.6, 2.0, l)) : l < 4.5 ? 0.88 + Math.sin(l * 3) * 0.004 : l < 4.75 ? lerp(0.88, 1, ease.in(inv(4.5, 4.75, l))) : 1 - ease.io(inv(5.3, 5.95, l));
    const press = l > 4.75 && l < 5.3 ? 1 : 0;
    const pop = ease.back(inv(1.8, 2.25, l));
    const sigh = inv(5.0, 5.5, l);
    const stampP = l < 5.35 ? 0 : l < 5.55 ? ease.in(inv(5.35, 5.55, l)) : l < 5.8 ? 1 : 1 - inv(5.8, 6, l);
    const frozen = l > 2.0 && l < 4.75; // time-stop: alarm silent, room cools
    drawBedroom(ctx, t, {
      ring: ringing, reach, btnDown: press, digits: '7:09', note: l > 4.8 ? '+9 MIN' : null,
      extra: (c) => {
        if (pop <= 0) return;
        c.save(); c.translate(0, (1 - pop) * 60); c.globalAlpha = clamp(pop * 1.4);
        drawClerk(c, 945, 878, 1.6 * Math.max(0.01, pop), { talk: l > 2.1 && l < 3.6 ? 0.5 + 0.5 * Math.sin(l * 26) : 0, sigh, look: -2, brow: 2, stamp: l > 5.0, armR: l > 5.0 ? lerp(-0.6, 0.2, stampP) : 0.6 });
        flatBox(c, 728, 832, 86, 76, OT.fmtDate(MONDAYS[0]));
        c.restore();
        stampMark(c, 731, 838, 'TYPICAL', l > 5.55 ? 1 : 0, 23, -0.18);
      },
    });
    if (frozen) { ctx.fillStyle = 'rgba(40,36,70,0.22)'; ctx.fillRect(0, 0, W, H); }
    // speech bubble
    const ba = Math.min(inv(2.1, 2.3, l), 1 - inv(4.05, 4.3, l));
    if (ba > 0) {
      const txt = 'Would you like to complain about this Monday too?';
      const n = Math.floor(txt.length * inv(2.15, 3.4, l));
      ctx.save(); ctx.globalAlpha = ba;
      ctx.fillStyle = COL.ivory; OT.roundRect(ctx, 100, 420, 760, 220, 36); ctx.fill();
      ctx.beginPath(); ctx.moveTo(720, 630); ctx.lineTo(800, 630); ctx.lineTo(905, 690); ctx.fill();
      const shown = txt.slice(0, n), parts = ['Would you like to complain', 'about this Monday too?'];
      const l1 = shown.slice(0, parts[0].length), l2 = shown.length > parts[0].length + 1 ? shown.slice(parts[0].length + 1) : '';
      OT.text(ctx, l1, 480, 500, { size: 46, font: 'serif', italic: true, color: COL.char });
      OT.text(ctx, l2, 480, 562, { size: 46, font: 'serif', italic: true, color: COL.char });
      ctx.restore();
    }
  }

  function s6End(ctx, t, l) {
    ctx.fillStyle = '#0a0a0d'; ctx.fillRect(0, 0, W, H);
    const a1 = Math.min(inv(0.3, 0.7, l), 1 - inv(2.0, 2.4, l));
    OT.text(ctx, "Anyway, it's too early", W / 2, 900, { size: 64, font: 'serif', italic: true, color: COL.ivory, alpha: a1 });
    OT.text(ctx, 'to think about this.', W / 2, 985, { size: 64, font: 'serif', italic: true, color: COL.ivory, alpha: a1 });
    const a2 = inv(2.6, 3.2, l) * (1 - inv(4.75, 5.0, l));
    ctx.save(); ctx.shadowColor = 'rgba(185,167,245,0.35)'; ctx.shadowBlur = 50;
    ctx.font = `128px ${FONT.serif}`; const wd = ctx.measureText('overthinking').width;
    OT.text(ctx, 'overthinking', W / 2 - 18, 920 + (1 - ease.out(inv(2.6, 3.2, l))) * 20, { size: 128, font: 'serif', color: COL.ivory, alpha: a2 });
    OT.text(ctx, '.', W / 2 - 18 + wd / 2 + 18, 920, { size: 128, font: 'serif', color: COL.lav, alpha: inv(3.0, 3.2, l) * (1 - inv(4.75, 5.0, l)) });
    ctx.restore();
    OT.text(ctx, 'BECAUSE ONE THOUGHT IS NEVER ENOUGH.', W / 2, 1040, { size: 27, weight: 'bold', color: COL.amber, track: 7, alpha: inv(3.3, 3.8, l) * (1 - inv(4.75, 5.0, l)) });
    OT.text(ctx, 'EPISODE 001', W / 2, 1100, { size: 20, weight: 'bold', color: COL.ivory, track: 8, alpha: inv(3.6, 4.0, l) * 0.5 * (1 - inv(4.75, 5.0, l)) });
    // a single blinking 7:00 — it all starts again
    if (l > 4.6) { const blink = Math.sin((l - 4.6) * Math.PI * 8) > 0; OT.text(ctx, '7:00', W / 2, 1500, { size: 46, font: 'mono', weight: 'bold', color: COL.amber, alpha: blink ? inv(4.6, 4.7, l) * 0.9 : 0 }); }
  }

  const play = OT.timeline([
    { name: 'hook', from: 0, to: 4, draw: s1Hook },
    { name: 'factory', from: 4, to: 10, draw: s2Factory },
    { name: 'dispatch', from: 10, to: 16, draw: s3Dispatch },
    { name: 'lapse', from: 16, to: 24, draw: s4Lapse },
    { name: 'punchline', from: 24, to: 30, draw: s5Punchline },
    { name: 'end', from: 30, to: 35.01, draw: s6End },
  ]);

  EP.render = (ctx, t) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    play(ctx, t);
    drawCaptions(ctx, t);
    OT.vignette(ctx, t >= 30 ? 0.3 : 0.6);
    OT.grain(ctx, t, 0.08);
    ctx.restore();
  };

  // ---------- cover / poster ----------
  EP.renderCover = (ctx) => {
    ctx.save();
    const cam = OT.camera({ x: 0, y: 1.6, z: -22, yaw: 0, pitch: -0.02, f: 1300 });
    drawWarehouse(ctx, cam, { windows: SEASONS[0], light: 1.15 });
    drawFactoryWall(ctx, cam, 1, null);
    // light spilling out of the door onto the ground
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const p = OT.screen(cam, OT.toCam(cam, 0, 0, -3.2));
    const lg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 520); lg.addColorStop(0, 'rgba(231,183,104,0.35)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.translate(p[0], p[1]); ctx.scale(1, 0.32); ctx.translate(-p[0], -p[1]); ctx.fillStyle = lg; ctx.fillRect(p[0] - 520, p[1] - 520, 1040, 1040);
    ctx.restore();
    // the tiny human, back to us
    const hp = OT.screen(cam, OT.toCam(cam, 0, 0, -4.6)), hs = cam.f / OT.toCam(cam, 0, 0, -4.6)[2] / 100 * 1.0;
    ctx.save(); ctx.translate(hp[0], hp[1]); ctx.scale(hs, hs);
    ctx.fillStyle = '#060608'; ctx.fillRect(-8, -48, 6, 48); ctx.fillRect(2, -48, 6, 48);
    OT.roundRect(ctx, -12, -98, 24, 54, 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, -108, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // poster typography inside the central 1080×1350 grid-safe area
    const dk = ctx.createLinearGradient(0, 200, 0, 760); dk.addColorStop(0, 'rgba(10,10,14,0.85)'); dk.addColorStop(1, 'rgba(10,10,14,0)');
    ctx.fillStyle = dk; ctx.fillRect(0, 250, W, 650);
    OT.text(ctx, 'overthinking.', W / 2, 330, { size: 42, font: 'serif', color: COL.ivory });
    OT.text(ctx, 'EPISODE 001', W / 2, 380, { size: 20, weight: 'bold', color: COL.lav, track: 9 });
    ctx.save(); ctx.shadowColor = 'rgba(231,183,104,0.4)'; ctx.shadowBlur = 40;
    OT.text(ctx, 'HOW MANY MONDAYS', W / 2, 480, { size: 84, font: 'serif', color: COL.ivory, track: 2 });
    OT.text(ctx, 'DO YOU HAVE LEFT?', W / 2, 588, { size: 84, font: 'serif', italic: true, color: COL.amber, track: 2 });
    ctx.restore();
    OT.text(ctx, `${OT.fmtInt(TOTAL)} BOXES · ONE PER WEEK · NO REFUNDS`, W / 2, 1560, { size: 24, weight: 'bold', color: COL.ivory, track: 6, alpha: 0.75 });
    OT.vignette(ctx, 0.55); OT.grain(ctx, 0.5, 0.08);
    ctx.restore();
  };
})();
