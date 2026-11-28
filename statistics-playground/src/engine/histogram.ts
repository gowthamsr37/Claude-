import type { Experiment } from './experiment';

export type Bin = { x0: number; x1: number; count: number; density: number };

export type Binning = {
  /** Fixed horizontal domain shared by population and sampling charts. */
  domain: [number, number];
  edges: number[];
  /** True when bins are aligned to a discrete lattice (e.g. k/n for Bernoulli). */
  lattice: boolean;
};

/**
 * Bins for the sampling distribution. The domain never depends on n, so
 * charts for different sample sizes are directly comparable. For discrete
 * populations the mean lives on the lattice {k/n}; when that lattice is
 * coarser than the default bin width we centre one bin on each lattice point
 * so no bin is artificially empty.
 */
export function makeBinning(
  exp: Pick<Experiment, 'dist' | 'params' | 'n' | 'popMean' | 'se'>,
  standardized: boolean,
  targetBins = 64,
): Binning {
  const raw = exp.dist.range(exp.params);
  const toZ = (x: number) => (x - exp.popMean) / exp.se;
  const domain: [number, number] = standardized ? [-4.5, 4.5] : raw;
  const width = (domain[1] - domain[0]) / targetBins;

  if (exp.dist.discrete) {
    // Bernoulli-type lattice: sample means take values k/n.
    const spacing = standardized ? 1 / exp.n / exp.se : 1 / exp.n;
    if (spacing > width) {
      const edges: number[] = [];
      for (let k = -1; k <= exp.n + 1; k++) {
        const c = standardized ? toZ(k / exp.n) : k / exp.n;
        edges.push(c - spacing / 2);
      }
      edges.push(edges[edges.length - 1] + spacing);
      return { domain, edges, lattice: true };
    }
  }
  const edges = Array.from({ length: targetBins + 1 }, (_, i) => domain[0] + i * width);
  return { domain, edges, lattice: false };
}

export type HistogramResult = {
  bins: Bin[];
  /** Values that fell outside the shared domain (reported, never hidden). */
  offscale: number;
  total: number;
};

/** Density histogram: Σ density·width = fraction inside the domain. */
export function histogram(
  values: ArrayLike<number>,
  count: number,
  binning: Binning,
  transform?: (x: number) => number,
  /** Divide by this total instead of `count` (lets a histogram grow toward its final density). */
  normalizeBy?: number,
): HistogramResult {
  const { edges } = binning;
  const nb = edges.length - 1;
  const counts = new Array<number>(nb).fill(0);
  const lo = edges[0];
  const hi = edges[nb];
  const uniformW = binning.lattice ? edges[1] - edges[0] : (hi - lo) / nb;
  let offscale = 0;
  for (let i = 0; i < count; i++) {
    const v = transform ? transform(values[i]) : values[i];
    if (v < lo || v >= hi) {
      offscale++;
      continue;
    }
    const b = Math.min(nb - 1, Math.floor((v - lo) / uniformW));
    counts[b]++;
  }
  const bins = counts.map((c, i) => {
    const w = edges[i + 1] - edges[i];
    return { x0: edges[i], x1: edges[i + 1], count: c, density: (normalizeBy ?? count) ? c / ((normalizeBy ?? count) * w) : 0 };
  });
  return { bins, offscale, total: count };
}

export function maxDensity(h: HistogramResult): number {
  let m = 0;
  for (const b of h.bins) m = Math.max(m, b.density);
  return m;
}

/** Interpolate two histograms with identical bin edges (used for visual tweens only). */
export function lerpHistogram(a: HistogramResult, b: HistogramResult, t: number): HistogramResult | null {
  if (a.bins.length !== b.bins.length) return null;
  for (let i = 0; i < a.bins.length; i++) if (Math.abs(a.bins[i].x0 - b.bins[i].x0) > 1e-9) return null;
  return {
    bins: a.bins.map((x, i) => ({ ...b.bins[i], density: x.density + (b.bins[i].density - x.density) * t })),
    offscale: Math.round(a.offscale + (b.offscale - a.offscale) * t),
    total: b.total,
  };
}
