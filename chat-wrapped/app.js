/* Chat Wrapped: screens, file reading and the story cards.
 * Everything happens on this device; there are no network requests. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const W = 1080, H = 1920;
  const FONT = 'Jakarta, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const PALETTES = [
    ['#ff7a59', '#7c3aed'], ['#06b6d4', '#4338ca'], ['#f43f5e', '#7c2d12'], ['#22c55e', '#0f766e'],
    ['#f59e0b', '#be185d'], ['#8b5cf6', '#0e7490'], ['#ec4899', '#4c1d95'], ['#14b8a6', '#1e3a8a'],
    ['#fb923c', '#9d174d'], ['#6366f1', '#111827'],
  ];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let parsed = null, stats = null, cards = [], index = 0;

  /* ---------- reading the file ---------- */

  async function readFile(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    if (buf[0] === 0x50 && buf[1] === 0x4b) return unzipChat(buf);
    return new TextDecoder('utf-8').decode(buf);
  }

  // Minimal ZIP reader: finds the chat .txt inside an iPhone/Android export.
  async function unzipChat(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('That zip file looks damaged.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const entries = [];
    for (let i = 0; i < count && dv.getUint32(p, true) === 0x02014b50; i++) {
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nlen));
      entries.push({ name, method, csize, local });
      p += 46 + nlen + xlen + clen;
    }
    const txt = entries.filter((e) => /\.txt$/i.test(e.name) && !/(^|\/)__MACOSX\//.test(e.name));
    const entry = txt.find((e) => /_chat\.txt$|WhatsApp Chat/i.test(e.name)) || txt[0];
    if (!entry) throw new Error('No chat .txt file found inside that zip.');
    const l = entry.local;
    const start = l + 30 + dv.getUint16(l + 26, true) + dv.getUint16(l + 28, true);
    const data = buf.subarray(start, start + entry.csize);
    if (entry.method === 0) return new TextDecoder().decode(data);
    if (entry.method !== 8 || typeof DecompressionStream === 'undefined') {
      throw new Error('This browser can’t open that zip. Unzip it and choose the .txt file instead.');
    }
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text();
  }

  function showError(msg) { const e = $('error'); e.textContent = msg; e.hidden = !msg; }

  async function load(getText) {
    showError('');
    try {
      const text = await getText();
      parsed = ChatWrapped.parse(text);
      if (!parsed || parsed.messages.length < 5) {
        showError('Couldn’t find WhatsApp messages in that file. Export the chat “Without media” and choose the .txt (or .zip) file.');
        return;
      }
      const years = [...new Set(parsed.messages.map((m) => m.date.getFullYear()))].sort((a, b) => b - a);
      const sel = $('year');
      sel.innerHTML = '';
      sel.add(new Option('All time', ''));
      for (const y of years) sel.add(new Option(String(y), String(y)));
      build(null);
      $('home').hidden = true; $('result').hidden = false;
      window.scrollTo(0, 0);
    } catch (err) {
      showError(err.message || 'Something went wrong reading that file.');
    }
  }

  function build(year) {
    stats = ChatWrapped.analyze(parsed, year ? { year } : {});
    if (!stats) return;
    stats.label = year ? String(year) : 'All time';
    cards = makeCards(stats);
    index = 0;
    renderDots();
    show(0);
  }

  /* ---------- drawing helpers ---------- */

  function bg(ctx, i) {
    const [a, b] = PALETTES[i % PALETTES.length];
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // soft circles for depth
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(W * 0.9, H * 0.12, 260, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.05, H * 0.85, 340, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, W, H);
  }

  function text(ctx, str, x, y, size, opts) {
    opts = opts || {};
    ctx.font = (opts.weight || 700) + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = opts.color || '#fff';
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = 'alphabetic';
    if (opts.maxWidth) {
      let s = size;
      while (s > 20 && ctx.measureText(str).width > opts.maxWidth) { s -= 4; ctx.font = (opts.weight || 700) + ' ' + s + 'px ' + FONT; }
    }
    ctx.fillText(str, x, y);
  }

  function wrap(ctx, str, x, y, size, maxWidth, lineH, opts) {
    opts = opts || {};
    ctx.font = (opts.weight || 600) + ' ' + size + 'px ' + FONT;
    const words = str.split(/\s+/); let line = '', lines = 0;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        text(ctx, line, x, y + lines * lineH, size, opts); line = w; lines++;
        if (opts.maxLines && lines >= opts.maxLines) return lines;
      } else line = test;
    }
    if (line) { text(ctx, line, x, y + lines * lineH, size, opts); lines++; }
    return lines;
  }

  function header(ctx, kicker, title) {
    text(ctx, kicker.toUpperCase(), 90, 220, 38, { weight: 700, color: 'rgba(255,255,255,0.8)' });
    return wrap(ctx, title, 90, 320, 84, W - 180, 96, { weight: 800 });
  }

  function footer(ctx) {
    text(ctx, 'chat wrapped', 90, H - 90, 34, { weight: 800, color: 'rgba(255,255,255,0.85)' });
    text(ctx, stats.label, W - 90, H - 90, 34, { weight: 600, color: 'rgba(255,255,255,0.7)', align: 'right' });
  }

  function roundRect(ctx, x, y, w, h, r, fill) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  }

  const fmt = (n) => Math.round(n).toLocaleString('en-IN');
  const fmtDate = (d) => d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  const hourLabel = (h) => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
  const first = (name) => name.split(' ')[0];
  const PERSON_COLORS = ['#ffe066', '#7ee2b8', '#9ad0ff', '#ffb3c7', '#d6bcff', '#ffcf99'];

  /* ---------- the cards ---------- */

  function makeCards(s) {
    const list = [];
    const ppl = s.people;
    const duo = ppl.length === 2;

    list.push((ctx) => {
      text(ctx, s.label === 'All time' ? 'YOUR CHAT,' : s.label + ',', 90, 520, 70, { weight: 700, color: 'rgba(255,255,255,0.85)' });
      text(ctx, 'wrapped.', 90, 680, 190, { weight: 800 });
      const names = duo ? first(ppl[0].name) + ' & ' + first(ppl[1].name) : ppl.length + ' people, 1 group chat';
      text(ctx, names, 90, 900, 80, { weight: 800, maxWidth: W - 180 });
      text(ctx, fmtDate(s.first) + '  →  ' + fmtDate(s.last), 90, 990, 40, { weight: 600, color: 'rgba(255,255,255,0.85)' });
      wrap(ctx, 'Tap through to see who really runs this chat.', 90, 1400, 52, W - 180, 66, { weight: 600, color: 'rgba(255,255,255,0.9)' });
      footer(ctx);
    });

    list.push((ctx) => {
      header(ctx, 'By the numbers', 'You two never stop typing.'.replace('You two', duo ? 'You two' : 'This group'));
      text(ctx, fmt(s.total), 90, 820, 200, { weight: 800, maxWidth: W - 180 });
      text(ctx, 'messages', 90, 900, 56, { weight: 600 });
      const rows = [
        [fmt(s.perDay), 'messages a day, on average'],
        [fmt(s.totalWords), 'words, about ' + fmt(Math.max(1, s.totalWords / 250)) + ' book pages'],
        [fmt(s.activeDays), 'days you actually talked'],
        [fmt(s.media), 'photos, videos & stickers'],
      ];
      rows.forEach(([n, l], i) => {
        const y = 1100 + i * 170;
        roundRect(ctx, 90, y - 90, W - 180, 140, 28, 'rgba(255,255,255,0.14)');
        text(ctx, n, 130, y, 64, { weight: 800 });
        text(ctx, l, 430, y - 6, 36, { weight: 600, color: 'rgba(255,255,255,0.92)', maxWidth: W - 560 });
      });
      footer(ctx);
    });

    list.push((ctx) => {
      const lead = ppl[0];
      const share = Math.round((lead.messages / s.total) * 100);
      header(ctx, 'Who talks more', first(lead.name) + ' sends ' + share + '% of the messages.');
      const shown = ppl.slice(0, 6);
      const max = shown[0].messages;
      shown.forEach((p, i) => {
        const y = 700 + i * 170;
        text(ctx, p.name, 90, y, 46, { weight: 700, maxWidth: 600 });
        text(ctx, fmt(p.messages), W - 90, y, 46, { weight: 800, align: 'right' });
        roundRect(ctx, 90, y + 30, W - 180, 44, 22, 'rgba(255,255,255,0.18)');
        roundRect(ctx, 90, y + 30, Math.max(44, (W - 180) * (p.messages / max)), 44, 22, PERSON_COLORS[i]);
      });
      if (ppl.length > 6) text(ctx, '+ ' + (ppl.length - 6) + ' more', 90, 1740, 38, { weight: 600, color: 'rgba(255,255,255,0.8)' });
      footer(ctx);
    });

    list.push((ctx) => {
      const night = s.peakHour >= 22 || s.peakHour < 4;
      header(ctx, 'Prime time', night ? 'Certified night owls. 🦉' : 'Most active at ' + hourLabel(s.peakHour) + '.');
      const max = Math.max(...s.hours), bw = (W - 180) / 24, top = 760, h = 520;
      s.hours.forEach((v, hr) => {
        const bh = Math.max(8, (v / max) * h);
        roundRect(ctx, 90 + hr * bw + 4, top + h - bh, bw - 8, bh, 10, hr === s.peakHour ? '#ffe066' : 'rgba(255,255,255,0.45)');
      });
      ['12 AM', '6 AM', '12 PM', '6 PM'].forEach((l, i) => text(ctx, l, 90 + i * 6 * bw, top + h + 60, 32, { weight: 600, color: 'rgba(255,255,255,0.85)' }));
      wrap(ctx, 'Peak hour: ' + hourLabel(s.peakHour) + '. Busiest day of the week: ' + DAYS[s.peakWeekday] + '.', 90, 1500, 50, W - 180, 66, { weight: 700 });
      footer(ctx);
    });

    list.push((ctx) => {
      header(ctx, 'Your record', s.streak.days + ' days in a row.');
      wrap(ctx, 'Your longest streak of talking every single day: ' + fmtDate(s.streak.start) + ' to ' + fmtDate(s.streak.end) + '.', 90, 620, 46, W - 180, 62, { weight: 600, color: 'rgba(255,255,255,0.92)' });
      roundRect(ctx, 90, 900, W - 180, 520, 40, 'rgba(255,255,255,0.14)');
      text(ctx, 'BUSIEST DAY', 140, 990, 34, { weight: 700, color: 'rgba(255,255,255,0.8)' });
      text(ctx, fmtDate(s.busiest.date), 140, 1110, 84, { weight: 800, maxWidth: W - 280 });
      text(ctx, fmt(s.busiest.count) + ' messages', 140, 1230, 64, { weight: 700, color: '#ffe066' });
      text(ctx, 'Something big happened that day. 👀', 140, 1340, 40, { weight: 600, maxWidth: W - 280 });
      footer(ctx);
    });

    if (s.topEmojis.length) list.push((ctx) => {
      header(ctx, 'Top emojis', 'Your chat in emojis.');
      s.topEmojis.slice(0, 6).forEach(([e, n], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 90 + col * 460, y = 620 + row * 340;
        roundRect(ctx, x, y, 440, 300, 36, i === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.14)');
        text(ctx, e, x + 40, y + 170, 120, { weight: 400 });
        text(ctx, fmt(n) + '×', x + 400, y + 250, 48, { weight: 800, align: 'right' });
      });
      footer(ctx);
    });

    if (s.topWords.length >= 3) list.push((ctx) => {
      header(ctx, 'Most said', 'Words you can’t stop using.');
      s.topWords.slice(0, 8).forEach(([w, n], i) => {
        const y = 680 + i * 132;
        text(ctx, (i + 1) + '', 90, y, 48, { weight: 800, color: 'rgba(255,255,255,0.6)' });
        text(ctx, w, 180, y, i === 0 ? 72 : 56, { weight: 800, maxWidth: 600 });
        text(ctx, fmt(n), W - 90, y, 44, { weight: 700, align: 'right', color: 'rgba(255,255,255,0.9)' });
      });
      footer(ctx);
    });

    const repl = ppl.filter((p) => p.medianReply != null).slice(0, 5);
    if (repl.length >= 2) list.push((ctx) => {
      const fast = [...repl].sort((a, b) => a.medianReply - b.medianReply)[0];
      header(ctx, 'Reply speed', first(fast.name) + ' replies fastest. ⚡');
      repl.forEach((p, i) => {
        const y = 720 + i * 150;
        roundRect(ctx, 90, y - 90, W - 180, 124, 28, 'rgba(255,255,255,0.14)');
        text(ctx, p.name, 130, y, 46, { weight: 700, maxWidth: 520 });
        text(ctx, ChatWrapped.fmtDuration(p.medianReply), W - 130, y, 46, { weight: 800, align: 'right' });
      });
      const starter = [...ppl].sort((a, b) => b.starts - a.starts)[0];
      wrap(ctx, first(starter.name) + ' starts the conversation most often (' + fmt(starter.starts) + ' times).', 90, 1540, 46, W - 180, 60, { weight: 700 });
      text(ctx, 'Typical reply time, when the chat is active', 90, 1700, 32, { weight: 600, color: 'rgba(255,255,255,0.75)' });
      footer(ctx);
    });

    if (s.awards.length) list.push((ctx) => {
      header(ctx, duo ? 'The awards' : 'Group awards', 'And the trophies go to…');
      s.awards.slice(0, 6).forEach((a, i) => {
        const y = 660 + i * 172;
        roundRect(ctx, 90, y - 70, W - 180, 150, 28, 'rgba(255,255,255,0.14)');
        text(ctx, a.title, 130, y, 44, { weight: 800, maxWidth: 520 });
        text(ctx, a.desc, 130, y + 52, 30, { weight: 600, color: 'rgba(255,255,255,0.8)', maxWidth: 520 });
        text(ctx, first(a.name), W - 130, y + 20, 48, { weight: 800, align: 'right', color: '#ffe066', maxWidth: 330 });
      });
      footer(ctx);
    });

    list.push((ctx) => {
      text(ctx, 'THAT’S A WRAP', 90, 300, 40, { weight: 700, color: 'rgba(255,255,255,0.8)' });
      const names = duo ? first(ppl[0].name) + ' & ' + first(ppl[1].name) : 'Our group';
      text(ctx, names, 90, 420, 88, { weight: 800, maxWidth: W - 180 });
      const tiles = [
        [fmt(s.total), 'messages'], [fmt(s.streak.days) + ' days', 'longest streak'],
        [hourLabel(s.peakHour), 'peak hour'], [s.topEmojis[0] ? s.topEmojis[0][0] : '—', 'top emoji'],
        [first(ppl[0].name), 'texts the most'], [fmt(s.activeDays), 'days talked'],
      ];
      tiles.forEach(([v, l], i) => {
        const x = 90 + (i % 2) * 460, y = 560 + Math.floor(i / 2) * 330;
        roundRect(ctx, x, y, 440, 290, 36, 'rgba(255,255,255,0.15)');
        text(ctx, v, x + 40, y + 150, 76, { weight: 800, maxWidth: 360 });
        text(ctx, l, x + 40, y + 230, 36, { weight: 600, color: 'rgba(255,255,255,0.85)' });
      });
      text(ctx, 'Make yours: export a chat, drop it in.', 90, 1650, 40, { weight: 700, maxWidth: W - 180 });
      footer(ctx);
    });
    return list;
  }

  /* ---------- viewer ---------- */

  function draw(canvas, i) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    bg(ctx, i);
    cards[i](ctx);
  }

  function show(i) {
    index = Math.max(0, Math.min(cards.length - 1, i));
    const canvas = $('card');
    draw(canvas, index);
    canvas.setAttribute('aria-label', 'Story card ' + (index + 1) + ' of ' + cards.length);
    $('prev').disabled = index === 0;
    $('next').disabled = index === cards.length - 1;
    [...$('dots').children].forEach((d, j) => d.setAttribute('aria-current', j === index ? 'true' : 'false'));
  }

  function renderDots() {
    const dots = $('dots'); dots.innerHTML = '';
    cards.forEach((_, j) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Card ' + (j + 1));
      b.addEventListener('click', () => show(j));
      dots.appendChild(b);
    });
  }

  function cardBlob(i) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    draw(c, i);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------- events ---------- */

  $('file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) load(() => readFile(f)); e.target.value = ''; });
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(() => readFile(f)); });
  $('demo').addEventListener('click', () => load(async () => makeSampleChat()));
  $('back').addEventListener('click', () => { $('result').hidden = true; $('home').hidden = false; parsed = stats = null; });
  $('year').addEventListener('change', (e) => build(e.target.value ? +e.target.value : null));
  $('prev').addEventListener('click', () => show(index - 1));
  $('next').addEventListener('click', () => show(index + 1));
  $('card').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    show(e.clientX - r.left < r.width / 3 ? index - 1 : index + 1);
  });
  let touchX = null;
  $('card').addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  $('card').addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 40) { e.preventDefault(); show(index + (dx < 0 ? 1 : -1)); }
  });
  document.addEventListener('keydown', (e) => {
    if ($('result').hidden || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') show(index + 1);
    if (e.key === 'ArrowLeft') show(index - 1);
  });
  let previewUrl = null;
  async function openSave(i) {
    const blob = await cardBlob(i);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    $('preview').src = previewUrl;
    $('dl').href = previewUrl; $('dl').download = 'chat-wrapped-' + (i + 1) + '.png';
    $('overlay').hidden = false; $('close').focus();
  }
  $('close').addEventListener('click', () => { $('overlay').hidden = true; $('save').focus(); });
  $('overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') $('overlay').hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('overlay').hidden = true; });
  $('save').addEventListener('click', () => openSave(index));
  $('saveAll').addEventListener('click', async () => {
    for (let i = 0; i < cards.length; i++) {
      download(await cardBlob(i), 'chat-wrapped-' + (i + 1) + '.png');
      await new Promise((r) => setTimeout(r, 350));
    }
  });
  $('share').addEventListener('click', async () => {
    const blob = await cardBlob(index);
    const file = new File([blob], 'chat-wrapped.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Our chat, wrapped' });
        return;
      }
    } catch (err) { if (err && err.name === 'AbortError') return; }
    openSave(index); // no share sheet here: show the image to save instead
  });

  // Redraw once the web font is in, so the first card uses it.
  if (document.fonts) document.fonts.load('800 40px Jakarta').then(() => { if (cards.length) show(index); }).catch(() => {});
})();
