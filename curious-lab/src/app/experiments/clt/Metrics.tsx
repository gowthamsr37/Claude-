import React from 'react';
import { XB } from './XB';
import type { Experiment, LiveMetrics } from '../../../engine';
import { fmt } from '../../../viz/scales';

function Metric({ label, value, sub, tone }: { label: React.ReactNode; value: string; sub?: string; tone?: 'cyan' | 'gold' | 'blue' }) {
  return (
    <div className={`metric ${tone ?? ''}`}>
      <span className="m-label">{label}</span>
      <span className="m-value">{value}</span>
      {sub && <span className="m-sub">{sub}</span>}
    </div>
  );
}

export function Metrics({ exp, live }: { exp: Experiment; live: LiveMetrics }) {
  const ratio = live.sdOfMeans / exp.se;
  return (
    <div className="metrics" aria-live="polite">
      <div className="metric-group">
        <h4>Population <em>(fixed)</em></h4>
        <Metric tone="cyan" label="Mean μ" value={fmt(exp.popMean, 3)} />
        <Metric tone="cyan" label="Std. dev. σ" value={fmt(exp.popSd, 3)} />
        <Metric tone="cyan" label="Skewness γ" value={fmt(exp.popSkew, 2)} />
      </div>
      <div className="metric-group">
        <h4>Design</h4>
        <Metric tone="gold" label="Sample size n" value={String(exp.n)} />
        <Metric tone="gold" label="Repeated samples" value={`${live.count.toLocaleString('en-US')}`} sub={`of ${exp.reps.toLocaleString('en-US')}`} />
      </div>
      <div className="metric-group">
        <h4>Sample means <em>(simulated vs. theory)</em></h4>
        <Metric tone="blue" label={<>Mean of <XB /></>} value={fmt(live.meanOfMeans, 3)} sub={`theory μ = ${fmt(exp.popMean, 3)}`} />
        <Metric tone="blue" label={<>SD of <XB /></>} value={fmt(live.sdOfMeans, 3)} sub={Number.isFinite(ratio) ? `${fmt(ratio * 100, 1)}% of SE` : 'needs ≥ 2 means'} />
        <Metric tone="blue" label="Standard error σ/√n" value={fmt(exp.se, 3)} sub={`${fmt(exp.popSd, 3)} / √${exp.n}`} />
        <Metric tone="blue" label={<>Skewness of <XB /></>} value={fmt(live.skewOfMeans, 2)} sub={`theory γ/√n = ${fmt(live.theoreticalSkew, 2)}`} />
      </div>
    </div>
  );
}
