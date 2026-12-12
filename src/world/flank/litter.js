/**
 * THE BENCH'S LITTER: STONES, SCREE FANS, OUTCROPS AND LOW SCRUB (Milestone 4 wave 2 look, area D). The eye round at
 * 21066b1c read the bench as "a bare flat red plane": the boulders (./boulders.js) were too few and too far apart to
 * break it. This adds what a real bench under a sea cliff holds:
 *
 *   stones    small loose rock (0.08-0.4 m), thin over the whole bench, thick in a fan at the foot of each rain gully
 *             (the gullies bring the rock down) and along the wall's foot; one instanced draw, the talus's scanned rock
 *   outcrops  low ribs of bedrock breaking through the grit (2-6 m long, 0.3-1.1 m high); one instanced draw, basalt
 *   scrub     low wind-pruned cushion shrubs (0.3-1.1 m across), grey-green, in loose patches, more of them in the lee of
 *             boulders and outcrops; one instanced draw
 *
 *   STONES, OUTCROPS, SCRUB      the pieces as data (place, size, turn)
 *   buildLitter(ctx, tex)  ->  { group, stats, dispose() }
 *
 * Nothing lies on a cable's line, a trail, the Muster's lines or tripods, or right in front of F82's or F83's lens
 * (./boulders.js benchClear). Nothing is emissive.
 */
import * as THREE from 'three';
import { heightAt } from '../island/recipe.js';
import { wallColumnAt, WALL_Z0, WALL_Z1 } from '../sites/pinned-layout.js';
import { GULLIES } from '../blockout/wall-rock.js';
import { benchClear } from './boulders.js';
import { strataMaterial } from './strata.js';
import { SHADE_TINT_GLSL } from './materials.js';

// (eye round at d42aaf31: 2,600 stones and 420 cushions were lost on the bench from every lens: more, and bigger)
export const LITTER = Object.freeze({ x: [-345, -212], z: [-205, -30], stones: 6500, outcrops: 22, scrub: 1100, seed: 91 });

const hash = (a, b, s = 0) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
const R2 = (v) => Math.round(v * 100) / 100;

/** Metres out (west) from the wall's foot at z, or null off the wall's length. */
function outFromWall(x, z) {
  if (z < WALL_Z0 || z > WALL_Z1) return null;
  const c = wallColumnAt(z);
  return c ? c.x0 - x : null;
}
/**
 * How thick the stones lie at (x, z), 0-1: a fan below each gully (a half-cone 6-14 m out from the foot), a strip
 * along the foot, and patches over the rest of the bench.
 */
export function stoneDensity(x, z) {
  let d = 0.25 + 0.45 * Math.max(0, vnoise(x * 0.05, z * 0.05, 7) - 0.4) / 0.6;
  const out = outFromWall(x, z);
  if (out != null && out > -1) {
    d = Math.max(d, 0.7 * Math.max(0, 1 - out / 7));
    for (const g of GULLIES) {
      const reach = 6 + 8 * hash(Math.round(g.z * 10), 1, 401);
      const r = Math.hypot(out / reach, (z - g.z) / (0.45 * reach + g.half));
      if (r < 1) d = Math.max(d, 1 - r * r);
    }
  }
  return Math.min(1, d);
}

/** Seeded points over the bench, kept by `keep(x, z, i)` (0-1 chance) and clear of everything. */
function scatter(n, seed, keep, r) {
  const out = [];
  for (let i = 0, tries = 0; out.length < n && tries < n * 40; tries++, i++) {
    const x = LITTER.x[0] + (LITTER.x[1] - LITTER.x[0]) * hash(i, 1, seed), z = LITTER.z[0] + (LITTER.z[1] - LITTER.z[0]) * hash(i, 2, seed);
    if (hash(i, 3, seed) > keep(x, z, i)) continue;
    const rr = r(i);
    const out0 = outFromWall(x, z);
    if (out0 != null && out0 < 0.6 + rr) continue;   // not inside the wall's foot
    if (!benchClear(x, z, rr * 0.5)) continue;
    out.push({ x, z, r: rr, i });
  }
  return out;
}

export const STONES = Object.freeze(scatter(LITTER.stones, LITTER.seed, (x, z) => stoneDensity(x, z), (i) => 0.1 + 0.5 * hash(i, 4, LITTER.seed) ** 2)
  .map((s) => Object.freeze({ x: R2(s.x), z: R2(s.z), r: R2(s.r), yaw: R2(hash(s.i, 5, 93) * 6.28) })));
export const OUTCROPS = Object.freeze(scatter(LITTER.outcrops, LITTER.seed + 7, (x, z) => { const o = outFromWall(x, z); return o != null && o < 12 ? 0.1 : 0.6; }, (i) => 1.2 + 1.6 * hash(i, 4, 97))
  .map((s) => Object.freeze({ x: R2(s.x), z: R2(s.z), r: R2(s.r), h: R2(0.3 + 0.8 * hash(s.i, 6, 99)), yaw: R2((25 + 40 * hash(s.i, 5, 98)) * Math.PI / 180) })));
export const SCRUB = Object.freeze(scatter(LITTER.scrub, LITTER.seed + 13, (x, z) => {
  const o = outFromWall(x, z);
  if (o != null && o < 5) return 0;
  return 0.3 + 0.7 * Math.max(0, vnoise(x * 0.07, z * 0.07, 11) - 0.3) / 0.7;
}, (i) => 0.45 + 1.0 * hash(i, 4, 103) ** 1.5).map((s) => Object.freeze({ x: R2(s.x), z: R2(s.z), r: R2(s.r), yaw: R2(hash(s.i, 5, 104) * 6.28) })));

/** A lumpy faceted ball (rock or cushion), its bottom flat. */
function lump(detail, seed, flatTop = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  const key = (x) => Math.round(x * 1000);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.7 + 0.45 * hash(key(v.x) * 31 + key(v.y), key(v.z), seed);
    p.setXYZ(i, v.x * k, Math.max(v.y * k, -0.3) * (v.y > 0.5 ? flatTop : 1), v.z * k);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g;
}

function colourOf(geo, rgb) {
  const n = geo.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** The cushions' material: small grey-green leaves in clumps, darker in the hollows, the sky's light tinted (DF7). */
function scrubMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: false });
  m.name = 'flank-scrub';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vScW;\nvarying float vScUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vScW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
vScW = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
vScUp = clamp(0.5 + 0.5 * position.y, 0.0, 1.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vScW;
varying float vScUp;
float scH3(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float scN3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(scH3(i), scH3(i + vec3(1, 0, 0)), f.x), mix(scH3(i + vec3(0, 1, 0)), scH3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(scH3(i + vec3(0, 0, 1)), scH3(i + vec3(1, 0, 1)), f.x), mix(scH3(i + vec3(0, 1, 1)), scH3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // (fix round after the eye judge at 17b6f251: the cushions read as "flat camouflage patches" on the bench. Their
  // outline is torn into twigs where the surface turns from the lens, and the leaf grain is finer)
  float n = scN3(vScW * 14.0) * 0.6 + scN3(vScW * 31.0) * 0.4;
  float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float tear = scN3(vScW * 11.0 + 2.3) * 0.6 + scN3(vScW * 27.0) * 0.4;
  // (M4 build-out 2 fix round, the blind judge's fix 7: from F82, F83 and F85 the cushions still read as "square dark decal
  // patches" lying flat on the bench. Now domed (see buildLitter), their skirt torn away where it meets the ground so the
  // outline is ragged twigs, not a polygon's edge; silver-sage leaves (a coastal cushion is grey-silver, not olive
  // camouflage), darkest in the hollows and at the base, palest on top where the light catches)
  float skirt = 1.0 - smoothstep(0.35, 0.58, vScUp);
  if (tear < rim * 1.1 - 0.15 + 0.55 * skirt) discard;
  float leaf = smoothstep(0.38, 0.62, n);
  // (after the film at d8dc9d85 the domed cushions read as camouflage blotches from F85: the leaf grain's contrast halved)
  vec3 deep = vec3(0.06, 0.065, 0.05), grey = vec3(0.115, 0.12, 0.095), tip = vec3(0.16, 0.165, 0.125);
  vec3 c = mix(deep, mix(grey, tip, smoothstep(0.58, 0.82, n)), leaf);
  diffuseColor.rgb = c * vColor.rgb * (0.4 + 0.75 * smoothstep(0.35, 1.0, vScUp));
}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${SHADE_TINT_GLSL}`);
  };
  m.customProgramCacheKey = () => 'cal-flank-scrub-4';
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain)
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture }} tex
 */
export function buildLitter(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  const group = new THREE.Group(); group.name = 'flank-litter';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const own = [];
  // stones
  const sg = lump(0, 5); colourOf(sg, [0.1, 0.095, 0.09]);
  const sm = strataMaterial(tex, -1); sm.name = 'flank-stones';
  const stones = new THREE.InstancedMesh(sg, sm, STONES.length); stones.name = 'flank-stones';
  STONES.forEach((s, i) => {
    e.set((hash(i, 21, 5) - 0.5) * 0.6, s.yaw, (hash(i, 22, 5) - 0.5) * 0.6); q.setFromEuler(e);
    sc.set(s.r * (0.8 + 0.5 * hash(i, 23, 5)), s.r * (0.45 + 0.35 * hash(i, 24, 5)), s.r);
    p.set(s.x, ground(s.x, s.z) - s.r * 0.15, s.z);
    stones.setMatrixAt(i, m.compose(p, q, sc));
  });
  // outcrops: long low ribs of bedrock, their long side across the slope
  const og = lump(1, 17, 0.75); colourOf(og, [0.085, 0.082, 0.08]);
  const om = strataMaterial(tex, 0); om.name = 'flank-outcrops'; om.flatShading = true;
  const outcrops = new THREE.InstancedMesh(og, om, OUTCROPS.length); outcrops.name = 'flank-outcrops';
  OUTCROPS.forEach((o, i) => {
    e.set(0, o.yaw, (hash(i, 31, 7) - 0.5) * 0.25); q.setFromEuler(e);
    sc.set(o.r * 1.8, o.h, o.r * 0.7);
    p.set(o.x, ground(o.x, o.z) - o.h * 0.35, o.z);
    outcrops.setMatrixAt(i, m.compose(p, q, sc));
  });
  // scrub
  const cg = lump(1, 29, 0.7);
  cg.computeVertexNormals();
  const cm = scrubMaterial();
  const scrub = new THREE.InstancedMesh(cg, cm, SCRUB.length); scrub.name = 'flank-scrub';
  const tint = new THREE.Color();
  SCRUB.forEach((s, i) => {
    e.set(0, s.yaw, 0); q.setFromEuler(e);
    // (fix 7: 0.38-0.58 of its width high at 79c7511a, a flat mat from a standing eye; domed now)
    sc.set(s.r * (1 + 0.4 * hash(i, 41, 9)), s.r * (0.52 + 0.22 * hash(i, 42, 9)), s.r);
    p.set(s.x, ground(s.x, s.z) - s.r * 0.08, s.z);
    scrub.setMatrixAt(i, m.compose(p, q, sc));
    tint.setRGB(0.85 + 0.3 * hash(i, 43, 9), 0.85 + 0.3 * hash(i, 44, 9), 0.8 + 0.25 * hash(i, 45, 9));
    scrub.setColorAt(i, tint);
  });
  for (const mesh of [stones, outcrops, scrub]) {
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere(); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  own.push(sg, og, cg, sm, om, cm);
  const gb = (g) => { let b = g.index ? g.index.array.byteLength : 0; for (const a of Object.values(g.attributes)) b += a.array.byteLength; return b; };
  const tri = (g, n) => ((g.index ? g.index.count : g.attributes.position.count) / 3) * n;
  const bytes = gb(sg) + gb(og) + gb(cg) + 64 * (STONES.length + OUTCROPS.length + SCRUB.length) + 12 * SCRUB.length;
  return {
    group, materials: [sm, om, cm],
    stats: { stones: STONES.length, outcrops: OUTCROPS.length, scrub: SCRUB.length, triangles: tri(sg, STONES.length) + tri(og, OUTCROPS.length) + tri(cg, SCRUB.length), bytes },
    dispose() { group.removeFromParent(); for (const o of own) o.dispose(); stones.dispose?.(); outcrops.dispose?.(); scrub.dispose?.(); },
  };
}
