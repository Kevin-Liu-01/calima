/**
 * THE WEST WALL'S ROCK (M4 wave 2 look, fix round after the 4f43c9b1 check). The check read F82 as "a striped cake": six
 * flat, even bands with clean lines and straight-cut ends. This file turns the one cliff face of pinned-layout.js (WALL)
 * into rock, still as six band meshes (blockout-strata1..6, the names F82's subject check looks for):
 *
 *   - each band has its own surface, pushed in and out of the face (`d`, m; + = out toward the sea):
 *       basalt (bands 1 and 5)  columns 1.1-2.5 m wide with dark vertical joints between them; some columns broken
 *                               back above a height, so short ledges cast shadow
 *       ash (bands 2 and 6)     soft rock: gullies worn down it (deeper low in the band) and gentle bedding ribs
 *       scoria (band 3)         lumpy clinker
 *       tuff (band 4, the discs') big blocks 3.5-6.5 m with joints; flat for 1.3 m round each disc so each sits on rock
 *   - colour varies inside every band (vertex colours): per-column tone, dark cracks and gullies, darker under any lip
 *     that stands out over a band, pale dust on ledges and at the foot, dark streaks running down the face, broad patches;
 *   - the top edge is ragged, and at both ends the face crumbles, goes dusty and sinks under rubble;
 *   - talus (fallen rocks) along the foot, in heaps at both ends and along the ends' top edge, so the wall runs out into
 *     the slope instead of stopping at a clean diagonal cut.
 *
 * Every number here only moves the drawn face: the discs, their cables and the wall data (pinned-layout.js) are as before.
 * The outward push is capped per band so no band ever reaches a cable (cables hang 0.7 m out from the plain face) and is
 * damped to nothing round each disc.
 */
import * as THREE from 'three';
import { WALL, STRATA, RELIEF, FOOT_Y, ANCHORS, END_M, WALL_Z0, WALL_Z1, faceX } from '../sites/pinned-layout.js';

/* --------------------------------------------------------------------------------------------- noise ---- */
function hash(a, b, s) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
/** smooth value noise in 2-D, 0..1 */
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
function fbm(x, y, s, oct = 3) {
  let v = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { v += amp * vnoise(x * f, y * f, s + i * 17); n += amp; amp *= 0.5; f *= 2.03; }
  return v / n;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, t) => fade(clamp((t - a) / (b - a), 0, 1));

/* ------------------------------------------------------------------------------------- the face's rock ---- */
const ROCK = Object.freeze(['basalt', 'ash', 'scoria', 'tuff', 'basalt', 'ash']);
/** The most each band may stand out past its plain face (m): no band reaches a cable (0.7 m out) or swallows a disc. */
const OUT_MAX = Object.freeze([0.3, 0.6, 0.35, 0.4, 0.25, 0.6]);
/** Rows up each band about this far apart (m), and columns along the wall about this far apart (m). */
const ROW_M = 0.42, COL_M = 0.45;
/** Joint grooves: this wide each side of the joint line (m) and this deep (m). */
const GROOVE = Object.freeze({ basalt: [0.15, 0.32], tuff: [0.2, 0.22] });

/**
 * The joint lines along z of a jointed band. (Eye round, 21066b1c: "the bottom band is the same column pattern all the
 * way along" and "the cream band repeats one block shape": even joints read as tiles.) Basalt: columns 0.8-3 m wide,
 * but only inside a few COLONNADE stretches (colonnade(z) near 1); between them the basalt is massive and blocky and its
 * joints barely show. Tuff: few joints, 7-20 m apart (TUFF_JOINTS: each slants and runs only part of the band's height).
 */
function jointLines(k) {
  const [a, b] = ROCK[k] === 'basalt' ? [0.8, 3.0] : [7, 20];
  const out = []; let z = WALL_Z0 - 3, i = 0;
  while (z < WALL_Z1 + 3) { out.push(z); const u = hash(i++, k, 7); z += a + (b - a) * u * u; }
  return out;
}
const JOINTS = ROCK.map((r, k) => (r === 'basalt' ? jointLines(k) : null));
/** How much of a column pattern shows at z in basalt band k (0: massive rock, 1: clear columns). */
const colonnade = (z, k) => smooth(0.5, 0.68, vnoise(z / 17 + 3 * k, 0.5, 301 + k));
/** Tuff joints: { z, slope (dz per m up), ya, yb (0..1 of the band), depth }. */
const TUFF_JOINTS = Object.freeze(ROCK.map((r, k) => (r !== 'tuff' ? null : jointLines(k).map((z, i) => {
  const ya = 0.45 * hash(i, k, 311), yb = ya + 0.35 + 0.6 * hash(i, k, 313);
  return Object.freeze({ z, slope: (hash(i, k, 315) - 0.5) * 0.7, ya, yb: Math.min(1.05, yb), depth: 0.1 + 0.18 * hash(i, k, 317) });
}))));

/**
 * GULLIES (R-M4-29, the film at 73b10a54: from the bench the wall still read as an even layer cake). Rain has cut
 * channels down the face: each gully is a groove 1.4-2.6 m wide, 0.7-1.6 m deep at the top, fading out a few metres
 * above the foot, with a notch in the top edge over it. Inside the anchors' stretch (z -142.5 to -82.5) a gully runs
 * only half-way between two discs, and fades to nothing within 0.6 m of a disc's rim in the discs' band, so every disc
 * still sits on the plain face. A gully only cuts IN, so no rock comes nearer a cable.
 */
export const GULLIES = Object.freeze((() => {
  const out = [];
  const zs = ANCHORS.map((a) => a.z).sort((p, q) => p - q);
  /* (M4 build-out 3, the round 2 check: "the wall is still a flat layer cake from the beauty lens". At ef0f1334 only four of
   * the discs' eleven gaps had a gully, 1.4-1.9 m wide and darkened by a fifth: from 85 m none of them read. Now about two
   * gaps in three carry one, and each cuts a reach of its own: the bands BELOW the discs (from the discs' band down to a fan
   * at the foot), the bands ABOVE them (from the top down to the brow), or both, so no two neighbours repeat. `y0`, `y1`:
   * the heights it cuts between (m); a gully that reaches the top notches it) */
  const BELOW = Object.freeze([FOOT_Y, 25.6]), ABOVE = Object.freeze([30.6, 99]), BOTH = Object.freeze([FOOT_Y, 99]);
  const mids = [];
  zs.slice(1).forEach((z1, i) => {
    const z = (z1 + zs[i]) / 2, h = hash(i, 4, 201);
    if (h < 0.3) return;
    const r = hash(i, 10, 219), reach = r < 0.45 ? BELOW : r < 0.72 ? ABOVE : BOTH;
    mids.push({ z: z + (hash(i, 6, 213) - 0.5) * 0.5, reach, w: hash(i, 7, 215) });
  });
  for (let z = WALL_Z0 + 6; z < WALL_Z1 - 4; z += 9 + 16 * hash(Math.round(z * 10), 1, 203)) if (z < zs[0] - 2.5 || z > zs[zs.length - 1] + 2.5) mids.push({ z, reach: BOTH, w: 0.5 });
  mids.sort((p, q) => p.z - q.z).forEach(({ z, reach, w }, i) => {
    const inAnchors = z > zs[0] && z < zs[zs.length - 1];
    // (M4 build-out 2 fix round, the blind judge's fix 1: "cut 2-3 gullies through the bands". A gully outside the
    // anchors' stretch where the wall stands full height is a GREAT gully: 4-5 m wide, cut 2.6-3.4 m into the face, with
    // a deep V in the top edge, so the wall reads as rock cut by water, not a slab. The others cut deeper too (x GULLY_GAIN
    // outside the discs' band))
    const fromEnd = Math.min(z - WALL_Z0, WALL_Z1 - z), great = !inAnchors && fromEnd > 20;
    out.push(Object.freeze(great
      ? { z, great: true, half: 2.0 + 0.6 * hash(i, 2, 205), depth: 2.6 + 0.8 * hash(i, 3, 207), notch: 2.0 + 1.0 * hash(i, 5, 209), y0: reach[0], y1: reach[1] }
      // (bo3: inside the discs' stretch 1.8-2.6 m wide and 1.3-2.3 m deep away from the discs' band, was 1.4-1.9 and 0.7-1.6)
      : { z, great: false, half: inAnchors ? (reach[1] < 30 ? 1.15 : 0.9) + 0.4 * w : 0.8 + 0.6 * hash(i, 2, 205), depth: (inAnchors ? 1.3 : 0.7) + (inAnchors ? 1.0 : 0.9) * hash(i, 3, 207), notch: 0.4 + 1.1 * hash(i, 5, 209), y0: reach[0], y1: reach[1] }));
  });
  return out;
})());
/** The lesser gullies cut this much deeper than they did, outside the discs' band. */
const GULLY_GAIN = 1.5;
/** (bo3) A gully's floor is this much darker (0.2 at ef0f1334), and its face this much washed toward GULLY_WASH. */
const GULLY_DARK = 0.55, GULLY_WASH_K = 0.7;   // (bo3 step 2: 0.5, 0.45 at 062bcb43: the bands' stripes still ran on through each gully)
const ANCHOR_BAND_K = 3;
/** How much of the nearest gully is at z (0..1, its cross-section) and that gully. */
// (bo3 fix round, the blind judge's fix 2: "cut the gullies into the shape as real notches with their own shadow, not dark
// streaks". The cross-section was (1 - t^2)^2, a soft trough that read as a smear: now a notch, a flat floor over the
// middle 40 % and steep walls (t 0.42-0.95); `wall` is how much of a wall is at z, `side` which one: the wall on the
// gully's -z side faces +z, away from the sun's north, and is drawn in its own shade)
function gullyAt(z) {
  let best = 0, g0 = null, t0 = 1;
  for (const g of GULLIES) {
    const t = Math.abs(z - g.z) / g.half;
    if (t < 1) { const p = 1 - smooth(0.42, 0.95, t); if (p > best) { best = p; g0 = g; t0 = t; } }
  }
  const wall = g0 ? smooth(0.32, 0.55, t0) * (1 - smooth(0.9, 1.0, t0)) : 0;
  return { p: best, g: g0, wall, side: g0 ? Math.sign(z - g0.z) : 0 };
}

/** Where z falls between two joints: the column's index, its place across (0..1) and the distance to the nearer joint. */
function between(J, z) {
  let lo = 0, hi = J.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (J[m] <= z) lo = m; else hi = m; }
  const w = J[hi] - J[lo];
  return { j: lo, u: (z - J[lo]) / w, e: Math.min(z - J[lo], J[hi] - z) };
}

/**
 * The band's surface at (z, y): { d, m, warm }. d: out of its plain face (m); m: how light (x the band's colour); warm:
 * a slight warm or cool shift (+-).
 */
function surface(k, z, y) {
  const [b0, b1] = STRATA[k], tt = clamp((y - b0) / (b1 - b0), 0, 1);
  let d = 0, m = 1, warm = 0;
  const rock = ROCK[k];
  if (rock === 'basalt') {
    const { j, u, e } = between(JOINTS[k], z);
    const [gw, gd] = GROOVE.basalt;
    const col = colonnade(z, k);
    const broken = hash(j, k, 2) < 0.3, yb = b0 + (0.25 + 0.55 * hash(j, k, 3)) * (b1 - b0);
    // columns where `col` is high; massive blocky rock elsewhere (big lumps and a few rough horizontal cracks)
    const cols = (hash(j, k, 1) - 0.5) * 0.36 + 0.09 * (1 - (2 * u - 1) ** 2) - gd * Math.max(0, 1 - e / gw) - (broken && y > yb ? 0.22 + 0.12 * hash(j, k, 5) : 0);
    const crack = Math.max(0, 1 - Math.abs(y - (b0 + (b1 - b0) * (0.3 + 0.4 * vnoise(z * 0.07, k, 321)))) / 0.12) * smooth(0.45, 0.6, vnoise(z * 0.2, k, 323));
    const mass = 0.34 * (fbm(z * 0.22, y * 0.3, 325 + k) - 0.5) - 0.18 * crack;
    d = col * cols + (1 - col) * mass + 0.05 * (vnoise(z * 1.7, y * 1.7, 11 + k) - 0.5);
    const mc = (0.8 + 0.32 * hash(j, k, 4)) * (0.5 + 0.5 * Math.min(1, e / gw)) * (broken && y > yb ? 0.86 : 1);
    const mm = (0.82 + 0.3 * fbm(z * 0.1, y * 0.25, 327 + k)) * (1 - 0.45 * crack);
    m = col * mc + (1 - col) * mm;
    warm = (hash(j, k, 6) - 0.5) * 0.06 * col;
  } else if (rock === 'ash') {
    const g = smooth(0.58, 0.82, vnoise(z * 0.3 + 13 * k, 0.5, 21 + k));
    // beds of uneven thickness that pinch and swell along the wall (not a regular rib)
    const bed = 2 * vnoise(z * 0.04, y * 0.75, 3 + k) - 1;
    d = -0.55 * g * (0.45 + 0.55 * (1 - tt)) + 0.05 * bed + 0.22 * (fbm(z * 0.6, y * 0.6, 31 + k) - 0.5) + 0.1 * (vnoise(z * 1.6, y * 1.6, 37 + k) - 0.5);
    m = (0.84 + 0.26 * fbm(z * 0.12, y * 0.2, 41 + k)) * (1 - 0.36 * g) * (1 + 0.06 * bed);
    // thin dark partings between the ash's beds (two or three a band, wandering a little up and down along the wall)
    const ph = (y - b0 + 0.5 * (vnoise(z * 0.05, k, 331) - 0.5)) / (0.9 + 0.5 * vnoise(z * 0.03, k, 333));
    const parting = Math.max(0, 1 - Math.abs(ph - Math.round(ph)) / 0.09) * smooth(0.3, 0.55, vnoise(z * 0.09, Math.round(ph), 335 + k));
    m *= 1 - 0.4 * parting;
    d -= 0.06 * parting;
    warm = 0.05 * (fbm(z * 0.08, y * 0.3, 45 + k) - 0.5);
  } else if (rock === 'scoria') {
    const n1 = fbm(z * 0.45, y * 0.55, 51), n2 = vnoise(z * 1.4, y * 1.4, 53);
    d = 0.55 * (n1 - 0.5) + 0.24 * (n2 - 0.5);
    m = 0.7 + 0.5 * n1;
    warm = 0.08 * (n1 - 0.5);
  } else {
    // few joints, slanting, each running only part of the band's height (even blocks read as tiles at 21066b1c)
    let groove = 0, jd = 0;
    for (const J of TUFF_JOINTS[k]) {
      const zj = J.z + J.slope * (y - b0);
      if (Math.abs(z - zj) > 0.6) continue;
      const span = smooth(J.ya - 0.05, J.ya + 0.05, tt) * (1 - smooth(J.yb - 0.05, J.yb + 0.05, tt));
      const g = Math.max(0, 1 - Math.abs(z - zj) / 0.35) * span;
      if (g > groove) { groove = g; jd = J.depth; }
    }
    d = 0.3 * (fbm(z * 0.18, y * 0.22, 61) - 0.5) + 0.12 * (fbm(z * 0.7, y * 0.7, 62) - 0.5) - jd * groove;
    m = (0.84 + 0.26 * fbm(z * 0.09, y * 0.12, 63)) * (1 - 0.4 * groove);
    // flat round each disc: the disc's back sits on the plain face (0.15 m in from its centre)
    let damp = 1;
    for (const a of ANCHORS) { const dd = Math.hypot(z - a.z, y - a.y); if (dd < a.r + 1.4) damp = Math.min(damp, smooth(a.r + 0.15, a.r + 1.3, dd)); }
    d *= damp;
  }
  // the gullies: cut in, deepest high up, fading out 2-8 m over the foot (into its fan); darker inside (damp, and in shade)
  let gk = 0;
  {
    const { p, g, wall, side } = gullyAt(z);
    if (p > 0 || wall > 0) {
      // (bo3) only over the gully's own reach (y0 to y1), fading over a metre and a half at each end
      let k01 = p * smooth(FOOT_Y + 2, FOOT_Y + 8, y) * smooth(g.y0 - 1.5, g.y0 + 1.5, y) * (1 - smooth(g.y1 - 1.5, g.y1 + 1.5, y));
      if (k === 3) for (const a of ANCHORS) { const dd = Math.hypot(z - a.z, y - a.y); if (dd < a.r + 1.2) k01 *= smooth(a.r + 0.6, a.r + 1.2, dd); }
      d -= g.depth * (k === ANCHOR_BAND_K || g.great ? 1 : GULLY_GAIN) * k01 * (0.75 + 0.25 * vnoise(z * 2, y * 0.4, 211));
      // (bo3: a fifth darker at ef0f1334 did not read from the bench; the gully's floor is in shade and wet, and its walls
      // are washed with what comes down it: GULLY_WASH in at())
      m *= 1 - GULLY_DARK * k01 * (0.8 + 0.2 * vnoise(z * 1.3, y * 0.5, 215));
      // (fix round) the notch's walls: the one turned from the sun in its own shade, the other a step darker than the face
      const kw = wall * smooth(FOOT_Y + 2, FOOT_Y + 8, y) * smooth(g.y0 - 1.5, g.y0 + 1.5, y) * (1 - smooth(g.y1 - 1.5, g.y1 + 1.5, y));
      m *= 1 - kw * (side < 0 ? 0.5 : 0.18);
      gk = k01;
    }
  }
  // streaks running down the face (all bands), broad patches
  const s = vnoise(z * 0.75 + 5, y * 0.06, 81);
  m *= 1 - 0.24 * Math.max(0, s - 0.55) / 0.45;
  m *= 0.9 + 0.2 * fbm(z * 0.05, y * 0.07, 83, 2);
  return { d, m, warm, gk };
}

/* ---------------------------------------------------------------------------------- along the wall ---- */
const STEP = WALL.length > 1 ? WALL[1].z - WALL[0].z : 2.5;
/** A wall column's value at any z: Catmull-Rom through the 2.5 m columns (no kinks every 2.5 m). */
function along(z, get) {
  const t = (z - WALL[0].z) / STEP, i = Math.floor(t), u = t - i, n = WALL.length;
  const v = (q) => get(WALL[clamp(q, 0, n - 1)]);
  const p0 = v(i - 1), p1 = v(i), p2 = v(i + 1), p3 = v(i + 2);
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}

/** The fine columns along z: every COL_M, plus each joint line and a point each side of it (so grooves are crisp). */
function fineZ() {
  const z0 = WALL[0].z, z1 = WALL[WALL.length - 1].z, zs = [];
  for (let z = z0; z <= z1 + 1e-6; z += COL_M) zs.push(z);
  for (let k = 0; k < ROCK.length; k++) {
    const J = JOINTS[k]; if (!J) continue;
    const w = GROOVE[ROCK[k]][0];
    for (const j of J) for (const z of [j - w, j, j + w]) if (z > z0 && z < z1) zs.push(z);
  }
  for (const e of END_BLOCKS) for (const z of [e - 0.03, e + 0.03]) if (z > z0 && z < z1) zs.push(z);
  for (let k = 0; k < ROCK.length; k++) for (const J of TUFF_JOINTS[k] ?? []) {
    const reach = Math.abs(J.slope) * (STRATA[k][1] - STRATA[k][0]) + 0.5;
    for (let z = J.z - reach; z <= J.z + reach; z += 0.2) if (z > z0 && z < z1) zs.push(z);
  }
  for (const B of TOP_BLOCKS) for (const f of [-RISER_M, 0, RISER_M]) { const z = B.a + f; if (z > z0 && z < z1) zs.push(z); }
  for (const g of GULLIES) for (const f of [-1.5, -0.95, -0.75, -0.55, -0.42, -0.2, 0, 0.2, 0.42, 0.55, 0.75, 0.95, 1.5]) { const z = g.z + f * g.half; if (z > z0 && z < z1) zs.push(z); }
  zs.sort((a, b) => a - b);
  const out = [];
  for (const z of zs) if (!out.length || z - out[out.length - 1] > 0.05) out.push(z);
  if (out[out.length - 1] < z1 - 1e-6) out.push(z1);
  return out;
}

/** How near an end (0 inside, 1 at the very end). */
const endness = (z) => 1 - smooth(0, END_M, Math.min(z - WALL_Z0, WALL_Z1 - z));

/**
 * The ends break into blocks 2-3.5 m long, each one's top flat and lower than the next block in (a broken staircase,
 * not a smooth diagonal): the block edges along z in both end zones.
 */
const END_BLOCKS = (() => {
  const out = [];
  for (const [a, b, s] of [[WALL_Z0, WALL_Z0 + END_M, 1], [WALL_Z1 - END_M, WALL_Z1, 2]]) {
    let z = a, i = 0;
    while (z < b) { out.push(z); z += 2 + 1.5 * hash(i++, s, 141); }
    out.push(b);
  }
  return out.sort((p, q) => p - q);
})();
/** The end block z sits in: [from, to] and its index, or null inside the full-height wall. */
function endBlock(z) {
  if (endness(z) <= 0) return null;
  for (let i = 0; i + 1 < END_BLOCKS.length; i++) if (z >= END_BLOCKS[i] && z < END_BLOCKS[i + 1] && END_BLOCKS[i + 1] - END_BLOCKS[i] < 4) return { a: END_BLOCKS[i], b: END_BLOCKS[i + 1], i };
  return null;
}
/**
 * THE BANDS' DRAWN EDGES (eye round, 21066b1c: "dead-parallel stripes ... of the same thickness across the whole wall").
 * The wall's data (pinned-layout.js WALL: cuts every 2.5 m) is unchanged; the drawn boundaries move a lot further from
 * it: the whole stack of beds dips along the wall (DIP m per m) and rolls up and down over 30-50 m (one shared term),
 * and each boundary has its own term on top, so beds thicken, thin and (outside the discs' stretch) pinch out to a
 * thin seam. Inside the discs' stretch every band keeps at least 2 m, and the discs' band holds every disc (its lower
 * edge at most 25.75 m, its upper at least 29.35 m: each disc is 26-29 m).
 */
const DIP = 0.045;
const STACK_AMP = 1.6, OWN_AMP = Object.freeze([0, 1.6, 1.6, 1.0, 1.3, 1.8]), OWN_BIAS = Object.freeze([0, 0.2, -0.2, -0.9, 1.0, 0.4]);
const STRETCH = Object.freeze([Math.min(...ANCHORS.map((a) => a.z)) - 3, Math.max(...ANCHORS.map((a) => a.z)) + 3]);
const n11 = (v) => 2 * v - 1;
/**
 * FAULTS AT THE GULLIES (bo3 step 2: at 062bcb43 the gullies read as dark streaks but every band still ran unbroken
 * from end to end, the layer cake). Water cuts its gullies along the rock's joints and small faults, so the beds do not
 * line up across a gully: between each pair of gullies the whole stack of beds stands up to FAULT m higher or lower
 * than its neighbours, the step made inside the gully (where it is dark and washed). The discs' rules still hold after.
 */
const FAULT = 1.0;
/**
 * (bo3 fix round, the blind judge's fix 2: "the six bands are still parallel, ruler-even stripes ... let the bands tilt a
 * few degrees"). Each fault block between two gullies is also tilted its own way, up to TILT m per m (about 5 deg), about
 * its own middle, so the beds of neighbouring blocks meet each gully at different slopes as well as heights. Outside the
 * discs' stretch the steps are up to FAULT_OUT m.
 */
const TILT = 0.085, FAULT_OUT = 1.8;
const BLOCK_MID = Object.freeze(GULLIES.map((g, i) => ((i === 0 ? WALL_Z0 : GULLIES[i - 1].z) + g.z) / 2).concat([(GULLIES[GULLIES.length - 1].z + WALL_Z1) / 2]));
function faultAt(z) {
  const inS = (zz) => zz > Math.min(...ANCHORS.map((a) => a.z)) - 3 && zz < Math.max(...ANCHORS.map((a) => a.z)) + 3;
  const off = (i) => (i === 0 ? 0 : (hash(i, 12, 221) - 0.5) * 2 * (inS(BLOCK_MID[i]) ? FAULT : FAULT_OUT));
  const tilt = (i) => (hash(i, 14, 225) - 0.5) * 2 * TILT * (z - BLOCK_MID[i]);
  let v = off(0) + tilt(0);
  GULLIES.forEach((g, i) => { v += (off(i + 1) + tilt(i + 1) - off(i) - tilt(i)) * smooth(g.z - 0.6 * g.half, g.z + 0.6 * g.half, z); });
  return v;
}
function drawnCuts(z, data) {
  const stack = STACK_AMP * n11(0.7 * vnoise(z / 46, 0.5, 151) + 0.3 * vnoise(z / 19, 1.5, 151)) + DIP * (z + 112.5) + faultAt(z);
  const c = data.map((v, k) => (k === 0 ? v : v + stack + OWN_BIAS[k] + OWN_AMP[k] * n11(0.65 * vnoise(z / 31 + 7 * k, k, 153) + 0.35 * vnoise(z / 11 + 3 * k, k, 155)) + 0.07 * n11(vnoise(z * 2.3, k, 157))));
  // how strictly the discs' rules hold here: 1 inside the stretch, fading to 0 over 8 m beyond it
  const inS = 1 - smooth(0, 8, Math.max(STRETCH[0] - z, z - STRETCH[1], 0));
  const minT = 0.25 + 1.75 * inS;
  if (inS > 0) {
    c[3] = c[3] + Math.max(0, c[3] - 25.75) * -inS;
    c[4] = c[4] + Math.max(0, 29.35 - c[4]) * inS;
    for (let k = 2; k >= 1; k--) c[k] = Math.min(c[k], c[k + 1] - minT);
  }
  for (let k = 1; k < c.length; k++) c[k] = Math.max(c[k], c[k - 1] + minT);
  return c;
}

/**
 * THE TOP EDGE (eye round, 21066b1c: "a top edge of regular round bumps, like a pie crust"): broken ledges. The top runs
 * in blocks 2.5-8 m long, each dropped by its own 0.1-1.3 m under the wall's line, with a short sloping riser between
 * neighbours; on about half the blocks the top metre stands out as a dark cap of harder rock, 0.5-1.3 m proud of the face,
 * so its underside is in shadow.
 */
const TOP_BLOCKS = (() => {
  const out = []; let z = WALL_Z0 - 4, i = 0;
  while (z < WALL_Z1 + 4) {
    const len = 2.5 + 5.5 * hash(i, 1, 341);
    out.push(Object.freeze({ a: z, b: z + len, drop: 0.1 + 1.2 * hash(i, 2, 343) ** 2, tilt: (hash(i, 5, 351) * 2 - 1) * 0.55, cap: hash(i, 3, 345) < 0.55 ? 0.5 + 0.8 * hash(i, 4, 347) : 0, i }));
    z += len; i++;
  }
  return out;
})();
// (0.6 at 17b6f251, with flat block tops: from F83 the top read as cardboard battlements. Each block's top now tilts by
// up to 0.55 m end to end and the riser between blocks is a 1.5 m slope, so the top is broken ledges, not crenels)
const RISER_M = 1.5;
function topBlock(z) {
  let lo = 0, hi = TOP_BLOCKS.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TOP_BLOCKS[m].a <= z) lo = m; else hi = m; }
  return TOP_BLOCKS[lo];
}
/** The top's drop under the wall's line at z, and how far the cap stands out there (m). */
function topAt(z) {
  const B = topBlock(z), i = B.i;
  const prev = TOP_BLOCKS[i - 1], next = TOP_BLOCKS[i + 1];
  const tilt = (b) => b.tilt * ((z - b.a) / Math.max(1e-3, b.b - b.a) - 0.5);
  let drop = B.drop + tilt(B), cap = B.cap;
  if (next && z > B.b - RISER_M) { const t = smooth(B.b - RISER_M, B.b + RISER_M, z); drop += (next.drop + tilt(next) - B.drop - tilt(B)) * t * 0.5; cap *= 1 - t; }
  if (prev && z < B.a + RISER_M) { const t = 1 - smooth(B.a - RISER_M, B.a + RISER_M, z); drop += (prev.drop + tilt(prev) - B.drop - tilt(B)) * t * 0.5; cap *= 1 - t; }
  return { drop: drop + 0.1 * vnoise(z * 3.1, 2, 349) + 0.18 * vnoise(z * 0.9, 3, 353), cap };
}

/** One fine column: its interpolated wall data and the ragged top. */
function column(z) {
  const x0 = along(z, (c) => c.x0), yBottom = along(z, (c) => c.yBottom), xBack = along(z, (c) => c.xBack);
  const yTop0 = Math.max(FOOT_Y, along(z, (c) => c.yTop));
  const cuts = drawnCuts(z, STRATA.map((_, k) => along(z, (c) => c.cuts[k])));
  const endK = endness(z);
  // the top: small notches everywhere (up to 0.5 m); at the ends each block is bitten down by its own 0.3-2.1 m below
  // the line the end comes down on, so the end is a ragged slope of broken blocks (flat-topped blocks read as a stepped
  // pyramid at 47c94bf2)
  const top = topAt(z);
  let yTop = yTop0 - top.drop;
  // the notch over each gully is a V, twice as wide as the gully (a flat-bottomed notch read as battlements at bdb274f5)
  for (const g of GULLIES) { if (g.y1 < 40) continue; const t = Math.abs(z - g.z) / (2 * g.half); if (t < 1) yTop -= g.notch * (1 - t) * (1 - t * 0.5); }
  const blk = endBlock(z);
  if (blk) yTop -= ((0.3 + 1.8 * hash(blk.i, 1, 143)) + 0.6 * vnoise(z * 1.3, 3, 147)) * Math.min(1, endK * 2);
  yTop = Math.max(FOOT_Y, yTop);
  return { z, x0, yBottom, xBack, yTop, cuts, endK, blk, cap: top.cap * (1 - endK) };
}

/**
 * The wall's drawn top edge as seen from the west: [{ z, y }] along every fine column, from one end to the other (at the
 * ends the top comes down to the foot, so this is the whole outline against what stands behind it). For the DF1 outline
 * count (tools/world/flank-rows.mjs).
 */
export function drawnColumn(z) { const c = column(z); return { z, yTop: c.yTop, cuts: c.cuts.slice(), cap: c.cap }; }
export function topLine() { return fineZ().map((z) => { const c = column(z); return { z, y: c.yTop }; }); }

/* ------------------------------------------------------------------------------------- relief in depth ---- */
/**
 * THE BANDS STAND OUT AND SINK BACK (M4 build-out 2 fix round, the blind judge's fix 1 on F82/F83: "one flat slab with six
 * parallel coloured ribbons and no relief: no ledges, overhangs, columns, gullies or talus, so the low sun has nothing to
 * cast shadows from"). Hard rock weathers proud and soft rock weathers back, so each band is pushed in or out of the face
 * by metres, not centimetres (m; + = out toward the sea):
 *   ash (bands 2 and 6)   set back `ash` / `top` m (deepest under the band above, so it overhangs: a cove)
 *   scoria (band 3)       set back up to `scoria` m, more in some stretches than others (it interfingers with its
 *                         neighbours: sometimes flush, sometimes a deep slot)
 *   tuff (band 4, discs)  unchanged: every disc still sits on the plain face
 *   basalt (band 5)       a BROW over the discs' band, `brow` m proud, each column its own way (a ragged overhang)
 *   basalt (band 1)       unchanged (the cables hang 0.7 m out from the plain face down to the foot)
 * Each depth drifts along the wall over 15-25 m (between `drift` of itself), and shrinks toward the ends. A band set back
 * never goes behind the island's ground (it stops `clear` m short of it). The steps between bands are the lips' faces:
 * a ledge (pale dust) where the band above sits further back, an overhang (dark underneath) where it stands further out.
 */
// (bo3: brow 1.7 at ef0f1334; from the beauty lens its shadow line was a thin seam. 2.5 m proud, its underside a dark band)
export const DEPTH = Object.freeze({ ash: 1.5, scoria: 0.9, brow: 2.5, top: 1.15, drift: Object.freeze([0.45, 1.2]), clear: 0.6 });
/** How far band k stands out (+) or sits back (-) at column c and height y, before the ground's clearance (m). */
function bandDepth(k, c, y, lo, hi) {
  const tt = clamp((y - lo) / Math.max(1e-3, hi - lo), 0, 1);
  const dr = (s, L) => DEPTH.drift[0] + (DEPTH.drift[1] - DEPTH.drift[0]) * (0.7 * vnoise(c.z / L, 0.5, s) + 0.3 * vnoise(c.z / 6.5, 1.5, s + 1));
  const ends = 1 - 0.6 * c.endK;
  if (k === 1) return -DEPTH.ash * dr(401, 21) * (0.55 + 0.45 * tt) * ends;
  if (k === 2) return -DEPTH.scoria * smooth(0.25, 0.75, vnoise(c.z / 15, 2.5, 403)) * dr(405, 9) * ends;
  if (k === 5) return -DEPTH.top * dr(407, 19) * (1 - 0.45 * tt) * ends;
  if (k === 4) {
    const { j } = between(JOINTS[4], c.z);
    const col = colonnade(c.z, 4), per = 1 - col * 0.45 * hash(j, 4, 409);
    // the brow's underside slopes up from the band's foot over 1.4 m (an undercut, not a shelf), clear of the discs
    return DEPTH.brow * dr(411, 17) * per * (0.3 + 0.7 * smooth(0, 1.4, y - lo)) * ends;
  }
  return 0;
}

/* ------------------------------------------------------------------------------------------- colour ---- */
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
/** pale dust (on ledges, at the foot, at the ends) and the soil on the cap */
const DUST = lin(0x8c8172), SOIL = lin(0x6e6253);
/** (bo3) the wash down a gully: dark grey-brown grit and damp */
const GULLY_WASH = lin(0x3f3933);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function tone(base, m, warm) { return [base[0] * m * (1 + warm), base[1] * m, base[2] * m * (1 - warm)]; }

/* ------------------------------------------------------------------------------------------ geometry ---- */
/** An indexed sheet (cols x rows of points, colours beside them) with smooth normals, handed back non-indexed. */
function sheetGeo(P, C, ncol, nrow) {
  const idx = [];
  for (let i = 0; i + 1 < ncol; i++) for (let j = 0; j + 1 < nrow; j++) {
    const a = i * nrow + j, b = (i + 1) * nrow + j, c = (i + 1) * nrow + j + 1, d = i * nrow + j + 1;
    idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const flat = g.toNonIndexed(); g.dispose();
  return flat;
}

/* -------------------------------------------------------------------------------------------- shards ---- */
/**
 * BROKEN ROCK (bo3 fix round, the blind judge's fix 3: "each scree fan is the same handful of round, river-smooth pebbles
 * ... use angular, broken pieces in mixed sizes"). A shard is an icosahedron (20 faces; 80 for the big ones) with each
 * corner pushed in or out by its own amount and two or three flat fracture planes cut through it, so it has sharp edges and
 * flat broken faces; twelve shapes, picked by seed. Faceted (the talus is drawn flat-shaded), and a twentieth of the
 * round lump's triangles, so the talus can hold many more pieces in the same memory.
 */
const _shards = new Map();
function shardGeometry(seed, big) {
  const key = (seed % 12) + (big ? 100 : 0);
  if (_shards.has(key)) return _shards.get(key);
  const g = new THREE.IcosahedronGeometry(1, big ? 1 : 0), pos = g.attributes.position, v = new THREE.Vector3();
  const s = key + 1, planes = [];
  const np = 2 + (hash(s, 1, 601) < 0.5 ? 1 : 0);
  for (let i = 0; i < np; i++) {
    const a = hash(s, 10 + i, 603) * 6.283, b = (hash(s, 20 + i, 605) - 0.35) * 2.2;
    planes.push({ n: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), c: 0.35 + 0.4 * hash(s, 30 + i, 607) });
  }
  const corner = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const k = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
    if (!corner.has(k)) corner.set(k, 0.7 + 0.55 * hash(s, corner.size, 609));
    v.multiplyScalar(corner.get(k));
    for (const P of planes) { const d = v.dot(P.n); if (d > P.c) v.addScaledVector(P.n, P.c - d); }
    v.y = Math.max(v.y, -0.5);   // a flat bed where it lies
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  _shards.set(key, g);
  return g;
}
const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _se = new THREE.Euler(), _sp = new THREE.Vector3(), _ss = new THREE.Vector3();
/** One shard into the kit: centre c, radii r ({x,y,z}), turned by yaw and tipped by up to `tip` rad, in its own colour. */
function shard(kit, kind, c, r, seed, yaw, rgb, tip = 0.35) {
  _se.set((hash(seed, 1, 611) - 0.5) * 2 * tip, yaw, (hash(seed, 2, 613) - 0.5) * 2 * tip);
  _sq.setFromEuler(_se); _sp.set(c.x, c.y, c.z); _ss.set(r.x, r.y, r.z);
  kit.add(kind, shardGeometry(seed, Math.max(r.x, r.z) > 1.1), _sm.compose(_sp, _sq, _ss), rgb);
}

/* --------------------------------------------------------------------------------------------- scree ---- */
/**
 * THE SCREE (bo3): how high the scree stands over the bench at z, `u` m out from the face's foot (+ toward the sea).
 *   apron  0.5-1.4 m against the face (more toward the ends), out 2.2-4.2 m, concave like a real scree slope
 *   fans   under each gully: `fan` m high at its head (a great gully's, a lesser one's that reaches the foot, a lesser one's
 *          that ends above the discs), out `out` m, widening 0.45 m for every metre out
 * Within `cable` m of a cable's z it falls away to nothing (the cables keep their lines across the bench).
 */
export const SCREE = Object.freeze({
  // (fix round, fix 3: "the wall meets the ground on one hard line": the apron 0.8-2.0 m up the face and 3-5.5 m out, was
  // 0.5-1.4 and 2.2-4.2)
  apron: Object.freeze([0.8, 1.2]), apronOut: Object.freeze([3.0, 2.5]),
  fan: Object.freeze({ great: Object.freeze([3.2, 0.8]), low: Object.freeze([1.6, 0.9]), high: Object.freeze([1.0, 0.5]) }),
  out: Object.freeze({ great: 9.5, low: 6.0, high: 4.5 }), spread: 0.45, cable: Object.freeze([0.35, 1.1]),
});
/** Whether gully i has a fan at its foot: every great gully; of the rest about two in three (fix round, fix 3). */
const fanOf = (i) => GULLIES[i].great || hash(i, 15, 513) > 0.34;
export function screeAt(z, u) {
  const inWall = smooth(0, 3, Math.min(z - WALL_Z0, WALL_Z1 - z));
  if (inWall <= 0) return 0;
  const uu = Math.max(0, u), endK = endness(z);
  const a0 = SCREE.apron[0] + SCREE.apron[1] * fbm(z * 0.09, 0.5, 501) + 1.0 * endK;
  const L0 = SCREE.apronOut[0] + SCREE.apronOut[1] * vnoise(z * 0.05, 1.5, 503) + 2.5 * endK;
  let h = a0 * Math.max(0, 1 - uu / L0) ** 1.5;
  GULLIES.forEach((g, i) => {
    if (!fanOf(i)) return;
    const kind = g.great ? 'great' : g.y0 > FOOT_Y + 4 ? 'high' : 'low';
    const [H0, H1] = SCREE.fan[kind], H = H0 + H1 * hash(i, 8, 507), Lf = SCREE.out[kind] * (0.6 + 0.7 * hash(i, 9, 509));
    // (fix round, fix 3: "one pile per gully at even spacing ... vary their spacing and leave some gullies with no fan")
    // each fan's head off the gully's middle by up to 0.8 of its half-width, and it spreads further to one side than the other
    const fz = g.z + (hash(i, 16, 515) - 0.5) * 1.6 * g.half, lean = 0.6 + 0.8 * hash(i, 17, 517);
    const w = g.half * 0.9 + SCREE.spread * uu * (z > fz ? lean : 2 - lean), s = (z - fz) / w;
    if (Math.abs(s) < 3) h = Math.max(h, H * Math.exp(-s * s) * Math.max(0, 1 - uu / Lf) ** 1.3);
  });
  for (const a of ANCHORS) { const dz = Math.abs(z - a.z); if (dz < SCREE.cable[1]) h *= smooth(SCREE.cable[0], SCREE.cable[1], dz); }
  // lumpy, never flat
  if (h > 0.05) h += 0.16 * (vnoise(z * 1.3, uu * 1.3, 505) - 0.5) + 0.07 * (vnoise(z * 3.1, uu * 3.1, 506) - 0.5);
  return Math.max(0, h) * inWall;
}
/** The scree as one sheet in the talus (rows from its outer edge in to under the face, so its front faces up). */
function buildScree(kit, ground, base) {
  const US = [11, 9.4, 7.8, 6.4, 5.2, 4.1, 3.2, 2.4, 1.7, 1.1, 0.6, 0.2, -0.3, -0.9];
  const zs = [];
  for (let z = WALL_Z0 + 0.5; z <= WALL_Z1 - 0.5 + 1e-6; z += 0.7) zs.push(z);
  const R = US.length, P = new Float32Array(zs.length * R * 3), C = new Float32Array(zs.length * R * 3);
  zs.forEach((z, i) => {
    const c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
    US.forEach((u, j) => {
      const x = xf - u, h = screeAt(z, u);
      // sunk 0.12 m where there is none (under the bench), so no seam shows
      const y = ground(x, z) + h - 0.12;
      const n1 = fbm(z * 0.35, u * 0.35, 511), n2 = vnoise(z * 1.1, u * 1.1, 513);
      let col = mix(tone(base[0], 0.95, 0), tone(base[3], 0.9, 0), smooth(0.35, 0.65, n1));
      col = mix(col, tone(base[1], 0.85, 0), 0.35 * smooth(0.5, 0.8, n2));
      col = mix(col, DUST, 0.2 + 0.25 * clamp(u / 8, 0, 1));
      // darker where it meets the face (the rock over it shades it) and in the hollows between fans
      col = col.map((v) => v * (0.68 + 0.32 * smooth(-0.6, 1.6, u)) * (0.85 + 0.15 * clamp(h / 1.2, 0, 1)));
      P.set([x, y, z], (i * R + j) * 3); C.set(col, (i * R + j) * 3);
    });
  });
  const g = sheetGeo(P, C, zs.length, R);
  kit.geo('talus', g);
  return { triangles: g.attributes.position.count / 3 };
}

/**
 * Build the wall's rock into the blockout's kit: six band sheets, the lips between them, the cap, and the talus.
 * @param {object} kit       the blockout's Kit (index.js): kit.geo(kind, geometry), kit.lump(kind, c, r, seed, yaw, rgb)
 * @param {(x: number, z: number) => number} ground
 * @param {number[]} bandHex the six bands' colours (sRGB hex), bottom to top
 * @returns {{ columns: number, triangles: number, talus: number }}
 */
export function buildWallRock(kit, ground, bandHex) {
  const base = bandHex.map(lin);
  const zs = fineZ(), cols = zs.map(column), nb = STRATA.length;
  // rows per band: enough for its tallest stretch
  const rows = STRATA.map((_, k) => {
    let h = 0;
    for (const c of cols) h = Math.max(h, bandHi(c, k) - bandLo(c, k));
    return Math.max(2, Math.ceil(h / ROW_M) + 1);
  });
  function bandLo(c, k) { return k === 0 ? c.yBottom : Math.min(c.cuts[k], c.yTop); }
  function bandHi(c, k) { return k + 1 < nb ? Math.min(c.cuts[k + 1], c.yTop) : c.yTop; }
  /** a band's point and colour at (column, y) */
  function at(c, k, y) {
    const s = surface(k, c.z, y);
    let d = s.d * (1 + 0.6 * c.endK) + c.endK * 0.7 * (fbm(c.z * 0.5, y * 0.5, 71) - 0.5);
    // some end blocks sit further back: broken, not cut. (bo3 fix round, fix 4 on F82-sea: "a square-cut slab with a 90
    // degree end face". Each block's setback was a step at one z the full height of the wall: the joint between blocks now
    // wanders 1.6 m along the wall as it goes up and is sloped over 0.9 m, and the whole end bends back into the slope, up
    // to 4.5 m at the very end (more high up than at the foot, so it leans back like a buttress; step 4: 2.4 m at f3c0e2f2
    // still read as a square end in F82-sea), so the end is a broken buttress going into the hill)
    if (c.endK > 0) {
      const zz = c.z + 1.6 * (vnoise(y * 0.28, c.z * 0.05, 147) - 0.5);
      const sb = (q) => { const b = endBlock(q); return b ? 0.9 * hash(b.i, 2, 145) : 0; };
      d -= c.endK * (sb(zz - 0.45) + sb(zz) + sb(zz + 0.45)) / 3 + 4.5 * c.endK ** 1.5 * (0.7 + 0.3 * vnoise(y * 0.2, c.z * 0.1, 149)) * (0.6 + 0.4 * smooth(FOOT_Y, FOOT_Y + 12, y));
    }
    d = Math.min(d, OUT_MAX[k]);
    // the band's own depth (DEPTH), never behind the island's ground
    {
      const bd = bandDepth(k, c, y, bandLo(c, k), bandHi(c, k)), d0 = d;
      d += bd;
      if (bd < 0 && d < 0) {
        // the deepest the face may sit here (m in): the ground stays at least DEPTH.clear behind it
        const x0 = faceX(c.x0, y, k);
        let lo = 0, hi = -d;
        if (ground(x0 + hi + DEPTH.clear, c.z) > y) {
          for (let it = 0; it < 7; it++) { const m = (lo + hi) / 2; if (ground(x0 + m + DEPTH.clear, c.z) > y) hi = m; else lo = m; }
          d = Math.max(d, Math.min(d0, -lo));
        }
      }
    }
    // the cap: the top metre of the topmost band stands out over the face (no cable runs this high), its underside a
    // steep slope back in, so a line of shadow runs under it; dark, harder rock
    let capK = 0;
    if (c.cap > 0 && bandHi(c, k) >= c.yTop - 1e-6) {
      const below = c.yTop - y;
      capK = smooth(1.5, 0.75, below);
      d += c.cap * capK * (0.85 + 0.3 * vnoise(c.z * 1.3, 4, 351));
    }
    const x = faceX(c.x0, y, k) - d;
    let col = tone(base[k], s.m * (1 - 0.1 * c.endK), s.warm);
    if (capK > 0) col = mix(col, tone(base[0], 0.85 + 0.2 * vnoise(c.z * 0.6, y * 2, 353), 0), 0.8 * capK);
    // the band above washes down over the top of this one in streaks (so a boundary is not a clean painted line)
    if (k + 1 < nb) {
      const below = Math.min(c.cuts[k + 1], c.yTop) - y;
      if (below >= 0 && below < 1.6) col = mix(col, tone(base[k + 1], 0.8, 0), 0.45 * (1 - below / 1.6) * smooth(0.35, 0.75, vnoise(c.z * 0.9, k, 161)));
    }
    // (bo3) the gully's walls washed dark grey-brown by what runs and falls down it, in streaks, so its line cuts through
    // the bands' colours instead of leaving each band's stripe whole
    if (s.gk > 0) col = mix(col, tone(GULLY_WASH, 0.85 + 0.3 * vnoise(c.z * 2.2, y * 0.35, 217), 0), GULLY_WASH_K * s.gk);
    // pale dust at the foot and over the ends
    col = mix(col, DUST, Math.max(0.6 * (1 - smooth(FOOT_Y + 0.1, FOOT_Y + 1.4, y)), 0.45 * c.endK));
    return { x, col, out: RELIEF[k] + d };
  }

  let triangles = 0;
  const edgeTop = [], edgeBottom = [];   // per band: per column, the top and bottom row's point (for the lips)
  for (let k = 0; k < nb; k++) {
    const R = rows[k], P = new Float32Array(cols.length * R * 3), C = new Float32Array(cols.length * R * 3);
    edgeTop[k] = []; edgeBottom[k] = [];
    cols.forEach((c, i) => {
      const lo = bandLo(c, k), hi = bandHi(c, k);
      // how far the band above stands out over this band's top (a lip that shades it) at this column
      let over = 0;
      if (k + 1 < nb && hi > lo + 1e-3) over = at(c, k + 1, hi).out - at(c, k, hi).out;
      for (let r = 0; r < R; r++) {
        const y = lo + ((hi - lo) * r) / (R - 1), p = at(c, k, y);
        let col = p.col;
        const below = hi - y;
        // (bo3: 0.42 over 1.3 m at ef0f1334: under a 2.5 m brow the shade reaches further down the face)
        // (fix round, fix 7: "a brow shadow the shadow cascade actually reaches at 85 m": from the bench the cascade's texels
        // are wider than the brow's own shadow, so the shade under a lip is laid in the rock's colour: 0.5-0.72 dark, reaching
        // 1.6-2.8 m down under the 2.5 m brow; was 0.42-0.58 over 1.3-2.05 m)
        if (over > 0) col = col.map((v) => v * (1 - (0.5 + 0.22 * clamp((over - 0.8) / 1.2, 0, 1)) * clamp(over / 0.4, 0, 1) * Math.max(0, 1 - below / (1.6 + 0.8 * clamp(over - 0.8, 0, 1.5)))));
        else if (over < 0) col = mix(col, DUST, 0.35 * clamp(-over / 0.4, 0, 1) * Math.max(0, 1 - below / 0.5));
        P.set([p.x, y, c.z], (i * R + r) * 3); C.set(col, (i * R + r) * 3);
        if (r === 0) edgeBottom[k][i] = { p: [p.x, y, c.z], col };
        if (r === R - 1) edgeTop[k][i] = { p: [p.x, y, c.z], col };
      }
    });
    const g = sheetGeo(P, C, cols.length, R);
    triangles += g.attributes.position.count / 3;
    kit.geo(`strata${k + 1}`, g);
  }
  // the lips between bands: band k's top row to band k+1's bottom row (the same height, each on its own face), in the
  // colour of the band that stands out, dark underneath an overhang and dusty on a ledge
  for (let k = 0; k + 1 < nb; k++) {
    const proud = RELIEF[k + 1] > RELIEF[k] ? k + 1 : k;
    const P = new Float32Array(cols.length * 2 * 3), C = new Float32Array(cols.length * 2 * 3);
    cols.forEach((c, i) => {
      const a = edgeTop[k][i], b = edgeBottom[k + 1][i];
      const ledge = b.p[0] > a.p[0];   // the upper band sits further in: its lip faces up
      const src = (proud === k ? a : b).col, col = ledge ? mix(src, DUST, 0.3) : src.map((v) => v * 0.55);
      P.set(a.p, i * 6); P.set(b.p, i * 6 + 3); C.set(col, i * 6); C.set(col, i * 6 + 3);
    });
    const g = sheetGeo(P, C, cols.length, 2);
    triangles += g.attributes.position.count / 3;
    kit.geo(`strata${proud + 1}`, g);
  }
  // the cap: from the top band's top edge back into the slope, in soil and dust
  {
    const P = new Float32Array(cols.length * 2 * 3), C = new Float32Array(cols.length * 2 * 3);
    cols.forEach((c, i) => {
      const a = edgeTop[nb - 1][i], back = Math.max(a.p[0] + 0.1, c.xBack);
      const col = mix(SOIL, DUST, fbm(c.z * 0.2, 0, 91));
      P.set(a.p, i * 6); P.set([back, c.yTop, c.z], i * 6 + 3); C.set(mix(a.col, col, 0.6), i * 6); C.set(col, i * 6 + 3);
    });
    const g = sheetGeo(P, C, cols.length, 2);
    triangles += g.attributes.position.count / 3;
    kit.geo(`strata${nb}`, g);
  }

  // THE SCREE (bo3, the round 2 check: "real overhangs, gullies you can see, and fallen rock"; at ef0f1334 the foot was a
  // straight line where the bottom band met the bench, with a row of loose rocks along it). One sheet of scree along the
  // whole foot, 0.5-1.4 m high against the face and 2-4 m out, and a FAN under every gully: the rock the gully brought
  // down, its head up in the gully's mouth (1.2-4 m), spreading out over the bench (SCREE). Each cable keeps its line:
  // within a metre of a cable's z the scree falls away to the bench. Drawn as part of the talus (the scan by patches,
  // faceted).
  const scree = buildScree(kit, ground, base);
  triangles += scree.triangles;

  // talus: fallen rock piled against the foot (clear of every cable), heaped high at both ends, the rockfall at each end,
  // fans of broken rock under the gullies, fine talus over the apron and caprock fallen out of line along the top.
  // (bo3 fix round, the blind judge's fix 3: every piece is a SHARD, angular and broken, its size drawn from a long tail
  // (many small, a few big: r = a + b u^2.4), tipped on the slope it lies on; was one round lump shape scaled)
  let talus = 0;
  const clearOfCables = (z, rz) => ANCHORS.every((a) => Math.abs(z - a.z) > rz + 0.2);
  const rockTint = (seed) => {
    const h = hash(seed, 3, 101);
    const pick = h < 0.55 ? base[0] : h < 0.8 ? base[1] : h < 0.9 ? base[4] : base[5];
    return mix(tone(pick, 0.8 + 0.3 * hash(seed, 4, 103), 0), DUST, 0.25);
  };
  const put = (s, x, y, z, r, flat = 0.6, tip = 0.35) => {
    shard(kit, 'talus', { x, y, z }, { x: r * (0.8 + 0.5 * hash(s, 9, 119)), y: r * (flat + 0.25 * hash(s, 10, 121)), z: r * (0.85 + 0.4 * hash(s, 12, 125)) }, s, hash(s, 11, 123) * 6.28, rockTint(s), tip);
    talus++;
  };
  const tail = (s, a, b) => a + b * hash(s, 5, 111) ** 2.4;
  let n = 0;
  // the apron at the foot: rocks leaning on the face, spaced unevenly (0.5-2.2 m), in clumps and gaps
  for (let z = WALL_Z0 + 0.4; z < WALL_Z1 - 0.4; z += 0.5 + 1.7 * hash(n, 1, 107) ** 1.5) {
    n++;
    const c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
    if (vnoise(z * 0.21, 0.5, 109) < 0.3) continue;   // a gap: the apron's fine talus only
    for (let row = 0; row < 3; row++) {
      if (row && hash(n, 30 + row, 177) < 0.4 + 0.2 * row) continue;
      const s = n * 7 + row, r = tail(s, row ? 0.15 : 0.3, (row ? 0.7 : 1.1) + c.endK * 0.8);
      const zz = z + (hash(s, 7, 115) - 0.5) * 0.8;
      if (!clearOfCables(zz, r)) continue;
      const x = xf - 0.15 - r * 0.5 - row * (0.8 + 1.6 * hash(s, 8, 117));
      put(s, x, ground(x, zz) + screeAt(zz, xf - x) - 0.25 * r, zz, r, 0.55, 0.5);
    }
  }
  // fine talus: small chips strewn over the apron and the fans, thickest against the face, so the foot runs into the
  // bench through grit and chips instead of meeting it on one line
  for (let i = 0; i < 520; i++) {
    n++;
    const z = WALL_Z0 + 1 + (WALL_Z1 - WALL_Z0 - 2) * hash(n, 60, 621), c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
    const u = 0.2 + 7 * hash(n, 61, 623) ** 1.8, r = 0.07 + 0.2 * hash(n, 62, 625) ** 2;
    if (!clearOfCables(z, r + 0.2) || screeAt(z, u) < 0.05 && hash(n, 63, 627) < 0.6) continue;
    const x = xf - u;
    put(n, x, ground(x, z) + screeAt(z, u) - 0.2 * r, z, r, 0.5, 0.9);
  }
  // a heap at each end: rocks on a cone 3-7 m out from the face, highest against it
  for (const [za, zb] of [[WALL_Z0, WALL_Z0 + END_M * 0.8], [WALL_Z1 - END_M * 0.8, WALL_Z1]]) {
    for (let i = 0; i < 44; i++) {
      n++;
      const z = za + (zb - za) * hash(n, 20, 171), c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
      // (eye round at d42aaf31: big round rocks stacked high on the face read as eggs stuck to the wall's end in F82-sea:
      // smaller, flatter, lower, lying on the ground)
      const out = 0.3 + 6 * hash(n, 21, 173) ** 1.3, high = c.endK * Math.max(0, 1 - out / 7) * Math.min(1.5, (c.yTop - FOOT_Y) * 0.12);
      const r = tail(n, 0.2, 1.1 * (0.5 + 0.5 * c.endK));
      const x = xf - out;
      put(n, x, ground(x, z) - 0.3 * r + high, z, r, 0.5, 0.6);
    }
  }
  // THE ENDS' ROCKFALL (fix round, fix 4 on F82-sea: "the near end of the wall is a square-cut slab with a 90 degree end
  // face: cut it into a broken buttress or rockfall"). Along each end, where the face comes down, big broken blocks (1.6-
  // 3.6 m) lean on the face, stacked two high where the wall is tallest and tipped every way, with smaller pieces round
  // them, so the end runs out into rubble and slope
  for (const [za, zb, s0] of [[WALL_Z0 + 1, WALL_Z0 + END_M * 0.95, 1], [WALL_Z1 - END_M * 0.95, WALL_Z1 - 1, 2]]) {
    for (let i = 0; i < 16; i++) {
      n++;
      const z = za + (zb - za) * (i + 0.2 + 0.6 * hash(n, 50, 191)) / 16, c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
      const tall = Math.max(0, c.yTop - FOOT_Y);
      const r = 1.2 + 2.4 * hash(n, 51, 193) ** 1.5 * Math.min(1, 0.4 + tall / 14);
      const x = xf - 0.3 * r - 1.6 * hash(n, 52, 195);
      const lean = Math.min(0.5 * tall, 2.4) * hash(n, 53, 197);
      shard(kit, 'talus', { x, y: ground(x, z) - 0.2 * r + lean, z }, { x: r * (0.7 + 0.4 * hash(n, 54, 199)), y: r * (0.5 + 0.35 * hash(n, 55, 201)), z: r * (0.9 + 0.5 * hash(n, 56, 203)) }, n + s0, hash(n, 57, 205) * 6.28, mix(rockTint(n), tone(base[0], 0.7, 0), 0.4), 0.6);
      talus++;
      // a second block on the first where the wall is still tall
      if (tall > 6 && hash(n, 58, 207) < 0.55) {
        const r2 = r * (0.45 + 0.3 * hash(n, 59, 209));
        shard(kit, 'talus', { x: x + 0.3 * r, y: ground(x, z) + lean + r * 0.55 + r2 * 0.3, z: z + (hash(n, 64, 211) - 0.5) * r }, { x: r2, y: r2 * 0.6, z: r2 * 1.1 }, n + 5, hash(n, 65, 213) * 6.28, mix(rockTint(n + 1), tone(base[0], 0.7, 0), 0.3), 0.7);
        talus++;
      }
    }
  }
  // a fan of broken rock under each gully that has one (fix 3): the rock the gully brought down, lying on its scree fan,
  // spilling unevenly to one side, bigger blocks rolled furthest; clear of every cable
  GULLIES.forEach((g, gi) => {
    if (!fanOf(gi)) return;
    const N = g.great ? 30 : 4 + Math.floor(5 * hash(gi, 70, 631)), reach = (g.great ? 8 : 5.5) * (0.7 + 0.6 * hash(gi, 71, 633));
    const fz = g.z + (hash(gi, 16, 515) - 0.5) * 1.6 * g.half, lean = 0.6 + 0.8 * hash(gi, 17, 517);
    for (let i = 0; i < N; i++) {
      n++;
      const out = 0.3 + (reach - 0.3) * hash(n, 40, 181) ** (g.great ? 1.2 : 0.8);
      const sd = hash(n, 41, 183) * 2 - 1, side = sd * (g.half * (g.great ? 1 : 0.7) + (g.great ? 0.5 : 0.35) * out) * (sd > 0 ? lean : 2 - lean);
      const z = fz + side, c = column(z), xf = faceX(c.x0, FOOT_Y, 0);
      const r = tail(n, g.great ? 0.15 : 0.12, (g.great ? 0.5 : 0.3) + (g.great ? 0.6 : 0.4) * out / reach);
      if (!clearOfCables(z, r + 0.3)) continue;
      const x = xf + 0.6 - out;
      put(n, x, ground(x, z) + screeAt(z, xf - x) - 0.25 * r, z, r, 0.5, 0.6);
    }
  });
  // CAPROCK OUT OF LINE (fix round, fix 2: "drop some caprock blocks and ledges out of line so the top edge is not one even
  // bevel"): along the top, about one block every 6-14 m, a slab of the dark cap 1.4-3.4 m long breaks from the edge:
  // some jut out over the face (up to 1.6 m proud, tipped down a little), some sit back on the cap tilted, a few stand
  // on end; none over a gully's notch
  for (let z = WALL_Z0 + END_M * 0.5, i = 0; z < WALL_Z1 - END_M * 0.5; z += 6 + 8 * hash(i, 80, 641), i++) {
    n++;
    const c = column(z);
    if (gullyAt(z).p > 0.05 || c.endK > 0.6) continue;
    const kind = hash(i, 81, 643), L = 1.4 + 2.0 * hash(i, 82, 645), T = 0.5 + 0.6 * hash(i, 83, 647);
    const top = faceX(c.x0, c.yTop, nb - 1);
    const outM = kind < 0.5 ? 0.4 + 1.2 * hash(i, 84, 649) : -(0.6 + 2.0 * hash(i, 85, 651));
    const yaw = Math.PI / 2 + (hash(i, 86, 653) - 0.5) * 0.9;
    const col = tone(base[4], 0.8 + 0.25 * hash(i, 87, 655), 0);
    if (kind > 0.85) {
      // on end, half sunk in the cap
      shard(kit, 'talus', { x: top + 1.2, y: c.yTop + L * 0.3, z }, { x: T, y: L * 0.7, z: L * 0.45 }, n, yaw, col, 0.25);
    } else {
      shard(kit, 'talus', { x: top - outM + L * 0.25, y: c.yTop + T * 0.15 - (outM > 0 ? 0.25 : 0), z }, { x: L * 0.55, y: T, z: L * 0.5 }, n, yaw, col, 0.18);
    }
    talus++;
  }
  return { columns: cols.length, triangles, talus };
}
