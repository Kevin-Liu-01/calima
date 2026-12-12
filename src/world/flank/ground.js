/**
 * THE BENCH UNDER THE WEST WALL (Milestone 4 wave 2 look, area D). The island's ground draws the Flank with its shared
 * layers; seen from the bench (F82, F83) they read as smooth brown with swirls like wood grain. This lays the bench's own
 * ground over it, in front of the wall only: dark volcanic grit with stones in it (the scanned "grit"), and scree (the
 * scanned "scree", loose broken rock) heaped along the wall's foot and fanning out below each end.
 *
 *   buildBenchGround(ctx, tex)  ->  { mesh, material, stats, dispose() }
 *
 * The layer is a window of the terrain's own grid (the same nodes, heights and diagonals as the drawn ground, so it
 * lies exactly on it), BENCH.x by BENCH.z, 1.5 cm up, blended over the ground (no depth write) with a ragged, soft edge
 * so it never ends on a line. One draw. Nothing is emissive.
 */
import * as THREE from 'three';
import { GROUND_SCANS, GROUND_LIGHT_GLSL } from './materials.js';
import { WALL, WALL_Z0, WALL_Z1, FOOT_Y, TOP_Y, END_M } from '../sites/pinned-layout.js';
import { GULLIES } from '../blockout/wall-rock.js';

/** The window (engine m): from the sea side of the bench to just under the wall's top. */
export const BENCH = Object.freeze({ x: [-345, -205], z: [-205, -25], lift: 0.015, edge: 14 });
/**
 * THE SLOPE OVER THE WALL (eye round at 21066b1c: "the mountain behind still shows wood-grain swirls"). The same kind of
 * window laid on the slope behind and above the wall's top, as far up as F82 and F83 see it closely: broken ash and
 * cinder with stony patches, no streaks along the slope.
 */
export const SLOPE = Object.freeze({ x: [-232, -60], z: [-260, 30], lift: 0.03, edge: 24 });
/**
 * The look: each layer's colour multiplier (linear) and how much of its hue is kept, the scree's band along the foot
 * (m out from the face) and the dust at the foot.
 */
// (eye round 1, 139aa98b: the grit's own brown read as red clay in the low sun; basalt grit is a dark grey-brown, so
// half its colour is taken out and it is cooled a little)
// (eye round at 21066b1c: "a bare flat red plane". Greyer (sat 0.22), with broad pale ash drifts and dark cinder patches
// over tens of metres, and a scree fan below each gully.)
// (M4 build-out round 2, the director's row 12: "darken the bench's ground to basalt sand". At 5a17dbd0 its pale ash
// drifts, 0.3 linear over most of the dips, made the bench a pale pink-brown in the golden light, the same hue as the
// wall. Now the grit is darker and the drifts are grey ash a little paler than the sand, not a pale crust)
export const BENCH_LOOK = Object.freeze({ grit: [0.32, 0.335, 0.38], scree: [0.72, 0.73, 0.78], sat: 0.1, screeOut: [3, 11], relief: 1.0, rough: 0.9, ash: [0.11, 0.108, 0.106], cinder: [0.03, 0.028, 0.027], ashShare: 0.45, dipShare: 0.5,
  // the slope over the wall keeps its pale ash and the grit it had (the wall's dark top reads against it: CAP_VARNISH)
  slope: Object.freeze({ grit: [0.55, 0.58, 0.66], ash: [0.3, 0.28, 0.25], cinder: [0.035, 0.032, 0.03] }) });
/**
 * THE BENCH'S SWELLS AND DIPS (fix round after the wave 8 check at 2861b9b0: "a flat red plain"). The island's ground
 * under the bench is smooth over tens of metres, so the low sun lit it all alike. The layer now draws the light of a
 * rolling surface over it: swells and dips 2-12 m across and up to `amp` m deep (a height made of three noises; its slope
 * tilts the drawn normal, so at 12 deg of sun the faces toward the sun light up and the far sides fall into shade).
 * Pale ash lies in the dips and dark wind-cleaned grit on the crests. Only the light moves: the ground she walks on is
 * the island's own, unchanged. `far`: the swells fade out by this distance from the lens (m).
 */
// (at 2cdd9456, amp 1.1, the swells did not show: the probe found the sun gives over 60 % of the light on only 0.2 % of the
// bench, so tilting the surface toward the sun changed little. The sky's light is brightest toward the low sun, so the
// sky's share now follows the swells too: a face turned toward the sun takes more of it, a face turned away less, by
// `skyTurn` per unit of turn, kept between skyClamp.)
export const SWELLS = Object.freeze({ amp: 1.7, scales: [0.09, 0.27, 0.8], weights: [0.6, 0.3, 0.1], far: 260, skyTurn: 4.0, skyClamp: [0.5, 1.5] });

/** The bench's macro variation (fix round, fix 7): its value from value[0] to value[1] over 50-150 m, and rust-ochre stretches. */
export const BENCH_MACRO = Object.freeze({ value: Object.freeze([0.78, 1.22]), rust: Object.freeze([1.45, 1.08, 0.78]), rustShare: 0.6 });
/**
 * THE WET FOOT (a window with `wetY`: the Boilers' rise). Under `wetY` m (ragged by `rag` m) the ground is wet: `dark` of its
 * colour, roughness `rough`; the scree at the foot is dark basalt shingle (`shingle` of the pale scan's colour).
 */
export const WET_GROUND = Object.freeze({ dark: 0.45, rough: 0.28, rag: 0.7, shingle: 0.6 });
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const f = (v) => Number(v).toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;

/** The face's foot x at z (the wall's plain face at its foot), or null off the wall. */
function footX(z) {
  if (z < WALL[0].z || z > WALL[WALL.length - 1].z) return null;
  const t = (z - WALL[0].z) / (WALL[1].z - WALL[0].z), i = Math.min(WALL.length - 2, Math.floor(t)), u = t - i;
  return WALL[i].x0 * (1 - u) + WALL[i + 1].x0 * u;
}

/**
 * How much scree lies at (x, z), 0-1: a band along the wall's foot (full within screeOut[0] m of the face, none past
 * screeOut[1]), wider and longer at the ends, where the wall crumbles.
 */
export function screeWeight(x, z) {
  const zc = Math.max(WALL_Z0, Math.min(WALL_Z1, z));
  const fx = footX(zc);
  if (fx == null) return 0;
  const endK = 1 - smooth(0, END_M, Math.min(zc - WALL_Z0, WALL_Z1 - zc));
  const off = Math.abs(z - zc);
  const out = fx - x;   // m out from the face (west)
  const reach = BENCH_LOOK.screeOut[1] * (1 + 0.8 * endK);
  let w = (1 - smooth(BENCH_LOOK.screeOut[0], reach, out)) * (1 - smooth(4, 16, off)) * (out > -3 ? 1 : 0);
  // a fan of scree below each rain gully (the gully brings the rock down): a half-cone 10-20 m out
  for (const g of GULLIES) {
    const len = 10 + 10 * ((Math.sin(g.z * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const r = Math.hypot(out / len, (z - g.z) / (0.35 * len + g.half));
    if (out > -3 && r < 1) w = Math.max(w, 1 - smooth(0.55, 1, r));
  }
  return w;
}

function benchMaterial(tex, slope = false, shade = false, wetY = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.name = 'flank-bench';
  const T = GROUND_SCANS.tile;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { fgA: { value: tex.groundA }, fgN: { value: tex.groundN } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aBench;\nvarying vec2 vFgK;\nvarying vec3 vFgW;${shade ? '\nattribute float aShade;\nvarying float vFgShade;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFgK = aBench;\nvFgW = (modelMatrix * vec4(transformed, 1.0)).xyz;${shade ? '\nvFgShade = aShade;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray fgA;
uniform highp sampler2DArray fgN;
varying vec2 vFgK;
varying vec3 vFgW;
${shade ? 'varying float vFgShade;' : ''}
vec3 fgDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float fgH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fgNz(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(fgH(i), fgH(i + vec2(1, 0)), q.x), mix(fgH(i + vec2(0, 1)), fgH(i + vec2(1, 1)), q.x), q.y); }
vec4 fgNc;
float fgS;
vec2 fgG;
vec3 fgNflat;
vec3 fgNswell;
float fgWet = 0.0;
// the swells' height at p (0-1) and its slope (per m)
float fgHt2(vec2 p) { return fgNz(p * ${f(SWELLS.scales[0])} + 3.0) * ${f(SWELLS.weights[0])} + fgNz(p * ${f(SWELLS.scales[1])} + 7.0) * ${f(SWELLS.weights[1])}; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = vFgW.xz;
  // (frame cost at f959f554: the swells' slope by four more samples of the height cost about 1 ms in F82; now the two big
  // swells' slope is read from the screen's own derivatives, and the smallest swell only colours)
  float h2 = fgHt2(p);
  float hb = h2 + fgNz(p * ${f(SWELLS.scales[2])} + 1.0) * ${f(SWELLS.weights[2])};
  {
    vec2 dpx = dFdx(p), dpy = dFdy(p);
    float dhx = dFdx(h2), dhy = dFdy(h2), det = dpx.x * dpy.y - dpx.y * dpy.x;
    fgG = abs(det) > 1e-8 ? vec2(dhx * dpy.y - dhy * dpx.y, dpx.x * dhy - dpy.x * dhx) / det * ${f(SWELLS.amp)} : vec2(0.0);
    fgG = clamp(fgG, vec2(-0.6), vec2(0.6));
  }
  // two copies of each scan at sizes that do not line up, so no repeat reads from the bench
  vec4 g1 = texture(fgA, vec3(p / ${f(T.grit * (slope ? 3 : 1))}, 0.0)), g2 = texture(fgA, vec3(p / ${f(T.grit * 2.7 * (slope ? 3 : 1))} + 0.31, 0.0));
  vec4 s1 = texture(fgA, vec3(p / ${f(T.scree * (slope ? 3 : 1))}, 1.0)), s2 = texture(fgA, vec3(p / ${f(T.scree * 2.3 * (slope ? 3 : 1))} + 0.57, 1.0));
  vec4 gA = mix(g1, g2, 0.45), sA = mix(s1, s2, 0.4);
  // scree: along the foot (aBench.y), ragged at its edge, the stones' own height deciding which lie on top
  float n = fgNz(p * 0.21) * 0.6 + fgNz(p * 0.9) * 0.4;
  float sk = smoothstep(0.35, 0.65, vFgK.y * 1.1 + (n - 0.5) * 0.7 + (sA.a - gA.a) * 0.45);
  fgS = sk;
  vec3 c = mix(fgDec(gA.rgb) * ${v3(slope ? BENCH_LOOK.slope.grit : BENCH_LOOK.grit)}, fgDec(sA.rgb) * ${v3(BENCH_LOOK.scree)}, sk);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, ${f(BENCH_LOOK.sat)});
  // light and dark over metres: damp and dry patches, finer drifts of paler dust
  c *= 0.8 + 0.4 * fgNz(p * 0.06 + 5.0);
  ${!slope && !shade ? `// (M4 build-out 2 fix round, the blind judge's fix 7: "still an empty violet plain"): macro variation over 50-150 m,
  // lighter and darker ground and broad stretches of rust-ochre oxidised cinder, so the bench is not one value from F85
  c *= ${f(BENCH_MACRO.value[0])} + ${f(BENCH_MACRO.value[1] - BENCH_MACRO.value[0])} * fgNz(p * 0.011 + 31.0);
  c = mix(c, c * ${v3(BENCH_MACRO.rust)}, smoothstep(0.5, 0.78, fgNz(p * 0.014 + 23.0) * 0.8 + fgNz(p * 0.07 + 3.0) * 0.2) * ${f(BENCH_MACRO.rustShare)});` : ''}
  c = mix(c, c * vec3(1.12, 1.06, 0.98) + 0.02, smoothstep(0.62, 0.8, fgNz(p * 0.35 + 9.0)) * (1.0 - sk) * 0.6);
  // broad drifts of pale ash and patches of dark cinder (tens of metres), broken at their edges by the scan's own height
  float ashK = smoothstep(0.56, 0.74, fgNz(p * 0.022 + 2.0) * 0.75 + fgNz(p * 0.09) * 0.25 + (gA.a - 0.5) * 0.2) * (1.0 - sk);
  float cinK = smoothstep(0.6, 0.78, fgNz(p * 0.03 + 17.0) * 0.7 + fgNz(p * 0.13 + 3.0) * 0.3 - (gA.a - 0.5) * 0.2) * (1.0 - ashK);
  c = mix(c, ${v3(slope ? BENCH_LOOK.slope.ash : BENCH_LOOK.ash)} * (0.8 + 0.4 * gA.a), ashK * ${slope ? '0.75' : f(BENCH_LOOK.ashShare)});
  c = mix(c, ${v3(slope ? BENCH_LOOK.slope.cinder : BENCH_LOOK.cinder)} * (0.7 + 0.6 * gA.a), cinK * 0.7);
  // the swells: pale fine ash settled in the dips, the crests' grit swept dark by the wind
  float dip = smoothstep(0.46, 0.3, hb + (gA.a - 0.5) * 0.12), crest = smoothstep(0.58, 0.74, hb);
  c = mix(c, ${v3(slope ? BENCH_LOOK.slope.ash : BENCH_LOOK.ash)} * (0.85 + 0.3 * gA.a), dip * (1.0 - sk) * ${slope ? '0.7' : f(BENCH_LOOK.dipShare)});
  c *= 1.0 - 0.35 * crest * (1.0 - sk);
  ${shade ? '// under the rock (a cave\'s floor, the foot of an overhang): wet and dark\n  c *= mix(1.0, 0.45, smoothstep(0.05, 0.4, vFgShade)) * (1.0 - 0.9 * smoothstep(0.35, 1.0, vFgShade));' : ''}
  ${wetY != null ? `// (M4 build-out 2 fix round, the blind judge's fix 6 on F84: "a uniform grey gravel apron skirts the headland and hides
  // the wet band"; fix 4: "a ruler-straight shoreline"). The shingle at the foot is dark basalt, not pale grey, and
  // everything the swell reaches is wet: darker and glossy, its top ragged, so the wet band runs on from the rock's foot
  // down over the shingle and the sand to the water
  c *= mix(1.0, ${f(WET_GROUND.shingle)}, sk);
  float wetTop = ${f(wetY)} + ${f(WET_GROUND.rag)} * (fgNz(p * 0.31 + 4.0) - 0.5) + ${f(WET_GROUND.rag * 0.45)} * (fgNz(p * 1.7) - 0.5);
  fgWet = 1.0 - smoothstep(wetTop - 0.2, wetTop + 0.2, vFgW.y);
  c *= mix(1.0, ${f(WET_GROUND.dark)}, fgWet);` : ''}
  diffuseColor.rgb = c;
  fgNc = mix(texture(fgN, vec3(p / ${f(T.grit)}, 0.0)), texture(fgN, vec3(p / ${f(T.scree)}, 1.0)), sk);
  // the edge of the window: ragged and soft
  float e = vFgK.x + 0.25 * (fgNz(p * 0.12) - 0.5) + 0.12 * (fgNz(p * 0.7) - 0.5);
  diffuseColor.a = smoothstep(0.0, 0.35, e);
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = max(fgNc.b, ${f(BENCH_LOOK.rough)});${wetY != null ? `\nroughnessFactor = mix(roughnessFactor, ${f(WET_GROUND.rough)}, fgWet);` : ''}`)
      // (the rose shade tint of the rock is NOT on the ground: at d42aaf31 the sky lights most of the bench, so the tint
      // turned the whole bench pink; the ground takes its own gentler one, GROUND_LIGHT_GLSL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${GROUND_LIGHT_GLSL}
${shade ? 'reflectedLight.indirectDiffuse *= 1.0 - 0.9 * vFgShade;\n// (and the sun: under the rock the roof keeps it off, shadow map or not; at 17b6f251 mouth-2\'s floor read sunlit)\nreflectedLight.directDiffuse *= 1.0 - 0.85 * vFgShade;\nreflectedLight.directSpecular *= 1.0 - 0.85 * vFgShade;' : ''}
#if NUM_DIR_LIGHTS > 0
{
  // the sky's light follows the swells: brighter on faces turned toward the sun's side of the sky
  vec3 sd = directionalLights[0].direction;
  float turn = dot(fgNswell, sd) - dot(fgNflat, sd);
  reflectedLight.indirectDiffuse *= clamp(1.0 + ${f(SWELLS.skyTurn)} * turn, ${f(SWELLS.skyClamp[0])}, ${f(SWELLS.skyClamp[1])});
}
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 t = (fgNc.rg * 2.0 - 1.0) * ${f(BENCH_LOOK.relief)} * smoothstep(90.0, 10.0, length(vViewPosition));
  vec3 nv = normal;
  fgNflat = nv;
  vec3 tx = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), tz = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  tx = normalize(tx - nv * dot(tx, nv)); tz = normalize(tz - nv * dot(tz, nv));
  // the swells tilt the surface first (their slope, fading out far from the lens)
  vec2 sg = fgG * smoothstep(${f(SWELLS.far)}, ${f(SWELLS.far * 0.3)}, length(vViewPosition));
  nv = normalize(nv - tx * sg.x - tz * sg.y);
  fgNswell = nv;
  tx = normalize(tx - nv * dot(tx, nv)); tz = normalize(tz - nv * dot(tz, nv));
  normal = normalize(tx * t.x + tz * t.y + nv * sqrt(max(0.0, 1.0 - dot(t, t))));
}`);
  };
  m.customProgramCacheKey = () => (shade ? `cal-flank-rise-5${wetY != null ? '-wet' : ''}` : slope ? 'cal-flank-slope-6' : 'cal-flank-bench-12');
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain with `_hg` { n, step, half, H } or `getHeight`)
 * @param {{ groundA: THREE.Texture, groundN: THREE.Texture }} tex
 * @param {{ slope?: boolean, win?: { name: string, x: number[], z: number[], lift: number, edge: number,
 *   up: (x: number, z: number, y: number) => number, scree: (x: number, z: number, y: number) => number,
 *   shade?: (x: number, z: number, y: number) => number } | null }} [opts]
 *   win: a window of the ground's own (the Boilers' rise: ./boilers.js) with its own reach (`up`), scree and, if given,
 *   `shade` (0-1: under rock, wet and dark; a program of its own). The bench and the slope are unchanged.
 */
export function buildBenchGround(ctx, tex, { slope = false, win = null } = {}) {
  const W = win || (slope ? SLOPE : BENCH);
  const T = ctx.terrain, hg = T?._hg || null;
  const step = hg ? hg.step : 1.94, half = hg ? hg.half : 0;
  const node = (ix, iz) => (hg && ix >= 0 && iz >= 0 && ix < hg.n && iz < hg.n ? hg.H[iz * hg.n + ix] : (T?.getHeight ? T.getHeight(ix * step - half, iz * step - half) : 0));
  const i0 = Math.floor((W.x[0] + half) / step), i1 = Math.ceil((W.x[1] + half) / step);
  const j0 = Math.floor((W.z[0] + half) / step), j1 = Math.ceil((W.z[1] + half) / step);
  const NX = i1 - i0 + 1, NZ = j1 - j0 + 1;
  const pos = new Float32Array(NX * NZ * 3), nrm = new Float32Array(NX * NZ * 3), k = new Float32Array(NX * NZ * 2);
  const sh = win?.shade ? new Float32Array(NX * NZ) : null;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = j * NX + i, X = (i0 + i) * step - half, Z = (j0 + j) * step - half, y = node(i0 + i, j0 + j);
    // (under rock the window stands a little higher, so the island's own finer ground never shows through it on a cave's steep floor)
    const sv = win?.shade ? win.shade(X, Z, y) : 0;
    pos[q * 3] = X; pos[q * 3 + 1] = y + W.lift + 0.25 * sv; pos[q * 3 + 2] = Z;
    const hx = node(i0 + i + 1, j0 + j) - node(i0 + i - 1, j0 + j), hz = node(i0 + i, j0 + j + 1) - node(i0 + i, j0 + j - 1);
    const l = Math.hypot(hx, 2 * step, hz);
    nrm[q * 3] = -hx / l; nrm[q * 3 + 1] = (2 * step) / l; nrm[q * 3 + 2] = -hz / l;
    // the window's edge (none on the wall's own face: the layer stops where the ground climbs past the wall's foot)
    const rim = Math.min(X - W.x[0], W.x[1] - X, Z - W.z[0], W.z[1] - Z) / W.edge;
    // the bench: up to the wall's foot; the slope: from over the wall's top (2 m under it, so no seam shows at its back)
    const up = win ? win.up(X, Z, y) : slope ? smooth(TOP_Y - 2, TOP_Y + 3, y) : 1 - smooth(FOOT_Y + 1, FOOT_Y + 6, y);
    k[q * 2] = Math.max(0, Math.min(1, rim)) * up;
    k[q * 2 + 1] = win ? win.scree(X, Z, y) : slope ? 0 : screeWeight(X, Z);
    if (sh) sh[q] = sv;
  }
  const idx = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = (j + 1) * NX + i, c = (j + 1) * NX + i + 1, d = j * NX + i + 1;
    if (k[a * 2] + k[b * 2] + k[c * 2] + k[d * 2] <= 0) continue;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aBench', new THREE.BufferAttribute(k, 2));
  if (sh) g.setAttribute('aShade', new THREE.BufferAttribute(sh, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = benchMaterial(tex, slope, !!sh, win?.wetY ?? null);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = win ? win.name : slope ? 'flank-slope' : 'flank-bench';
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = -1;
  mesh.raycast = () => {};
  const bytes = pos.byteLength + nrm.byteLength + k.byteLength + (sh ? sh.byteLength : 0) + idx.length * 4;
  return { mesh, material: mat, stats: { vertices: NX * NZ, triangles: idx.length / 3, bytes }, dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}
