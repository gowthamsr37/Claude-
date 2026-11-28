import type { Distribution, Params } from './distributions';
import { replicateRng } from './rng';
import { mean, sd, skewness, standardError } from './stats';

export type ExperimentConfig = {
  dist: Distribution;
  params: Params;
  /** Observations per sample (n). */
  n: number;
  /** Number of repeated samples (replicates). */
  reps: number;
  seed: number;
};

export type Experiment = ExperimentConfig & {
  /** Sample mean of every replicate, in generation order. */
  means: Float64Array;
  popMean: number;
  popSd: number;
  popSkew: number;
  se: number;
};

/** Draw the n observations of replicate `index`. Deterministic in (seed, index). */
export function drawSample(cfg: ExperimentConfig, index: number): number[] {
  const rng = replicateRng(cfg.seed, index);
  const out = new Array<number>(cfg.n);
  for (let k = 0; k < cfg.n; k++) out[k] = cfg.dist.sample(rng, cfg.params);
  return out;
}

export function runExperiment(cfg: ExperimentConfig): Experiment {
  const means = new Float64Array(cfg.reps);
  for (let i = 0; i < cfg.reps; i++) {
    const rng = replicateRng(cfg.seed, i);
    let s = 0;
    for (let k = 0; k < cfg.n; k++) s += cfg.dist.sample(rng, cfg.params);
    means[i] = s / cfg.n;
  }
  const popSd = cfg.dist.sd(cfg.params);
  return {
    ...cfg,
    means,
    popMean: cfg.dist.mean(cfg.params),
    popSd,
    popSkew: cfg.dist.skewness(cfg.params),
    se: standardError(popSd, cfg.n),
  };
}

export type LiveMetrics = {
  count: number;
  meanOfMeans: number;
  sdOfMeans: number;
  skewOfMeans: number;
  /** Theoretical skewness of the sample mean for iid data: γ / √n. */
  theoreticalSkew: number;
};

export function liveMetrics(exp: Experiment, count: number): LiveMetrics {
  const c = Math.max(0, Math.min(exp.reps, Math.floor(count)));
  return {
    count: c,
    meanOfMeans: mean(exp.means, c),
    sdOfMeans: sd(exp.means, c),
    skewOfMeans: skewness(exp.means, c),
    theoreticalSkew: exp.popSkew / Math.sqrt(exp.n),
  };
}
