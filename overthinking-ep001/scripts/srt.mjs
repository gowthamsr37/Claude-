// Writes narration.srt from the single source of truth (EP.captions) + prints the computed data
import fs from 'fs'; import vm from 'vm';
const ctx = { console, Math, Date, Object, Set, String, Number, Array, JSON }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/engine.js', 'src/episode001.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx);
const ts = (s) => { const ms = Math.round(s * 1000), h = 0, m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync('narration.srt', ctx.OT.EP.captions.map(([a, b, t], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${t}\n`).join('\n'));
const d = ctx.OT.EP.data; console.log(JSON.stringify({ total: d.total, first: d.first, last: d.last, at: d.at, sections: d.sections, boxes: d.boxesBuilt }));
