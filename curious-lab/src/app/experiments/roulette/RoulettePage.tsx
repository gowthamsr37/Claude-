import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BET_INFO, WHEEL_ORDER, colorOf, createRng, settle, simulateRoulette, type Bet, type BetKind } from '../../../engine';
import { theme } from '../../../theme/theme';
import { LineChart } from '../../../viz/LineChart';

const POCKET = 360 / 37;
const RED_C = '#DC2626', BLACK_C = '#111827', GREEN_C = '#059669';
const fill = (n: number) => (colorOf(n) === 'red' ? RED_C : colorOf(n) === 'black' ? BLACK_C : GREEN_C);

function Wheel({ rotation, result, spinning }: { rotation: number; result: number | null; spinning: boolean }) {
  const R = 150, r = 104;
  const pt = (a: number, rad: number) => [160 + rad * Math.sin((a * Math.PI) / 180), 160 - rad * Math.cos((a * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 320 330" className="wheel" role="img" aria-label={result == null ? 'Roulette wheel' : `Ball landed on ${result}`}>
      <circle cx="160" cy="160" r="158" fill="#3B2412" stroke="#7C4A1E" strokeWidth="4" />
      <g transform={`rotate(${rotation} 160 160)`}>
        {WHEEL_ORDER.map((n, k) => {
          const a0 = k * POCKET - POCKET / 2, a1 = a0 + POCKET;
          const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, r), [x3, y3] = pt(a0, r);
          const [tx, ty] = pt(k * POCKET, (R + r) / 2);
          return (
            <g key={n}>
              <path d={`M${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 0 0 ${x3},${y3} Z`} fill={fill(n)} stroke="#D4AF37" strokeWidth="0.8" />
              <text x={tx} y={ty + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#F8FAFC" fontFamily={theme.font.mono} transform={`rotate(${k * POCKET} ${tx} ${ty})`}>{n}</text>
            </g>
          );
        })}
        <circle cx="160" cy="160" r={r} fill="#0D213B" stroke="#D4AF37" strokeWidth="2" />
        {Array.from({ length: 8 }, (_, i) => { const [x, y] = pt(i * 45, r - 6); return <line key={i} x1={160} y1={160} x2={x} y2={y} stroke="#D4AF37" strokeWidth="2" opacity="0.5" />; })}
        <circle cx="160" cy="160" r="22" fill="#D4AF37" />
      </g>
      <path d="M160 4 L150 -10 L170 -10 Z" fill={theme.gold} transform="translate(0 10)" />
      {!spinning && result != null && <circle cx="160" cy={160 - (R + r) / 2 - 18} r="7" fill="#F8FAFC" stroke="#94A3B8" />}
      {result != null && !spinning && (
        <g><circle cx="160" cy="160" r="40" fill={fill(result)} stroke="#D4AF37" strokeWidth="3" /><text x="160" y="172" textAnchor="middle" fontSize="34" fontWeight="700" fill="#F8FAFC" fontFamily={theme.font.display}>{result}</text></g>
      )}
    </svg>
  );
}

type Placed = Record<string, number>;
const keyToBet = (key: string, stake: number): Bet => (key.startsWith('n') ? { kind: 'straight', number: Number(key.slice(1)), stake } : { kind: key as BetKind, stake });
const OUTSIDE: { key: BetKind; label: string; cls?: string }[] = [
  { key: 'low', label: '1–18' }, { key: 'even', label: 'Even' }, { key: 'red', label: 'Red', cls: 'red' },
  { key: 'black', label: 'Black', cls: 'black' }, { key: 'odd', label: 'Odd' }, { key: 'high', label: '19–36' },
];

function Table() {
  const rng = useMemo(() => createRng((Date.now() ^ 0x2545f491) >>> 0), []);
  const [balance, setBalance] = useState(1000);
  const [chip, setChip] = useState(10);
  const [bets, setBets] = useState<Placed>({});
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [last, setLast] = useState<{ net: number; staked: number } | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [spins, setSpins] = useState({ count: 0, staked: 0, net: 0 });
  const raf = useRef(0);
  const staked = Object.values(bets).reduce((a, b) => a + b, 0);

  const place = (key: string) => {
    if (spinning || staked + chip > balance) return;
    setBets((b) => ({ ...b, [key]: (b[key] ?? 0) + chip }));
  };
  const spin = () => {
    if (spinning || staked === 0) return;
    const n = Math.floor(rng.next() * 37);
    const k = WHEEL_ORDER.indexOf(n);
    const from = rotation % 360;
    const to = from + 360 * 5 + ((360 - k * POCKET - from) % 360 + 360) % 360;
    setSpinning(true); setResult(null); setLast(null);
    const t0 = performance.now();
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / 4200);
      setRotation(from + (to - from) * (1 - Math.pow(1 - u, 4)));
      if (u < 1) { raf.current = requestAnimationFrame(tick); return; }
      const net = Object.entries(bets).reduce((s, [key, st]) => s + settle(keyToBet(key, st), n), 0);
      setBalance((b) => b + net); setResult(n); setSpinning(false); setLast({ net, staked });
      setHistory((h) => [n, ...h].slice(0, 14));
      setSpins((s) => ({ count: s.count + 1, staked: s.staked + staked, net: s.net + net }));
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const chipOn = (key: string) => (bets[key] ? <span className="chip-on">{bets[key]}</span> : null);
  const rows = [3, 2, 1].map((r) => Array.from({ length: 12 }, (_, c) => c * 3 + r));

  return (
    <div className="card table">
      <div className="table-head">
        <h2>Play the table</h2>
        <div className="balance">Balance <strong>{balance.toLocaleString('en-US')}</strong> <em>play credits</em></div>
      </div>
      <div className="table-top">
        <Wheel rotation={rotation} result={result} spinning={spinning} />
        <div className="table-side">
          <p className={`game-msg ${last ? (last.net >= 0 ? 'win' : 'lose') : ''}`} aria-live="polite">
            {spinning ? 'No more bets…' : last ? (last.net >= 0 ? `${result} ${colorOf(result!)}. You won ${last.net + last.staked} back (net +${last.net}).` : `${result} ${colorOf(result!)}. You lost ${-last.net}.`) : 'Choose a chip, tap the board to bet, then spin.'}
          </p>
          <div className="chips" role="radiogroup" aria-label="Chip value">
            {[5, 10, 25, 100].map((v) => (
              <button key={v} type="button" role="radio" aria-checked={chip === v} className={`chip c${v} ${chip === v ? 'active' : ''}`} onClick={() => setChip(v)}>{v}</button>
            ))}
          </div>
          <div className="game-actions">
            <button type="button" className="btn primary" onClick={spin} disabled={spinning || staked === 0}>Spin ({staked})</button>
            <button type="button" className="btn" onClick={() => setBets({})} disabled={spinning}>Clear bets</button>
            {balance < 5 && !spinning && <button type="button" className="btn ghost" onClick={() => setBalance(1000)}>Refill credits</button>}
          </div>
          <div className="history" aria-label="Recent results">{history.map((n, i) => <span key={i} style={{ background: fill(n) }}>{n}</span>)}</div>
          <div className="tally small">
            <div><span>Spins</span><strong>{spins.count}</strong></div>
            <div><span>Total bet</span><strong>{spins.staked}</strong></div>
            <div><span>Your return</span><strong className={spins.net >= 0 ? 'gold' : 'neg'}>{spins.staked ? `${((100 * spins.net) / spins.staked).toFixed(1)}%` : '—'}</strong><em>house edge −2.7%</em></div>
          </div>
        </div>
      </div>
      <div className="board-wrap">
        <div className="board">
          <button type="button" className="cell zero" style={{ gridRow: '1 / span 3' }} onClick={() => place('n0')}>0{chipOn('n0')}</button>
          {rows.map((row, ri) => row.map((n, ci) => (
            <button key={n} type="button" className={`cell ${colorOf(n)}`} style={{ gridRow: ri + 1, gridColumn: ci + 2 }} onClick={() => place(`n${n}`)}>{n}{chipOn(`n${n}`)}</button>
          )))}
          {(['dozen1', 'dozen2', 'dozen3'] as const).map((k, i) => (
            <button key={k} type="button" className="cell outside" style={{ gridRow: 4, gridColumn: `${2 + i * 4} / span 4` }} onClick={() => place(k)}>{BET_INFO[k].label}{chipOn(k)}</button>
          ))}
          {OUTSIDE.map((o, i) => (
            <button key={o.key} type="button" className={`cell outside ${o.cls ?? ''}`} style={{ gridRow: 5, gridColumn: `${2 + i * 2} / span 2` }} onClick={() => place(o.key)}>{o.label}{chipOn(o.key)}</button>
          ))}
        </div>
      </div>
      <p className="hint">Pays: single number 35 to 1 · dozens 2 to 1 · red/black, odd/even, 1–18/19–36 1 to 1. Credits are not money.</p>
    </div>
  );
}

function useNarrow() {
  const q = () => typeof window !== 'undefined' && window.innerWidth < 760;
  const [n, setN] = useState(q);
  useEffect(() => { const on = () => setN(q()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return n;
}

function Simulator() {
  const narrow = useNarrow();
  const [kind, setKind] = useState<BetKind>('red');
  const [players, setPlayers] = useState(20);
  const [spins, setSpins] = useState(2000);
  const [seed, setSeed] = useState(2026);
  const sim = useMemo(() => simulateRoulette(seed, players, spins, kind, 10), [seed, players, spins, kind]);
  const [shown, setShown] = useState(spins + 1);
  const raf = useRef(0);
  useEffect(() => setShown(spins + 1), [sim, spins]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const run = () => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / 3000);
      setShown(Math.max(2, Math.round((spins + 1) * u)));
      if (u < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const avg = useMemo(() => Float64Array.from({ length: spins + 1 }, (_, s) => sim.paths.reduce((a, p) => a + p[s], 0) / players), [sim, spins, players]);
  const expected = useMemo(() => Float64Array.from({ length: spins + 1 }, (_, s) => s * 10 * sim.theory), [sim, spins]);
  let lo = 0, hi = 0;
  for (const p of sim.paths) for (let i = 0; i < p.length; i += 7) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
  const n = Math.min(shown, spins + 1);
  const ahead = sim.paths.filter((p) => p[n - 1] > 0).length;
  return (
    <div className="card sim">
      <h2>{players} players, {spins.toLocaleString('en-US')} spins each</h2>
      <p className="muted">Each player bets 10 credits on every spin. Some get lucky early. Watch what happens as the spins pile up.</p>
      <div className="sim-controls">
        <label className="field"><span>Bet on</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as BetKind)}>
            {(Object.keys(BET_INFO) as BetKind[]).map((k) => <option key={k} value={k}>{k === 'straight' ? 'Single number (17)' : BET_INFO[k].label} · pays {BET_INFO[k].payout}:1</option>)}
          </select>
        </label>
        <label className="field"><span>Players <output>{players}</output></span><input type="range" min={1} max={50} value={players} style={{ ['--pct' as string]: `${(100 * (players - 1)) / (50 - 1)}%` }} onChange={(e) => setPlayers(Number(e.target.value))} /></label>
        <label className="field"><span>Spins <output>{spins.toLocaleString('en-US')}</output></span><input type="range" min={100} max={10000} step={100} value={spins} style={{ ['--pct' as string]: `${(100 * (spins - 100)) / (10000 - 100)}%` }} onChange={(e) => setSpins(Number(e.target.value))} /></label>
        <div className="sim-buttons">
          <button type="button" className="btn primary" onClick={run}>▶ Run simulation</button>
          <button type="button" className="btn" onClick={() => setSeed((s) => (Math.imul(s, 1664525) + 1013904223) >>> 0)}>⟳ New players</button>
        </div>
      </div>
      <LineChart width={narrow ? 520 : 1100} height={narrow ? 460 : 420} count={n} xMax={spins} yDomain={[lo * 1.05, Math.max(hi * 1.05, 10)]} yLabel="PROFIT (CREDITS)" xLabel="spins" yFormat={(v) => v.toLocaleString('en-US')}
        series={[...sim.paths.map((p) => ({ values: p, color: '#64748B', width: 1, opacity: 0.55 })), { values: expected, color: '#F87171', width: 2 }, { values: avg, color: theme.gold, width: 3 }]}
        refs={[{ y: 0, color: theme.text2, label: 'break even' }]} />
      <div className="legend"><span><i style={{ background: '#64748B' }} />each player</span><span><i style={{ background: theme.gold }} />average player</span><span><i style={{ background: '#F87171' }} />expected: −2.7% of every bet</span></div>
      <div className="tally">
        <div><span>Players still ahead</span><strong>{ahead} / {players}</strong><em>after {Math.max(0, n - 1).toLocaleString('en-US')} spins</em></div>
        <div><span>Average return per bet</span><strong className="neg">{(100 * avg[n - 1] / (10 * Math.max(1, n - 1))).toFixed(2)}%</strong><em>theory {(100 * sim.theory).toFixed(2)}%</em></div>
      </div>
    </div>
  );
}

export function RoulettePage() {
  return (
    <div className="page-body">
      <section className="hero">
        <p className="kicker" style={{ color: '#F87171' }}>Curious Lab · Experiment 03</p>
        <h1>The Roulette Table</h1>
        <p className="lede">37 pockets, 18 red, 18 black and one green zero. That single zero is the casino's whole business model. Place some bets, then watch 50 players play 10,000 spins.</p>
      </section>
      <Table />
      <Simulator />
      <div className="explainer">
        <div className="card"><h3>The hidden tax</h3><p>A red bet wins 18 times out of 37 and pays even money. On average you get back <strong>36 for every 37</strong> you stake, a loss of 1/37 ≈ <strong>2.70%</strong> per bet.</p></div>
        <div className="card"><h3>Every bet is the same</h3><p>Single number, dozen or colour: the payouts are tuned so each one returns exactly −2.70% on average. Picking a "smarter" bet only changes how bumpy the ride is.</p></div>
        <div className="card"><h3>Law of large numbers</h3><p>Over a few spins anything can happen, and somebody always walks away up. Over thousands of spins the average player's line bends onto the red expected line. The house plays millions.</p></div>
      </div>
    </div>
  );
}
