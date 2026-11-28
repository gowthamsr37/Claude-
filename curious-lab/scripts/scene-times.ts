/** Prints an episode's scene boundaries (seconds) as JSON — used by make_voiceover.py. */
const ep = process.argv[2] ?? 'ep01-clt';
const { S, DURATION } = await import(`../src/video/episodes/${ep}/timeline.ts`);
const FPS = 60;
console.log(JSON.stringify({ total: DURATION / FPS, scenes: Object.fromEntries(Object.entries(S as Record<string, number[]>).map(([k, v]) => [k, v[0] / FPS])) }));
export {};
