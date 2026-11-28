import React from 'react';
import { useCurrentFrame } from 'remotion';
import { DISTRIBUTIONS, type DistributionId } from '../../../engine';
import { theme } from '../../../theme/theme';
import { SamplingLab } from '../../../viz/SamplingLab';
import { clamp, easeInOut, lerp } from '../../../viz/scales';
import { fonts } from '../../template/fonts';
import { Logo } from '../../template/ui';
import { expOf } from './timeline';

/**
 * The Curious Lab app as it looks on a phone, driven by a scripted "finger".
 * Uses the real SamplingLab component and real experiments.
 * Script (frames, relative to scene start):
 *   40–260  sampling runs at n = 5 (exponential)
 *   280–400 finger drags n: 5 → 10 → 20 → 40
 *   450–480 finger taps "Bimodal"
 *   540–570 finger taps "Uniform"
 */
const REPS = 1500;
const N_PATH = [5, 10, 20, 40];
const SW = 548;

export const AppDemo: React.FC = () => {
  const f = useCurrentFrame();
  const drag = clamp((f - 280) / 120);
  const nIdx = Math.min(N_PATH.length - 1, Math.floor(drag * N_PATH.length));
  const n = f < 280 ? 5 : N_PATH[nIdx];
  const dist: DistributionId = f >= 565 ? 'uniform' : f >= 475 ? 'bimodal' : 'exponential';
  const exp = expOf(dist, n, REPS);
  const run = clamp((f - 40) / 220);
  const landed = f < 280 ? Math.floor(REPS * (run * run)) : REPS;
  const flight = f < 280 ? Math.max(1, 1 + landed * 0.05) : 1;
  const progress = f < 280 ? landed + flight - 1 : REPS;

  // layout inside the phone screen
  const labTop = 120, labH = 610;
  const sliderY = 910, chipsY = 760, btnY = 990;
  const sx0 = 40, sx1 = SW - 40;
  const knobX = lerp(sx0, sx1, (n - 1) / 199);

  const knobDisp = f >= 280 && f < 400 ? lerp(lerp(sx0, sx1, 4 / 199), lerp(sx0, sx1, 39 / 199), drag) : knobX;
  // finger position
  const chipX: Record<string, number> = { exponential: 90, bimodal: 270, uniform: 440 };
  // while dragging, the knob follows the finger continuously
  const dragX = lerp(lerp(sx0, sx1, 4 / 199), lerp(sx0, sx1, 39 / 199), drag);
  let fx = SW / 2, fy = btnY + 30, fOpacity = 0, press = 0;
  if (f > 230 && f < 420) {
    const t = easeInOut(clamp((f - 230) / 50));
    fx = lerp(SW / 2, knobX, t); fy = lerp(btnY + 120, sliderY, t); fOpacity = clamp((f - 230) / 15) * clamp((420 - f) / 15); press = f > 280 && f < 400 ? 1 : 0;
    if (f >= 280) fx = f < 400 ? dragX : knobX;
  } else if (f >= 420 && f < 620) {
    const toB = easeInOut(clamp((f - 420) / 40));
    const toU = easeInOut(clamp((f - 510) / 40));
    fx = lerp(lerp(knobX, chipX.bimodal, toB), chipX.uniform, toU);
    fy = lerp(sliderY, chipsY + 22, toB);
    fOpacity = clamp((f - 420) / 10) * clamp((620 - f) / 20);
    press = (f > 462 && f < 482) || (f > 552 && f < 572) ? 1 : 0;
  }

  return (
    <div style={{ position: 'absolute', inset: 0, background: theme.bg, fontFamily: fonts.body, color: theme.text }}>
      <div style={{ position: 'absolute', top: 60, left: 28, right: 28, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Logo size={40} />
        <div><div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24 }}>Curious Lab</div><div style={{ fontSize: 16, color: theme.text2 }}>Central Limit Theorem</div></div>
        <div style={{ marginLeft: 'auto', fontFamily: fonts.mono, fontSize: 14, color: theme.gold, border: '1px solid rgba(251,191,36,.5)', borderRadius: 99, padding: '4px 10px' }}>EP 01</div>
      </div>
      <div style={{ position: 'absolute', top: labTop, left: 0, width: SW, height: labH }}>
        <SamplingLab exp={exp} progress={progress} flight={flight} width={470} height={520} layout="tall" showNormal={f > 280} standardized={false} fs={0.95} time={f / 60} showSamplePanel={false} />
      </div>
      <div style={{ position: 'absolute', top: chipsY, left: 20, right: 20, display: 'flex', gap: 8 }}>
        {(['exponential', 'bimodal', 'uniform'] as const).map((id) => (
          <div key={id} style={{ flex: 1, textAlign: 'center', padding: '12px 0', borderRadius: 12, fontSize: 18, fontWeight: 600, background: id === dist ? theme.cyan : 'rgba(13,33,59,.9)', color: id === dist ? theme.bg : theme.text2, border: `1px solid ${theme.grid}` }}>
            {DISTRIBUTIONS[id].name}
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', top: sliderY - 52, left: sx0, right: SW - sx1, display: 'flex', justifyContent: 'space-between', fontSize: 19 }}>
        <span>Sample size n</span><span style={{ fontFamily: fonts.mono, color: theme.gold, fontWeight: 600 }}>{n}</span>
      </div>
      <div style={{ position: 'absolute', top: sliderY - 4, left: sx0, width: sx1 - sx0, height: 8, borderRadius: 8, background: 'rgba(148,163,184,.25)' }} />
      <div style={{ position: 'absolute', top: sliderY - 4, left: sx0, width: knobDisp - sx0, height: 8, borderRadius: 8, background: theme.cyan }} />
      <div style={{ position: 'absolute', top: sliderY - 14, left: knobDisp - 14, width: 28, height: 28, borderRadius: 99, background: theme.text, border: `5px solid ${theme.cyan}`, boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', top: btnY, left: 20, right: 20, display: 'flex', gap: 10 }}>
        <div style={{ flex: 1, textAlign: 'center', padding: '16px 0', borderRadius: 14, fontWeight: 700, fontSize: 20, background: `linear-gradient(135deg, ${theme.blue}, ${theme.cyan})`, color: '#031021' }}>{f < 280 ? '❚❚ Pause' : '▶ Replay'}</div>
        <div style={{ flex: 1, textAlign: 'center', padding: '16px 0', borderRadius: 14, fontWeight: 600, fontSize: 20, border: `1px solid ${theme.grid}`, background: 'rgba(13,33,59,.9)' }}>⟳ Resample</div>
      </div>
      <div style={{ position: 'absolute', left: fx - 34, top: fy - 34, width: 68, height: 68, borderRadius: 99, background: 'rgba(248,250,252,0.35)', border: '3px solid rgba(248,250,252,0.85)', opacity: fOpacity, transform: `scale(${1 - press * 0.15})`, boxShadow: press ? `0 0 0 14px rgba(56,189,248,0.25)` : 'none' }} />
    </div>
  );
};
