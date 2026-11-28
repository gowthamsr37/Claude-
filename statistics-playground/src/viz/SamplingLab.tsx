import React, { useMemo } from 'react';
import type { Experiment, HistogramResult } from '../engine';
import { drawSample, hash32, histogram, makeBinning, maxDensity } from '../engine';
import { theme } from '../theme/theme';
import { PopulationChart, populationScale, jitter, type Rect } from './PopulationChart';
import { SamplingHistogram } from './SamplingHistogram';
import { clamp, easeInOut, easeOut, fmt, lerp, linear } from './scales';

export type LabLayout = 'wide' | 'tall';

export type SamplingLabProps = {
  exp: Experiment;
  /**
   * Animation clock in "sample units": replicate j starts its journey at
   * progress = j and lands in the histogram at progress = j + flight.
   */
  progress: number;
  /** How many sample-units one journey lasts (1 = one sample at a time). */
  flight: number;
  width: number;
  height: number;
  layout: LabLayout;
  showNormal: boolean;
  standardized: boolean;
  fs?: number;
  time?: number;
  /** Optional fixed y-max for the sampling histogram (video tweening). */
  yMaxOverride?: number;
  /** Optional replacement bins (e.g. a tween between two real histograms). */
  histOverride?: HistogramResult;
  showSamplePanel?: boolean;
  titles?: boolean;
  /** Stop showing observation particles above this flight length. */
  detailFlightLimit?: number;
  /** Hide the small 'n / N means' counter. */
  hideCounter?: boolean;
  normalOpacity?: number;
};

const MAX_FLYING = 90;
const MAX_DOTS_IN_SAMPLE = 200;

/** Where each panel sits. */
function panels(layout: LabLayout, W: number, H: number, fs: number, showB: boolean) {
  const padL = 54 * fs, padR = 22 * fs, padT = 44 * fs, padB = 40 * fs;
  if (layout === 'wide') {
    const gapX = 70 * fs;
    const inner = W - padL - padR - gapX * 2;
    const wa = inner * 0.36, wb = inner * 0.24, wc = inner * 0.4;
    const h = H - padT - padB;
    return {
      A: { x: padL, y: padT, w: wa, h },
      B: { x: padL + wa + gapX, y: padT + h * 0.22, w: wb, h: h * 0.56 },
      C: { x: padL + wa + wb + gapX * 2, y: padT, w: wc, h },
    };
  }
  const gapY = 74 * fs;
  const inner = H - padT - padB - gapY * (showB ? 2 : 1);
  const ha = inner * (showB ? 0.3 : 0.42), hb = showB ? inner * 0.18 : 0, hc = inner - ha - hb;
  const w = W - padL - padR;
  return {
    A: { x: padL, y: padT, w, h: ha },
    B: { x: padL, y: padT + ha + gapY, w, h: hb },
    C: { x: padL, y: padT + ha + gapY * (showB ? 2 : 1) + hb, w, h: hc },
  };
}

export function SamplingLab(props: SamplingLabProps) {
  const { exp, progress, flight, width: W, height: H, layout, showNormal, standardized, fs = 1, time = 0, yMaxOverride, histOverride, showSamplePanel = true, titles = true, detailFlightLimit = 2.5, hideCounter = false, normalOpacity = 1 } = props;
  const { A, B, C } = panels(layout, W, H, fs, showSamplePanel);
  const popDomain = exp.dist.range(exp.params);
  const binning = useMemo(() => makeBinning(exp, standardized), [exp, standardized]);
  const toZ = (x: number) => (x - exp.popMean) / exp.se;
  const tf = standardized ? toZ : undefined;

  const full = useMemo(() => histogram(exp.means, exp.reps, binning, tf), [exp, binning, standardized]);
  const theoryPeak = standardized ? 0.3989 : 1 / (exp.se * Math.sqrt(2 * Math.PI));
  const yMax = yMaxOverride ?? Math.max(maxDensity(full), showNormal ? theoryPeak : 0) * 1.15;

  const fl = Math.max(1, flight);
  const landed = Math.max(0, Math.min(exp.reps, Math.floor(progress - fl) + 1));
  const hist = histOverride ?? histogram(exp.means, landed, binning, tf, exp.reps);

  const pop = populationScale(exp.dist, exp.params, A, popDomain);
  const sxB = linear(popDomain[0], popDomain[1], B.x, B.x + B.w);
  const cDomain = binning.domain;
  const sxC = linear(cDomain[0], cDomain[1], C.x, C.x + C.w);
  const syC = linear(0, yMax, C.y + C.h, C.y);
  const binOf = (v: number) => {
    const e = binning.edges;
    if (v < e[0] || v >= e[e.length - 1]) return -1;
    let lo = 0, hi = e.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (e[m] <= v) lo = m; else hi = m; }
    return lo;
  };

  // Samples currently in flight.
  const newest = Math.min(exp.reps - 1, Math.ceil(progress) - 1);
  const oldest = Math.max(0, landed);
  const inFlight: number[] = [];
  if (!histOverride && newest >= oldest) {
    const stride = Math.max(1, Math.ceil((newest - oldest + 1) / MAX_FLYING));
    for (let j = newest; j >= oldest; j -= stride) inFlight.push(j);
  }
  const detailed = fl <= detailFlightLimit;
  const focus = inFlight.length ? inFlight[0] : landed > 0 ? landed - 1 : -1;
  const focusPhase = focus >= 0 && inFlight.length ? clamp((progress - focus) / fl) : 1;
  const focusSample = useMemo(() => (focus >= 0 ? drawSample(exp, focus) : []), [exp, focus]);
  const focusMean = focus >= 0 ? exp.means[focus] : NaN;

  // Most recent landing for the bin glow.
  const lastLanded = landed - 1;
  const glow = lastLanded >= 0 && !histOverride ? clamp(1 - (progress - (lastLanded + fl)) / Math.max(0.6, fl * 0.8)) : 0;
  const glowBin = lastLanded >= 0 ? binOf(tf ? tf(exp.means[lastLanded]) : exp.means[lastLanded]) : -1;

  // Positions inside the sample container B (a mini number line).
  const bBase = B.y + B.h - 6 * fs;
  const dotR = (exp.n > 60 ? 3 : exp.n > 20 ? 4.2 : 6.5) * fs;
  const stackPos = (sample: number[]) => {
    // simple dot-plot stacking by pixel column
    const cols = new Map<number, number>();
    const colW = dotR * 2.1;
    const raw = sample.map((v) => {
      const cx = sxB(Math.max(popDomain[0], Math.min(popDomain[1], v)));
      const col = Math.round(cx / colW);
      const k = cols.get(col) ?? 0;
      cols.set(col, k + 1);
      return { col, k };
    });
    const tallest = Math.max(1, ...cols.values());
    const step = Math.min(dotR * 2.05, (B.h * 0.78 - dotR) / Math.max(1, tallest - 1));
    return raw.map(({ col, k }) => ({ x: col * colW, y: bBase - dotR - k * step }));
  };

  const popPos = (v: number, j: number, k: number) => {
    const x = Math.max(popDomain[0], Math.min(popDomain[1], v));
    const h = pop.heightAt(exp.dist.discrete ? Math.round(x) : x);
    const u = jitter(hash32(j, 17), k);
    return { x: pop.sx(x), y: pop.base - (pop.base - pop.sy(h)) * u };
  };

  const meanTarget = (j: number) => {
    const v = tf ? tf(exp.means[j]) : exp.means[j];
    const b = binOf(v);
    const xx = b >= 0 ? sxC((binning.edges[b] + binning.edges[b + 1]) / 2) : sxC(Math.max(cDomain[0], Math.min(cDomain[1], v)));
    const top = b >= 0 ? Math.max(C.y, syC(hist.bins[b].density)) : C.y + C.h;
    return { x: xx, y: top - 4 * fs };
  };

  const particles: React.ReactNode[] = [];
  const meanStart = (j: number) => showSamplePanel
    ? { x: sxB(Math.max(popDomain[0], Math.min(popDomain[1], exp.means[j]))), y: B.y + B.h * 0.25 }
    : { x: pop.sx(Math.max(popDomain[0], Math.min(popDomain[1], exp.means[j]))), y: pop.base };

  {
    for (const j of inFlight) {
      const t = clamp((progress - j) / fl);
      const s = meanStart(j);
      const e = meanTarget(j);
      const showObs = showSamplePanel && detailed && j === focus;
      const mStart = showSamplePanel && detailed ? 0.62 : 0.0;
      if (t >= mStart) {
        const u = easeInOut(clamp((t - mStart) / (1 - mStart)));
        const x = lerp(s.x, e.x, u);
        const y = lerp(s.y, e.y, u) - Math.sin(Math.PI * u) * (layout === 'tall' ? 30 : 60) * fs;
        particles.push(
          <g key={`m${j}`}>
            <circle cx={x} cy={y} r={(showObs ? 9 : 5) * fs} fill={theme.role.mean} opacity={0.25} />
            <circle cx={x} cy={y} r={(showObs ? 5 : 3) * fs} fill={theme.cyan} stroke={theme.text} strokeWidth={showObs ? 1.5 * fs : 0} />
          </g>,
        );
      }
    }
  }

  // Observation particles for the focused sample.
  const obsNodes: React.ReactNode[] = [];
  let meanReveal = 0;
  if (showSamplePanel && focus >= 0) {
    const sample = focusSample.slice(0, MAX_DOTS_IN_SAMPLE);
    const targets = stackPos(sample);
    const nObs = sample.length;
    const animating = detailed && inFlight.length > 0 && focus === inFlight[0];
    meanReveal = animating ? clamp((focusPhase - 0.42) / 0.16) : 1;
    sample.forEach((v, k) => {
      let x: number, y: number, r = dotR;
      if (animating) {
        const s0 = (0.32 * k) / Math.max(1, nObs - 1);
        const u = easeOut(clamp((focusPhase - s0) / 0.12));
        const p0 = popPos(v, focus, k);
        const p1 = targets[k];
        x = lerp(p0.x, p1.x, u);
        y = lerp(p0.y, p1.y, u) - Math.sin(Math.PI * u) * 40 * fs;
        r = lerp(3.5 * fs, dotR, u);
        if (u <= 0) {
          // highlight pulse at the picked population point before it leaves
          const pre = clamp((focusPhase - (s0 - 0.06)) / 0.06);
          if (pre <= 0) return;
          obsNodes.push(<circle key={`p${k}`} cx={x} cy={y} r={(4 + 6 * pre) * fs} fill="none" stroke={theme.gold} opacity={pre} strokeWidth={1.5 * fs} />);
          return;
        }
      } else {
        x = targets[k].x;
        y = targets[k].y;
      }
      obsNodes.push(<circle key={`o${k}`} cx={x} cy={y} r={r} fill={theme.role.observation} opacity={0.95} />);
    });
  }

  const meanX = sxB(Math.max(popDomain[0], Math.min(popDomain[1], focusMean)));
  const tSize = 14 * fs;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }} role="img"
      aria-label={`Simulation: ${exp.dist.name} population, samples of size ${exp.n}, ${landed} sample means collected`}>
      {titles && (
        <g fontFamily={theme.font.display} fontWeight={600} letterSpacing={1.5 * fs} fontSize={tSize}>
          <text x={A.x} y={A.y - 26 * fs} fill={theme.role.population}>A · POPULATION <tspan fill={theme.text2} fontWeight={400}>({exp.dist.name.toUpperCase()})</tspan></text>
          {showSamplePanel && <text x={B.x} y={B.y - 26 * fs} fill={theme.role.observation}>B · ONE SAMPLE OF n = {exp.n}</text>}
          <text x={C.x} y={C.y - 26 * fs} fill={theme.cyan}>C · {standardized ? 'STANDARDIZED MEANS' : 'SAMPLE MEANS'}{!showSamplePanel ? ` · n = ${exp.n}` : ''}</text>
          <text x={C.x + C.w} y={C.y - 26 * fs} fill={theme.text2} textAnchor="end" fontWeight={400} fontSize={13 * fs} fontFamily={theme.font.mono} opacity={hideCounter ? 0 : 1}>{landed.toLocaleString('en-US')} / {exp.reps.toLocaleString('en-US')} means</text>
        </g>
      )}
      <PopulationChart dist={exp.dist} params={exp.params} rect={A} domain={popDomain} fs={fs} time={time} />

      {showSamplePanel && (
        <g>
          <rect x={B.x - 10 * fs} y={B.y - 10 * fs} width={B.w + 20 * fs} height={B.h + 16 * fs} rx={14 * fs} fill={theme.bg2} stroke={theme.gridStrong} />
          <line x1={B.x} x2={B.x + B.w} y1={bBase + dotR + 1} y2={bBase + dotR + 1} stroke={theme.gridStrong} />
          {Number.isFinite(focusMean) && meanReveal > 0 && (
            <g opacity={meanReveal}>
              <line x1={meanX} x2={meanX} y1={B.y + 4 * fs} y2={bBase + dotR} stroke={theme.cyan} strokeWidth={2.5 * fs} />
              <text x={Math.min(B.x + B.w - 4, Math.max(B.x + 4, meanX))} y={B.y + 2 * fs} fill={theme.cyan} fontFamily={theme.font.mono} fontSize={15 * fs}
                textAnchor={meanX > B.x + B.w * 0.6 ? 'end' : 'start'} dx={meanX > B.x + B.w * 0.6 ? -8 * fs : 8 * fs}>
                <tspan textDecoration="overline">x</tspan> = {fmt(focusMean, 3)}
              </text>
            </g>
          )}
          {obsNodes}
        </g>
      )}

      <SamplingHistogram rect={C} domain={cDomain} bins={hist.bins} yMax={yMax} lattice={binning.lattice} fs={fs}
        normal={showNormal ? (standardized ? { center: 0, spread: 1 } : { center: exp.popMean, spread: exp.se }) : null}
        highlightBin={glowBin} highlightGlow={glow} normalOpacity={normalOpacity} meanLine={standardized ? 0 : exp.popMean}
        yLabel={landed < exp.reps && !histOverride ? `density · grows to N = ${exp.reps.toLocaleString('en-US')}` : 'density'}
        xLabel={standardized ? 'z = (mean − μ) / (σ/√n)' : 'sample mean'} />
      {hist.offscale > 0 && (
        <text x={C.x + C.w} y={C.y + 14 * fs} textAnchor="end" fill={theme.text2} fontFamily={theme.font.mono} fontSize={11 * fs}>
          {hist.offscale} off-scale
        </text>
      )}
      {particles}
    </svg>
  );
}
