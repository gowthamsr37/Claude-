/**
 * Shared Curious Lab soundtrack generator — original procedural music + SFX,
 * no samples. Each episode supplies a cue sheet (src/video/episodes/<ep>/audio.ts)
 * whose landing cues come from the same simulation the video renders.
 *
 *   npx tsx scripts/make-audio.ts ep01-clt
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import type { AudioCues } from '../src/video/template/audio';

const ep = process.argv[2] ?? 'ep01-clt';
const { cues } = (await import(`../src/video/episodes/${ep}/audio.ts`)) as { cues: () => AudioCues };
const C = cues();

const SR = 48000;
const DUR = C.durationSec;
const N = Math.ceil(SR * DUR);
const out = { L: new Float32Array(N), R: new Float32Array(N) };
const music = { L: new Float32Array(N), R: new Float32Array(N) };

let seed = 12345;
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const add = (buf: typeof out, i: number, v: number, pan = 0) => {
  if (i < 0 || i >= N) return;
  buf.L[i] += v * (1 - pan) * Math.SQRT1_2;
  buf.R[i] += v * (1 + pan) * Math.SQRT1_2;
};
/** Hold each energy level, ramping over the last 1.5 s into the next one. */
const energy = (t: number) => {
  const e = C.energy;
  let i = 0;
  while (i < e.length - 1 && t >= e[i + 1].at) i++;
  if (i === e.length - 1) return e[i].level;
  const ramp = Math.min(1.5, e[i + 1].at - e[i].at);
  const u = Math.max(0, Math.min(1, (t - (e[i + 1].at - ramp)) / ramp));
  return e[i].level + (e[i + 1].level - e[i].level) * u;
};
const inArp = (t: number) => C.arpWindows.some(([a, b]) => t >= a && t < b);

/* ---------- music: Am – F – C – G at 96 BPM, resolving to C major ---------- */
const beat = 60 / 96, bar = beat * 4;
const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]];
const roots = [45, 41, 48, 43];
const END_CHORD = [48, 55, 60, 64, 67];
{
  const ph = new Float64Array(40);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ci = Math.floor(t / bar) % 4;
    const local = (t % bar) / bar;
    const chord = t >= C.resolveAt ? END_CHORD : chords[ci];
    let sL = 0, sR = 0;
    for (let k = 0; k < chord.length; k++) for (let d = 0; d < 2; d++) {
      const j = k * 2 + d;
      ph[j] = (ph[j] + (midi(chord[k]) * (d ? 1.004 : 0.996)) / SR) % 1;
      if (d) sR += 2 * ph[j] - 1; else sL += 2 * ph[j] - 1;
    }
    const env = Math.min(1, local * 8) * Math.min(1, (1 - local) * 10 + 0.4);
    const en = energy(t);
    const cut = 0.02 + 0.05 * en;
    lpL += cut * (sL - lpL); lpR += cut * (sR - lpR);
    const g = 0.05 * env * (0.6 + 0.4 * en) * Math.min(1, t / 1.0);
    music.L[i] += lpL * g; music.R[i] += lpR * g;
  }
  for (let b = 0; b * beat < DUR; b++) {
    const t0 = b * beat, f = midi(roots[Math.floor(t0 / bar) % 4] - 12), amp = 0.18 * energy(t0);
    for (let j = 0; j < SR * 0.45; j++) { const t = j / SR; add(music, Math.floor(t0 * SR) + j, amp * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) * Math.min(1, t * 200)); }
  }
  for (let s = 0; (s * beat) / 2 < DUR; s++) {
    const t0 = (s * beat) / 2;
    if (!inArp(t0)) continue;
    const notes = t0 >= C.resolveAt ? [60, 64, 67, 72] : chords[Math.floor(t0 / bar) % 4];
    const m = notes[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 12, amp = 0.045 * energy(t0), pan = s % 2 ? 0.35 : -0.35;
    for (let j = 0; j < SR * 0.35; j++) {
      const t = j / SR;
      add(music, Math.floor(t0 * SR) + j, amp * Math.sin(2 * Math.PI * midi(m) * t + 0.6 * Math.sin(4 * Math.PI * midi(m) * t) * Math.exp(-t * 12)) * Math.exp(-t * 9) * Math.min(1, t * 400), pan);
    }
  }
}

/* ---------- SFX ---------- */
function blip(t0: number, f0: number, f1: number, len: number, amp: number, pan = 0) {
  let p = 0;
  for (let j = 0; j < SR * len; j++) { const u = j / (SR * len); p += (f0 + (f1 - f0) * u) / SR; add(out, Math.floor(t0 * SR) + j, amp * Math.sin(2 * Math.PI * p) * Math.exp(-u * 5) * Math.min(1, j / 60), pan); }
}
function click(t0: number, pitch: number, amp: number, pan = 0) {
  let lp = 0;
  for (let j = 0; j < SR * 0.03; j++) { const t = j / SR, n = rnd() * 2 - 1; lp += 0.5 * (n - lp); add(out, Math.floor(t0 * SR) + j, amp * (0.55 * Math.sin(2 * Math.PI * pitch * t) + 0.45 * (n - lp)) * Math.exp(-t * 180), pan); }
}
function bell(t0: number, f: number, amp: number) {
  const P = [[1, 1], [2.01, 0.5], [3, 0.3], [4.2, 0.18], [5.4, 0.1]];
  for (let j = 0; j < SR * 3.5; j++) { const t = j / SR; let v = 0; for (const [k, a] of P) v += a * Math.sin(2 * Math.PI * f * k * t) * Math.exp(-t * (1.1 + k * 0.6)); add(out, Math.floor(t0 * SR) + j, amp * v * Math.min(1, t * 300), Math.sin(t * 2) * 0.3); }
}
function whoosh(t0: number, len: number, amp: number, rising: boolean) {
  let low = 0, band = 0;
  for (let j = 0; j < SR * len; j++) {
    const u = j / (SR * len), fc = rising ? 300 + 5000 * u * u : 4000 - 3600 * u, F = 2 * Math.sin((Math.PI * fc) / SR);
    const high = rnd() * 2 - 1 - low - 0.5 * band; band += F * high; low += F * band;
    add(out, Math.floor(t0 * SR) + j, amp * band * (rising ? Math.pow(u, 1.6) * Math.min(1, (1 - u) * 30) : Math.sin(Math.PI * u)), (u - 0.5) * 0.8);
  }
}

C.picks.forEach((t, k) => blip(t, 1300 + k * 90, 900 + k * 60, 0.12, 0.16, -0.4 + k * 0.2));
C.blips.forEach((b) => blip(b.t, b.f0, b.f1, 0.22, b.amp));
for (const l of C.landings) {
  const pitch = (v: number) => 1500 + 700 * v;
  if (l.count <= 2) l.values.forEach((v, c) => click(l.t + c * 0.006, pitch(v), l.loud ? 0.5 : 0.3, v * 0.6));
  else for (let g = 0; g < Math.min(6, Math.ceil(Math.log2(l.count + 1))); g++) click(l.t + rnd() / 60, pitch(l.values[g % l.values.length]), 0.1, rnd() * 1.2 - 0.6);
}
C.ticks.forEach((t) => { click(t, 2600, 0.45); click(t + 0.04, 1900, 0.25); });
C.whooshes.forEach((w) => whoosh(w.t, w.len, w.amp, w.rising));
C.bells.forEach((b) => bell(b.t, midi(b.midi), b.amp));

/* ---------- voice + ducking ---------- */
function readWavMono(path: string): Float32Array | null {
  if (!existsSync(path)) return null;
  const b = readFileSync(path);
  let p = 12, fmt = { ch: 1, sr: SR, bits: 16 };
  while (p < b.length) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') {
      if (fmt.bits !== 16 || fmt.sr !== SR) throw new Error('voiceover must be 16-bit 48 kHz (ffmpeg -ar 48000)');
      const frames = size / 2 / fmt.ch, v = new Float32Array(frames);
      for (let i = 0; i < frames; i++) v[i] = b.readInt16LE(p + 8 + i * 2 * fmt.ch) / 32768;
      return v;
    }
    p += 8 + size + (size % 2);
  }
  return null;
}
const voice = readWavMono(C.voiceover);
let env = 0, peak = 0;
for (let i = 0; i < N; i++) {
  const v = voice && i < voice.length ? voice[i] : 0;
  env = Math.max(Math.abs(v), env * 0.99985);
  const duck = 1 - 0.55 * Math.min(1, env * 4);
  const fadeOut = Math.min(1, (DUR - i / SR) / 1.2);
  out.L[i] = Math.tanh((out.L[i] + music.L[i] * duck + v * 0.95) * 1.1) * fadeOut;
  out.R[i] = Math.tanh((out.R[i] + music.R[i] * duck + v * 0.95) * 1.1) * fadeOut;
  peak = Math.max(peak, Math.abs(out.L[i]), Math.abs(out.R[i]));
}
const gain = 0.93 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(out.L[i] * gain * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(out.R[i] * gain * 32767), 46 + i * 4); }
mkdirSync(dirname(C.out), { recursive: true });
writeFileSync(C.out, buf);
// Loudness-normalise to −14 LUFS (Instagram/TikTok target) when ffmpeg is available.
try {
  const tmp = C.out.replace(/\.wav$/, '.tmp.wav');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', C.out, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', String(SR), tmp]);
  execFileSync('mv', [tmp, C.out]);
} catch {
  console.warn('ffmpeg not found: skipped loudness normalisation');
}
console.log(`${C.out} · ${DUR.toFixed(1)} s · voiceover: ${voice ? 'mixed' : 'none'} · landings: ${C.landings.length}`);
