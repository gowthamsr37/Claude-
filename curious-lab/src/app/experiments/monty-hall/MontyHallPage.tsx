import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRng, hostOpens, simulateMonty } from '../../../engine';
import { theme } from '../../../theme/theme';
import { LineChart } from '../../../viz/LineChart';

type Phase = 'pick' | 'decide' | 'done';
type Record = { played: number; won: number };

const Car = () => (
  <svg viewBox="0 0 64 36" width="70%" aria-label="car">
    <path d="M6 26 L10 15 Q12 10 18 10 L40 10 Q46 10 50 15 L56 19 Q60 20 60 24 L60 27 L6 27 Z" fill={theme.gold} />
    <path d="M18 13 L38 13 L45 19 L14 19 Z" fill="#0D213B" opacity="0.65" />
    <circle cx="18" cy="28" r="5" fill="#0B1220" stroke={theme.gold} strokeWidth="2" /><circle cx="47" cy="28" r="5" fill="#0B1220" stroke={theme.gold} strokeWidth="2" />
  </svg>
);
const Goat = () => (
  <svg viewBox="0 0 64 40" width="62%" aria-label="goat">
    <ellipse cx="30" cy="22" rx="16" ry="9" fill="#94A3B8" />
    <path d="M44 18 Q52 12 54 18 Q56 24 48 25 Z" fill="#94A3B8" /><path d="M50 13 Q48 6 44 6 M53 13 Q55 6 58 7" stroke="#CBD5E1" strokeWidth="2" fill="none" />
    {[18, 24, 36, 42].map((x) => <rect key={x} x={x} y={28} width="3" height="10" rx="1.5" fill="#94A3B8" />)}
  </svg>
);

function Door({ i, open, content, picked, offered, onClick, disabled }: { i: number; open: boolean; content: 'car' | 'goat'; picked: boolean; offered: boolean; onClick(): void; disabled: boolean }) {
  return (
    <button type="button" className={`door ${open ? 'open' : ''} ${picked ? 'picked' : ''} ${offered ? 'offered' : ''}`} onClick={onClick} disabled={disabled} aria-label={`Door ${i + 1}${open ? `, ${content}` : ''}`}>
      <span className="door-prize">{content === 'car' ? <Car /> : <Goat />}</span>
      <span className="door-panel"><span className="door-num">{i + 1}</span><span className="door-knob" /></span>
      {picked && <span className="door-tag">your pick</span>}
    </button>
  );
}

function Game() {
  const rng = useMemo(() => createRng((Date.now() ^ 0x5bd1e995) >>> 0), []);
  const [car, setCar] = useState(() => Math.floor(rng.next() * 3));
  const [phase, setPhase] = useState<Phase>('pick');
  const [pick, setPick] = useState(-1);
  const [offered, setOffered] = useState(-1);
  const [opened, setOpened] = useState<number[]>([]);
  const [final, setFinal] = useState(-1);
  const [stay, setStay] = useState<Record>({ played: 0, won: 0 });
  const [sw, setSw] = useState<Record>({ played: 0, won: 0 });

  const choose = (d: number) => {
    if (phase !== 'pick') return;
    const h = hostOpens(rng, 3, car, d);
    setPick(d); setOffered(h.offered); setOpened(h.opened); setPhase('decide');
  };
  const decide = (switchDoor: boolean) => {
    const f = switchDoor ? offered : pick;
    setFinal(f); setPhase('done');
    const won = f === car ? 1 : 0;
    (switchDoor ? setSw : setStay)((r) => ({ played: r.played + 1, won: r.won + won }));
  };
  const again = () => { setCar(Math.floor(rng.next() * 3)); setPick(-1); setOffered(-1); setOpened([]); setFinal(-1); setPhase('pick'); };

  const msg = phase === 'pick' ? 'Behind one door is a car. Behind the other two, goats. Pick a door.'
    : phase === 'decide' ? `The host, who knows where the car is, opens door ${opened.map((d) => d + 1).join(', ')}: a goat. Do you stay with door ${pick + 1}, or switch to door ${offered + 1}?`
    : final === car ? `You ${final === pick ? 'stayed' : 'switched'} and won the car.` : `You ${final === pick ? 'stayed' : 'switched'} and got a goat. The car was behind door ${car + 1}.`;
  const pct = (r: Record) => (r.played ? `${Math.round((100 * r.won) / r.played)}%` : '—');

  return (
    <div className="card game">
      <h2>Play the game</h2>
      <p className={`game-msg ${phase === 'done' ? (final === car ? 'win' : 'lose') : ''}`} aria-live="polite">{msg}</p>
      <div className="doors">
        {[0, 1, 2].map((i) => (
          <Door key={i} i={i} content={i === car ? 'car' : 'goat'} open={phase === 'done' || opened.includes(i)} picked={i === (phase === 'done' ? final : pick)}
            offered={phase === 'decide' && i === offered} disabled={phase !== 'pick'} onClick={() => choose(i)} />
        ))}
      </div>
      <div className="game-actions">
        {phase === 'decide' && (<>
          <button type="button" className="btn" onClick={() => decide(false)}>Stay with door {pick + 1}</button>
          <button type="button" className="btn primary" onClick={() => decide(true)}>Switch to door {offered + 1}</button>
        </>)}
        {phase === 'done' && <button type="button" className="btn primary" onClick={again}>Play again</button>}
      </div>
      <div className="tally">
        <div><span>When you stayed</span><strong>{stay.won} / {stay.played}</strong><em>{pct(stay)} won</em></div>
        <div><span>When you switched</span><strong className="gold">{sw.won} / {sw.played}</strong><em>{pct(sw)} won</em></div>
      </div>
      <p className="hint">Play 10 or 20 rounds and compare the two rows. Then let the simulator play 10,000.</p>
    </div>
  );
}

function Simulator() {
  const [doors, setDoors] = useState(3);
  const [games, setGames] = useState(3000);
  const [seed, setSeed] = useState(2026);
  const sim = useMemo(() => simulateMonty(seed, games, doors), [seed, games, doors]);
  const [shown, setShown] = useState(games);
  const raf = useRef(0);
  const run = () => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / 2600);
      setShown(Math.max(1, Math.round(games * (u * u))));
      if (u < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => { setShown(games); }, [sim, games]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const rate = (w: Uint32Array) => Float64Array.from(w, (v, i) => v / (i + 1));
  const stayRate = useMemo(() => rate(sim.stayWins), [sim]);
  const switchRate = useMemo(() => rate(sim.switchWins), [sim]);
  const n = Math.min(shown, games);
  return (
    <div className="card sim">
      <h2>Let the computer play</h2>
      <p className="muted">Both strategies play the <em>same</em> {games.toLocaleString('en-US')} games, so the only difference is the final decision.</p>
      <div className="sim-controls">
        <label className="field"><span>Doors <output>{doors}</output></span><input type="range" min={3} max={10} value={doors} style={{ ['--pct' as string]: `${(100 * (doors - 3)) / (10 - 3)}%` }} onChange={(e) => setDoors(Number(e.target.value))} /></label>
        <label className="field"><span>Games <output>{games.toLocaleString('en-US')}</output></span><input type="range" min={100} max={10000} step={100} value={games} style={{ ['--pct' as string]: `${(100 * (games - 100)) / (10000 - 100)}%` }} onChange={(e) => setGames(Number(e.target.value))} /></label>
        <div className="sim-buttons">
          <button type="button" className="btn primary" onClick={run}>▶ Run simulation</button>
          <button type="button" className="btn" onClick={() => setSeed((s) => (Math.imul(s, 1664525) + 1013904223) >>> 0)}>⟳ New games</button>
        </div>
      </div>
      <LineChart count={n} xMax={games} yDomain={[0, 1]} yFormat={(v) => `${Math.round(v * 100)}%`} yLabel="WIN RATE SO FAR" xLabel="games played"
        series={[{ values: stayRate, color: theme.cyan }, { values: switchRate, color: theme.gold }]}
        refs={[{ y: sim.theoryStay, color: theme.cyan, label: `theory: stay = 1/${doors}` }, { y: sim.theorySwitch, color: theme.gold, label: `theory: switch = ${doors - 1}/${doors}` }]} />
      <div className="tally">
        <div><span>Always stay</span><strong>{(100 * stayRate[n - 1]).toFixed(1)}%</strong><em>theory {(100 * sim.theoryStay).toFixed(1)}%</em></div>
        <div><span>Always switch</span><strong className="gold">{(100 * switchRate[n - 1]).toFixed(1)}%</strong><em>theory {(100 * sim.theorySwitch).toFixed(1)}%</em></div>
      </div>
    </div>
  );
}

export function MontyHallPage() {
  return (
    <div className="page-body">
      <section className="hero">
        <p className="kicker" style={{ color: theme.gold }}>Curious Lab · Experiment 02</p>
        <h1>The Monty Hall Problem</h1>
        <p className="lede">Three doors, one car, two goats. You pick a door, the host opens another one with a goat behind it, and offers you a switch. Most people say it doesn't matter. Play it and find out.</p>
      </section>
      <div className="two-col">
        <Game />
        <Simulator />
      </div>
      <div className="explainer">
        <div className="card"><h3>Your first pick</h3><p>With three doors, your first pick is right <strong>1 time in 3</strong>. Nothing the host does afterwards can change that, because he will always open a goat door whatever you picked.</p></div>
        <div className="card"><h3>The other doors</h3><p>So the car is behind one of the <em>other</em> doors <strong>2 times in 3</strong>. The host opens the goat among them and leaves one closed. That one closed door now carries the whole 2/3.</p></div>
        <div className="card"><h3>Why it feels wrong</h3><p>Two closed doors look like 50/50, but the host's choice wasn't random: he knows where the car is. Try 10 doors in the simulator. Switching wins 9 times in 10, and the reason becomes obvious.</p></div>
      </div>
    </div>
  );
}
