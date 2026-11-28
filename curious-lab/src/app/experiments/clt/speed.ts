/** Sampling speed presets: samples per second. 'auto' starts slow and accelerates. */
export const SPEEDS = [
  { label: 'Auto', rate: -1 },
  { label: '0.5/s', rate: 0.5 },
  { label: '2/s', rate: 2 },
  { label: '10/s', rate: 10 },
  { label: '60/s', rate: 60 },
  { label: '300/s', rate: 300 },
  { label: '1500/s', rate: 1500 },
] as const;

/** Auto mode: first few samples slowly, then exponential acceleration. */
export function autoRate(landed: number): number {
  if (landed < 2) return 0.55;
  if (landed < 5) return 1.2;
  return Math.min(1500, 1.2 * Math.pow(1.6, (landed - 5) / 4) + landed * 0.15);
}

/** Journey length in sample units so a single journey lasts ~0.9 s. */
export const flightFor = (rate: number) => Math.max(1, rate * 0.9);
