/**
 * THE LAUREL FOREST'S FLOOR (Milestone 4 wave 2 look; R-M4-18 fix 6, rebuilt for R-M4-22 on scanned materials).
 *
 * A cloud forest's floor is dark and damp: fallen laurel leaves, dark soil between them, soft green moss in patches.
 * This draws that floor as a thin layer laid on the ground under the canopy, near the lens only:
 *   - a square window of the terrain's own grid (same nodes, same heights, same diagonals as the drawn ground, so it
 *     lies exactly on it), WINDOW m across, moved when the lens has gone STEP m from its middle;
 *   - each node carries how much it is under a crown (`aFloor`, 0-1: full within 0.75 crown radii of a laurel or tree
 *     heather trunk, none past the crown's edge plus 3 m) and the window's own edge fade; where that is 0 nothing shows;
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
import { canopyShadeUniforms, CANOPY_SHADE_GLSL, canopyShadeApply } from './canopy-shade.js';

// window 90 m (60 at 5f1f8996: from the street in F72-laurel the floor stopped short of the patch, and the slope under the
// laurels' near edge was a plain green sheet)
export const FLOOR = Object.freeze({ window: 90, step: 8, lift: 0.015 });
/**
 * The floor's look: each scanned layer's colour multiplier (linear), chosen so the three layers come out about equally
 * bright (eye round, Dec 6). The scans' own mean brightness (linear luminance) is very different: fallen leaves 0.047,
 * soil (a wet mud) 0.024, moss 0.233. At 5f1f8996 the moss came out about 8x brighter than the soil, so every soil patch
 * read as a hard black shadow lying on bright moss. Now: leaves about 0.075, soil about 0.05 (and a little greyer:
 * `soilGrey` of the way to its own grey), moss about 0.065 and a deeper green (in F96's dawn light lighter moss read as mint-green blots). `relief`: the scans' relief strength.
 */
// (forest fix round, Dec 6) moss [0.24, 0.25, 0.13] (it was [0.22, 0.27, 0.19]): an olive moss, not a blue-green one, so the
// cool fog does not turn it teal
// (eye round, Dec 7) litter 1.55 -> 1.38: in F72-laurel's noon sun the slope read as an over-bright sandy dune
// (area A fix round, judge's fix 5) litter 1.38 -> [1.0, 0.92, 0.84] and `litterGrey` 0.4 of the way to its own grey: on
// F70, F96 and F72-laurel at bd358b94 the scanned leaves read as yellow confetti, too bright and too yellow for laurel
// litter (dark olive-brown leathery leaves)
export const FLOOR_LOOK = Object.freeze({ litter: [1.0, 0.92, 0.84], litterGrey: 0.4, soil: [2.0, 2.0, 2.0], soilGrey: 0.35, moss: [0.24, 0.25, 0.13], relief: 1.0 });
/**
 * Where each layer lies (eye round, Dec 6): fallen leaves cover most of the floor (about 70 %); soil shows in small
 * patches (about a metre across, about 10 %); moss grows in patches 1-2 m across (about 20 %; 2-3 m patches read as
 * camouflage blots in F96 at 356e5340). Where two layers meet,
 * the higher scan wins over `blend` of their weights (0.12 at 5f1f8996 gave cut-out edges, 0.22 hard-edged moss blots). (The moss's old extra
 * "round the feet" came from the floor's crown weight, which is full almost everywhere in the dense forest: it made
 * moss cover most of the floor, so the floor read as a lawn. The bark carries the feet's moss.)
 */
// (forest fix round, Dec 6) moss [0.6, 0.8] on a warped noise (it was [0.58, 0.72] on a plain one): at 508d62b6 the moss
// lay in smooth oval patches with clean edges, and read as flat blue-grey or teal decals. Now it grows in ragged
// tongues, and fallen leaves lie on it (`litterOnMoss`: how much the leaves' own height wins over the moss).
// (area A fix round, judge's fix 5) soil [0.5, 0.7] (it was [0.6, 0.78]) and the hollows take leaves, not soil
// (`hollowLeaves`): at bd358b94 the leaves lay as one even sheet; now they thin out on the open slope, gather in the
// hollows and against the uphill side of each trunk (`dam`, folded into the floor's hollowness, FLOOR_DAM)
export const FLOOR_MIX = Object.freeze({ soil: [0.5, 0.7], moss: [0.6, 0.8], blend: 0.3, litterOnMoss: 0.55, hollowLeaves: 0.45 });
/** The leaves dammed against a trunk's uphill side: from `r` [inner, outer] m off the trunk's axis (plus its radius),
 * within `cone` (cosine) of straight uphill, as `gain` of a full hollow. */
export const FLOOR_DAM = Object.freeze({ r: [0.2, 1.8], cone: 0.2, gain: 0.9 });
/**
 * How rough each layer is at least (forest fix round, Dec 6). The moss scan's own roughness is about 0.5: at a low
 * angle it mirrored the pale fog and the sky, so its patches read as flat blue-grey and teal puddles (F70, F96) and as
 * white flecks against the sun (F72-laurel). Real moss and wet leaf litter are matte.
 */
export const FLOOR_ROUGH = Object.freeze({ litter: 0.8, soil: 0.85, moss: 0.97 });

/**
 * The floor's edge (floor dressing, wave 2 look): `wash` the share of the crown weight over which the dark humus under the
 * leaves comes in (it is at most `washAlpha` thick over the ground), `leafStart` the crown weight where fallen leaves begin,
 * `humus` its brightness against the soil scan.
 */
// (step 1b) leafStart 0.2 -> 0.1, washAlpha 0.78 -> 0.68, humus 0.85 -> 0.7: at step 1 the leaves had gone from F72-laurel's slope and the
// humus read as a pale tan sheet at noon
// (eye round, Dec 7) humus 0.7 -> 0.58: the edge's pale tan sheet in F72-laurel
export const FLOOR_EDGE = Object.freeze({ wash: 0.45, washAlpha: 0.68, leafStart: 0.1, humus: 0.58 });

/**
 * THE FLOOR CHANGES WITH THE GROUND (eye round, Dec 7: at 780d831c it read as "one even, unbroken texture" of leaves).
 * Each node knows how hollow the ground is (`aWet`, from the drawn ground's own heights). In the hollows the floor is
 * damp: darker, the soil showing wet and black, moss creeping in; on the ridges and steep bulges the leaves are thin and
 * the bare soil shows through in long patches; and bare-soil and moss patches of 3-6 m (`patch`) break the sheet.
 * `span` m of hollow is full; `dark` how dark the dampest hollow is; `brightness` [low, high] of the slow light and dark.
 */
export const FLOOR_WET = Object.freeze({ span: 0.35, dark: 0.55, patch: 0.17, brightness: [0.66, 1.18] });

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much the floor at (x, z) is under a crown, 0-1 (the nearest laurel or tree heather trunk within 9 m). Full to
 * 0.75 crown radii, fading out 5 m past the crown's edge (3 m at 508d62b6) (1 m at 5f1f8996: the forest's edge stopped at the drip line,
 * and the leaves a crown drops reach past it). */
export function floorWeight(x, z) {
  // (floor dressing) the fade reaches 7 m past the crown (5 m before): its outer part is now the humus wash, and the
  // leaves themselves start where the old fade had them
  const t = trunkNear({ x, z }, 11.5);
  if (!t) return 0;
  const d = Math.hypot(t.x - x, t.z - z), r = t.crownR || 3;
  return 1 - smooth(0.75 * r, r + 7, d);
}

/** How much fallen leaves dam against a trunk's uphill side at (x, z), 0-FLOOR_DAM.gain; (gx, gz) the ground's slope. */
export function floorDam(x, z, gx, gz) {
  const g = Math.hypot(gx, gz);
  if (g < 0.05) return 0;
  const t = trunkNear({ x, z }, FLOOR_DAM.r[1] + 1.2);
  if (!t) return 0;
  const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) - (t.trunkR || 0.3);
  if (d > FLOOR_DAM.r[1]) return 0;
  const up = (dx * gx + dz * gz) / (Math.hypot(dx, dz) * g || 1);   // 1 straight uphill of the trunk
  return FLOOR_DAM.gain * smooth(FLOOR_DAM.cone, 0.85, up) * (1 - smooth(FLOOR_DAM.r[0], FLOOR_DAM.r[1], d)) * smooth(0.05, 0.25, g);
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
    Object.assign(s.uniforms, { calFloorA: { value: tex?.floorA ?? null }, calFloorN: { value: tex?.floorN ?? null } }, canopyShadeUniforms());
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFloor;\nattribute float aWet;\nvarying float vCalF;\nvarying float vCalWet;\nvarying vec3 vCalW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalF = aFloor;\nvCalWet = aWet;\nvCalW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
${CANOPY_SHADE_GLSL}
uniform highp sampler2DArray calFloorA;
uniform highp sampler2DArray calFloorN;
varying float vCalF;
varying float vCalWet;
varying vec3 vCalW;
vec3 calDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float calH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float calN2(vec2 p) {
  vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(calH2(i), calH2(i + vec2(1, 0)), q.x), mix(calH2(i + vec2(0, 1)), calH2(i + vec2(1, 1)), q.x), q.y);
}
vec4 calFn;
vec3 calW;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 calP = vCalW.xz;
  vec2 uvL = calP / ${f(T.litter)}, uvS = calP / ${f(T.soil)}, uvM = calP / ${f(T.moss)};
  vec4 aL = texture(calFloorA, vec3(uvL, 0.0)), aS = texture(calFloorA, vec3(uvS, 1.0)), aM = texture(calFloorA, vec3(uvM, 2.0));
  // where each layer lies (FLOOR_MIX): soil in small patches through the leaves, moss in patches
  // (eye round) the ground's shape: hollows damp, ridges dry; and big patches (3-6 m) of bare soil and of moss
  float calHol = smoothstep(0.05, 0.8, vCalWet), calRid = smoothstep(-0.1, -0.7, vCalWet);
  float calBig = calN2(calP * ${f(FLOOR_WET.patch)} + 13.0);
  float calSoilK = smoothstep(${f(FLOOR_MIX.soil[0])}, ${f(FLOOR_MIX.soil[1])}, calN2(calP * 0.55 + 4.0) * 0.6 + calN2(calP * 1.9) * 0.4 + 0.45 * calRid + 0.5 * smoothstep(0.62, 0.8, calBig) - ${f(FLOOR_MIX.hollowLeaves)} * calHol);
  // the moss's noise is warped (ragged tongues, not ovals) and has a fine part (its edge breaks up into tufts)
  vec2 calQ = calP * 0.75 + 1.6 * vec2(calN2(calP * 0.6 + 3.1), calN2(calP * 0.6 + 8.7));
  float calMn = calN2(calQ) * 0.5 + calN2(calP * 2.4) * 0.3 + calN2(calP * 7.0) * 0.2;
  float calMossK = smoothstep(${f(FLOOR_MIX.moss[0])}, ${f(FLOOR_MIX.moss[1])}, calMn + 0.25 * calHol + 0.35 * smoothstep(0.7, 0.85, 1.0 - calBig) - 0.15 * calRid);
  // height blend: each layer's weight plus its scanned height, the highest by a margin wins; fallen leaves lie on the
  // moss too (their height counts for more there)
  float wL = (1.0 - calSoilK) * (1.0 - calMossK) + aL.a * (0.35 + ${f(FLOOR_MIX.litterOnMoss)} * calMossK);
  float wS = calSoilK * (1.0 - calMossK) + aS.a * 0.35;
  float wM = calMossK + aM.a * 0.35;
  float wMax = max(wL, max(wS, wM)) - ${f(FLOOR_MIX.blend)};
  vec3 w = max(vec3(wL, wS, wM) - wMax, 0.0); w /= max(w.x + w.y + w.z, 1e-4);
  calW = w;
  vec3 calSo = calDec(aS.rgb);
  calSo = mix(calSo, vec3(dot(calSo, vec3(0.2126, 0.7152, 0.0722))), ${f(FLOOR_LOOK.soilGrey)});
  vec3 calLi = calDec(aL.rgb);
  calLi = mix(calLi, vec3(dot(calLi, vec3(0.2126, 0.7152, 0.0722))), ${f(FLOOR_LOOK.litterGrey)});
  vec3 calCol = calLi * ${v3(FLOOR_LOOK.litter)} * w.x + calSo * ${v3(FLOOR_LOOK.soil)} * w.y + calDec(aM.rgb) * ${v3(FLOOR_LOOK.moss)} * w.z;
  // light and dark over the floor: damp hollows over metres, and drifts of older (greyer) and newer (redder) leaves
  calCol *= ${f(FLOOR_WET.brightness[0])} + ${f(FLOOR_WET.brightness[1] - FLOOR_WET.brightness[0])} * calN2(calP * 0.3 + 7.0);
  // the damp hollows: darker, and the soil there wet and nearly black
  calCol *= mix(1.0, ${f(FLOOR_WET.dark)}, calHol * (0.6 + 0.4 * w.y));
  float calAge = calN2(calP * 0.9 + 2.0);
  calCol *= mix(vec3(1.0), mix(vec3(0.86, 0.9, 0.96), vec3(1.12, 0.96, 0.82), calAge), w.x);
  calCol *= 0.86 + 0.28 * calN2(calP * 2.6 + 1.0);
  diffuseColor.rgb = calCol;
  // (eye round, frame cost) a layer's relief is read only where it shows
  calFn = vec4(0.0);
  if (w.x > 0.02) calFn += texture(calFloorN, vec3(uvL, 0.0)) * w.x;
  if (w.y > 0.02) calFn += texture(calFloorN, vec3(uvS, 1.0)) * w.y;
  if (w.z > 0.02) calFn += texture(calFloorN, vec3(uvM, 2.0)) * w.z;
  calFn /= max(w.x * step(0.02, w.x) + w.y * step(0.02, w.y) + w.z * step(0.02, w.z), 1e-3);
  // the edge: where the canopy ends (and at the window's rim) the leaves thin out one by one: the litter's own height
  // decides which leaves still lie there, so the edge is scattered leaves on the grass, not a cut line (forest fix
  // round, Dec 6: at 508d62b6 F72-laurel showed a hard edge from the brown floor into the green slope)
  // (step 3: less of the large noise, which tore the edge into big camouflage blots at 5168507f; the leaves thin out
  // over the whole fade, about 5 m)
  // (floor dressing, wave 2 look) THE EDGE BLENDS INTO THE GROUND. At 70515a8c F72-laurel showed the leaf floor ending
  // in a ragged brown edge on the smooth pale green slope. Now the floor reaches further (FLOOR_EDGE.wash: a dark damp
  // humus, soil and broken leaf, laid thinly over the grass, thickest under the crowns), and the fallen leaves only
  // start inside it (FLOOR_EDGE.leafStart), thinning out leaf by leaf over that darker ground, not over the bright grass.
  float calWn = calN2(calP * 0.35 + 5.0) - 0.5;
  float calWash = smoothstep(0.0, ${f(FLOOR_EDGE.wash)}, vCalF + 0.18 * calWn) * ${f(FLOOR_EDGE.washAlpha)};
  float calE = vCalF - ${f(FLOOR_EDGE.leafStart)} + 0.12 * (calN2(calP * 0.9) - 0.5) + 0.1 * (calN2(calP * 3.1) - 0.5);
  // near the lens each leaf is cut on its own; further off (where a pixel holds many leaves and the cut would only
  // trace the noise as a torn edge, as at 527e6724) the layer fades out softly over the same band
  float calCut = smoothstep(-0.1, 0.06, aL.a - 0.95 + 1.05 * calE);
  float calLeafA = smoothstep(0.0, 0.12, calE) * mix(calCut, smoothstep(0.05, 0.85, calE), smoothstep(6.0, 18.0, length(vViewPosition)));
  // the humus: the soil scan, darker, flecked with the leaf scan's colour
  vec3 calHu = mix(calSo * ${v3(FLOOR_LOOK.soil)}, calLi * ${v3(FLOOR_LOOK.litter)}, 0.35 + 0.3 * aL.a) * ${f(FLOOR_EDGE.humus)};
  diffuseColor.rgb = mix(calHu, diffuseColor.rgb, calLeafA);
  diffuseColor.a = max(calLeafA, calWash);
  calW = mix(vec3(0.0, 1.0, 0.0), calW, calLeafA);
}`)
      // (build-out round 3 fix round, the blind judge's fix 3) the roof's shade, the sun flecks and the dark feet
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${canopyShadeApply('vCalW')}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = max(calFn.b, ${f(FLOOR_ROUGH.litter)} * calW.x + ${f(FLOOR_ROUGH.soil)} * calW.y + ${f(FLOOR_ROUGH.moss)} * calW.z);`)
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
  m.customProgramCacheKey = () => 'cal-cloudline-floor-11';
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
  const pos = new Float32Array(N * N * 3), nrm = new Float32Array(N * N * 3), w = new Float32Array(N * N), wet = new Float32Array(N * N);
  const idx = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    // the ground's own diagonals (terrain.js _chunkGeo): (a, b, d) and (b, c, d), a = (x0, z0), b = (x0, z1), c = (x1, z1), d = (x1, z0)
    const a = j * N + i, b = (j + 1) * N + i, c = (j + 1) * N + i + 1, d = j * N + i + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nrm, 3), wa = new THREE.BufferAttribute(w, 1), we = new THREE.BufferAttribute(wet, 1);
  g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('aFloor', wa); g.setAttribute('aWet', we);
  g.setIndex(idx);
  const mat = floorMaterial(tex);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'cloudline-floor';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = -1;   // before the other blended things (the lamps' halos, the fog cards)
  // a layer 1.5 cm over the ground: a ray (the frame subject check, any pick) meets the ground itself, not this (eye
  // round, Dec 6: rays grazing the slope to a trunk's foot stopped on it)
  mesh.raycast = () => {};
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
      // (eye round) how hollow the ground is here: the mean of the ground two nodes round, less its own height (-1 a
      // ridge, +1 a hollow; FLOOR_WET.span m of hollow is full)
      const lap = (node(i0 + i + 2, j0 + j) + node(i0 + i - 2, j0 + j) + node(i0 + i, j0 + j + 2) + node(i0 + i, j0 + j - 2)) / 4 - y;
      wet[k] = Math.max(-1, Math.min(1, lap / FLOOR_WET.span + floorDam(X, Z, hx / (2 * step), hz / (2 * step))));
      any += w[k] > 0 ? 1 : 0;
    }
    pa.needsUpdate = true; na.needsUpdate = true; wa.needsUpdate = true; we.needsUpdate = true;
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

/**
 * (M4 area A look, F69/F71) THE FAR FLOOR: THE SHADE UNDER THE WHOLE CANOPY. Past the near floor's window the ground
 * under the forest was the slope's bright grass tint, so from below (F69), from above (F71, F72-look) and in flight the
 * gaps between crowns showed a sunlit lawn and the forest read as trees stood on a park. Under a closed laurel canopy
 * the floor is deep shade: dark humus and moss. This layer lies over the whole forest band on the terrain's own grid,
 * its opacity the floor's crown weight (`floorWeight`) times FAR_FLOOR.alpha, a dark damp colour broken by a slow noise,
 * and fades in from `fade` m (where the near floor's window ends) so the two never double. Blended, no depth write, a
 * little lifted with a polygon offset. One draw, built once (static).
 *
 * (cloudline fix round, judge's fix 2) IT LIES ON THE GROUND. At e4b03d44 it was built on every 2nd node of the grid
 * with a 0.22 m lift, so over a barranco's lip or a cliff's foot it cut across the drawn ground: a Node model found it
 * floating 8.5 m at (142, -157) and buried 6 m at (64, -328). Now each 2x2 cell of the grid is drawn coarse (2
 * triangles, the ground's own diagonal) only where all five of its inner nodes lie within `tol` of the coarse cell;
 * any other cell is drawn on every node with the ground's own diagonals (8 triangles), so it is the drawn ground. The
 * coarse diagonal runs the same way as the fine ones, so the five inner nodes are where the error is largest. A coarse
 * cell beside a fine one takes the shared edge's middle node too (no crack). The lift is `lift` m.
 */
export const FAR_FLOOR = Object.freeze({ tol: 0.2, lift: 0.12, alpha: 0.86, fade: [30, 44], colour: [0.03, 0.036, 0.02], moss: [0.035, 0.05, 0.022] });

/**
 * The far floor's geometry (Node-safe): positions, normals, crown weights and the index, on the terrain grid `hg`
 * ({ n, step, half, H }) or, without one, on a 1.94 m grid read from `getHeight`.
 */
export function farFloorGeometry(ctx, { box = null } = {}) {
  const T = ctx.terrain;
  const hg = T?._hg || null;
  const s1 = hg ? hg.step : 1.94;
  const half = hg ? hg.half : 0;
  const B = box || { x0: -100, x1: 330, z0: -370, z1: -125 };
  const hAt = (ix, iz) => (hg && ix >= 0 && iz >= 0 && ix < hg.n && iz < hg.n ? hg.H[iz * hg.n + ix]
    : (T?.getHeight ? T.getHeight(ix * s1 - half, iz * s1 - half) : 0));
  // the fine nodes, snapped so the coarse cells (2 x 2) start on an even node
  const I0 = Math.floor((B.x0 + half) / s1 / 2) * 2, I1 = Math.ceil((B.x1 + half) / s1 / 2) * 2;
  const J0 = Math.floor((B.z0 + half) / s1 / 2) * 2, J1 = Math.ceil((B.z1 + half) / s1 / 2) * 2;
  const NX = I1 - I0 + 1, NZ = J1 - J0 + 1, CX = (NX - 1) / 2, CZ = (NZ - 1) / 2;
  const Hn = new Float32Array(NX * NZ), Wn = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i;
    Hn[k] = hAt(I0 + i, J0 + j);
    Wn[k] = floorWeight((I0 + i) * s1 - half, (J0 + j) * s1 - half);
  }
  const at = (i, j) => Hn[j * NX + i];
  const tol = FAR_FLOOR.tol;
  // edges: hE along x (cell row j, columns i..i+2), vE along z; `true` = its middle node is drawn
  const hE = new Uint8Array(CX * (CZ + 1)), vE = new Uint8Array((CX + 1) * CZ);
  for (let j = 0; j <= CZ; j++) for (let i = 0; i < CX; i++) {
    const x = 2 * i, z = 2 * j;
    hE[j * CX + i] = Math.abs(at(x + 1, z) - 0.5 * (at(x, z) + at(x + 2, z))) > tol ? 1 : 0;
  }
  for (let j = 0; j < CZ; j++) for (let i = 0; i <= CX; i++) {
    const x = 2 * i, z = 2 * j;
    vE[j * (CX + 1) + i] = Math.abs(at(x, z + 1) - 0.5 * (at(x, z) + at(x, z + 2))) > tol ? 1 : 0;
  }
  // cells: kept where any of its nine nodes is under a crown; fine where an edge's middle or the centre is off
  const keep = new Uint8Array(CX * CZ), fine = new Uint8Array(CX * CZ);
  for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) {
    const x = 2 * i, z = 2 * j;
    let any = 0;
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) any += Wn[(z + b) * NX + x + a] > 0 ? 1 : 0;
    if (!any) continue;
    keep[j * CX + i] = 1;
    // the centre lies on the coarse diagonal (b-d)
    const centre = Math.abs(at(x + 1, z + 1) - 0.5 * (at(x, z + 2) + at(x + 2, z))) > tol;
    if (centre || hE[j * CX + i] || hE[(j + 1) * CX + i] || vE[j * (CX + 1) + i] || vE[j * (CX + 1) + i + 1]) fine[j * CX + i] = 1;
  }
  // a fine cell's four edges carry their middle node, so a coarse neighbour takes it too
  for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) if (fine[j * CX + i]) {
    hE[j * CX + i] = hE[(j + 1) * CX + i] = 1; vE[j * (CX + 1) + i] = vE[j * (CX + 1) + i + 1] = 1;
  }
  // vertices: only the nodes used
  const vid = new Int32Array(NX * NZ).fill(-1);
  const pos = [], nrm = [], w = [];
  const v = (i, j) => {
    const k = j * NX + i;
    if (vid[k] >= 0) return vid[k];
    const X = (I0 + i) * s1 - half, Z = (J0 + j) * s1 - half, y = Hn[k];
    const hx = hAt(I0 + i + 1, J0 + j) - hAt(I0 + i - 1, J0 + j), hz = hAt(I0 + i, J0 + j + 1) - hAt(I0 + i, J0 + j - 1);
    const l = Math.hypot(hx, 2 * s1, hz);
    vid[k] = w.length;
    pos.push(X, y + FAR_FLOOR.lift, Z); nrm.push(-hx / l, (2 * s1) / l, -hz / l); w.push(Wn[k]);
    return vid[k];
  };
  const idx = [];
  // the ground's own diagonals (terrain.js _chunkGeo): (a, b, d) and (b, c, d), a = (x0, z0), b = (x0, z1), c = (x1, z1), d = (x1, z0)
  const quad = (x, z, s) => { const a = v(x, z), b = v(x, z + s), c = v(x + s, z + s), d = v(x + s, z); idx.push(a, b, d, b, c, d); };
  let fineCells = 0;
  for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) {
    if (!keep[j * CX + i]) continue;
    const x = 2 * i, z = 2 * j;
    if (fine[j * CX + i]) { fineCells++; quad(x, z, 1); quad(x + 1, z, 1); quad(x, z + 1, 1); quad(x + 1, z + 1, 1); continue; }
    const mN = hE[j * CX + i], mS = hE[(j + 1) * CX + i], mW = vE[j * (CX + 1) + i], mE = vE[j * (CX + 1) + i + 1];
    const a = v(x, z), b = v(x, z + 2), c = v(x + 2, z + 2), d = v(x + 2, z);
    // triangle (a, b, d): edges a-d (row z, mN) and a-b (column x, mW) may carry a middle node
    if (mN && mW) { const p = v(x + 1, z), q = v(x, z + 1); idx.push(a, q, p, q, b, d, q, d, p); }
    else if (mN) { const p = v(x + 1, z); idx.push(a, b, p, p, b, d); }
    else if (mW) { const q = v(x, z + 1); idx.push(a, q, d, q, b, d); }
    else idx.push(a, b, d);
    // triangle (b, c, d): edges b-c (row z + 2, mS) and c-d (column x + 2, mE)
    if (mS && mE) { const p = v(x + 1, z + 2), q = v(x + 2, z + 1); idx.push(b, p, d, p, q, d, p, c, q); }
    else if (mS) { const p = v(x + 1, z + 2); idx.push(b, p, d, p, c, d); }
    else if (mE) { const q = v(x + 2, z + 1); idx.push(b, c, q, b, q, d); }
    else idx.push(b, c, d);
  }
  return { position: new Float32Array(pos), normal: new Float32Array(nrm), weight: new Float32Array(w), index: idx,
    triangles: idx.length / 3, fineCells, cells: keep.reduce((n, k) => n + k, 0) };
}

export function buildFarFloor(ctx, opts = {}) {
  const G = farFloorGeometry(ctx, opts);
  const pos = G.position, nrm = G.normal, w = G.weight, idx = G.index;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aFloor', new THREE.BufferAttribute(w, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.name = 'cloudline-far-floor';
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, canopyShadeUniforms());
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFloor;\nvarying float vCalF;\nvarying vec3 vCalW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCalF = aFloor;\nvCalW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
${CANOPY_SHADE_GLSL}
varying float vCalF;
varying vec3 vCalW;
float calH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float calN2(vec2 p) {
  vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(calH2(i), calH2(i + vec2(1, 0)), q.x), mix(calH2(i + vec2(0, 1)), calH2(i + vec2(1, 1)), q.x), q.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float calN = calN2(vCalW.xz * 0.13) * 0.6 + calN2(vCalW.xz * 0.5 + 3.0) * 0.4;
  diffuseColor.rgb = mix(${v3(FAR_FLOOR.colour)}, ${v3(FAR_FLOOR.moss)}, smoothstep(0.45, 0.75, calN)) * (0.8 + 0.4 * calN2(vCalW.xz * 0.04 + 9.0));
  float calFade = smoothstep(${f(FAR_FLOOR.fade[0])}, ${f(FAR_FLOOR.fade[1])}, length(vViewPosition));
  diffuseColor.a = smoothstep(0.05, 0.6, vCalF + 0.2 * (calN - 0.5)) * ${f(FAR_FLOOR.alpha)} * calFade;
  if (diffuseColor.a < 0.004) discard;
}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${canopyShadeApply('vCalW')}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-far-floor-2';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'cloudline-far-floor';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = -2;
  mesh.raycast = () => {};
  return { mesh, material: m, triangles: idx.length / 3, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
