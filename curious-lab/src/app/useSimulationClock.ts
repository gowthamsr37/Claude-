import { useCallback, useEffect, useRef, useState } from 'react';
import { autoRate, flightFor } from './speed';

/**
 * Drives the `progress` value consumed by <SamplingLab>. Progress is in
 * sample units; `flight` is the journey length. When the speed changes we
 * shift progress so that the number of landed means never jumps backwards.
 */
export function useSimulationClock(reps: number, rate: number) {
  const [state, setState] = useState({ progress: 0, flight: 1, running: false, time: 0 });
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = ref.current;
      let { progress, flight } = s;
      const end = reps - 1 + flight;
      if (s.running && progress < end) {
        const landed = Math.max(0, progress - flight + 1);
        const r = rate < 0 ? autoRate(landed) : rate;
        const f = flightFor(r);
        progress += dt * r + (f - flight);
        flight = f;
        const newEnd = reps - 1 + flight;
        if (progress >= newEnd) progress = newEnd;
        setState({ progress, flight, running: progress < newEnd, time: s.time + dt });
      } else {
        setState((p) => ({ ...p, time: p.time + dt }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reps, rate]);

  const landed = Math.max(0, Math.min(reps, Math.floor(state.progress - state.flight) + 1));
  const done = landed >= reps;

  const start = useCallback(() => setState((s) => (Math.floor(s.progress - s.flight) + 1 >= reps ? { ...s, progress: 0, flight: 1, running: true } : { ...s, running: true })), [reps]);
  const pause = useCallback(() => setState((s) => ({ ...s, running: false })), []);
  const restart = useCallback((run: boolean) => setState((s) => ({ ...s, progress: 0, flight: 1, running: run })), []);
  /** Keep the same number of landed means (used when n or parameters change). */
  const keepLanded = useCallback((count: number, total: number) => setState((s) => {
    const c = Math.min(count, total);
    return { ...s, flight: 1, progress: c, running: s.running && c < total };
  }), []);
  const finish = useCallback(() => setState((s) => ({ ...s, flight: 1, progress: reps, running: false })), [reps]);

  return { ...state, landed, done, start, pause, restart, keepLanded, finish };
}
