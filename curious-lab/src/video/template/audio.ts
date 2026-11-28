/** Cue sheet an episode hands to the shared soundtrack generator (scripts/make-audio.ts). */
export type AudioCues = {
  durationSec: number;
  /** Energy 0..1 over time (drives pad brightness, sub pulse and arpeggio level). */
  energy: { at: number; level: number }[];
  /** Arpeggio plays only inside these [start, end] windows (seconds). */
  arpWindows: [number, number][];
  /** Resolve to the major "ending" chord from this time on. */
  resolveAt: number;
  picks: number[];
  /** Data landings: time + count + a value in [-1, 1] that sets pitch/pan. */
  landings: { t: number; count: number; values: number[]; loud?: boolean }[];
  ticks: number[];
  whooshes: { t: number; len: number; amp: number; rising: boolean }[];
  bells: { t: number; midi: number; amp: number }[];
  blips: { t: number; f0: number; f1: number; amp: number }[];
  voiceover: string;
  out: string;
};
