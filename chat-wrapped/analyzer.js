/* Chat Wrapped: parse a WhatsApp chat export and compute stats.
 * Pure functions, no DOM: runs in the browser and in Node (for tests).
 * Nothing here sends data anywhere. */
(function (root) {
  'use strict';

  // Invisible marks WhatsApp inserts (LRM, RLM, narrow no-break space, BOM...).
  const INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
  const SPACES = /[\u00a0\u202f\u2007]/g;

  // Android: "31/12/23, 10:15 pm - Name: text"  (also "31.12.23," and 24h)
  // iOS:     "[31/12/23, 10:15:23 PM] Name: text"
  const LINE = new RegExp(
    '^\\[?(\\d{1,4})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{1,4}),?\\s+' +
    '(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?\\s*([ap]\\.?\\s?m\\.?)?\\]?' +
    '\\s*(?:-|–)?\\s*([\\s\\S]*)$', 'i');

  function cleanLine(s) {
    return s.replace(INVISIBLE, '').replace(SPACES, ' ');
  }

  // Decide whether dates are day-first or month-first by looking at all of them.
  function detectOrder(heads) {
    let firstOver12 = false, secondOver12 = false, yearFirst = false;
    for (const h of heads) {
      if (h.a > 31) yearFirst = true;
      else if (h.a > 12) firstOver12 = true;
      if (h.b > 12) secondOver12 = true;
    }
    if (yearFirst) return 'YMD';
    if (secondOver12 && !firstOver12) return 'MDY';
    return 'DMY'; // Indian default; also correct when first > 12
  }

  function toDate(h, order) {
    let d, m, y;
    if (order === 'YMD') { y = h.a; m = h.b; d = h.c; }
    else if (order === 'MDY') { m = h.a; d = h.b; y = h.c; }
    else { d = h.a; m = h.b; y = h.c; }
    if (y < 100) y += 2000;
    let hr = h.hr;
    if (h.ampm) {
      const pm = /p/i.test(h.ampm);
      if (pm && hr < 12) hr += 12;
      if (!pm && hr === 12) hr = 0;
    }
    return new Date(y, m - 1, d, hr, h.min, h.sec || 0);
  }

  // System notices that iOS exports with the group's name as the "author".
  const SYSTEM_PATTERNS = [
    /end-to-end encrypted/i, /^.{0,60} created (the )?group/i, /changed (the )?(subject|group description|this group's icon|group name)/i,
    /joined using this group's invite link/i, /security code (with .* )?changed/i, /turned (on|off) disappearing messages/i,
    /^.{0,60} (added|removed) .{0,60}$/i, /^.{0,60} left$/i, /deleted this group's icon/i,
  ];

  // Only drop a line as a system notice when it reads like one: it names a
  // person in the third person rather than being a normal chat message.
  function isSystemish(author, text) {
    return /end-to-end encrypted|security code|disappearing messages|created (the )?group|changed (the )?(subject|group)|invite link|this group's icon/i.test(text) ||
      /^(you|(?!I )[\p{Lu}+][^\n]{0,40}) (added|removed|left)\b/u.test(text);
  }

  function parse(text) {
    const lines = text.split(/\r?\n/);
    const raw = [];
    let cur = null;
    for (let line of lines) {
      line = cleanLine(line);
      const m = LINE.exec(line);
      if (m) {
        const rest = m[8];
        const colon = rest.indexOf(': ');
        const head = {
          a: +m[1], b: +m[2], c: +m[3], hr: +m[4], min: +m[5],
          sec: m[6] ? +m[6] : 0, ampm: m[7] || '',
        };
        if (colon > 0 && colon < 60) {
          cur = { head, author: rest.slice(0, colon).trim(), text: rest.slice(colon + 2) };
          raw.push(cur);
        } else {
          cur = null; // system message ("X added Y", encryption notice...)
        }
      } else if (cur) {
        cur.text += '\n' + line;
      }
    }
    if (!raw.length) return null;
    const order = detectOrder(raw.map((r) => r.head));
    const messages = [];
    for (const r of raw) {
      const date = toDate(r.head, order);
      if (isNaN(date)) continue;
      const text = r.text.trim();
      if (text.length < 120 && SYSTEM_PATTERNS.some((p) => p.test(text)) && !/[?!]/.test(text) && isSystemish(r.author, text)) continue;
      messages.push({ date, author: r.author, text });
    }
    messages.sort((x, y) => x.date - y.date);
    return { messages, order };
  }

  const MEDIA = /^(<media omitted>|<attached:.*>|image omitted|video omitted|audio omitted|sticker omitted|gif omitted|document omitted|.*\.(jpg|jpeg|png|webp|opus|mp4|pdf) \(file attached\))$/i;
  const DELETED = /^(this message was deleted|you deleted this message)\.?$/i;
  const EMOJI = /\p{Extended_Pictographic}(\u200d\p{Extended_Pictographic})*/gu;
  const LAUGH = /\b(ha(ha)+|he(he)+|lol+|lmao|rofl|hihi)\b|😂|🤣/gi;
  const LOVE = /\b(love you|luv u|love u|miss you|miss u)\b|❤️|😘|🥰|😍|💕|💖/gi;
  const SORRY = /\b(sorry|sry|soz)\b/gi;
  const STOP = new Set(('the a an and or but if is are was were be been to of in on at for with this that it its i me my you your u ur we our they them he she his her ' +
    'so do did done not no yes ok okay k hmm hm haan han ha na nahi hai hain h ho tha thi to ki ka ke ko se me mein bhi aur kya ye yeh wo woh tum tu mai main mera meri tera teri ' +
    'just like what when where how why who will would can could should have has had am are there here then than also too very really oh ah eh ya yaa yeah yep da di la le pa ' +
    'media omitted message deleted image video audio sticker omitted null https http www com').split(' '));

  function dayKey(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  function analyze(parsed, opts) {
    opts = opts || {};
    let msgs = parsed.messages;
    if (opts.year) msgs = msgs.filter((m) => m.date.getFullYear() === opts.year);
    if (!msgs.length) return null;

    const people = new Map();
    const P = (name) => {
      if (!people.has(name)) people.set(name, {
        name, messages: 0, words: 0, chars: 0, media: 0, deleted: 0, emojis: 0,
        laughs: 0, love: 0, sorry: 0, nightOwl: 0, starts: 0, replyTimes: [],
        emojiCounts: new Map(), longest: '', questions: 0,
      });
      return people.get(name);
    };

    const hours = new Array(24).fill(0);
    const weekdays = new Array(7).fill(0);
    const days = new Map();
    const words = new Map();
    const emojis = new Map();
    let totalWords = 0, media = 0;
    const GAP_START = 6 * 3600e3; // a new "conversation" after 6 hours of silence
    let prev = null;

    for (const m of msgs) {
      const p = P(m.author);
      p.messages++;
      hours[m.date.getHours()]++;
      weekdays[m.date.getDay()]++;
      const dk = dayKey(m.date);
      days.set(dk, (days.get(dk) || 0) + 1);
      if (m.date.getHours() < 4) p.nightOwl++;

      if (!prev || m.date - prev.date > GAP_START) p.starts++;
      else if (prev.author !== m.author) {
        const gap = m.date - prev.date;
        if (gap >= 0) p.replyTimes.push(gap);
      }
      prev = m;

      if (MEDIA.test(m.text)) { p.media++; media++; continue; }
      if (DELETED.test(m.text)) { p.deleted++; continue; }

      const t = m.text;
      p.chars += t.length;
      if (t.length > p.longest.length && t.length < 2000) p.longest = t;
      if (t.includes('?')) p.questions++;
      p.laughs += (t.match(LAUGH) || []).length;
      p.love += (t.match(LOVE) || []).length;
      p.sorry += (t.match(SORRY) || []).length;
      for (const e of t.match(EMOJI) || []) {
        p.emojis++;
        emojis.set(e, (emojis.get(e) || 0) + 1);
        p.emojiCounts.set(e, (p.emojiCounts.get(e) || 0) + 1);
      }
      const ws = t.toLowerCase().replace(EMOJI, ' ').match(/[\p{L}\p{N}']+/gu) || [];
      p.words += ws.length;
      totalWords += ws.length;
      for (const w of ws) {
        if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
        words.set(w, (words.get(w) || 0) + 1);
      }
    }

    // Streak of consecutive days with at least one message.
    const dayList = [...days.keys()].map((k) => { const [y, mo, d] = k.split('-').map(Number); return new Date(y, mo - 1, d); })
      .sort((a, b) => a - b);
    let streak = 1, best = 1, bestEnd = dayList[0];
    for (let i = 1; i < dayList.length; i++) {
      const diff = Math.round((dayList[i] - dayList[i - 1]) / 864e5);
      streak = diff === 1 ? streak + 1 : 1;
      if (streak > best) { best = streak; bestEnd = dayList[i]; }
    }
    const bestStart = new Date(bestEnd); bestStart.setDate(bestStart.getDate() - (best - 1));

    let busiestDay = null, busiestCount = 0;
    for (const [k, v] of days) if (v > busiestCount) { busiestCount = v; busiestDay = k; }
    const [by, bm, bd] = busiestDay.split('-').map(Number);

    const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

    const list = [...people.values()].sort((a, b) => b.messages - a.messages).map((p) => ({
      name: p.name, messages: p.messages, words: p.words, media: p.media, deleted: p.deleted,
      emojis: p.emojis, laughs: p.laughs, love: p.love, sorry: p.sorry, nightOwl: p.nightOwl,
      starts: p.starts, questions: p.questions, longest: p.longest,
      medianReply: median(p.replyTimes.filter((g) => g < 12 * 3600e3)),
      avgLen: p.messages - p.media ? p.chars / (p.messages - p.media) : 0,
      topEmoji: top(p.emojiCounts, 1)[0] ? top(p.emojiCounts, 1)[0][0] : null,
    }));

    const first = msgs[0].date, last = msgs[msgs.length - 1].date;
    const spanDays = Math.max(1, Math.round((last - first) / 864e5) + 1);
    const peakHour = hours.indexOf(Math.max(...hours));
    const peakWeekday = weekdays.indexOf(Math.max(...weekdays));
    const years = [...new Set(parsed.messages.map((m) => m.date.getFullYear()))].sort();

    return {
      total: msgs.length, totalWords, media, people: list, isGroup: list.length > 2,
      first, last, spanDays, activeDays: days.size, perDay: msgs.length / spanDays,
      hours, weekdays, peakHour, peakWeekday,
      busiest: { date: new Date(by, bm - 1, bd), count: busiestCount },
      streak: { days: best, start: bestStart, end: bestEnd },
      topWords: top(words, 10), topEmojis: top(emojis, 8), years,
      awards: awards(list),
    };
  }

  // Fun titles, each given to the person who leads in that stat (needs a minimum to count).
  function awards(list) {
    const out = [];
    const give = (title, desc, key, min, fmt) => {
      const best = [...list].sort((a, b) => (b[key] || 0) - (a[key] || 0))[0];
      if (best && (best[key] || 0) >= min) out.push({ title, desc, name: best.name, value: fmt ? fmt(best[key]) : best[key] });
    };
    give('Chatterbox', 'Most messages sent', 'messages', 1);
    give('Conversation starter', 'Breaks the silence first', 'starts', 2);
    give('Night owl', 'Most messages after midnight', 'nightOwl', 3);
    give('Emoji royalty', 'Most emojis used', 'emojis', 5);
    give('Comedian’s fan', 'Laughs the most', 'laughs', 3);
    give('Memer / photographer', 'Most photos & media', 'media', 3);
    give('Sorry-er', 'Says sorry the most', 'sorry', 2);
    give('Curious cat', 'Asks the most questions', 'questions', 5);
    give('Secret keeper', 'Deletes the most messages', 'deleted', 2);
    const replies = list.filter((p) => p.medianReply != null);
    if (replies.length > 1) {
      const fast = [...replies].sort((a, b) => a.medianReply - b.medianReply)[0];
      const slow = [...replies].sort((a, b) => b.medianReply - a.medianReply)[0];
      out.splice(1, 0, { title: 'Speed replier', desc: 'Fastest typical reply', name: fast.name, value: fmtDuration(fast.medianReply) });
      if (slow.name !== fast.name) out.push({ title: 'Seen-zoned you', desc: 'Slowest typical reply', name: slow.name, value: fmtDuration(slow.medianReply) });
    }
    return out;
  }

  function fmtDuration(ms) {
    if (ms == null) return '–';
    const s = Math.round(ms / 1000);
    if (s < 60) return s + ' sec';
    const m = Math.round(s / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return h + ' hr' + (r ? ' ' + r + ' min' : '');
  }

  const api = { parse, analyze, fmtDuration };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChatWrapped = api;
})(typeof self !== 'undefined' ? self : this);
