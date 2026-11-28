import React from 'react';
import { theme } from '../theme/theme';
import { fmtTick, linear, niceTicks } from './scales';

export type Series = { values: ArrayLike<number>; color: string; width?: number; opacity?: number; label?: string };
export type RefLine = { y: number; color: string; label: string };

type Props = {
  series: Series[];
  refs?: RefLine[];
  /** Number of points to show (x runs 1..count). */
  count: number;
  xMax: number;
  yDomain: [number, number];
  width?: number;
  height?: number;
  xLabel?: string;
  yLabel?: string;
  yFormat?: (v: number) => string;
};

/** Lightweight SVG line chart (downsamples long series to ~500 points). */
export function LineChart({ series, refs = [], count, xMax, yDomain, width = 640, height = 300, xLabel, yLabel, yFormat = fmtTick }: Props) {
  const m = { l: 56, r: 16, t: 22, b: 40 };
  const sx = linear(0, Math.max(1, xMax), m.l, width - m.r);
  const sy = linear(yDomain[0], yDomain[1], height - m.b, m.t);
  const xt = niceTicks(0, xMax, 5);
  const yt = niceTicks(yDomain[0], yDomain[1], 5);
  const path = (v: ArrayLike<number>) => {
    const n = Math.min(count, v.length);
    if (n < 1) return '';
    const step = Math.max(1, Math.floor(n / 500));
    let d = '';
    for (let i = 0; i < n; i += step) d += `${d ? 'L' : 'M'}${sx(i + 1).toFixed(1)},${sy(Math.max(yDomain[0], Math.min(yDomain[1], v[i]))).toFixed(1)}`;
    d += `L${sx(n).toFixed(1)},${sy(Math.max(yDomain[0], Math.min(yDomain[1], v[n - 1]))).toFixed(1)}`;
    return d;
  };
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={yLabel ?? 'chart'} style={{ display: 'block' }}>
      <g fontFamily={theme.font.mono} fontSize={11} fill={theme.text2}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={width - m.r} y1={sy(v)} y2={sy(v)} stroke={theme.grid} />
            <text x={m.l - 6} y={sy(v) + 4} textAnchor="end">{yFormat(v)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <text key={v} x={sx(v)} y={height - m.b + 16} textAnchor="middle">{v.toLocaleString('en-US')}</text>
        ))}
        <line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke={theme.gridStrong} />
        {xLabel && <text x={width - m.r} y={height - 6} textAnchor="end">{xLabel}</text>}
        {yLabel && <text x={m.l} y={12}>{yLabel}</text>}
      </g>
      {refs.map((r) => (
        <g key={r.label}>
          <line x1={m.l} x2={width - m.r} y1={sy(r.y)} y2={sy(r.y)} stroke={r.color} strokeDasharray="6 5" strokeWidth={1.5} opacity={0.85} />
          <text x={width - m.r - 4} y={sy(r.y) - 6} textAnchor="end" fill={r.color} fontFamily={theme.font.mono} fontSize={11}>{r.label}</text>
        </g>
      ))}
      {series.map((s, i) => (
        <path key={i} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.5} opacity={s.opacity ?? 1} strokeLinejoin="round" />
      ))}
    </svg>
  );
}
