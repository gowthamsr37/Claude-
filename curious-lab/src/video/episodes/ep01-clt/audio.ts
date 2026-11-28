import type { AudioCues } from '../../template/audio';
import { FPS } from '../../template/timeline';
import { DURATION, MONTAGE, S, SAMPLE_JOURNEY, expN, expOf, MONTAGE_REPS, landingEvents, pickEvents, sliderSnapFrames } from './timeline';

const t = (f: number) => f / FPS;
const st = (id: keyof typeof S) => t(S[id][0]);

export function cues(): AudioCues {
  // map every landing to the actual sample mean(s) that landed
  const idx: Record<string, number> = {};
  const series = (scene: string, frame: number) => {
    if (scene === 'hook') return { e: expN(30), key: 'hook' };
    if (scene === 'repeat') return { e: expN(5), key: 'repeat' };
    const k = MONTAGE.findIndex((m) => frame >= S.montage[0] + m.at && frame < S.montage[0] + m.at + 200);
    const m = MONTAGE[Math.max(0, k)];
    return { e: expOf(m.id, m.n, MONTAGE_REPS), key: `m${k}` };
  };
  const landings = landingEvents().map((ev) => {
    const { e, key } = series(ev.scene, ev.frame);
    const i0 = idx[key] ?? 0;
    idx[key] = i0 + ev.count;
    const values = Array.from({ length: Math.min(ev.count, 6) }, (_, j) => Math.tanh((e.means[Math.min(e.reps - 1, i0 + j)] - e.popMean) / (e.se * 2)));
    return { t: t(ev.frame), count: ev.count, values, loud: ev.scene === 'repeat' && ev.frame < S.repeat[0] + 160 };
  });
  return {
    durationSec: t(DURATION),
    energy: [
      { at: 0, level: 0.7 }, { at: st('brand'), level: 0.45 }, { at: st('definition'), level: 0.35 },
      { at: st('chapter1'), level: 0.5 }, { at: st('repeat'), level: 0.6 }, { at: st('slider'), level: 0.78 },
      { at: st('montage'), level: 0.7 }, { at: st('recap'), level: 0.85 }, { at: st('cta'), level: 0.75 }, { at: st('outro'), level: 0.6 },
      { at: t(DURATION) - 2, level: 0.25 },
    ],
    arpWindows: [[0, st('brand')], [st('repeat'), st('chapter2')], [st('montage'), st('outro') - 0.4], [st('outro') + 0.4, t(DURATION)]],
    resolveAt: st('outro'),
    picks: pickEvents().map(t),
    landings,
    ticks: [...sliderSnapFrames.map(t), ...[462, 552].map((f) => st('cta') + f / FPS)],
    whooshes: [
      { t: 0.1, len: 2.4, amp: 0.1, rising: true },
      { t: st('brand') - 0.6, len: 0.9, amp: 0.14, rising: false },
      { t: st('chapter1') - 0.3, len: 0.8, amp: 0.16, rising: false },
      { t: t(S.repeat[0] + 160), len: 4.6, amp: 0.22, rising: true },
      { t: st('chapter2') - 0.3, len: 0.8, amp: 0.16, rising: false },
      { t: st('recap') - 0.4, len: 0.9, amp: 0.14, rising: false },
      { t: st('cta') - 0.2, len: 1.0, amp: 0.16, rising: false },
      ...sliderSnapFrames.slice(1).map((f) => ({ t: t(f) - 0.2, len: 0.7, amp: 0.12, rising: false })),
    ],
    bells: [
      { t: st('brand') + 0.1, midi: 69, amp: 0.08 }, { t: st('brand') + 0.2, midi: 76, amp: 0.06 },
      { t: st('definition') + 13.5, midi: 72, amp: 0.06 },
      { t: st('chapter1') + 0.1, midi: 74, amp: 0.06 }, { t: st('chapter2') + 0.1, midi: 74, amp: 0.06 },
      ...MONTAGE.map((m) => ({ t: t(S.montage[0] + m.at + 200), midi: 76, amp: 0.05 })),
      { t: st('recap') + 11.0, midi: 76, amp: 0.1 }, { t: st('recap') + 11.1, midi: 81, amp: 0.07 },
      { t: st('outro') + 2.9, midi: 72, amp: 0.1 }, { t: st('outro') + 3.0, midi: 79, amp: 0.07 },
    ],
    blips: [
      ...[1.0, 4.5, 7.6].map((s) => ({ t: st('definition') + s, f0: 880, f1: 1320, amp: 0.1 })),
      ...[3.5, 5.8, 8.3].map((s) => ({ t: st('recap') + s, f0: 880, f1: 1320, amp: 0.1 })),
      { t: t(SAMPLE_JOURNEY[0] + 0.5 * (SAMPLE_JOURNEY[1] - SAMPLE_JOURNEY[0])), f0: 660, f1: 990, amp: 0.14 },
    ],
    voiceover: 'public/audio/ep01-clt-voice.wav',
    out: 'public/audio/ep01-clt.wav',
  };
}
