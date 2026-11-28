/**
 * Original procedural soundtrack for the reel — no samples, no third-party audio.
 * Every click is placed on a frame where an actual simulated sample mean lands
 * (taken from src/video/timeline.ts, the same functions the video uses).
 *
 *   npm run audio    → public/reel-audio.wav (48 kHz stereo)
 *
 * If public/voiceover.wav exists (Piper scratch VO or a human recording), it is
 * mixed in and the music is ducked under it.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DURATION, FPS, S, SAMPLE_JOURNEY, expN, landingEvents, pickEvents, sliderSnapFrames } from '../src/video/timeline';

const SR = 48000;
const DUR = DURATION / FPS;
const sec = (f: number) => f / FPS;
const OUT = sec(S.outro[0]);
const N = SR * DUR;
const L = new Float32Array(N);
const R = new Float32Array(N);
const music = { L: new Float32Array(N), R: new Float32Array(N) };

let seed = 12345;
const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const add = (buf: { L: Float32Array; R: Float32Array }, i: number, v: number, pan = 0) => {
  if (i < 0 || i >= N) return;
  buf.L[i] += v * (1 - pan) * 0.5 * 2 ** 0.5;
  buf.R[i] += v * (1 + pan) * 0.5 * 2 ** 0.5;
};
const out = { L, R };

/* ---------- music ---------- */
const BPM = 96;
const beat = 60 / BPM;
const bar = beat * 4;
// Am – F – C – G   (voicings in MIDI)
const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]];
const roots = [45, 41, 48, 43];

function intensity(t: number) {
  // 0..1 energy curve following the story
  const [h, sm, rp, sl, rv] = [S.hook[0], S.sample[0], S.repeat[0], S.slider[0], S.reveal[0]].map(sec);
  if (t < h) return 0.3;
  if (t < sm) return 0.38;
  if (t < rp) return 0.45;
  if (t < sl) return 0.45 + 0.35 * ((t - rp) / (sl - rp));
  if (t < rv) return 0.75;
  if (t < OUT) return 0.9;
  return 0.6 * Math.max(0, 1 - (t - (DUR - 3)) / 3) + 0.25;
}

// Pad: detuned saws through a one-pole low-pass, slow crossfades between chords
{
  const phases = new Float64Array(32);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ci = Math.floor(t / bar) % 4;
    const local = (t % bar) / bar;
    const chord = t >= OUT ? [48, 55, 60, 64, 67] : chords[ci];
    let sL = 0, sR = 0;
    chord.forEach((m, k) => {
      for (let d = 0; d < 2; d++) {
        const idx = k * 2 + d;
        phases[idx] = (phases[idx] + (midi(m) * (d ? 1.004 : 0.996)) / SR) % 1;
        const saw = 2 * phases[idx] - 1;
        if (d) sR += saw; else sL += saw;
      }
    });
    const env = Math.min(1, local * 8) * Math.min(1, (1 - local) * 10 + 0.4);
    const cutoff = 0.02 + 0.05 * intensity(t);
    lpL += cutoff * (sL - lpL);
    lpR += cutoff * (sR - lpR);
    const g = 0.05 * env * (0.6 + 0.4 * intensity(t)) * Math.min(1, t / 1.5);
    music.L[i] += lpL * g;
    music.R[i] += lpR * g;
  }
}

// Sub pulse on every beat + soft arpeggio (8ths) once the experiment repeats
{
  for (let b = 0; b * beat < DUR; b++) {
    const t0 = b * beat;
    const ci = Math.floor(t0 / bar) % 4;
    const f = midi(roots[ci] - 12);
    const amp = 0.18 * intensity(t0);
    for (let j = 0; j < SR * 0.45; j++) {
      const t = j / SR;
      add(music, Math.floor(t0 * SR) + j, amp * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) * Math.min(1, t * 200));
    }
  }
  for (let s = 0; s * beat / 2 < DUR; s++) {
    const t0 = (s * beat) / 2;
    if (t0 < sec(S.repeat[0]) || (t0 > OUT - 0.4 && t0 < OUT + 0.4)) continue;
    const ci = Math.floor(t0 / bar) % 4;
    const notes = t0 >= OUT ? [60, 64, 67, 72] : chords[ci];
    const m = notes[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 12;
    const amp = 0.045 * intensity(t0) * (t0 > OUT ? 0.6 : 1);
    const pan = s % 2 ? 0.35 : -0.35;
    for (let j = 0; j < SR * 0.35; j++) {
      const t = j / SR;
      const v = Math.sin(2 * Math.PI * midi(m) * t + 0.6 * Math.sin(2 * Math.PI * midi(m) * 2 * t) * Math.exp(-t * 12));
      add(music, Math.floor(t0 * SR) + j, amp * v * Math.exp(-t * 9) * Math.min(1, t * 400), pan);
    }
  }
}

/* ---------- sound effects ---------- */
function blip(t0: number, f0: number, f1: number, len: number, amp: number, pan = 0) {
  let ph = 0;
  for (let j = 0; j < SR * len; j++) {
    const u = j / (SR * len);
    ph += (f0 + (f1 - f0) * u) / SR;
    add(out, Math.floor(t0 * SR) + j, amp * Math.sin(2 * Math.PI * ph) * Math.exp(-u * 5) * Math.min(1, j / 60), pan);
  }
}
function click(t0: number, pitch: number, amp: number, pan = 0) {
  let lp = 0;
  for (let j = 0; j < SR * 0.03; j++) {
    const t = j / SR;
    const n = rnd() * 2 - 1;
    lp += 0.5 * (n - lp);
    add(out, Math.floor(t0 * SR) + j, amp * (0.55 * Math.sin(2 * Math.PI * pitch * t) + 0.45 * (n - lp)) * Math.exp(-t * 180), pan);
  }
}
function bell(t0: number, f: number, amp: number) {
  const partials = [[1, 1], [2.01, 0.5], [3.0, 0.3], [4.2, 0.18], [5.4, 0.1]];
  for (let j = 0; j < SR * 3.5; j++) {
    const t = j / SR;
    let v = 0;
    for (const [k, a] of partials) v += a * Math.sin(2 * Math.PI * f * k * t) * Math.exp(-t * (1.1 + k * 0.6));
    add(out, Math.floor(t0 * SR) + j, amp * v * Math.min(1, t * 300), Math.sin(t * 2) * 0.3);
  }
}
function whoosh(t0: number, len: number, amp: number, rising = true) {
  // band-passed noise with a moving centre (state-variable filter)
  let low = 0, band = 0;
  for (let j = 0; j < SR * len; j++) {
    const u = j / (SR * len);
    const fc = rising ? 300 + 5000 * u * u : 4000 - 3600 * u;
    const F = 2 * Math.sin((Math.PI * fc) / SR);
    const n = rnd() * 2 - 1;
    const high = n - low - 0.5 * band;
    band += F * high;
    low += F * band;
    const env = rising ? Math.pow(u, 1.6) * Math.min(1, (1 - u) * 30) : Math.sin(Math.PI * u);
    add(out, Math.floor(t0 * SR) + j, amp * band * env, (u - 0.5) * 0.8);
  }
}

// Observations being picked (scene 2)
pickEvents().forEach((f, k) => blip(f / FPS, 1300 + k * 90, 900 + k * 60, 0.12, 0.16, -0.4 + k * 0.2));
// Mean computed (scene 2)
blip(sec(SAMPLE_JOURNEY[0] + 0.5 * (SAMPLE_JOURNEY[1] - SAMPLE_JOURNEY[0])), 660, 990, 0.25, 0.14);
// Lab intro: logo shimmer
bell(0.15, midi(69), 0.07);
bell(0.25, midi(76), 0.05);

// Sample means landing — one click per landing while sparse, a soft "rain" when dense.
const e5 = expN(5), e30 = expN(30);
let idx5 = 0, idx30 = 0;
for (const ev of landingEvents()) {
  const t = ev.frame / FPS;
  const exp = ev.scene === 'hook' ? e30 : e5;
  const toPitch = (m: number) => 1500 + 900 * Math.tanh((m - 1) * 1.5);
  if (ev.count <= 2) {
    for (let c = 0; c < ev.count; c++) {
      const i = ev.scene === 'hook' ? idx30++ : idx5++;
      click(t + c * 0.006, toPitch(exp.means[i]), ev.scene === 'sample' ? 0.5 : 0.32, Math.tanh(exp.means[i] - 1) * 0.6);
    }
  } else {
    const grains = Math.min(6, Math.ceil(Math.log2(ev.count + 1)));
    for (let g = 0; g < grains; g++) {
      const i = ev.scene === 'hook' ? idx30 : idx5;
      click(t + rnd() / FPS, toPitch(exp.means[Math.min(exp.reps - 1, i + g)]), 0.11, rnd() * 1.2 - 0.6);
    }
    if (ev.scene === 'hook') idx30 += ev.count; else idx5 += ev.count;
  }
}

// Acceleration riser in scene 3, a gentle one in the hook
whoosh(sec(S.repeat[0] + 160), 4.5, 0.22);
whoosh(sec(S.hook[0]) + 0.6, 3.2, 0.08);
// Slider: tick on each snap + swoosh as the distribution re-forms
sliderSnapFrames.forEach((f, k) => {
  click(f / FPS, 2600, 0.45);
  click(f / FPS + 0.04, 1900, 0.25);
  if (k > 0) whoosh(f / FPS - 0.2, 0.7, 0.12, false);
});
// Musical reveal of the bell curve + outro
bell((S.reveal[0] + 20) / FPS, midi(76), 0.12);
bell((S.reveal[0] + 26) / FPS, midi(81), 0.08);
bell((S.reveal[0] + 110) / FPS, midi(72), 0.06);
bell((S.outro[0] + 205) / FPS, midi(72), 0.1);
bell((S.outro[0] + 211) / FPS, midi(79), 0.07);

/* ---------- voice + ducking ---------- */
function readWavMono(path: string): Float32Array | null {
  if (!existsSync(path)) return null;
  const b = readFileSync(path);
  let p = 12;
  let fmt = { ch: 1, sr: SR, bits: 16 };
  while (p < b.length) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') {
      if (fmt.bits !== 16 || fmt.sr !== SR) throw new Error('voiceover.wav must be 16-bit 48 kHz (convert with ffmpeg -ar 48000)');
      const frames = size / 2 / fmt.ch;
      const outv = new Float32Array(frames);
      for (let i = 0; i < frames; i++) outv[i] = b.readInt16LE(p + 8 + i * 2 * fmt.ch) / 32768;
      return outv;
    }
    p += 8 + size + (size % 2);
  }
  return null;
}
const voice = readWavMono('public/voiceover.wav');
let env = 0;
for (let i = 0; i < N; i++) {
  const v = voice && i < voice.length ? voice[i] : 0;
  env = Math.max(Math.abs(v), env * 0.99985);
  const duck = 1 - 0.55 * Math.min(1, env * 4);
  L[i] += music.L[i] * duck + v * 0.95;
  R[i] += music.R[i] * duck + v * 0.95;
}

/* ---------- master: fade, soft clip, write ---------- */
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fadeOut = Math.min(1, (DUR - t) / 1.2);
  L[i] = Math.tanh(L[i] * 1.1) * fadeOut;
  R[i] = Math.tanh(R[i] * 1.1) * fadeOut;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const gain = 0.93 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(L[i] * gain * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(R[i] * gain * 32767), 46 + i * 4);
}
writeFileSync('public/reel-audio.wav', buf);
console.log(`public/reel-audio.wav written · voiceover: ${voice ? 'mixed' : 'none'} · landings: ${landingEvents().length}`);
