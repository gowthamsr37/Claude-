/**
 * Seeded random number generation.
 * mulberry32 is a small, fast 32-bit PRNG with good statistical quality for
 * simulation/teaching purposes. Every replicate of an experiment gets its own
 * stream derived from (seed, replicateIndex), so replicate i is reproducible
 * on its own, independent of how many replicates were generated before it.
 */
export type RNG = {
  /** Uniform on [0, 1). */
  next(): number;
  /** Standard normal via Box–Muller. */
  normal(): number;
};

export function hash32(a: number, b = 0): number {
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function createRng(seed: number): RNG {
  let s = seed >>> 0;
  let spare: number | null = null;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0;
    while (u === 0) u = next();
    const v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return { next, normal };
}

/** An independent, reproducible stream for one replicate of an experiment. */
export function replicateRng(seed: number, index: number): RNG {
  return createRng(hash32(seed, index));
}
