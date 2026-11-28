import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { drawSample, histogram, lerpHistogram, makeBinning, maxDensity, skewness, type Experiment } from '../engine';
import { theme, brand } from '../theme/theme';
import { SamplingLab } from '../viz/SamplingLab';
import { PopulationChart } from '../viz/PopulationChart';
import { SamplingHistogram } from '../viz/SamplingHistogram';
import { clamp, easeInOut, easeOut, lerp } from '../viz/scales';
import { fonts } from './fonts';
import { Backdrop, BrandBug, Chip, Headline, SceneStart, fade } from './ui';
import { HEIGHT, N_STEPS, REPS, S, SAMPLE_JOURNEY, WIDTH, expN, hookClock, repeatClock, sampleClock, sliderState } from './timeline';

const LAB = { top: 430, height: 1130, fs: 1.9 };

const fullHist = (e: Experiment) => histogram(e.means, e.reps, makeBinning(e, false));
const yMaxOf = (e: Experiment) => Math.max(maxDensity(fullHist(e)), 1 / (e.se * Math.sqrt(2 * Math.PI))) * 1.12;

const Lab: React.FC<React.ComponentProps<typeof SamplingLab> & { opacity?: number }> = ({ opacity = 1, ...p }) => (
  <div style={{ position: 'absolute', left: 0, top: LAB.top, width: WIDTH, height: LAB.height, opacity }}>
    <SamplingLab {...p} />
  </div>
);

/* ---------------- Scene 0 — welcome to the lab ---------------- */
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const pe = expN(1);
  const dom = pe.dist.range(pe.params);
  const logo = easeOut(clamp((f - 4) / 26));
  const reveal = easeInOut(clamp((f - 110) / 90));
  const rect = { x: 110, y: 60, w: 860, h: 360 };
  return (
    <AbsoluteFill style={{ opacity: fade(f, -30, S.intro[1] + 8, 16) }}>
      <div style={{ position: 'absolute', top: 300, left: 0, right: 0, textAlign: 'center', opacity: logo, transform: `scale(${0.9 + 0.1 * logo})` }}>
        <svg viewBox="0 0 32 32" width={130} height={130}><circle cx="16" cy="16" r="15" fill="none" stroke={theme.cyan} strokeWidth="1.4" /><path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke={theme.gold} strokeWidth="1.8" strokeLinecap="round" strokeDasharray="40" strokeDashoffset={40 * (1 - logo)} /></svg>
        <div style={{ fontFamily: fonts.mono, fontSize: 32, color: theme.text2, letterSpacing: '0.2em', marginTop: 30 }}>WELCOME TO</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 150, lineHeight: 1, color: theme.text, letterSpacing: '-0.02em', marginTop: 10 }}>CURIOUS <span style={{ color: theme.cyan }}>LAB</span></div>
      </div>
      <Headline text="TODAY'S EXPERIMENT:" from={60} to={S.intro[1]} y={830} size={44} weight={500} color={theme.text2} />
      <Headline text="WHERE DOES THE BELL CURVE COME FROM?" from={78} to={S.intro[1]} y={900} size={76} accent={['BELL', 'CURVE']} />
      <svg width={WIDTH} height={520} style={{ position: 'absolute', top: 1110, left: 0 }}>
        <defs><clipPath id="introclip"><rect x={0} y={0} width={rect.x + rect.w * reveal + 40} height={520} /></clipPath></defs>
        <g clipPath="url(#introclip)" opacity={reveal > 0 ? 1 : 0}>
          <PopulationChart dist={pe.dist} params={pe.params} rect={rect} domain={dom} fs={1.6} time={f / 60} particles={180} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1600, display: 'flex', justifyContent: 'center', opacity: clamp((f - 170) / 20) }}>
        <Chip color={theme.gold}>EXPERIMENT 01 · REAL SIMULATION</Chip>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 1 — the hook ---------------- */
const Hook: React.FC = () => {
  const f = useCurrentFrame() + S.hook[0];
  const e = expN(30);
  const c = hookClock(f);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.hook[0], S.hook[1] + 8, 16) }}>
      <Lab exp={e} progress={c.progress} flight={c.flight} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false}
        fs={LAB.fs} time={f / 60} showSamplePanel={false} hideCounter yMaxOverride={yMaxOf(e)} />
      <Headline text="THIS IS NOT A NORMAL DISTRIBUTION." from={S.hook[0] + 8} to={S.hook[0] + 140} y={190} size={80} accent={['NOT']} />
      <Headline text="SO WHERE DID THE BELL CURVE COME FROM?" from={S.hook[0] + 150} to={S.hook[1]} y={190} size={80} accent={['BELL', 'CURVE']} />
      <div style={{ position: 'absolute', left: 60, top: 1600, opacity: fade(f, S.hook[0] + 20, S.hook[1] + 10) }}>
        <Chip color={theme.text2}>Top: population · Bottom: averages of samples</Chip>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 2 — one sample ---------------- */
const OneSample: React.FC = () => {
  const f = useCurrentFrame() + S.sample[0];
  const e = expN(5);
  const c = sampleClock(f);
  const values = useMemo(() => drawSample(e, 0), [e]);
  const phase = c.progress;
  const showSum = clamp((phase - 0.42) / 0.12);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.sample[0], S.sample[1] + 8, 16) }}>
      <Lab exp={e} progress={c.progress} flight={1} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false}
        fs={LAB.fs} time={f / 60} detailFlightLimit={3} yMaxOverride={yMaxOf(e)} />
      <Headline text="TAKE A SAMPLE." from={S.sample[0] + 10} to={SAMPLE_JOURNEY[0] + 165} y={210} size={84} accent={['SAMPLE']} />
      <Headline text="CALCULATE ITS MEAN." from={SAMPLE_JOURNEY[0] + 175} to={S.sample[1]} y={210} size={84} accent={['MEAN']} />
      <div style={{ position: 'absolute', left: 50, right: 50, top: 1590, display: 'flex', justifyContent: 'center', opacity: showSum }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 34, color: theme.text, background: 'rgba(13,33,59,0.9)', border: `2px solid ${theme.gridStrong}`, borderRadius: 20, padding: '16px 26px', whiteSpace: 'nowrap' }}>
          (<span style={{ color: theme.gold }}>{values.map((v) => v.toFixed(2)).join(' + ')}</span>) / 5 = <span style={{ color: theme.cyan, fontWeight: 600 }}>{e.means[0].toFixed(3)}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 3 — repeat ---------------- */
const Repeat: React.FC = () => {
  const f = useCurrentFrame() + S.repeat[0];
  const e = expN(5);
  const c = repeatClock(f);
  const count = Math.min(REPS, Math.floor(c.landed));
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.repeat[0] - 8, S.repeat[1] + 6, 14) }}>
      <Lab exp={e} progress={c.progress} flight={c.flight} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false}
        fs={LAB.fs} time={f / 60} detailFlightLimit={2.2} yMaxOverride={yMaxOf(e)} hideCounter />
      <Headline text="REPEAT 5,000 TIMES." from={S.repeat[0] + 40} to={S.repeat[1]} y={210} size={92} accent={['5,000']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1588, display: 'flex', justifyContent: 'center' }}>
        <Chip color={theme.cyan} style={{ fontSize: 38 }}>
          <span style={{ color: theme.text, minWidth: 140, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString('en-US')}</span> sample means · n = 5
        </Chip>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 4 — the slider ---------------- */
const SliderUI: React.FC<{ i: number; knob: number }> = ({ i, knob }) => {
  const x0 = 120, x1 = 960, y = 345;
  const pos = (k: number) => x0 + ((x1 - x0) * k) / (N_STEPS.length - 1);
  const kx = lerp(pos(Math.max(0, i - 1)), pos(i), knob);
  return (
    <svg width={WIDTH} height={460} style={{ position: 'absolute', left: 0, top: 0 }}>
      <text x={WIDTH / 2} y={180} textAnchor="middle" fill={theme.text2} fontFamily={fonts.mono} fontSize={30} letterSpacing={4}>CHANGE ONE THING: SAMPLE SIZE</text>
      <rect x={x0} y={y - 6} width={x1 - x0} height={12} rx={6} fill="rgba(148,163,184,0.25)" />
      <rect x={x0} y={y - 6} width={kx - x0} height={12} rx={6} fill={theme.cyan} />
      {N_STEPS.map((n, k) => (
        <g key={n}>
          <circle cx={pos(k)} cy={y} r={8} fill={k <= i ? theme.cyan : '#334155'} />
          <text x={pos(k)} y={y + 62} textAnchor="middle" fontFamily={fonts.mono} fontSize={34} fontWeight={600} fill={k === i ? theme.gold : theme.text2}>{n}</text>
        </g>
      ))}
      <circle cx={kx} cy={y} r={30} fill={theme.cyan} opacity={0.18} />
      <circle cx={kx} cy={y} r={20} fill={theme.text} stroke={theme.cyan} strokeWidth={7} />
      <g transform={`translate(${kx}, ${y - 70})`}>
        <rect x={-92} y={-44} width={184} height={64} rx={16} fill={theme.gold} />
        <text x={0} y={2} textAnchor="middle" fontFamily={fonts.mono} fontWeight={700} fontSize={38} fill={theme.bg}>n = {N_STEPS[i]}</text>
      </g>
    </svg>
  );
};

const SliderScene: React.FC = () => {
  const f = useCurrentFrame() + S.slider[0];
  const st = sliderState(f);
  const e = expN(st.n);
  const ep = expN(st.prevN);
  const hNew = useMemo(() => fullHist(e), [e]);
  const hOld = useMemo(() => fullHist(ep), [ep]);
  const first = st.i === 0;
  const grow = first ? histogram(e.means, Math.floor(REPS * easeOut(st.morph)), makeBinning(e, false), undefined, REPS) : null;
  const hist = grow ?? lerpHistogram(hOld, hNew, st.morph)!;
  const yMax = first ? yMaxOf(e) : lerp(yMaxOf(ep), yMaxOf(e), st.morph);
  const se = first ? e.se : lerp(ep.se, e.se, st.morph);
  const skew = skewness(e.means);
  const normalOpacity = clamp((st.morph - 0.7) / 0.3);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.slider[0], S.slider[1] + 8, 16) }}>
      <Lab exp={e} progress={REPS} flight={1} width={WIDTH} height={LAB.height} layout="tall" showNormal standardized={false} normalOpacity={normalOpacity}
        fs={LAB.fs} time={f / 60} showSamplePanel={false} histOverride={hist} yMaxOverride={yMax} hideCounter />
      <SliderUI i={st.i} knob={st.knob} />
      <div style={{ position: 'absolute', left: 50, top: 1588, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <Chip color={theme.gold}>SE = σ/√n = <span style={{ color: theme.text, fontVariantNumeric: 'tabular-nums' }}>{se.toFixed(3)}</span></Chip>
        <Chip color={theme.cyan} style={{ opacity: st.morph }}>skew = <span style={{ color: theme.text }}>{skew.toFixed(2)}</span></Chip>
      </div>
      <div style={{ position: 'absolute', right: 60, top: LAB.top + 8, fontFamily: fonts.mono, fontSize: 24, color: theme.text2, background: 'rgba(7,20,38,0.8)', padding: '6px 12px', borderRadius: 10, border: `1px solid ${theme.gridStrong}` }}>
        population unchanged ✓
      </div>
      <div style={{ position: 'absolute', right: 60, top: 1000, fontFamily: fonts.mono, fontSize: 22, color: theme.text2, textAlign: 'right', lineHeight: 1.4 }}>
        x-axis fixed · y-axis rescales<br /><span style={{ color: theme.text }}>- - -</span> normal approximation
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 5 — the reveal ---------------- */
const Reveal: React.FC = () => {
  const f = useCurrentFrame() + S.reveal[0];
  const local = f - S.reveal[0];
  const pe = expN(1);
  const e = expN(30);
  const h = useMemo(() => fullHist(e), [e]);
  const dom = pe.dist.range(pe.params);
  const bin = makeBinning(e, false);
  const L = { x: 80, y: 170, w: 410, h: 360 };
  const R = { x: 610, y: 170, w: 410, h: 360 };
  const t = easeInOut(clamp(local / 40));
  const sk = skewness(e.means);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.reveal[0], S.reveal[1] + 8, 18) }}>
      <Headline text="THE CENTRAL LIMIT THEOREM" from={S.reveal[0] + 18} to={S.reveal[1]} y={200} size={96} accent={['CENTRAL', 'LIMIT']} />
      <svg width={WIDTH} height={620} viewBox={`0 0 ${WIDTH} 620`} style={{ position: 'absolute', top: 540, left: 0, opacity: t }}>
        <text x={L.x} y={52} fill={theme.cyan} fontFamily={fonts.display} fontWeight={700} fontSize={34}>POPULATION</text>
        <text x={L.x} y={88} fill={theme.text2} fontFamily={fonts.mono} fontSize={24}>highly skewed · γ = 2.00</text>
        <PopulationChart dist={pe.dist} params={pe.params} rect={L} domain={dom} fs={1.6} time={f / 60} particles={160} />
        <text x={R.x} y={52} fill={theme.blue} fontFamily={fonts.display} fontWeight={700} fontSize={34} style={{ fill: '#93C5FD' }}>MEANS OF n = 30</text>
        <text x={R.x} y={88} fill={theme.text2} fontFamily={fonts.mono} fontSize={24}>≈ normal · skew = {sk.toFixed(2)}</text>
        <SamplingHistogram rect={R} domain={bin.domain} bins={h.bins} yMax={yMaxOf(e)} lattice={false} fs={1.6}
          normal={{ center: e.popMean, spread: e.se }} normalOpacity={clamp((local - 40) / 30)} meanLine={e.popMean} />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1200, display: 'flex', justifyContent: 'center', opacity: clamp((local - 90) / 24), transform: `translateY(${(1 - easeOut(clamp((local - 90) / 24))) * 30}px)` }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 64, fontWeight: 600, color: theme.gold, padding: '22px 46px', borderRadius: 24, border: `2px solid rgba(251,191,36,0.5)`, background: 'rgba(13,33,59,0.85)' }}>
          SE = σ / √n
        </div>
      </div>
      <Headline text="The population never changed." from={S.reveal[0] + 200} to={S.reveal[1]} y={1420} size={60} weight={500} color={theme.text} accent={['never']} />
    </AbsoluteFill>
  );
};

/* ---------------- Scene 6 — takeaway ---------------- */
const Outro: React.FC = () => {
  const f = useCurrentFrame() + S.outro[0];
  const local = f - S.outro[0];
  const b = easeOut(clamp((local - 200) / 30));
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.outro[0], S.outro[1] + 40, 18) }}>
      <Headline text="THE DATA DIDN'T CHANGE." from={S.outro[0] + 10} to={S.outro[0] + 185} y={640} size={104} />
      <Headline text="WHAT WE MEASURED DID." from={S.outro[0] + 80} to={S.outro[0] + 185} y={900} size={104} accent={['MEASURED']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', opacity: b, transform: `translateY(${(1 - b) * 30}px)` }}>
        <svg viewBox="0 0 32 32" width={150} height={150}><circle cx="16" cy="16" r="15" fill="none" stroke={theme.cyan} strokeWidth="1.4" /><path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke={theme.gold} strokeWidth="1.8" strokeLinecap="round" /></svg>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 82, color: theme.text, letterSpacing: '0.04em', marginTop: 40 }}>CURIOUS DATA SCIENTIST</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 36, color: theme.cyan, letterSpacing: '0.14em', marginTop: 26 }}>CURIOUS LAB · EPISODE 01</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 52, color: theme.gold, marginTop: 90 }}>DON'T MEMORIZE. EXPERIMENT.</div>
        <div style={{ fontFamily: fonts.body, fontSize: 32, color: theme.text2, marginTop: 30 }}>{brand.handle} · try the experiment yourself</div>
      </div>
    </AbsoluteFill>
  );
};

export const CLTReel: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: theme.bg, width: WIDTH, height: HEIGHT }}>
      <Backdrop glow={f > S.reveal[0] ? 1.4 : 1} />
      {f >= S.hook[0] && f < S.outro[0] && <BrandBug />}
      <Sequence from={S.intro[0]} durationInFrames={S.intro[1] - S.intro[0] + 10}><SceneStart.Provider value={S.intro[0]}><Intro /></SceneStart.Provider></Sequence>
      <Sequence from={S.hook[0]} durationInFrames={S.hook[1] - S.hook[0] + 10}><SceneStart.Provider value={S.hook[0]}><Hook /></SceneStart.Provider></Sequence>
      <Sequence from={S.sample[0]} durationInFrames={S.sample[1] - S.sample[0] + 10}><SceneStart.Provider value={S.sample[0]}><OneSample /></SceneStart.Provider></Sequence>
      <Sequence from={S.repeat[0]} durationInFrames={S.repeat[1] - S.repeat[0] + 10}><SceneStart.Provider value={S.repeat[0]}><Repeat /></SceneStart.Provider></Sequence>
      <Sequence from={S.slider[0]} durationInFrames={S.slider[1] - S.slider[0] + 10}><SceneStart.Provider value={S.slider[0]}><SliderScene /></SceneStart.Provider></Sequence>
      <Sequence from={S.reveal[0]} durationInFrames={S.reveal[1] - S.reveal[0] + 10}><SceneStart.Provider value={S.reveal[0]}><Reveal /></SceneStart.Provider></Sequence>
      <Sequence from={S.outro[0]} durationInFrames={S.outro[1] - S.outro[0]}><SceneStart.Provider value={S.outro[0]}><Outro /></SceneStart.Provider></Sequence>
      {withAudio && <Audio src={staticFile('reel-audio.wav')} />}
    </AbsoluteFill>
  );
};
