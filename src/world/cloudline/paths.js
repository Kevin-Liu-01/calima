/**
 * THE CLOUDLINE'S FOOTPATHS (Milestone 4 build-out round 2, area A; the creative director's change 9: "the Cloudline is
 * still grey lollipop trees and white trail decks"). The blockout draws each way up as a pale grey 3 m deck
 * (src/world/blockout/index.js trails()). Round Mistfold the town builds its own paths in their place
 * (src/world/settlements/mistfold-paths.js). Everywhere else in the Cloudline the decks stood as white cards across the
 * slope, the forest and the barranco (F72, F73, F99). This lays a trodden footpath of EARTH AND STONE in their place:
 *   - dark volcanic earth (the forest floor's scanned soil, ./materials.js FLOOR_LAYERS layer 1), packed and a little
 *     smoother than the floor round it, with two worn lines where feet go most;
 *   - flat stones set in it (a cell pattern about 0.45 m across), more of them where the way climbs steeply (a stepped
 *     way), each with a dark joint, its own grey and a slight relief;
 *   - soft, broken edges that go to moss and grass, then to nothing, so the path lies IN the slope, never on it;
 *   - each pad at a trail's end (a winch, a basket's landing) a round of the same trodden earth and stones.
 *
 *   cloudlinePathRuns()            pure: the runs drawn, [{ trail, pts: [[x, y, z], ...], grade: [per segment], join: [start, end] }]
 *   cloudlinePads()                pure: the pads drawn, [{ trail, x, y, z }]
 *   onCloudlinePath(x, z, pad)     pure: is (x, z) on a drawn run or pad (within the deck's half width plus `pad`, in plan)?
 *   buildCloudlinePaths(ctx, tex)  ->  { mesh, material, stats, dispose() }   one draw, blended, nothing emissive
 *   foldCloudlineGrey(blockout)    ->  { folded, undo() }   the grey decks under the drawn paths, the landing fields' pale
 *                                     discs and the two falls' white slabs folded away (the walk is unchanged: it reads
 *                                     the trails as data, src/world/blockout/trails.js)
 *
 * Only the drawing changes. Where a deck stands off the island's ground (the trails are not cut into the ground yet) the
 * path lies on the ground under it, as on the Flank (src/world/flank/paths.js). Original work, made in code.
 */
import * as THREE from 'three';
import { TRAILS, TRAIL_HALF_M, PAD_R } from '../blockout/trails.js';
import { MISTFOLD_PATHS } from '../settlements/mistfold-paths.js';
import { FLOOR_LAYERS } from './materials.js';

/**
 * The look. `half` the path's drawn half width with its broken edge (m); `step` its cross rows' spacing (m); `lift` over
 * the ground (m); `earth` the packed earth's colour (linear) and `earthScan` how much of the soil scan's own colour shows;
 * `stone` the stones' dark and light grey (linear), `cell` their size (m); `stones` [min, max] share of the cells that are
 * stones, from a level way to a steep one (`steep`: the grade at which the most stones lie); `edgeMoss` the moss green the
 * edge goes through; `fade` metres over which a run fades in at a free end (`join`: where it meets a town path or a pad).
 */
export const PATH_LOOK = Object.freeze({
  half: TRAIL_HALF_M + 0.5, step: 1.0, lift: 0.06,
  earth: Object.freeze([0.085, 0.066, 0.05]), earthScan: 0.45,
  stone: Object.freeze([Object.freeze([0.055, 0.054, 0.052]), Object.freeze([0.15, 0.142, 0.128])]), cell: 0.46,
  stones: Object.freeze([0.18, 0.62]), steep: 0.45,
  edgeMoss: Object.freeze([0.05, 0.062, 0.03]),
  fade: 3, join: 1,
});

/** The way's drawn width as a share of PATH_LOOK.half, from its narrowest to its widest (paths are not decks). */
export const WIDTH = Object.freeze([0.62, 1.08]);

/** The Cloudline's trails: every trail on the island's east and north side (its first point east of x -100). */
export const CLOUDLINE_TRAILS = Object.freeze(TRAILS.filter((t) => t.pts[0][0] >= -100));

const townKey = new Set(MISTFOLD_PATHS.map((p) => `${p.trail}#${p.i}`));

/* does another trail start or end within 1 m of (x, z) (a run that goes on into it does not fade there)? */
const meetsTrail = (id, x, z) => CLOUDLINE_TRAILS.some((t) => t.id !== id && [t.pts[0], t.pts[t.pts.length - 1]].some((q) => Math.hypot(q[0] - x, q[2] - z) < 1));

/** The runs: each trail's segments that Mistfold's town does not build, joined where they follow on. */
export function cloudlinePathRuns() {
  const runs = [];
  for (const t of CLOUDLINE_TRAILS) {
    let cur = null;
    for (let i = 1; i < t.pts.length; i++) {
      if (townKey.has(`${t.id}#${i}`)) { if (cur) { cur.join[1] = true; runs.push(cur); cur = null; } continue; }
      const a = t.pts[i - 1], b = t.pts[i];
      if (!cur) cur = { trail: t.id, pts: [a], grade: [], join: [i > 1 || meetsTrail(t.id, a[0], a[2]), false] };
      cur.pts.push(b);
      cur.grade.push(Math.abs(b[1] - a[1]) / Math.max(1e-3, Math.hypot(b[0] - a[0], b[2] - a[2])));
    }
    if (cur) {
      // a run that ends on a pad goes on into it
      const end = cur.pts[cur.pts.length - 1];
      cur.join[1] = (t.pads ?? []).some((p) => Math.hypot(p.x - end[0], p.z - end[2]) < PAD_R + 0.5) || meetsTrail(t.id, end[0], end[2]);
      runs.push(cur);
    }
  }
  return runs;
}

/** The pads of the Cloudline's trails (a winch's, a basket landing's). */
export function cloudlinePads() {
  return CLOUDLINE_TRAILS.flatMap((t) => (t.pads ?? []).map((p) => ({ trail: t.id, x: p.x, y: p.y, z: p.z })));
}

let _runs = null, _pads = null;
/** Is (x, z) on a drawn run or pad, within the deck's half width (a pad's radius) plus `pad` m, in plan? */
export function onCloudlinePath(x, z, pad = 0) {
  _runs ??= cloudlinePathRuns(); _pads ??= cloudlinePads();
  for (const p of _pads) if ((p.x - x) ** 2 + (p.z - z) ** 2 <= (PAD_R + pad) ** 2) return true;
  const h2 = (TRAIL_HALF_M + pad) ** 2;
  for (const r of _runs) {
    for (let i = 1; i < r.pts.length; i++) {
      const ax = r.pts[i - 1][0], az = r.pts[i - 1][2], dx = r.pts[i][0] - ax, dz = r.pts[i][2] - az, L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 <= h2) return true;
    }
  }
  return false;
}

const f = (v) => Number(v).toFixed(4);
const v3 = (c) => `vec3(${c.map(f).join(', ')})`;

function pathMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.name = 'cloudline-path';
  const L = PATH_LOOK;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clpA: { value: tex?.floorA ?? null } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aPath;\nvarying vec3 vClpK;\nvarying vec3 vClpW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClpK = aPath;\nvClpW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray clpA;
varying vec3 vClpK;
varying vec3 vClpW;
vec3 clpDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float clpH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float clpN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(clpH(i), clpH(i + vec2(1, 0)), q.x), mix(clpH(i + vec2(0, 1)), clpH(i + vec2(1, 1)), q.x), q.y); }
// a cell pattern: x the distance to the nearest cell's middle, y to the second, z the nearest cell's own pick
vec3 clpCells(vec2 p) {
  vec2 i = floor(p), q = fract(p);
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(clpH(i + g), clpH(i + g + 17.3)) * 0.8 + 0.1;
    float d = length(g + o - q);
    if (d < d1) { d2 = d1; d1 = d; id = clpH(i + g + 5.1); } else if (d < d2) { d2 = d; }
  }
  return vec3(d1, d2, id);
}
float clpStone;
float clpHgt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = vClpW.xz;
  float across = abs(vClpK.x);
  // the packed earth: the scanned soil, most of its colour taken to the path's dark volcanic brown
  vec4 g = texture(clpA, vec3(p / ${f(FLOOR_LAYERS.tile.soil)}, 1.0));
  vec3 soil = clpDec(g.rgb);
  float sl = dot(soil, vec3(0.2126, 0.7152, 0.0722));
  vec3 c = mix(${v3(L.earth)} * (0.7 + 6.0 * sl), soil * 1.6, ${f(L.earthScan)});
  c *= 0.82 + 0.36 * clpN(p * 0.45 + 3.0);
  // two worn lines where feet go most, darker and smoother
  c *= 1.0 - 0.16 * smoothstep(0.22, 0.04, abs(across - 0.3));
  // the stones set in it, more on the steep ways, fewer at the edge
  vec3 cl = clpCells(p / ${f(L.cell)});
  float edge = cl.y - cl.x;
  float share = vClpK.z * (1.0 - smoothstep(0.45, 0.85, across)) * (0.7 + 0.6 * clpN(p * 0.3 + 11.0));
  float isStone = step(cl.z, share);
  clpStone = isStone * smoothstep(0.05, 0.16, edge);
  float pick = clpH(vec2(cl.z * 91.7, 3.3));
  vec3 st = mix(${v3(L.stone[0])}, ${v3(L.stone[1])}, pick) * (0.85 + 0.3 * clpN(p * 6.0));
  // a stone's rim takes a little moss and dirt; its joint is dark earth
  st = mix(st, ${v3(L.edgeMoss)}, 0.35 * smoothstep(0.22, 0.08, edge) * smoothstep(0.4, 0.7, clpN(p * 2.0 + 7.0)));
  c = mix(c * (1.0 - 0.35 * isStone * smoothstep(0.1, 0.03, edge)), st, clpStone);
  clpHgt = clpStone * smoothstep(0.05, 0.2, edge) * 0.035;
  // the edge: moss and grass come in, then the path is gone (a broken edge, never a cut line); (fix round, the judge's
  // fix 8) and the edge wanders in by up to a third over 8-15 m, so the way is never one ribbon's width
  float wob = 0.2 * (clpN(p * 0.7) - 0.5) + 0.12 * (clpN(p * 2.3) - 0.5) - 0.34 * clpN(p * 0.09 + 21.0);
  float e = 1.0 - across + wob;
  // a damp dark rim where the earth meets the grass (it sits the way into the slope, not on it)
  c *= mix(0.68, 1.0, smoothstep(0.2, 0.55, e));
  c = mix(${v3(L.edgeMoss)} * (0.8 + 0.4 * clpN(p * 1.7)), c, smoothstep(0.18, 0.42, e));
  // grass and moss creep over it in patches (over 6-20 m), most down the middle line between the worn tracks
  float creep = smoothstep(0.55, 0.85, clpN(p * 0.11 + 5.0)) * (0.55 + 0.45 * smoothstep(0.25, 0.0, across)) * (1.0 - clpStone);
  c = mix(c, ${v3(L.edgeMoss)} * (0.85 + 0.3 * clpN(p * 3.1)), 0.7 * creep);
  // from far off a way reads as a darker, softer line in the grass, never a pale ribbon: past 40 m it takes the grass's
  // tone and its own wear only shows where it is most trodden
  float far = smoothstep(40.0, 150.0, length(vViewPosition));
  c = mix(c, mix(${v3(L.edgeMoss)}, c, 0.55) * 0.92, 0.5 * far);
  diffuseColor.rgb = c;
  diffuseColor.a = smoothstep(0.04, 0.3, e) * vClpK.y * (1.0 - 0.45 * far * smoothstep(0.45, 0.8, clpN(p * 0.05 + 2.0)));
  if (diffuseColor.a < 0.004) discard;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.95, 0.72, clpStone);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the stones' relief (a height from the cell pattern, through its screen derivatives), only near the lens
  float k = smoothstep(30.0, 6.0, length(vViewPosition));
  vec2 dH = vec2(dFdx(clpHgt), dFdy(clpHgt)) * k;
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
}`);
  };
  m.customProgramCacheKey = () => 'cal-cloudline-path-2';
  return m;
}

/**
 * @param {object} ctx  the game's context (terrain.getHeight)
 * @param {{ floorA: THREE.Texture } | null} tex  the forest's scanned floor (./patch.js loadForestTextures)
 */
export function buildCloudlinePaths(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : () => 0;
  const L = PATH_LOOK;
  const pos = [], nrm = [], k = [], idx = [];
  const COLS = 9;
  const push = (X, Z, u, a, s) => {
    const y = ground(X, Z);
    const hx = ground(X + 0.5, Z) - ground(X - 0.5, Z), hz = ground(X, Z + 0.5) - ground(X, Z - 0.5);
    const nl = Math.hypot(hx, 1, hz);
    pos.push(X, y + L.lift, Z); nrm.push(-hx / nl, 1 / nl, -hz / nl); k.push(u, a, s);
  };
  const share = (grade) => L.stones[0] + (L.stones[1] - L.stones[0]) * Math.min(1, grade / L.steep);
  const runs = cloudlinePathRuns(), pads = cloudlinePads();
  for (const r of runs) {
    const line = [];
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, , az] = r.pts[i - 1], [bx, , bz] = r.pts[i];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / L.step));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) line.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n, share(r.grade[i - 1])]);
    }
    const base = pos.length / 3;
    const total = line.length - 1;
    // (fix round, the blind judge's fix 8: "uniform-width tan ribbons from altitude") the way's width wanders along it
    // (WIDTH: its share of the deck's, over about 9 m and 25 m, each run its own), narrowest where it squeezes between
    // stones or roots, wide where feet spread out on the level
    const ph = runs.indexOf(r) * 2.17;
    line.forEach(([x, z, s], i) => {
      const wv = WIDTH[0] + (WIDTH[1] - WIDTH[0]) * (0.5 + 0.32 * Math.sin(i * 0.69 + ph) + 0.18 * Math.sin(i * 0.25 + ph * 1.7));
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const f0 = r.join[0] ? L.join : L.fade, f1 = r.join[1] ? L.join : L.fade;
      const endK = Math.min(1, i / f0, (total - i) / f1);
      for (let c = 0; c < COLS; c++) {
        const u = (c / (COLS - 1)) * 2 - 1;
        push(x - dz * u * L.half * wv, z + dx * u * L.half * wv, u, Math.max(0, endK), s);
      }
    });
    for (let i = 0; i < total; i++) for (let c = 0; c + 1 < COLS; c++) {
      const a = base + i * COLS + c, b = a + COLS;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  // each pad: rings of the same earth, its stones as on a level way
  const RINGS = 4, SEG = 20, R = PAD_R + 0.6;
  for (const p of pads) {
    const base = pos.length / 3;
    push(p.x, p.z, 0, 1, L.stones[0]);
    for (let ri = 1; ri <= RINGS; ri++) for (let si = 0; si < SEG; si++) {
      const ang = (si / SEG) * Math.PI * 2, rr = (ri / RINGS) * R;
      push(p.x + Math.cos(ang) * rr, p.z + Math.sin(ang) * rr, (ri / RINGS) * 0.98, 1, L.stones[0]);
    }
    for (let si = 0; si < SEG; si++) idx.push(base, base + 1 + ((si + 1) % SEG), base + 1 + si);
    for (let ri = 1; ri < RINGS; ri++) for (let si = 0; si < SEG; si++) {
      const a = base + 1 + (ri - 1) * SEG + si, b = base + 1 + (ri - 1) * SEG + ((si + 1) % SEG);
      const c = a + SEG, d = b + SEG;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aPath', new THREE.Float32BufferAttribute(k, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = pathMaterial(tex);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'cloudline-paths';
  mesh.receiveShadow = true; mesh.castShadow = false;
  // after the forest floor (-1) and the far floor (-2), which it lies on
  mesh.renderOrder = 0;
  mesh.raycast = () => {};
  const bytes = pos.length * 4 + nrm.length * 4 + k.length * 4 + idx.length * 4;
  return { mesh, material: mat, stats: { runs: runs.length, pads: pads.length, vertices: pos.length / 3, triangles: idx.length / 3, bytes },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}

/**
 * Fold away the grey stand-ins the finished Cloudline replaces: the deck triangles under a drawn path or pad (east of
 * x -100 only: the grey trail mesh holds the Flank's decks too), the landing fields' pale discs and the falls' white
 * slabs (both hidden whole). Each folded triangle becomes a point (drawn as nothing).
 */
export function foldCloudlineGrey(blockout) {
  const undo = [], folded = {};
  if (!blockout?.group) return { folded, undo: () => {} };
  const trail = blockout.group.getObjectByName('blockout-trail');
  if (trail?.geometry && !trail.geometry.index) {
    const p = trail.geometry.attributes.position, a = p.array, keep = a.slice();
    let n = 0;
    for (let t = 0; t + 2 < p.count; t += 3) {
      const cx = (a[t * 3] + a[t * 3 + 3] + a[t * 3 + 6]) / 3, cz = (a[t * 3 + 2] + a[t * 3 + 5] + a[t * 3 + 8]) / 3;
      if (cx < -100 || !onCloudlinePath(cx, cz, 0.6)) continue;
      for (let v = 1; v < 3; v++) for (let c = 0; c < 3; c++) a[(t + v) * 3 + c] = a[t * 3 + c];
      n++;
    }
    if (n) { p.needsUpdate = true; folded.trail = n; undo.push(() => { a.set(keep); p.needsUpdate = true; }); }
  }
  for (const kind of ['field', 'fall']) {
    const o = blockout.group.getObjectByName(`blockout-${kind}`);
    if (!o || !o.visible) continue;
    o.visible = false; folded[kind] = 'all';
    undo.push(() => { o.visible = true; });
  }
  return { folded, undo: () => { for (const u of undo.reverse()) u(); } };
}
