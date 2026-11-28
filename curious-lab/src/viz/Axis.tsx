import React from 'react';
import { theme } from '../theme/theme';
import { fmtTick, linear, niceTicks } from './scales';
import type { Rect } from './PopulationChart';

type Props = { rect: Rect; domain: [number, number]; yMax: number; fs?: number; yLabel?: string; xLabel?: string; yTicks?: boolean };

export function Axis({ rect, domain, yMax, fs = 1, yLabel, xLabel, yTicks = true }: Props) {
  const sx = linear(domain[0], domain[1], rect.x, rect.x + rect.w);
  const sy = linear(0, yMax, rect.y + rect.h, rect.y);
  const xt = niceTicks(domain[0], domain[1], rect.w / (90 * fs));
  const yt = niceTicks(0, yMax, 4).filter((v) => v > 0);
  const base = rect.y + rect.h;
  return (
    <g fontFamily={theme.font.mono} fontSize={12 * fs} fill={theme.text2}>
      {yTicks &&
        yt.map((v) => (
          <g key={v}>
            <line x1={rect.x} x2={rect.x + rect.w} y1={sy(v)} y2={sy(v)} stroke={theme.grid} />
            <text x={rect.x - 6 * fs} y={sy(v) + 4 * fs} textAnchor="end">
              {fmtTick(v)}
            </text>
          </g>
        ))}
      {xt.map((v) => (
        <g key={v}>
          <line x1={sx(v)} x2={sx(v)} y1={rect.y} y2={base} stroke={theme.grid} />
          <text x={sx(v)} y={base + 17 * fs} textAnchor="middle">
            {fmtTick(v)}
          </text>
        </g>
      ))}
      <line x1={rect.x} x2={rect.x + rect.w} y1={base} y2={base} stroke={theme.gridStrong} strokeWidth={1.5} />
      {yLabel && (
        <text x={rect.x} y={rect.y - 8 * fs} fontSize={11 * fs} letterSpacing={1}>
          {yLabel.toUpperCase()}
        </text>
      )}
      {xLabel && (
        <text x={rect.x + rect.w} y={base + 34 * fs} textAnchor="end" fontSize={11 * fs} letterSpacing={1}>
          {xLabel}
        </text>
      )}
    </g>
  );
}
