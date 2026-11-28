import React from 'react';
import { histogram, makeBinning } from '../../../engine';
import { theme } from '../../../theme/theme';
import { PopulationChart } from '../../../viz/PopulationChart';
import { SamplingHistogram } from '../../../viz/SamplingHistogram';
import { fonts } from '../../template/fonts';
import { SeriesCover } from '../../template/Cover';
import { expN } from './timeline';

export const Ep01Cover: React.FC = () => {
  const pe = expN(1), e = expN(30);
  const bin = makeBinning(e, false);
  const h = histogram(e.means, e.reps, bin);
  const L = { x: 80, y: 90, w: 400, h: 330 }, R = { x: 600, y: 90, w: 400, h: 330 };
  return (
    <SeriesCover episode={1} lines={['WHERE DOES', 'THE BELL CURVE', 'COME FROM?']} accent={['BELL', 'CURVE']} topic="The Central Limit Theorem"
      visual={
        <svg width={1080} height={520}>
          <text x={L.x} y={50} fill={theme.cyan} fontFamily={fonts.display} fontWeight={700} fontSize={32}>POPULATION</text>
          <PopulationChart dist={pe.dist} params={pe.params} rect={L} domain={pe.dist.range(pe.params)} fs={1.5} particles={140} showMean={false} />
          <text x={540} y={270} textAnchor="middle" fill={theme.gold} fontFamily={fonts.display} fontSize={80} fontWeight={700}>→</text>
          <text x={R.x} y={50} fill="#93C5FD" fontFamily={fonts.display} fontWeight={700} fontSize={32}>MEANS OF n = 30</text>
          <SamplingHistogram rect={R} domain={bin.domain} bins={h.bins} yMax={2.6} lattice={false} fs={1.5} normal={{ center: e.popMean, spread: e.se }} />
        </svg>
      } />
  );
};
