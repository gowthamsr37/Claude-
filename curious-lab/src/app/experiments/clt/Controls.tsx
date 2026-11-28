import React from 'react';
import type { Distribution, DistributionId, Params } from '../../../engine';
import { DISTRIBUTIONS } from '../../../engine';
import { SPEEDS } from './speed';

type Props = {
  dist: Distribution;
  params: Params;
  n: number;
  reps: number;
  speedIdx: number;
  showNormal: boolean;
  standardized: boolean;
  running: boolean;
  done: boolean;
  seed: number;
  onDist(id: DistributionId): void;
  onParam(key: string, v: number): void;
  onN(n: number): void;
  onReps(r: number): void;
  onSpeed(i: number): void;
  onToggleNormal(): void;
  onToggleStandardized(): void;
  onStart(): void;
  onPause(): void;
  onResample(): void;
  onReset(): void;
  onFinish(): void;
};

function Slider({ label, value, min, max, step, onChange, format, id }: { label: string; value: number; min: number; max: number; step: number; onChange(v: number): void; format?: (v: number) => string; id: string }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider">
      <div className="slider-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format ? format(value) : value}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Toggle({ label, on, onClick, hint }: { label: string; on: boolean; onClick(): void; hint: string }) {
  return (
    <button type="button" className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={onClick}>
      <span className="knob" aria-hidden />
      <span><strong>{label}</strong><small>{hint}</small></span>
    </button>
  );
}

export function Controls(p: Props) {
  return (
    <div className="controls">
      <section>
        <h3>Population</h3>
        <div className="dist-picker" role="radiogroup" aria-label="Population distribution">
          {Object.values(DISTRIBUTIONS).map((d) => (
            <button key={d.id} type="button" role="radio" aria-checked={d.id === p.dist.id}
              className={d.id === p.dist.id ? 'active' : ''} onClick={() => p.onDist(d.id)}>
              {d.name}
            </button>
          ))}
        </div>
        <p className="blurb">{p.dist.blurb}</p>
        {p.dist.params.map((s) => (
          <Slider key={s.key} id={`param-${s.key}`} label={s.label} value={p.params[s.key]} min={s.min} max={s.max} step={s.step}
            onChange={(v) => p.onParam(s.key, v)} format={(v) => v.toFixed(s.step < 0.1 ? 2 : 1)} />
        ))}
      </section>

      <section>
        <h3>Experiment</h3>
        <Slider id="n" label="Sample size n" value={p.n} min={1} max={200} step={1} onChange={p.onN} />
        <Slider id="reps" label="Repeated samples" value={p.reps} min={100} max={10000} step={100} onChange={p.onReps}
          format={(v) => v.toLocaleString('en-US')} />
        <Slider id="speed" label="Sampling speed" value={p.speedIdx} min={0} max={SPEEDS.length - 1} step={1} onChange={p.onSpeed}
          format={(v) => SPEEDS[v].label + (SPEEDS[v].rate < 0 ? ' (slow → fast)' : '')} />
      </section>

      <section className="buttons">
        {p.running ? (
          <button type="button" className="btn primary" onClick={p.onPause}>❚❚ Pause</button>
        ) : (
          <button type="button" className="btn primary" onClick={p.onStart}>▶ {p.done ? 'Replay' : 'Start'}</button>
        )}
        <button type="button" className="btn" onClick={p.onFinish} disabled={p.done}>⏭ Complete</button>
        <button type="button" className="btn" onClick={p.onResample}>⟳ Resample</button>
        <button type="button" className="btn ghost" onClick={p.onReset}>Reset</button>
      </section>
      <p className="seed">Seed <code>{p.seed}</code> — the same seed always reproduces the same experiment.</p>

      <section className="toggles">
        <Toggle label="Normal approximation" hint="N(μ, σ/√n) on the same density scale" on={p.showNormal} onClick={p.onToggleNormal} />
        <Toggle label="Standardize means" hint="z = (mean − μ) / (σ/√n)" on={p.standardized} onClick={p.onToggleStandardized} />
      </section>
    </div>
  );
}
