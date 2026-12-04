// 2D typography / data overlay, drawn on its own canvas above the WebGL frame.
import { clamp, seg, ease, easeOut, lerp } from './mathfx.js';

const DISP = '"Inter Display", "Inter", sans-serif';
const BODY = '"Inter", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const MATH = '"Inter", "DejaVu Sans", sans-serif';

const GOLD = '#ffc94a', ORANGE = '#ff7a1a', CYAN = '#3ce8ff', GREEN = '#33ffa2', RED = '#ff4f5e', VIOLET = '#a67bff';
const CMP_COL = [CYAN, ORANGE, GREEN];
const CMP_NAME = ['TOO SMALL', 'TOO LARGE', 'JUST RIGHT'];

function font(size, weight = 700, fam = DISP, style = '') { return `${style} ${weight} ${size}px ${fam}`; }

function text(c, s, x, y, o = {}) {
  const { size = 40, weight = 700, fam = DISP, color = '#fff', align = 'left', alpha = 1, glow = 0, glowColor = color,
    ls = 0, baseline = 'alphabetic', style = '', stroke = 0 } = o;
  if (alpha <= 0.003) return 0;
  c.save();
  c.globalAlpha = clamp(alpha);
  c.font = font(size, weight, fam, style);
  c.letterSpacing = ls + 'px';
  c.textAlign = align; c.textBaseline = baseline;
  if (stroke) { c.save(); c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = stroke * 2.2; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillText(s, x, y); c.restore(); }
  if (glow) { c.shadowColor = glowColor; c.shadowBlur = glow; }
  c.fillStyle = color;
  c.fillText(s, x, y);
  if (glow) { c.shadowBlur = glow * 0.4; c.fillText(s, x, y); }
  const w = c.measureText(s).width;
  c.restore();
  return w;
}
function measure(c, s, size, weight = 700, fam = DISP, ls = 0, style = '') {
  c.save(); c.font = font(size, weight, fam, style); c.letterSpacing = ls + 'px'; const w = c.measureText(s).width; c.restore(); return w;
}
function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g;
}
function glass(c, x, y, w, h, r = 28, alpha = 1, edge = 'rgba(140,200,255,0.35)') {
  if (alpha <= 0.003) return;
  c.save(); c.globalAlpha = clamp(alpha);
  c.beginPath(); c.roundRect(x, y, w, h, r);
  c.fillStyle = grad(c, x, y, x, y + h, ['rgba(16,20,48,0.72)', 'rgba(8,10,28,0.78)']);
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 40; c.fill(); c.shadowBlur = 0;
  c.lineWidth = 2; c.strokeStyle = grad(c, x, y, x + w, y + h, [edge, 'rgba(255,255,255,0.06)', edge]); c.stroke();
  c.restore();
}
// staggered word reveal; returns nothing
function revealLine(c, words, x, y, t, t0, o = {}) {
  const { size = 80, gap = 0.07, colors = [], align = 'center', exitT = 1e9, exitDur = 0.35 } = o;
  const widths = words.map(w => measure(c, w, size, 800, DISP, -1));
  const space = size * 0.28;
  const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  let cx = align === 'center' ? x - total / 2 : x;
  const ex = seg(t, exitT, exitT + exitDur);
  words.forEach((w, i) => {
    const p = easeOut(seg(t, t0 + i * gap, t0 + i * gap + 0.45));
    const dy = (1 - p) * 46 - ex * 30;
    const col = colors[i] || '#ffffff';
    const fill = col === 'gold' ? grad(c, cx, y - size, cx + widths[i], y, ['#fff1b8', '#ffc94a', '#ff8a1a']) : col;
    text(c, w, cx, y + dy, { size, weight: 800, color: fill, alpha: p * (1 - ex), glow: 26, glowColor: col === 'gold' ? 'rgba(255,170,40,0.75)' : 'rgba(120,180,255,0.45)', ls: -1 });
    cx += widths[i] + space;
  });
}

function fmt(v, d = 2) { return (Math.abs(v) < 1e-9 ? 0 : v).toFixed(d); }

// ------------------------------------------------------------------ main entry
export function drawHUD(c, t, st, env) {
  const { W, H, S, SIM, TL, M, project } = env;
  const SC = TL.scenes, VO = TL.vo, EV = TL.events;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W * S, H * S);
  c.setTransform(S, 0, 0, S, 0, 0);
  const cam = st.cam;
  const full = [0, 0, W, H];
  const P = (v, cm = cam, rect = full) => project(v, cm, rect);
  if (env.cover) { drawCover(c, W, H); return; }

  // ================================================================= SCENE 1
  if (t < SC.s2[0] + 0.1) {
    revealLine(c, ['HOW', 'DOES', 'AI', 'KNOW'], W / 2, 392, t, 0.18, { size: 86, exitT: 3.55 });
    revealLine(c, ['WHEN', "IT'S", 'WRONG?'], W / 2, 490, t, 0.42, { size: 86, colors: [null, null, 'gold'], exitT: 3.6 });
  }

  // ================================================================= SCENE 2
  if (t >= SC.s2[0] && t < SC.s3[0] + 0.3) {
    // dim the world behind the network card
    if (st.hud.dim > 0) { c.fillStyle = `rgba(2,3,12,${st.hud.dim})`; c.fillRect(0, 0, W, H); }
    drawNetworkCard(c, t, st, P);
    // axes labels
    if (st.axes && st.axes.ax > 0.05) {
      const { O, ax } = st.axes;
      const ends = [[O.x - 7.2, O.y, O.z], [O.x, O.y, O.z + 7.2], [O.x, O.y + 6.6, O.z]];
      const names = ['w₁', 'w₂', 'LOSS'];
      const cols = ['#bfe6ff', '#bfe6ff', '#ffd27a'];
      ends.forEach((e, i) => {
        const v = st.axes.O.clone().set(e[0], e[1], e[2]);
        const [x, y, z] = P(v);
        if (z < 1) text(c, names[i], clamp(x, 70, 980), clamp(y, 230, 1580), { size: 38, weight: 700, fam: MATH, color: cols[i], align: 'center', alpha: ax * (1 - seg(t, 12.2, 12.6)), glow: 14, stroke: 6 });
      });
    }
    // random initialisation label
    const ri = seg(t, 8.5, 8.8) * (1 - seg(t, 9.5, 9.9));
    if (ri > 0 && st.ballAnchor) {
      const [x, y] = P(st.ballAnchor);
      text(c, 'random start', x, y - 70, { size: 40, weight: 800, color: '#ffe08a', align: 'center', alpha: ri, glow: 16, stroke: 6 });
      text(c, 'θ₀', x, y - 118, { size: 46, weight: 600, fam: MATH, style: 'italic', color: '#fff', align: 'center', alpha: ri, glow: 14, stroke: 6 });
    }
    // legend: elevation = error
    const l1 = seg(t, 9.6, 10.0) * (1 - seg(t, 12.25, 12.6));
    const l2 = seg(t, 10.95, 11.35) * (1 - seg(t, 12.25, 12.6));
    if (l1 > 0) {
      const x0 = 120, y0 = 330;
      c.save(); c.globalAlpha = l1;
      // palette bar
      c.beginPath(); c.roundRect(x0, y0 - 6, 16, 168, 8);
      c.fillStyle = grad(c, 0, y0, 0, y0 + 160, ['#f2104d', '#ff4308', '#ffa90d', '#08cc5c', '#05b8db', '#0533bf', '#03093a']); c.fill();
      c.restore();
      const e1 = easeOut(l1), e2 = easeOut(l2);
      text(c, 'Higher elevation', x0 + 44, y0 + 40 + (1 - e1) * 20, { size: 50, weight: 800, color: '#fff', alpha: l1, glow: 18, glowColor: 'rgba(255,120,60,0.6)' });
      text(c, '= Higher error', x0 + 44, y0 + 92 + (1 - e1) * 20, { size: 44, weight: 700, color: grad(c, x0, 0, x0 + 500, 0, ['#ffb03a', '#ff4a3a']), alpha: l1, glow: 18, glowColor: 'rgba(255,100,40,0.7)' });
      text(c, 'Lower elevation = Lower error', x0 + 44, y0 + 152 + (1 - e2) * 20, { size: 38, weight: 700, color: grad(c, x0, 0, x0 + 600, 0, ['#4cf0ff', '#8fb8ff']), alpha: l2, glow: 16, glowColor: 'rgba(60,180,255,0.7)' });
    }
    // footnote: two parameters vs billions
    const fn = seg(t, 10.3, 10.7) * (1 - seg(t, 12.3, 12.6));
    if (fn > 0) {
      const y0 = 1395 + (1 - easeOut(fn)) * 30;
      glass(c, 80, y0, 860, 150, 26, fn);
      text(c, 'Only 2 parameters shown, so we can see it.', 118, y0 + 60, { size: 33, weight: 600, fam: BODY, color: '#e8f0ff', alpha: fn });
      text(c, 'Real models have millions — even billions.', 118, y0 + 110, { size: 33, weight: 700, fam: BODY, color: CYAN, alpha: fn });
    }
  }
  // illustrative tag (scenes 2–3)
  {
    const a = seg(t, 7.6, 8.2) * (1 - seg(t, 20.0, 20.4));
    if (a > 0) tag(c, 'ILLUSTRATIVE LOSS LANDSCAPE', 80, 1585, a, VIOLET);
  }

  // ================================================================= SCENE 3
  if (t >= SC.s3[0] && t < SC.s4[0] + 0.2) {
    const out = 1 - seg(t, 19.9, 20.25);
    // arrow labels
    const ar = st.arrows;
    if (ar) {
      if (ar.gA > 0.05) {
        const [x, y] = P(ar.tipG);
        const xx = clamp(x, 240, 740), yy = clamp(y - 20, 560, 1280);
        text(c, 'GRADIENT', xx, yy, { size: 40, weight: 800, color: '#ff7a4a', align: 'center', alpha: ar.gA * out, glow: 20, stroke: 7, ls: 2 });
        text(c, 'steepest increase in error', xx, yy + 40, { size: 28, weight: 600, fam: BODY, color: '#ffd2bf', align: 'center', alpha: ar.gA * out, stroke: 6 });
      }
      if (ar.nA > 0.05) {
        const [x, y] = P(ar.tipN);
        const xx = clamp(x, 260, 820), yy = clamp(y + 50, 560, 1280);
        text(c, 'NEGATIVE GRADIENT', xx, yy, { size: 40, weight: 800, color: GREEN, align: 'center', alpha: ar.nA * out, glow: 20, stroke: 7, ls: 2 });
        text(c, 'steepest decrease', xx, yy + 40, { size: 28, weight: 600, fam: BODY, color: '#c8ffe6', align: 'center', alpha: ar.nA * out, stroke: 6 });
      }
    }
    // formula
    drawFormula(c, t, out);
    // loss readout
    const la = seg(t, 12.9, 13.4) * out;
    if (la > 0 && st.lossNow !== undefined) lossCard(c, 80, 1340, st.lossNow, st.lossStart, la, 'LOSS (illustrative)');
  }

  // ================================================================= SCENE 4
  if (t >= SC.s4[0] && t < SC.s5[0] + 0.2) drawExperiment(c, t, st, env);

  // ================================================================= SCENE 5
  if (t >= SC.s5[0] - 0.05 && t < SC.s6[0] + 0.6) drawFit(c, t, st, env);

  // ================================================================= SCENE 6
  if (t >= SC.s6[0] - 0.1 && t < SC.s7[0] + 0.6) drawLoop(c, t, st, env);

  // ================================================================= SCENE 7
  if (t >= SC.s7[0]) drawEnd(c, t);
}

function tag(c, s, x, y, a, col) {
  const w = measure(c, s, 22, 700, BODY, 3) + 36;
  c.save(); c.globalAlpha = a;
  c.beginPath(); c.roundRect(x, y - 30, w, 44, 22); c.fillStyle = 'rgba(12,10,32,0.6)'; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = col; c.stroke();
  c.restore();
  text(c, s, x + 18, y, { size: 22, weight: 700, fam: BODY, color: '#e9ddff', alpha: a, ls: 3 });
}

function lossCard(c, x, y, L, L0, a, label = 'LOSS') {
  glass(c, x, y, 360, 170, 26, a);
  text(c, label, x + 30, y + 46, { size: 22, weight: 700, fam: BODY, color: '#9fb4d9', alpha: a, ls: 3 });
  text(c, fmt(L, 2), x + 30, y + 120, { size: 70, weight: 600, fam: MONO, color: '#ffffff', alpha: a, glow: 18, glowColor: 'rgba(80,200,255,0.6)' });
  const d = L - L0;
  if (d < -0.005) {
    text(c, '▼ ' + fmt(-d, 2), x + 340, y + 118, { size: 30, weight: 700, fam: MONO, color: GREEN, align: 'right', alpha: a, glow: 12 });
  }
}

// ----------------------------------------------------------------- scene 2 network card
function drawNetworkCard(c, t, st, P) {
  const a = seg(t, 4.05, 4.45) * (1 - seg(t, 6.95, 7.45));
  if (a <= 0) return;
  const X = 80, Y = 640, Wd = 920, Hd = 560;
  const lift = (1 - easeOut(seg(t, 4.05, 4.6))) * 40;
  c.save(); c.translate(0, lift);
  glass(c, X, Y, Wd, Hd, 34, a);
  text(c, 'A TINY NEURAL NETWORK', X + 40, Y + 58, { size: 24, weight: 700, fam: BODY, color: '#9fb4d9', alpha: a, ls: 4 });
  const layers = [[3, 210], [4, 400], [1, 590]];
  const cy = Y + 300;
  const nodes = layers.map(([n, x]) => Array.from({ length: n }, (_, k) => [x, cy + (k - (n - 1) / 2) * 95]));
  const na = seg(t, 4.3, 4.8);
  // edges
  let ei = 0;
  const hiEdges = { 1: 'w₁', 9: 'w₂' };
  const hi = seg(t, 6.35, 6.7);
  for (let l = 0; l < 2; l++) for (const p of nodes[l]) for (const q of nodes[l + 1]) {
    const isHi = hiEdges[ei] !== undefined;
    c.save(); c.globalAlpha = a * na * (isHi ? 1 : lerp(1, 0.35, hi));
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]);
    c.lineWidth = isHi ? lerp(2, 6, hi) : 2;
    c.strokeStyle = isHi ? `rgba(255,${Math.round(lerp(150, 200, hi))},${Math.round(lerp(220, 60, hi))},1)` : 'rgba(120,170,255,0.55)';
    if (isHi && hi > 0) { c.shadowColor = GOLD; c.shadowBlur = 20 * hi; }
    c.stroke(); c.restore();
    // signal pulses
    const sp = (t - 4.6 - l * 0.35) / 0.5;
    if (sp > 0 && sp < 1) {
      c.save(); c.globalAlpha = a; c.fillStyle = CYAN; c.shadowColor = CYAN; c.shadowBlur = 14;
      c.beginPath(); c.arc(lerp(p[0], q[0], sp), lerp(p[1], q[1], sp), 5, 0, Math.PI * 2); c.fill(); c.restore();
    }
    if (isHi && hi > 0) {
      text(c, hiEdges[ei], lerp(p[0], q[0], 0.45), lerp(p[1], q[1], 0.45) - 14, { size: 36, weight: 700, fam: MATH, color: GOLD, align: 'center', alpha: a * hi, glow: 16, stroke: 6 });
    }
    ei++;
  }
  nodes.flat().forEach(([x, y], i) => {
    c.save(); c.globalAlpha = a * na;
    c.beginPath(); c.arc(x, y, 20, 0, Math.PI * 2);
    c.fillStyle = grad(c, x - 20, y - 20, x + 20, y + 20, ['#7fe9ff', '#3a6bff']); c.shadowColor = '#4fb8ff'; c.shadowBlur = 22; c.fill();
    c.restore();
  });
  if (hi > 0) text(c, 'weights = the model’s parameters', X + 40, Y + Hd - 40, { size: 30, weight: 700, fam: BODY, color: GOLD, alpha: a * hi });
  // prediction vs actual bars
  const base = Y + 470, k = 62;
  const bx1 = 720, bx2 = 860, bw = 70;
  const g1 = easeOut(seg(t, 4.95, 5.35)), g2 = easeOut(seg(t, 5.2, 5.6));
  const yhat = 2.1, ytrue = 5.0;
  c.save(); c.globalAlpha = a;
  c.fillStyle = grad(c, 0, base - yhat * k, 0, base, ['#7fe9ff', '#2a5bff']); c.shadowColor = CYAN; c.shadowBlur = 18;
  c.beginPath(); c.roundRect(bx1 - bw / 2, base - yhat * k * g1, bw, yhat * k * g1, 10); c.fill();
  c.fillStyle = grad(c, 0, base - ytrue * k, 0, base, ['#ffffff', '#9aa9c9']); c.shadowColor = '#fff'; c.shadowBlur = 10;
  c.beginPath(); c.roundRect(bx2 - bw / 2, base - ytrue * k * g2, bw, ytrue * k * g2, 10); c.fill();
  c.restore();
  // output link
  c.save(); c.globalAlpha = a * g1; c.setLineDash([6, 8]); c.strokeStyle = 'rgba(120,220,255,0.7)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(612, cy); c.lineTo(bx1 - bw / 2 - 8, base - yhat * k + 10); c.stroke(); c.restore();
  text(c, 'ŷ = 2.1', bx1, base + 44, { size: 30, weight: 700, fam: MATH, color: CYAN, align: 'center', alpha: a * g1 });
  text(c, 'predicted', bx1, base + 76, { size: 22, weight: 600, fam: BODY, color: '#9fb4d9', align: 'center', alpha: a * g1 });
  text(c, 'y = 5.0', bx2, base + 44, { size: 30, weight: 700, fam: MATH, color: '#fff', align: 'center', alpha: a * g2 });
  text(c, 'actual', bx2, base + 76, { size: 22, weight: 600, fam: BODY, color: '#9fb4d9', align: 'center', alpha: a * g2 });
  // error bracket
  const eb = easeOut(seg(t, 5.6, 6.0));
  if (eb > 0) {
    const yT = base - ytrue * k, yH = base - yhat * k;
    c.save(); c.globalAlpha = a * eb; c.strokeStyle = RED; c.lineWidth = 4; c.shadowColor = RED; c.shadowBlur = 16;
    c.beginPath(); c.moveTo(bx1 - bw / 2, yT); c.lineTo(bx2 + bw / 2, yT); c.stroke();
    c.beginPath(); c.moveTo(bx1, yH); c.lineTo(bx1, lerp(yH, yT, eb)); c.stroke();
    c.restore();
    text(c, 'error', bx1 - 52, (yT + yH) / 2 + 10, { size: 30, weight: 800, color: RED, align: 'right', alpha: a * eb, glow: 14 });
  }
  const lf = seg(t, 5.95, 6.3) * (1 - seg(t, 6.35, 6.6));
  if (lf > 0) text(c, 'loss = (ŷ − y)² = 8.41', X + 40, Y + Hd - 40, { size: 32, weight: 700, fam: MATH, color: '#ffb0b6', alpha: a * lf });
  c.restore();
}

// ----------------------------------------------------------------- scene 3 formula
function drawFormula(c, t, out) {
  const a = seg(t, 14.3, 14.8) * out;
  if (a <= 0) return;
  const y = 380, size = 66;
  const toks = [
    { s: 'θ', sub: 'new', hi: [18.5, 20.2], col: CYAN, cap: 'new parameters' },
    { s: ' = ', hi: null },
    { s: 'θ', sub: 'old', hi: null },
    { s: ' − ', hi: [17.3, 18.2], col: GREEN, cap: 'opposite direction' },
    { s: 'α', hi: [17.9, 18.9], col: GOLD, cap: 'learning rate (step size)' },
    { s: '∇L(θ)', hi: [14.3, 17.2], col: '#ff7a4a', cap: 'gradient' },
  ];
  let total = 0;
  for (const tk of toks) { tk.w = measure(c, tk.s, size, 500, MATH, 0, tk.s === 'θ' || tk.s === 'α' ? 'italic' : ''); tk.ws = tk.sub ? measure(c, tk.sub, size * 0.45, 600, BODY) + 4 : 0; total += tk.w + tk.ws; }
  glass(c, 70, y - 120, 940, 190, 32, a);
  let x = 540 - total / 2;
  const capY = y + 52;
  for (const tk of toks) {
    const hv = tk.hi ? Math.sin(Math.PI * seg(t, tk.hi[0], tk.hi[1])) : 0;
    const hon = tk.hi ? (seg(t, tk.hi[0], tk.hi[0] + 0.2) * (1 - seg(t, tk.hi[1] - 0.2, tk.hi[1]))) : 0;
    if (hon > 0) {
      c.save(); c.globalAlpha = a * hon * 0.9;
      c.beginPath(); c.roundRect(x - 8, y - size + 2, tk.w + tk.ws + 16, size + 22, 14);
      c.fillStyle = tk.col + '33'; c.fill(); c.lineWidth = 2; c.strokeStyle = tk.col; c.stroke(); c.restore();
      text(c, tk.cap, 540, capY, { size: 28, weight: 700, fam: BODY, color: tk.col, align: 'center', alpha: a * hon });
    }
    const col = hon > 0 ? tk.col : '#ffffff';
    text(c, tk.s, x, y, { size, weight: 500, fam: MATH, style: tk.s === 'θ' || tk.s === 'α' ? 'italic' : '', color: col, alpha: a, glow: hon ? 18 : 6, glowColor: hon ? tk.col : 'rgba(140,190,255,0.5)' });
    if (tk.sub) text(c, tk.sub, x + tk.w + 2, y + 14, { size: size * 0.45, weight: 600, fam: BODY, color: col, alpha: a });
    x += tk.w + tk.ws;
  }
}

// ----------------------------------------------------------------- scene 4 learning-rate experiment
function drawExperiment(c, t, st, env) {
  const { W, H, SIM, TL, M } = env;
  const EV = TL.events, VO = TL.vo;
  // surface label during the morph
  const ta = seg(t, 20.5, 20.9) * (1 - seg(t, 21.8, 22.2));
  if (ta > 0) {
    text(c, 'REAL LOSS SURFACE', 540, 330, { size: 54, weight: 800, color: '#fff', align: 'center', alpha: ta, glow: 22, ls: 2 });
    text(c, 'linear regression  ·  ŷ = wx + b  ·  mean squared error', 540, 382, { size: 28, weight: 600, fam: BODY, color: '#bcd0ff', align: 'center', alpha: ta });
  }
  const s = st.split || 0;
  if (s < 0.02 || !st.rects) return;
  const rects = st.rects;
  // fade the outer worlds in from darkness while they open up (hides extreme-aspect frames)
  const open = seg(s, 0.45, 1.0) * (t < 30 ? 1 : 1);
  if (open < 1) {
    c.fillStyle = `rgba(2,3,12,${1 - open})`;
    for (const i of [0, 2]) { const r = rects[i]; if (r[3] > 0) c.fillRect(r[0], r[1], r[2], r[3]); }
  }
  const after = 1 - seg(t, 32.95, 33.3);
  const la = seg(t, 22.0, 22.6) * after;
  // which panel is being talked about
  const focus = t >= VO.s4b && t < 25.0 ? 0 : t >= VO.s4c && t < 28.45 ? 1 : t >= VO.s4d && t < 32.0 ? 2 : -1;
  const steps = EV.cmp_steps;
  const u = (t - EV.cmp_start) / EV.cmp_step;
  const kf = clamp(u, 0, steps);
  for (let i = 0; i < 3; i++) {
    const r = rects[i];
    if (r[3] < 20) continue;
    const key = ['small', 'large', 'good'][i];
    const run = SIM.cmp[key];
    // dim inactive panels
    const dimA = focus >= 0 && focus !== i ? 0.42 : 0;
    st._dim = st._dim || [0, 0, 0];
    if (dimA > 0) { c.fillStyle = `rgba(0,0,8,${dimA * la})`; c.fillRect(r[0], r[1], r[2], r[3]); }
    const lab = [250, 692, 1322][i];
    const cy = [395, 835, 1452][i];
    const ch = [150, 150, 112][i];
    const col = CMP_COL[i];
    const actv = focus === i ? 1 : 0;
    text(c, CMP_NAME[i], 70, lab + 8, { size: 56, weight: 800, color: col, alpha: la, glow: 18 + 16 * actv, ls: 1, stroke: 8 });
    text(c, 'α = ' + run.lr.toFixed(3), 72, lab + 54, { size: 30, weight: 600, fam: MONO, color: '#e6eeff', alpha: la, stroke: 6 });
    // live loss value
    const k0 = Math.floor(kf), fr = kf - k0;
    const Lc = k0 >= steps ? run.loss[steps] : Math.exp(lerp(Math.log(run.loss[k0]), Math.log(run.loss[Math.min(steps, k0 + 1)]), ease(clamp(fr / 0.7))));
    text(c, 'loss ' + (Lc >= 100 ? Lc.toFixed(0) : Lc.toFixed(2)), 330, lab + 54, { size: 30, weight: 600, fam: MONO, color: col, alpha: la, stroke: 6 });
    // mini loss chart (log scale, shared axes)
    lossChart(c, 70, cy, 330, ch, run.loss, kf, col, la, i === 0);
    // verdict stamp
    const vd = seg(t, 31.9 + i * 0.15, 32.3 + i * 0.15) * after;
    const verdict = ['still far from the minimum', 'diverged ✕', 'converged ✓'][i];
    if (vd > 0) text(c, verdict, 72, lab + 96, { size: 30, weight: 800, fam: BODY, color: i === 0 ? '#9be9ff' : i === 1 ? RED : GREEN, alpha: vd, glow: 12, stroke: 6 });
    // divergence warning
    if (i === 1 && run.loss[Math.min(steps, k0)] > run.loss[0] && vd <= 0) {
      const bl = 0.6 + 0.4 * Math.sin(t * 12);
      text(c, '▲ overshooting', 72, lab + 96, { size: 30, weight: 800, fam: BODY, color: RED, alpha: la * bl, glow: 12, stroke: 6 });
    }
    // separators
    if (i > 0) {
      c.save(); c.globalAlpha = la;
      c.fillStyle = grad(c, 0, 0, W, 0, ['rgba(120,200,255,0)', 'rgba(160,220,255,0.9)', 'rgba(120,200,255,0)']);
      c.fillRect(0, r[1] - 1.5, W, 3); c.restore();
    }
    if (actv) {
      c.save(); c.globalAlpha = la * 0.9; c.strokeStyle = col; c.lineWidth = 4; c.shadowColor = col; c.shadowBlur = 24;
      c.strokeRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12); c.restore();
    }
  }
  // shared step counter + caption
  const kk = Math.min(steps, Math.max(0, Math.floor(u + 0.3)));
  text(c, `STEP ${String(kk).padStart(2, '0')} / ${steps}`, 1000, 258, { size: 30, weight: 600, fam: MONO, color: '#ffffff', align: 'right', alpha: la, stroke: 6, glow: 10 });
  text(c, 'same surface · same start', 1000, 296, { size: 22, weight: 600, fam: BODY, color: '#b9c8ea', align: 'right', alpha: la, stroke: 5 });
}

function lossChart(c, x, y, w, h, loss, kf, col, a, showAxis) {
  if (a <= 0) return;
  const lo = Math.log10(0.1), hi = Math.log10(200);
  const n = loss.length - 1;
  const X = (k) => x + (k / n) * w;
  const Y = (L) => y + h - (clamp((Math.log10(Math.max(L, 1e-3)) - lo) / (hi - lo))) * h;
  c.save(); c.globalAlpha = a;
  c.beginPath(); c.roundRect(x - 10, y - 10, w + 20, h + 20, 14); c.fillStyle = 'rgba(6,8,24,0.55)'; c.fill();
  c.strokeStyle = 'rgba(160,190,255,0.18)'; c.lineWidth = 1;
  for (const L of [0.1, 1, 10, 100]) { c.beginPath(); c.moveTo(x, Y(L)); c.lineTo(x + w, Y(L)); c.stroke(); }
  c.restore();
  if (showAxis) text(c, 'loss (log)', x + w - 4, y + 16, { size: 18, weight: 600, fam: BODY, color: '#8fa3c9', align: 'right', alpha: a });
  c.save(); c.globalAlpha = a;
  c.beginPath();
  const kmax = Math.min(n, kf);
  for (let k = 0; k <= Math.floor(kmax); k++) { const px = X(k), py = Y(loss[k]); k === 0 ? c.moveTo(px, py) : c.lineTo(px, py); }
  const k0 = Math.floor(kmax), fr = kmax - k0;
  let hx = X(k0), hy = Y(loss[k0]);
  if (k0 < n && fr > 0) { hx = X(k0 + fr); hy = lerp(Y(loss[k0]), Y(loss[k0 + 1]), fr); c.lineTo(hx, hy); }
  c.strokeStyle = col; c.lineWidth = 4; c.shadowColor = col; c.shadowBlur = 14; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.arc(hx, Math.max(y - 4, hy), 7, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  c.restore();
}

// ----------------------------------------------------------------- scene 5 regression fit
function drawFit(c, t, st, env) {
  const { W, H, SIM, TL, M, project } = env;
  const EV = TL.events;
  const out = 1 - seg(t, 42.0, 42.5);
  const a = seg(t, 33.7, 34.4) * out;
  if (a <= 0) return;
  // current parameters = exactly the parameters of the sphere
  const fit = st.fit || { params: SIM.fit.path[SIM.fit.path.length - 1], k: SIM.fit.path.length - 1 };
  const [w, b] = fit.params;
  const L = M.lossB(w, b);
  // ---------- plot card
  const cx = 60, cyT = 1030 + (1 - easeOut(seg(t, 33.5, 34.4))) * 120, cw = 880, chh = 540;
  glass(c, cx, cyT, cw, chh, 32, a, 'rgba(255,200,90,0.35)');
  const px0 = cx + 70, px1 = cx + cw - 40, py0 = cyT + 110, py1 = cyT + chh - 60;
  const xmin = -2, xmax = 3, ymin = -3.5, ymax = 8;
  const X = (x) => px0 + (x - xmin) / (xmax - xmin) * (px1 - px0);
  const Y = (y) => py1 - (y - ymin) / (ymax - ymin) * (py1 - py0);
  // axes
  c.save(); c.globalAlpha = a * 0.6; c.strokeStyle = 'rgba(170,190,240,0.35)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(px0, Y(0)); c.lineTo(px1, Y(0)); c.moveTo(X(0), py0); c.lineTo(X(0), py1); c.stroke(); c.restore();
  text(c, 'x', px1 - 6, Y(0) - 12, { size: 26, weight: 500, fam: MATH, style: 'italic', color: '#c8d4f5', alpha: a * 0.8, align: 'right' });
  text(c, 'y', X(0) + 14, py0 + 18, { size: 26, weight: 500, fam: MATH, style: 'italic', color: '#c8d4f5', alpha: a * 0.8 });
  // header: live model
  text(c, 'ŷ = ', cx + 36, cyT + 66, { size: 40, weight: 600, fam: MATH, color: '#fff', alpha: a });
  const wx = measure(c, 'ŷ = ', 40, 600, MATH);
  const sw = (w >= 0 ? '' : '−') + Math.abs(w).toFixed(2);
  text(c, sw, cx + 36 + wx, cyT + 66, { size: 40, weight: 600, fam: MONO, color: GOLD, alpha: a, glow: 10 });
  const w2 = measure(c, sw, 40, 600, MONO);
  text(c, 'x ' + (b >= 0 ? '+ ' : '− '), cx + 36 + wx + w2 + 4, cyT + 66, { size: 40, weight: 500, fam: MATH, style: 'italic', color: '#fff', alpha: a });
  const w3 = measure(c, 'x ' + (b >= 0 ? '+ ' : '− '), 40, 500, MATH, 0, 'italic');
  text(c, Math.abs(b).toFixed(2), cx + 36 + wx + w2 + 4 + w3, cyT + 66, { size: 40, weight: 600, fam: MONO, color: CYAN, alpha: a, glow: 10 });
  text(c, 'MSE ' + L.toFixed(2), cx + cw - 36, cyT + 66, { size: 34, weight: 700, fam: MONO, color: L < 0.5 ? GREEN : '#ffb0b6', align: 'right', alpha: a, glow: 10 });
  // data + residuals
  const xs = SIM.x, ys = SIM.y;
  c.save(); c.beginPath(); c.rect(px0 - 20, py0 - 20, px1 - px0 + 40, py1 - py0 + 40); c.clip();
  const la = seg(t, 34.5, 34.9);
  for (let i = 0; i < xs.length; i++) {
    const yh = w * xs[i] + b, r = ys[i] - yh;
    const ra = la * a;
    if (ra > 0) {
      c.save(); c.globalAlpha = ra * 0.9;
      const mag = clamp(Math.abs(r) / 3);
      c.strokeStyle = `rgba(255,${Math.round(lerp(200, 70, mag))},${Math.round(lerp(120, 80, mag))},1)`;
      c.lineWidth = 3; c.shadowColor = '#ff6a5a'; c.shadowBlur = 8 * mag;
      c.beginPath(); c.moveTo(X(xs[i]), Y(ys[i])); c.lineTo(X(xs[i]), Y(yh)); c.stroke(); c.restore();
    }
  }
  // regression line
  if (la > 0) {
    c.save(); c.globalAlpha = a * la; c.strokeStyle = GOLD; c.lineWidth = 6; c.shadowColor = '#ffb020'; c.shadowBlur = 22; c.lineCap = 'round';
    c.beginPath(); c.moveTo(X(xmin), Y(w * xmin + b)); c.lineTo(X(xmax), Y(w * xmax + b)); c.stroke(); c.restore();
  }
  for (let i = 0; i < xs.length; i++) {
    const pa = easeOut(seg(t, 33.9 + i * 0.025, 34.25 + i * 0.025)) * a;
    if (pa <= 0) continue;
    const hue = 185 + (i / xs.length) * 120;
    c.save(); c.globalAlpha = pa; c.fillStyle = `hsl(${hue},95%,66%)`; c.shadowColor = `hsl(${hue},95%,60%)`; c.shadowBlur = 16;
    c.beginPath(); c.arc(X(xs[i]), Y(ys[i]), 9 * (0.6 + 0.4 * pa), 0, Math.PI * 2); c.fill(); c.restore();
  }
  c.restore();
  text(c, 'residual = prediction error', px1, py1 + 40, { size: 22, weight: 600, fam: BODY, color: '#ffb0a0', align: 'right', alpha: a * la * 0.9 });
  // ---------- parameter readout on the 3D view
  const rx = 70, ry = 236;
  glass(c, rx, ry, 450, 186, 26, a);
  text(c, 'w', rx + 30, ry + 58, { size: 36, weight: 500, fam: MATH, style: 'italic', color: '#fff', alpha: a });
  text(c, 'slope', rx + 62, ry + 56, { size: 20, weight: 600, fam: BODY, color: '#8fa3c9', alpha: a });
  text(c, w.toFixed(3), rx + 420, ry + 58, { size: 38, weight: 600, fam: MONO, color: GOLD, align: 'right', alpha: a, glow: 10 });
  text(c, 'b', rx + 30, ry + 108, { size: 36, weight: 500, fam: MATH, style: 'italic', color: '#fff', alpha: a });
  text(c, 'intercept', rx + 62, ry + 106, { size: 20, weight: 600, fam: BODY, color: '#8fa3c9', alpha: a });
  text(c, b.toFixed(3), rx + 420, ry + 108, { size: 38, weight: 600, fam: MONO, color: CYAN, align: 'right', alpha: a, glow: 10 });
  // sparkline of the loss so far
  const lossArr = SIM.fit.loss; const n = lossArr.length - 1;
  const kk = fit.k + (fit.e || 0);
  c.save(); c.globalAlpha = a; c.beginPath();
  const sx = rx + 30, sy = ry + 128, swd = 390, sh = 40;
  const Ly = (v) => sy + sh - clamp(Math.log10(v / 0.2) / Math.log10(lossArr[0] / 0.2)) * sh;
  for (let k = 0; k <= Math.min(n, Math.floor(kk)); k++) { const xx = sx + k / n * swd; k ? c.lineTo(xx, Ly(lossArr[k])) : c.moveTo(xx, Ly(lossArr[k])); }
  if (kk < n) c.lineTo(sx + kk / n * swd, Ly(L));
  c.strokeStyle = GREEN; c.lineWidth = 3; c.shadowColor = GREEN; c.shadowBlur = 10; c.stroke(); c.restore();
  // connector from the sphere to the readout: same numbers drive both worlds
  if (st.ballAnchor && st.topRect) {
    const [bx, by] = project(st.ballAnchor, st.cam, st.topRect);
    c.save(); c.globalAlpha = a * 0.8; c.setLineDash([8, 10]); c.lineDashOffset = -t * 40;
    c.strokeStyle = 'rgba(255,210,110,0.9)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(rx + 225, ry + 186); c.lineTo(bx, by - 18); c.stroke();
    c.beginPath(); c.moveTo(bx, by + 18); c.lineTo(bx, cyT); c.stroke();
    c.restore();
    text(c, 'same w, b', bx + 14, (by + cyT) / 2, { size: 22, weight: 700, fam: BODY, color: GOLD, alpha: a * 0.9, stroke: 5 });
  }
  text(c, `step ${Math.min(n, Math.max(0, fit.k))} / ${n}`, 1000, 260, { size: 26, weight: 600, fam: MONO, color: '#fff', align: 'right', alpha: a, stroke: 5 });
}

// ----------------------------------------------------------------- scene 6 loop words
function drawLoop(c, t, st, env) {
  const W0 = env.W;
  const { TL } = env;
  const times = TL.events.word_times;
  const words = ['PREDICT', 'MEASURE ERROR', 'CALCULATE GRADIENT', 'UPDATE', 'REPEAT'];
  const out = 1 - seg(t, 49.2, 49.7);
  const y0 = 1060, dy = 92;
  const sa = seg(t, 42.2, 42.7) * out;
  if (sa > 0) { c.save(); c.globalAlpha = sa; c.fillStyle = grad(c, 0, 880, 0, 1600, ['rgba(2,3,14,0)', 'rgba(2,3,14,0.62)', 'rgba(2,3,14,0.62)', 'rgba(2,3,14,0)']); c.fillRect(0, 880, W0, 720); c.restore(); }
  const cols = [CYAN, '#ff6f7a', '#ff9a3a', GOLD, GREEN];
  let active = -1; times.forEach((tt, i) => { if (t >= tt - 0.05) active = i; });
  words.forEach((wd, i) => {
    const p = easeOut(seg(t, times[i] - 0.05, times[i] + 0.3));
    if (p <= 0) return;
    const isA = i === active && t < 47.95;
    const a = p * out * (isA ? 1 : 0.55);
    const size = isA ? lerp(56, 62, Math.sin(Math.PI * seg(t, times[i], times[i] + 0.5))) : 52;
    const y = y0 + i * dy + (1 - p) * 24;
    text(c, String(i + 1).padStart(2, '0'), 262, y, { size: 24, weight: 600, fam: MONO, color: cols[i], align: 'right', alpha: a });
    text(c, wd, 290, y, { size, weight: 800, color: isA ? '#ffffff' : cols[i], alpha: a, glow: isA ? 26 : 8, glowColor: cols[i], ls: 1, stroke: 7 });
  });
  // loop arrow from REPEAT back to PREDICT
  const la = ease(seg(t, times[4] + 0.1, times[4] + 0.75)) * out;
  if (la > 0) {
    const xL = 210, yA = y0 + 4 * dy - 14, yB = y0 - 14;
    c.save(); c.strokeStyle = GREEN; c.lineWidth = 4; c.shadowColor = GREEN; c.shadowBlur = 16; c.globalAlpha = 0.9;
    c.beginPath();
    const pts = 60;
    for (let i = 0; i <= pts * la; i++) {
      const s = i / pts; const yy = lerp(yA, yB, s); const xx = xL - Math.sin(Math.PI * s) * 70;
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    }
    c.stroke();
    if (la > 0.97) { c.fillStyle = GREEN; c.beginPath(); c.moveTo(xL + 18, yB); c.lineTo(xL - 4, yB - 12); c.lineTo(xL - 4, yB + 12); c.closePath(); c.fill(); }
    c.restore();
  }
  // headline
  const ha = easeOut(seg(t, 47.95, 48.4)) * out;
  if (ha > 0) {
    text(c, "THAT'S", 540, 330 + (1 - ha) * 30, { size: 44, weight: 700, color: '#ffffff', align: 'center', alpha: ha, ls: 8, glow: 14 });
    text(c, 'GRADIENT DESCENT', 540, 420 + (1 - ha) * 30, { size: 84, weight: 900, color: grad(c, 200, 0, 880, 0, ['#fff1b8', '#ffc94a', '#ff7a1a']), align: 'center', alpha: ha, glow: 30, glowColor: 'rgba(255,160,40,0.7)', ls: -1 });
  }
}

// ----------------------------------------------------------------- scene 7 ending
function drawEnd(c, t) {
  const out = 1 - seg(t, 53.35, 53.9);
  revealLine(c, ['COMPLEX', 'CONCEPTS.'], 540, 760, t, 49.9, { size: 78, exitT: 53.35, exitDur: 0.5 });
  revealLine(c, ['BEAUTIFULLY', 'EXPLAINED.'], 540, 858, t, 50.45, { size: 78, colors: ['gold', 'gold'], exitT: 53.4, exitDur: 0.5 });
  const ba = easeOut(seg(t, 51.2, 51.8)) * out;
  if (ba > 0) {
    c.save(); c.globalAlpha = ba;
    c.fillStyle = grad(c, 300, 0, 780, 0, ['rgba(60,232,255,0)', 'rgba(140,200,255,0.9)', 'rgba(166,123,255,0)']);
    c.fillRect(540 - 220 * ba, 935, 440 * ba, 2); c.restore();
    text(c, 'Curious Data Scientist', 540, 1030 + (1 - ba) * 20, { size: 66, weight: 700, color: grad(c, 220, 0, 860, 0, ['#5cf0ff', '#a67bff', '#ffc94a']), align: 'center', alpha: ba, glow: 26, glowColor: 'rgba(140,140,255,0.6)', ls: 0 });
  }
  const ca = easeOut(seg(t, 51.85, 52.4)) * out;
  if (ca > 0) {
    const s = 'Follow to see machine learning differently';
    const w = measure(c, s, 32, 600, BODY) + 70;
    c.save(); c.globalAlpha = ca;
    c.beginPath(); c.roundRect(540 - w / 2, 1088, w, 66, 33);
    c.fillStyle = 'rgba(20,22,56,0.7)'; c.fill(); c.lineWidth = 2; c.strokeStyle = grad(c, 540 - w / 2, 0, 540 + w / 2, 0, ['#5cf0ff', '#a67bff', '#ffc94a']); c.stroke();
    c.restore();
    text(c, s, 540, 1131, { size: 32, weight: 600, fam: BODY, color: '#ffffff', align: 'center', alpha: ca });
  }
}

// ----------------------------------------------------------------- reel cover
function drawCover(c, W, H) {
  // soft top scrim for legibility
  c.fillStyle = grad(c, 0, 0, 0, 900, ['rgba(3,4,16,0.75)', 'rgba(3,4,16,0.35)', 'rgba(3,4,16,0)']);
  c.fillRect(0, 0, W, 900);
  text(c, 'HOW AI', 540, 470, { size: 132, weight: 900, color: '#ffffff', align: 'center', glow: 30, glowColor: 'rgba(120,180,255,0.55)', ls: -2 });
  text(c, 'ACTUALLY', 540, 600, { size: 132, weight: 900, color: '#ffffff', align: 'center', glow: 30, glowColor: 'rgba(120,180,255,0.55)', ls: -2 });
  text(c, 'LEARNS', 540, 730, { size: 132, weight: 900, color: grad(c, 260, 0, 820, 0, ['#fff1b8', '#ffc94a', '#ff7a1a']), align: 'center', glow: 36, glowColor: 'rgba(255,160,40,0.75)', ls: -2 });
  const s = 'Gradient Descent Visualized';
  const w = measure(c, s, 40, 700, BODY, 1) + 80;
  c.save(); c.beginPath(); c.roundRect(540 - w / 2, 785, w, 74, 37); c.fillStyle = 'rgba(14,16,44,0.72)'; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = grad(c, 540 - w / 2, 0, 540 + w / 2, 0, ['#5cf0ff', '#a67bff', '#ffc94a']); c.stroke(); c.restore();
  text(c, s, 540, 835, { size: 40, weight: 700, fam: BODY, color: '#ffffff', align: 'center', ls: 1 });
  text(c, 'Curious Data Scientist', 540, 1668, { size: 40, weight: 700, color: grad(c, 300, 0, 780, 0, ['#5cf0ff', '#a67bff', '#ffc94a']), align: 'center', glow: 16, glowColor: 'rgba(140,140,255,0.6)', stroke: 8 });
}
