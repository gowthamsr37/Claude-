import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DistributionId, HistogramResult, Params } from '../engine';
import { DISTRIBUTIONS, defaultParams, histogram, lerpHistogram, liveMetrics, makeBinning, runExperiment } from '../engine';
import { SamplingLab } from '../viz/SamplingLab';
import { brand } from '../theme/theme';
import { Controls } from './Controls';
import { Metrics } from './Metrics';
import { Explainer } from './Explainer';
import { SPEEDS } from './speed';
import { useSimulationClock } from './useSimulationClock';

const DEFAULTS = { dist: 'exponential' as DistributionId, n: 5, reps: 2000, seed: 2026, speedIdx: 0 };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(1100);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function App() {
  const [distId, setDistId] = useState<DistributionId>(DEFAULTS.dist);
  const [paramsById, setParamsById] = useState<Record<string, Params>>(() =>
    Object.fromEntries(Object.values(DISTRIBUTIONS).map((d) => [d.id, defaultParams(d)])));
  const [n, setN] = useState(DEFAULTS.n);
  const [reps, setReps] = useState(DEFAULTS.reps);
  const [seed, setSeed] = useState(DEFAULTS.seed);
  const [speedIdx, setSpeedIdx] = useState(DEFAULTS.speedIdx);
  const [showNormal, setShowNormal] = useState(false);
  const [standardized, setStandardized] = useState(false);

  const dist = DISTRIBUTIONS[distId];
  const params = paramsById[distId];
  const exp = useMemo(() => runExperiment({ dist, params, n, reps, seed }), [dist, params, n, reps, seed]);
  const clock = useSimulationClock(reps, SPEEDS[speedIdx].rate);
  const live = useMemo(() => liveMetrics(exp, clock.landed), [exp, clock.landed]);

  // When the experiment is recomputed (n / parameters changed), keep the same
  // number of collected means and tween the bars from the old histogram.
  const prev = useRef<{ exp: typeof exp; landed: number } | null>(null);
  const [tween, setTween] = useState<{ from: HistogramResult; t0: number } | null>(null);
  const [, force] = useState(0);
  useEffect(() => {
    const p = prev.current;
    if (p && p.exp !== exp) {
      const keepStructure = p.exp.dist === exp.dist && p.exp.reps === exp.reps;
      if (keepStructure && p.landed > 0) {
        const from = histogram(p.exp.means, p.landed, makeBinning(p.exp, standardized), standardized ? (x) => (x - p.exp.popMean) / p.exp.se : undefined);
        setTween({ from, t0: performance.now() });
        clock.keepLanded(p.landed, exp.reps);
      } else {
        clock.restart(false);
      }
    }
    prev.current = { exp, landed: clock.landed };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exp]);
  useEffect(() => { if (prev.current) prev.current.landed = clock.landed; }, [clock.landed]);

  let histOverride: HistogramResult | undefined;
  if (tween) {
    const t = Math.min(1, (performance.now() - tween.t0) / 550);
    const to = histogram(exp.means, clock.landed, makeBinning(exp, standardized), standardized ? (x) => (x - exp.popMean) / exp.se : undefined);
    const e = 1 - Math.pow(1 - t, 3);
    histOverride = lerpHistogram(tween.from, to, e) ?? undefined;
    if (t >= 1) setTimeout(() => setTween(null), 0);
    else requestAnimationFrame(() => force((x) => x + 1));
  }

  const [labRef, labW] = useWidth<HTMLDivElement>();
  const layout = labW >= 860 ? 'wide' : 'tall';
  const W = layout === 'wide' ? 1280 : 470;
  const H = layout === 'wide' ? 470 : 860;
  const fs = layout === 'wide' ? 1.1 : 1.05;

  const reset = () => {
    setDistId(DEFAULTS.dist); setN(DEFAULTS.n); setReps(DEFAULTS.reps); setSeed(DEFAULTS.seed);
    setSpeedIdx(DEFAULTS.speedIdx); setShowNormal(false); setStandardized(false);
    setParamsById(Object.fromEntries(Object.values(DISTRIBUTIONS).map((d) => [d.id, defaultParams(d)])));
    prev.current = null;
    clock.restart(false);
  };

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>
            <svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="15" fill="none" stroke="#38BDF8" strokeWidth="2" /><path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </span>
          <div>
            <strong>{brand.name}</strong>
            <span>{brand.product}</span>
          </div>
        </div>
        <span className="episode">Episode 01</span>
      </header>

      <section className="hero">
        <p className="kicker">Curious Lab · Experiment 01 · {brand.motto}</p>
        <h1>The Central Limit Theorem</h1>
        <p className="lede">Welcome to the lab. Draw samples from a population that looks nothing like a bell curve. Average each one. Watch what the <em>averages</em> do.</p>
      </section>

      <main className="workspace">
        <div className="lab-card">
          <div className="lab" ref={labRef} style={{ aspectRatio: `${W} / ${H}` }}>
            <SamplingLab exp={exp} progress={clock.progress} flight={clock.flight} width={W} height={H} layout={layout}
              showNormal={showNormal} standardized={standardized} fs={fs} time={clock.time} histOverride={histOverride} />
          </div>
          <Metrics exp={exp} live={live} />
        </div>
        <aside className="panel">
          <Controls dist={dist} params={params} n={n} reps={reps} speedIdx={speedIdx} showNormal={showNormal} standardized={standardized}
            running={clock.running} done={clock.done} seed={seed}
            onDist={(id) => { setDistId(id); }}
            onParam={(k, v) => setParamsById((s) => {
              const next = { ...s[distId], [k]: v };
              return { ...s, [distId]: dist.normalize ? dist.normalize(next) : next };
            })}
            onN={setN} onReps={setReps} onSpeed={setSpeedIdx}
            onToggleNormal={() => setShowNormal((x) => !x)} onToggleStandardized={() => setStandardized((x) => !x)}
            onStart={clock.start} onPause={clock.pause}
            onResample={() => { setSeed((s) => ((Math.imul(s, 1664525) + 1013904223) >>> 0) % 1_000_000); prev.current = null; clock.restart(true); }}
            onReset={reset} onFinish={clock.finish} />
        </aside>
      </main>

      <Explainer />
      <footer className="foot">{brand.name} · {brand.handle} · {brand.product} · Episode 01</footer>
    </div>
  );
}
