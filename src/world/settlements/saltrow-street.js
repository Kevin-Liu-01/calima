/**
 * SALTROW'S MAIN STREET, its ground (M4 build-out 3, settlements; the round 2 check on F22-beauty: "the street is the
 * same repeating swirl"). Until now the street was the island's open ground: the black sand's wind ripples ran up it
 * between the houses as one even swirl. This lays the street's own ground over it, one blended draw draped on the
 * terrain, made in code (no texture, no download):
 *   - PACKED EARTH down the middle: a pale grey-ochre volcanic dust trodden hard, in broad patches a shade apart, with
 *     grit, small pebbles and pale dust in the lee of the walls;
 *   - TWO WHEEL RUTS a cart's gauge apart (1.44 m), darker, smoother and scored along their run, each with the low lip
 *     the wheels push up, and between them the lighter, finer strip that hooves and feet keep worn;
 *   - a FOOTPATH worn pale along each side of the earth, just off the kerb, where people walk;
 *   - a GUTTER at the kerb's foot, damp and dark, with a salt tide line on its outer edge;
 *   - a KERB of basalt blocks (0.2 m) with its riser's shadow on the street side, its top worn and splashed with lime;
 *   - LIME-WASHED PAVING along the house fronts (about 0.8 m): flags in two courses, each its own value, the wash worn
 *     through to the grey stone where feet go and fresh again at the wall's foot, with dark dusty joints;
 *   - open sides (no house) end in a broken edge, and at the street's foot it frays out into the pan edge's ground.
 * Every pattern is laid in the street's own frame (s up the street, r across it, d from the nearest house front), so
 * nothing repeats on a tile: the flags and kerbs run along the walls, the ruts along the street.
 *
 *   saltrowStreetGrid(ground)     pure: { pos, nrm, st, idx } the draped grid (Node tests read it)
 *   buildSaltrowStreet(ctx)       ->  { mesh, material, stats, dispose() }   one draw, blended, no shadow cast
 *
 * Original work, made in code.
 */
import * as THREE from 'three';
import { BUILDINGS, STREET, streetPoint } from './saltrow-layout.js';

/** The grid: rows every STEP m up the street from S0 to S1, COLS across (each row as wide as the street is there). */
export const STREET_GROUND = Object.freeze({
  s0: -6.0, s1: 46.6, step: 0.4, cols: 26, lift: 0.05,
  /** half width where a side is open (no house): the earth frays out between EDGE[0] and EDGE[1] m off the axis */
  edge: Object.freeze([3.0, 4.4]),
  /** the street's foot frays out from FOOT[1] down to FOOT[0] (s, m) */
  foot: Object.freeze([-5.6, -2.2]),
  /** how far under a house front the ground runs (hidden by the plinth) */
  under: 0.45,
});

/** The fronts that line the street: the two front rows, Brea's house, the square's houses and the guild house. */
const FRONT_IDS = new Set(['brea', 'w1', 'l1', 'l2', 'l3', 'l4', 'r1', 'r2', 'r3', 'r4', 'l5', 'r5', 'guild']);
const FRONTS = BUILDINGS.filter((b) => FRONT_IDS.has(b.id));
const GUILD = FRONTS.find((b) => b.kind === 'guild');

/**
 * Distance from (s, r) to the nearest house front, and the coordinate along that front (m). Inside a house the
 * distance is negative. A point past a row's end measures to the corner.
 */
export function frontAt(s, r) {
  let best = 99, along = s;
  for (const b of FRONTS) {
    if (b.side === 0) {
      if (Math.abs(r) <= b.w / 2 + 0.05) { const d = b.s - s; if (d < best) { best = d; along = r + 100; } }
      continue;
    }
    const a = b.s - b.w / 2, c = b.s + b.w / 2;
    const d = b.set - r * b.side;                       // in front of this house's face (positive in the street)
    if (s >= a && s <= c) { if (d < best && d > -b.d) { best = d; along = s; } continue; }
    const ds = s < a ? a - s : s - c;
    if (d > 0) { const e = Math.hypot(ds, d); if (e < best) { best = e; along = s; } }
  }
  return { d: best, along };
}

/** The street's half width at s on one side: to the house front plus `under`, or the open edge (open: no house). */
function halfWidth(s, side) {
  for (const b of FRONTS) {
    if (b.side !== side) continue;
    if (s >= b.s - b.w / 2 - 0.25 && s <= b.s + b.w / 2 + 0.25) return { w: b.set + STREET_GROUND.under, open: false };
  }
  return { w: STREET_GROUND.edge[1], open: true };
}

/**
 * The draped grid. `ground(x, z)` is the drawn terrain's height. Per vertex `st` = (s, r, d, along) and an alpha
 * (`aOpen`: 1 on the street, fraying to 0 at an open edge and at the foot).
 */
export function saltrowStreetGrid(ground) {
  const G = STREET_GROUND;
  const pos = [], nrm = [], st = [], op = [], idx = [];
  const rows = Math.round((G.s1 - G.s0) / G.step);
  for (let i = 0; i <= rows; i++) {
    const s = G.s0 + i * G.step;
    const L = halfWidth(s, -1), R = halfWidth(s, 1), wl = L.w, wr = R.w;
    for (let c = 0; c < G.cols; c++) {
      const u = c / (G.cols - 1);
      const r = -wl + (wl + wr) * u;
      const p = streetPoint(s, r);
      const y = ground(p.x, p.z);
      const hx = ground(p.x + 0.5, p.z) - ground(p.x - 0.5, p.z), hz = ground(p.x, p.z + 0.5) - ground(p.x, p.z - 0.5);
      const nl = Math.hypot(hx, 1, hz);
      pos.push(p.x, y + G.lift, p.z);
      nrm.push(-hx / nl, 1 / nl, -hz / nl);
      const f = frontAt(s, r);
      // the head of the street: the guild house's face closes it (s past its front is under the house)
      const d = Math.min(f.d, 99);
      st.push(s, r, d, f.along);
      // open sides fray out between edge[0] and edge[1] off the axis; the foot from foot[1] down to foot[0]
      const openSide = (r < 0 ? L : R).open;
      const sideK = openSide ? Math.min(1, Math.max(0, (G.edge[1] - Math.abs(r)) / (G.edge[1] - G.edge[0]))) : 1;
      const footK = Math.min(1, Math.max(0, (s - G.foot[0]) / (G.foot[1] - G.foot[0])));
      op.push(Math.min(sideK, footK), openSide ? 1 : 0);
    }
  }
  for (let i = 0; i < rows; i++) for (let c = 0; c + 1 < G.cols; c++) {
    const a = i * G.cols + c, b = a + G.cols;
    // wound counter-clockwise seen from above (up the street x across it points down: the first film at c0100126
    // drew every triangle face-down, culled)
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { pos, nrm, st, op, idx, rows: rows + 1 };
}

const f = (v) => Number(v).toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;

/** The look (linear colours). */
export const STREET_LOOK = Object.freeze({
  earth: [0.205, 0.158, 0.108],      // trodden grey-ochre volcanic dust
  dust: [0.30, 0.258, 0.198],         // the pale dust and salt blown into the lee of the walls
  rut: [0.70, 0.66, 0.62],            // a rut's factor on the earth: darker, a little redder (packed, damp)
  lime: [0.60, 0.585, 0.53],          // lime wash on the flags
  stone: [0.165, 0.156, 0.142],       // the flags' own grey tuff where the wash is worn through
  basalt: [0.052, 0.049, 0.046],      // the kerbs and pebbles
  salt: [0.52, 0.51, 0.48],           // the gutter's salt line
  gauge: 0.72,                        // half the cart's gauge (m)
  pave: 0.8,                          // the paving's width from the wall (m)
  kerb: 0.2,                          // the kerb's width (m)
});

function streetMaterial() {
  const L = STREET_LOOK;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.name = 'saltrow-street';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSt;\nattribute vec2 aOpen;\nvarying vec4 vSt;\nvarying vec2 vOpen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = aSt;\nvOpen = aOpen;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vSt;
varying vec2 vOpen;
float stH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float stN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(stH(i), stH(i + vec2(1, 0)), q.x), mix(stH(i + vec2(0, 1)), stH(i + vec2(1, 1)), q.x), q.y); }
float stHgt;
float stRough;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float s = vSt.x, r = vSt.y, d = vSt.z, al = vSt.w;
  vec2 p = vec2(s, r);
  float dist = length(vViewPosition);
  // fine detail goes before it would shimmer: the grit by 25 m, the pebbles and striations by 45 m
  float fine = 1.0 - smoothstep(10.0, 25.0, dist), mid = 1.0 - smoothstep(25.0, 45.0, dist);
  float aaD = max(fwidth(d), 0.004);

  // ---- the packed earth: broad patches a shade apart, grit, pebbles, pale dust in the lee of the walls
  float n1 = stN(p * 0.31 + 2.0), n2 = stN(p * 1.6 + 5.3), n3 = stN(p * 7.0 + 1.1), n4 = stN(p * 26.0 + 9.7);
  vec3 earth = ${v3(L.earth)} * (0.86 + 0.28 * n1) * (0.93 + 0.14 * n2);
  earth *= 1.0 + ((n3 - 0.5) * 0.16 + (n4 - 0.5) * 0.14 * fine) * mix(0.4, 1.0, mid);
  float drift = smoothstep(0.55, 0.85, stN(p * vec2(0.18, 0.5) + 7.0)) * (0.35 + 0.65 * smoothstep(3.0, 1.2, d));
  earth = mix(earth, ${v3(L.dust)} * (0.9 + 0.2 * n2), 0.55 * drift);
  // (after the film at 52433f53: the earth read as smooth clay and its pebbles as an even grid of dots) the earth
  // mottled at a metre and darker in broad trodden-damp patches; the pebbles in loose drifts (most cells empty, more
  // where the drift noise runs high), each its own size, half sunk in the dust
  earth *= 0.9 + 0.2 * stN(p * 0.85 + 13.0);
  earth = mix(earth, earth * vec3(0.8, 0.77, 0.74), 0.6 * smoothstep(0.55, 0.8, stN(p * vec2(0.11, 0.17) + 31.0)));
  vec2 pc = p * vec2(9.0, 10.0);
  vec2 pi = floor(pc), pf = fract(pc) - 0.5;
  vec2 po = (vec2(stH(pi + 3.1), stH(pi + 7.7)) - 0.5) * 0.6;
  float pr = 0.05 + 0.17 * stH(pi + 4.4) * stH(pi + 8.2);
  float pk = stH(pi) + 0.22 * (stN(p * 0.6 + 2.0) - 0.5);
  float peb = (1.0 - smoothstep(pr * 0.55, pr, length(pf - po))) * step(0.9, pk) * mid;
  vec3 pebC = mix(${v3(L.basalt)} * 2.2, ${v3(L.dust)} * 1.1, step(0.6, stH(pi + 1.9)));
  earth = mix(earth, pebC, peb * 0.6);
  float hEarth = peb * 0.012;

  // ---- the ruts: a cart's gauge, wandering a hand's width along the street; gone in the square
  float wob = 0.11 * sin(s * 0.21 + 1.3) + 0.05 * sin(s * 0.57 + 0.2);
  float rc = r - wob;
  float ra = abs(abs(rc) - ${f(L.gauge)});
  float rutK = smoothstep(-4.5, -2.0, s) * (1.0 - smoothstep(38.0, 41.0, s)) * (0.7 + 0.3 * stN(vec2(s * 0.45, rc * 2.0)));
  float rut = exp(-(ra * ra) / (0.11 * 0.11)) * rutK;
  float lz = (ra - 0.19) / 0.05;
  float lip = exp(-lz * lz) * rutK;
  float stri = (stN(vec2(s * 0.7, rc * 60.0)) - 0.5) * 0.24 * mid;
  earth = mix(earth, earth * ${v3(L.rut)} * (1.0 + stri), rut * 0.85);
  earth *= 1.0 + 0.09 * lip;
  // between the ruts: hooves and feet keep a finer, paler strip
  float trod = exp(-(rc * rc) / (0.3 * 0.3)) * rutK;
  earth = mix(earth, earth * 1.1 + ${v3(L.dust)} * 0.04, 0.55 * trod);
  hEarth += -0.035 * rut + 0.012 * lip;
  float roughE = 0.95 - 0.1 * rut - 0.05 * trod;

  // ---- the house side: paving, kerb, gutter, the footpath beside it (only where a house lines the street)
  float pv = ${f(L.pave)} + 0.04 * (stN(vec2(al * 0.4, 3.0)) - 0.5);
  float kb = ${f(L.kerb)};
  float inPave = 1.0 - smoothstep(pv - aaD, pv + aaD, d);
  float inKerb = smoothstep(pv - aaD, pv + aaD, d) * (1.0 - smoothstep(pv + kb - aaD, pv + kb + aaD, d));
  float dk = d - (pv + kb);                         // metres out from the kerb's street face
  // the footpath: worn pale 0.3-1.0 m out from the kerb
  float foot = smoothstep(0.15, 0.4, dk) * (1.0 - smoothstep(0.8, 1.25, dk)) * (0.7 + 0.3 * stN(p * vec2(0.3, 2.0) + 4.0));
  earth = mix(earth, earth * 1.13 + ${v3(L.dust)} * 0.05, 0.6 * foot * step(d, 20.0));
  // the gutter: damp and dark at the kerb's foot, a salt tide on its outer edge, and the kerb's riser in shadow
  float gut = (1.0 - smoothstep(0.05, 0.3, dk)) * step(0.0, dk);
  float tz = (dk - 0.3 - 0.06 * (stN(vec2(al * 2.3, 1.0)) - 0.5)) / 0.025;
  float tide = exp(-tz * tz) * smoothstep(0.35, 0.6, stN(vec2(al * 0.9, 7.0)));
  earth = mix(earth, earth * vec3(0.66, 0.64, 0.62), 0.8 * gut);
  earth = mix(earth, ${v3(L.salt)}, 0.55 * tide * mid);
  earth *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.05, dk)) * step(0.0, dk);

  // the kerb: basalt blocks 0.5-0.9 m long, its street edge worn round and paler, lime splashed on some
  float ka = al / 0.7 + 0.13 * floor(al / 3.1);
  float kid = floor(ka), kf = fract(ka);
  float kj = smoothstep(0.0, 0.025, kf) * smoothstep(0.0, 0.025, 1.0 - kf);
  vec3 kerb = ${v3(L.basalt)} * (0.8 + 0.5 * stH(vec2(kid, 2.0))) * (0.85 + 0.3 * n3);
  kerb *= 1.0 + 0.9 * smoothstep(pv + kb - 0.05, pv + kb, d);
  float kLime = step(0.55, stH(vec2(kid, 5.0))) * smoothstep(0.35, 0.7, stN(p * 3.0 + kid));
  kerb = mix(kerb, ${v3(L.lime)} * 0.8, 0.7 * kLime);
  kerb = mix(kerb * 0.35, kerb, kj);
  float hKerb = 0.06 * kj;

  // the paving: lime-washed flags in two courses along the wall, each its own value; the wash worn through to the
  // stone where feet go (most across the paving's middle), fresh at the wall's foot; dark dusty joints
  float course = step(0.42, d);
  float fa = al / mix(0.62, 0.74, course) + 0.5 * course + 0.04 * sin(d * 11.0);
  float fid = floor(fa), ff = fract(fa);
  float fe = min(ff, 1.0 - ff) * mix(0.62, 0.74, course);
  float fd = min(abs(d - 0.42), min(d, abs(pv - d)));
  float joint = smoothstep(0.006, 0.018, min(fe, fd));
  float fv = stH(vec2(fid, course * 3.0 + 1.0));
  vec3 flag = ${v3(L.lime)} * (0.86 + 0.18 * fv);
  float wear = smoothstep(0.35, 0.8, 0.55 * stN(p * 1.4 + fid) + 0.5 * exp(-(d - 0.45) * (d - 0.45) / 0.0625) * (0.6 + 0.4 * fv) + 0.25 * stN(p * 6.0));
  flag = mix(flag, ${v3(L.stone)} * (0.85 + 0.3 * n3), 0.8 * wear);
  flag = mix(flag, ${v3(L.lime)} * 1.08, 0.6 * (1.0 - smoothstep(0.03, 0.14, d)));
  flag *= 0.9 + 0.1 * smoothstep(0.0, 0.08, min(fe, fd));
  flag = mix(${v3(L.earth)} * 0.55, flag, joint);
  float hFlag = 0.015 * joint;

  vec3 c = earth;
  c = mix(c, kerb, inKerb);
  c = mix(c, flag, inPave);
  stHgt = mix(mix(hEarth, hKerb, inKerb), hFlag, inPave);
  stRough = mix(mix(roughE, 0.78, inKerb), mix(0.86, 0.72, 1.0 - wear), inPave);
  diffuseColor.rgb = c;
  // open sides and the foot fray out: the edge broken by the earth's own patches (never a cut line)
  float brk = 0.35 * (stN(p * 0.9) - 0.5) + 0.2 * (stN(p * 3.3) - 0.5);
  diffuseColor.a = smoothstep(0.08, 0.45, vOpen.x + brk * (1.0 - vOpen.x));
  if (diffuseColor.a < 0.004) discard;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = stRough;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the relief (ruts, lips, pebbles, kerb and flag joints) through its screen derivatives, near the lens only
  float k = 1.0 - smoothstep(8.0, 30.0, length(vViewPosition));
  vec2 dH = vec2(dFdx(stHgt), dFdy(stHgt)) * k;
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
}`);
  };
  m.customProgramCacheKey = () => 'cal-saltrow-street-1';
  return m;
}

/** @param {object} ctx  the game's context (terrain.getHeight) */
export function buildSaltrowStreet(ctx) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const g0 = saltrowStreetGrid(ground);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(g0.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(g0.nrm, 3));
  g.setAttribute('aSt', new THREE.Float32BufferAttribute(g0.st, 4));
  g.setAttribute('aOpen', new THREE.Float32BufferAttribute(g0.op, 2));
  g.setIndex(g0.idx);
  g.computeBoundingSphere();
  const mat = streetMaterial();
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'saltrow-street';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = 0;
  mesh.raycast = () => {};
  const verts = g0.pos.length / 3, tris = g0.idx.length / 3;
  return { mesh, material: mat, stats: { vertices: verts, triangles: tris, bytes: (g0.pos.length + g0.nrm.length + g0.st.length + g0.op.length + g0.idx.length) * 4 },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}

/** The street's frame, for tests. */
export const STREET_FRAME = STREET;
