/* A made-up chat between two fictional friends, generated so the demo has
 * a year of realistic-looking data. Same output every time (seeded). */
(function (root) {
  'use strict';
  function makeSampleChat() {
    let seed = 42;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const A = 'Meera', B = 'Arjun';
    const lines = {
      [A]: ['hii 😄', 'where are you??', 'haha 😂😂', 'did you eat?', 'omg same', 'sending the notes now', 'chai at 5? ☕', 'I am so tired today 😴',
        'lol', 'that movie was so good 🍿', 'sorry, was in class', 'call me when free', 'good night 🌙', 'hahaha you are mad 🤣', 'miss you da ❤️',
        'exam tomorrow 😭', 'ok ok', 'bring biryani pls', 'see this reel 😂', 'happy birthday!! 🎂🎉'],
      [B]: ['hey', 'on the way', 'haha', 'yes ate', 'ok', 'send pls', 'done ✅', 'coming in 10 min', 'bro this traffic 😤', 'good morning ☀️',
        'sorry sorry', 'what happened?', 'cricket match tonight 🏏', 'lol', 'sure', 'I will call later', 'biryani it is 🍗', 'gn', '😂😂😂', 'nice'],
    };
    const pad = (n) => String(n).padStart(2, '0');
    const out = [];
    const start = new Date(2025, 0, 1);
    for (let d = 0; d < 365; d++) {
      if (rnd() < 0.18) continue; // some quiet days
      const day = new Date(start); day.setDate(day.getDate() + d);
      const bursts = 1 + Math.floor(rnd() * 3);
      for (let b = 0; b < bursts; b++) {
        let hour = pick([9, 13, 18, 21, 22, 23, 23, 0, 1]);
        let min = Math.floor(rnd() * 50);
        let who = rnd() < 0.62 ? A : B;
        const n = 3 + Math.floor(rnd() * 9);
        for (let i = 0; i < n; i++) {
          const t = new Date(day); t.setHours(hour, min);
          if (hour < 4) t.setDate(t.getDate() + 1);
          const h12 = t.getHours() % 12 || 12, ap = t.getHours() < 12 ? 'am' : 'pm';
          const date = pad(t.getDate()) + '/' + pad(t.getMonth() + 1) + '/' + String(t.getFullYear()).slice(2);
          const text = rnd() < 0.06 ? '<Media omitted>' : pick(lines[who]);
          out.push(date + ', ' + h12 + ':' + pad(t.getMinutes()) + ' ' + ap + ' - ' + who + ': ' + text);
          min += who === A ? 1 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 6);
          if (min > 59) { min -= 60; hour = (hour + 1) % 24; }
          if (rnd() < 0.7) who = who === A ? B : A;
        }
      }
    }
    return out.join('\n');
  }
  root.makeSampleChat = makeSampleChat;
})(typeof self !== 'undefined' ? self : this);
