import React, { useMemo } from 'react';
import type { Distribution, Params } from '../engine';
import { createRng, hash32 } from '../engine';
import { theme } from '../theme/theme';
import { Axis } from './Axis';
import { linear } from './scales';

export type Rect = { x: number; y: number; w: number; h: number };

type Props = {
  dist: Distribution;
  params: Params;
  rect: Rect;
  domain: [number, number];
  fs?: number;
  /** Time in seconds; drives the subtle particle shimmer. */
  time?: number;
  particles?: number;
  showMean?: boolean;
  color?: string;
};

/** Height scale of a population chart (shared so samples can be picked from it). */
export function populationScale(dist: Distribution, params: Params, rect: Rect, domain: [number, number]) {
  const sx = linear(domain[0], domain[1], rect.x, rect.x + rect.w);
  let peak = 0;
  if (dist.pmf) peak = Math.max(...dist.pmf(params).map((m) => m.p));
  else for (let i = 0; i <= 400; i++) peak = Math.max(peak, dist.pdf!(domain[0] + ((domain[1] - domain[0]) * i) / 400, params));
  const base = rect.y + rect.h;
  const sy = linear(0, peak * 1.12, base, rect.y);
  /** Height of the pdf/pmf at x (used to place a picked observation under the curve). */
  const heightAt = (x: number) => {
    if (dist.pmf) {
      const m = dist.pmf(params).find((q) => Math.abs(q.x - x) < 1e-9);
      return m ? m.p : 0;
    }
    return dist.pdf!(x, params);
  };
  return { sx, sy, base, peak, heightAt };
}

/** Deterministic vertical jitter in [0.08, 0.92] for particle j. */
export const jitter = (seed: number, j: number) => 0.08 + 0.84 * ((hash32(seed, j) % 10000) / 10000);

export function PopulationChart({ dist, params, rect, domain, fs = 1, time = 0, particles = 240, showMean = true, color = theme.role.population }: Props) {
  const { sx, sy, base, peak, heightAt } = populationScale(dist, params, rect, domain);
  const key = JSON.stringify(params) + dist.id;

  const curve = useMemo(() => {
    if (dist.pmf) return null;
    const N = 240;
    let d = `M ${sx(domain[0])} ${base}`;
    for (let i = 0; i <= N; i++) {
      const x = domain[0] + ((domain[1] - domain[0]) * i) / N;
      d += ` L ${sx(x).toFixed(2)} ${sy(dist.pdf!(x, params)).toFixed(2)}`;
    }
    return d + ` L ${sx(domain[1])} ${base} Z`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, rect.x, rect.y, rect.w, rect.h, domain[0], domain[1]]);

  const dots = useMemo(() => {
    const r = createRng(hash32(777, particles));
    return Array.from({ length: particles }, (_, j) => {
      const x = dist.sample(r, params);
      return { x, u: jitter(31, j), v: jitter(97, j), ph: (hash32(5, j) % 628) / 100 };
    }).filter((d) => d.x >= domain[0] && d.x <= domain[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, particles, domain[0], domain[1]]);

  const mu = dist.mean(params);
  const barW = Math.min(rect.w * 0.16, sx(domain[0] + 0.3) - sx(domain[0]));
  const gid = `popfill-${dist.id}`;

  return (
    <g>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.42} />
          <stop offset="100%" stopColor={color} stopOpacity={0.04} />
        </linearGradient>
      </defs>
      <Axis rect={rect} domain={domain} yMax={peak * 1.12} fs={fs} yLabel={dist.discrete ? 'probability' : 'density'} />
      {curve && <path d={curve} fill={`url(#${gid})`} stroke={color} strokeWidth={2.5 * fs} strokeLinejoin="round" />}
      {dist.pmf?.(params).map((m) => (
        <g key={m.x}>
          <rect x={sx(m.x) - barW / 2} y={sy(m.p)} width={barW} height={base - sy(m.p)} rx={4 * fs} fill={`url(#${gid})`} stroke={color} strokeWidth={2 * fs} />
          <text x={sx(m.x)} y={sy(m.p) - 8 * fs} textAnchor="middle" fill={color} fontSize={13 * fs} fontFamily={theme.font.mono}>
            P(X={m.x}) = {m.p.toFixed(2)}
          </text>
        </g>
      ))}
      {dots.map((d, j) => {
        const h = heightAt(d.x);
        const y = base - (base - sy(h)) * d.u;
        const xx = dist.discrete ? sx(d.x) + (d.v - 0.5) * barW * 0.8 : sx(d.x);
        const tw = 0.45 + 0.35 * Math.sin(time * 1.6 + d.ph);
        return <circle key={j} cx={xx} cy={y} r={1.9 * fs} fill={color} opacity={tw} />;
      })}
      {showMean && (
        <g>
          <line x1={sx(mu)} x2={sx(mu)} y1={rect.y + 4} y2={base} stroke={theme.text2} strokeDasharray={`${5 * fs} ${5 * fs}`} strokeWidth={1.5 * fs} />
          <text x={sx(mu) + 6 * fs} y={dist.discrete ? base - 8 * fs : rect.y + 16 * fs} fill={theme.text2} fontSize={13 * fs} fontFamily={theme.font.mono}>
            μ = {mu.toFixed(2)}
          </text>
        </g>
      )}
    </g>
  );
}
