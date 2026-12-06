/**
 * THE LAUREL FOREST'S FLOOR (Milestone 4 wave 2 look; R-M4-18 fix 6, rebuilt for R-M4-22 on scanned materials).
 *
 * A cloud forest's floor is dark and damp: fallen laurel leaves, dark soil between them, soft green moss in patches.
 * This draws that floor as a thin layer laid on the ground under the canopy, near the lens only:
 *   - a square window of the terrain's own grid (same nodes, same heights, same diagonals as the drawn ground, so it
 *     lies exactly on it), WINDOW m across, moved when the lens has gone STEP m from its middle;
 *   - each node carries how much it is under a crown (`aFloor`, 0-1: full within 0.75 crown radii of a laurel or tree
 *     heather trunk, none past the crown's edge plus 1 m) and the window's own edge fade; where that is 0 nothing shows;
 *   - the page's shader draws three CC0 photo-scanned layers (./materials.js FLOOR_LAYERS: fallen leaves, soil, moss)
 *     in world space, each with its own relief and roughness (no painted cartoon leaves any more).
 * It is blended over the ground (no depth write), a few millimetres up with a polygon offset. One draw.
 *
 *   const F = buildForestFloor(ctx, textures)  ->  { mesh, material, update(cameraPosition), dispose() }
 *
 * Pure parts (`floorWeight`) are Node-safe; the mesh needs THREE.
 */
import * as THREE from 'three';
import { trunkNear } from './forest.js';
import { FLOOR_LAYERS } from './materials.js';

export const FLOOR = Object.freeze({ window: 60, step: 8, lift: 0.015 });
/** The floor's look: how each scanned layer is darkened toward the damp cloud forest's floor (linear multipliers), and
 * the relief's strength. */
export const FLOOR_LOOK = Object.freeze({ litter: [0.78, 0.8, 0.82], soil: [0.85, 0.85, 0.85], moss: [0.62, 0.78, 0.55], relief: 1.0 });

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

/**
 * The floor's material (R-M4-22): the three scanned layers (./materials.js FLOOR_LAYERS: fallen leaves, soil, moss)
 * read in world space (x, z over each layer's tile), each layer's own colour, relief and roughness. Fallen leaves cover
 * most of the floor; soil shows through in patches; moss grows in patches on a 1.5 m noise and near the trunks' feet.
 * Where two layers meet, the higher one (the scan's height) wins first, so the edge follows the leaves and the moss
 * cushions instead of a soft blur.
 */
function floorMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.92, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.name = 'cloudline-floor';
  const T = FLOOR_LAYERS.tile;
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, { calFloorA: { value: tex?.floorA ?? null }, calFloorN: { value: tex?.floorN ?? null } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFloor;\nvarying float vCalF;\nvarying vec3 vCalW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalF = aFloor;\nvCalW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray calFloorA;
uniform highp sampler2DArray calFloorN;
varying float vCalF;
varying vec3 vCalW;
vec3 calDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float calH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float calN2(vec2 p) {
  vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(calH2(i), calH2(i + vec2(1, 0)), q.x), mix(calH2(i + vec2(0, 1)), calH2(i + vec2(1, 1)), q.x), q.y);
}
vec4 calFn;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 calP = vCalW.xz;
  vec2 uvL = calP / ${f(T.litter)}, uvS = calP / ${f(T.soil)}, uvM = calP / ${f(T.moss)};
  vec4 aL = texture(calFloorA, vec3(uvL, 0.0)), aS = texture(calFloorA, vec3(uvS, 1.0)), aM = texture(calFloorA, vec3(uvM, 2.0));
  // where each layer lies: soil in patches through the leaves (3 m noise), moss in patches (1.5 m) and round the feet
  float calSoilK = smoothstep(0.55, 0.75, calN2(calP * 0.33 + 4.0) * 0.7 + calN2(calP * 1.3) * 0.3);
  float calMn = calN2(calP * 0.65) * 0.65 + calN2(calP * 2.3) * 0.35;
  float calMossK = smoothstep(0.5, 0.66, calMn + 0.18 * smoothstep(0.85, 1.0, vCalF));
  // height blend: each layer's weight plus its scanned height, the highest by a margin wins
  float wL = (1.0 - calSoilK) * (1.0 - calMossK) + aL.a * 0.35;
  float wS = calSoilK * (1.0 - calMossK) + aS.a * 0.35;
  float wM = calMossK + aM.a * 0.35;
  float wMax = max(wL, max(wS, wM)) - 0.12;
  vec3 w = max(vec3(wL, wS, wM) - wMax, 0.0); w /= max(w.x + w.y + w.z, 1e-4);
  vec3 calCol = calDec(aL.rgb) * ${v3(FLOOR_LOOK.litter)} * w.x + calDec(aS.rgb) * ${v3(FLOOR_LOOK.soil)} * w.y + calDec(aM.rgb) * ${v3(FLOOR_LOOK.moss)} * w.z;
  // damp hollows a little darker, over metres
  calCol *= 0.85 + 0.3 * calN2(calP * 0.3 + 7.0);
  diffuseColor.rgb = calCol;
  calFn = texture(calFloorN, vec3(uvL, 0.0)) * w.x + texture(calFloorN, vec3(uvS, 1.0)) * w.y + texture(calFloorN, vec3(uvM, 2.0)) * w.z;
  // the edge: a ragged fade where the canopy ends and at the window's rim
  float calE = vCalF + 0.35 * (calN2(calP * 0.9) - 0.5);
  diffuseColor.a = smoothstep(0.15, 0.55, calE);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = calFn.b;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the scans' relief in the ground's frame: +u along world x, +v along world z, turned onto the drawn slope
  vec2 calT = (calFn.rg * 2.0 - 1.0) * ${f(FLOOR_LOOK.relief)} * smoothstep(40.0, 6.0, length(vViewPosition));
  vec3 calNv = normal;
  vec3 calTx = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), calTz = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  calTx = normalize(calTx - calNv * dot(calTx, calNv)); calTz = normalize(calTz - calNv * dot(calTz, calNv));
  normal = normalize(calTx * calT.x + calTz * calT.y + calNv * sqrt(max(0.0, 1.0 - dot(calT, calT))));
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-floor-4';
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain with `_hg` { n, step, half, H } or `getHeight`)
 */
export function buildForestFloor(ctx, tex = null) {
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
  const mat = floorMaterial(tex);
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
