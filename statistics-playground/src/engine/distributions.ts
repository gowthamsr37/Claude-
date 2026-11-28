import type { RNG } from './rng';

export type ParamSpec = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
};

export type Params = Record<string, number>;

export type DistributionId = 'normal' | 'uniform' | 'exponential' | 'bimodal' | 'bernoulli';

export interface Distribution {
  id: DistributionId;
  name: string;
  /** Short plain-language description shown in the UI. */
  blurb: string;
  discrete: boolean;
  params: ParamSpec[];
  mean(p: Params): number;
  sd(p: Params): number;
  /** Population skewness γ = E[(X-μ)^3] / σ^3. */
  skewness(p: Params): number;
  sample(rng: RNG, p: Params): number;
  /** Density (continuous) — undefined for discrete distributions. */
  pdf?(x: number, p: Params): number;
  /** Probability masses (discrete). */
  pmf?(p: Params): { x: number; p: number }[];
  /** Horizontal range used for every chart of this population. */
  range(p: Params): [number, number];
  /** Optional validation that fixes impossible parameter combinations. */
  normalize?(p: Params): Params;
}

const SQRT2PI = Math.sqrt(2 * Math.PI);
export const normalPdf = (x: number, mu: number, sigma: number) =>
  Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * SQRT2PI);

export const normal: Distribution = {
  id: 'normal',
  name: 'Normal',
  blurb: 'Symmetric and bell-shaped. The CLT has nothing to “fix” here — the mean of normals is exactly normal for every n.',
  discrete: false,
  params: [
    { key: 'mu', label: 'Mean μ', min: -5, max: 5, step: 0.1, default: 0 },
    { key: 'sigma', label: 'Std. dev. σ', min: 0.2, max: 3, step: 0.1, default: 1 },
  ],
  mean: (p) => p.mu,
  sd: (p) => p.sigma,
  skewness: () => 0,
  sample: (r, p) => p.mu + p.sigma * r.normal(),
  pdf: (x, p) => normalPdf(x, p.mu, p.sigma),
  range: (p) => [p.mu - 4.2 * p.sigma, p.mu + 4.2 * p.sigma],
};

export const uniform: Distribution = {
  id: 'uniform',
  name: 'Uniform',
  blurb: 'Every value between a and b is equally likely. Flat, bounded, no peak at all.',
  discrete: false,
  params: [
    { key: 'a', label: 'Lower bound a', min: -5, max: 4, step: 0.1, default: 0 },
    { key: 'b', label: 'Upper bound b', min: -4, max: 5, step: 0.1, default: 1 },
  ],
  normalize: (p) => (p.b - p.a < 0.2 ? { ...p, b: p.a + 0.2 } : p),
  mean: (p) => (p.a + p.b) / 2,
  sd: (p) => (p.b - p.a) / Math.sqrt(12),
  skewness: () => 0,
  sample: (r, p) => p.a + (p.b - p.a) * r.next(),
  pdf: (x, p) => (x >= p.a && x <= p.b ? 1 / (p.b - p.a) : 0),
  range: (p) => {
    const w = p.b - p.a;
    return [p.a - 0.2 * w, p.b + 0.2 * w];
  },
};

export const exponential: Distribution = {
  id: 'exponential',
  name: 'Exponential',
  blurb: 'Waiting times. Most values are small, a few are very large: strongly right-skewed (skewness = 2).',
  discrete: false,
  params: [{ key: 'lambda', label: 'Rate λ', min: 0.2, max: 4, step: 0.1, default: 1 }],
  mean: (p) => 1 / p.lambda,
  sd: (p) => 1 / p.lambda,
  skewness: () => 2,
  sample: (r, p) => -Math.log(1 - r.next()) / p.lambda,
  pdf: (x, p) => (x < 0 ? 0 : p.lambda * Math.exp(-p.lambda * x)),
  range: (p) => [-0.25 / p.lambda, 6 / p.lambda],
};

/** Mixture of two normals with a shared spread. */
export const bimodal: Distribution = {
  id: 'bimodal',
  name: 'Bimodal',
  blurb: 'Two separate peaks — e.g. a mixture of two groups. Its mean sits in a valley where almost no data live.',
  discrete: false,
  params: [
    { key: 'm1', label: 'Peak 1 centre', min: -5, max: 5, step: 0.1, default: -2 },
    { key: 'm2', label: 'Peak 2 centre', min: -5, max: 5, step: 0.1, default: 2 },
    { key: 's', label: 'Peak spread', min: 0.2, max: 2, step: 0.05, default: 0.6 },
    { key: 'w', label: 'Weight of peak 1', min: 0.05, max: 0.95, step: 0.01, default: 0.5 },
  ],
  mean: (p) => p.w * p.m1 + (1 - p.w) * p.m2,
  sd: (p) => Math.sqrt(p.s ** 2 + p.w * (1 - p.w) * (p.m1 - p.m2) ** 2),
  skewness: (p) => {
    const mu = p.w * p.m1 + (1 - p.w) * p.m2;
    const d1 = p.m1 - mu;
    const d2 = p.m2 - mu;
    const m3 = p.w * (d1 ** 3 + 3 * d1 * p.s ** 2) + (1 - p.w) * (d2 ** 3 + 3 * d2 * p.s ** 2);
    const sd = Math.sqrt(p.s ** 2 + p.w * (1 - p.w) * (p.m1 - p.m2) ** 2);
    return m3 / sd ** 3;
  },
  sample: (r, p) => (r.next() < p.w ? p.m1 : p.m2) + p.s * r.normal(),
  pdf: (x, p) => p.w * normalPdf(x, p.m1, p.s) + (1 - p.w) * normalPdf(x, p.m2, p.s),
  range: (p) => [Math.min(p.m1, p.m2) - 4 * p.s, Math.max(p.m1, p.m2) + 4 * p.s],
};

export const bernoulli: Distribution = {
  id: 'bernoulli',
  name: 'Bernoulli',
  blurb: 'Only two outcomes: 1 (success, probability p) or 0. The sample mean is the proportion of successes.',
  discrete: true,
  params: [{ key: 'p', label: 'Success probability p', min: 0.02, max: 0.98, step: 0.01, default: 0.2 }],
  mean: (p) => p.p,
  sd: (p) => Math.sqrt(p.p * (1 - p.p)),
  skewness: (p) => (1 - 2 * p.p) / Math.sqrt(p.p * (1 - p.p)),
  sample: (r, p) => (r.next() < p.p ? 1 : 0),
  pmf: (p) => [
    { x: 0, p: 1 - p.p },
    { x: 1, p: p.p },
  ],
  range: () => [-0.3, 1.3],
};

export const DISTRIBUTIONS: Record<DistributionId, Distribution> = {
  normal,
  uniform,
  exponential,
  bimodal,
  bernoulli,
};

export const defaultParams = (d: Distribution): Params =>
  Object.fromEntries(d.params.map((s) => [s.key, s.default]));
