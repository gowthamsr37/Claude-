/**
 * Episode timeline: an ordered list of scenes with durations. Start frames are
 * derived, so inserting or lengthening a scene never requires retiming the rest.
 */
export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export type SceneSpec<Id extends string = string> = { id: Id; seconds: number };

export function buildTimeline<Id extends string>(scenes: readonly SceneSpec<Id>[]) {
  const S = {} as Record<Id, readonly [number, number]>;
  let f = 0;
  for (const s of scenes) {
    const len = Math.round(s.seconds * FPS);
    S[s.id] = [f, f + len] as const;
    f += len;
  }
  return { S, total: f, order: scenes.map((s) => s.id) };
}

/** A narration line, anchored to a scene so retiming scenes moves the voice too. */
export type NarrationLine = { scene: string; at: number; slot: number; text: string };
export type TimedLine = NarrationLine & { start: number; duration: number };

export function timeNarration(lines: NarrationLine[], S: Record<string, readonly [number, number]>, measured?: { duration: number }[]): TimedLine[] {
  return lines.map((l, i) => {
    const sc = S[l.scene];
    if (!sc) throw new Error(`Narration line ${i} references unknown scene "${l.scene}"`);
    return { ...l, start: sc[0] / FPS + l.at, duration: measured?.[i]?.duration ?? Math.min(l.slot, l.text.split(' ').length * 0.36) };
  });
}
