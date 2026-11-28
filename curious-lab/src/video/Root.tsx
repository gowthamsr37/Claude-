import React from 'react';
import { Composition, Still } from 'remotion';
import { Ep01CLT } from './episodes/ep01-clt/Episode';
import { DURATION as EP01_FRAMES } from './episodes/ep01-clt/timeline';
import { Ep01Cover } from './episodes/ep01-clt/Cover';
import { FPS, HEIGHT, WIDTH } from './template/timeline';

/** One <Composition> + one cover <Still> per episode. */
export const Root: React.FC = () => (
  <>
    <Composition id="Ep01-CLT" component={Ep01CLT} durationInFrames={EP01_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ withAudio: true }} />
    <Still id="Ep01-Cover" component={Ep01Cover} width={WIDTH} height={HEIGHT} />
  </>
);
