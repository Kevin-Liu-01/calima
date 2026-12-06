/**
 * THE LAUREL FOREST'S FLOOR (Milestone 4 wave 2 look, R-M4-18 fix 6). Original work, made in code.
 *
 * Under the laurels the ground was the bare slope's pale beige (F70 and F72-laurel at 2c556429: "the ground is still
 * bare, warm beige"). A cloud forest's floor is dark and damp: fallen laurel leaves in brown and dull olive, dark soil
 * between them, and soft green moss in patches. This draws that floor as a thin layer laid on the ground under the
 * canopy, near the lens only:
 *   - a square window of the terrain's own grid (same nodes, same heights, same diagonals as the drawn ground, so it
 *     lies exactly on it), WINDOW m across, moved when the lens has gone STEP m from its middle;
 *   - each node carries how much it is under a crown (`aFloor`, 0-1: full within 0.75 crown radii of a laurel or tree
 *     heather trunk, none past the crown's edge plus 1 m) and the window's own edge fade; where that is 0 nothing shows;
 *   - the page's shader paints the litter in world space: oval fallen leaves on a 0.07 m grid, each its own shade and
 *     turn, over dark soil, with moss patches on a 1.5 m noise; far off (past 5-16 m) the leaves blend into their mean
 *     colour, so they never shimmer.
 * It is blended over the ground (no depth write), a few millimetres up with a polygon offset. One draw.
 *
 *   const F = buildForestFloor(ctx)  ->  { mesh, update(cameraPosition), dispose() }
 *
 * Pure parts (`floorWeight`) are Node-safe; the mesh needs THREE.
 */
import * as THREE from 'three';
import { trunkNear } from './forest.js';

export const FLOOR = Object.freeze({ window: 60, step: 8, lift: 0.015 });
/** Linear colours of the floor: soil, the fallen leaves (old brown to dull olive) and the moss. */
export const FLOOR_COLOURS = Object.freeze({
  soil: [0.028, 0.026, 0.019],
  leafA: [0.058, 0.044, 0.03],    // dull grey-brown, old (at 0.085, 0.058, 0.032 the litter read orange in F70)
  leafB: [0.048, 0.05, 0.028],    // dull olive, newly fallen
  moss: [0.04, 0.072, 0.022],
});

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much the floor at (x, z) is under a crown, 0-1 (the nearest laurel or tree heather trunk within 7 m). */
export function floorWeight(x, z) {
  const t = trunkNear({ x, z }, 7);
  if (!t) return 0;
  const d = Math.hypot(t.x - x, t.z - z), r = t.crownR || 3;
  return 1 - smooth(0.75 * r, r + 1, d);
}

const f = (v) => v.toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;

function floorMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.92, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.name = 'cloudline-floor';
  m.onBeforeCompile = function (s) {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFloor;\nvarying float vCalF;\nvarying vec3 vCalW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalF = aFloor;\nvCalW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vCalF;
varying vec3 vCalW;
float calH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float calN2(vec2 p) {
  vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(calH2(i), calH2(i + vec2(1, 0)), q.x), mix(calH2(i + vec2(0, 1)), calH2(i + vec2(1, 1)), q.x), q.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 calP = vCalW.xz;
  float calDist = length(vViewPosition);
  // moss in patches (1.5 m noise), damper soil where the moss is
  float calMn = calN2(calP * 0.65) * 0.65 + calN2(calP * 2.3) * 0.35;
  float calMoss = smoothstep(0.45, 0.62, calMn);
  // the fallen leaves: on a 0.07 m grid, each cell's leaf an oval about 0.13 m long with its own turn, size and shade;
  // the topmost wins (at 0.15 m the leaves read as big orange petals near the lens)
  vec2 calQ = calP / 0.07;
  vec2 calB = floor(calQ - 0.5);
  float calTop = -1.0, calV = 0.5, calIn = 0.0;
  // (only near the lens: past 16 m the leaves are their mean colour anyway. With the floor in, the forest's share of F70
  // went from 3.9 to 5.3 ms at 4b539162)
  if (calDist < 16.0) for (int k = 0; k < 4; k++) {
    vec2 c = calB + vec2(float(k & 1), float((k >> 1) & 1));
    float h1 = calH2(c), h2 = calH2(c + 17.3), h3 = calH2(c + 41.7);
    vec2 d = calQ - (c + vec2(h1, h2));
    float a = h3 * 6.2832;
    vec2 ax = vec2(cos(a), sin(a));
    float u = dot(d, ax), v = dot(d, vec2(-ax.y, ax.x));
    float sz = 0.75 + 0.5 * h1;
    float e = (u * u) / (0.8 * sz * sz) + (v * v) / (0.09 * sz * sz);
    if (e < 1.0 && h2 > calTop) { calTop = h2; calV = h3; calIn = 1.0; }
  }
  vec3 calLeaf = mix(${v3(FLOOR_COLOURS.leafA)}, ${v3(FLOOR_COLOURS.leafB)}, step(0.62, calV)) * (0.75 + 0.6 * fract(calV * 7.13));
  vec3 calNear = mix(${v3(FLOOR_COLOURS.soil)}, calLeaf, calIn);
  vec3 calMean = mix(${v3(FLOOR_COLOURS.soil)}, ${v3(FLOOR_COLOURS.leafA)} * 0.95, 0.6);
  vec3 calCol = mix(calNear, calMean, smoothstep(5.0, 16.0, calDist));
  vec3 calMossC = ${v3(FLOOR_COLOURS.moss)} * (0.7 + 0.6 * calN2(calP * 9.0));
  calCol = mix(calCol, calMossC, calMoss * 0.85);
  // a little variation over metres (damp hollows darker)
  calCol *= 0.8 + 0.4 * calN2(calP * 0.3 + 7.0);
  diffuseColor.rgb = calCol;
  // the edge: a ragged fade where the canopy ends and at the window's rim
  float calE = vCalF + 0.35 * (calN2(calP * 0.9) - 0.5);
  diffuseColor.a = smoothstep(0.15, 0.55, calE);
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-floor-3';
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain with `_hg` { n, step, half, H } or `getHeight`)
 */
export function buildForestFloor(ctx) {
  const T = ctx.terrain;
  const hg = T?._hg || null;
  const step = hg ? hg.step : 1.94;
  const half = hg ? hg.half : 0;
  const N = Math.ceil(FLOOR.window / step) + 1;   // nodes per side
  const node = (ix, iz) => (hg && ix >= 0 && iz >= 0 && ix < hg.n && iz < hg.n ? hg.H[iz * hg.n + ix] : (T?.getHeight ? T.getHeight(ix * step - half, iz * step - half) : 0));
  const pos = new Float32Array(N * N * 3), nrm = new Float32Array(N * N * 3), w = new Float32Array(N * N);
  const idx = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    // the ground's own diagonals (terrain.js _chunkGeo): (a, b, d) and (b, c, d), a = (x0, z0), b = (x0, z1), c = (x1, z1), d = (x1, z0)
    const a = j * N + i, b = (j + 1) * N + i, c = (j + 1) * N + i + 1, d = j * N + i + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nrm, 3), wa = new THREE.BufferAttribute(w, 1);
  g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('aFloor', wa);
  g.setIndex(idx);
  const mat = floorMaterial();
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'cloudline-floor';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = -1;   // before the other blended things (the lamps' halos, the fog cards)
  let cx = Infinity, cz = Infinity;
  const fill = (x, z) => {
    const i0 = Math.round((x + half) / step) - (N >> 1), j0 = Math.round((z + half) / step) - (N >> 1);
    const mx = (i0 + (N >> 1)) * step - half, mz = (j0 + (N >> 1)) * step - half;
    let any = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, X = (i0 + i) * step - half, Z = (j0 + j) * step - half;
      const y = node(i0 + i, j0 + j);
      pos[k * 3] = X; pos[k * 3 + 1] = y + FLOOR.lift; pos[k * 3 + 2] = Z;
      const hx = node(i0 + i + 1, j0 + j) - node(i0 + i - 1, j0 + j), hz = node(i0 + i, j0 + j + 1) - node(i0 + i, j0 + j - 1);
      const l = Math.hypot(hx, 2 * step, hz);
      nrm[k * 3] = -hx / l; nrm[k * 3 + 1] = (2 * step) / l; nrm[k * 3 + 2] = -hz / l;
      const rim = 1 - smooth(FLOOR.window / 2 - 10, FLOOR.window / 2 - 1, Math.max(Math.abs(X - mx), Math.abs(Z - mz)));
      w[k] = floorWeight(X, Z) * rim;
      any += w[k] > 0 ? 1 : 0;
    }
    pa.needsUpdate = true; na.needsUpdate = true; wa.needsUpdate = true;
    g.computeBoundingSphere();
    mesh.visible = any > 0;
    cx = x; cz = z;
  };
  const update = (cam) => {
    if (!cam || Math.hypot(cam.x - cx, cam.z - cz) < FLOOR.step) return;
    fill(cam.x, cam.z);
  };
  return { mesh, material: mat, update, dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}
