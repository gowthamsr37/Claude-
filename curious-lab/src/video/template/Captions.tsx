import React from 'react';
import { useCurrentFrame } from 'remotion';
import { theme } from '../../theme/theme';
import { fonts } from './fonts';
import { FPS, type TimedLine } from './timeline';

/**
 * Burned-in captions (most reels are watched muted). Each line is split into
 * short chunks shown in sequence across the line's measured duration; words in
 * `highlight` are drawn in gold.
 */
export const Captions: React.FC<{ lines: TimedLine[]; highlight?: string[]; top?: number }> = ({ lines, highlight = [], top = 1585 }) => {
  const t = useCurrentFrame() / FPS;
  const line = lines.find((l) => t >= l.start && t < l.start + l.duration + 0.15);
  if (!line) return null;
  const words = line.text.replace(/\.\.\./g, '…').split(/\s+/);
  const chunks: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= 4 || /[.,?!:…—]$/.test(w)) { chunks.push(cur); cur = []; }
  }
  if (cur.length) chunks.push(cur);
  // never strand a single word: merge it into its neighbour
  for (let i = chunks.length - 1; i > 0; i--) if (chunks[i].length === 1) { chunks[i - 1].push(...chunks[i]); chunks.splice(i, 1); }
  // allocate time proportional to characters
  const total = chunks.reduce((s, c) => s + c.join(' ').length + 6, 0);
  let acc = 0;
  const u = (t - line.start) / line.duration;
  let idx = chunks.length - 1;
  for (let i = 0; i < chunks.length; i++) {
    acc += (chunks[i].join(' ').length + 6) / total;
    if (u < acc) { idx = i; break; }
  }
  const hl = new Set(highlight.map((h) => h.toLowerCase()));
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top, display: 'flex', justifyContent: 'center' }}>
      <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 52, lineHeight: 1.15, color: theme.text, textAlign: 'center', padding: '12px 26px', borderRadius: 18, background: 'rgba(3,10,22,0.78)', textShadow: '0 2px 12px rgba(0,0,0,0.6)' }}>
        {chunks[idx].map((w, i) => {
          const bare = w.replace(/[.,?!:…—'"]/g, '').toLowerCase();
          return <span key={i} style={{ color: hl.has(bare) ? theme.gold : undefined }}>{w}{i < chunks[idx].length - 1 ? ' ' : ''}</span>;
        })}
      </div>
    </div>
  );
};
