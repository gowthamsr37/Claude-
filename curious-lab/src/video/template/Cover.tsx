import React from 'react';
import { AbsoluteFill } from 'remotion';
import { theme } from '../../theme/theme';
import { fonts } from './fonts';
import { Backdrop, Logo } from './ui';

/**
 * Series cover (1080×1920). All key content sits inside the centred 1080×1350
 * profile-grid crop (y ≈ 285–1635). Pass the headline as lines; wrap words in
 * `accent` to colour them gold. `visual` is an episode-specific 1080×520 slot.
 */
export const SeriesCover: React.FC<{ episode: number; lines: string[]; accent: string[]; visual: React.ReactNode; topic: string }> = ({ episode, lines, accent, visual, topic }) => (
  <AbsoluteFill>
    <Backdrop glow={1.5} />
    <div style={{ position: 'absolute', top: 320, left: 0, right: 0, textAlign: 'center' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, fontFamily: fonts.mono, fontSize: 32, color: theme.cyan, letterSpacing: '0.16em' }}>
        <Logo size={44} /> CURIOUS LAB · EP {String(episode).padStart(2, '0')}
      </div>
      <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 124, lineHeight: 0.98, color: theme.text, marginTop: 30, letterSpacing: '-0.02em' }}>
        {lines.map((l, i) => (
          <div key={i}>{l.split(' ').map((w, j) => <span key={j} style={{ color: accent.includes(w) ? theme.gold : undefined }}>{w} </span>)}</div>
        ))}
      </div>
    </div>
    <div style={{ position: 'absolute', top: 900, left: 0, width: 1080, height: 520 }}>{visual}</div>
    <div style={{ position: 'absolute', top: 1470, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.display, fontSize: 48, color: theme.text }}>{topic}</div>
    <div style={{ position: 'absolute', top: 1545, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.body, fontSize: 30, color: theme.text2 }}>Curious Data Scientist</div>
  </AbsoluteFill>
);
