import React from 'react';
import { Composition, Still } from 'remotion';
import { CLTReel } from './CLTReel';
import { ReelCover } from './ReelCover';
import { DURATION, FPS, HEIGHT, WIDTH } from './timeline';

export const Root: React.FC = () => (
  <>
    <Composition id="CLTReel" component={CLTReel} durationInFrames={DURATION} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ withAudio: true }} />
    <Still id="ReelCover" component={ReelCover} width={WIDTH} height={HEIGHT} />
  </>
);
