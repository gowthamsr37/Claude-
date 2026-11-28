/**
 * The reel's choreography as pure functions of the frame number.
 * Used by the Remotion composition AND by scripts/make-audio.ts, so every
 * sound effect is synchronised with an actual simulated sample mean.
 */
import { DISTRIBUTIONS, runExperiment, type Experiment } from '../engine';
import { clamp, easeInOut } from '../viz/scales';

export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const DURATION = 56 * FPS;
export const SEED = 2026;
export const REPS = 5000;
export const N_STEPS = [1, 5, 10, 30, 100] as const;

export const S = {
  intro: [0, 300],
  hook: [300, 600],
  sample: [600, 1020],
  repeat: [1020, 1500],
  slider: [1500, 2400],
  reveal: [2400, 2940],
  outro: [2940, 3360],
} as const;

const cache = new Map<number, Experiment>();
export function expN(n: number): Experiment {
  let e = cache.get(n);
  if (!e) {
    e = runExperiment({ dist: DISTRIBUTIONS.exponential, params: { lambda: 1 }, n, reps: REPS, seed: SEED });
    cache.set(n, e);
  }
  return e;
}

export type LabClock = { progress: number; flight: number; landed: number };
const clock = (landed: number, flight: number): LabClock => ({ progress: landed + flight - 1, flight, landed });

/** Scene 1: 5000 means of n = 30 stream out of the population. */
export function hookClock(f: number): LabClock {
  const u = clamp((f - S.hook[0] - 40) / 200);
  const L = REPS * (u === 0 ? 0 : (Math.exp(4 * u) - 1) / (Math.exp(4) - 1));
  return L < 1 ? { progress: L * 0.999, flight: 1, landed: 0 } : clock(L, Math.min(400, 1 + L * 0.08));
}

/** Scene 2: the very first sample (n = 5) makes its whole journey slowly. */
export const SAMPLE_JOURNEY: [number, number] = [S.sample[0] + 40, S.sample[0] + 380];
export function sampleClock(f: number): LabClock {
  const t = clamp((f - SAMPLE_JOURNEY[0]) / (SAMPLE_JOURNEY[1] - SAMPLE_JOURNEY[0]));
  return { progress: t, flight: 1, landed: t >= 1 ? 1 : 0 };
}

/** Scene 3: 3 more samples slowly, then exponential acceleration to 5,000. */
export function repeatLanded(f: number): number {
  const a = S.repeat[0];
  if (f < a + 150) return 1 + (3 * Math.max(0, f - a)) / 150; // 1.2 samples/s
  const u = clamp((f - a - 150) / 280);
  const k = 6.2;
  return 4 + (REPS - 4) * (Math.exp(k * u) - 1) / (Math.exp(k) - 1);
}
export function repeatClock(f: number): LabClock {
  const L = repeatLanded(f);
  const rate = (repeatLanded(f + 1) - repeatLanded(f - 1)) * FPS / 2; // samples per second
  const flight = Math.max(1, Math.min(600, rate * 0.75));
  return clock(Math.min(REPS, L), flight);
}

/** Scene 4: the sample-size slider. */
export const STEP_FRAMES = 180;
export function sliderState(f: number) {
  const local = f - S.slider[0];
  const i = Math.max(0, Math.min(N_STEPS.length - 1, Math.floor(local / STEP_FRAMES)));
  const within = local - i * STEP_FRAMES;
  const knob = easeInOut(clamp(within / 32));
  const morph = easeInOut(clamp((within - 14) / 46));
  return { i, n: N_STEPS[i], prevN: N_STEPS[Math.max(0, i - 1)], knob: i === 0 ? 1 : knob, morph: i === 0 ? clamp(local / 40) : morph };
}
/** Frames at which the slider snaps to a new n (for the slider click sounds). */
export const sliderSnapFrames = N_STEPS.map((_, i) => S.slider[0] + i * STEP_FRAMES + (i === 0 ? 8 : 30));

/** Every landing (frame, count) during scenes 1–3 — drives the click sounds. */
export function landingEvents(): { frame: number; count: number; scene: 'hook' | 'sample' | 'repeat' }[] {
  const out: { frame: number; count: number; scene: 'hook' | 'sample' | 'repeat' }[] = [];
  let prev = 0;
  for (let f = S.hook[0]; f < S.hook[1]; f++) {
    const l = Math.floor(hookClock(f).landed);
    if (l > prev) out.push({ frame: f, count: l - prev, scene: 'hook' });
    prev = l;
  }
  prev = 0;
  for (let f = S.sample[0]; f < S.repeat[1]; f++) {
    const c = f < S.repeat[0] ? sampleClock(f) : repeatClock(f);
    const l = Math.floor(c.landed);
    if (l > prev) out.push({ frame: f, count: l - prev, scene: f < S.repeat[0] ? 'sample' : 'repeat' });
    prev = Math.max(prev, l);
  }
  return out;
}

/** Frames where an observation is picked from the population (scene 2 + slow part of 3). */
export function pickEvents(): number[] {
  const out: number[] = [];
  const [a, b] = SAMPLE_JOURNEY;
  for (let k = 0; k < 5; k++) out.push(Math.round(a + (b - a) * ((0.32 * k) / 4 - 0.02)));
  return out;
}
