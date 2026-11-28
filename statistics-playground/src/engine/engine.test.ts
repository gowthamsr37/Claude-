import { describe, expect, it } from 'vitest';
import { DISTRIBUTIONS, defaultParams, drawSample, histogram, makeBinning, mean, runExperiment, sd, skewness, createRng } from './index';

const big = 200_000;

describe('distribution moments match simulation', () => {
  for (const d of Object.values(DISTRIBUTIONS)) {
    it(d.name, () => {
      const p = defaultParams(d);
      const r = createRng(42);
      const xs = Float64Array.from({ length: big }, () => d.sample(r, p));
      expect(mean(xs)).toBeCloseTo(d.mean(p), 1);
      expect(Math.abs(sd(xs) - d.sd(p)) / d.sd(p)).toBeLessThan(0.02);
      expect(Math.abs(skewness(xs) - d.skewness(p))).toBeLessThan(0.08);
    });
  }
});

describe('pdf / pmf integrate to one', () => {
  for (const d of Object.values(DISTRIBUTIONS)) {
    it(d.name, () => {
      const p = defaultParams(d);
      if (d.pmf) return expect(d.pmf(p).reduce((s, m) => s + m.p, 0)).toBeCloseTo(1, 10);
      const lo = -60, hi = 60, N = 400_000, h = (hi - lo) / N;
      let s = 0;
      for (let i = 0; i < N; i++) s += d.pdf!(lo + (i + 0.5) * h, p) * h;
      expect(s).toBeCloseTo(1, 3);
    });
  }
});

describe('sampling distribution of the mean', () => {
  it('SD of sample means ≈ σ/√n and skew ≈ γ/√n (exponential)', () => {
    for (const n of [1, 5, 30, 100]) {
      const e = runExperiment({ dist: DISTRIBUTIONS.exponential, params: { lambda: 1 }, n, reps: 40_000, seed: 7 });
      expect(Math.abs(sd(e.means) - e.se) / e.se).toBeLessThan(0.03);
      expect(mean(e.means)).toBeCloseTo(1, 1);
      expect(Math.abs(skewness(e.means) - 2 / Math.sqrt(n))).toBeLessThan(0.12);
    }
  });
  it('is reproducible and replicate-addressable', () => {
    const cfg = { dist: DISTRIBUTIONS.bimodal, params: defaultParams(DISTRIBUTIONS.bimodal), n: 12, reps: 500, seed: 99 };
    const a = runExperiment(cfg), b = runExperiment(cfg);
    expect(Array.from(a.means)).toEqual(Array.from(b.means));
    const s = drawSample(cfg, 321);
    expect(mean(s)).toBeCloseTo(a.means[321], 12);
    expect(runExperiment({ ...cfg, seed: 100 }).means[0]).not.toBe(a.means[0]);
  });
  it('density histogram integrates to the in-range fraction', () => {
    const e = runExperiment({ dist: DISTRIBUTIONS.bernoulli, params: { p: 0.2 }, n: 10, reps: 5000, seed: 1 });
    for (const std of [false, true]) {
      const bn = makeBinning(e, std);
      expect(bn.lattice).toBe(true);
      const h = histogram(e.means, e.reps, bn, std ? (x) => (x - e.popMean) / e.se : undefined);
      const area = h.bins.reduce((s, b) => s + b.density * (b.x1 - b.x0), 0);
      expect(area + h.offscale / e.reps).toBeCloseTo(1, 10);
    }
  });
});
