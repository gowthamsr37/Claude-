// How Gradient Descent Actually Works — deterministic frame renderer.
// Every frame is a pure function of time t (seconds). render.cjs drives it
// frame by frame through headless Chromium and pipes frames into FFmpeg.
import * as THREE from 'three';
import { EffectComposer } from './jsm/postprocessing/EffectComposer.js';
import { Pass } from './jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from './jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './jsm/postprocessing/OutputPass.js';
import { ShaderPass } from './jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from './jsm/environments/RoomEnvironment.js';
import { drawHUD } from './hud.js';
import * as M from './mathfx.js';

const Q = new URLSearchParams(location.search);
const S = +(Q.get('scale') || 1);           // 1 → 1080x1920, 2 → 2160x3840
const W = 1080, H = 1920;

const [SIM, TL] = await Promise.all([
  fetch('../build/sim.json').then(r => r.json()),
  fetch('../src/timeline.json').then(r => r.json()),
]);
M.initMath(SIM);
const { clamp, seg, ease, easeOut, easeIn, smooth, lerp, mix3 } = M;
const SC = TL.scenes, VO = TL.vo, EV = TL.events, DUR = TL.duration;

// ---------------------------------------------------------------- renderer
const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
for (const c of [glCanvas, hudCanvas]) {
  c.style.width = W + 'px'; c.style.height = H + 'px';
}
document.getElementById('wrap').style.cssText = `position:relative;width:${W}px;height:${H}px`;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W * S, H * S, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
hudCanvas.width = W * S; hudCanvas.height = H * S;
const hud = hudCanvas.getContext('2d');

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const scene = new THREE.Scene();
const COL = (h) => new THREE.Color(h);

// ---------------------------------------------------------------- shared GLSL
const MATH_GLSL = /* glsl */`
uniform float uMorph;        // 0 = illustrative landscape, 1 = regression MSE surface
uniform float uFminA, uFrangeA;
uniform vec3 uMomA;          // mean(x^2), mean(x), mean(xy)
uniform vec2 uMomB;          // mean(y), mean(y^2)
uniform vec3 uOpt;           // w*, b*, L*
uniform float uSB, uKB, uLcap;
float Gs(vec2 p, vec2 c, float s){ vec2 d = p - c; return exp(-dot(d,d) / (2.0*s*s)); }
float fA(vec2 p){
  return 0.06*dot(p,p) + 2.2*Gs(p,vec2(1.1,1.0),0.75) + 1.5*Gs(p,vec2(-1.6,0.9),0.55)
       + 1.0*Gs(p,vec2(0.3,-1.9),0.5) - 1.6*Gs(p,vec2(-0.7,-0.9),0.7)
       - 1.0*Gs(p,vec2(1.9,-0.6),0.45) + 0.25*sin(1.9*p.x+0.4)*cos(1.6*p.y-0.3);
}
float lossB(vec2 xz){
  float w = uOpt.x + xz.x / uSB;
  float b = uOpt.y - xz.y / uSB;
  return w*w*uMomA.x + b*b + uMomB.y + 2.0*w*b*uMomA.y - 2.0*w*uMomA.z - 2.0*b*uMomB.x;
}
float hA(vec2 xz){ return (fA(vec2(xz.x, -xz.y)*0.3) - uFminA) * 1.6; }
float hB(vec2 xz){ return (lossB(xz) - uOpt.z) * uKB; }
float hMix(vec2 xz){ return mix(hA(xz), hB(xz), uMorph); }
// normalised loss 0..1 used for colour
float nA(vec2 xz){ return clamp((fA(vec2(xz.x,-xz.y)*0.3) - uFminA) / uFrangeA, 0.0, 1.0); }
float nB(vec2 xz){ return clamp((lossB(xz) - uOpt.z) / (uLcap - uOpt.z), 0.0, 1.2); }
vec3 palette(float h){
  vec3 c0 = vec3(0.012,0.035,0.20);  // deep blue
  vec3 c1 = vec3(0.02,0.20,0.75);    // blue
  vec3 c2 = vec3(0.02,0.72,0.86);    // electric cyan
  vec3 c3 = vec3(0.03,0.80,0.36);    // emerald
  vec3 c4 = vec3(1.00,0.66,0.05);    // gold
  vec3 c5 = vec3(1.00,0.26,0.03);    // orange
  vec3 c6 = vec3(0.95,0.06,0.30);    // hot magenta
  h = clamp(h, 0.0, 1.0) * 6.0;
  if (h < 1.0) return mix(c0, c1, h);
  if (h < 2.0) return mix(c1, c2, h-1.0);
  if (h < 3.0) return mix(c2, c3, h-2.0);
  if (h < 4.0) return mix(c3, c4, h-3.0);
  if (h < 5.0) return mix(c4, c5, h-4.0);
  return mix(c5, c6, h-5.0);
}
`;

const commonUniforms = {
  uTime: { value: 0 }, uMorph: { value: 0 },
  uFminA: { value: M.FMIN_A }, uFrangeA: { value: M.FRANGE_A },
  uMomA: { value: new THREE.Vector3(SIM.moments.xx, SIM.moments.x, SIM.moments.xy) },
  uMomB: { value: new THREE.Vector2(SIM.moments.y, SIM.moments.yy) },
  uOpt: { value: new THREE.Vector3(SIM.w_star, SIM.b_star, SIM.L_star) },
  uSB: { value: M.SB }, uKB: { value: M.KB }, uLcap: { value: M.LCAP },
};

// ---------------------------------------------------------------- sky dome
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { uTime: commonUniforms.uTime, uBright: { value: 1 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
  varying vec3 vDir; uniform float uTime; uniform float uBright;
  float hash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 top = vec3(0.0006,0.0008,0.006);
    vec3 mid = vec3(0.006,0.003,0.022);
    vec3 hor = vec3(0.028,0.010,0.055);
    vec3 col = mix(hor, mid, smoothstep(-0.05, 0.25, h));
    col = mix(col, top, smoothstep(0.25, 0.9, h));
    // nebula clouds: violet + teal
    float n = fbm(d*3.0 + vec3(0.0, 0.0, 1.7));
    float n2 = fbm(d*5.0 + vec3(4.0, 1.0, 0.0));
    col += vec3(0.20,0.05,0.32) * pow(n, 3.0) * 0.35 * smoothstep(-0.2, 0.4, h);
    col += vec3(0.00,0.16,0.22) * pow(n2, 4.0) * 0.45;
    // warm glow on the horizon behind the landscape
    col += vec3(0.35,0.12,0.05) * pow(max(0.0, 1.0 - abs(h-0.02)*5.0), 3.0) * 0.25 * (0.6+0.4*d.z*-1.0);
    // stars
    vec3 sp = d * 220.0; vec3 cell = floor(sp);
    float r = hash(cell);
    if (r > 0.985) {
      vec3 c = cell + vec3(hash(cell+1.3), hash(cell+2.7), hash(cell+5.1));
      float dd = length(sp - c);
      float tw = 0.6 + 0.4*sin(uTime*6.2831853*(3.0 + floor(r*1000.0))/54.0 + r*40.0);
      col += vec3(0.8,0.85,1.0) * smoothstep(0.35, 0.0, dd) * tw * smoothstep(-0.05, 0.2, h) * 1.4;
    }
    gl_FragColor = vec4(col * uBright, 1.0);
  }`,
}));
scene.add(sky);

// ---------------------------------------------------------------- floor grid
const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uAlpha: { value: 1 } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`varying vec3 vW; uniform float uAlpha;
  void main(){
    vec2 g = vW.xz / 2.0; vec2 f = abs(fract(g - 0.5) - 0.5) / fwidth(g);
    float line = 1.0 - min(min(f.x, f.y), 1.0);
    float d = length(vW.xz);
    float fade = exp(-d*0.022);
    vec3 col = vec3(0.004,0.006,0.02) + vec3(0.06,0.18,0.45) * line * 0.6;
    col += vec3(0.05,0.02,0.12) * exp(-d*0.05) * 0.5;
    gl_FragColor = vec4(col, (0.25 + 0.75*line) * fade * uAlpha);
  }`,
}));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6;
scene.add(floor);

// ---------------------------------------------------------------- loss surface
const SEGS = 300;
const surfGeo = new THREE.PlaneGeometry(20.6, 20.6, SEGS, SEGS);
surfGeo.rotateX(-Math.PI / 2);
const MAXB = 3;
const surfMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: true, side: THREE.DoubleSide, extensions: { derivatives: true },
  uniforms: {
    ...commonUniforms,
    uReveal: { value: 0 }, uLightDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() },
    uBalls: { value: [new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0)] },
    uBallR: { value: 0.32 },
    uFocus: { value: new THREE.Vector3(0, 0, 0) }, uFocusAmt: { value: 0 }, uFocusR: { value: 3.0 },
    uWarm: { value: 0 }, uCool: { value: 0 }, uContour: { value: 1 }, uFog: { value: new THREE.Color(0x0c0618) },
    uCamPos: { value: new THREE.Vector3() }, uGridAmt: { value: 0.5 }, uEdgeGlow: { value: 1 },
  },
  vertexShader: MATH_GLSL + /* glsl */`
  varying vec3 vW; varying vec3 vN; varying float vLoss; varying vec2 vXZ;
  void main(){
    vec2 xz = position.xz;
    float e = 0.04;
    float h = hMix(xz);
    float hx = hMix(xz + vec2(e,0.0)) - hMix(xz - vec2(e,0.0));
    float hz = hMix(xz + vec2(0.0,e)) - hMix(xz - vec2(0.0,e));
    vN = normalize(vec3(-hx, 2.0*e, -hz));
    vec3 p = vec3(xz.x, h, xz.y);
    vW = p; vXZ = xz;
    vLoss = mix(nA(xz), nB(xz), uMorph);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`,
  fragmentShader: MATH_GLSL + /* glsl */`
  uniform float uTime, uReveal, uBallR, uFocusAmt, uFocusR, uWarm, uCool, uContour, uGridAmt, uEdgeGlow;
  uniform vec3 uLightDir, uBalls[${MAXB}], uFocus, uFog, uCamPos;
  varying vec3 vW; varying vec3 vN; varying float vLoss; varying vec2 vXZ;
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 V = normalize(uCamPos - vW);
    vec3 base = palette(vLoss);
    // lighting: warm key, sky fill, violet rim
    float diff = max(dot(n, uLightDir), 0.0);
    float wrap = max(dot(n, uLightDir)*0.5+0.5, 0.0);
    vec3 skyc = mix(vec3(0.10,0.06,0.20), vec3(0.35,0.50,0.85), n.y*0.5+0.5);
    vec3 col = base * (0.18 + 0.95*diff*vec3(1.0,0.93,0.82) + 0.35*wrap*skyc);
    vec3 Hh = normalize(uLightDir + V);
    float spec = pow(max(dot(n, Hh), 0.0), 60.0);
    col += vec3(1.0,0.9,0.75) * spec * 0.3;
    float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
    col += mix(vec3(0.45,0.20,0.95), vec3(0.2,0.8,1.0), vLoss) * fres * 0.55;
    // soft ambient occlusion from curvature (valleys darker)
    float curv = clamp(fwidth(n.y)*12.0, 0.0, 1.0);
    // contour lines (level sets of the loss) with a slow travelling pulse
    float c = vLoss * 16.0;
    float fw = fwidth(c);
    float fr = fract(c); float dist = min(fr, 1.0 - fr);
    float line = 1.0 - smoothstep(0.0, fw * 1.4, dist);
    float wave = pow(0.5 + 0.5*sin(vLoss*22.0 - uTime*2.4), 8.0);
    col += mix(base, vec3(1.0), 0.55) * line * (0.35 + 1.4*wave) * uContour;
    // parameter grid
    vec2 g = vXZ / 1.0; vec2 gf = abs(fract(g - 0.5) - 0.5) / fwidth(g);
    float gl = 1.0 - min(min(gf.x, gf.y), 1.0);
    col += vec3(0.6,0.8,1.0) * gl * 0.08 * uGridAmt;
    // warm / cool emphasis pulses
    col += base * uWarm * smoothstep(0.55, 0.95, vLoss) * 1.6;
    col += vec3(0.1,0.7,1.0) * uCool * smoothstep(0.30, 0.02, vLoss) * 1.3;
    // ball shadows (analytic, soft)
    float sh = 1.0;
    for (int i = 0; i < ${MAXB}; i++) {
      vec3 C = uBalls[i];
      float t = dot(C - vW, uLightDir);
      if (t > 0.0) {
        float d = length(vW + uLightDir*t - C);
        sh *= mix(0.35, 1.0, smoothstep(uBallR*0.4, uBallR*2.4, d));
      }
      // warm bounce light under the ball
      float dd = length(vW - C);
      col += vec3(1.0,0.7,0.2) * exp(-dd*dd*2.0) * 0.25;
    }
    col *= sh;
    // focus isolation
    float fd = length(vW.xz - uFocus.xz);
    float focus = smoothstep(uFocusR, uFocusR*0.45, fd);
    col *= mix(1.0, 0.18 + 0.82*focus, uFocusAmt);
    col += vec3(0.2,0.8,1.0) * uFocusAmt * exp(-pow((fd-uFocusR*0.75)*3.0, 2.0)) * 0.25;
    // edges: fade out the illustrative square and the regression rim (L = Lcap)
    vec2 a = abs(vXZ);
    float edgeA = smoothstep(10.3, 8.6, max(a.x, a.y));
    float lb = (lossB(vXZ) - uOpt.z) / (uLcap - uOpt.z);
    float edgeB = smoothstep(1.0, 0.86, lb) * smoothstep(10.3, 9.6, max(a.x,a.y));
    float edge = mix(edgeA, edgeB, uMorph);
    col += mix(base, vec3(1.0), 0.3) * (1.0 - smoothstep(0.0, 0.25, edge)) * uEdgeGlow * 1.2;
    // atmospheric fog
    float dist2 = length(uCamPos - vW);
    col = mix(col, uFog, 1.0 - exp(-dist2*0.006));
    if (edge * uReveal < 0.03) discard;
    gl_FragColor = vec4(col, edge * uReveal);
  }`,
});
const surface = new THREE.Mesh(surfGeo, surfMat);
surface.renderOrder = -1;
scene.add(surface);

// ---------------------------------------------------------------- particles (galaxy ↔ landscape ↔ network)
const NP = 46000;
const rnd = M.rng(20261204);
const pGrid = new Float32Array(NP * 2), pGal = new Float32Array(NP * 3), pNet = new Float32Array(NP * 3), pRnd = new Float32Array(NP * 4);
const NET = M.buildNetwork();   // node positions + edges (world space)
for (let i = 0; i < NP; i++) {
  pGrid[i * 2] = (rnd() * 2 - 1) * 10; pGrid[i * 2 + 1] = (rnd() * 2 - 1) * 10;
  const g = M.galaxyPoint(rnd); pGal.set(g, i * 3);
  pNet.set(M.networkPoint(NET, rnd), i * 3);
  pRnd.set([rnd(), rnd(), rnd(), rnd()], i * 4);
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
pGeo.setAttribute('aGrid', new THREE.BufferAttribute(pGrid, 2));
pGeo.setAttribute('aGal', new THREE.BufferAttribute(pGal, 3));
pGeo.setAttribute('aNet', new THREE.BufferAttribute(pNet, 3));
pGeo.setAttribute('aRnd', new THREE.BufferAttribute(pRnd, 4));
const partMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: {
    ...commonUniforms, uForm: { value: 0 }, uNet: { value: 0 }, uGalEnd: { value: 0 }, uAlpha: { value: 1 },
    uSurfAlpha: { value: 1 }, uScale: { value: S }, uRot: { value: 0 }, uRise: { value: 0 },
  },
  vertexShader: MATH_GLSL + /* glsl */`
  attribute vec2 aGrid; attribute vec3 aGal; attribute vec3 aNet; attribute vec4 aRnd;
  uniform float uTime, uForm, uNet, uGalEnd, uScale, uRot, uSurfAlpha, uRise;
  varying vec3 vCol; varying float vA;
  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
  void main(){
    float h = hMix(aGrid);
    vec3 surf = vec3(aGrid.x, h + 0.06, aGrid.y);
    vec3 gal = rotY(aGal, uRot);
    // galaxy → landscape, each particle with its own delay, flying on an arc
    float f = clamp(uForm * 1.7 - aRnd.x * 0.7, 0.0, 1.0); f = f*f*(3.0-2.0*f);
    vec3 p = mix(gal, surf, f) + vec3(0.0, sin(f*3.14159)*2.5*(aRnd.z-0.3), 0.0);
    // landscape → neural network: particles rise
    float r = clamp(uNet * 1.6 - aRnd.y * 0.6, 0.0, 1.0); r = r*r*(3.0-2.0*r);
    vec3 net = aNet + 0.06*vec3(sin(uTime*2.0+aRnd.w*30.0), cos(uTime*1.7+aRnd.z*30.0), sin(uTime*1.3+aRnd.x*20.0));
    p = mix(p, net, r) + vec3(0.0, sin(r*3.14159)*1.5, 0.0);
    // → galaxy again for the loop
    float g = clamp(uGalEnd * 1.7 - (1.0-aRnd.x) * 0.7, 0.0, 1.0); g = g*g*(3.0-2.0*g);
    p = mix(p, gal, g) + vec3(0.0, sin(g*3.14159)*2.0*(aRnd.z-0.5), 0.0);
    // colours
    float rr = length(aGal.xz) / 14.0;
    vec3 galCol = mix(vec3(1.0,0.75,0.35)*2.2, mix(vec3(0.35,0.55,1.0), vec3(0.75,0.3,1.0), aRnd.w)*1.4, smoothstep(0.0, 0.45, rr));
    galCol = mix(galCol, vec3(0.2,0.9,1.0)*1.3, step(0.82, aRnd.z) * smoothstep(0.2,0.6,rr));
    float ln = mix(nA(aGrid), nB(aGrid), uMorph);
    vec3 surfCol = palette(ln) * 1.8 + 0.25;
    vec3 netCol = mix(vec3(0.3,0.9,1.0), vec3(1.0,0.8,0.35), step(0.7, aRnd.w)) * 1.8;
    float wSurf = f * (1.0 - r) * (1.0 - g);
    vec3 col = mix(galCol, surfCol, f);
    col = mix(col, netCol, r);
    col = mix(col, galCol, g);
    // rising sparks from the landscape
    float tw = 0.55 + 0.45*sin(uTime*6.2831853*(4.0 + floor(aRnd.w*6.0))/54.0*9.0 + aRnd.z*50.0);
    vCol = col * tw;
    vec2 ag = abs(aGrid);
    float eA = smoothstep(10.3, 8.6, max(ag.x, ag.y));
    float eB = smoothstep(1.0, 0.86, (lossB(aGrid) - uOpt.z) / (uLcap - uOpt.z));
    float edge = mix(eA, eB, uMorph);
    vA = mix(1.0, uSurfAlpha, wSurf) * mix(1.0, edge, f * (1.0 - r*r) * (1.0 - g));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = mix(1.0, 2.2, step(0.97, aRnd.y)) * (0.7 + 0.6*aRnd.z);
    gl_PointSize = size * uScale * mix(110.0, 70.0, wSurf) / -mv.z;
  }`,
  fragmentShader: /* glsl */`
  uniform float uAlpha; varying vec3 vCol; varying float vA;
  void main(){
    vec2 d = gl_PointCoord - 0.5; float r = length(d);
    float a = smoothstep(0.5, 0.0, r); a = a*a;
    gl_FragColor = vec4(vCol * a * vA * uAlpha, 1.0);
  }`,
});
const particles = new THREE.Points(pGeo, partMat);
particles.frustumCulled = false;
scene.add(particles);

// network edges (scene 6)
const edgePos = [], edgeT = [];
for (const [a, b] of NET.edges) {
  edgePos.push(...NET.nodes[a], ...NET.nodes[b]); edgeT.push(0, 1);
}
const edgeGeo = new THREE.BufferGeometry();
edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
edgeGeo.setAttribute('aT', new THREE.Float32BufferAttribute(edgeT, 1));
const edgeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uAlpha: { value: 0 }, uPulse: { value: 0 } },
  vertexShader: `attribute float aT; varying float vT; varying float vX; void main(){ vT = aT; vX = position.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uAlpha, uPulse; varying float vT; varying float vX;
  void main(){ float p = exp(-pow((vX - uPulse)*1.4, 2.0)); gl_FragColor = vec4(vec3(0.25,0.7,1.0)*(0.35+2.5*p)*uAlpha, 1.0); }`,
});
const edges = new THREE.LineSegments(edgeGeo, edgeMat);
edges.frustumCulled = false;
scene.add(edges);

// floating dust motes (depth cue, catches the bloom)
const ND = 1600, dPos = new Float32Array(ND * 3), dR = new Float32Array(ND);
for (let i = 0; i < ND; i++) { dPos.set([(rnd() - .5) * 60, rnd() * 18 - 1, (rnd() - .5) * 60], i * 3); dR[i] = rnd(); }
const dGeo = new THREE.BufferGeometry();
dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
dGeo.setAttribute('aR', new THREE.BufferAttribute(dR, 1));
const dustMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: commonUniforms.uTime, uScale: { value: S }, uAlpha: { value: 1 } },
  vertexShader: `attribute float aR; uniform float uTime, uScale; varying float vA;
  void main(){ float w = 6.2831853*uTime/54.0; vec3 p = position + vec3(sin(w*2.0+aR*30.0)*1.2, sin(w*3.0+aR*17.0)*0.8, cos(w*2.0+aR*11.0)*1.2);
    vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = uScale*(1.0+2.0*aR)*40.0/-mv.z;
    vA = 0.5 + 0.5*sin(w*7.0 + aR*60.0); }`,
  fragmentShader: `uniform float uAlpha; varying float vA; void main(){ float r = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,r);
    gl_FragColor = vec4(vec3(0.55,0.7,1.0)*a*a*vA*0.6*uAlpha, 1.0); }`,
});
const dust = new THREE.Points(dGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);

// ---------------------------------------------------------------- lights for PBR objects
scene.environment = envTex;
const key = new THREE.DirectionalLight(0xfff0dd, 2.4); key.position.set(4.5, 7.5, 3.5); scene.add(key);
scene.add(new THREE.HemisphereLight(0x6688ff, 0x221133, 0.8));

// ---------------------------------------------------------------- balls + trails
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const GLOW = glowTexture();
const BALL_R = 0.32;
class Ball {
  constructor(hex, layer = 0) {
    this.color = COL(hex);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), new THREE.MeshStandardMaterial({
      color: this.color, metalness: 0.75, roughness: 0.18, emissive: this.color, emissiveIntensity: 0.35,
      envMapIntensity: 1.6, transparent: true,
    }));
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: this.color.clone().multiplyScalar(1.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.halo.scale.setScalar(1.8);
    this.trailMat = new THREE.MeshBasicMaterial({ color: this.color.clone().multiplyScalar(3.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.trail = new THREE.Mesh(new THREE.BufferGeometry(), this.trailMat);
    this.trail.frustumCulled = false;
    this.dotMat = new THREE.MeshBasicMaterial({ color: this.color.clone().multiplyScalar(4.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.dotGeo = new THREE.SphereGeometry(0.075, 12, 8);
    this.dots = [];
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.halo, this.trail);
    scene.add(this.group);
    this.setLayer(layer);
    this.pos = new THREE.Vector3(0, -99, 0);
  }
  setLayer(l) { this.layer = l; this.group.traverse(o => o.layers.set(l)); for (const d of this.dots) d.layers.set(l); }
  set(p, alpha = 1, haloScale = 1.8) {
    this.pos.copy(p);
    this.mesh.position.copy(p); this.halo.position.copy(p); this.halo.scale.setScalar(haloScale);
    this.mesh.material.opacity = alpha; this.halo.material.opacity = alpha * 0.9;
    this.mesh.visible = this.halo.visible = alpha > 0.002;
  }
  setTrail(pts, alpha = 1, radius = 0.05) {
    this.trail.geometry.dispose();
    if (pts.length < 2 || alpha <= 0.002) { this.trail.geometry = new THREE.BufferGeometry(); this.trail.visible = false; return; }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
    this.trail.geometry = new THREE.TubeGeometry(curve, Math.min(900, pts.length * 3), radius, 6, false);
    this.trailMat.opacity = alpha; this.trail.visible = true;
  }
  setDots(pts, alpha = 1) {
    while (this.dots.length < pts.length) { const d = new THREE.Mesh(this.dotGeo, this.dotMat); d.layers.set(this.layer); scene.add(d); this.dots.push(d); }
    this.dots.forEach((d, i) => { d.visible = i < pts.length && alpha > 0.002; if (d.visible) d.position.copy(pts[i]); });
    this.dotMat.opacity = alpha;
  }
  hide() { this.set(new THREE.Vector3(0, -99, 0), 0); this.setTrail([], 0); this.setDots([], 0); }
}
const gold = new Ball(0xffc23a, 0);
const cmpBalls = [new Ball(0x22e6ff, 1), new Ball(0xff7a1a, 2), new Ball(0x2bff9a, 3)];   // small, large, good
const CMP_KEYS = ['small', 'large', 'good'];

// ---------------------------------------------------------------- arrows, tangent plane, axes, error beam
function makeArrow(hex, shaftR = 0.06, headR = 0.17, headL = 0.45) {
  const mat = new THREE.MeshBasicMaterial({ color: COL(hex).multiplyScalar(2.6), transparent: true, depthTest: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftR, shaftR, 1, 16), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(headR, headL, 24), mat);
  const g = new THREE.Group(); g.add(shaft, head); g.renderOrder = 10; shaft.renderOrder = head.renderOrder = 10;
  g.userData = { shaft, head, mat, headL };
  scene.add(g); return g;
}
const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
function setArrow(a, origin, dir, len, alpha) {
  a.visible = alpha > 0.002 && len > 0.01;
  if (!a.visible) return;
  const { shaft, head, mat, headL } = a.userData;
  const d = dir.clone().normalize();
  const hl = Math.min(headL, len * 0.5);
  a.position.copy(origin); _q.setFromUnitVectors(_up, d); a.quaternion.copy(_q);
  shaft.scale.set(1, Math.max(0.001, len - hl), 1); shaft.position.set(0, (len - hl) / 2, 0);
  head.scale.set(1, hl / headL, 1); head.position.set(0, len - hl / 2, 0);
  mat.opacity = alpha;
}
const arrGrad = makeArrow(0xff5a2a);
const arrNeg = makeArrow(0x2bffb0);
const arrStep = makeArrow(0xffd44a, 0.035, 0.1, 0.25);
const axes = [makeArrow(0x9fd8ff, 0.025, 0.09, 0.3), makeArrow(0x9fd8ff, 0.025, 0.09, 0.3), makeArrow(0xffd27a, 0.025, 0.09, 0.3)];

const tplane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uAlpha: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uAlpha; varying vec2 vUv;
  void main(){ vec2 p = (vUv-0.5)*2.0; float r = length(p);
    vec2 g = vUv*8.0; vec2 f = abs(fract(g-0.5)-0.5)/fwidth(g); float line = 1.0-min(min(f.x,f.y),1.0);
    float fade = smoothstep(1.0, 0.55, r);
    vec3 col = vec3(0.3,0.85,1.0);
    float rim = smoothstep(0.92,1.0,r)*smoothstep(1.06,1.0,r);
    gl_FragColor = vec4(col*(0.6+line*1.6), (0.10 + 0.45*line)*fade*uAlpha + rim*0.0); }`,
}));
scene.add(tplane);

const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: COL(0xff4a5a).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
scene.add(beam);

// ---------------------------------------------------------------- post-processing
class MultiViewPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.views = []; this.clearColor = new THREE.Color(0, 0, 0); }
  render(r, writeBuffer, readBuffer) {
    r.setRenderTarget(this.renderToScreen ? null : readBuffer);
    r.setScissorTest(false); r.setClearColor(0x000000, 1); r.clear();
    r.setScissorTest(true);
    for (const v of this.views) {
      const [x, y, w, h] = v.rect.map(n => Math.round(n * S));
      const yy = H * S - (y + h);
      r.setViewport(x, yy, w, h); r.setScissor(x, yy, w, h);
      r.clear();
      if (v.before) v.before();
      r.render(scene, v.camera);
    }
    r.setScissorTest(false);
    r.setViewport(0, 0, W * S, H * S);
  }
}
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(W * S, H * S);
const mvp = new MultiViewPass();
composer.addPass(mvp);
const bloom = new UnrealBloomPass(new THREE.Vector2(W * S, H * S), 0.5, 0.45, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(W * S, H * S) }, uFrame: { value: 0 },
    uDof: { value: 0 }, uFocusY: { value: 0.5 }, uFocusW: { value: 0.22 }, uVig: { value: 1 }, uFade: { value: 1 }, uFlash: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
  uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uFrame, uDof, uFocusY, uFocusW, uVig, uFade, uFlash; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  void main(){
    vec2 uv = vUv;
    // cinematic depth of field: tilt-shift style blur away from the focus band
    float blur = uDof * smoothstep(uFocusW, uFocusW + 0.25, abs(uv.y - uFocusY));
    vec3 col;
    if (blur > 0.01) {
      vec3 acc = vec3(0.0); float tot = 0.0;
      float rad = blur * 9.0 / uRes.y * (uRes.y/1920.0);
      for (int i = 0; i < 16; i++) {
        float a = float(i) * 2.39996; float r = sqrt(float(i) + 0.5) / 4.0;
        vec2 o = vec2(cos(a), sin(a)) * r * rad * vec2(uRes.y/uRes.x, 1.0) * 1920.0 / 1.0;
        acc += texture2D(tDiffuse, uv + o * 0.001).rgb; tot += 1.0;
      }
      col = acc / tot;
    } else {
      col = texture2D(tDiffuse, uv).rgb;
    }
    // subtle chromatic aberration at the edges
    vec2 dc = uv - 0.5; float e = dot(dc, dc);
    col.r = mix(col.r, texture2D(tDiffuse, uv - dc * 0.006).r, smoothstep(0.05, 0.3, e) * (1.0 - blur));
    col.b = mix(col.b, texture2D(tDiffuse, uv + dc * 0.006).b, smoothstep(0.05, 0.3, e) * (1.0 - blur));
    // vignette
    col *= mix(1.0, smoothstep(0.95, 0.25, length(dc * vec2(1.0, 0.8))), 0.55 * uVig);
    col += uFlash;
    // film grain
    float g = hash(uv * uRes + uFrame * 17.0) - 0.5;
    col += g * 0.025;
    gl_FragColor = vec4(col * uFade, 1.0);
  }`,
});
composer.addPass(grade);

// ---------------------------------------------------------------- cameras
const camMain = new THREE.PerspectiveCamera(45, W / H, 0.1, 1000);
const camPanels = [0, 1, 2].map(i => { const c = new THREE.PerspectiveCamera(38, 1, 0.1, 1000); c.layers.enable(i + 1); return c; });
camMain.layers.enable(0);
function aim(cam, pos, tgt, fov, aspect) {
  cam.clearViewOffset();
  cam.position.copy(pos); cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.lookAt(tgt); cam.updateMatrixWorld();
}

// ---------------------------------------------------------------- per-frame state helpers
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const P0 = M.P0_A;                       // random initial position on the illustrative landscape (param space)
const S3PATH = M.descendA(P0, M.ALPHA_A, EV.s3_steps);

// path animation: discrete GD iterates; between iterates the ball hops in a short arc
function animPath(pathParams, toWorld, morph, tStart, stepDur, t, opts = {}) {
  const n = pathParams.length - 1;
  const u = (t - tStart) / stepDur;
  const k = Math.max(0, Math.min(n, Math.floor(u)));
  const frac = u < 0 ? 0 : (u >= n ? 0 : u - Math.floor(u));
  const moveFrac = opts.moveFrac ?? 0.72;
  const e = ease(clamp(frac / moveFrac));
  const pt = (p) => { const [x, z] = toWorld(p); return V3(x, M.height(x, z, morph) + BALL_R, z); };
  const hopAt = (a, b, s) => {
    const pa = pt(a), pb = pt(b);
    const pm = [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
    const [x, z] = toWorld(pm);
    const base = M.height(x, z, morph) + BALL_R;
    const chord = lerp(pa.y, pb.y, s);
    const hop = (0.25 + 0.12 * pa.distanceTo(pb)) * Math.sin(Math.PI * s);
    return V3(x, Math.max(base, chord) + hop, z);
  };
  const trail = [];
  const iters = [];
  const kk = u < 0 ? 0 : k;
  for (let j = 0; j < kk; j++) {
    for (let s = 0; s < 10; s++) trail.push(hopAt(pathParams[j], pathParams[j + 1], s / 10));
    iters.push(pt(pathParams[j]));
  }
  let pos, params;
  if (kk < n && u >= 0) {
    for (let s = 0; s <= 10; s++) { const ss = s / 10 * e; trail.push(hopAt(pathParams[kk], pathParams[kk + 1], ss)); }
    pos = hopAt(pathParams[kk], pathParams[kk + 1], e);
    params = [lerp(pathParams[kk][0], pathParams[kk + 1][0], e), lerp(pathParams[kk][1], pathParams[kk + 1][1], e)];
    iters.push(pt(pathParams[kk]));
  } else {
    pos = pt(pathParams[kk]); params = pathParams[kk];
    trail.push(pos.clone()); iters.push(pos.clone());
  }
  const lowered = trail.map(p => p.clone().add(V3(0, -BALL_R * 0.55, 0)));
  return { pos, params, trail: lowered, iters: iters.map(p => p.clone().add(V3(0, -BALL_R * 0.7, 0))), k: kk, e, moving: frac > 0 && frac < moveFrac };
}

// ---------------------------------------------------------------- main frame function
const tmpV = new THREE.Vector3();
function project(p, cam, rect) {
  tmpV.copy(p).project(cam);
  return [rect[0] + (tmpV.x * 0.5 + 0.5) * rect[2], rect[1] + (-tmpV.y * 0.5 + 0.5) * rect[3], tmpV.z];
}

function frameState(t) {
  const st = { t, views: [], labels: {}, hud: {} };
  const U = surfMat.uniforms, PU = partMat.uniforms;
  commonUniforms.uTime.value = t;
  // ---------- defaults
  let morph = 0, reveal = 1, form = 1, net = 0, galEnd = 0, surfPartAlpha = 0.28, partAlpha = 1;
  let focusAmt = 0, warm = 0, cool = 0, dof = 0.0, flash = 0, fade = 1;
  gold.hide(); cmpBalls.forEach(b => b.hide());
  for (const a of [arrGrad, arrNeg, arrStep, ...axes]) a.visible = false;
  tplane.material.uniforms.uAlpha.value = 0; beam.visible = false;
  edgeMat.uniforms.uAlpha.value = 0;
  U.uBalls.value.forEach(v => v.set(0, -99, 0));
  floor.material.uniforms.uAlpha.value = 1;

  const full = [0, 0, W, H];
  let camPos, camTgt, fov = 45;

  const goldA = (p) => { const [x, z] = M.worldA(p); return V3(x, M.height(x, z, 0) + BALL_R, z); };
  const A_PEAK = M.S1_BALL;                // where the golden sphere first appears (scene 1)

  // ======================= SCENE 1: the impossible question (galaxy → landscape)
  if (t < SC.s2[0]) {
    form = ease(seg(t, 0.05, 2.9));
    reveal = ease(seg(t, 1.9, 3.6));
    surfPartAlpha = lerp(1.0, 0.3, seg(t, 2.2, 3.8));
    const ball = goldA(A_PEAK);
    const ap = easeOut(seg(t, 1.55, 2.1));
    gold.set(ball, ap, 1.8 + 3 * (1 - ap) * ap * 4);
    flash = 0.0;
    const u = smooth(seg(t, 0, 4.0));
    const keys = [V3(0, 13, 17), V3(-9.5, 6.5, 15.5), V3(-5.0, 6.0, 10.5), ball.clone().add(V3(-3.6, 2.6, 5.6))];
    const curve = new THREE.CatmullRomCurve3(keys, false, 'centripetal');
    camPos = curve.getPoint(u);
    camTgt = mix3(V3(0, 0.5, 0), ball, ease(seg(t, 0.6, 3.2)));
    fov = lerp(50, 42, u);
    U.uBalls.value[0].copy(gold.pos);
    dof = 0.5 * seg(t, 2.5, 3.8);
  }
  // ======================= SCENE 2: enter the loss landscape
  else if (t < SC.s3[0]) {
    const t2 = t - SC.s2[0];
    // where is the golden sphere?  peak → random flicker → θ0
    let ballP = A_PEAK;
    const flickT = 7.4, landT = 8.5;
    if (t >= flickT && t < landT) {
      const idx = Math.floor((t - flickT) / 0.14);
      ballP = M.randomFlicker(idx);
    } else if (t >= landT) ballP = P0;
    const ball = goldA(ballP);
    const landPop = t >= landT ? Math.exp(-(t - landT) * 6) : 0;
    gold.set(ball, 1, 1.8 + 3 * landPop);
    U.uBalls.value[0].copy(ball);
    flash = t >= flickT && t < landT ? 0.0 : 0;
    // camera: near the sphere (network card in front) → hero wide shot with orbit
    const near = goldA(A_PEAK).add(V3(-3.6, 2.6, 5.6));
    const nearT = goldA(A_PEAK);
    const orbitA = -0.55 + 0.32 * seg(t, 6.8, 12.6);
    const hero = V3(Math.sin(orbitA) * 21, 12.5, Math.cos(orbitA) * 21);
    const heroT = V3(0, 1.4, 0);
    const p = ease(seg(t, 6.4, 8.6));
    const drift = V3(Math.sin(t2 * 0.5) * 0.6, 0.3 * t2 * 0.1, -0.15 * t2);
    camPos = mix3(near.clone().add(drift), hero, p);
    camTgt = mix3(nearT, heroT, p);
    fov = lerp(42, 44, p);
    // card dims the world while the network is on screen
    st.hud.dim = 0.55 * (1 - seg(t, 6.4, 7.4)) * seg(t, 4.0, 4.4);
    dof = 0.9 * (1 - seg(t, 6.2, 7.2));
    // error beam: from the floor of the landscape up to the sphere (elevation = loss)
    const bp = seg(t, 6.6, 7.6) * (1 - seg(t, 8.9, 9.5));
    if (bp > 0) {
      beam.visible = true; const h = ball.y - BALL_R;
      beam.scale.set(1.4, Math.max(0.001, h * ease(bp)), 1.4);
      beam.position.set(ball.x, h * ease(bp) / 2, ball.z);
      beam.material.opacity = Math.min(1, bp * 3);
    }
    // floating axes: w1, w2, loss
    const ax = ease(seg(t, 7.0, 8.2));
    const O = V3(10.6, 0, -10.6);
    setArrow(axes[0], O, V3(-1, 0, 0), 6.5 * ax, ax);
    setArrow(axes[1], O, V3(0, 0, 1), 6.5 * ax, ax);
    setArrow(axes[2], O, V3(0, 1, 0), 6.0 * ax, ax);
    st.axes = { O, ax, labels: ['w₁', 'w₂', 'Loss'] };
    warm = Math.sin(Math.PI * seg(t, 9.6, 11.2)) * 0.9;
    cool = Math.sin(Math.PI * seg(t, 10.9, 12.6)) * 1.0;
    st.ballAnchor = ball;
  }
  // ======================= SCENE 3: finding the direction
  else if (t < SC.s4[0]) {
    const path = animPath(S3PATH, M.worldA, 0, EV.s3_step_start, EV.s3_step_dur, t, { moveFrac: 0.75 });
    const ball = path.pos;
    gold.set(ball, 1);
    gold.setTrail(path.trail, 1); gold.setDots(path.iters, 1);
    U.uBalls.value[0].copy(ball);
    // gradient at the ball (in parameter space, then lifted onto the tangent plane)
    const p = path.params;
    const g = M.gradA(p);                       // ∂f/∂u, ∂f/∂v
    const at = goldA(p);
    const surfPt = at.clone().add(V3(0, -BALL_R, 0));
    // world-space slope of the height function along x and z
    const [hx, hz] = M.slopeWorldA(p);
    const up = V3(hx, hx * hx + hz * hz, hz).normalize();     // steepest ascent on the tangent plane
    const nrm = V3(-hx, 1, -hz).normalize();
    const show = seg(t, 12.75, 13.3) * (1 - seg(t, 19.9, 20.2));
    const isFirst = t < EV.s3_step_start + EV.s3_step_dur;
    tplane.position.copy(surfPt.clone().add(nrm.clone().multiplyScalar(0.02)));
    tplane.quaternion.setFromUnitVectors(V3(0, 0, 1), nrm);
    tplane.material.uniforms.uAlpha.value = show * (1 - 0.6 * seg(t, 18.2, 18.8));
    const gArr = ease(seg(t, 13.2, 14.1)) * (1 - seg(t, 18.1, 18.5));
    const nArr = ease(seg(t, 17.35, 18.0)) * (1 - seg(t, 19.6, 20.0));
    const pulse = 1 + 0.12 * Math.sin(Math.PI * seg(t, 15.3, 16.6)) ;
    setArrow(arrGrad, surfPt.clone().add(nrm.clone().multiplyScalar(0.05)), up, 2.3 * gArr * pulse, Math.min(1, gArr * 2));
    setArrow(arrNeg, surfPt.clone().add(nrm.clone().multiplyScalar(0.05)), up.clone().negate(), 2.3 * nArr, Math.min(1, nArr * 2));
    // the actual step α∇L, drawn in the horizontal parameter plane (yellow)
    const stepA = seg(t, 17.9, 18.25) * (isFirst ? 1 : 0) * (1 - seg(t, 18.35, 18.6));
    if (stepA > 0) {
      const p1 = S3PATH[1]; const w1 = goldA(p1);
      const d = w1.clone().sub(at); const len = d.length();
      setArrow(arrStep, at.clone().add(V3(0, 0.02, 0)), d, len * ease(seg(t, 17.9, 18.25)), stepA);
    }
    st.arrows = { tipG: surfPt.clone().add(up.clone().multiplyScalar(2.3 * gArr + 0.35)), tipN: surfPt.clone().add(up.clone().multiplyScalar(-(2.3 * nArr + 0.35))), gA: gArr, nA: nArr };
    // camera: close to the sphere; follows the iterates
    const p0 = goldA(P0);
    const ang = -0.3 + 0.18 * seg(t, 12.6, 20.2);
    const off = V3(Math.sin(ang) * 8.6, 5.6, Math.cos(ang) * 8.6);
    const fromHero = 1 - ease(seg(t, 12.6, 13.7));
    const orbitA = -0.23;
    const hero = V3(Math.sin(orbitA) * 21, 12.5, Math.cos(orbitA) * 21);
    const follow = mix3(p0, ball, 0.65);
    camPos = mix3(follow.clone().add(off), hero, fromHero);
    camTgt = mix3(follow.clone().add(V3(0, 0.3, 0)), V3(0, 1.4, 0), fromHero);
    fov = lerp(40, 44, fromHero);
    focusAmt = 0.75 * seg(t, 12.8, 13.6) * (1 - seg(t, 19.6, 20.2));
    U.uFocus.value.copy(ball); U.uFocusR.value = 3.4;
    st.lossNow = M.lossA(p);
    st.lossStart = M.lossA(P0);
    st.ballAnchor = ball;
    dof = 0.15;
  }
  // ======================= SCENE 4: the learning-rate experiment
  else if (t < SC.s5[0]) {
    morph = ease(seg(t, 20.25, 21.6));
    st.morph = morph;
    const split = ease(seg(t, 21.6, 22.5));
    const merge = ease(seg(t, 32.9, 33.4));
    const s = split * (1 - merge);
    st.split = s;
    // panel layout: 3 stacked synchronized worlds
    const ph = [H / 3 * s, H - 2 * H / 3 * s, H / 3 * s];
    const rects = [[0, 0, W, ph[0]], [0, ph[0], W, ph[1]], [0, ph[0] + ph[1], W, ph[2]]];
    st.rects = rects;
    const drift = 0.18 * Math.sin((t - 22) * 0.35);
    const camFor = (aspect) => {
      const a = drift;
      return { pos: V3(-3.6 + Math.sin(a) * 15.5, 15.5, 1.5 + Math.cos(a) * 15.5), tgt: V3(-3.6, 2.3, 0.8), fov: lerp(46, 42, s) };
    };
    // single view before the split (morphing surface)
    const singleAng = lerp(0.5, drift, ease(seg(t, 20.2, 22.0)));
    const single = { pos: V3(Math.sin(singleAng) * 22, 13, Math.cos(singleAng) * 22), tgt: V3(0, 1.4, 0) };
    // balls run their actual GD iterates
    const runs = CMP_KEYS.map((k, i) => {
      const path = animPath(SIM.cmp[k].path, M.worldB, morph, EV.cmp_start, EV.cmp_step, t, { moveFrac: 0.7 });
      return path;
    });
    st.runs = runs;
    const appear = seg(t, 21.3, 21.9);
    const views = [];
    for (let i = 0; i < 3; i++) {
      const b = cmpBalls[i]; const r = runs[i];
      b.set(r.pos, appear, 3.0); b.mesh.scale.setScalar(1.6);
      b.setTrail(r.trail, appear, 0.055); b.setDots(r.iters, appear);
      const cam = camPanels[i];
      const asp = rects[i][2] / Math.max(1, rects[i][3]);
      const c = camFor(asp);
      const pos = mix3(single.pos, c.pos, split), tgt = mix3(single.tgt, c.tgt, split);
      aim(cam, pos, tgt, lerp(44, c.fov, split), asp);
      if (rects[i][3] > 1) views.push({ rect: rects[i], camera: cam, before: () => { U.uBalls.value[0].copy(b.pos); U.uBalls.value[1].set(0, -99, 0); } });
    }
    st.views = views;
    st.panelCams = camPanels;
    dof = 0;
    focusAmt = 0;
  }
  // ======================= SCENE 5: watch a model learn
  else if (t < SC.s6[0]) {
    morph = 1;
    const sp = ease(seg(t, 33.4, 34.5));
    st.topRect = [0, 0, W, H];
    const fit = animPath(SIM.fit.path, M.worldB, 1, EV.fit_start, EV.fit_step, t, { moveFrac: 0.75 });
    st.fit = fit;
    const ap = seg(t, 33.6, 34.3);
    gold.set(fit.pos, ap); gold.setTrail(fit.trail, ap, 0.05); gold.setDots(fit.iters, ap);
    U.uBalls.value[0].copy(fit.pos);
    const ang = 0.15 - 0.25 * seg(t, 33.4, 42);
    camPos = V3(Math.sin(ang) * 23, 16, Math.cos(ang) * 23);
    camTgt = V3(0, 0.8, 0);
    fov = 44;
    aim(camMain, camPos, camTgt, fov, W / H);
    camMain.setViewOffset(W, H, 0, 480 * sp, W, H); camMain.updateProjectionMatrix();
    st.views = [{ rect: st.topRect, camera: camMain }];
    st.ballAnchor = fit.pos;
    camPos = null;
  }
  // ======================= SCENE 6: the moment of understanding
  else if (t < SC.s7[0]) {
    morph = 1;
    const end = SIM.fit.path[SIM.fit.path.length - 1];
    const fit = animPath(SIM.fit.path, M.worldB, 1, EV.fit_start, EV.fit_step, t);
    gold.set(fit.pos, 1, 2.0 + 0.3 * Math.sin(t * 3)); gold.setTrail(fit.trail, 1, 0.05); gold.setDots(fit.iters, 1);
    U.uBalls.value[0].copy(fit.pos);
    net = ease(seg(t, 42.6, 46.2));
    surfPartAlpha = lerp(0.28, 1.0, seg(t, 42.2, 42.8));
    edgeMat.uniforms.uAlpha.value = ease(seg(t, 45.0, 46.4));
    edgeMat.uniforms.uPulse.value = -9 + ((t - 45.0) % 1.75) / 1.75 * 18;
    const ang = 0.4 + 0.75 * seg(t, 42.0, 49.6);
    const rad = lerp(22, 26, seg(t, 42, 49.2));
    camPos = V3(Math.sin(ang) * rad, lerp(9.5, 12.5, seg(t, 42, 49.2)), Math.cos(ang) * rad);
    camTgt = V3(0, lerp(1.5, 6.2, ease(seg(t, 42.5, 45.5))), 0);
    fov = 46;
    dof = 0.0;
  }
  // ======================= SCENE 7: ending + loop back to the first frame
  else {
    morph = 1;
    const fit = animPath(SIM.fit.path, M.worldB, 1, EV.fit_start, EV.fit_step, t);
    const ballFade = 1 - seg(t, 49.3, 50.3);
    gold.set(fit.pos, ballFade); gold.setTrail(fit.trail, ballFade, 0.05); gold.setDots(fit.iters, ballFade);
    U.uBalls.value[0].copy(fit.pos);
    net = 1;
    galEnd = ease(seg(t, 49.3, 51.8));
    reveal = 1 - ease(seg(t, 49.4, 50.6));
    edgeMat.uniforms.uAlpha.value = 1 - seg(t, 49.3, 50.0);
    surfPartAlpha = 1;
    const u = ease(seg(t, 49.2, 54.0));
    const a0 = 0.4 + 0.75 * seg(49.2, 42.0, 49.6);
    const p6 = V3(Math.sin(a0) * 26, 12.5, Math.cos(a0) * 26);
    const keys = [p6, V3(9, 17, 24), V3(3, 15, 20), V3(0, 13, 17)];
    camPos = new THREE.CatmullRomCurve3(keys, false, 'centripetal').getPoint(u);
    camTgt = mix3(V3(0, 5, 0), V3(0, 0.5, 0), u);
    fov = lerp(46, 50, u);
    floor.material.uniforms.uAlpha.value = lerp(1, 1, u);
  }

  // ---------- particle global rotation (exactly one turn per loop → seamless loop)
  PU.uRot.value = 2 * Math.PI * (t / DUR);
  PU.uForm.value = (t < SC.s2[0]) ? form : 1;
  PU.uNet.value = net; PU.uGalEnd.value = galEnd; PU.uSurfAlpha.value = surfPartAlpha; PU.uAlpha.value = partAlpha;
  commonUniforms.uMorph.value = morph;
  U.uReveal.value = reveal; surface.visible = reveal > 0.003; surfMat.depthWrite = reveal > 0.9; U.uFocusAmt.value = focusAmt; U.uWarm.value = warm; U.uCool.value = cool;
  grade.uniforms.uDof.value = dof; grade.uniforms.uFlash.value = flash; grade.uniforms.uFade.value = fade;
  grade.uniforms.uFrame.value = Math.round(t * 60);

  if (camPos) {
    aim(camMain, camPos, camTgt, fov, W / H);
    st.views = [{ rect: full, camera: camMain }];
  }
  st.cam = camMain;
  st.morph = morph;
  return st;
}

let lastState = null;
async function renderFrame(t) {
  const st = frameState(t);
  // surface needs the camera position of whichever view renders it
  const views = st.views.map(v => ({ ...v, before: () => { surfMat.uniforms.uCamPos.value.copy(v.camera.position); v.before && v.before(); } }));
  mvp.views = views;
  composer.render();
  drawHUD(hud, t, st, { W, H, S, SIM, TL, M, project, cover: Q.get('cover') === '1' });
  lastState = st;
  { const v = new THREE.Vector3(0, 10.2, 0).project(st.cam); const n0 = new THREE.Vector3(...NET.nodes[0]); const n1 = new THREE.Vector3(...NET.nodes[NET.nodes.length-1]); window.__nodes = [n0.toArray(), n1.toArray(), n0.clone().project(st.cam).toArray(), n1.clone().project(st.cam).toArray(), particles.position.toArray(), edges.position.toArray()]; window.__last = { net: [v.x, v.y], cam: st.cam.position.toArray(), views: st.views.length, rect: st.views[0].rect, camIsMain: st.views[0].camera === camMain, dir: st.cam.getWorldDirection(new THREE.Vector3()).toArray() }; }
  return true;
}
window.renderFrame = renderFrame;
window.TL = TL;
window.__dbg = { cmpBalls, camPanels, gold, surface };
await document.fonts.load('800 40px "Inter Display"');
await document.fonts.load('600 40px "Inter"');
await document.fonts.load('italic 500 40px "Inter"');
await document.fonts.load('500 40px "JetBrains Mono"');
window.__ready = true;
