/* ==========================================================================
   Hejje — poster studio
   Draws a print-ready travel poster on a canvas. The preview and the exported
   file come from the same drawPoster() call, so what you see is what prints.
   All poster measurements are in millimetres. No dependencies, no network.
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.HEJJE_DATA || {};
  const STORE = 'hejje.poster.v1';
  const APP_STORE = 'hejje.v1';
  const DPI = 300;
  const MM = 25.4;
  const BLEED = 3;
  const K = 16; // drawing units per mm: browsers space letters badly at tiny font sizes
  const $ = (s) => document.querySelector(s);
  const SERIF = 'Fraunces, Georgia, serif';
  const SANS = 'Jakarta, system-ui, sans-serif';

  // Short side × long side, in mm. The India map prints portrait, the world landscape.
  const SIZES = [
    { id: 'a4', name: 'A4', w: 210, h: 297 },
    { id: 'a3', name: 'A3', w: 297, h: 420 },
    { id: 'a2', name: 'A2', w: 420, h: 594 },
    { id: '12x18', name: '12 × 18 in', w: 304.8, h: 457.2 },
    { id: '18x24', name: '18 × 24 in', w: 457.2, h: 609.6 },
  ];

  // bg: sheet, ctx: neighbouring land, land: not visited, water: coast lines,
  // inks: one per zone/continent, pair: [first person, second person, together].
  const THEMES = [
    { id: 'silk', name: 'Mysore Silk', bg: '#4B1130', ctx: '#561A3A', land: '#6E2B4C', water: '#8A4A5F', text: '#FBE9C6', soft: '#D9AE93',
      inks: ['#EFCB74', '#CC8C30', '#F8E3B0', '#DB7650', '#F2B443', '#E9B58A', '#FFF3D6'], pair: ['#F0C35A', '#EE8A6B', '#FFF0C9'] },
    { id: 'night', name: 'Night Train', bg: '#111A33', ctx: '#17213E', land: '#26335A', water: '#38487A', text: '#F4EEDF', soft: '#A3AECB',
      inks: ['#FFC861', '#F2935C', '#7FB7D9', '#E8705F', '#F7DDA0', '#8FCFB4', '#C9A4D8'], pair: ['#FFC861', '#7FB7D9', '#F4EEDF'] },
    { id: 'monsoon', name: 'Monsoon', bg: '#12382F', ctx: '#184136', land: '#265548', water: '#3B705F', text: '#EFF3DD', soft: '#A6C4AC',
      inks: ['#C7DB6A', '#7CC48E', '#EBCB6B', '#E09A5F', '#A5D8B8', '#DDE7A6', '#6FB8B5'], pair: ['#C7DB6A', '#E9A06A', '#EFF3DD'] },
    { id: 'pottery', name: 'Blue Pottery', bg: '#EDF3F4', ctx: '#E3ECEE', land: '#CDDCE1', water: '#A9C6D2', text: '#14305E', soft: '#4F6B88',
      inks: ['#1D4E9E', '#1E8FA8', '#D9A425', '#2F6FC2', '#14305E', '#4FA79A', '#7C93C9'], pair: ['#1D4E9E', '#D9A425', '#1E8FA8'] },
    { id: 'gulmohar', name: 'Gulmohar', bg: '#D8432B', ctx: '#CF3D26', land: '#B93220', water: '#EE7A5C', text: '#FFF3DF', soft: '#FFD3BC',
      inks: ['#FFF3DF', '#FFC94D', '#FFDDB8', '#5E1420', '#FFE28F', '#7E1D28', '#FFB07C'], pair: ['#FFC94D', '#5E1420', '#FFF3DF'] },
    { id: 'press', name: 'Letterpress', bg: '#F7F7F4', ctx: '#F0F0EC', land: '#DEDEDA', water: '#C4C4C0', text: '#161616', soft: '#626260',
      inks: ['#161616', '#3A3A3A', '#565654', '#2A2A2A', '#1F1F1F', '#484846', '#6A6A68'], pair: ['#161616', '#8B8B88', '#4A4A48'] },
  ];

  const MAPS = {
    india: {
      data: DATA.india, title: 'My India', total: 36, groupKey: 'zone', groups: DATA.india.zones, code: 2,
      unit: 'states & union territories', counted: () => true, labelFont: 10.5,
      box: [70, 34, 930, DATA.india.h - 34], coast: [1.3, 2.9, 4.8, 7], landscape: false,
      credit: 'Map: DataMeet India (CC BY 4.0) and Natural Earth, simplified',
    },
    world: {
      data: DATA.world, title: 'My World', total: 195, groupKey: 'continent', groups: DATA.world.continents, code: 3,
      unit: 'countries', counted: (r) => r.sov, labelFont: 10,
      box: [4, 4, 996, DATA.world.h - 4], coast: [0.8, 1.8, 3], landscape: true,
      credit: 'Map: Natural Earth, simplified',
    },
  };
  for (const key in MAPS) {
    const m = MAPS[key];
    m.regions = m.data.regions;
    m.byId = new Map(m.regions.map((r) => [r.id, r]));
    m.paths = new Map(m.regions.filter((r) => r.d).map((r) => [r.id, new Path2D(r.d)]));
    m.ctxPaths = m.data.context.map((d) => new Path2D(d));
    m.allLand = new Path2D(m.data.context.join('') + m.regions.map((r) => r.d).join(''));
    m.ownLand = new Path2D(m.regions.map((r) => r.d).join(''));
    m.sphere = m.data.sphere ? new Path2D(m.data.sphere) : null;
    m.graticule = m.data.graticule ? new Path2D(m.data.graticule) : null;
  }

  // -------------------------------------------------------------- design ---
  const idsOf = (key, list) => (Array.isArray(list) ? [...new Set(list)] : []).filter((id) => MAPS[key].byId.has(id));
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  // Designs arrive from storage and from links, so rebuild every field from scratch.
  function cleanDesign(o) {
    o = o && typeof o === 'object' ? o : {};
    const person = (p) => ({ india: idsOf('india', p && p.india), world: idsOf('world', p && p.world) });
    const memoOf = (key) => Object.fromEntries(Object.entries((o.memo && o.memo[key]) || {})
      .filter(([id, t]) => MAPS[key].byId.has(id) && typeof t === 'string' && t).map(([id, t]) => [id, t.slice(0, 48)]));
    const homeOf = (key) => (o.home && MAPS[key].byId.has(o.home[key]) ? o.home[key] : '');
    return {
      map: o.map === 'world' ? 'world' : 'india',
      theme: THEMES.some((t) => t.id === o.theme) ? o.theme : 'silk',
      size: SIZES.some((s) => s.id === o.size) ? o.size : 'a3',
      title: str(o.title, 60), note: str(o.note, 120), years: str(o.years, 40),
      home: { india: homeOf('india'), world: homeOf('world') },
      couple: o.couple === true,
      names: [str(o.names && o.names[0], 24), str(o.names && o.names[1], 24)],
      places: [person(o.places && o.places[0]), person(o.places && o.places[1])],
      bleed: o.bleed === true,
      memo: { india: memoOf('india'), world: memoOf('world') },
      id: typeof o.id === 'string' && /^[a-z0-9]{8,24}$/.test(o.id) ? o.id : newId(), // ties photos on this device to this design
    };
  }
  function parseMapHash(text) {
    const m = /#s-([A-Za-z]*)-([A-Za-z]*)\s*$/.exec(text || '');
    if (!m) return null;
    const chunk = (s, n) => s.toUpperCase().match(new RegExp(`.{${n}}`, 'g')) || [];
    return { india: idsOf('india', chunk(m[1], 2)), world: idsOf('world', chunk(m[2], 3)) };
  }
  const encodeDesign = (d) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function decodeDesign(hash) {
    const m = /#d-([\w-]+)$/.exec(hash || '');
    if (!m) return null;
    try {
      const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      return cleanDesign(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
    } catch (e) { return null; }
  }
  const readStore = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

  function loadDesign() {
    const linked = decodeDesign(location.hash);
    if (linked) return linked;
    const own = readStore(STORE);
    const app = readStore(APP_STORE) || {};
    const d = cleanDesign(own || { map: app.view, places: [app] });
    const fromApp = parseMapHash(location.hash); // opened from the app: use that map as it is now
    if (fromApp) d.places[0] = fromApp;
    const want = new URLSearchParams(location.search).get('map');
    if (MAPS[want]) d.map = want;
    return d;
  }
  let design = loadDesign();
  let who = 0;

  // -------------------------------------------------------------- photos ---
  // Photos never leave the device: they live in IndexedDB, not in design links.
  const photos = new Map(); // "india/KA" → { blob, img, zoom, x, y }
  const photoDB = new Promise((ok) => {
    try {
      const q = indexedDB.open('hejje-poster', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('photos');
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ok(null);
    } catch (e) { ok(null); } // private mode: photos last for this visit only
  });
  async function photoTx(mode, fn) {
    const db = await photoDB;
    if (!db) return null;
    return new Promise((ok) => {
      const tx = db.transaction('photos', mode), req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = tx.onabort = () => ok(null);
    });
  }
  const dbKey = (key) => `${design.id}/${key}`;
  function savePhoto(key) {
    const p = photos.get(key), k = dbKey(key);
    return photoTx('readwrite', (st) => (p ? st.put({ blob: p.blob, zoom: p.zoom, x: p.x, y: p.y }, k) : st.delete(k)));
  }
  async function loadPhotos() {
    photos.clear();
    const id = design.id, range = IDBKeyRange.bound(`${id}/`, `${id}/~`);
    const [keys, vals] = await Promise.all([photoTx('readonly', (st) => st.getAllKeys(range)), photoTx('readonly', (st) => st.getAll(range))]);
    for (let i = 0; keys && vals && i < keys.length; i++) {
      try {
        const img = await createImageBitmap(vals[i].blob);
        if (design.id !== id) return; // another design was opened meanwhile
        const key = keys[i].slice(id.length + 1);
        if (!photos.has(key)) photos.set(key, { ...vals[i], img }); // keep one added while loading
      } catch (e) { /* unreadable photo: leave the place in its colour */ }
    }
  }
  async function importPhoto(file) {
    const src = await createImageBitmap(file); // applies the camera's rotation
    const k = Math.min(1, 2400 / Math.max(src.width, src.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    src.close();
    const blob = await toBlob(cv, 'image/jpeg', 0.92);
    return { blob, img: await createImageBitmap(blob), zoom: 1, x: 0, y: 0 };
  }
  // A place's main landmass (France without French Guiana) frames its photo.
  const frames = new Map();
  function frameOf(r) {
    if (!frames.has(r)) {
      let best = null;
      for (const ring of r.d.split('M').slice(1)) {
        const n = ring.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
        let x = n[0], y = n[1], x0 = x, x1 = x, y0 = y, y1 = y, area = 0;
        for (let i = 2; i + 1 < n.length; i += 2) {
          const nx = x + n[i], ny = y + n[i + 1];
          area += x * ny - nx * y; x = nx; y = ny;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        area = Math.abs(area + x * n[1] - n[0] * y);
        if (!best || area > best.area) best = { area, x: x0, y: y0, w: x1 - x0, h: y1 - y0, d: `M${ring}` };
      }
      best.path = new Path2D(best.d);
      frames.set(r, best);
    }
    return frames.get(r);
  }
  function drawPhoto(ctx, r, path, p) {
    const f = frameOf(r), k = Math.max(f.w / p.img.width, f.h / p.img.height) * p.zoom;
    const w = p.img.width * k, h = p.img.height * k;
    ctx.save();
    ctx.clip(f.path); ctx.clip(path, 'evenodd');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(p.img, f.x + (f.w - w) / 2 - (p.x * (w - f.w)) / 2, f.y + (f.h - h) / 2 - (p.y * (h - f.h)) / 2, w, h);
    ctx.restore();
  }

  function sheetOf(d) {
    const s = SIZES.find((x) => x.id === d.size);
    return MAPS[d.map].landscape ? { w: s.h, h: s.w } : { w: s.w, h: s.h };
  }
  function defaultTitle(d) {
    const names = d.names.map((n) => n.trim()).filter(Boolean);
    if (d.couple && names.length === 2) return names.join(' & ');
    return d.couple ? MAPS[d.map].title.replace('My', 'Our') : MAPS[d.map].title;
  }

  // ------------------------------------------------------------- drawing ---
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
  const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Lettering on a coloured place: sheet or text colour if legible, else the theme's strongest ink.
  const readable = (ink, t) => {
    const best = (list) => list.reduce((a, b) => (contrast(ink, b) > contrast(ink, a) ? b : a));
    const first = best([t.bg, t.text]);
    return contrast(ink, first) >= 4.5 ? first : best([first, ...t.inks]);
  };

  const FOOT = new Path2D('M10 9C14.5 9 16 13 15.6 17C15.2 21 13.6 22.5 13.4 25C13.2 27.5 11.8 28.5 10 28.5C7.6 28.5 6.6 26.8 6.8 24.5C7 22 5.4 20 5.4 16.5C5.4 12 7 9 10 9Z');
  [[13.8, 5.4, 2.1], [10.4, 4.1, 1.6], [7.6, 4.7, 1.35], [5.4, 6.4, 1.15], [3.9, 8.7, 0.95]].forEach(([x, y, r]) => { FOOT.moveTo(x + r, y); FOOT.arc(x, y, r, 0, Math.PI * 2); });
  const PIN = new Path2D('M32 3.5c-11.6 0-21 8.9-21 20.6C11 39.5 32 61 32 61s21-21.5 21-36.9C53 12.4 43.6 3.5 32 3.5z');

  // One footprint centred on (x, y), `len` mm long, turned by `rot`.
  function foot(ctx, x, y, len, rot, mirror) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    const s = len / 26;
    ctx.scale(mirror ? -s : s, s); ctx.translate(-9.8, -15.8);
    ctx.fill(FOOT);
    ctx.restore();
  }

  // Break text into at most `max` lines at the largest size that fits.
  function fitText(ctx, text, font, width, size, max, min) {
    const words = text.trim().split(/\s+/);
    for (let fs = size; ; fs *= 0.95) {
      ctx.font = font(fs);
      const lines = [''];
      for (const w of words) {
        const cur = lines[lines.length - 1], next = cur ? `${cur} ${w}` : w;
        if (!cur || ctx.measureText(next).width <= width) lines[lines.length - 1] = next;
        else lines.push(w);
      }
      const ok = lines.length <= max && lines.every((l) => ctx.measureText(l).width <= width);
      if (ok || fs < min) return { fs, lines };
    }
  }

  // Largest lettering whose whole box stays inside the place's own outline.
  function labelSize(ctx, path, name, r, s, max, min) {
    for (let fs = max; fs >= min; fs *= 0.94) {
      ctx.font = `650 ${fs}px ${SANS}`;
      const hw = (ctx.measureText(name).width / 2 + fs * 0.25) / s, hh = (fs * 0.5) / s;
      let inside = true;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = -4; inside && i <= 4; i++) {
        for (const j of [-1, 0, 1]) if (!ctx.isPointInPath(path, r.lx + (hw * i) / 4, r.ly + hh * j, 'evenodd')) { inside = false; break; }
      }
      ctx.restore();
      if (inside) return fs;
    }
    return 0;
  }

  const memoFont = (fs) => `italic 400 ${fs * 1.04}px ${SERIF}`;

  // Lay out "South  Karnataka, Kerala, …" rows, shrinking until they fit the space.
  function layoutList(ctx, rows, width, height, u, dots) {
    for (let fs = 3.7 * u; ; fs *= 0.96) {
      const lead = fs * 1.5, gap = fs * 0.55, items = [];
      ctx.font = `700 ${fs}px ${SANS}`;
      const col = Math.max(...rows.map((r) => ctx.measureText(r.name).width), 0) + fs * 1.5;
      const dotW = dots ? fs * 0.95 : 0;
      let y = fs;
      for (const row of rows) {
        items.push({ label: row.name, x: 0, y, ink: row.ink });
        let x = col;
        row.places.forEach((p, i) => {
          const memo = p.memo.trim() ? p.memo.trim().split(/\s+/) : [];
          const words = [p.name, ...memo];
          if (i < row.places.length - 1) words[words.length - 1] += ',';
          words.forEach((t, j) => {
            ctx.font = j ? memoFont(fs) : `500 ${fs}px ${SANS}`;
            const pad = j ? 0 : dotW, w = pad + ctx.measureText(t).width;
            if (x > col && x + w > width) { x = col; y += lead; }
            items.push({ text: t, x: x + pad, y, dot: dots && !j ? p.ink : null, memo: j > 0 });
            x += w + fs * (j < words.length - 1 ? 0.27 : dots ? 0.6 : 0.4);
          });
        });
        y += lead + gap;
      }
      const used = y - lead - gap + fs * 0.3;
      if (used <= height || fs < 1.2 * u) return { fs, dotW, items };
    }
  }

  // Draws the sheet with the trim corner at the origin; ctx is scaled to mm.
  // Returns the map transform so taps on the preview can be matched to places.
  function drawPoster(ctx, d, bleed) {
    const m = MAPS[d.map], t = THEMES.find((x) => x.id === d.theme);
    const sheet = sheetOf(d), W = sheet.w * K, H = sheet.h * K;
    bleed *= K;
    const u = Math.min(W, H) / 297; // everything scales from an A3 sheet
    const M = 17 * u;
    const footH = (m.landscape ? 64 : 98) * u;
    const A = new Set(d.places[0][d.map]), B = new Set(d.couple ? d.places[1][d.map] : []);
    const visited = m.regions.filter((r) => A.has(r.id) || B.has(r.id));
    const inkOf = (r) => (d.couple
      ? t.pair[A.has(r.id) && B.has(r.id) ? 2 : A.has(r.id) ? 0 : 1]
      : t.inks[m.groups.indexOf(r[m.groupKey]) % t.inks.length]);

    ctx.save();
    ctx.scale(1 / K, 1 / K);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = t.bg;
    ctx.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);

    // ---- map ----
    const trailY = H - footH;
    const bx = m.box, availW = W - 2 * M, availH = trailY - M - 9 * u;
    const s = Math.min(availW / (bx[2] - bx[0]), availH / (bx[3] - bx[1]));
    const ox = (W - (bx[2] - bx[0]) * s) / 2 - bx[0] * s;
    const oy = M + (availH - (bx[3] - bx[1]) * s) / 2 - bx[1] * s;
    const mm = 1 / s; // one millimetre in map units

    ctx.save();
    ctx.beginPath(); ctx.rect(-bleed, -bleed, W + bleed * 2, trailY - 6 * u + bleed); ctx.clip();
    ctx.translate(ox, oy); ctx.scale(s, s);
    if (m.sphere) {
      ctx.save(); ctx.clip(m.sphere);
      ctx.strokeStyle = mix(t.bg, t.water, 0.4); ctx.lineWidth = 0.15 * u * mm; ctx.stroke(m.graticule);
    }
    // Engraver's water lines: contours that follow the coast and fade out to sea.
    m.coast.slice().reverse().forEach((off, i, all) => {
      const lw = 0.22 * u;
      ctx.strokeStyle = mix(t.bg, t.water, (i + 1) / all.length);
      ctx.lineWidth = (2 * off * u + lw) * mm; ctx.stroke(m.allLand);
      ctx.strokeStyle = t.bg;
      ctx.lineWidth = (2 * off * u - lw) * mm; ctx.stroke(m.allLand);
    });
    if (m.sphere) {
      ctx.restore();
      ctx.strokeStyle = t.water; ctx.lineWidth = 0.3 * u * mm; ctx.stroke(m.sphere);
    }
    ctx.fillStyle = m.landscape ? t.land : t.ctx;
    m.ctxPaths.forEach((p) => ctx.fill(p));
    if (!m.landscape) {
      // Neighbours sink into the sheet above the lettering instead of being cut off.
      const y1 = (trailY - 7.5 * u - oy) / s, y0 = y1 - 34 * u * mm, fade = ctx.createLinearGradient(0, y0, 0, y1);
      const [cr, cg, cb] = rgb(t.bg);
      fade.addColorStop(0, `rgba(${cr},${cg},${cb},0)`); fade.addColorStop(1, t.bg);
      ctx.fillStyle = fade; ctx.fillRect(-1000, y0, 3000, y1 - y0 + 9 * u * mm);
      ctx.strokeStyle = t.bg; ctx.lineWidth = 1.6 * u * mm; ctx.stroke(m.ownLand);
    }
    const vis = new Set(visited.map((r) => r.id));
    const photoOf = (r) => !r.tiny && photos.get(`${d.map}/${r.id}`);
    ctx.strokeStyle = t.bg; ctx.lineWidth = (m.landscape ? 0.16 : 0.32) * u * mm;
    for (const r of m.regions) {
      const p = m.paths.get(r.id);
      if (!p) continue;
      ctx.fillStyle = vis.has(r.id) ? inkOf(r) : t.land;
      ctx.fill(p, 'evenodd');
      if (vis.has(r.id) && photoOf(r)) drawPhoto(ctx, r, p, photoOf(r));
      ctx.stroke(p);
    }
    ctx.restore();

    // Map lettering and markers, in sheet units so they stay the same size.
    ctx.textBaseline = 'middle';
    const at = (r) => [ox + r.lx * s, oy + r.ly * s];
    for (const r of visited) {
      const [x, y] = at(r);
      if (r.tiny) {
        ctx.beginPath(); ctx.arc(x, y, (m.landscape ? 0.85 : 1.25) * u, 0, Math.PI * 2);
        ctx.fillStyle = inkOf(r); ctx.fill();
        ctx.strokeStyle = t.bg; ctx.lineWidth = 0.3 * u; ctx.stroke();
      }
      const name = r.short || r.name;
      if (r.la) {
        if (r.z > 1) continue; // crowded corners: the list below names them
        ctx.font = `600 ${2.7 * u}px ${SANS}`; ctx.fillStyle = t.text;
        ctx.textAlign = r.la === 'start' ? 'left' : 'right';
        ctx.fillText(name, x + r.ldx * 0.3 * u, y);
        continue;
      }
      if (r.tiny) continue;
      const size = labelSize(ctx, m.paths.get(r.id), name, r, s, 3.5 * u, 1.45 * u);
      if (!size) continue; // no room on the map: the list below names it
      ctx.font = `650 ${size}px ${SANS}`; ctx.fillStyle = readable(inkOf(r), t);
      ctx.textAlign = 'center';
      if (photoOf(r)) { // white with a dark edge reads on any picture
        ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = size * 0.22; ctx.strokeText(name, x, y);
        ctx.fillStyle = '#fff';
      }
      ctx.fillText(name, x, y);
    }
    const home = m.byId.get(d.home[d.map]);
    if (home) {
      const [x, y] = at(home), ph = (m.landscape ? 7 : 11) * u, k = ph / 57.5;
      ctx.save();
      ctx.translate(x, y - (home.tiny ? 0 : 2.4 * u)); ctx.scale(k, k); ctx.translate(-32, -61);
      ctx.fillStyle = t.text; ctx.strokeStyle = t.bg; ctx.lineWidth = 4; ctx.stroke(PIN); ctx.fill(PIN);
      ctx.fillStyle = t.bg; foot(ctx, 32, 24, 25, -0.24, false);
      ctx.restore();
    }
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

    // ---- trail: one footstep per place there is to see, inked once you've been ----
    const count = visited.filter(m.counted).length;
    const stride = availW / m.total, len = Math.min(stride * 1.55, 6.4 * u);
    for (let i = 0; i < m.total; i++) {
      ctx.fillStyle = i < count ? t.text : mix(t.bg, t.water, 0.75);
      foot(ctx, M + stride * (i + 0.5), trailY + (i % 2 ? 1 : -1) * len * 0.27, len, Math.PI / 2 + (i % 2 ? 0.1 : -0.1), i % 2 === 0);
    }

    // ---- lettering ----
    const top = trailY + 11 * u, bottom = H - M;
    const leftW = availW * (m.landscape ? 0.36 : 0.43), rightX = M + leftW + 13 * u, rightW = W - M - rightX;
    // Facts, set upwards from the bottom margin.
    const facts = [];
    if (d.couple) {
      const nm = (i) => d.names[i].trim() || ['Person 1', 'Person 2'][i];
      facts.push({ legend: [[t.pair[0], nm(0)], [t.pair[1], nm(1)], [t.pair[2], 'Together']] });
    }
    facts.push({ text: `${count} of ${m.total} ${m.unit}`, bold: true });
    const extra = visited.length - count;
    if (extra) facts.push({ text: `and ${extra} ${extra === 1 ? 'territory' : 'territories'}` });
    if (d.years.trim()) facts.push({ text: d.years.trim() });
    if (home) facts.push({ text: `Home is ${home.name}` });
    const ff = (m.landscape ? 3.1 : 3.7) * u;
    const roof = bottom - (facts.length - 1) * ff * 1.5 - ff * (d.couple ? 2 : 1.6); // the title and dedication stay above this
    const noteText = d.note.trim();
    let title, note, tall, max = (m.landscape ? 17 : 21) * u;
    do {
      title = fitText(ctx, d.title.trim() || defaultTitle(d), (f) => `500 ${f}px ${SERIF}`, leftW, max, 2, 4 * u);
      note = noteText && fitText(ctx, noteText, (f) => `italic 400 ${f}px ${SERIF}`, leftW, Math.min(5.4 * u, title.fs * 0.5), m.landscape ? 2 : 3, 2 * u);
      tall = title.fs * (0.74 + 1.02 * (title.lines.length - 1) + 0.22) + (note ? title.fs * 0.1 + note.fs * (1.25 + 1.3 * (note.lines.length - 1)) : 0);
      max = title.fs * 0.94;
    } while (top + tall > roof && max > 4 * u);
    let y = top + title.fs * 0.74;
    ctx.fillStyle = t.text; ctx.font = `500 ${title.fs}px ${SERIF}`;
    title.lines.forEach((l, i) => { if (i) y += title.fs * 1.02; ctx.fillText(l, M - title.fs * 0.04, y); });
    if (note) {
      y += title.fs * 0.3 + note.fs;
      ctx.font = `italic 400 ${note.fs}px ${SERIF}`; ctx.fillStyle = t.soft;
      note.lines.forEach((l, i) => { if (i) y += note.fs * 1.3; ctx.fillText(l, M, y); });
    }

    let fy = bottom - (facts.length - 1) * ff * 1.5 - (d.couple ? ff * 0.4 : 0);
    for (const f of facts) {
      if (f.legend) {
        let size = ff * 0.92;
        const wide = () => { ctx.font = `600 ${size}px ${SANS}`; return f.legend.reduce((a, [, n]) => a + ctx.measureText(n).width + size * 2.3, 0); };
        while (wide() > leftW && size > 1.4 * u) size *= 0.95;
        let x = M;
        for (const [ink, n] of f.legend) {
          ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x + size * 0.45, fy - size * 0.36, size * 0.45, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = t.text; ctx.fillText(n, x + size * 1.25, fy);
          x += ctx.measureText(n).width + size * 2.3;
        }
      } else {
        const one = fitText(ctx, f.text, (z) => `${f.bold ? 700 : 500} ${z}px ${SANS}`, leftW, ff, 1, 1.4 * u);
        ctx.font = `${f.bold ? 700 : 500} ${one.fs}px ${SANS}`;
        ctx.fillStyle = f.bold ? t.text : t.soft; ctx.fillText(f.text, M, fy);
      }
      fy += ff * (f.legend ? 1.9 : 1.5);
    }

    const rows = m.groups.map((g, i) => ({
      name: g, ink: d.couple ? null : t.inks[i % t.inks.length],
      places: visited.filter((r) => r[m.groupKey] === g).map((r) => ({ name: r.name, ink: inkOf(r), memo: d.memo[d.map][r.id] || '' })),
    })).filter((r) => r.places.length);
    const list = layoutList(ctx, rows, rightW, bottom - top, u, d.couple);
    for (const it of list.items) {
      if (it.label) {
        ctx.font = `700 ${list.fs}px ${SANS}`; ctx.fillStyle = t.text;
        ctx.fillText(it.label, rightX, top + it.y);
        if (it.ink) { ctx.fillStyle = it.ink; ctx.beginPath(); ctx.arc(rightX - list.fs * 0.95, top + it.y - list.fs * 0.35, list.fs * 0.42, 0, Math.PI * 2); ctx.fill(); }
      } else {
        if (it.dot) { ctx.fillStyle = it.dot; ctx.beginPath(); ctx.arc(rightX + it.x - list.dotW + list.fs * 0.32, top + it.y - list.fs * 0.35, list.fs * 0.32, 0, Math.PI * 2); ctx.fill(); }
        ctx.font = it.memo ? memoFont(list.fs) : `500 ${list.fs}px ${SANS}`; ctx.fillStyle = it.memo ? t.text : t.soft;
        ctx.fillText(it.text, rightX + it.x, top + it.y);
      }
    }

    ctx.font = `500 ${1.75 * u}px ${SANS}`; ctx.fillStyle = t.soft;
    ctx.fillText(m.credit, M, H - 8 * u);
    ctx.textAlign = 'right'; ctx.fillText('Hejje, a footstep in Kannada', W - M, H - 8 * u);
    ctx.restore();
    return { s: s / K, ox: ox / K, oy: oy / K, u: u / K };
  }

  function render(d, pxPerMm, bleed) {
    const { w, h } = sheetOf(d);
    const cv = document.createElement('canvas');
    cv.width = Math.round((w + bleed * 2) * pxPerMm); cv.height = Math.round((h + bleed * 2) * pxPerMm);
    const ctx = cv.getContext('2d', { alpha: false });
    ctx.scale(cv.width / (w + bleed * 2), cv.height / (h + bleed * 2)); ctx.translate(bleed, bleed);
    drawPoster(ctx, d, bleed);
    return cv;
  }

  // ------------------------------------------------------------- export ----
  const toBlob = (cv, type, q) => new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('This image is too large for the browser'))), type, q));
  // Browsers with small canvas limits hand back an empty (black) canvas without an error.
  // The bottom-left corner is bare sheet on every design (the top can be neighbouring land).
  function isBlank(cv, d) {
    const px = cv.getContext('2d').getImageData(2, cv.height - 3, 1, 1).data;
    return rgb(THEMES.find((t) => t.id === d.theme).bg).some((v, i) => Math.abs(v - px[i]) > 3);
  }
  function renderForPrint(d, bleed) {
    for (const dpi of [DPI, 200, 150]) {
      try {
        const cv = render(d, dpi / MM, bleed);
        if (!isBlank(cv, d)) return { cv, dpi };
      } catch (e) { /* too big for this device: try the next resolution */ }
    }
    throw new Error('Canvas unavailable');
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  // Record the print resolution (pHYs chunk) so the PNG opens at its real size.
  async function pngWithDpi(blob, dpi) {
    const chunk = new Uint8Array(21), dv = new DataView(chunk.buffer), ppm = Math.round(dpi / 0.0254);
    dv.setUint32(0, 9); chunk.set([112, 72, 89, 115], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
    let c = 0xffffffff;
    for (let i = 4; i < 17; i++) c = CRC[(c ^ chunk[i]) & 255] ^ (c >>> 8);
    dv.setUint32(17, (c ^ 0xffffffff) >>> 0);
    return new Blob([blob.slice(0, 33), chunk, blob.slice(33)], { type: 'image/png' }); // 33 = signature + IHDR
  }

  // A one-page PDF at the exact paper size, with trim and bleed boxes.
  function pdfOf(jpeg, cv, sheet, bleed) {
    const pt = (mm) => ((mm * 72) / MM).toFixed(3);
    const PW = pt(sheet.w + bleed * 2), PH = pt(sheet.h + bleed * 2);
    const trim = `[${pt(bleed)} ${pt(bleed)} ${pt(sheet.w + bleed)} ${pt(sheet.h + bleed)}]`;
    const draw = `q ${PW} 0 0 ${PH} 0 0 cm /P Do Q`;
    const parts = [], offs = []; let pos = 0;
    const add = (x) => { parts.push(x); pos += typeof x === 'string' ? x.length : x.size; };
    const obj = (n, ...body) => { offs[n] = pos; add(`${n} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
    add('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /BleedBox [0 0 ${PW} ${PH}] /TrimBox ${trim} /Resources << /XObject << /P 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`, jpeg, '\nendstream');
    obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    const xref = pos;
    add(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  // claude.ai artifact runtime: lets a hosted page hand the viewer a file to save.
  const downloadsCap = window.claude && typeof window.claude.use === 'function'
    ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
  async function saveFile(blob, name) {
    const downloads = await downloadsCap;
    if (downloads) { await downloads.save({ filename: name, data: blob }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  const status = (msg) => { $('#status').textContent = msg; };
  async function exportPoster(kind) {
    const btns = [$('#pdfBtn'), $('#pngBtn')];
    btns.forEach((b) => { b.disabled = true; });
    status('Drawing your poster at print size…');
    await new Promise((r) => setTimeout(r, 40)); // let the message paint first
    try {
      await Promise.all([fontsReady, opening]); // never print before the saved photos are in
      const d = cleanDesign(design), bleed = d.bleed ? BLEED : 0, sheet = sheetOf(d);
      const { cv, dpi } = renderForPrint(d, bleed);
      const blob = kind === 'pdf'
        ? pdfOf(await toBlob(cv, 'image/jpeg', 0.96), cv, sheet, bleed)
        : await pngWithDpi(await toBlob(cv, 'image/png'), dpi);
      const dims = `${cv.width} × ${cv.height} px, ${dpi} dpi`;
      cv.width = cv.height = 0; // hand the memory back straight away
      await saveFile(blob, `hejje-poster-${d.map}-${d.theme}-${d.size}.${kind}`);
      status(`Saved: ${dims}.${dpi < DPI ? ' This device can’t draw the full 300 dpi at this size. Use a computer for the sharpest print.' : ''}`);
    } catch (e) {
      if (e && e.code === 'declined') status('');
      else { console.error(e); status('The file could not be created here. Try a smaller size, or use a computer.'); }
    } finally {
      btns.forEach((b) => { b.disabled = false; });
    }
  }

  // ------------------------------------------------------------ preview ----
  const preview = $('#preview');
  const fontsReady = document.fonts ? Promise.all([
    `500 20px ${SERIF}`, `italic 400 20px ${SERIF}`, `500 20px ${SANS}`, `700 20px ${SANS}`,
  ].map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve();
  let opening = Promise.resolve();
  let place = null, queued = false;
  function paint() {
    queued = false;
    const { w, h } = sheetOf(design);
    preview.style.setProperty('--ratio', w / h);
    const cssW = preview.getBoundingClientRect().width;
    if (!cssW) return;
    const px = Math.round(cssW * Math.min(window.devicePixelRatio || 1, 2));
    preview.width = px; preview.height = Math.round((px * h) / w);
    const ctx = preview.getContext('2d');
    ctx.scale(px / w, preview.height / h);
    place = drawPoster(ctx, design, 0);
    const n = new Set([...design.places[0][design.map], ...(design.couple ? design.places[1][design.map] : [])]).size;
    preview.setAttribute('aria-label', `Poster preview: ${design.title.trim() || defaultTitle(design)}, ${n} places`);
  }
  function update() {
    if (!queued) { queued = true; requestAnimationFrame(paint); }
    try { localStorage.setItem(STORE, JSON.stringify(design)); } catch (e) { /* private mode: keep going */ }
  }

  preview.addEventListener('click', (e) => {
    if (!place) return;
    const box = preview.getBoundingClientRect(), k = sheetOf(design).w / box.width;
    const x = ((e.clientX - box.left) * k - place.ox) / place.s, y = ((e.clientY - box.top) * k - place.oy) / place.s;
    const m = MAPS[design.map], reach = (3 * place.u) / place.s;
    let hit = m.regions.filter((r) => r.tiny).map((r) => [Math.hypot(r.lx - x, r.ly - y), r]).filter(([q]) => q < reach).sort((a, b) => a[0] - b[0])[0];
    // A big country's shape wins over a nearby dot unless the tap is right on the dot.
    const ctx = preview.getContext('2d');
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const shape = m.regions.find((r) => m.paths.has(r.id) && ctx.isPointInPath(m.paths.get(r.id), x, y, 'evenodd'));
    ctx.restore();
    const r = hit && (!shape || hit[0] < reach / 2) ? hit[1] : shape;
    if (r) toggle(r.id);
  });

  // ----------------------------------------------------------- controls ----
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function toggle(id) {
    const list = design.places[who][design.map], i = list.indexOf(id);
    if (i < 0) list.push(id); else list.splice(i, 1);
    const box = document.querySelector(`#places input[value="${id}"]`);
    if (box) box.checked = i < 0;
    placeCount(); update();
  }
  function placeCount() { renderMemories(); $('#placeCount').textContent = `${design.places[who][design.map].length} picked`; }
  function renderPlaces() {
    const m = MAPS[design.map], on = new Set(design.places[who][design.map]);
    $('#places').innerHTML = m.groups.map((g) => `<fieldset><legend>${esc(g)}</legend>${m.regions.filter((r) => r[m.groupKey] === g)
      .map((r) => `<label data-k="${esc(norm([r.name, ...(r.aliases || [])].join(' ')))}"><input type="checkbox" value="${r.id}"${on.has(r.id) ? ' checked' : ''}>${esc(r.name)}</label>`).join('')}</fieldset>`).join('');
    filterPlaces(); placeCount();
  }
  function filterPlaces() {
    const q = norm($('#placeSearch').value.trim());
    let any = false;
    document.querySelectorAll('#places fieldset').forEach((f) => {
      let n = 0;
      f.querySelectorAll('label').forEach((l) => { l.hidden = !!q && !l.dataset.k.includes(q); if (!l.hidden) n++; });
      f.hidden = !n; any = any || n > 0;
    });
    $('#noPlaces').hidden = any;
  }

  // Memories: a note and a photo for one picked place at a time.
  const pickedIds = () => new Set([...design.places[0][design.map], ...(design.couple ? design.places[1][design.map] : [])]);
  const memKey = () => `${design.map}/${$('#memPlace').value}`;
  function renderMemories() {
    const m = MAPS[design.map], on = pickedIds(), sel = $('#memPlace'), keep = sel.value;
    const list = m.regions.filter((r) => on.has(r.id));
    sel.innerHTML = list.map((r) => {
      const has = [photos.has(`${design.map}/${r.id}`) && 'photo', design.memo[design.map][r.id] && 'note'].filter(Boolean).join(', ');
      return `<option value="${r.id}">${esc(r.name)}${has ? ` (${has})` : ''}</option>`;
    }).join('');
    if (on.has(keep)) sel.value = keep;
    $('#memBox').hidden = !list.length; $('#memNone').hidden = !!list.length;
    if (list.length) showMemory();
  }
  function showMemory() {
    const r = MAPS[design.map].byId.get($('#memPlace').value), p = photos.get(memKey());
    $('#memNote').value = design.memo[design.map][r.id] || '';
    $('#photoPick').hidden = !!r.tiny; $('#photoTiny').hidden = !r.tiny;
    $('#photoLabel').textContent = p ? 'Change photo' : 'Add a photo';
    $('#photoAdjust').hidden = !p || !!r.tiny;
    if (p) { $('#photoZoom').value = p.zoom; $('#photoX').value = p.x; $('#photoY').value = p.y; }
    $('#photoMsg').textContent = '';
  }
  $('#memPlace').addEventListener('change', showMemory);
  $('#memNote').addEventListener('change', renderMemories);
  $('#photoFile').addEventListener('change', async (e) => {
    const file = e.target.files[0], key = memKey(), id = design.id;
    e.target.value = '';
    if (!file) return;
    $('#photoMsg').textContent = 'Adding your photo…';
    try {
      const p = await importPhoto(file);
      if (design.id !== id) return;
      photos.set(key, p); renderMemories(); update();
      if (await savePhoto(key) === null) $('#photoMsg').textContent = 'Added, but this browser can’t keep it after you close the page. Download your poster before leaving.';
    } catch (err) { $('#photoMsg').textContent = 'That photo couldn’t be opened. Try a JPG or PNG.'; }
  });
  for (const [id, prop] of [['photoZoom', 'zoom'], ['photoX', 'x'], ['photoY', 'y']]) {
    $(`#${id}`).addEventListener('input', (e) => { const p = photos.get(memKey()); if (p) { p[prop] = Number(e.target.value); update(); } });
    $(`#${id}`).addEventListener('change', () => savePhoto(memKey()));
  }
  $('#photoRemove').addEventListener('click', () => { const k = memKey(); photos.delete(k); savePhoto(k); renderMemories(); update(); });

  const radios = (box, name, items, current) => {
    $(box).innerHTML = items.map((it) => `<label class="opt"><input type="radio" name="${name}" value="${it.id}"${it.id === current ? ' checked' : ''}><span>${it.html || esc(it.name)}</span></label>`).join('');
  };
  function syncControls() {
    const m = MAPS[design.map];
    radios('#mapOpts', 'map', [{ id: 'india', name: 'India' }, { id: 'world', name: 'World' }], design.map);
    radios('#themeOpts', 'theme', THEMES.map((t) => ({
      id: t.id, html: `<i class="sw" style="background:${t.bg}">${t.inks.slice(0, 3).map((c) => `<b style="background:${c}"></b>`).join('')}</i>${esc(t.name)}`,
    })), design.theme);
    radios('#sizeOpts', 'size', SIZES, design.size);
    for (const k of ['title', 'note', 'years']) $(`#${k}`).value = design[k];
    $('#title').placeholder = defaultTitle(design);
    $('#couple').checked = design.couple; $('#coupleBox').hidden = !design.couple;
    $('#nameA').value = design.names[0]; $('#nameB').value = design.names[1];
    if (!design.couple) who = 0;
    $('#whoOpts').hidden = !design.couple;
    radios('#whoOpts', 'who', [{ id: 0, name: `${design.names[0].trim() || 'Person 1'}’s places` }, { id: 1, name: `${design.names[1].trim() || 'Person 2'}’s places` }], who);
    $('#home').innerHTML = '<option value="">No home marker</option>' + m.regions.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
    $('#home').value = design.home[design.map];
    $('#bleed').checked = design.bleed;
    renderPlaces();
  }

  $('#controls').addEventListener('change', (e) => {
    const el = e.target;
    if (el.closest('#places')) { toggle(el.value); return; }
    if (el.name === 'map' || el.name === 'theme' || el.name === 'size') design[el.name] = el.value;
    else if (el.name === 'who') who = Number(el.value);
    else if (el.id === 'couple') design.couple = el.checked;
    else if (el.id === 'bleed') design.bleed = el.checked;
    else if (el.id === 'home') design.home[design.map] = el.value;
    else return;
    if (el.name === 'map' || el.name === 'who' || el.id === 'couple') {
      const sel = el.name ? `input[name="${el.name}"]:checked` : `#${el.id}`;
      syncControls();
      $(sel).focus(); // the group was rebuilt: keep keyboard focus where it was
    }
    status(''); update();
  });
  $('#controls').addEventListener('input', (e) => {
    const id = e.target.id;
    if (id === 'placeSearch') { filterPlaces(); return; }
    if (id === 'memNote') {
      const v = $('#memPlace').value;
      if (e.target.value.trim()) design.memo[design.map][v] = e.target.value; else delete design.memo[design.map][v];
    } else if (id === 'title' || id === 'note' || id === 'years') design[id] = e.target.value;
    else if (id === 'nameA' || id === 'nameB') {
      const i = id === 'nameA' ? 0 : 1;
      design.names[i] = e.target.value;
      $('#title').placeholder = defaultTitle(design);
      document.querySelectorAll('#whoOpts span')[i].textContent = `${e.target.value.trim() || ['Person 1', 'Person 2'][i]}’s places`;
    } else return;
    update();
  });
  $('#controls').addEventListener('submit', (e) => e.preventDefault());
  $('#importBtn').addEventListener('click', () => {
    const got = parseMapHash($('#importLink').value);
    if (!got) { $('#importMsg').textContent = 'That isn’t a Hejje map link. It should end in something like #s-KAKL-FRA.'; return; }
    design.places[who] = got; $('#importLink').value = '';
    $('#importMsg').textContent = `Loaded ${got.india.length} in India and ${got.world.length} in the world.`;
    renderPlaces(); update();
  });
  $('#clearPlaces').addEventListener('click', () => { design.places[who][design.map] = []; renderPlaces(); update(); });
  $('#pdfBtn').addEventListener('click', () => exportPoster('pdf'));
  $('#pngBtn').addEventListener('click', () => exportPoster('png'));
  $('#linkBtn').addEventListener('click', async () => {
    const url = `${location.href.split(/[?#]/)[0]}#d-${encodeDesign(design)}`;
    try { await navigator.clipboard.writeText(url); status(`Design link copied. It brings back this poster, names and notes included.${photos.size ? ' Photos stay on this device, so they aren’t in the link.' : ''}`); }
    catch (e) { location.replace(url); status(`Copy the link from the address bar. It brings back this poster, names and notes included.${photos.size ? ' Photos stay on this device, so they aren’t in the link.' : ''}`); }
  });
  window.addEventListener('hashchange', () => {
    const d = decodeDesign(location.hash);
    if (d && JSON.stringify(d) !== JSON.stringify(design)) { design = d; who = 0; opening = openDesign(); }
  });

  async function openDesign() {
    photos.clear(); syncControls(); update();
    try { await loadPhotos(); } catch (e) { /* no photo storage here */ }
    if (photos.size) { renderMemories(); update(); }
  }
  opening = openDesign();
  // Applied once: drop it from the address so a reload keeps later edits.
  if (location.hash || location.search) { try { history.replaceState(null, '', location.pathname); } catch (e) { /* embedded or file:// */ } }
  fontsReady.then(update);
  if (window.ResizeObserver) new ResizeObserver(() => { if (!queued) { queued = true; requestAnimationFrame(paint); } }).observe($('#sheet'));
})();
