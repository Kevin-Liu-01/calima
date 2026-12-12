/**
 * THE AIR'S LIFE (M4 build-out 2, the director's row 22: "nothing moves in the vistas: no birds, no blown dust, no
 * spray"). Two things the game's animals (./live.js, the hunted ones, never in a film) are not:
 *
 *   SEABIRDS  flocks that live where the coast's lenses look: gulls riding the updraft over the Pinned Cliff's wall and
 *             over the Boilers' headland, gulls over Mistfold's barranco, shearwaters skimming the swell off the Boilers.
 *             Shaped (a body, an inner and an outer wing on each side) and lit like the world (fog, aerial, the sun),
 *             white bodies and grey mantles with black tips for the gulls, dark brown over and pale under for the
 *             shearwaters. Everything moves on the GPU from the clock: a gull circles (each its own radius, height and
 *             speed, the flock's centre wandering), banks into its turn and alternates flapping with long glides on
 *             crooked wings; a shearwater runs a long loop a metre or three over the water on stiff wings, rolling from
 *             one wingtip to the other. One draw a flock, culled with the flock's sphere. No collider, no loot, no AI:
 *             nothing reads them
 *   SEEDS     drifting seed and dust in the low sun: 320 soft points in a 36 m box round the lens riding the trade wind
 *             (from 045) with a slow fall and a curl, each a glint only on the sun's side (forward scatter), and only in
 *             the golden hours (sun under 25 deg), never at night, in rain or in calima (the sky's own dust has those)
 *
 *   installLife(ctx)   built by the fauna (./live.js); ticks on the environment's clock (environment.addTick)
 *   life.report()      flocks, birds, triangles; seeds' weight now
 *
 * The clock is the engine's simulation seconds (the environment's tick), so a frozen frame holds every bird still.
 */
import * as THREE from 'three';

/** The flocks, engine metres. c centre (x, z); y the height band [base, swing]; r the loop's radii (x, z); n birds. */
export const FLOCKS = Object.freeze([
  // over the Pinned Cliff's wall (16-41 m), in front of its face and over its top: F82, F82-beauty, F82-sea
  /* (fix round, the blind judge on F82: the loop's long axis ran north-south, across the lens's view east, so the birds
   * flew side-on to it most of the loop with the span pointing at the lens: 2-4 px specks) a rounder loop, its long axis
   * a little across the view still, its centre 8 m further out from the face (the nearest bird no closer to it than before) */
  { id: 'wall-gulls', kind: 'gull', c: [-244, -112], y: [47, 7], r: [17, 24], n: 14, speed: 8.5 },
  // over the Boilers' headland (top 12.5-16.5 m): F84, F84-gold
  { id: 'boilers-gulls', kind: 'gull', c: [-450, 72], y: [21, 4], r: [12, 20], n: 8, speed: 7.5 },
  // the swell off the Boilers' face, 1.5-3.5 m over it
  { id: 'boilers-shearwaters', kind: 'shearwater', c: [-468, 70], y: [2.2, 1.2], r: [9, 36], n: 5, speed: 12 },
  // Mistfold's barranco, 32 m and more over the town's ground (66 m): F72-look
  { id: 'mistfold-gulls', kind: 'gull', c: [248, -262], y: [101, 5], r: [20, 28], n: 7, speed: 8 },
].map((f) => Object.freeze({ ...f, c: Object.freeze(f.c), y: Object.freeze(f.y), r: Object.freeze(f.r) })));

/** Colours (linear): gull mantle, gull underside and body, wingtip; shearwater over, under. */
const KIND = {
  /* (fix round: pale grey over near-white read as dust against the lit slope and flat white over the sea) a darker-mantled
   * gull, slate over, the underside off-white; the shading below (trailing edge, wing root) gives the wing its form */
  gull: { top: [0.17, 0.18, 0.205], under: [0.66, 0.66, 0.64], tip: [0.02, 0.02, 0.025], span: 1.45 },
  shearwater: { top: [0.075, 0.06, 0.05], under: [0.62, 0.6, 0.56], tip: [0.05, 0.04, 0.035], span: 0.95 },
};

/** One bird, wings along x (span 1), facing +z. Per vertex: aPart (part 0 body, 1 inner wing, 2 outer wing; side). */
function birdGeometry() {
  const P = [], A = [];
  const v = (x, y, z, part, side) => { P.push(x, y, z); A.push(part, side); };
  // body: a slim diamond, nose to tail, and a tail fan
  v(0, 0, 0.24, 0, 0); v(-0.045, 0.01, 0.02, 0, 0); v(0.045, 0.01, 0.02, 0, 0);
  v(-0.045, 0.01, 0.02, 0, 0); v(0, 0, -0.2, 0, 0); v(0.045, 0.01, 0.02, 0, 0);
  v(0, 0, -0.16, 0, 0); v(-0.07, 0, -0.29, 0, 0); v(0.07, 0, -0.29, 0, 0);
  for (const s of [-1, 1]) {
    // inner wing: root (front, back) to the wrist
    v(s * 0.04, 0, 0.09, 1, s); v(s * 0.04, 0, -0.07, 1, s); v(s * 0.24, 0, 0.06, 1, s);
    v(s * 0.04, 0, -0.07, 1, s); v(s * 0.24, 0, -0.06, 1, s); v(s * 0.24, 0, 0.06, 1, s);
    // outer wing: wrist to a swept, pointed tip
    v(s * 0.24, 0, 0.06, 2, s); v(s * 0.24, 0, -0.06, 2, s); v(s * 0.5, 0, -0.1, 2, s);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const BIRD_VERT_PARS = /* glsl */ `
#include <common>
attribute vec2 aPart;
attribute vec4 aBird;    // phase, radius scale, height offset (-1..1), speed scale
attribute vec4 aBird2;   // flap rate (Hz), flap phase, size, direction (+-1)
uniform float uTime;
uniform vec4 uFlock;     // centre x, z, base height, swing
uniform vec4 uFlock2;    // radius x, radius z, speed (m/s), kind (0 gull, 1 shearwater)
varying vec3 vLPart;
`;
const BIRD_BUILD = /* glsl */ `
vec3 bP; vec3 objectNormal;
{
  float t = uTime, ph = aBird.x, dir = aBird2.w;
  float shear = uFlock2.w;
  vec2 R = uFlock2.xy * aBird.y;
  float w = uFlock2.z * aBird.w / max(0.5 * (R.x + R.y), 1.0) * dir;
  float a = t * w + ph;
  // the flock's centre wanders a few metres
  vec2 cw = uFlock.xy + vec2(sin(t * 0.021 + ph * 0.1), cos(t * 0.017)) * 5.0;
  float y = uFlock.z + uFlock.w * (aBird.z * 0.7 + 0.3 * sin(t * 0.23 + ph * 3.0));
  if (shear > 0.5) y = uFlock.z + uFlock.w * (0.5 * aBird.z + 0.5 * sin(a * 3.0 + ph));
  vec3 c = vec3(cw.x + cos(a) * R.x, y, cw.y + sin(a) * R.y);
  vec3 f = normalize(vec3(-sin(a) * R.x * w, 0.0, cos(a) * R.y * w) + vec3(0.0, 1e-4, 0.0));
  // bank: a gull leans into its circle; a shearwater rolls from one wingtip to the other
  float roll = shear > 0.5 ? 0.95 * sin(a * 2.0 + ph) : -0.38 * dir;
  vec3 r0 = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  vec3 u0 = cross(f, r0);
  vec3 rt = r0 * cos(roll) + u0 * sin(roll), up = u0 * cos(roll) - r0 * sin(roll);
  // wings: a gull flaps in bouts between glides on crooked wings; a shearwater holds them stiff with a rare short flap
  float bout = shear > 0.5 ? smoothstep(0.85, 0.97, sin(t * 0.37 + ph * 5.0)) : smoothstep(-0.1, 0.5, sin(t * 0.29 + ph * 5.0));
  float flap = sin(t * aBird2.x * 6.2831853 + aBird2.y);
  float th = mix(shear > 0.5 ? 0.03 : 0.16, 0.55 * flap, bout);       // the inner wing's angle up from level
  float th2 = mix(shear > 0.5 ? -0.02 : -0.32, 0.35 * flap, bout);   // the outer wing's, from the wrist (a gull's crook)
  float part = aPart.x, side = aPart.y;
  vec3 lp = position;
  vec3 ln = vec3(0.0, 1.0, 0.0);
  if (part > 0.5) {
    float ax = abs(lp.x), r1 = max(ax - 0.04, 0.0);
    float rIn = min(r1, 0.2), rOut = max(ax - 0.24, 0.0);
    float yy = rIn * sin(th) + rOut * sin(th + th2);
    float xx = 0.04 + rIn * cos(th) + rOut * cos(th + th2);
    lp = vec3(side * xx, yy, lp.z);
    float tn = part > 1.5 ? th + th2 : th;
    ln = vec3(-side * sin(tn), cos(tn), 0.0);
  }
  float sz = aBird2.z;
  bP = c + (rt * lp.x + up * lp.y + f * lp.z) * sz;
  objectNormal = normalize(rt * ln.x + up * ln.y + f * ln.z);
  vLPart = vec3(part, abs(position.x), position.z);
}
`;
const BIRD_FRAG_PARS = /* glsl */ `
#include <common>
uniform vec3 uTop;
uniform vec3 uUnder;
uniform vec3 uTip;
varying vec3 vLPart;
`;
const BIRD_COLOR = /* glsl */ `
#include <color_fragment>
{
  vec3 bc = gl_FrontFacing ? uTop : uUnder;
  if (vLPart.x < 0.5) bc = mix(uUnder, uTop, 0.35);
  float tip = smoothstep(0.36, 0.42, vLPart.y);
  bc = mix(bc, uTip, tip);
  /* (fix round: "flat white, no shading") the wing's form: the trailing edge's flight feathers a shade darker and
   * see-through grey from under, the root and the body's flank in the wing's own shade */
  if (vLPart.x > 0.5) bc *= mix(1.0, 0.72, smoothstep(-0.02, -0.08, vLPart.z + 0.05 * vLPart.y));
  bc *= mix(0.7, 1.0, smoothstep(0.03, 0.16, vLPart.y));
  diffuseColor.rgb = bc;
}
`;

function buildFlock(F, rand) {
  const K = KIND[F.kind], n = F.n;
  const geo = birdGeometry();
  const b1 = new Float32Array(n * 4), b2 = new Float32Array(n * 4);
  const dir = rand() < 0.5 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    b1.set([rand() * Math.PI * 2, 0.55 + rand() * 0.5, rand() * 2 - 1, 0.85 + rand() * 0.3], i * 4);
    const span = K.span * (0.9 + rand() * 0.2);
    // most of a flock circles one way; one bird in six the other
    b2.set([F.kind === 'gull' ? 2.3 + rand() * 0.8 : 3.2 + rand() * 0.8, rand() * 6.283, span, rand() < 0.17 ? -dir : dir], i * 4);
  }
  geo.setAttribute('aBird', new THREE.InstancedBufferAttribute(b1, 4));
  geo.setAttribute('aBird2', new THREE.InstancedBufferAttribute(b2, 4));
  geo.instanceCount = n;
  const rMax = Math.max(F.r[0], F.r[1]) * 1.05 + 8;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(F.c[0], F.y[0], F.c[1]), Math.hypot(rMax, F.y[1] + 4));
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  mat.name = `CAL.life-${F.id}`;
  const U = {
    uTime: { value: 0 },
    uFlock: { value: new THREE.Vector4(F.c[0], F.c[1], F.y[0], F.y[1]) },
    uFlock2: { value: new THREE.Vector4(F.r[0], F.r[1], F.speed, F.kind === 'shearwater' ? 1 : 0) },
    uTop: { value: new THREE.Vector3(...K.top) }, uUnder: { value: new THREE.Vector3(...K.under) }, uTip: { value: new THREE.Vector3(...K.tip) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', BIRD_VERT_PARS)
      .replace('#include <beginnormal_vertex>', BIRD_BUILD)
      .replace('#include <begin_vertex>', 'vec3 transformed = bP;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', BIRD_FRAG_PARS)
      .replace('#include <color_fragment>', BIRD_COLOR);
  };
  mat.customProgramCacheKey = () => 'cal-life-bird';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `life-${F.id}`;
  mesh.castShadow = false; mesh.receiveShadow = false;
  return { F, mesh, geo, mat, U, tris: geo.attributes.position.count / 3 * n };
}

/* ------------------------------------------------------------------ the seeds ---- */
const SEEDS_N = 320, SEED_BOX = 36, SEED_H = 10;
function buildSeeds(rand) {
  const pos = new Float32Array(SEEDS_N * 3), seed = new Float32Array(SEEDS_N);
  for (let i = 0; i < SEEDS_N; i++) {
    pos[i * 3] = rand() * SEED_BOX; pos[i * 3 + 1] = rand() * SEED_H; pos[i * 3 + 2] = rand() * SEED_BOX;
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SEED_BOX);
  const U = {
    uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uFocal: { value: 800 }, uK: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.85, 0.6) },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime, uFocal, uK;
      uniform vec3 uCam, uSunDir;
      varying float vA;
      void main() {
        float s = aSeed;
        if (uK < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
        // the trade wind (toward (-0.7071, 0.7071)), a slow fall, a curl; wrapped in a box that rides with the lens
        vec3 drift = vec3(-0.7071, -0.06 - 0.09 * s, 0.7071) * uTime * (1.1 + 1.2 * s);
        vec3 p = mod(position + drift - uCam + vec3(${(SEED_BOX / 2).toFixed(1)}, 2.0, ${(SEED_BOX / 2).toFixed(1)}), vec3(${SEED_BOX.toFixed(1)}, ${SEED_H.toFixed(1)}, ${SEED_BOX.toFixed(1)}))
                 - vec3(${(SEED_BOX / 2).toFixed(1)}, 2.0, ${(SEED_BOX / 2).toFixed(1)});
        p += vec3(sin(uTime * 0.8 + s * 41.0), 0.6 * sin(uTime * 1.1 + s * 17.0), cos(uTime * 0.7 + s * 29.0)) * 0.7;
        vec3 wp = uCam + p;
        float edge = (1.0 - smoothstep(10.0, ${(SEED_BOX / 2 - 1).toFixed(1)}, length(p.xz))) * (1.0 - smoothstep(${(SEED_H - 4).toFixed(1)}, ${(SEED_H - 2.2).toFixed(1)}, p.y)) * smoothstep(-2.0, -1.0, p.y);
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vec3 vdir = normalize(wp - cameraPosition);
        float fwd = max(dot(vdir, uSunDir), 0.0);
        float scat = 0.08 + 2.6 * pow(fwd, 8.0) + 0.5 * pow(fwd, 2.0);
        float d = max(-mv.z, 0.3);
        // a seed is 1-2 cm: what shows is its glint, 1.5-4 device px, fading out by 30 m and inside 1 m
        gl_PointSize = clamp(uFocal * (0.022 + 0.018 * s) / d, 1.5, 4.5);
        vA = uK * edge * scat * smoothstep(0.8, 2.0, d) * (1.0 - smoothstep(18.0, 30.0, d)) * (0.5 + 0.5 * step(0.35, s));
        // (sky lane, the smallest change: the blind judge read these as "stars in the daylight sky and on top of clouds" in
        // F02 and F02-beauty) above the eye line, against the open sky, a seed glints only within about 8 deg of the sun
        vA *= mix(1.0, smoothstep(0.985, 0.998, fwd), smoothstep(0.015, 0.12, vdir.y));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunCol;
      varying float vA;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q);
        if (r2 > 1.0 || vA < 0.002) discard;
        float k = exp(-r2 * 3.2);
        gl_FragColor = vec4(uSunCol * vA * k, 1.0);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'life-seeds';
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  return { pts, geo, mat, U };
}

export class Life {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group(); this.group.name = 'life';
    let s = 7741;
    const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    this.flocks = FLOCKS.map((F) => buildFlock(F, rand));
    for (const f of this.flocks) { this.group.add(f.mesh); ctx.environment?.registerMaterial?.(f.mat); }
    this.seeds = buildSeeds(rand);
    this.group.add(this.seeds.pts);
    ctx.scene?.add(this.group);
    this._off = ctx.environment?.addTick?.((dt, t) => this.tick(t)) || null;
    this._sun = new THREE.Vector3();
  }

  /** Every frame, on the environment's clock (simulation seconds). */
  tick(t) {
    for (const f of this.flocks) f.U.uTime.value = t;
    const E = this.ctx.environment, U = this.seeds.U, cam = this.ctx.camera;
    U.uTime.value = t;
    if (cam) {
      U.uCam.value.copy(cam.position);
      const H = this.ctx.renderer?.domElement?.height || 1125;
      U.uFocal.value = H / (2 * Math.tan(((cam.fov || 55) * Math.PI) / 360));
    }
    if (E?.sunDir) {
      const sy = E.sunDir.y;
      // the golden hours only: the sun up and under 25 deg; never in rain or calima (the sky's own air has those)
      const w = E.weather;
      const wet = w === 'squall' || w === 'calima' || w === 'fogbank' ? 1 : 0;
      const k = smooth(-0.01, 0.05, sy) * (1 - smooth(0.3, 0.45, sy)) * (1 - wet);
      U.uK.value = k;
      U.uSunDir.value.copy(E.sunDir);
      const sun = E.sun;
      if (sun?.color) U.uSunCol.value.copy(sun.color).multiplyScalar(Math.min(6, (sun.intensity ?? 1)) * 0.11);
    }
  }

  report() {
    return {
      flocks: this.flocks.map((f) => ({ id: f.F.id, kind: f.F.kind, birds: f.F.n, tris: f.tris, drawn: f.mesh.visible })),
      seeds: { n: SEEDS_N, k: +this.seeds.U.uK.value.toFixed(3) },
    };
  }

  dispose() {
    this._off?.();
    for (const f of this.flocks) { f.geo.dispose(); f.mat.dispose(); }
    this.seeds.geo.dispose(); this.seeds.mat.dispose();
    this.group.parent?.remove(this.group);
  }
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function installLife(ctx) { return new Life(ctx); }
