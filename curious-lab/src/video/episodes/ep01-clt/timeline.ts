/**
 * Episode 01 choreography — pure functions of the frame number, shared by the
 * Remotion scenes and by the audio cue list, so sound lines up with real data.
 */
import { DISTRIBUTIONS, defaultParams, runExperiment, type DistributionId, type Experiment, type Params } from '../../../engine';
import { clamp, easeInOut } from '../../../viz/scales';
import { FPS, buildTimeline } from '../../template/timeline';

export const EPISODE = 1;
export const SEED = 2026;
export const REPS = 5000;
export const N_STEPS = [1, 5, 10, 30, 100] as const;

export const { S, total: DURATION } = buildTimeline([
  { id: 'hook', seconds: 5 },
  { id: 'brand', seconds: 3.5 },
  { id: 'definition', seconds: 17 },
  { id: 'chapter1', seconds: 3 },
  { id: 'population', seconds: 12.5 },
  { id: 'sample', seconds: 8 },
  { id: 'repeat', seconds: 9.6 },
  { id: 'slider', seconds: 18 },
  { id: 'chapter2', seconds: 2.5 },
  { id: 'montage', seconds: 20 },
  { id: 'recap', seconds: 17.5 },
  { id: 'cta', seconds: 12 },
  { id: 'outro', seconds: 7 },
] as const);
export type SceneId = keyof typeof S;
const sec = (s: number) => Math.round(s * FPS);

const cache = new Map<string, Experiment>();
export function expOf(id: DistributionId, n: number, reps = REPS, params?: Params): Experiment {
  const p = params ?? (id === 'exponential' ? { lambda: 1 } : id === 'uniform' ? { a: 0, b: 1 } : defaultParams(DISTRIBUTIONS[id]));
  const key = `${id}|${n}|${reps}|${JSON.stringify(p)}`;
  let e = cache.get(key);
  if (!e) cache.set(key, (e = runExperiment({ dist: DISTRIBUTIONS[id], params: p, n, reps, seed: SEED })));
  return e;
}
export const expN = (n: number) => expOf('exponential', n);

export type LabClock = { progress: number; flight: number; landed: number };
const clock = (landed: number, flight: number): LabClock => ({ progress: landed + flight - 1, flight, landed });

/** Accelerating stream of `total` means between frames a and b. */
function stream(f: number, a: number, b: number, total: number, k = 4): LabClock {
  const u = clamp((f - a) / (b - a));
  const L = total * (u === 0 ? 0 : (Math.exp(k * u) - 1) / (Math.exp(k) - 1));
  return L < 1 ? { progress: L * 0.999, flight: 1, landed: 0 } : clock(L, Math.min(400, 1 + L * 0.08));
}

/** Hook: 5,000 means of n = 30 pour out of the population into a bell. */
export const hookClock = (f: number) => stream(f, S.hook[0] + 20, S.hook[0] + 250, REPS);

/** One sample of n = 5 makes its full journey slowly. */
export const SAMPLE_JOURNEY: [number, number] = [S.sample[0] + sec(1), S.sample[0] + sec(7.2)];
export function sampleClock(f: number): LabClock {
  const t = clamp((f - SAMPLE_JOURNEY[0]) / (SAMPLE_JOURNEY[1] - SAMPLE_JOURNEY[0]));
  return { progress: t, flight: 1, landed: t >= 1 ? 1 : 0 };
}

/** Repeat: three more slowly, then exponential acceleration to 5,000. */
export function repeatLanded(f: number): number {
  const a = S.repeat[0];
  if (f < a + 150) return 1 + (3 * Math.max(0, f - a)) / 150;
  const u = clamp((f - a - 150) / 300);
  return 4 + ((REPS - 4) * (Math.exp(6.2 * u) - 1)) / (Math.exp(6.2) - 1);
}
export function repeatClock(f: number): LabClock {
  const L = repeatLanded(f);
  const rate = ((repeatLanded(f + 1) - repeatLanded(f - 1)) * FPS) / 2;
  return clock(Math.min(REPS, L), Math.max(1, Math.min(600, rate * 0.75)));
}

/** Sample-size slider: n = 1 is held longest so the "it's just the population" point lands. */
export const STEP_STARTS = [0, 5.4, 8.6, 11.8, 15.0].map(sec);
export function sliderState(f: number) {
  const local = f - S.slider[0];
  let i = 0;
  for (let k = 0; k < STEP_STARTS.length; k++) if (local >= STEP_STARTS[k]) i = k;
  const within = local - STEP_STARTS[i];
  return {
    i,
    n: N_STEPS[i],
    prevN: N_STEPS[Math.max(0, i - 1)],
    knob: i === 0 ? 1 : easeInOut(clamp(within / 32)),
    morph: i === 0 ? clamp(local / 40) : easeInOut(clamp((within - 14) / 46)),
  };
}
export const sliderSnapFrames = STEP_STARTS.map((s, i) => S.slider[0] + s + (i === 0 ? 8 : 30));

/** Experiment 2: four populations, each building 3,000 means. */
export const MONTAGE_REPS = 3000;
export const MONTAGE = [
  { id: 'uniform' as const, n: 30, label: 'UNIFORM', note: 'flat · no peak', at: sec(1.0) },
  { id: 'bimodal' as const, n: 30, label: 'TWO PEAKS', note: 'mean sits in a valley', at: sec(5.0) },
  { id: 'bernoulli' as const, n: 30, label: 'COIN FLIPS (p = 0.2)', note: 'only 0s and 1s', at: sec(9.0) },
  { id: 'exponential' as const, n: 5, label: 'VERY SKEWED · n = 5', note: 'caveat: still skewed', at: sec(13.0) },
];
export const montageClock = (f: number, k: number) => {
  const a = S.montage[0] + MONTAGE[k].at;
  return stream(f, a, a + 170, MONTAGE_REPS, 3.5);
};

/* ---------- audio cues (consumed by scripts/make-audio.ts) ---------- */
export function landingEvents() {
  const out: { frame: number; count: number; scene: string }[] = [];
  const scan = (a: number, b: number, fn: (f: number) => LabClock, scene: string) => {
    let prev = 0;
    for (let f = a; f < b; f++) {
      const l = Math.floor(fn(f).landed);
      if (l > prev) out.push({ frame: f, count: l - prev, scene });
      prev = Math.max(prev, l);
    }
  };
  scan(S.hook[0], S.hook[1], hookClock, 'hook');
  scan(S.sample[0], S.repeat[1], (f) => (f < S.repeat[0] ? sampleClock(f) : repeatClock(f)), 'repeat');
  MONTAGE.forEach((_, k) => scan(S.montage[0], S.montage[1], (f) => montageClock(f, k), 'montage'));
  return out.sort((a, b) => a.frame - b.frame);
}
export function pickEvents(): number[] {
  const [a, b] = SAMPLE_JOURNEY;
  return Array.from({ length: 5 }, (_, k) => Math.round(a + (b - a) * ((0.32 * k) / 4 - 0.02)));
}
