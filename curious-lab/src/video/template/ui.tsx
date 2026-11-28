import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { theme } from '../../theme/theme';
import { fonts } from './fonts';
import { clamp, easeOut } from '../../viz/scales';

/** Brand backdrop: deep navy, lab grid, slow drifting particles. */
export const Backdrop: React.FC<{ glow?: number }> = ({ glow = 1 }) => {
  const f = useCurrentFrame();
  const dots = Array.from({ length: 46 }, (_, i) => {
    const sx = (i * 977) % 1080;
    const sy = (i * 613 + f * (0.25 + (i % 5) * 0.08)) % 2000;
    return <circle key={i} cx={sx + Math.sin(f / 90 + i) * 14} cy={1960 - sy} r={1.5 + (i % 3)} fill={i % 4 ? theme.cyan : theme.gold} opacity={0.12 + (i % 4) * 0.04} />;
  });
  return (
    <div style={{ position: 'absolute', inset: 0, background: theme.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: glow, background: `radial-gradient(900px 700px at 80% 8%, rgba(59,130,246,0.22), transparent 65%), radial-gradient(800px 700px at 0% 75%, rgba(56,189,248,0.10), transparent 60%)` }} />
      <div style={{ position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${theme.grid} 1px, transparent 1px), linear-gradient(90deg, ${theme.grid} 1px, transparent 1px)`, backgroundSize: '54px 54px', opacity: 0.35 }} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{dots}</svg>
    </div>
  );
};

/** Absolute frame at which the enclosing <Sequence> starts. */
export const SceneStart = React.createContext(0);

/** Big kinetic caption: words rise in one by one. */
export const Headline: React.FC<{ text: string; from: number; to: number; y: number; size?: number; color?: string; accent?: string[]; align?: 'center' | 'left'; weight?: number }> = ({ text, from, to, y, size = 78, color = theme.text, accent = [], align = 'center', weight = 700 }) => {
  const f = useCurrentFrame() + React.useContext(SceneStart);
  if (f < from - 2 || f > to + 14 || f < 0 && from >= 0) return null;
  const out = clamp((to - f) / 14 + 1, 0, 1);
  const words = text.split(' ');
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: y, textAlign: align, fontFamily: fonts.display, fontWeight: weight, fontSize: size, lineHeight: 1.06, letterSpacing: '-0.01em', color, opacity: f > to ? out : 1, textShadow: '0 6px 40px rgba(0,0,0,0.6)' }}>
      {words.map((w, i) => {
        const t = easeOut(clamp((f - from - i * 4) / 16));
        const isAccent = accent.includes(w.replace(/[.,?]/g, ''));
        return (
          <span key={i} style={{ display: 'inline-block', marginRight: '0.26em', transform: `translateY(${(1 - t) * 40}px)`, opacity: t, color: isAccent ? theme.gold : undefined }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const Chip: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = theme.cyan, style }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '12px 22px', borderRadius: 999, border: `2px solid ${color}`, color, fontFamily: fonts.mono, fontWeight: 600, fontSize: 30, letterSpacing: '0.06em', background: 'rgba(7,20,38,0.75)', ...style }}>
    {children}
  </div>
);

export const fade = (f: number, a: number, b: number, len = 18) =>
  Math.min(interpolate(f, [a, a + len], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), interpolate(f, [b - len, b], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

export const BrandBug: React.FC<{ episode: number }> = ({ episode }) => (
  <div style={{ position: 'absolute', left: 60, top: 70, display: 'flex', alignItems: 'center', gap: 16, fontFamily: fonts.body, color: theme.text2, fontSize: 28 }}>
    <svg viewBox="0 0 32 32" width={44} height={44}><circle cx="16" cy="16" r="15" fill="none" stroke={theme.cyan} strokeWidth="2" /><path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke={theme.gold} strokeWidth="2.4" strokeLinecap="round" /></svg>
    <span><b style={{ color: theme.text, fontFamily: fonts.display }}>Curious Lab</b> · Ep {String(episode).padStart(2, '0')}</span>
  </div>
);

export const Logo: React.FC<{ size: number; draw?: number }> = ({ size, draw = 1 }) => (
  <svg viewBox="0 0 32 32" width={size} height={size}>
    <circle cx="16" cy="16" r="15" fill="none" stroke={theme.cyan} strokeWidth="1.4" />
    <path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke={theme.gold} strokeWidth="1.8" strokeLinecap="round" strokeDasharray="40" strokeDashoffset={40 * (1 - draw)} />
  </svg>
);
