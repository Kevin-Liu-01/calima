/**
 * THE LAUREL FOREST'S FLOOR DRESSING (Milestone 4 wave 2 look; F70 was "good but bare": an even slope, one fern, no
 * rocks, roots, moss or undergrowth). Original work, made in code from a seed, except the rocks, which are two CC0
 * photo-scanned boulders (./materials.js ROCKS). Pure: no THREE, no DOM, so Node and the page place the same things.
 *
 *   rockPlaces()      where the scanned rocks lie: in CLUSTERS of 1-7 (a big one and smaller ones round it), each
 *                     cluster at a random point (not on a grid), more of them where a slow noise says the ground is
 *                     stony; each rock turned, tipped, stretched and sunk into the ground its own way, so no two read
 *                     the same. Never within 1.2 m of a trunk (plus its own size), never on a clearing.
 *   fallenPlaces()    fallen branches (thin, crooked, a few twigs) and a few fallen logs (thick, broken ends, moss
 *                     on top), scattered at random points, logs lying mostly across the slope.
 *   dressingGeometry(cx, cz, radius, ground, out)
 *                     everything made of wood and moss within `radius` of (cx, cz), built into `out` as ONE indexed
 *                     mesh on the drawn ground: each laurel's SURFACE ROOTS (3-5 a tree, running out of its foot over
 *                     the ground and diving into it), the fallen branches and logs, and MOSS CUSHIONS (low lumpy
 *                     mounds) between the roots, on the logs and on top of the rocks. Every vertex carries `aUv`
 *                     (scanned bark tiles, ./materials.js BARK.tile) and `aMoss` (1 on a cushion: the page draws it
 *                     with the floor's scanned moss).
 *
 * Nothing here is cover: the forest data (./forest.js) is unchanged, and nothing hides her in a fern or behind a root.
 */
import { FOREST, FOREST_BAND, BOX, isCloudline, clearingAt, trunkNear, canopyTopAt, LAUREL } from './forest.js';
import { heightAt } from '../island/recipe.js';
import { BARK } from './materials.js';

export const DRESSING = Object.freeze({
  seed: 7307,
  /** one try at a rock cluster per this many m2 of the search box (about a third land on the forest's ground; at 95 m2,
   * step 1, only 8 rocks lay within 40 m of F70's lens and none in its view: the floor still read bare) */
  rockTryArea: 24,
  /** one try at a fallen branch per this many m2; a log per logTryArea */
  branchTryArea: 26, logTryArea: 330,
  /** a rock keeps this far (m) off a trunk, plus half its own length */
  rockTrunkKeep: 1.2,
  /** the roots a laurel shows: count, length (m at tree scale 1), radius at the foot (m) */
  // (step 1b) thicker: at r 0.06-0.11 m the roots read as thin dark lines on the leaves in F70 and F96
  roots: Object.freeze({ min: 3, max: 5, len: [0.9, 2.4], r: [0.09, 0.16] }),
});
/** The rocks' look on the page: the scans' warm desert colour turned most of the way to a cold wet grey (basalt). */
export const ROCK_LOOK = Object.freeze({ grey: 0.82, tint: [0.92, 0.96, 1.0], gain: 0.5, relief: 1.2 });
/** The dressing's colours (linear multipliers on the scanned bark; the moss is the floor's). Dead wood is greyer. */
// (step 1b) roots and fallen branches lighter: at step 1 they were near black on the dark leaves
export const DRESSING_COLOURS = Object.freeze({ root: [0.95, 0.92, 0.85], branch: [1.25, 1.2, 1.1], log: [0.8, 0.77, 0.7], moss: [1, 1, 1] });

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth value noise, 0-1 */
export function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
/** Is (x, z) forest floor: the Cloudline's ground in the band, under the canopy, off every clearing? */
function forestFloor(x, z) {
  const y = heightAt(x, z);
  if (y < FOREST_BAND.min || y > FOREST_BAND.max) return false;
  if (!isCloudline(x, z) || clearingAt(x, z)) return false;
  return canopyTopAt(x, z) > 0;
}
/** downhill direction (unit x, z) of the recipe's ground at (x, z) */
function downhill(x, z) {
  const e = 1.5, gx = heightAt(x + e, z) - heightAt(x - e, z), gz = heightAt(x, z + e) - heightAt(x, z - e);
  const l = Math.hypot(gx, gz) || 1;
  return [-gx / l, -gz / l];
}

let _rocks = null;
/**
 * The rocks: [{ x, z, y, kind (index in ./materials.js ROCKS), len (m, its longest side across), yStretch, xStretch,
 * yaw, tiltX, tiltZ, sink (share of its height under the ground), moss (0-1, how much its top carries) }].
 */
export function rockPlaces() {
  if (_rocks) return _rocks;
  const R = rng(DRESSING.seed);
  const out = [];
  const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
  const tries = Math.round((W * D) / DRESSING.rockTryArea);
  for (let n = 0; n < tries; n++) {
    const cx = BOX.x0 + R() * W, cz = BOX.z0 + R() * D;
    const r1 = R(), r2 = R(), r3 = R(), r4 = R();
    // stony ground comes in patches tens of metres across
    const stony = vnoise(cx * 0.035 + 11, cz * 0.035 - 7);
    if (r1 > 0.3 + 0.7 * stony) continue;
    if (!forestFloor(cx, cz)) continue;
    const k = 1 + Math.floor(Math.pow(r2, 1.6) * 6.5);
    const spread = 0.7 + 2.0 * r3;
    // most clusters are small stones round one middling rock; now and then a big boulder
    // (step 2) bigger and taller: at 0bbc4059 most rocks stood 8-15 cm out of the ground and moss cushions hid them
    const big = 0.45 + 1.35 * Math.pow(r4, 1.8);
    for (let i = 0; i < k; i++) {
      const a = R() * Math.PI * 2, d = i === 0 ? 0 : spread * (0.35 + 0.65 * Math.sqrt(R()));
      const len = i === 0 ? big : big * (0.3 + 0.45 * R());
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const yaw = R() * Math.PI * 2, tx = (R() - 0.5) * 0.5, tz = (R() - 0.5) * 0.5, ys = 0.85 + 0.7 * R(), xs = 0.8 + 0.4 * R();
      const sink = 0.12 + 0.22 * R(), moss = 0.35 + 0.65 * R(), kind = R() < 0.45 ? 0 : 1;
      if (clearingAt(x, z) || trunkNear({ x, z }, DRESSING.rockTrunkKeep + len * 0.5)) continue;
      const y = heightAt(x, z);
      if (y < FOREST_BAND.min || y > FOREST_BAND.max) continue;
      out.push(Object.freeze({ x: +x.toFixed(2), z: +z.toFixed(2), y: +y.toFixed(2), kind, len: +len.toFixed(3), yStretch: +ys.toFixed(3), xStretch: +xs.toFixed(3),
        yaw: +yaw.toFixed(3), tiltX: +tx.toFixed(3), tiltZ: +tz.toFixed(3), sink: +sink.toFixed(3), moss: +moss.toFixed(3) }));
    }
  }
  _rocks = Object.freeze(out);
  return _rocks;
}

let _fallen = null;
/** Fallen wood: [{ kind: 'branch' | 'log', x, z, yaw, len, r, seed }] */
export function fallenPlaces() {
  if (_fallen) return _fallen;
  const R = rng(DRESSING.seed + 101);
  const out = [];
  const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
  const tries = Math.round((W * D) / DRESSING.branchTryArea);
  for (let n = 0; n < tries; n++) {
    const x = BOX.x0 + R() * W, z = BOX.z0 + R() * D, r1 = R(), r2 = R(), r3 = R(), r4 = R(), seed = Math.floor(R() * 1e9);
    const log = r1 < DRESSING.branchTryArea / DRESSING.logTryArea;
    if (!forestFloor(x, z)) continue;
    if (trunkNear({ x, z }, log ? 1.6 : 0.6)) continue;
    let yaw = r2 * Math.PI * 2;
    if (log) { const [dx, dz] = downhill(x, z); yaw = Math.atan2(dz, dx) + Math.PI / 2 + (r3 - 0.5) * 0.9; }   // across the slope, mostly
    // (step 1b) branches 0.5-2.2 m (to 3.5 m at step 1, where long thin ones read as cracks across the slope in F96)
    const len = log ? 2.4 + 2.6 * r4 : 0.5 + 1.7 * Math.pow(r4, 1.6);
    const r = log ? 0.11 + 0.11 * r3 : 0.025 + 0.035 * r3;
    out.push(Object.freeze({ kind: log ? 'log' : 'branch', x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(3), len: +len.toFixed(2), r: +r.toFixed(3), seed }));
  }
  _fallen = Object.freeze(out);
  return _fallen;
}

/* ------------------------------------------------------------------ geometry */

/** The output buffers (indexed): the page allocates them once and the builder fills them. */
export function dressingBuffers(maxVerts = 90000, maxTris = 150000) {
  return { position: new Float32Array(maxVerts * 3), normal: new Float32Array(maxVerts * 3), color: new Float32Array(maxVerts * 3),
    uv: new Float32Array(maxVerts * 2), moss: new Float32Array(maxVerts), index: new Uint32Array(maxTris * 3), verts: 0, tris: 0, maxVerts, maxTris, full: false };
}

const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A tube along `pts` (centre points), radius per point, `sides` round; capped at the start if `cap`. Bark texture
 * positions in tiles round and along. Returns false when the buffers are full.
 */
function tube(o, pts, radii, sides, col, mossK, cap = false) {
  const n = pts.length;
  if (o.verts + n * (sides + 1) + 2 > o.maxVerts || o.tris + (n - 1) * sides * 2 + sides > o.maxTris) { o.full = true; return false; }
  const base = o.verts;
  let ref = [0, 1, 0];
  let along = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], b = pts[Math.max(0, i - 1)];
    const dir = norm([q[0] - b[0], q[1] - b[1], q[2] - b[2]]);
    if (Math.abs(dir[0] * ref[0] + dir[1] * ref[1] + dir[2] * ref[2]) > 0.95) ref = [1, 0, 0];
    const u = norm(cross(dir, ref)), w = cross(dir, u);
    if (i > 0) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    const r = radii[i];
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nx = u[0] * c + w[0] * s, ny = u[1] * c + w[1] * s, nz = u[2] * c + w[2] * s;
      const v = o.verts++;
      o.position[v * 3] = p[0] + nx * r; o.position[v * 3 + 1] = p[1] + ny * r; o.position[v * 3 + 2] = p[2] + nz * r;
      o.normal[v * 3] = nx; o.normal[v * 3 + 1] = ny; o.normal[v * 3 + 2] = nz;
      o.color[v * 3] = col[0]; o.color[v * 3 + 1] = col[1]; o.color[v * 3 + 2] = col[2];
      o.uv[v * 2] = (k / sides) * (2 * Math.PI * Math.max(r, 0.02)) / BARK.tile[0] * 2.5; o.uv[v * 2 + 1] = along / BARK.tile[1] * 2.5;
      o.moss[v] = mossK;
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
    const a = base + i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1;
    o.index[o.tris * 3] = a; o.index[o.tris * 3 + 1] = c; o.index[o.tris * 3 + 2] = b; o.tris++;
    o.index[o.tris * 3] = b; o.index[o.tris * 3 + 1] = c; o.index[o.tris * 3 + 2] = d; o.tris++;
  }
  if (cap) {
    // the broken end: a fan to a point pushed a little out of the tube
    const p = pts[0], q = pts[1], dir = norm([p[0] - q[0], p[1] - q[1], p[2] - q[2]]);
    const v = o.verts++, r = radii[0];
    o.position[v * 3] = p[0] + dir[0] * r * 0.25; o.position[v * 3 + 1] = p[1] + dir[1] * r * 0.25; o.position[v * 3 + 2] = p[2] + dir[2] * r * 0.25;
    o.normal[v * 3] = dir[0]; o.normal[v * 3 + 1] = dir[1]; o.normal[v * 3 + 2] = dir[2];
    o.color[v * 3] = col[0] * 1.25; o.color[v * 3 + 1] = col[1] * 1.15; o.color[v * 3 + 2] = col[2];
    o.uv[v * 2] = 0.5; o.uv[v * 2 + 1] = 0; o.moss[v] = 0;
    for (let k = 0; k < sides; k++) { o.index[o.tris * 3] = v; o.index[o.tris * 3 + 1] = base + k; o.index[o.tris * 3 + 2] = base + k + 1; o.tris++; }
  }
  return true;
}

/** A lumpy icosahedron (42 vertices, 80 triangles), unit radius: the moss cushion's shape. */
const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  const f0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = new Map(), f = [];
  const m = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(k)) { const p = v[a], q = v[b]; v.push(norm([p[0] + q[0], p[1] + q[1], p[2] + q[2]])); mid.set(k, v.length - 1); } return mid.get(k); };
  for (const [a, b, c] of f0) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); f.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return { v, f };
})();

/**
 * A moss cushion: a low lumpy mound, `r` across (m), `h` tall, its middle at (x, y, z) (the half under y is hidden in
 * whatever it sits on), tipped by (tx, tz).
 */
function cushion(o, x, y, z, r, h, seed, tx = 0, tz = 0) {
  if (o.verts + ICO.v.length > o.maxVerts || o.tris + ICO.f.length > o.maxTris) { o.full = true; return false; }
  const base = o.verts, s1 = seed * 0.37, s2 = seed * 0.11;
  for (const p of ICO.v) {
    const k = 1 + 0.22 * Math.sin(p[0] * 4.1 + s1) * Math.sin(p[2] * 3.7 + s2) + 0.12 * Math.sin(p[0] * 9 + p[2] * 8 + s1 * 2);
    let lx = p[0] * r * k, ly = p[1] * h * (0.85 + 0.3 * k), lz = p[2] * r * k;
    ly += lx * tx + lz * tz;
    const v = o.verts++;
    o.position[v * 3] = x + lx; o.position[v * 3 + 1] = y + ly; o.position[v * 3 + 2] = z + lz;
    // the mound's normal: the ellipsoid's, flattened toward up (a cushion is lit mostly from above)
    const nn = norm([p[0] / r * h, p[1] + 0.6, p[2] / r * h]);
    o.normal[v * 3] = nn[0]; o.normal[v * 3 + 1] = nn[1]; o.normal[v * 3 + 2] = nn[2];
    const sh = 0.7 + 0.3 * Math.max(0, p[1]);
    o.color[v * 3] = sh; o.color[v * 3 + 1] = sh; o.color[v * 3 + 2] = sh;
    o.uv[v * 2] = 0; o.uv[v * 2 + 1] = 0; o.moss[v] = 1;
  }
  for (const [a, b, c] of ICO.f) { o.index[o.tris * 3] = base + a; o.index[o.tris * 3 + 1] = base + b; o.index[o.tris * 3 + 2] = base + c; o.tris++; }
  return true;
}

/** One laurel's surface roots (and the moss cushions between them), on the drawn ground. */
function treeRoots(o, t, index, ground) {
  const R = rng(DRESSING.seed * 31 + index * 7919);
  const sc = t.height / LAUREL.height;
  const C = DRESSING.roots;
  const n = C.min + Math.floor(R() * (C.max - C.min + 1));
  const [dx, dz] = downhill(t.x, t.z);
  const down = Math.atan2(dz, dx);
  const a0 = R() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    // spread round the foot, but the longest run downhill (a root on a slope reaches out downhill)
    let a = a0 + (i / n) * Math.PI * 2 + (R() - 0.5) * 0.7;
    const dd = Math.cos(a - down);
    const len = (C.len[0] + (C.len[1] - C.len[0]) * R()) * sc * (0.75 + 0.45 * Math.max(0, dd));
    const r0 = (C.r[0] + (C.r[1] - C.r[0]) * R()) * sc;
    const pts = [], radii = [];
    const SEG = 6, start = 0.28 * sc;
    let x = t.x + Math.cos(a) * start, z = t.z + Math.sin(a) * start;
    for (let k = 0; k <= SEG; k++) {
      const f = k / SEG;
      if (k > 0) { a += (R() - 0.5) * 0.5; const st = len / SEG; x += Math.cos(a) * st; z += Math.sin(a) * st; }
      const r = r0 * (1 - 0.72 * f);
      // it leaves the foot standing a little proud of the ground, runs along it, and dives in at its end
      const lift = r * (0.7 - 1.6 * f * f) + (k === 0 ? 0.08 * sc : 0);
      pts.push([x, ground(x, z) + lift, z]); radii.push(r);
    }
    if (!tube(o, pts, radii, 5, DRESSING_COLOURS.root, 0.15, false)) return;
    // a moss cushion in the crook between two roots, now and then
    if (R() < 0.45) {
      const b = a0 + ((i + 0.5) / n) * Math.PI * 2, d = 0.45 * sc + 0.35 * R();
      const cx = t.x + Math.cos(b) * d, cz = t.z + Math.sin(b) * d;
      cushion(o, cx, ground(cx, cz) - 0.03, cz, (0.18 + 0.22 * R()) * sc, 0.07 + 0.06 * R(), index + i);
    }
  }
}

/** A fallen branch: a crooked stick lying on the ground with two to four twigs. */
function branch(o, f, ground) {
  const R = rng(f.seed);
  const SEG = 6, pts = [], radii = [];
  let a = f.yaw, x = f.x - Math.cos(a) * f.len / 2, z = f.z - Math.sin(a) * f.len / 2;
  const at = [];
  for (let k = 0; k <= SEG; k++) {
    if (k > 0) { a += (R() - 0.5) * 0.35; x += Math.cos(a) * f.len / SEG; z += Math.sin(a) * f.len / SEG; }
    const r = f.r * (1 - 0.55 * (k / SEG));
    pts.push([x, ground(x, z) + r * 0.55, z]); radii.push(r); at.push(a);
  }
  if (!tube(o, pts, radii, 5, DRESSING_COLOURS.branch, 0.05, true)) return;
  const twigs = 3 + Math.floor(R() * 3);
  for (let i = 0; i < twigs; i++) {
    const k = 1 + Math.floor(R() * (SEG - 1)), side = R() < 0.5 ? -1 : 1;
    // a twig lies on the ground too, one in three lifting a hand's breadth at its tip (at step 1 a twig held level off a
    // steep slope stood up out of it like a stick in F70)
    const b = at[k] + side * (0.45 + 0.5 * R()), L = f.len * (0.2 + 0.25 * R()), lift = R() < 0.35 ? 0.1 : 0;
    const p0 = pts[k], tp = [], tr = [];
    for (let j = 0; j <= 3; j++) {
      const s = (j / 3) * L, tx = p0[0] + Math.cos(b) * s, tz = p0[2] + Math.sin(b) * s;
      tp.push([tx, ground(tx, tz) + radii[k] * 0.45 + lift * (j / 3) * (j / 3), tz]); tr.push(radii[k] * 0.5 * (1 - 0.6 * (j / 3)));
    }
    if (!tube(o, tp, tr, 4, DRESSING_COLOURS.branch, 0.05, false)) return;
  }
}

/** A fallen log: thick, both ends broken, sunk a little, moss along its top and a cushion or two on it. */
function log(o, f, ground) {
  const R = rng(f.seed);
  const SEG = 6, pts = [], radii = [];
  const a = f.yaw;
  let x = f.x - Math.cos(a) * f.len / 2, z = f.z - Math.sin(a) * f.len / 2;
  for (let k = 0; k <= SEG; k++) {
    if (k > 0) { x += Math.cos(a) * f.len / SEG; z += Math.sin(a) * f.len / SEG; }
    const r = f.r * (1 - 0.18 * (k / SEG)) * (0.93 + 0.14 * R());
    pts.push([x, ground(x, z) + r * 0.6, z]); radii.push(r);
  }
  if (!tube(o, pts, radii, 8, DRESSING_COLOURS.log, 0.55, true)) return;
  // the far end broken too (a tube's cap is at its start: draw the end as a short stub turned round)
  tube(o, [pts[SEG], pts[SEG - 1]], [radii[SEG], radii[SEG - 1]], 8, DRESSING_COLOURS.log, 0.55, true);
  const n = 1 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) {
    const k = 1 + Math.floor(R() * (SEG - 1)), p = pts[k];
    cushion(o, p[0], p[1] + radii[k] * 0.75, p[2], radii[k] * (1.0 + 0.6 * R()), radii[k] * 0.45, f.seed % 997 + i);
  }
}

/** The rock's height (m) above the ground once sunk, for the moss cushion on its top. ROCK_SIZE: the meshes' [x, y, z]. */
export function rockTop(rk, size) {
  const k = rk.len / Math.max(size[0], size[2]);
  return size[1] * k * rk.yStretch * (1 - rk.sink);
}

/**
 * Fill `o` with the dressing within `radius` m of (cx, cz): roots of every laurel, the fallen wood, the moss cushions
 * (between roots, on logs, on rock tops). `ground(x, z)` is the drawn ground. `rockSizes`: the rock meshes' sizes (the
 * page reads them from the mesh file); without them no cushion goes on a rock. Returns `o` (o.verts, o.tris set).
 */
export function dressingGeometry(cx, cz, radius, ground, o, rockSizes = null) {
  o.verts = 0; o.tris = 0; o.full = false;
  const r2 = radius * radius;
  FOREST.trees.forEach((t, i) => {
    if (t.species !== 'laurel' || o.full) return;
    if ((t.x - cx) ** 2 + (t.z - cz) ** 2 > r2) return;
    treeRoots(o, t, i, ground);
  });
  for (const f of fallenPlaces()) {
    if (o.full) break;
    if ((f.x - cx) ** 2 + (f.z - cz) ** 2 > r2) continue;
    if (f.kind === 'log') log(o, f, ground); else branch(o, f, ground);
  }
  if (rockSizes) {
    rockPlaces().forEach((rk, i) => {
      if (o.full || rk.moss < 0.6 || rk.len < 0.6) return;
      if ((rk.x - cx) ** 2 + (rk.z - cz) ** 2 > r2) return;
      const top = rockTop(rk, rockSizes[rk.kind]);
      const g = ground(rk.x, rk.z) - 0.04;
      cushion(o, rk.x, g + top * 0.9, rk.z, rk.len * (0.16 + 0.12 * rk.moss), Math.max(0.04, top * 0.16), i * 13, rk.tiltX * 0.6, rk.tiltZ * 0.6);
    });
  }
  return o;
}
