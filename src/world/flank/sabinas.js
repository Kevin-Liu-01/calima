/**
 * THE SABINAS: WIND-BENT JUNIPERS ON THE BENCH (Milestone 4 wave 2 look, area D: DF4). The trade wind blows from the
 * north-east all year, so every tree on the bench grows bent the way it blows: its trunk rises a little, then bends over
 * and runs out toward the south-west, and its dark crown streams out on that side, flat and low. The north-east side is
 * bare grey wood.
 *
 *   SABINAS                                   the trees as data (Node reads it: tools/world/flank-rows.mjs)
 *   buildSabinas(ctx)  ->  { group, stats, dispose() }   the trees drawn: wood in one draw, crowns in one draw
 *
 * DF4: lean bearing 225 +-15 deg on every tree (each tree's own lean is 225 plus a seeded turn of up to +-10); sparse
 * (crowns cover at most 10 % of the bench; about 1-2 % here). Juniper yields its material: each tree is a record with
 * `yields: 'juniper'` (the making seam reads it when it exists).
 *
 * The trees stand on the bench in front of the wall, never on a cable's line (1.5 m clear of each), a trail, the Muster's
 * lines and tripods, or the scree at the wall's foot; a few stand within 60 m of F82's lens (its near layer).
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heightAt } from '../island/recipe.js';
import { ANCHORS, wallColumnAt } from '../sites/pinned-layout.js';
import { LINES, TRIPODS } from '../sites/muster-layout.js';
import { TRAILS } from '../blockout/trails.js';

/** DF4: the lean's bearing (deg; 225 = toward the south-west) and how far a tree may turn from it. */
export const LEAN = Object.freeze({ bearing: 225, spread: 10, bar: 15 });
/** Where the trees may stand (engine m), how many, and how close (m). */
export const GROVE = Object.freeze({ x: [-345, -246], z: [-200, -35], count: 26, minGap: 7, seed: 41 });

const hash = (a, b, s = 0) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const R2 = (v) => Math.round(v * 100) / 100;
/** The engine direction (x, z) of a bearing (deg clockwise from north; engine z is minus north). */
export const dirOf = (deg) => ({ x: Math.sin((deg * Math.PI) / 180), z: -Math.cos((deg * Math.PI) / 180) });

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)) : 0;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
/** Is (x, z) clear for a tree's foot? */
function clear(x, z) {
  for (const a of ANCHORS) {
    const c = wallColumnAt(a.z);
    if (distToSeg(x, z, c ? c.x0 : a.x, a.z, a.seaEnd.x, a.seaEnd.z) < 2.0) return false;
  }
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) if (distToSeg(x, z, t.pts[i - 1][0], t.pts[i - 1][2], t.pts[i][0], t.pts[i][2]) < 4) return false;
  for (const L of LINES) if (distToSeg(x, z, L.pegs[0].x, L.pegs[0].z, L.pegs[L.pegs.length - 1].x, L.pegs[L.pegs.length - 1].z) < 5) return false;
  for (const t of TRIPODS) if (Math.hypot(x - t.x, z - t.z) < 5) return false;
  // off the scree at the wall's foot (12 m out from the face), and off the slope behind it
  const c = wallColumnAt(Math.max(-175, Math.min(-55, z)));
  if (c && x > c.x0 - 12) return false;
  const y = heightAt(x, z);
  if (y < 1.8 || y > 17) return false;
  // not right in front of F82's or F83's lens (their lenses stand at x -300 and -262, z -112)
  if (Math.abs(z + 112) < 7 && (Math.abs(x + 300) < 9 || Math.abs(x + 262) < 9)) return false;
  return true;
}

/**
 * The trees. Each: id, foot (x, y, z), its lean bearing (deg) and how far it leans over (0-1), its length along the
 * lean (m), its height (m), its crown's length and width along the lean (m), and its seed.
 */
export const SABINAS = Object.freeze((() => {
  const out = [];
  // a few placed near F82's lens first (its near layer), then the rest seeded over the bench
  const near = [[-284, -117.5], [-272, -102.5], [-266, -127.5], [-291, -92.5]];   // between the cables (every 5 m in z)
  const cand = [...near.map(([x, z], i) => ({ x, z, i: -1 - i }))];
  for (let i = 0; i < 4000 && cand.length < 4000; i++) {
    cand.push({ x: GROVE.x[0] + (GROVE.x[1] - GROVE.x[0]) * hash(i, 1, GROVE.seed), z: GROVE.z[0] + (GROVE.z[1] - GROVE.z[0]) * hash(i, 2, GROVE.seed), i });
  }
  for (const c of cand) {
    if (out.length >= GROVE.count) break;
    if (!clear(c.x, c.z)) continue;
    if (out.some((t) => Math.hypot(t.x - c.x, t.z - c.z) < GROVE.minGap)) continue;
    const s = c.i + 1000;
    const turn = (hash(s, 3) * 2 - 1) * LEAN.spread;
    const size = 0.65 + 0.7 * hash(s, 4);
    out.push(Object.freeze({
      id: `sabina-${String(out.length + 1).padStart(2, '0')}`, x: R2(c.x), y: R2(heightAt(c.x, c.z)), z: R2(c.z),
      lean: R2(LEAN.bearing + turn), over: R2(0.35 + 0.45 * hash(s, 5)), length: R2(3.2 + 3.6 * size), height: R2(1.8 + 1.8 * size),
      crown: Object.freeze({ length: R2(2.6 + 3.2 * size), width: R2(1.6 + 1.6 * size) }), seed: s, yields: 'juniper',
    }));
  }
  return out;
})());

/** The bench's area (m²) the cover is counted on: the grove's box, minus the slope over 17 m and the sea. */
export function benchArea(step = 2) {
  let n = 0;
  for (let x = GROVE.x[0]; x < GROVE.x[1]; x += step) for (let z = GROVE.z[0]; z < GROVE.z[1]; z += step) {
    const y = heightAt(x, z); if (y >= 1.8 && y <= 17) n++;
  }
  return n * step * step;
}
/** Each tree's crown footprint (an ellipse, m²) and their sum against the bench (DF4: <= 10 %). */
export function cover() {
  const crowns = SABINAS.reduce((s, t) => s + (Math.PI / 4) * t.crown.length * t.crown.width, 0);
  const bench = benchArea();
  return { crowns: Math.round(crowns), bench: Math.round(bench), pct: Math.round((1000 * crowns) / bench) / 10 };
}

/* -------------------------------------------------------------------------------------------- drawing ---- */
const _v = new THREE.Vector3();

/** One gnarled limb: a tube along points, its radius tapering from r0 to r1 with knots; uv.x along (m), uv.y round. */
function limb(points, r0, r1, seed, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const len = curve.getLength(), seg = Math.max(6, Math.ceil(len / 0.18));
  const frames = curve.computeFrenetFrames(seg, false);
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i];
    const knot = 1 + 0.22 * Math.max(0, Math.sin(t * len * 2.3 + seed) - 0.4) + 0.08 * Math.sin(t * len * 7.1 + seed * 3);
    const r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * knot;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      // fluted: juniper wood twists into ridges
      const flute = 1 + 0.13 * Math.sin(a * 3 + t * len * 1.4 + seed);
      const cx = Math.cos(a), sy = Math.sin(a);
      const n = new THREE.Vector3().addScaledVector(N, cx).addScaledVector(B, sy).normalize();
      pos.push(p.x + n.x * r * flute, p.y + n.y * r * flute, p.z + n.z * r * flute);
      nor.push(n.x, n.y, n.z);
      uv.push(t * len, j / radial);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** One foliage clump: a lumpy flattened ball, stretched along the lean; its colour darker underneath (aShade). */
function clump(c, size, dir, seed) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position, shade = new Float32Array(p.count);
  const ax = new THREE.Vector3(dir.x, 0, dir.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const n = 0.62 + 0.55 * hash(Math.round(_v.x * 9 + 40), Math.round(_v.y * 9 + 40) * 97 + Math.round(_v.z * 9 + 40), seed);
    const ux = _v.x * size.l * n, uy = _v.y * size.h * n * (_v.y < 0 ? 0.55 : 1), uz = _v.z * size.w * n;
    const w = new THREE.Vector3().addScaledVector(ax, ux).addScaledVector(side, uz);
    p.setXYZ(i, c.x + w.x, c.y + uy, c.z + w.z);
    shade[i] = Math.max(0, Math.min(1, 0.5 + 0.5 * _v.y));
  }
  g.deleteAttribute('uv');
  g.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  g.computeVertexNormals();
  return g;
}

/** Smooth 3-D value noise, 0..1. */
function vnoise3(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash(a * 73 + c * 1913, b, s);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), u), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w);
}

/**
 * A wind-sheared crown mass (the film at 73b10a54: lumps on sticks read as broccoli): one bumpy mass along the lean,
 * low and thin on the windward end, highest and fullest at the downwind end, flat underneath; its surface broken by two
 * sizes of noise so its outline is ragged, not round.
 */
function crownMass(c, L, W, Hh, dir, seed) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position, shade = new Float32Array(p.count);
  const ax = new THREE.Vector3(dir.x, 0, dir.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const key = (x) => Math.round(x * 1000);
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const a = _v.x, sd = _v.z;
    let up = _v.y;
    const n = 0.55 * vnoise3(_v.x * 2.2, _v.y * 2.2, _v.z * 2.2, seed) + 0.45 * vnoise3(_v.x * 5.5, _v.y * 5.5, _v.z * 5.5, seed + 9);
    const r = 0.7 + 0.55 * n + 0.06 * (hash(key(_v.x) * 7 + key(_v.y), key(_v.z), seed) - 0.5);
    const lee = a > 0 ? 1 : 0.55;
    if (up < 0) up *= 0.35;
    const ua = a * L * lee * r, us = sd * W * r * (0.7 + 0.3 * (a + 1) / 2), uy = up * Hh * r * (0.6 + 0.5 * (a + 1) / 2) + a * Hh * 0.3;
    const w = new THREE.Vector3().addScaledVector(ax, ua).addScaledVector(side, us);
    p.setXYZ(i, c.x + w.x, c.y + uy, c.z + w.z);
    shade[i] = Math.max(0, Math.min(1, 0.45 + 0.55 * _v.y)) * (0.75 + 0.25 * n);
  }
  g.deleteAttribute('uv');
  g.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  return g;
}

/** One tree's wood and crown geometries. */
export function sabinaParts(t, ground = heightAt) {
  const d = dirOf(t.lean), up = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(d.x, 0, d.z);
  const side = new THREE.Vector3(-d.z, 0, d.x);
  const s = t.seed, H = (k) => hash(s, k, 77);
  const y0 = ground(t.x, t.z) - 0.25;
  const base = new THREE.Vector3(t.x, y0, t.z);
  // the trunk: up a little (shorter the more it leans), then over and out along the lean, ending low
  const rise = t.height * (1 - 0.55 * t.over);
  const P = [base.clone(),
    base.clone().addScaledVector(up, rise * 0.55).addScaledVector(D, -0.15),
    base.clone().addScaledVector(up, rise).addScaledVector(D, t.length * 0.18).addScaledVector(side, (H(1) - 0.5) * 0.6),
    base.clone().addScaledVector(up, rise + 0.25 * t.height * (1 - t.over)).addScaledVector(D, t.length * 0.5).addScaledVector(side, (H(2) - 0.5) * 1.0),
    base.clone().addScaledVector(up, rise * 0.85).addScaledVector(D, t.length * 0.8).addScaledVector(side, (H(3) - 0.5) * 1.2),
    base.clone().addScaledVector(up, rise * 0.6).addScaledVector(D, t.length).addScaledVector(side, (H(4) - 0.5) * 1.0)];
  const r0 = 0.16 + 0.12 * (t.length / 10);
  const wood = [limb(P, r0, 0.05, s)];
  const trunk = new THREE.CatmullRomCurve3(P, false, 'centripetal');
  // a second, lower stem on some trees, lying along the ground
  if (H(5) < 0.45) {
    const off = side.clone().multiplyScalar((H(6) < 0.5 ? -1 : 1) * 0.35);
    const Q = [base.clone().add(off), base.clone().add(off).addScaledVector(up, rise * 0.3).addScaledVector(D, t.length * 0.25),
      base.clone().add(off).addScaledVector(up, rise * 0.35).addScaledVector(D, t.length * 0.55).addScaledVector(side, (H(7) - 0.5) * 2),
      base.clone().add(off).addScaledVector(up, rise * 0.2).addScaledVector(D, t.length * 0.7).addScaledVector(side, (H(8) - 0.5) * 2.4)];
    wood.push(limb(Q, r0 * 0.6, 0.04, s + 5, 6));
  }
  // branches off the trunk, streaming along the lean; the crown's clumps sit on their ends and along the trunk's end
  const crown = [];
  const nb = 4 + Math.floor(H(9) * 3);
  const tips = [];
  for (let i = 0; i < nb; i++) {
    const u = 0.35 + 0.6 * (i / Math.max(1, nb - 1));
    const a = trunk.getPointAt(u);
    const sd = (H(20 + i) - 0.5) * 2;
    const L = (0.9 + 1.2 * H(30 + i)) * (0.6 + 0.4 * t.length / 7);
    const b = a.clone().addScaledVector(D, L * 0.85).addScaledVector(side, sd * L * 0.6).addScaledVector(up, (0.15 + 0.35 * H(40 + i)) * L);
    const m = a.clone().lerp(b, 0.5).addScaledVector(up, 0.12 * L);
    wood.push(limb([a, m, b], 0.07 * (1 - u * 0.4), 0.025, s + i * 11, 5));
    tips.push(b);
  }
  tips.push(trunk.getPointAt(1), trunk.getPointAt(0.8));
  // the crown: one wind-sheared mass over the trunk's downwind half, and one or two smaller ones lower along it
  const cl = t.crown.length, cw = t.crown.width;
  const top = trunk.getPointAt(0.72).addScaledVector(up, 0.35 + 0.25 * t.height / 3).addScaledVector(D, cl * 0.12);
  crown.push(crownMass(top, cl * 0.55, cw * 0.5, 0.55 + 0.3 * t.height / 3, d, s));
  const extra = 1 + (H(12) < 0.6 ? 1 : 0);
  for (let i = 0; i < extra; i++) {
    const q = trunk.getPointAt(0.38 + 0.2 * i + 0.1 * H(13 + i)).addScaledVector(up, 0.2).addScaledVector(side, (H(14 + i) - 0.5) * cw * 0.5);
    crown.push(crownMass(q, cl * 0.28, cw * 0.32, 0.4, d, s + 31 + i));
  }
  // the branch tips poke into the masses (they are drawn as wood; their ends are inside the crown)
  void tips;
  return { wood, crown };
}

function mergeAll(geos, extra = []) {
  let n = 0, ni = 0;
  for (const g of geos) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const names = ['position', 'normal', ...extra];
  const out = {};
  for (const k of names) out[k] = new Float32Array(n * geos[0].attributes[k].itemSize);
  const hasUv = !!geos[0].attributes.uv; if (hasUv) out.uv = new Float32Array(n * 2);
  const idx = n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    for (const k of Object.keys(out)) out[k].set(g.attributes[k].array, o * g.attributes[k].itemSize);
    const I = g.index ? g.index.array : Array.from({ length: c }, (_, i) => i);
    for (let i = 0; i < I.length; i++) idx[oi + i] = I[i] + o;
    o += c; oi += I.length; g.dispose();
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(out)) g.setAttribute(k, new THREE.BufferAttribute(a, k === 'uv' ? 2 : (k === 'aShade' ? 1 : 3)));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Bark: silver-grey weathered wood, twisted into ridges, with red-brown in the fissures. */
function woodMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
  m.name = 'flank-sabina-wood';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSbUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSbUv = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vSbUv;
float sbH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sbN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(sbH(i), sbH(i + vec2(1, 0)), q.x), mix(sbH(i + vec2(0, 1)), sbH(i + vec2(1, 1)), q.x), q.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // twisted fissures: lines round the stem that wind slowly along it
  float v = vSbUv.y * 9.0 + vSbUv.x * 0.9;
  float fis = smoothstep(0.62, 0.85, sbN(vec2(v, vSbUv.x * 1.6)));
  float grain = sbN(vec2(v * 3.0, vSbUv.x * 6.0));
  vec3 silver = vec3(0.24, 0.225, 0.205) * (0.85 + 0.3 * grain);
  vec3 red = vec3(0.16, 0.07, 0.035);
  diffuseColor.rgb = mix(silver, red, fis * 0.85);
}`);
  };
  m.customProgramCacheKey = () => 'cal-flank-sabina-wood-2';
  return m;
}

/** The crown: dense dark scale-leaf foliage, dark underneath, a little lighter and yellower on the lit tips. */
function crownMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  m.name = 'flank-sabina-crown';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade;\nvarying float vSbS;\nvarying vec3 vSbW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSbS = aShade;\nvSbW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vSbS;
varying vec3 vSbW;
float scH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float scN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(scH(i), scH(i + vec3(1, 0, 0)), f.x), mix(scH(i + vec3(0, 1, 0)), scH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(scH(i + vec3(0, 0, 1)), scH(i + vec3(1, 0, 1)), f.x), mix(scH(i + vec3(0, 1, 1)), scH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // sprays of scale leaves: clusters a hand across, gaps of dark between them
  float n = scN(vSbW * 4.5) * 0.55 + scN(vSbW * 11.0) * 0.3 + scN(vSbW * 1.3) * 0.15;
  float spray = smoothstep(0.35, 0.7, n);
  vec3 deep = vec3(0.01, 0.02, 0.014), leaf = vec3(0.026, 0.05, 0.028), tip = vec3(0.05, 0.075, 0.034);
  vec3 c = mix(deep, mix(leaf, tip, smoothstep(0.6, 0.9, n)), spray);
  diffuseColor.rgb = c * (0.55 + 0.45 * vSbS);
}`);
  };
  m.customProgramCacheKey = () => 'cal-flank-sabina-crown-2';
  return m;
}

/**
 * Draw every tree: the wood in one mesh, the crowns in one mesh.
 * @param {object} ctx  the game's context (terrain)
 */
export function buildSabinas(ctx, { trees = SABINAS } = {}) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  const wood = [], crown = [];
  for (const t of trees) { const p = sabinaParts(t, ground); wood.push(...p.wood); crown.push(...p.crown); }
  const wg = mergeAll(wood), cg0 = mergeAll(crown, ['aShade']);
  // the clumps' balls are faceted as made: weld them first, then give them smooth normals
  cg0.deleteAttribute('normal');
  const cg = mergeVertices(cg0, 1e-4); cg0.dispose(); cg.computeVertexNormals(); cg.computeBoundingSphere();
  const group = new THREE.Group(); group.name = 'flank-sabinas';
  const wm = woodMaterial(), cm = crownMaterial();
  const wMesh = new THREE.Mesh(wg, wm), cMesh = new THREE.Mesh(cg, cm);
  wMesh.name = 'flank-sabina-wood'; cMesh.name = 'flank-sabina-crowns';
  for (const m of [wMesh, cMesh]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
  const bytes = (g) => { let b = g.index ? g.index.array.byteLength : 0; for (const a of Object.values(g.attributes)) b += a.array.byteLength; return b; };
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return {
    group, materials: [wm, cm],
    stats: { trees: trees.length, triangles: tri(wg) + tri(cg), bytes: bytes(wg) + bytes(cg) },
    dispose() { group.removeFromParent(); wg.dispose(); cg.dispose(); wm.dispose(); cm.dispose(); },
  };
}
