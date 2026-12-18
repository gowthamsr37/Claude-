const assert = require('assert');
const CW = require('../analyzer.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

const android = [
  '12/01/24, 9:05 pm - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
  '12/01/24, 9:05 pm - Priya: hii 😂😂',
  '12/01/24, 9:06 pm - Rahul: haha hello',
  'this is a second line',
  '13/01/24, 1:30 am - Priya: <Media omitted>',
  '13/01/24, 1:31 am - Rahul: This message was deleted',
  '14/01/24, 10:00 am - Priya: I added salt to the curry',
  '15/01/24, 10:00 am - Rahul: sorry, why?',
].join('\n');

t('android day-first 12h with multi-line', () => {
  const p = CW.parse(android);
  assert.equal(p.order, 'DMY');
  assert.equal(p.messages.length, 6);
  assert.equal(p.messages[1].text, 'haha hello\nthis is a second line');
  assert.equal(p.messages[2].date.getHours(), 1);
  assert.equal(p.messages[0].date.getMonth(), 0);
});

t('stats', () => {
  const s = CW.analyze(CW.parse(android));
  const priya = s.people.find((x) => x.name === 'Priya');
  const rahul = s.people.find((x) => x.name === 'Rahul');
  assert.equal(priya.messages, 3); assert.equal(priya.media, 1); assert.equal(priya.emojis, 2);
  assert.equal(rahul.deleted, 1); assert.equal(rahul.sorry, 1); assert.equal(rahul.laughs, 1);
  assert.equal(priya.nightOwl, 1);
  assert.equal(s.streak.days, 4);
  assert.equal(s.isGroup, false);
});

t('iOS bracketed, seconds, narrow nbsp, LRM, group system line', () => {
  const ios = [
    '[03/15/23, 10:15:23\u202fPM] Trip Gang: \u200eMessages and calls are end-to-end encrypted.',
    '[03/15/23, 10:15:30\u202fPM] Asha: \u200eimage omitted',
    '[03/16/23, 12:01:00\u202fAM] Vikram: Done ✅',
    '[03/16/23, 12:02:00\u202fAM] Trip Gang: Asha added Meera',
  ].join('\n');
  const p = CW.parse(ios);
  assert.equal(p.order, 'MDY');
  assert.equal(p.messages.length, 2);
  assert.equal(p.messages[1].date.getHours(), 0);
  assert.equal(p.messages[1].date.getDate(), 16);
  const s = CW.analyze(p);
  assert.equal(s.media, 1);
});

t('24h with dots and 4-digit year', () => {
  const p = CW.parse('31.12.2023, 23:59 - A: bye\n01.01.2024, 00:01 - B: happy new year');
  assert.equal(p.messages[1].date.getFullYear(), 2024);
  assert.equal(p.messages[0].date.getHours(), 23);
});

t('year filter and junk input', () => {
  const p = CW.parse('31.12.2023, 23:59 - A: bye\n01.01.2024, 00:01 - B: hi');
  assert.equal(CW.analyze(p, { year: 2024 }).total, 1);
  assert.equal(CW.parse('hello world\nnot a chat'), null);
  assert.equal(CW.fmtDuration(90000), '2 min');
});
console.log(n + ' tests passed');
