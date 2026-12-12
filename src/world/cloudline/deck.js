/**
 * THE CLOUD DECK AS CLOUD (Milestone 4 build-out round 2, area A fix round: the blind judge's fix 3, F71: "the cloud deck
 * below is an opaque cream sheet with a cut-out edge and a dark ring arc: give it soft, broken edges and a gradient so it
 * reads as cloud"). The trade inversion parks a deck of cloud on the windward slopes (bible §2.3; environment.js
 * SEA_CLOUD, 105-150 m). The world's fog draws it as optical depth along each ray, and the ground, the sea and the
 * forest take none of it (island/aerial.js DECK; ./patch.js capDeck), so from above there was no cloud at all, only a
 * pale colour on the few materials that did not take the cap. This is the deck seen from above, as cloud:
 *
 *   - one sheet, the deck's TOP over the Cloudline's slope: a lumpy sea of cloud whose heaps rise and sink (DECK_LOOK
 *     top +- heap, two octaves, metres) and whose fragment adds the cloud between that top and the ground (or the deck's
 *     base) along the line of sight (the depth over the view's sine), so it reads as a volume, thin where it laps up the
 *     slope and thick over the hollows;
 *   - broken: the deck parts into banks and gaps (a slow noise that drifts with the clouds' own wind, calCloudDrift), and
 *     its edges, up the slope and out over the lower ground, thin to nothing through the same noise, never a line;
 *   - lit: its colour is the hour's cloud-sea colour (environment calCloudSeaCol: gold at dawn and dusk, white at noon),
 *     brighter on the heaps' sunward faces and a cool shade in the troughs and on the lee side;
 *   - as thick as the world's deck is at the hour (environment calFogD.x: thickest at dawn and dusk, thin at noon), and
 *     only seen from over it: a lens below the heaps (every lens on the ground under the deck: F69, F70, F72, F73) sees
 *     none of it (CAM_FADE); the fog bank (weather) is what such a lens stands in.
 *
 * Crowns that stand above the top break through it; the trees in it are under it. One draw, blended, writes no depth,
 * casts and takes no shadow, nothing collides with it. Original work, made in code.
 *
 *   buildCloudDeck(ctx)  ->  { mesh, material, triangles, update(camera), dispose() }
 *   deckTop(x, z)        pure: the deck's top over (x, z), m
 */
import * as THREE from 'three';
import { BOX, FOREST_BAND } from './forest.js';

/**
 * `top` the mean top (m) and `heap` how far the heaps rise and sink (+- m); `base` the deck's floor (m); `step` the
 * sheet's grid (m); `low` the ground heights (m) over which the deck thins out toward the coast (none below the first);
 * `density` the extinction per metre at a deck strength of 1 (scaled by the world's own calFogD.x / SEA_K, to the power `hourPow`); `camFade`
 * the lens heights (m) over which the deck comes in.
 */
// (build-out round 3 fix round, the blind judge's fix 1: F71-look at 1c9e8dad showed one wisp, not a deck: the banks'
// threshold 0.4-0.72 on a noise whose middle is 0.5 left about four fifths of the sheet as gaps, and the deck stopped over
// ground under 80 m) the deck lies whole at dawn and dusk and parts at noon (`bank`: the gaps' threshold at a full
// deck and at none, on the banks' noise), and reaches down the slope to the 45-85 m ground
export const DECK_LOOK = Object.freeze({ top: 133, heap: 15, base: 100, step: 4, low: Object.freeze([45, 85]), density: 0.034, hourPow: 1.6, camFade: Object.freeze([142, 165]), bank: Object.freeze({ full: Object.freeze([0.16, 0.44]), thin: Object.freeze([0.4, 0.72]) }) });
/** environment.js SEA_CLOUD.density: calFogD.x at the deck's full strength (dawn, the trade's own deck). */
const SEA_K = 0.065;
/** The box the sheet covers: the Cloudline's (./forest.js BOX) and 60 m out toward the coast on each side. */
const DECK_BOX = Object.freeze({ x0: BOX.x0 - 60, x1: BOX.x1 + 60, z0: BOX.z0 - 60, z1: BOX.z1 + 60 });

const hash = (x, z) => { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const smooth = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** The deck's top over (x, z), m: the mean top, heaped over about 90 m and 30 m. */
export function deckTop(x, z) {
  const n = 0.65 * vnoise(x / 92 + 3.7, z / 92 - 1.3) + 0.35 * vnoise(x / 31 - 8.1, z / 31 + 4.4);
  return DECK_LOOK.top + (n - 0.5) * 2 * DECK_LOOK.heap;
}

const f = (v) => Number(v).toFixed(4);

/**
 * @param {object} ctx  the game's context (terrain.getHeight; environment for its uniforms)
 * @returns {{ mesh: THREE.Mesh, material: THREE.Material, triangles: number, dispose(): void }}
 */
export function buildCloudDeck(ctx) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const L = DECK_LOOK, B = DECK_BOX;
  const nx = Math.round((B.x1 - B.x0) / L.step) + 1, nz = Math.round((B.z1 - B.z0) / L.step) + 1;
  const pos = new Float32Array(nx * nz * 3), deep = new Float32Array(nx * nz * 2), nrm = new Float32Array(nx * nz * 3);
  const keep = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = B.x0 + i * L.step, z = B.z0 + j * L.step, k = j * nx + i;
    const g = ground(x, z), top = deckTop(x, z);
    // how deep the cloud is under the top here (to the ground, or to the deck's floor over low ground)
    const d = top - Math.max(g, L.base);
    // over the lower slope toward the coast the deck thins out (it is parked on the slope, not over the sea)
    const reach = smooth(L.low[0], L.low[1], g) * (g < FOREST_BAND.max + 10 ? 1 : 0);
    pos[k * 3] = x; pos[k * 3 + 1] = top; pos[k * 3 + 2] = z;
    deep[k * 2] = d; deep[k * 2 + 1] = reach;
    keep[k] = d > 0 && reach > 0 ? 1 : 0;
    // the top's normal (its heaps' faces), for the light
    const e = 2, hx = deckTop(x + e, z) - deckTop(x - e, z), hz = deckTop(x, z + e) - deckTop(x, z - e), nl = Math.hypot(hx, 2 * e, hz);
    nrm[k * 3] = -hx / nl; nrm[k * 3 + 1] = (2 * e) / nl; nrm[k * 3 + 2] = -hz / nl;
  }
  const idx = [];
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = (j + 1) * nx + i, c = (j + 1) * nx + i + 1, d = j * nx + i + 1;
    if (!(keep[a] || keep[b] || keep[c] || keep[d])) continue;   // the ground stands out of it, or no deck here
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDeck', new THREE.BufferAttribute(deep, 2));
  g.setAttribute('aDeckN', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();

  const U = { uDeckK: { value: 1 }, uDeckCam: { value: 0 } };
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.FrontSide, fog: true });
  m.name = 'cloudline-deck';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aDeck;\nattribute vec3 aDeckN;\nvarying vec2 vDeck;\nvarying vec3 vDeckN;\nvarying vec3 vDeckW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeck = aDeck;\nvDeckN = aDeckN;\nvDeckW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vDeck;
varying vec3 vDeckN;
varying vec3 vDeckW;
uniform float uDeckK;
uniform float uDeckCam;
float dkH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float dkN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(dkH(i), dkH(i + vec2(1, 0)), q.x), mix(dkH(i + vec2(0, 1)), dkH(i + vec2(1, 1)), q.x), q.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
#ifdef USE_FOG
  vec2 drift = calCloudDrift;
  vec3 sunD = calSunDir;
  vec3 seaC = calCloudSeaCol;
#else
  vec2 drift = vec2(0.0);
  vec3 sunD = vec3(0.0, 1.0, 0.0);
  vec3 seaC = vec3(0.95);
#endif
  vec2 p = vDeckW.xz;
  vec3 vd = normalize(vDeckW - cameraPosition);
  // banks and gaps (about 140 m and 45 m, drifting with the clouds) and a fine tear at the edges (12 m)
  float bank = dkN(p / 140.0 - drift * 4.0 + 2.0) * 0.62 + dkN(p / 45.0 + drift * 6.0 - 5.0) * 0.38;
  float tear = dkN(p / 12.0 + drift * 9.0);
  // a full deck (dawn, dusk) parts only in its deepest gaps; a thin one (noon) breaks into banks
  float full = clamp(uDeckK, 0.0, 1.0);
  float br = smoothstep(mix(${f(L.bank.thin[0])}, ${f(L.bank.full[0])}, full), mix(${f(L.bank.thin[1])}, ${f(L.bank.full[1])}, full), bank + 0.22 * (tear - 0.5));
  // the heaps' cauliflower lumps (about 18 m and 7 m), in the light and at the torn edges
  float billow = dkN(p / 18.0 + drift * 8.0 + 1.3) * 0.6 + dkN(p / 7.0 - drift * 5.0) * 0.4;
  // the cloud under this top along the view: its depth over the view's sine (a thin deck seen from above is faint)
  float depth = max(vDeck.x - 9.0 * (1.0 - br) - 3.0 * tear, 0.0);
  float sinV = max(abs(vd.y), 0.1);
  float a = 1.0 - exp(-${f(L.density)} * uDeckK * (0.6 + 0.8 * billow) * depth / sinV);
  a *= br;
  // the edges: up the slope (thin cloud over the ground) and out toward the coast, through the same noise, never a line
  a *= smoothstep(0.0, 14.0, depth) * smoothstep(0.0, 1.0, vDeck.y * (0.55 + 0.9 * br) - 0.3 * tear - 0.2 * billow);
  a = min(a, 0.9);
  a *= uDeckCam;
  if (a < 0.004) discard;
  // the light: the heaps' sunward faces bright, a cool shade in the troughs and on the lee side
  vec3 n = normalize(vDeckN + vec3(0.18 * (tear - 0.5), 0.0, 0.18 * (dkN(p / 9.0) - 0.5)));
  float sunUp = clamp(sunD.y * 4.0 + 0.15, 0.0, 1.0);
  float lit = clamp(dot(n, sunD) * 0.5 + 0.5, 0.0, 1.0);
  float heap = clamp((vDeckW.y - ${f(L.top - L.heap)}) / ${f(2 * L.heap)}, 0.0, 1.0);
  float shade = mix(0.62, 1.0, mix(0.5, lit, sunUp)) * mix(0.84, 1.06, heap) * mix(0.8, 1.06, billow) * mix(0.88, 1.0, br);
  vec3 cold = seaC * vec3(0.78, 0.82, 0.92);
  diffuseColor.rgb = mix(cold, seaC, smoothstep(0.55, 0.95, shade)) * shade;
  // the sun's glow through the thin edges when the lens looks toward it
  diffuseColor.rgb += seaC * 0.25 * pow(max(dot(vd, sunD), 0.0), 6.0) * (1.0 - a) * sunUp;
  diffuseColor.a = a * 0.96;
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-deck-3';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'cloudline-deck';
  mesh.castShadow = false; mesh.receiveShadow = false;
  // after the forest, its blended floor and paths, and every blended thing laid on the ground (a ground decal drawn
  // after it showed through it as pale lines: the first film at 6ae64348)
  mesh.renderOrder = 10;
  mesh.raycast = () => {};
  // the deck's strength is the world's at the hour; it comes in as the lens rises over the heaps
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const fd = ctx.environment?.u?.calFogD?.value;
    // thick at dawn and dusk, thin and broken at noon: the world's strength, sharpened
    U.uDeckK.value = Math.pow(fd ? Math.max(0, fd.x) / SEA_K : 0.7, L.hourPow);
    U.uDeckCam.value = smooth(L.camFade[0], L.camFade[1], camera.position.y);
  };
  /** a lens under the heaps draws none of it (no fragment is shaded for it) */
  const update = (camera) => { if (camera) mesh.visible = camera.position.y > L.camFade[0]; };
  return { mesh, material: m, triangles: idx.length / 3, update, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
