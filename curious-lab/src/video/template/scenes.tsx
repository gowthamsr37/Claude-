/**
 * Reusable Curious Lab scenes. Every episode uses the same opening, definition,
 * chapter, recap, call-to-action and outro so the series reads as one product.
 * All timing props are in frames relative to the scene start.
 */
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { brand, theme } from '../../theme/theme';
import { clamp, easeInOut, easeOut } from '../../viz/scales';
import { fonts } from './fonts';
import { Chip, Headline as AbsHeadline, Logo, SceneStart, fade } from './ui';

/** Template scenes time everything relative to their own start. */
const Headline: React.FC<React.ComponentProps<typeof AbsHeadline>> = (p) => (
  <SceneStart.Provider value={0}><AbsHeadline {...p} /></SceneStart.Provider>
);

const rise = (f: number, at: number, len = 18) => easeOut(clamp((f - at) / len));
const riseStyle = (f: number, at: number, dy = 30): React.CSSProperties => ({ opacity: rise(f, at), transform: `translateY(${(1 - rise(f, at)) * dy}px)` });

/* ---------- Brand intro ---------- */
export const BrandIntro: React.FC<{ len: number; episode: number; topic: string }> = ({ len, episode, topic }) => {
  const f = useCurrentFrame();
  const logo = easeOut(clamp((f - 2) / 24));
  return (
    <AbsoluteFill style={{ opacity: fade(f, -20, len + 6, 14) }}>
      <div style={{ position: 'absolute', top: 560, left: 0, right: 0, textAlign: 'center', opacity: logo, transform: `scale(${0.88 + 0.12 * logo})` }}>
        <Logo size={150} draw={logo} />
        <div style={{ fontFamily: fonts.mono, fontSize: 34, color: theme.text2, letterSpacing: '0.22em', marginTop: 36 }}>WELCOME TO</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 160, lineHeight: 1, color: theme.text, letterSpacing: '-0.02em', marginTop: 12 }}>
          CURIOUS <span style={{ color: theme.cyan }}>LAB</span>
        </div>
        <div style={{ ...riseStyle(f, 40), fontFamily: fonts.body, fontSize: 40, color: theme.text2, marginTop: 34 }}>Statistics you can <span style={{ color: theme.gold }}>experiment</span> with.</div>
        <div style={{ ...riseStyle(f, 70), marginTop: 70 }}><Chip color={theme.gold}>EPISODE {String(episode).padStart(2, '0')} · {topic.toUpperCase()}</Chip></div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Definition card ---------- */
export type DefinitionStep = { at: number; text: React.ReactNode; icon?: React.ReactNode };
export const DefinitionCard: React.FC<{ len: number; title: string; steps: DefinitionStep[]; formula?: { at: number; node: React.ReactNode; caption?: string }; footnote?: { at: number; text: string } }> = ({ len, title, steps, formula, footnote }) => {
  const f = useCurrentFrame();
  const active = steps.reduce((a, s, i) => (f >= s.at ? i : a), -1);
  return (
    <AbsoluteFill style={{ opacity: fade(f, -10, len + 6, 14) }}>
      <div style={{ position: 'absolute', top: 200, left: 70, right: 70, ...riseStyle(f, 0) }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 30, color: theme.cyan, letterSpacing: '0.2em' }}>THE DEFINITION</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 84, lineHeight: 1.02, color: theme.text, marginTop: 14, letterSpacing: '-0.01em' }}>{title}</div>
      </div>
      <div style={{ position: 'absolute', top: 520, left: 70, right: 70, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {steps.map((s, i) => (
          <div key={i} style={{ ...riseStyle(f, s.at), display: 'flex', gap: 28, alignItems: 'center', padding: '26px 30px', borderRadius: 24,
            background: i === active ? 'rgba(56,189,248,0.10)' : 'rgba(13,33,59,0.85)', border: `2px solid ${i === active ? theme.cyan : theme.grid}`, transition: 'none' }}>
            <div style={{ flex: 'none', width: 120, height: 120, display: 'grid', placeItems: 'center', borderRadius: 18, background: theme.bg }}>{s.icon}</div>
            <div style={{ fontFamily: fonts.body, fontSize: 42, lineHeight: 1.25, color: i <= active ? theme.text : theme.text2 }}>{s.text}</div>
          </div>
        ))}
      </div>
      {formula && (
        <div style={{ position: 'absolute', top: 1235, left: 0, right: 0, textAlign: 'center', ...riseStyle(f, formula.at) }}>
          <div style={{ display: 'inline-block', fontFamily: fonts.mono, fontSize: 58, fontWeight: 600, color: theme.gold, padding: '18px 40px', borderRadius: 22, border: '2px solid rgba(251,191,36,0.5)', background: 'rgba(13,33,59,0.9)' }}>{formula.node}</div>
          {formula.caption && <div style={{ fontFamily: fonts.body, fontSize: 32, color: theme.text2, marginTop: 16 }}>{formula.caption}</div>}
        </div>
      )}
      {footnote && <div style={{ position: 'absolute', top: 1470, left: 80, right: 80, textAlign: 'center', fontFamily: fonts.mono, fontSize: 27, color: theme.text2, ...riseStyle(f, footnote.at) }}>{footnote.text}</div>}
    </AbsoluteFill>
  );
};

/* ---------- Chapter card ---------- */
export const ChapterCard: React.FC<{ len: number; kicker: string; title: string }> = ({ len, kicker, title }) => {
  const f = useCurrentFrame();
  const w = easeInOut(clamp(f / 22));
  return (
    <AbsoluteFill style={{ opacity: fade(f, -10, len + 4, 12) }}>
      <div style={{ position: 'absolute', top: 760, left: 0, right: 0, textAlign: 'center' }}>
        <div style={{ height: 4, width: 520 * w, margin: '0 auto 40px', background: `linear-gradient(90deg, transparent, ${theme.gold}, transparent)` }} />
        <div style={{ fontFamily: fonts.mono, fontSize: 36, color: theme.gold, letterSpacing: '0.26em', ...riseStyle(f, 4) }}>{kicker}</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 96, color: theme.text, marginTop: 20, lineHeight: 1.05, padding: '0 60px', ...riseStyle(f, 12) }}>{title}</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Recap ---------- */
export const Recap: React.FC<{ len: number; title: string; points: { at: number; text: React.ReactNode }[]; closer?: { at: number; text: string } }> = ({ len, title, points, closer }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: fade(f, -10, len + 6, 14) }}>
      <div style={{ position: 'absolute', top: 230, left: 70, right: 70, ...riseStyle(f, 0) }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 30, color: theme.cyan, letterSpacing: '0.2em' }}>WHAT WE JUST DISCOVERED</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 92, color: theme.text, marginTop: 12, lineHeight: 1.02 }}>{title}</div>
      </div>
      <div style={{ position: 'absolute', top: 560, left: 70, right: 70, display: 'flex', flexDirection: 'column', gap: 30 }}>
        {points.map((p, i) => (
          <div key={i} style={{ ...riseStyle(f, p.at, 40), display: 'flex', gap: 30, alignItems: 'baseline' }}>
            <div style={{ flex: 'none', fontFamily: fonts.mono, fontWeight: 600, fontSize: 44, color: theme.gold }}>{i + 1}</div>
            <div style={{ fontFamily: fonts.body, fontSize: 50, lineHeight: 1.22, color: theme.text }}>{p.text}</div>
          </div>
        ))}
      </div>
      {closer && <Headline text={closer.text} from={closer.at} to={len + 20} y={1290} size={70} accent={closer.text.split(' ').slice(-2).map((w) => w.replace(/[.,]/g, ''))} />}
    </AbsoluteFill>
  );
};

/* ---------- Phone frame for tool demos ---------- */
export const PhoneFrame: React.FC<{ x: number; y: number; w: number; h: number; children: React.ReactNode }> = ({ x, y, w, h, children }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 64, padding: 16, background: '#0B1220', boxShadow: `0 0 0 3px #1E293B, 0 40px 120px rgba(0,0,0,0.6), 0 0 120px rgba(56,189,248,0.18)` }}>
    <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 50, overflow: 'hidden', background: theme.bg }}>
      {children}
      <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', width: 150, height: 34, borderRadius: 20, background: '#000' }} />
    </div>
  </div>
);

/* ---------- Tool call-to-action ---------- */
export const ToolCTA: React.FC<{ len: number; screen: React.ReactNode; headline: string; sub: string }> = ({ len, screen, headline, sub }) => {
  const f = useCurrentFrame();
  const enter = easeOut(clamp((f - 6) / 30));
  return (
    <AbsoluteFill style={{ opacity: fade(f, -10, len + 6, 14) }}>
      <Headline text={headline} from={4} to={len + 20} y={150} size={74} accent={['YOURSELF', 'YOURSELF.']} />
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - enter) * 300}px)`, opacity: enter }}>
        <PhoneFrame x={250} y={380} w={580} h={1130}>{screen}</PhoneFrame>
      </div>
      <div style={{ position: 'absolute', top: 1530, left: 0, right: 0, textAlign: 'center', ...riseStyle(f, 60) }}>
        <Chip color={theme.gold} style={{ fontSize: 34 }}>{sub}</Chip>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Outro ---------- */
export const Outro: React.FC<{ len: number; lines: [string, string]; next?: string }> = ({ len, lines, next }) => {
  const f = useCurrentFrame();
  const b = rise(f, 170, 30);
  return (
    <AbsoluteFill style={{ opacity: fade(f, -10, len + 40, 16) }}>
      <Headline text={lines[0]} from={6} to={150} y={640} size={104} />
      <Headline text={lines[1]} from={60} to={150} y={900} size={104} accent={lines[1].split(' ').slice(-2, -1)} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', opacity: b, transform: `translateY(${(1 - b) * 30}px)` }}>
        <Logo size={140} draw={1} />
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 80, color: theme.text, letterSpacing: '0.04em', marginTop: 36 }}>CURIOUS DATA SCIENTIST</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 36, color: theme.cyan, letterSpacing: '0.14em', marginTop: 22 }}>CURIOUS LAB</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 54, color: theme.gold, marginTop: 80 }}>{brand.motto.toUpperCase()}</div>
        {next && <div style={{ marginTop: 70 }}><Chip color={theme.text2} style={{ fontSize: 30 }}>NEXT EPISODE · {next.toUpperCase()}</Chip></div>}
        <div style={{ fontFamily: fonts.body, fontSize: 34, color: theme.text2, marginTop: 34 }}>Follow {brand.handle}</div>
      </div>
    </AbsoluteFill>
  );
};
