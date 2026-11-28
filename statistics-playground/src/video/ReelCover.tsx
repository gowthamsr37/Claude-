import React from 'react';
import { AbsoluteFill } from 'remotion';
import { histogram, makeBinning } from '../engine';
import { theme } from '../theme/theme';
import { PopulationChart } from '../viz/PopulationChart';
import { SamplingHistogram } from '../viz/SamplingHistogram';
import { fonts } from './fonts';
import { Backdrop } from './ui';
import { expN } from './timeline';

/** 1080×1920 cover; all key content sits inside the centred 1080×1350 grid crop. */
export const ReelCover: React.FC = () => {
  const pe = expN(1), e = expN(30);
  const dom = pe.dist.range(pe.params);
  const bin = makeBinning(e, false);
  const h = histogram(e.means, e.reps, bin);
  const L = { x: 80, y: 90, w: 400, h: 330 }, R = { x: 600, y: 90, w: 400, h: 330 };
  return (
    <AbsoluteFill>
      <Backdrop glow={1.5} />
      <div style={{ position: 'absolute', top: 330, left: 0, right: 0, textAlign: 'center' }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 34, color: theme.cyan, letterSpacing: '0.16em' }}>STATISTICS PLAYGROUND · EP 01</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 132, lineHeight: 0.98, color: theme.text, marginTop: 30, letterSpacing: '-0.02em' }}>
          WHERE DOES<br />THE <span style={{ color: theme.gold }}>BELL CURVE</span><br />COME FROM?
        </div>
      </div>
      <svg width={1080} height={520} style={{ position: 'absolute', top: 900, left: 0 }}>
        <text x={L.x} y={50} fill={theme.cyan} fontFamily={fonts.display} fontWeight={700} fontSize={32}>POPULATION</text>
        <PopulationChart dist={pe.dist} params={pe.params} rect={L} domain={dom} fs={1.5} particles={140} showMean={false} />
        <text x={540} y={270} textAnchor="middle" fill={theme.gold} fontFamily={fonts.display} fontSize={80} fontWeight={700}>→</text>
        <text x={R.x} y={50} fill="#93C5FD" fontFamily={fonts.display} fontWeight={700} fontSize={32}>MEANS OF n = 30</text>
        <SamplingHistogram rect={R} domain={bin.domain} bins={h.bins} yMax={2.6} lattice={false} fs={1.5} normal={{ center: e.popMean, spread: e.se }} />
      </svg>
      <div style={{ position: 'absolute', top: 1470, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.display, fontSize: 48, color: theme.text }}>
        The Central Limit Theorem
      </div>
      <div style={{ position: 'absolute', top: 1545, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.body, fontSize: 30, color: theme.text2 }}>Curious Data Scientist</div>
    </AbsoluteFill>
  );
};
