import * as THREE from 'three';
import { heightAt } from '../island/recipe.js';
import { HUT_LOOKS, NET_LOOKS, FOLD_LOOK } from './mistfold-huts.js';
import { MISTFOLD_PATHS } from './mistfold-paths.js';

/**
 * MISTFOLD'S WORN GROUND (Milestone 4 wave 8 look, settlements). The Dec 7 check: "from above the town's grass is a
 * smooth even green". This is one thin layer laid on the ground of the town, drawn over the island's own grass. It
 * paints what people and goats do to grass:
 *   - TRODDEN LINES: bare, worn earth from each hut's door to the nearest built path, and to the fold's gate and the
 *     net frames (where people actually walk); grass breaks through at their edges;
 *   - BARE EARTH BY THE DOORS: a worn fan in front of each door;
 *   - LONG GRASS BY THE WALLS: dark, rough tussocks with pale dry tips in a ring at each hut's foot and the fold's
 *     (no foot or goat crops it there), except where the door is;
 *   - STONES: small grey field stones lying in the grass, more by the walls and the lines;
 *   - and over the rest, patches: grass cropped short and paler, grass left longer and darker.
 *
 * HOW IT SITS ON THE GROUND: the layer is the island ground's own grid (1.94 m, read from the drawn terrain) with the
 * same two triangles per square, so near the lens it lies exactly on the drawn ground; its depth is pulled 0.3 % of the
 * distance toward the lens (no shift on screen), so where a far chunk of ground is drawn coarser it still wins.
 * It takes the ground's own normals and its own grass colour (the terrain's tint), so its light and its green are the
 * ground's: only the changes above show. Alpha-blended, it writes no depth and casts no shadow, and takes shadows.
 *
 * COST: one draw; about 1,900 triangles (a 74 x 54 m box). It is a separate piece from the town file (town.glb, R-M4-15's
 * 60,000), counted on its own in stats.
 */

/** The box the layer covers (engine x, z), and the fade at its edge (m). */
export const SKIN_BOX = Object.freeze({ x0: 172, x1: 246, z0: -282, z1: -228, fade: 7 });

const MAX_LINES = 32;

/** The trodden lines: from each door (1.3 m out) to the nearest built path, to the fold's gate, to each net frame. */
export function skinLines() {
  const near = (px, pz) => {
    let best = null;
    for (const s of MISTFOLD_PATHS) {
      const ax = s.a[0], az = s.a[2], dx = s.b[0] - ax, dz = s.b[2] - az, L2 = dx * dx + dz * dz;
      const t = L2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / L2)) : 0;
      const x = ax + dx * t, z = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { x, z, d };
    }
    return best;
  };
  const lines = [];
  for (const h of HUT_LOOKS) {
    const r = 2.6 * h.s + 1.3;
    const px = h.x + Math.sin(h.yaw) * r, pz = h.z + Math.cos(h.yaw) * r;
    const q = near(px, pz);
    if (q && q.d > 0.8 && q.d < 30) lines.push([px, pz, q.x, q.z]);
  }
  const gx = FOLD_LOOK.x + Math.sin(FOLD_LOOK.gate) * (FOLD_LOOK.r + 0.8), gz = FOLD_LOOK.z + Math.cos(FOLD_LOOK.gate) * (FOLD_LOOK.r + 0.8);
  const qg = near(gx, gz);
  if (qg && qg.d > 0.8) lines.push([gx, gz, qg.x, qg.z]);
  // and from door to door between near neighbours (people go next door more than anywhere)
  const doors = HUT_LOOKS.map((h) => { const r = 2.6 * h.s + 1.3; return [h.x + Math.sin(h.yaw) * r, h.z + Math.cos(h.yaw) * r]; });
  const seen = new Set();
  doors.forEach((a, i) => {
    let j = -1, dj = 13;
    doors.forEach((b, k) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (k !== i && d < dj) { dj = d; j = k; } });
    const key = [Math.min(i, j), Math.max(i, j)].join('-');
    if (j >= 0 && !seen.has(key)) { seen.add(key); lines.push([a[0], a[1], doors[j][0], doors[j][1]]); }
  });
  for (const n of NET_LOOKS) {
    const q = near(n.x, n.z);
    if (q && q.d > 1.5 && q.d < 25) lines.push([n.x, n.z, q.x, q.z]);
  }
  return lines.slice(0, MAX_LINES);
}

/**
 * Build the layer. `terrain` is the game's terrain (its drawn grid: positions, normals, tint); without it the layer
 * reads the recipe's ground and makes its own normals.
 * @returns {{ mesh: THREE.Mesh, material: THREE.Material, triangles: number, dispose(): void }}
 */
export function buildMistfoldSkin({ terrain = null, environment = null } = {}) {
  const A = terrain?._attr;
  const B = SKIN_BOX;
  let xs, zs, hAt, nAt, tAt;
  if (A && A.side && A.position) {
    const P = A.position.array, side = A.side, x0 = P[0], z0 = P[2], st = P[3] - P[0];
    const i0 = Math.floor((B.x0 - x0) / st), i1 = Math.ceil((B.x1 - x0) / st), j0 = Math.floor((B.z0 - z0) / st), j1 = Math.ceil((B.z1 - z0) / st);
    xs = []; zs = [];
    for (let i = i0; i <= i1; i++) xs.push(i);
    for (let j = j0; j <= j1; j++) zs.push(j);
    const node = (i, j) => j * side + i;
    hAt = (i, j) => [x0 + i * st, P[node(i, j) * 3 + 1], z0 + j * st];
    const N = A.normal.array, T = A.aTint?.array;
    const nScale = N instanceof Int16Array ? 1 / 32767 : 1;
    nAt = (i, j) => { const n = node(i, j) * 4; const v = new THREE.Vector3(N[n] * nScale, N[n + 1] * nScale, N[n + 2] * nScale); return v.normalize(); };
    tAt = (i, j) => { if (!T) return [0.3, 0.42, 0.2]; const n = node(i, j) * 4; return [T[n] / 255, T[n + 1] / 255, T[n + 2] / 255]; };
  } else {
    const st = 1.94;
    xs = []; zs = [];
    for (let x = B.x0; x <= B.x1 + 1e-6; x += st) xs.push(x);
    for (let z = B.z0; z <= B.z1 + 1e-6; z += st) zs.push(z);
    hAt = (x, z) => [x, heightAt(x, z), z];
    nAt = null;
    tAt = () => [0.3, 0.42, 0.2];
  }
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), tint = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, p = hAt(xs[i], zs[j]);
    pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2];
    if (nAt) { const n = nAt(xs[i], zs[j]); nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z; }
    const t = tAt(xs[i], zs[j]);
    tint[k * 3] = t[0]; tint[k * 3 + 1] = t[1]; tint[k * 3 + 2] = t[2];
  }
  // the ground's own split: a (x0, z0), b (x0, z1), c (x1, z1), d (x1, z0); triangles a b d and b c d (terrain.js)
  const idx = [];
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = (j + 1) * nx + i, c = (j + 1) * nx + i + 1, d = j * nx + i + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nAt) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aSkTint', new THREE.BufferAttribute(tint, 3));
  g.setIndex(idx);
  if (!nAt) g.computeVertexNormals();
  g.computeBoundingSphere();

  const huts = HUT_LOOKS.map((h) => new THREE.Vector4(h.x, h.z, 2.6 * h.s, h.yaw));
  const lines = skinLines();
  const L = Array.from({ length: MAX_LINES }, (_, i) => (lines[i] ? new THREE.Vector4(...lines[i]) : new THREE.Vector4(0, 0, 0, 0)));
  const U = {
    uSkHuts: { value: huts },
    uSkLines: { value: L },
    uSkNL: { value: lines.length },
    uSkFold: { value: new THREE.Vector4(FOLD_LOOK.x, FOLD_LOOK.z, FOLD_LOOK.r, FOLD_LOOK.gate) },
    uSkBox: { value: new THREE.Vector4(B.x0, B.z0, B.x1, B.z1) },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.name = 'CAL.mistfold-skin';
  m.customProgramCacheKey = () => 'CAL.mistfold-skin.4';
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSkTint;\nvarying vec3 vSkTint;\nvarying vec3 vSkW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkTint = pow(aSkTint, vec3(2.2));\nvSkW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      // pulled toward the lens by 0.3 % of its distance: the same place on screen, a little nearer in depth
      .replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= 0.997;\ngl_Position = projectionMatrix * mvPosition;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSkTint;
varying vec3 vSkW;
uniform vec4 uSkHuts[12];
uniform vec4 uSkLines[${MAX_LINES}];
uniform int uSkNL;
uniform vec4 uSkFold;
uniform vec4 uSkBox;
float skH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float skN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(skH(i), skH(i + vec2(1, 0)), f.x), mix(skH(i + vec2(0, 1)), skH(i + vec2(1, 1)), f.x), f.y); }
float skSeg(vec2 p, vec4 s) { vec2 a = s.xy, b = s.zw, d = b - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-4), 0.0, 1.0); return length(p - a - d * t); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = vSkW.xz;
  vec3 tint = vSkTint;
  // near the lens the island's own grass grain shows and the painted stones and tussocks step back (painted, they read
  // as flat discs and smears close up: the first film); from 20-35 m on, all of it
  float dCam = length(vViewPosition);
  float farK = smoothstep(8.0, 30.0, dCam);
  vec3 earth = vec3(0.105, 0.075, 0.048), earthLt = vec3(0.16, 0.12, 0.08), stone = vec3(0.13, 0.13, 0.12);
  float n1 = skN(p * 0.17), n2 = skN(p * 0.9 + 3.1), n3 = skN(p * 3.3 + 7.7), n4 = skN(p * 9.0 + 1.3);
  // the patches over all of it: cropped short and paler, left longer and darker, and the tussocks' grain
  float crop = smoothstep(0.35, 0.75, n1);
  float tex = smoothstep(0.3, 0.7, n3) * 0.6 + n4 * 0.4;
  // (M4 w8 fix round: shaded 0.7-1.14 and 0.84-1.16, these patches were half of the "camouflage blotches" the check saw
  // in F72-hutbrea; the island's grass has its own fine grain now, so this layer's patches are only a shade apart)
  vec3 c = tint * mix(0.86, 1.08, crop) * (0.94 + 0.12 * tex) * mix(vec3(1.0), vec3(1.08, 1.04, 0.82), crop * 0.6);
  float a = (0.5 + 0.2 * abs(n2 - 0.5)) * mix(0.25, 1.0, farK);
  float tuss = 0.0, worn = 0.0, stoneA = 0.0, near = 0.0, inFold = 0.0;
  // the huts: long grass in a ring at the wall's foot, bare earth in a fan before the door
  for (int i = 0; i < 12; i++) {
    vec4 h = uSkHuts[i];
    vec2 d = p - h.xy;
    float r = length(d);
    float ang = atan(d.x, d.y) - h.w;
    float doorC = cos(ang);
    float ring = (1.0 - smoothstep(h.z + 0.3, h.z + 1.4 + 0.5 * n2, r)) * step(h.z - 0.2, r);
    tuss = max(tuss, ring * (1.0 - smoothstep(0.72, 0.9, doorC)));
    float fan = (1.0 - smoothstep(h.z + 0.6, h.z + 3.6, r)) * smoothstep(0.55, 0.92, doorC) * step(h.z - 0.2, r);
    worn = max(worn, fan * (0.55 + 0.45 * n2));
    near = max(near, 1.0 - smoothstep(h.z, h.z + 5.0, r));
  }
  {
    vec2 d = p - uSkFold.xy; float r = length(d);
    float ang = atan(d.x, d.y) - uSkFold.w;
    float ring = (1.0 - smoothstep(uSkFold.z + 0.2, uSkFold.z + 1.2 + 0.5 * n2, r)) * step(uSkFold.z - 0.1, r);
    tuss = max(tuss, ring * (1.0 - smoothstep(0.8, 0.95, cos(ang))));
    // inside the fold the goats leave no grass: trampled mud
    worn = max(worn, (1.0 - smoothstep(uSkFold.z - 0.6, uSkFold.z - 0.1, r)) * 0.9);
    // (M4 w8 eye round, films at 58745dd2 and e5fad07d: pulled toward the lens, this layer drew its pale trodden green
    // over the fold's own floor, a green band across the mud) inside the wall's foot the town piece's floor is the
    // ground: this layer leaves it alone
    inFold = 1.0 - smoothstep(uSkFold.z - 0.5, uSkFold.z - 0.25, r);
  }
  // the trodden lines: about 0.9 m wide, wandering a little, grass breaking in at their edges
  for (int i = 0; i < ${MAX_LINES}; i++) {
    if (i >= uSkNL) break;
    float dl = skSeg(p + (vec2(n2, skN(p * 0.9 + 9.0)) - 0.5) * 0.7, uSkLines[i]);
    float w = 0.42 + 0.18 * n1;
    worn = max(worn, (1.0 - smoothstep(w * 0.45, w + 0.15, dl)) * (0.75 + 0.25 * n3));
    near = max(near, 1.0 - smoothstep(0.5, 3.0, dl));
  }
  // long grass: dark rough clumps with pale dry tips
  float clump = smoothstep(0.35, 0.7, n3 * 0.65 + n4 * 0.35);
  vec3 longG = tint * mix(vec3(0.42, 0.45, 0.3), vec3(1.15, 1.08, 0.6), smoothstep(0.55, 0.85, n4) * clump);
  tuss *= mix(0.3, 1.0, farK);
  c = mix(c, longG, tuss);
  a = mix(a, 0.7 + 0.28 * clump, tuss);
  // worn ground: earth where it is bare through, trodden pale grass round it
  float bare = smoothstep(0.35, 0.75, worn * (0.75 + 0.5 * n3));
  vec3 trod = mix(tint * vec3(1.05, 1.0, 0.75), mix(earth, earthLt, n2), bare);
  c = mix(c, trod, smoothstep(0.05, 0.4, worn));
  a = mix(a, 0.7 + 0.25 * bare, smoothstep(0.05, 0.4, worn));
  // stones: one cell in 14 (one in 5 by the walls and the lines), 0.1-0.25 m across, a dark side away from the sky
  {
    vec2 sc = p / 1.3, ci = floor(sc), cf = fract(sc);
    float hs = skH(ci + 17.0);
    float keep = step(mix(0.93, 0.8, near), hs);
    vec2 cen = 0.25 + 0.5 * vec2(skH(ci + 3.0), skH(ci + 5.0));
    float rad = (0.08 + 0.11 * skH(ci + 11.0)) / 1.3;
    vec2 dd = cf - cen;
    float ds = length(dd * vec2(1.0, 1.0 + 0.5 * skH(ci + 7.0)));
    stoneA = keep * (1.0 - smoothstep(rad * 0.8, rad, ds)) * smoothstep(20.0, 35.0, dCam);
    float lit = 0.75 + 0.45 * clamp(dot(normalize(dd + 1e-4), vec2(-0.6, 0.8)) * (ds / rad), -1.0, 1.0);
    c = mix(c, stone * lit * (0.85 + 0.3 * skH(ci + 13.0)), stoneA);
    // its shadow on the grass beside it
    float sh = keep * (1.0 - smoothstep(rad, rad * 1.5, length(dd - vec2(0.03, -0.03)))) * (1.0 - stoneA) * smoothstep(20.0, 35.0, dCam);
    c *= 1.0 - 0.35 * sh;
    a = max(a, stoneA);
  }
  // the box's edge fades out
  float edge = min(min(p.x - uSkBox.x, uSkBox.z - p.x), min(p.y - uSkBox.y, uSkBox.w - p.y));
  a *= smoothstep(0.0, ${B.fade.toFixed(1)}, edge) * (1.0 - inFold);
  diffuseColor.rgb = c;
  diffuseColor.a = a;
}`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'mistfold-skin';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  environment?.registerMaterial?.(m);
  return { mesh, material: m, triangles: idx.length / 3, lines: lines.length, dispose() { g.dispose(); m.dispose(); } };
}
