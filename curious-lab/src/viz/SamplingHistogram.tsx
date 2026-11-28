import React from 'react';
import type { Bin } from '../engine';
import { normalPdf } from '../engine';
import { theme } from '../theme/theme';
import { Axis } from './Axis';
import type { Rect } from './PopulationChart';
import { linear } from './scales';

type Props = {
  rect: Rect;
  domain: [number, number];
  bins: Bin[];
  yMax: number;
  lattice: boolean;
  fs?: number;
  /** Normal approximation N(center, spread) drawn on the same density scale. */
  normal?: { center: number; spread: number } | null;
  highlightBin?: number;
  highlightGlow?: number;
  color?: string;
  xLabel?: string;
  meanLine?: number | null;
  yLabel?: string;
  normalOpacity?: number;
};

export function SamplingHistogram({ rect, domain, bins, yMax, lattice, fs = 1, normal, highlightBin = -1, highlightGlow = 0, color = theme.role.mean, xLabel, meanLine, yLabel, normalOpacity = 1 }: Props) {
  const sx = linear(domain[0], domain[1], rect.x, rect.x + rect.w);
  const sy = linear(0, yMax, rect.y + rect.h, rect.y);
  const base = rect.y + rect.h;
  const gap = lattice ? 0.18 : 0.08;

  let curve = '';
  if (normal) {
    const N = 260;
    for (let i = 0; i <= N; i++) {
      const x = domain[0] + ((domain[1] - domain[0]) * i) / N;
      const y = Math.max(rect.y - 2, sy(normalPdf(x, normal.center, normal.spread)));
      curve += `${i ? 'L' : 'M'} ${sx(x).toFixed(2)} ${y.toFixed(2)} `;
    }
  }

  return (
    <g>
      <defs>
        <linearGradient id="histfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={theme.cyan} stopOpacity={0.95} />
          <stop offset="100%" stopColor={color} stopOpacity={0.75} />
        </linearGradient>
        <clipPath id={`hclip-${rect.x}-${rect.y}`}>
          <rect x={rect.x} y={rect.y - 4} width={rect.w} height={rect.h + 4} />
        </clipPath>
      </defs>
      <Axis rect={rect} domain={domain} yMax={yMax} fs={fs} yLabel={yLabel ?? "density"} xLabel={xLabel} />
      <g clipPath={`url(#hclip-${rect.x}-${rect.y})`}>
        {bins.map((b, i) => {
          if (b.density <= 0) return null;
          const x0 = sx(b.x0), x1 = sx(b.x1);
          const w = (x1 - x0) * (1 - gap);
          const top = Math.max(rect.y, sy(b.density));
          const hl = i === highlightBin ? highlightGlow : 0;
          return (
            <rect key={i} x={x0 + ((x1 - x0) * gap) / 2} y={top} width={Math.max(0.5, w)} height={base - top}
              rx={Math.min(3 * fs, w / 3)} fill="url(#histfill)" opacity={0.92}
              stroke={hl > 0 ? theme.gold : 'none'} strokeOpacity={hl} strokeWidth={2 * fs} />
          );
        })}
        {normal && <path d={curve} fill="none" stroke={theme.role.theory} strokeWidth={2.6 * fs} strokeDasharray={`${8 * fs} ${5 * fs}`} opacity={0.95 * normalOpacity} />}
        {meanLine != null && (
          <line x1={sx(meanLine)} x2={sx(meanLine)} y1={rect.y} y2={base} stroke={theme.text2} strokeDasharray={`${5 * fs} ${5 * fs}`} strokeWidth={1.5 * fs} />
        )}
      </g>
    </g>
  );
}
