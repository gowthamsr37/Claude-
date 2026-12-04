// Mathematics shared by the renderer and the HUD.  Mirrors the GLSL in main.js
// exactly, so the spheres sit on the very surface the GPU draws.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const easeOut = (x) => 1 - Math.pow(1 - x, 3);
export const easeIn = (x) => x * x * x;
export const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const lerp = (a, b, s) => a + (b - a) * s;
export const mix3 = (a, b, s) => a.clone().lerp(b, s);
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ------------------------------------------------ illustrative non-convex landscape f(u, v)
const BUMPS = [ // amplitude, centre u, centre v, sigma
  [2.2, 1.1, 1.0, 0.75], [1.5, -1.6, 0.9, 0.55], [1.0, 0.3, -1.9, 0.5], [-1.6, -0.7, -0.9, 0.7], [-1.0, 1.9, -0.6, 0.45],
];
export function fA(u, v) {
  let s = 0.06 * (u * u + v * v) + 0.25 * Math.sin(1.9 * u + 0.4) * Math.cos(1.6 * v - 0.3);
  for (const [A, a, b, sg] of BUMPS) s += A * Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (2 * sg * sg));
  return s;
}
// exact gradient of fA
export function gradA([u, v]) {
  let gu = 0.12 * u + 0.25 * 1.9 * Math.cos(1.9 * u + 0.4) * Math.cos(1.6 * v - 0.3);
  let gv = 0.12 * v - 0.25 * 1.6 * Math.sin(1.9 * u + 0.4) * Math.sin(1.6 * v - 0.3);
  for (const [A, a, b, sg] of BUMPS) {
    const e = A * Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (2 * sg * sg));
    gu += -e * (u - a) / (sg * sg); gv += -e * (v - b) / (sg * sg);
  }
  return [gu, gv];
}
export let FMIN_A = 0, FRANGE_A = 1;
export const A_SCALE = 1.6;               // world height per unit of f
export const worldA = ([u, v]) => [u * 10 / 3, -v * 10 / 3];
export const paramA = (x, z) => [x * 0.3, -z * 0.3];
export const hA = (x, z) => (fA(x * 0.3, -z * 0.3) - FMIN_A) * A_SCALE;
// world-space slope of hA at parameter p: dh/dx, dh/dz
export function slopeWorldA(p) { const [gu, gv] = gradA(p); return [gu * 0.3 * A_SCALE, -gv * 0.3 * A_SCALE]; }
export const lossA = (p) => (fA(p[0], p[1]) - FMIN_A) + 0.15;   // illustrative loss shown on the readout
export const P0_A = [0.4, 0.6];
export const S1_BALL = [0.98, 0.86];
export const ALPHA_A = 0.2;
export function descendA(p0, alpha, steps) {
  const path = [p0.slice()]; let p = p0.slice();
  for (let i = 0; i < steps; i++) { const g = gradA(p); p = [p[0] - alpha * g[0], p[1] - alpha * g[1]]; path.push(p.slice()); }
  return path;
}
const FLICK = (() => { const r = rng(99); return Array.from({ length: 12 }, () => [r() * 4.4 - 2.2, r() * 4.4 - 2.2]); })();
export const randomFlicker = (i) => FLICK[i % FLICK.length];

// ------------------------------------------------ regression MSE surface L(w, b)
export let SIM = null, SB = 1.43, KB = 0.12, LCAP = 30;
export function lossB(w, b) {
  const m = SIM.moments;
  return w * w * m.xx + b * b + m.yy + 2 * w * b * m.x - 2 * w * m.xy - 2 * b * m.y;
}
export const worldB = ([w, b]) => [(w - SIM.w_star) * SB, -(b - SIM.b_star) * SB];
export const hB = (x, z) => (lossB(SIM.w_star + x / SB, SIM.b_star - z / SB) - SIM.L_star) * KB;
export const height = (x, z, morph) => morph <= 0 ? hA(x, z) : morph >= 1 ? hB(x, z) : lerp(hA(x, z), hB(x, z), morph);

export function initMath(sim) {
  SIM = sim;
  let mn = 1e9, mx = -1e9;
  for (let i = 0; i <= 300; i++) for (let j = 0; j <= 300; j++) {
    const f = fA(-3 + 6 * i / 300, -3 + 6 * j / 300); mn = Math.min(mn, f); mx = Math.max(mx, f);
  }
  FMIN_A = mn; FRANGE_A = mx - mn;
}

// ------------------------------------------------ particle targets
export function galaxyPoint(r) {
  const arms = 3;
  const core = r() < 0.18;
  let rad, ang, y;
  if (core) {
    rad = Math.pow(r(), 1.6) * 3.0; ang = r() * Math.PI * 2; y = (r() - 0.5) * 1.6 * (1 - rad / 3.5);
  } else {
    rad = 1.5 + Math.pow(r(), 0.8) * 13.5;
    const arm = Math.floor(r() * arms);
    ang = arm * 2 * Math.PI / arms + rad * 0.42 + (r() - 0.5) * (0.55 + 0.25 * (1 - rad / 15));
    y = (r() - 0.5) * 0.7 * (1 - rad / 16);
  }
  return [Math.cos(ang) * rad, y + 1.0, Math.sin(ang) * rad];
}
export function buildNetwork() {
  const layers = [4, 6, 6, 3];
  const nodes = [], ids = [];
  const rotY = 0.82, cy = 10.2;
  layers.forEach((n, li) => {
    const x = -5.5 + li * 11 / (layers.length - 1);
    const row = [];
    for (let k = 0; k < n; k++) {
      const y = cy + (k - (n - 1) / 2) * 1.15;
      const p = [x * Math.cos(rotY), y, -x * Math.sin(rotY)];
      row.push(nodes.length); nodes.push(p);
    }
    ids.push(row);
  });
  const edges = [];
  for (let l = 0; l < layers.length - 1; l++) for (const a of ids[l]) for (const b of ids[l + 1]) edges.push([a, b]);
  return { nodes, edges };
}
export function networkPoint(net, r) {
  if (r() < 0.55) {
    const n = net.nodes[Math.floor(r() * net.nodes.length)];
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), rr = 0.26 * Math.cbrt(r());
    return [n[0] + rr * Math.sin(ph) * Math.cos(th), n[1] + rr * Math.cos(ph), n[2] + rr * Math.sin(ph) * Math.sin(th)];
  }
  const [a, b] = net.edges[Math.floor(r() * net.edges.length)];
  const s = r(); const A = net.nodes[a], B = net.nodes[b];
  return [lerp(A[0], B[0], s), lerp(A[1], B[1], s), lerp(A[2], B[2], s)];
}
