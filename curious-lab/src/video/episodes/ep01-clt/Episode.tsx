import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { drawSample, histogram, lerpHistogram, makeBinning, maxDensity, skewness, type Experiment } from '../../../engine';
import { theme } from '../../../theme/theme';
import { SamplingLab } from '../../../viz/SamplingLab';
import { PopulationChart } from '../../../viz/PopulationChart';
import { clamp, easeOut, lerp } from '../../../viz/scales';
import { fonts } from '../../template/fonts';
import { Backdrop, BrandBug, Chip, Headline, SceneStart, fade } from '../../template/ui';
import { Captions } from '../../template/Captions';
import { BrandIntro, ChapterCard, DefinitionCard, Outro, Recap, ToolCTA } from '../../template/scenes';
import { FPS, HEIGHT, WIDTH, timeNarration } from '../../template/timeline';
import narration from './narration.json';
import measured from './voiceover-timing.json';
import { AppDemo } from './AppDemo';
import { MONTAGE, MONTAGE_REPS, N_STEPS, REPS, S, SAMPLE_JOURNEY, expN, expOf, hookClock, montageClock, repeatClock, sampleClock, sliderState, type SceneId } from './timeline';

const LAB = { top: 400, height: 1060, fs: 1.85 };
const sec = (s: number) => Math.round(s * FPS);

const fullHist = (e: Experiment) => histogram(e.means, e.reps, makeBinning(e, false));
const yMaxOf = (e: Experiment) => Math.max(maxDensity(fullHist(e)), 1 / (e.se * Math.sqrt(2 * Math.PI))) * 1.12;

const Lab: React.FC<React.ComponentProps<typeof SamplingLab> & { top?: number }> = ({ top = LAB.top, ...p }) => (
  <div style={{ position: 'absolute', left: 0, top, width: WIDTH, height: p.height }}>
    <SamplingLab {...p} />
  </div>
);
const useAbs = (id: SceneId) => useCurrentFrame() + S[id][0];
const Step: React.FC<{ id: SceneId; children: React.ReactNode }> = ({ id, children }) => (
  <Sequence from={S[id][0]} durationInFrames={S[id][1] - S[id][0] + 10}>
    <SceneStart.Provider value={S[id][0]}>{children}</SceneStart.Provider>
  </Sequence>
);
const len = (id: SceneId) => S[id][1] - S[id][0];

/* ---------- Hook ---------- */
const Hook: React.FC = () => {
  const f = useAbs('hook');
  const e = expN(30);
  const c = hookClock(f);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.hook[0] - 30, S.hook[1] + 6, 12) }}>
      <Lab exp={e} progress={c.progress} flight={c.flight} width={WIDTH} height={LAB.height} top={520} layout="tall" showNormal={false} standardized={false}
        fs={LAB.fs} time={f / 60} showSamplePanel={false} hideCounter yMaxOverride={yMaxOf(e)} />
      <Headline text="STOP MEMORIZING" from={S.hook[0] - 30} to={S.hook[0] + 140} y={170} size={92} />
      <Headline text="THE CENTRAL LIMIT THEOREM." from={S.hook[0] - 30} to={S.hook[0] + 140} y={290} size={74} accent={['CENTRAL', 'LIMIT', 'THEOREM']} />
      <Headline text="LET'S EXPERIMENT WITH IT." from={S.hook[0] + 150} to={S.hook[1]} y={200} size={100} accent={['EXPERIMENT']} />
    </AbsoluteFill>
  );
};

/* ---------- Definition icons ---------- */
const IconSamples: React.FC = () => (
  <svg width={96} height={96} viewBox="0 0 96 96">{[[20, 60], [36, 40], [52, 66], [66, 30], [78, 54]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8} fill={theme.gold} />)}</svg>
);
const IconMean: React.FC = () => (
  <svg width={96} height={96} viewBox="0 0 96 96">{[18, 34, 46, 70].map((x, i) => <circle key={i} cx={x} cy={70} r={7} fill={theme.gold} />)}<line x1={42} x2={42} y1={18} y2={80} stroke={theme.cyan} strokeWidth={5} /><text x={50} y={34} fill={theme.cyan} fontSize={24} fontFamily={fonts.mono}>x̅</text></svg>
);
const IconBell: React.FC = () => {
  let d = 'M 8 84';
  for (let i = 0; i <= 40; i++) { const x = 8 + i * 2; d += ` L ${x} ${84 - 64 * Math.exp(-(((x - 48) / 14) ** 2) / 2)}`; }
  return <svg width={96} height={96} viewBox="0 0 96 96"><path d={d} fill="rgba(59,130,246,0.35)" stroke={theme.cyan} strokeWidth={4} /></svg>;
};
const XB: React.FC = () => <span style={{ textDecoration: 'overline' }}>X</span>;

/* ---------- Experiment 1 ---------- */
const Population: React.FC = () => {
  const f = useAbs('population');
  const local = f - S.population[0];
  const e = expN(5);
  const chip = (at: number) => ({ opacity: clamp((local - at) / 14), transform: `translateY(${(1 - easeOut(clamp((local - at) / 14))) * 16}px)` });
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.population[0], S.population[1] + 8, 14) }}>
      <Lab exp={e} progress={0} flight={1} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false} fs={LAB.fs} time={f / 60} yMaxOverride={yMaxOf(e)} hideCounter />
      <Headline text="THE COFFEE SHOP LINE." from={S.population[0] + 6} to={S.population[1]} y={210} size={78} accent={['COFFEE', 'SHOP']} />
      <div style={{ position: 'absolute', left: 300, top: 520, ...chip(90) }}><Chip color={theme.cyan}>most waits are short</Chip></div>
      <div style={{ position: 'absolute', left: 560, top: 640, ...chip(330) }}><Chip color={theme.cyan}>a few are very long →</Chip></div>
      <div style={{ position: 'absolute', left: 470, top: 740, ...chip(510) }}><Chip color={theme.gold}>lopsided · skewness = 2.00</Chip></div>
    </AbsoluteFill>
  );
};

const OneSample: React.FC = () => {
  const f = useAbs('sample');
  const e = expN(5);
  const c = sampleClock(f);
  const values = useMemo(() => drawSample(e, 0), [e]);
  const showSum = clamp((c.progress - 0.42) / 0.12);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.sample[0] - 10, S.sample[1] + 8, 14) }}>
      <Lab exp={e} progress={c.progress} flight={1} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false} fs={LAB.fs} time={f / 60} detailFlightLimit={3} yMaxOverride={yMaxOf(e)} hideCounter />
      <Headline text="TAKE A SAMPLE." from={S.sample[0] + 10} to={SAMPLE_JOURNEY[0] + 190} y={200} size={88} accent={['SAMPLE.']} />
      <Headline text="CALCULATE ITS MEAN." from={SAMPLE_JOURNEY[0] + 200} to={S.sample[1]} y={200} size={88} accent={['MEAN.']} />
      <div style={{ position: 'absolute', left: 40, right: 40, top: 1470, display: 'flex', justifyContent: 'center', opacity: showSum }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 32, color: theme.text, background: 'rgba(13,33,59,0.92)', border: `2px solid ${theme.gridStrong}`, borderRadius: 18, padding: '12px 22px', whiteSpace: 'nowrap' }}>
          (<span style={{ color: theme.gold }}>{values.map((v) => v.toFixed(2)).join(' + ')}</span>) / 5 = <span style={{ color: theme.cyan, fontWeight: 600 }}>{e.means[0].toFixed(3)}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Repeat: React.FC = () => {
  const f = useAbs('repeat');
  const e = expN(5);
  const c = repeatClock(f);
  const count = Math.min(REPS, Math.floor(c.landed));
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.repeat[0] - 8, S.repeat[1] + 6, 12) }}>
      <Lab exp={e} progress={c.progress} flight={c.flight} width={WIDTH} height={LAB.height} layout="tall" showNormal={false} standardized={false} fs={LAB.fs} time={f / 60} detailFlightLimit={2.2} yMaxOverride={yMaxOf(e)} hideCounter />
      <Headline text="REPEAT 5,000 TIMES." from={S.repeat[0] + 30} to={S.repeat[1]} y={200} size={92} accent={['5,000']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1470, display: 'flex', justifyContent: 'center' }}>
        <Chip color={theme.cyan} style={{ fontSize: 34 }}>
          <span style={{ color: theme.text, minWidth: 120, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString('en-US')}</span> sample means · n = 5
        </Chip>
      </div>
    </AbsoluteFill>
  );
};

const SliderUI: React.FC<{ i: number; knob: number }> = ({ i, knob }) => {
  const x0 = 120, x1 = 960, y = 330;
  const pos = (k: number) => x0 + ((x1 - x0) * k) / (N_STEPS.length - 1);
  const kx = lerp(pos(Math.max(0, i - 1)), pos(i), knob);
  return (
    <svg width={WIDTH} height={440} style={{ position: 'absolute', left: 0, top: 0 }}>
      <text x={WIDTH / 2} y={170} textAnchor="middle" fill={theme.text2} fontFamily={fonts.mono} fontSize={30} letterSpacing={4}>THE ONE DIAL: SAMPLE SIZE</text>
      <rect x={x0} y={y - 6} width={x1 - x0} height={12} rx={6} fill="rgba(148,163,184,0.25)" />
      <rect x={x0} y={y - 6} width={kx - x0} height={12} rx={6} fill={theme.cyan} />
      {N_STEPS.map((n, k) => (
        <g key={n}>
          <circle cx={pos(k)} cy={y} r={8} fill={k <= i ? theme.cyan : '#334155'} />
          <text x={pos(k)} y={y + 60} textAnchor="middle" fontFamily={fonts.mono} fontSize={34} fontWeight={600} fill={k === i ? theme.gold : theme.text2}>{n}</text>
        </g>
      ))}
      <circle cx={kx} cy={y} r={30} fill={theme.cyan} opacity={0.18} />
      <circle cx={kx} cy={y} r={20} fill={theme.text} stroke={theme.cyan} strokeWidth={7} />
      <g transform={`translate(${kx}, ${y - 66})`}>
        <rect x={-92} y={-44} width={184} height={64} rx={16} fill={theme.gold} />
        <text x={0} y={2} textAnchor="middle" fontFamily={fonts.mono} fontWeight={700} fontSize={38} fill={theme.bg}>n = {N_STEPS[i]}</text>
      </g>
    </svg>
  );
};

const SliderScene: React.FC = () => {
  const f = useAbs('slider');
  const st = sliderState(f);
  const e = expN(st.n), ep = expN(st.prevN);
  const hNew = useMemo(() => fullHist(e), [e]);
  const hOld = useMemo(() => fullHist(ep), [ep]);
  const first = st.i === 0;
  const hist = first ? histogram(e.means, Math.floor(REPS * easeOut(st.morph)), makeBinning(e, false), undefined, REPS) : lerpHistogram(hOld, hNew, st.morph)!;
  const yMax = first ? yMaxOf(e) : lerp(yMaxOf(ep), yMaxOf(e), st.morph);
  const se = first ? e.se : lerp(ep.se, e.se, st.morph);
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.slider[0], S.slider[1] + 8, 14) }}>
      <Lab exp={e} progress={REPS} flight={1} width={WIDTH} height={LAB.height} layout="tall" showNormal standardized={false} normalOpacity={clamp((st.morph - 0.7) / 0.3)}
        fs={LAB.fs} time={f / 60} showSamplePanel={false} histOverride={hist} yMaxOverride={yMax} hideCounter />
      <SliderUI i={st.i} knob={st.knob} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1470, display: 'flex', gap: 18, justifyContent: 'center' }}>
        <Chip color={theme.gold}>SE = σ/√n = <span style={{ color: theme.text, fontVariantNumeric: 'tabular-nums' }}>{se.toFixed(3)}</span></Chip>
        <Chip color={theme.cyan} style={{ opacity: st.morph }}>skew = <span style={{ color: theme.text }}>{skewness(e.means).toFixed(2)}</span></Chip>
      </div>
      <div style={{ position: 'absolute', right: 56, top: LAB.top + 6, fontFamily: fonts.mono, fontSize: 24, color: theme.text2, background: 'rgba(7,20,38,0.8)', padding: '6px 12px', borderRadius: 10, border: `1px solid ${theme.gridStrong}` }}>population unchanged ✓</div>
      <div style={{ position: 'absolute', right: 56, top: 960, fontFamily: fonts.mono, fontSize: 22, color: theme.text2, textAlign: 'right', lineHeight: 1.4 }}>
        x-axis fixed · y-axis rescales<br /><span style={{ color: theme.text }}>- - -</span> normal approximation
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Experiment 2 ---------- */
const MontageCell: React.FC<{ k: number; x: number; y: number; f: number }> = ({ k, x, y, f }) => {
  const m = MONTAGE[k];
  const e = expOf(m.id, m.n, MONTAGE_REPS);
  const c = montageClock(f, k);
  const local = f - S.montage[0] - m.at;
  const on = clamp((local + 20) / 20);
  const done = clamp((local - 190) / 30);
  const sk = skewness(e.means);
  const caveat = m.id === 'exponential';
  const W = 480, H = 520;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: W, height: H + 110, opacity: 0.25 + 0.75 * on }}>
      <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 34, color: caveat ? theme.gold : theme.text }}>{m.label}</div>
      <div style={{ fontFamily: fonts.mono, fontSize: 22, color: theme.text2, marginTop: 4 }}>{m.note}</div>
      <div style={{ position: 'absolute', top: 70, left: 0, width: W, height: H, borderRadius: 22, background: 'rgba(13,33,59,0.75)', border: `2px solid ${caveat && done > 0 ? theme.gold : theme.grid}` }}>
        <SamplingLab exp={e} progress={c.progress} flight={c.flight} width={W} height={H} layout="tall" showNormal standardized={false} normalOpacity={done}
          fs={0.95} time={f / 60} showSamplePanel={false} titles={false} yMaxOverride={yMaxOf(e)} />
      </div>
      <div style={{ position: 'absolute', top: H + 80, left: 0, right: 0, whiteSpace: 'nowrap', fontFamily: fonts.mono, fontSize: 24, color: caveat ? theme.gold : theme.cyan, opacity: done }}>
        n = {m.n} · skew {sk.toFixed(2)} · {caveat ? 'needs bigger n' : '≈ normal'}
      </div>
    </div>
  );
};
const Montage: React.FC = () => {
  const f = useAbs('montage');
  return (
    <AbsoluteFill style={{ opacity: fade(f, S.montage[0], S.montage[1] + 8, 14) }}>
      <div style={{ position: 'absolute', top: 160, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.mono, fontSize: 26, color: theme.text2, letterSpacing: '0.12em' }}>TOP: POPULATION · BOTTOM: SAMPLE MEANS</div>
      <MontageCell k={0} x={40} y={230} f={f} />
      <MontageCell k={1} x={560} y={230} f={f} />
      <MontageCell k={2} x={40} y={880} f={f} />
      <MontageCell k={3} x={560} y={880} f={f} />
    </AbsoluteFill>
  );
};

/* ---------- Episode ---------- */
const lines = timeNarration(narration.lines, S, measured as { duration: number }[]);

export const Ep01CLT: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  const f = useCurrentFrame();
  const inLab = f >= S.chapter1[0] && f < S.recap[0];
  return (
    <AbsoluteFill style={{ background: theme.bg, width: WIDTH, height: HEIGHT }}>
      <Backdrop glow={f > S.recap[0] ? 1.4 : 1} />
      {f >= S.definition[0] && f < S.outro[0] && <BrandBug episode={1} />}
      <Step id="hook"><Hook /></Step>
      <Step id="brand"><BrandIntro len={len('brand')} episode={1} topic="Central Limit Theorem" /></Step>
      <Step id="definition">
        <DefinitionCard len={len('definition')} title="The Central Limit Theorem"
          steps={[
            { at: sec(1.0), icon: <IconSamples />, text: <>Take random samples of size <b style={{ color: theme.gold }}>n</b> from <i>any</i> population.</> },
            { at: sec(4.6), icon: <IconMean />, text: <>Compute the <b style={{ color: theme.cyan }}>mean</b> of each sample.</> },
            { at: sec(6.5), icon: <IconBell />, text: <>As <b style={{ color: theme.gold }}>n</b> grows, those means become approximately <b style={{ color: theme.text }}>normal</b>.</> },
          ]}
          formula={{ at: sec(10.2), node: <><XB /> ≈ N( μ , σ/√n )</>, caption: 'centred on the population mean · spread = standard error' }}
          footnote={{ at: sec(12.8), text: 'Conditions: independent samples from a population with finite variance.' }} />
      </Step>
      <Step id="chapter1"><ChapterCard len={len('chapter1')} kicker="EXPERIMENT 1" title="A VERY SKEWED POPULATION" /></Step>
      <Step id="population"><Population /></Step>
      <Step id="sample"><OneSample /></Step>
      <Step id="repeat"><Repeat /></Step>
      <Step id="slider"><SliderScene /></Step>
      <Step id="chapter2"><ChapterCard len={len('chapter2')} kicker="EXPERIMENT 2" title="DOES THE SHAPE MATTER?" /></Step>
      <Step id="montage"><Montage /></Step>
      <Step id="recap">
        <Recap len={len('recap')} title="The Central Limit Theorem"
          points={[
            { at: sec(1.8), text: <>The population <b style={{ color: theme.cyan }}>never changed</b>. Not one customer.</> },
            { at: sec(4.7), text: <>We only changed what we measured: <b style={{ color: theme.cyan }}>averages</b>.</> },
            { at: sec(7.1), text: <>Averages drift toward a <b style={{ color: theme.cyan }}>bell</b>, with spread <b style={{ color: theme.gold, fontFamily: fonts.mono }}>σ/√n</b>.</> },
          ]}
          closer={{ at: sec(10.6), text: "THAT'S THE CENTRAL LIMIT THEOREM." }} />
      </Step>
      <Step id="cta"><ToolCTA len={len('cta')} headline="RUN THIS EXPERIMENT YOURSELF." sub="CURIOUS LAB · LINK IN BIO" screen={<AppDemo />} /></Step>
      <Step id="outro"><Outro len={len('outro')} lines={["THE DATA DIDN'T CHANGE.", 'WHAT WE MEASURED DID.']} next="Confidence intervals" /></Step>
      <Captions lines={lines} top={inLab ? 1590 : 1640} highlight={['coffee', 'lopsided', 'chaos', 'huddle', 'strange', 'magic', 'spell', 'normal', 'bell', 'curve', 'mean', 'average', 'averages', 'experiment', 'experimenting', 'five', 'thousand', 'sample', 'size', 'yourself', 'caveat']} />
      {withAudio && <Audio src={staticFile('audio/ep01-clt.wav')} />}
    </AbsoluteFill>
  );
};

export const ep01 = { id: 'Ep01-CLT', component: Ep01CLT, durationInFrames: 0 as number };
