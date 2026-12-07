#!/usr/bin/env node
/**
 * CALIMA — MISTFOLD'S HUT, finished (settlements, Milestone 4 wave 2 "look": the one finished hut, copied to twelve;
 * M4-BRIEFS §3.4 and §5, PROCESS §5 step D). Original work.
 *
 *   node tools/build/recipes/settlements/mistfold/hut.mjs [--out <dir>]
 *     -> public/models/settlements/mistfold/hut.glb   (then tools/build/pipeline/ktx2.mjs --only mistfold)
 *
 * A Fogcatcher's round house (BIBLE §3 "Mistfold", §4 the Fogcatchers' homes: "round sod-roofed huts, net frames").
 * The file holds FOUR meshes, one material; each hut on the slope is the body plus one of the three roofs:
 *   - `hut-body`: a drystone wall of weathered Cloudline basalt, round on plan (2.6 m outer radius at the foot, battered
 *     in to 2.44 m at 2.4 m), laid dry in wavy courses: stones of their own lengths, chipped faces, open joints that go
 *     dark, a pinning stone in the wider joints; dressed jamb stones and a laurel lintel at the door; dark inside; turf
 *     packed on the wall's head and the felt underlay under the eave. The door: a green-grey felt curtain hung from the
 *     lintel, one side drawn back, its hem stitched with the gold-ochre graduated ticks of the islanders' dress.
 *   - `hut-roof-a`, `-b`, `-c`: LAID TURF. Cut sods, 3-5 cm thick and 0.6-1.0 m long, laid in courses from the eave
 *     up; each course lies over the top of the one below, so the roof steps down in layers, and each course's joints
 *     sit half a sod along from the joints below (like bricks). The courses' edges wander a little (cut by hand). At
 *     the eave the first course rolls over the edge and its cut face shows the layers; a line of dark weight stones
 *     sits just above the edge all round. Near the smoke hole the grass grows long (tufts up to 0.25 m), a little
 *     paler. A stone collar round the smoke hole. The three roofs differ in their courses and sods.
 *
 * The things by the door, the fog-net frames, the foundations down into the slope and the door steps are not in this
 * file: the town piece (./town.mjs) builds them on the real ground at each spot, from the pieces exported here.
 *
 * Local frame: y up from the hut's floor; the door faces +z. The runtime (src/world/settlements/mistfold-look.js) seats
 * each copy at its floor, turns its door and scales it (src/world/settlements/mistfold-huts.js).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from '../../../lib/glb.mjs';
import { cable } from '../../../lib/hs.mjs';
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, stoneShade, hash01, twoSided, rod, rng, vnoise3, fbm3 } from './kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const LANE = 'settlements';
export const RECIPE = 'tools/build/recipes/settlements/mistfold/hut.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/hut.glb'];

/** The hut's measures (the blockout's: src/world/blockout/places.js HUT_R, HUT_WALL_M, HUT_ROOF_M). */
export const HUT = Object.freeze({
  r: 2.6, rTop: 2.44, wall: 2.4, thick: 0.55, roofH: 2.2, eaveR: 2.74,
  door: Object.freeze({ half: 0.46, h: 1.62 }),
});
/**
 * Budgets. One hut as drawn (the body and one roof): 2 draws, at most 28,000 triangles. The file (the body and all
 * three roofs) at most 1.4 MB. The frame's budget is the brief's: draws <= 350, triangles <= 6.5 M.
 */
export const HUT_BUDGET = Object.freeze({ triangles: 28000, drawsPerHut: 2, meshes: 8, farTriangles: 3500, shippedBytes: 1400000 });
export const ROOFS = Object.freeze(['a', 'b', 'c']);
/** Each roof's seed and noise offset. */
// (p: each roof's own profile, 1 a straight cone, 2 a round dome: a little steeper or fuller, so no two read alike)
// (courses: how many courses of sods from the eave to the smoke hole; p the profile)
// (M4 w8: each a little straighter, 1.1 / 1.2 / 1.05, was 1.2 / 1.3 / 1.12: from above the fuller ones read as domes)
const ROOF_VARIANTS = Object.freeze({ a: { seed: 4127, o: 0, courses: 6, p: 1.1 }, b: { seed: 9151, o: 17.3, courses: 7, p: 1.2 }, c: { seed: 2203, o: 41.9, courses: 6, p: 1.05 } });

export const rWall = (y) => HUT.r - (HUT.r - HUT.rTop) * Math.min(1, Math.max(0, y / HUT.wall));
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ the drystone */
/**
 * One ring of coursed drystone: courses from y0 to y1 at radius rAt(y); each course's stones run round the ring
 * from angle a0 to a1 (radians; 0 = +z, the door), with open joints. `keep(aMid, halfArc, yBottom, yTop, rOut)`, if
 * given, says whether a stone is laid (the town piece lays only the foundation stones that stand out of the ground).
 * Returns the number of stones laid.
 */
// (eye round, Dec 6: `rough` > 1 for field walls: the goat fold's and the cistern's stones lean, tip and stand in and
// out more, their faces more broken: "clean boxes" at 1. The draws from R are the same, so a ring is the same stones)
export function drystoneRing(B, R, { y0, y1, rAt, a0 = 0, a1 = Math.PI * 2, depth = 0.32, len = [0.3, 0.66], courseH = [0.2, 0.3], seed = 1, open = null, tone = 1, keep = null, rough = 1 }) {
  let y = y0, course = 0, laid = 0;
  while (y < y1 - 0.06) {
    const h = Math.min(y1 - y, courseH[0] + (courseH[1] - courseH[0]) * R());
    const yc = y + h / 2;
    const r = rAt(yc);
    // where this course is open (the door), in angle
    const gap = open ? open(yc) : null;
    const spans = [];
    if (!gap) spans.push([a0, a1]);
    else spans.push([Math.max(a0, gap[1]), Math.min(a1, gap[0] + Math.PI * 2)]);
    for (const [s0, s1] of spans) {
      const arc = (s1 - s0) * r;
      if (arc < 0.2) continue;
      // stone lengths for this run, scaled to fill it exactly (joints 1.5-4 cm)
      const lens = [];
      let tot = 0;
      while (tot < arc) { const L = len[0] + (len[1] - len[0]) * R(); lens.push(L); tot += L + 0.028; }
      const k = arc / tot;
      let s = s0;
      for (const L0 of lens) {
        const L = L0 * k, j = 0.028 * k * (0.55 + 0.9 * R());
        const am = s + (L / 2) / r;
        // one stone in four is split in two (a narrow pair), as the Ninewalls drystone is
        const split = R() < 0.25 && L > 0.4;
        const parts = split ? [[-L / 4, L / 2 - 0.02], [L / 4, L / 2 - 0.02]] : [[0, L]];
        // the random draws happen whether or not the stone is laid, so a ring is the same stone for stone either way
        for (const [off, l] of parts) {
          const a = am + off / r;
          // field stone, not brick: each its own height in the course, sat a little high or low, tipped and leaning,
          // its face pillowed and its edges knocked back by its own amounts
          const inset = (0.004 + 0.035 * R()) * rough;
          const hh = (h - 0.02) * (0.68 + 0.32 * R());
          const rc = r - depth / 2 - inset;
          const tilt = (R() - 0.5) * 0.16 * rough, lean = (R() - 0.5) * 0.09 * rough;
          const pil = (0.035 + 0.045 * R()) * rough, cha = (0.03 + 0.035 * R()) * rough, bi = Math.floor(R() * PAL.basalt.length);
          const yy = yc - (h - 0.02 - hh) * (R() - 0.3) * 0.8;
          if (keep && !keep(a, l / 2 / r, yy - hh / 2, yy + hh / 2, r)) { laid++; continue; }
          const geo = stoneGeo(l, hh, depth, laid * 1.7 + seed, { pillow: pil, chamfer: cha, jag: 0.03 * rough });
          B.put(KIND.stone, geo, { matrix: M(Math.sin(a) * rc, yy, Math.cos(a) * rc, a, lean, tilt), surf: 'bisque', tone: PAL.basalt[bi], wear: 0.5, colorFn: stoneShade(laid + seed, tone) });
          geo.dispose();
          laid++;
        }
        // a pinning stone in the wider joints: a small wedge set into the gap, half way up
        if (j > 0.032 && R() < 0.3) {
          const ap = s + (L + j / 2) / r, rp = r - 0.05;
          const pw = Math.max(0.04, j * 1.1), ph = 0.06 + 0.05 * R(), py = y + h * (0.3 + 0.4 * R()), pr = (R() - 0.5) * 0.6;
          if (!keep || keep(ap, pw / 2 / r, py - ph / 2, py + ph / 2, r)) {
            const pg = stoneGeo(pw, ph, 0.12, laid * 3.1 + seed, { pillow: 0.01, chamfer: 0.01, jag: 0.008 });
            B.put(KIND.stone, pg, { matrix: M(Math.sin(ap) * rp, py, Math.cos(ap) * rp, ap, 0, pr), surf: 'bisque', tone: PAL.basalt[2], wear: 0.4, colorFn: stoneShade(laid * 2 + seed, tone * 0.9) });
            pg.dispose();
          }
        }
        s += (L + j) / r;
      }
    }
    y += h + (R() - 0.5) * 0.012;
    course++;
  }
  return laid;
}

/** A plain lathe band (r, y) -> (r, y) as a tube wall, with a kind and tone. */
export function band(B, kind, { r0, y0, r1, y1, a0 = 0, a1 = Math.PI * 2, seg = 48, tone, surf = 'bisque', inward = false, colorFn = null }) {
  const pts = inward ? [new THREE.Vector2(r1, y1), new THREE.Vector2(r0, y0)] : [new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)];
  const g = new THREE.LatheGeometry(pts, seg, a0, a1 - a0);
  B.put(kind, g, { surf, tone, wear: 0.2, colorFn });
  g.dispose();
}

/* ------------------------------------------------------------------ the roof */
const ROOF = { y0: HUT.wall - 0.06, topY: HUT.wall + HUT.roofH - 0.12, collarR: 0.36, sod: 0.24 };

/** The roof's underside (the felt over the rafters) at radius r: a straight pitch from the eave in to the wall. */
const underY = (r) => ROOF.y0 + (HUT.eaveR - r) * (ROOF.topY - ROOF.y0) / (HUT.eaveR - ROOF.collarR);

/**
 * LAID TURF (M4 wave 6 check: "from above the roofs read as lumpy moss domes"). The roof is cut sods laid the way a
 * turf roof is laid: in COURSES from the eave up, each course lying over the top of the one below it, so the roof
 * steps down in layers like slates. Every course is cut into sods about 0.6-1.0 m long, and each course's joints sit
 * half a sod along from the joints below (like bricks), so no joint runs straight up the roof. A course's lower edge
 * is not ruler-level: it wanders up and down round the roof, and each sod's own end sits a little higher or lower
 * (each was cut by hand). The sods are FLAT slabs, 3-5 cm thick: no lumps, no round swell over them.
 *
 * What reads at the eave: the first course rolls over the edge, and its cut face shows the layers (grass on top, earth,
 * the thin brown mat of the lower sod laid grass-down, more earth, a torn foot), with a notch where two eave sods meet.
 * A line of weight stones sits on the first course just above the edge, all round except over the door.
 * What reads at the top: the grass is longer near the smoke hole (tufts of blades up to 0.25 m), a little paler.
 */
/** How many courses each roof has, and the t (0 the eave, 1 the collar) where the top course ends under the collar. */
const COURSE_END = 0.93;
/** The roof's profile: 1 a straight cone, 2 a round dome. */
const DOME_P = 1.2;

/** The dome's mean profile at t (eave 0 to collar 1): radius, height and its outward normal (nr, ny). */
function domeAt(t, P = DOME_P) {
  const r = HUT.eaveR + (ROOF.collarR - HUT.eaveR) * t;
  const y = ROOF.y0 + ROOF.sod + (ROOF.topY - ROOF.y0) * (1 - Math.pow(1 - t, P));
  const dy = (ROOF.topY - ROOF.y0) * P * Math.pow(Math.max(1e-3, 1 - t), P - 1), dr = HUT.eaveR - ROOF.collarR;
  const nl = Math.hypot(dy, dr);
  return { r, y, nr: dy / nl, ny: dr / nl };
}

const TAU = Math.PI * 2;
const wrapA = (a) => ((a % TAU) + TAU) % TAU;
/** The smallest turn from angle a to angle b (radians, -pi..pi). */
const turn = (a, b) => { let d = wrapA(b - a); if (d > Math.PI) d -= TAU; return d; };

/**
 * Each roof's courses: K courses; course k (k >= 1) starts at its own lower edge edge(k, a); course 0 starts at the
 * eave. Each course's joints are angles round the roof, staggered half a sod from the course below. Cached per roof.
 */
const COURSES = new Map();
function courses(V) {
  if (COURSES.has(V)) return COURSES.get(V);
  const R = rng(V.seed + 11);
  const K = V.courses;
  const dt = COURSE_END / K;
  const list = [];
  let phase = R() * TAU;
  // (M4 w8 eye round: "the roof rings are perfectly even: tiered cakes, coiled beehives") each course its own width
  // (0.7-1.35 of the mean, the widths still filling the roof), and each course tilted a little round the roof (one
  // side higher), so no two courses run parallel; drawn from their own stream so the joints and sods stay as they were
  const Rw = rng(V.seed + 211);
  const wide = Array.from({ length: K }, () => 0.7 + 0.65 * Rw());
  const wSum = wide.reduce((x, y) => x + y, 0);
  let tAcc = 0;
  for (let k = 0; k < K; k++) {
    const tm = (k + 0.5) * dt;
    const circ = TAU * domeAt(tm, V.p).r;
    const n = Math.max(4, Math.round(circ / (0.82 + 0.1 * R())));
    // half a sod on from the course below, plus a little
    phase += (TAU / n) * (0.5 + 0.16 * (R() - 0.5));
    const joints = [];
    for (let i = 0; i < n; i++) joints.push(wrapA(phase + (TAU * (i + 0.36 * (R() - 0.5))) / n));
    // break the joints: where a joint would fall within 0.22 m of a joint in the course below (the counts differ from
    // course to course, so half a sod on is not enough everywhere), it moves along to 0.22 m from it
    if (k > 0) {
      const below = list[k - 1].joints, rr = domeAt(k * dt, V.p).r;
      for (let i = 0; i < joints.length; i++) for (const q of below) {
        const d = turn(q, joints[i]);
        if (Math.abs(d) * rr < 0.22) joints[i] = wrapA(q + Math.sign(d || 1) * 0.22 / rr);
      }
    }
    joints.sort((x, y) => x - y);
    // each sod: its own thickness, its own lift of its lower end (hand cut), its own shade
    // (fix round, Dec 6 check: "a tiered cake close, ringed beehives from above") each sod's lower end steps up or down
    // more (0.46 of a course, was 0.32), so a course's edge breaks at every joint like laid bricks, not one level ring;
    // and each sod is its own patch of turf: greener, drier or browner than its neighbours (`patch`)
    // (M4 w8 fix round: "from above the roofs read as tiered cakes") the lift is 0.72 of a course (was 0.46), so a
    // course's edge zigzags from sod to sod and no course reads as one ring round the roof
    const sods = joints.map((J, i) => ({ A: 0.05 + 0.02 * R(), lift: (R() - 0.5) * 0.72, id: R(), shade: R(), patch: hash01(J * 13.7 + V.seed, k * 3.1 + i) }));
    // (M4 w8 eye round) about one sod in four sags between its rafters (its middle down 2-3.5 cm, its nose drooping),
    // about one in eight has its nose lifted (curled up as it dried); from a stream of their own
    for (const sd of sods) {
      const q = Rw();
      sd.sag = q < 0.26 ? 0.55 + 0.45 * Rw() : 0;
      sd.curl = q > 0.88 ? 0.6 + 0.4 * Rw() : 0;
      sd.lift += sd.sag ? -0.12 * sd.sag : sd.curl ? 0.1 : 0;
    }
    const t0 = k === 0 ? 0 : tAcc;
    tAcc += (COURSE_END * wide[k]) / wSum;
    list.push({ k, t0, joints, sods, tilt: (Rw() - 0.5) * 0.7, tiltA: Rw() * TAU });
  }
  const out = { K, dt, list };
  COURSES.set(V, out);
  return out;
}

/** Which sod of course `c` covers angle a, and how far (m along the ring at radius r) a is from the nearest joint. */
function sodOf(c, a, r) {
  const J = c.joints, aw = wrapA(a);
  let i = J.length - 1;
  for (let q = 0; q < J.length; q++) if (J[q] <= aw) i = q;
  const next = (i + 1) % J.length;
  const e = Math.min(Math.abs(turn(J[i], aw)), Math.abs(turn(aw, J[next]))) * r;
  return { i, e };
}

/** The lower edge of course k (k >= 1) at angle a, in t: its mean, a slow wander round the roof, and the sod's own lift. */
function courseEdge(C, k, a, V) {
  const c = C.list[k];
  const wander = (fbm3(Math.sin(a) * 1.6 + k * 3.1 + V.o, k * 0.7, Math.cos(a) * 1.6, 2) - 0.5) * 1.6;
  const s = c.sods[sodOf(c, a, 1).i];
  return c.t0 + C.dt * (wander + s.lift + c.tilt * Math.cos(a - c.tiltA));
}

/**
 * The turf's outer surface at t (0 the eave, 1 the collar) and angle a: point (r, y), the normal, and what the colour
 * needs: which sod (`id`, `shade`), which course (`k`), how near its own nose (`nose` 0-1, its cut lower edge), how near
 * a joint between two sods of one course (`joint` 0-1).
 */
/**
 * A course's surface over the mean dome at u (0 at its nose, 1 where the next course up covers it, past 1 tucked under
 * that course), for a sod of thickness A. The nose is a cut face: from 0.15 A up to 0.8 A in the first 3 % of the
 * course, rounding over to the full A by 9 %; from there the sod thins to a quarter of A where the next course lies on
 * it (steps up the roof: each course a clear step). The first course has no nose: it rolls over the eave.
 */
const NOSE_U = 0.03, ROUND_U = 0.09;
function courseOff(k, u, A) {
  if (u > 1) return A * 0.25 - ((u - 1) / 0.1) * (A * 0.25 + 0.012);
  if (k === 0) return A * (0.25 + 0.75 * Math.pow(1 - u, 0.7));
  if (u < NOSE_U) return A * (0.15 + 0.65 * (u / NOSE_U));
  if (u < ROUND_U) return A * (0.8 + 0.2 * Math.sqrt((u - NOSE_U) / (ROUND_U - NOSE_U)));
  return A * (0.25 + 0.75 * Math.pow((1 - u) / (1 - ROUND_U), 0.7));
}

/** How far the turf bulges out (+) or in (-) at angle a, at the eave (m): the roof's outline from above is not a circle. */
function roofBulge(a, V) {
  const sa = Math.sin(a), ca = Math.cos(a), o = V.o;
  const big = (fbm3(sa * 1.1 + o * 0.37, 2.7 + o * 0.1, ca * 1.1, 2) - 0.5) * 2;
  const small = (vnoise3(sa * 3.6 + o, 1.3, ca * 3.6 - o) - 0.5) * 2;
  return Math.max(-0.04, Math.min(0.14, 0.05 + 0.2 * big + 0.04 * small));
}

/** Course k's lower and upper edge at angle a (t). */
function courseSpan(C, k, a, V) {
  const lo = k === 0 ? 0 : courseEdge(C, k, a, V);
  // a course always shows at least a third of its width (a big lift below and a big drop above never cross)
  return [lo, k + 1 < C.K ? Math.max(lo + C.dt * 0.33, courseEdge(C, k + 1, a, V)) : 1];
}

/** The turf at course k, place u in it (see courseOff), angle a: the point and what the colour needs. */
function courseAt(C, k, u, a, V) {
  const [lo, hi] = courseSpan(C, k, a, V);
  const t = Math.min(1, lo + u * (hi - lo));
  const D = domeAt(t, V.p);
  const sa = Math.sin(a), ca = Math.cos(a), o = V.o;
  const c = C.list[k];
  const { i, e } = sodOf(c, a, Math.max(0.3, D.r));
  const s = c.sods[i];
  // the joint between two sods of a course: a groove 1.5 cm deep, 2.4 cm wide (none on the eave's own row)
  // (the far roof's joint is 6 cm wide, about a pixel from across the ravine, so each sod reads as its own patch)
  const jw = (1 - (V.far ? smoothstep(0.02, 0.06, e) : smoothstep(0.004, 0.02, e))) * (k === 0 ? smoothstep(0, 0.1, u) : 1);
  // (the far roof, 40 m and more: from F72's lens each course's step and its shade drew the roofs as coiled baskets;
  // the far roof's steps are half as tall, so from across the ravine the sods' patchwork reads, not the rings)
  // (M4 w8, Dec 7: at half height the courses vanished and the roofs read as smooth domes from F72's lens; the far roof
  // now has its joints, so its steps can be 0.8 of the near one's without reading as one coiled ring)
  let off = courseOff(k, u, V.far ? s.A * 0.8 : s.A) - (V.far ? 0.02 : 0.015) * jw;
  // (M4 w8 eye round) a sagging sod dips in its middle, away from its joints and its ends; a curled one lifts its nose
  if (s.sag) off -= 0.035 * s.sag * smoothstep(0.05, 0.3, e) * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
  if (s.curl && k > 0) off += 0.035 * s.curl * (1 - smoothstep(0, 0.25, u)) * smoothstep(0.03, 0.2, e);
  off += 0.006 * (vnoise3(sa * 23 + o, t * 30, ca * 23) - 0.5);
  // (M4 w8 fix round: "tiered cakes" from above) the roof is not a true circle: the turf bulges out and slumps in
  // round it (-4 to +14 cm at the eave, two or three slow lobes and a few small ones), less toward the smoke hole
  off += roofBulge(a, V) * Math.pow(1 - t, 1.3);
  const top = t > 0.93 ? 1 - smoothstep(0.93, 1, t) : 1;   // flat under the collar
  off *= top;
  const nose = k === 0 ? 0 : 1 - smoothstep(0, ROUND_U, u);
  const under = smoothstep(0.88, 1.0, u) * (k + 1 < C.K ? 1 : 0);   // the shade under the next course's nose
  return { r: D.r + off * D.nr, y: D.y + off * D.ny, nr: D.nr, ny: D.ny, t, k, u, id: s.id, shade: s.shade, patch: s.patch, nose, under, seam: jw, joint: jw * top, off };
}

/** The turf's outer surface at t (0 the eave, 1 the collar) and angle a: the course it is in, and courseAt there. */
function sodAt(t, a, V) {
  const C = courses(V);
  let k = 0;
  for (let q = C.K - 1; q >= 1; q--) if (t >= courseEdge(C, q, a, V)) { k = q; break; }
  const [lo, hi] = courseSpan(C, k, a, V);
  return courseAt(C, k, Math.min(1, Math.max(0, (t - lo) / Math.max(1e-3, hi - lo))), a, V);
}

/** Points round the eave's lip. */
const NS = 150;

/**
 * The turf's edge at the eave, at angle a: the first course rolls over the eave and hangs down 0.3-0.5 m. Its cut face
 * shows the layers: long grass curling over the top, earth, the thin brown mat of the lower sod (laid grass-down),
 * earth, a torn foot; then it tucks back in to the wall's head. Where two eave sods meet, the face steps back a little
 * (a notch: the cut ends show). Points from the top of the edge (row 0) down and in (row 9); each {r, y, c} (the
 * colour's name).
 */
function lipAt(a, V) {
  const E = sodAt(0, a, V);
  const C = courses(V);
  const ca = Math.cos(a), sa = Math.sin(a), o = V.o;
  const slump = Math.max(0, fbm3(sa * 3.1 + o, 7.3, ca * 3.1 - o, 2) - 0.5) * 2.0;
  const { i, e } = sodOf(C.list[0], a, HUT.eaveR);
  const s = C.list[0].sods[i];
  const notch = 1 - smoothstep(0, 0.05, e);
  // (eye round, Dec 6: a 0.3-0.5 m deep brown face bulging 0.1-0.16 m out read as a mushroom cap round every hut) the
  // lip is a thin, uneven sod edge: 0.17-0.3 m deep, at most about 6 cm proud of the eave, the grass hanging over most
  // of its face, the cut earth and the mat a thin dark line at its foot
  const d = 0.15 + 0.17 * fbm3(sa * 2.4 + 9 + o, 0.5, ca * 2.4, 3) + 0.06 * (vnoise3(sa * 11 + o, 3, ca * 11) - 0.5) + slump * 0.16 - 0.02 * s.shade;
  const out = 0.05 * (fbm3(sa * 5.5 + o, 1.1, ca * 5.5, 2) - 0.5) + 0.02 * (vnoise3(sa * 19 + o, 5, ca * 19) - 0.5) + 0.01 * (s.id - 0.5);
  const b = Math.max(0.015, 0.035 + 0.025 * fbm3(sa * 3.3 + o, 1.7, ca * 3.3 + 4, 2) + out + slump * 0.02 - 0.02 * notch);
  // its torn foot: uneven, but smooth from one vertex to the next (a random step per vertex drew a row of teeth)
  const rag = 0.09 * (vnoise3(sa * 17 + o, 9.1, ca * 17) - 0.5) + 0.03 * (vnoise3(sa * 41 + o, 2.3, ca * 41) - 0.5);
  const rIn = HUT.rTop;
  return [
    { r: E.r + 0.6 * b, y: E.y - 0.08 * d, c: 'grass' },
    { r: E.r + 0.95 * b, y: E.y - 0.25 * d, c: 'grass' },
    { r: E.r + b, y: E.y - 0.42 * d + rag * 0.3, c: 'grass' },
    { r: E.r + b, y: E.y - 0.58 * d + rag * 0.5, c: 'grassDk' },
    { r: E.r + 0.95 * b, y: E.y - 0.68 * d + rag * 0.6, c: 'earth' },
    { r: E.r + 0.9 * b, y: E.y - 0.74 * d + rag * 0.7, c: 'mat' },
    { r: E.r + 0.75 * b, y: E.y - 0.88 * d + rag, c: 'earthDk' },
    { r: E.r + 0.4 * b - 0.02, y: E.y - d + rag, c: 'earthDk' },
    { r: HUT.eaveR - 0.14, y: E.y - d + 0.08 + rag * 0.5, c: 'dark' },
    { r: rIn, y: underY(rIn), c: 'dark' },
  ];
}

function sodRoof(B, R, V) {
  const C = (h) => new THREE.Color(h);
  const lush = C(PAL.sod[0]), mid = C(PAL.sod[2]), wet = C(PAL.sod[1]), dry = C(PAL.sod[4]), moss = C(PAL.sod[3]);
  const earth = C(PAL.earth), earthDk = C(PAL.earthDk), jointC = C(0x2a2d1b), matC = C(0x4a3d2a), darkC = C(PAL.dark);
  const straw = C(0x8d7f4d), strawPale = C(0xa39866);
  const o = V.o;
  /**
   * Turf colour. One green for the whole roof with broad, soft patches (wetter, greener low down; paler and drier up
   * toward the smoke hole, where the grass grows long and seeds), each sod only a shade off its neighbours, a darker
   * line at each course's cut nose and at each joint, so the courses and the sods read, not lumps of moss.
   */
  const grass = (a, s) => {
    const sa = Math.sin(a), ca = Math.cos(a);
    const n1 = fbm3(sa * 2.2 + 11 + o, s.t * 3.6, ca * 2.2, 2), n2 = vnoise3(sa * 5 + o, s.t * 8, ca * 5);
    const c = lush.clone().lerp(wet, 0.35 + 0.4 * (n1 - 0.5)).lerp(mid, smoothstep(0.35, 0.8, s.t) * 0.6);
    c.multiplyScalar(0.92 + 0.14 * s.shade);
    // (fix round) each sod its own patch: about one in four drier and straw-tinged, one in five a deeper wet green,
    // one in eight browner where the turf has thinned; the rest a shade off their neighbours. The patchwork, not the
    // courses' lines, is what reads from above
    const pk = s.patch ?? 0.5;
    // (M4 w8 eye round: "patch in different grass") the patches are stronger: dry straw-grey sods, deep wet green ones,
    // thin brown ones, and a few re-laid with a paler, younger turf
    if (pk > 0.8) c.lerp(dry, 0.35 + 0.6 * (pk - 0.8)).lerp(straw, 0.12);
    else if (pk > 0.72) c.lerp(dry, 0.22);
    else if (pk < 0.16) c.lerp(wet, 0.5).multiplyScalar(0.82);
    else if (pk < 0.27) c.lerp(earth, 0.26);
    else if (pk > 0.6 && pk < 0.66) c.lerp(mid, 0.4).multiplyScalar(1.12);
    // drier toward the top: the long grass there is paler, with straw-coloured seed heads
    const dryT = smoothstep(0.5, 0.92, s.t) * (0.55 + 0.45 * n2);
    c.lerp(dry, dryT * 0.45).lerp(straw, dryT * 0.22);
    c.lerp(moss, (1 - smoothstep(0, 0.25, s.t)) * 0.25);           // the lowest course stays wet and mossy
    // (M4 w8 fix round: "from above the roofs read as tiered cakes": every patch was one sod, so the courses still
    // drew the rings) patches that cross the courses: islands of dark wet moss 0.6-1.5 m across where rain runs and
    // stands, dry straw-grey islands where the sun bakes the turf, and a few bare brown spots where it has torn; they
    // run over the course lines, so from across the ravine the roof reads as worn turf, not stacked rings
    {
      const rr = s.r ?? 2;
      const q = fbm3(sa * rr * 1.25 + 31 + o, s.t * 3.2 + o * 0.2, ca * rr * 1.25, 2);
      const q2 = vnoise3(sa * rr * 2.6 - o, s.t * 7 + 5, ca * rr * 2.6 + 17);
      const wetI = smoothstep(0.58, 0.66, q), dryI = smoothstep(0.42, 0.35, q);
      c.lerp(wet, wetI * 0.6).lerp(moss, wetI * 0.35).multiplyScalar(1 - 0.22 * wetI);
      c.lerp(dry, dryI * 0.55).lerp(straw, dryI * 0.25);
      const torn = smoothstep(0.78, 0.86, q2) * (1 - wetI);
      c.lerp(earth, torn * 0.55);
    }
    // a course's nose: the cut edge, earth and shadow under the grass (the line that shows each course)
    // (fix round: the darker nose and under-shade drew every course as a dark ring, a tiered cake close and a beehive
    // from above; the step's own shadow shows the course, the colour only a little)
    c.lerp(jointC, s.nose * 0.16);
    // the shade just under the next course's nose, and the joint between two sods
    c.lerp(jointC, (s.under || 0) * 0.18);
    c.lerp(jointC, s.joint * (V.far ? 0.55 : 0.4));
    let k = 0.92 + 0.1 * n2;
    if (s.t > 0.93) k *= 0.85;                // smoke-darkened at the collar
    return c.multiplyScalar(k);
  };
  const lipColour = (name, a, p, g) => {
    if (name === 'grass') return g.clone().multiplyScalar(0.85);
    if (name === 'grassDk') return g.clone().lerp(earthDk, 0.35).multiplyScalar(0.7);
    if (name === 'mat') return matC.clone().multiplyScalar(0.85 + 0.3 * vnoise3(Math.sin(a) * 40, p.y * 30, Math.cos(a) * 40));
    if (name === 'dark') return darkC.clone().lerp(earthDk, 0.4);
    const e = earthDk.clone().lerp(earth, 0.35 + 0.65 * vnoise3(Math.sin(a) * 30, p.y * 25, Math.cos(a) * 30));
    return name === 'earthDk' ? e.multiplyScalar(0.8) : e;
  };
  // per-vertex colour: Bucket.add paints one tone x k, so add white and write the turf's colours in after
  const paint = (geo, kind, cols) => {
    const n0 = B.pos.length / 3;
    B.put(kind, geo, { surf: 'rubber', tone: 0xffffff, wear: 0, colorFn: () => 1 });
    for (let i = 0; i < cols.length / 3; i++) { B.col[(n0 + i) * 3] = cols[i * 3]; B.col[(n0 + i) * 3 + 1] = cols[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = cols[i * 3 + 2]; }
  };
  // (the far hut, V.far: the same roof drawn coarse for 40 m and more: 40 lip columns, course columns 0.32 m apart,
  // no joint grooves, no collar stones, no grass blades, plain weight stones; the course noses darker so the courses
  // still read from across the ravine)
  const NL = V.far ? 32 : NS;
  const angle = (i) => (i === NL ? 0 : (i / NL) * TAU);
  /** A grid of rows (each row the same count of {x, y, z, c}, the last column the first again) as one turf mesh. */
  const putGrid = (rows) => {
    const W = rows[0].length, pos = [], idx = [], col = [];
    for (const row of rows) for (const v of row) pos.push(v.x, v.y, v.z);
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W - 1; i++) {
      const A = j * W + i, Bq = j * W + i + 1, Cq = (j + 1) * W + i + 1, D = (j + 1) * W + i;
      for (const k of [A, Bq, Cq, A, Cq, D]) { idx.push(k); const v = rows[Math.floor(k / W)][k % W]; col.push(v.c.r, v.c.g, v.c.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // the seam at angle 0 is two columns of the same points: give both the same (averaged) normal
    const nA = g.attributes.normal;
    for (let j = 0; j < rows.length; j++) { const a = j * W, b = j * W + W - 1; const nx = nA.getX(a) + nA.getX(b), ny = nA.getY(a) + nA.getY(b), nz = nA.getZ(a) + nA.getZ(b), l = Math.hypot(nx, ny, nz) || 1; nA.setXYZ(a, nx / l, ny / l, nz / l); nA.setXYZ(b, nx / l, ny / l, nz / l); }
    paint(g, KIND.sod, col);
    g.dispose();
  };
  // THE LIP at the eave: from the eave's own point down round the lip and in to the wall head (NS columns)
  {
    const lips = [];
    for (let i = 0; i <= NL; i++) lips.push(lipAt(angle(i), V));
    const rows = [];
    for (let k = lips[0].length - 1; k >= -1; k--) {
      if (V.far && k > 0 && k < lips[0].length - 1 && k % 2) continue;
      const row = [];
      for (let i = 0; i <= NL; i++) {
        const a = (i / NL) * TAU, E = sodAt(0, angle(i), V);
        const p = k < 0 ? { r: E.r, y: E.y, c: 'grass' } : lips[i][k];
        row.push({ x: Math.sin(a) * p.r, y: p.y, z: Math.cos(a) * p.r, c: lipColour(p.c, a, p, grass(angle(i), E)) });
      }
      rows.push(row);
    }
    putGrid(rows);
  }
  // THE COURSES: each its own strip from its nose up to where it runs under the next course. Its columns are about 9 cm
  // apart round the roof, plus two at every joint (1.2 cm each side of it), so each joint is a clean groove and each
  // sod's end is its own height
  {
    const Cc = courses(V);
    for (let k = 0; k < Cc.K; k++) {
      const c = Cc.list[k];
      const us = V.far ? (k === 0 ? [0, 0.5, 1.0, 1.1] : k === Cc.K - 1 ? [0, NOSE_U, 0.5, 1.0] : [0, NOSE_U, 0.5, 1.0, 1.1])
        : k === 0 ? [0, 0.35, 0.65, 0.92, 1.0, 1.1] : k === Cc.K - 1 ? [0, NOSE_U, ROUND_U, 0.35, 0.65, 0.85, 1.0] : [0, NOSE_U, ROUND_U, 0.35, 0.65, 0.92, 1.0, 1.1];
      const rMid = domeAt((k + 0.5) * Cc.dt, V.p).r;
      // (M4 w8: the far roof keeps its joints too, two columns 4 cm each side of each joint, and its other columns go
      // 0.58 m apart to pay for them: a sod is 0.8-0.9 m long, so most keep one column of their own)
      const nU = Math.max(V.far ? 10 : 24, Math.ceil((TAU * rMid) / (V.far ? 0.58 : 0.105)));
      const dl = (V.far ? 0.04 : 0.012) / rMid;
      const jc = c.joints.flatMap((J) => [wrapA(J - dl), wrapA(J + dl)]);
      const angs = [...jc];
      for (let i = 0; i < nU; i++) { const a = (i / nU) * TAU; if (!jc.some((q) => Math.abs(turn(q, a)) < dl * 1.5)) angs.push(a); }
      angs.sort((x, y) => x - y);
      angs.push(angs[0] + TAU);
      const rows = us.map((u) => angs.map((a) => {
        const q = courseAt(Cc, k, u, a, V);
        let col = grass(a, q);
        // (M4 w8) far off, each course a shade off the one below it (the courses read as laid rows from above) and its
        // nose a little darker; never a dark ring: the joints break every course into sods
        // (M4 w8 eye round: alternate courses a shade apart drew rings from above; each sod its own shade instead)
        if (V.far) col = col.clone().multiplyScalar(0.92 + 0.14 * q.shade);
        if (k > 0 && u <= NOSE_U) col = (V.far ? col.clone().lerp(jointC, 0.22) : lipColour(u === 0 ? 'earthDk' : 'earth', a, q, col).lerp(col, 0.45));
        if (u > 1) col = col.clone().lerp(jointC, 0.5);
        return { x: Math.sin(a) * q.r, y: q.y, z: Math.cos(a) * q.r, c: col };
      }));
      putGrid(rows);
    }
  }

  // THE CROWN (M4 w8, Dec 7: "from above the roofs read as round domes, no ridge"): the top sods are laid as a thick
  // roll round the smoke hole, a ridge of turf 0.12-0.16 m proud of the roof, broken into five or six rolled sods with a
  // dip where two meet. From above it is the roof's ridge: a dark ring under its lip, its top lit, the collar inside it.
  {
    const nA = V.far ? 20 : 72, nT = V.far ? 5 : 9;
    const t0 = 0.9, D0 = domeAt(t0, V.p);
    const ends = [];
    for (let q = 0, a = 0.4 + 0.3 * hash01(V.seed, 5); q < 6; q++) { ends.push(a); a += TAU / 6 * (0.8 + 0.4 * hash01(V.seed + q, 9)); }
    const rows = [];
    for (let j = 0; j <= nT; j++) {
      // the roll's section: from its foot on the downhill side (j 0), over its top, to its foot by the collar (j nT)
      const th = Math.PI * (j / nT);
      const row = [];
      for (let i = 0; i <= nA; i++) {
        const a = i === nA ? 0 : (i / nA) * TAU;
        let dip = 1;
        for (const e of ends) dip = Math.min(dip, smoothstep(0.0, 0.16, Math.abs(turn(e, a)) * D0.r));
        const hgt = (0.12 + 0.04 * vnoise3(Math.sin(a) * 4 + V.o, 2.2, Math.cos(a) * 4)) * (0.55 + 0.45 * dip);
        const wid = 0.2 + 0.03 * vnoise3(Math.sin(a) * 6 + V.o, 7.1, Math.cos(a) * 6);
        const rr = D0.r + 0.02 + wid * Math.cos(th) * 0.9 - 0.04;
        const base = domeAt(Math.min(1, t0 + (0.08 * (1 - Math.cos(th)) / 2)), V.p);
        const y = base.y + (V.far ? 0.004 : 0) + hgt * Math.sin(th) + 0.01;
        const g0 = grass(a, { t: 0.97, shade: hash01(Math.floor(a * 6 / TAU) + V.seed, 3), patch: 0.5, nose: 0, under: 0, joint: 0 });
        // lit on top, the dark cut earth under its downhill lip
        const col = j === 0 ? earthDk.clone().lerp(g0, 0.3) : j === 1 ? g0.clone().lerp(jointC, 0.35) : g0.clone().lerp(wet, 0.25).multiplyScalar(0.9 + 0.12 * Math.sin(th));
        row.push({ x: Math.sin(a) * rr, y, z: Math.cos(a) * rr, c: col });
      }
      rows.push(row);
    }
    putGrid(rows);
  }
  // the smoke hole's collar: a ring of stones, dark inside
  {
    const top = domeAt(1);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, rc = ROOF.collarR + 0.03;
      // (the far roof draws no collar stones, but takes the same random draws, so its weight stones lie where the near one's do)
      if (V.far) { R(); R(); continue; }
      const sg = stoneGeo(0.24, 0.17 + 0.05 * R(), 0.16, i * 5.7 + 91 + o, { pillow: 0.02, chamfer: 0.02, jag: 0.015 });
      B.put(KIND.stone, sg, { matrix: M(Math.sin(a) * rc, top.y + 0.04, Math.cos(a) * rc, a, 0.15, (R() - 0.5) * 0.2), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.6, colorFn: stoneShade(i + 300, 0.78) });
      sg.dispose();
    }
    const d = new THREE.CircleGeometry(ROOF.collarR - 0.02, 12);
    d.rotateX(-Math.PI / 2);
    B.put(KIND.dark, d, { matrix: M(0, top.y + 0.06, 0), surf: 'rubber', tone: PAL.dark, wear: 0 });
    d.dispose();
  }
  // THE WEIGHT LINE: a row of weight stones on the first course, just above the eave's edge, one every 0.75-0.95 m
  // all round except over the door. Each is a rounded field cobble lying along the ring, part sunk in the turf, grey
  // wet basalt, darker than the turf (never a pale patch) but never black.
  let placed = 0;
  const stoneFeet = [];
  {
    const ts = 0.045;
    let a = R() * 0.4;
    while (a < TAU - 0.2) {
      const step = (0.75 + 0.2 * R()) / HUT.eaveR;
      const aa = a + (R() - 0.5) * 0.04;
      a += step;
      if (Math.abs(turn(0, aa)) < 0.42) continue;
      const s = sodAt(ts + 0.02 * R(), aa, V);
      const Ls = 0.44 + 0.14 * R(), Wd = 0.27 + 0.07 * R(), T = 0.16 + 0.04 * R();
      const slope = Math.atan2(s.nr, s.ny);
      // a rounded field cobble (a squashed, dented ball), not a cut slab: flat dark slabs read as holes in the roof
      // (second film at c8447823); grey wet basalt with no moss on it, half sunk in the turf
      const sg = V.far ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 1);   // (M4 w8: far, 8 faces: 12 fewer a stone pays for the far roof's joints)
      const pp = sg.attributes.position;
      for (let q = 0; q < pp.count; q++) {
        const x = pp.getX(q), y = pp.getY(q), z = pp.getZ(q);
        const k = 0.86 + 0.24 * hash01(Math.round(x * 50) + placed * 3.3, Math.round(y * 50) + o, Math.round(z * 50));
        pp.setXYZ(q, x * k * Ls / 2, Math.max(y, -0.4) * k * T / 2, z * k * Wd / 2);
      }
      sg.computeVertexNormals();
      sg.rotateY(Math.PI / 2 + (R() - 0.5) * 0.3);  // long round the ring
      // (eye round, Dec 6: "pasted ovals, pale buttons") half sunk in the turf, darker, moss in the creases (the shader's
      // cobble), and a ring of short grass round its foot so the turf grows up against it
      const sink = -T * 0.42;
      const n0 = B.pos.length / 3;
      B.put(KIND.cobble, sg, { matrix: M(Math.sin(aa) * (s.r + s.nr * sink), s.y + s.ny * sink, Math.cos(aa) * (s.r + s.nr * sink), aa, slope), surf: 'rubber', tone: PAL.basalt[placed % 2 ? 5 : 1], wear: 0.2, colorFn: stoneShade(placed + 650 + o, 0.36) });
      const mossC = new THREE.Color(0x34431f);
      for (let q = n0; q < B.pos.length / 3; q++) {
        const up = B.nor[q * 3 + 1], m = Math.max(0, 0.55 - up) * 0.9 * hash01(q * 0.37 + o, placed);
        B.col[q * 3] += (mossC.r - B.col[q * 3]) * m; B.col[q * 3 + 1] += (mossC.g - B.col[q * 3 + 1]) * m; B.col[q * 3 + 2] += (mossC.b - B.col[q * 3 + 2]) * m;
      }
      sg.dispose();
      stoneFeet.push({ a: aa, r: s.r, y: s.y, Ls, Wd });
      placed++;
    }
  }
  // LONG GRASS AT THE TOP: tufts of three blades, few and short half way up, more and longer toward the smoke hole (up
  // to 0.25 m; at 0.3 m and straw-pale they read as a hay wig, first film at 6fc062a9), leaning down the slope and a little with the wind, dark at the root and pale at the tip. Each blade one
  // triangle, both sides. Its normal is the turf's, so it shades as the turf does.
  {
    const tris = [], nors = [], cols = [];
    const wind = new THREE.Vector3(0.35, 0, 0.2);
    const TUFTS = V.far ? 0 : 210, FOOT = V.far ? 0 : 3, FRINGE = V.far ? 0 : 230;
    let made = 0;
    // first the short grass round each weight stone's foot (FOOT tufts a stone, 4-9 cm), then the long grass up top
    const feet = stoneFeet.flatMap((f, j) => Array.from({ length: FOOT }, (_, q) => ({ a: f.a + ((q - 1) * 0.55 * f.Ls / 2 + (R() - 0.5) * 0.06) / f.r, t: 0.03 + 0.05 * R(), short: true })));
    // (fix round: each course's cut edge read as a clean ruled line, "a tiered cake") grass hangs over the noses: tufts
    // rooted just above a course's edge, leaning down over it, in runs with gaps, so the line breaks up
    {
      const Cf = courses(V);
      for (let q = 0; q < FRINGE; q++) {
        const k = 1 + Math.floor(R() * (Cf.K - 1)), a = R() * TAU;
        if (vnoise3(Math.sin(a) * 6 + k * 2.3, k, Math.cos(a) * 6) < 0.38) { R(); continue; }
        feet.push({ a, t: courseEdge(Cf, k, a, V) + Cf.dt * (0.08 + 0.06 * R()), fringe: true });
      }
    }
    for (let tries = 0; made < TUFTS + feet.length && tries < TUFTS * 6 + feet.length; tries++) {
      const foot = made < feet.length ? feet[made] : null;
      const t = foot ? foot.t : 0.5 + 0.43 * Math.sqrt(R()), a = foot ? foot.a : R() * TAU;
      if (!foot && R() > smoothstep(0.45, 0.85, t) * 0.9 + 0.1) continue;
      const s = sodAt(t, a, V);
      const sa = Math.sin(a), ca = Math.cos(a);
      const N = new THREE.Vector3(sa * s.nr, s.ny, ca * s.nr);
      const down = new THREE.Vector3(sa * s.ny, -s.nr, ca * s.ny);
      const side = new THREE.Vector3(ca, 0, -sa);
      const p = new THREE.Vector3(sa * s.r, s.y, ca * s.r).addScaledVector(N, -0.01);
      const len = foot ? (foot.fringe ? 0.06 + 0.05 * R() : 0.04 + 0.05 * R()) : (0.05 + 0.15 * smoothstep(0.5, 0.9, t)) * (0.75 + 0.5 * R());
      const g0 = grass(a, s);
      const root = g0.clone().multiplyScalar(0.75), tip = g0.clone().lerp(strawPale, 0.15 + 0.2 * smoothstep(0.6, 0.92, t)).multiplyScalar(1.04);
      for (let b = 0; b < 3; b++) {
        const ang = (b / 3) * TAU + R() * 1.2;
        const dir = N.clone().addScaledVector(down, (foot && foot.fringe ? 1.1 : 0.45) + 0.3 * R()).add(wind).addScaledVector(side, Math.cos(ang) * 0.35).normalize();
        const wv = side.clone().multiplyScalar(Math.cos(ang + Math.PI / 2)).addScaledVector(down, Math.sin(ang + Math.PI / 2) * 0.5).normalize().multiplyScalar(0.011);
        const tipP = p.clone().addScaledVector(dir, len);
        const A = p.clone().add(wv), Bv = p.clone().sub(wv);
        tris.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, tipP.x, tipP.y, tipP.z);
        for (let q = 0; q < 3; q++) nors.push(N.x, N.y, N.z);
        cols.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
      }
      made++;
    }
    // both sides: the second copy wound the other way, same normals and colours
    const pos2 = [], nor2 = [], col2 = [];
    for (let i = 0; i < tris.length; i += 9) {
      const T = tris.slice(i, i + 9), Nn = nors.slice(i, i + 9), Cc = cols.slice(i, i + 9);
      pos2.push(...T, T[0], T[1], T[2], T[6], T[7], T[8], T[3], T[4], T[5]);
      nor2.push(...Nn, ...Nn);
      col2.push(...Cc, Cc[0], Cc[1], Cc[2], Cc[6], Cc[7], Cc[8], Cc[3], Cc[4], Cc[5]);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
    bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor2, 3));
    paint(bg, KIND.blade, col2);
    bg.dispose();
  }
  return placed;
}

/** The roof's courses for the Node rows: for each course, its sods' joints (radians) and its lower edge round the roof. */
export function roofCourses(name) {
  const V = ROOF_VARIANTS[name];
  const C = courses(V);
  return C.list.map((c) => ({
    k: c.k, t0: c.t0, joints: c.joints.slice(),
    edge: (a) => (c.k === 0 ? 0 : courseEdge(C, c.k, a, V)),
  }));
}
/** Is the turf there a blade of long grass? (the Node rows: count blades by height over the dome) */
export const ROOF_GRASS = Object.freeze({ tufts: 300, bladesPerTuft: 3, maxLen: 0.25 });

/* ------------------------------------------------------------------ the door */
function door(B, R) {
  const { half, h } = HUT.door;
  const rO = HUT.r + 0.02, rI = HUT.r - HUT.thick;
  // the jambs: tall dressed stones up each side, through the wall's thickness
  for (const side of [-1, 1]) {
    let y = 0;
    let n = 0;
    while (y < h - 0.05) {
      const sh = Math.min(h - y, 0.32 + 0.12 * R());
      const x = side * (half + 0.13);
      // the stone's face is the reveal: its length runs through the wall, its face turned to the opening
      const g = stoneGeo(HUT.thick + 0.02, sh - 0.02, 0.26, n * 4.1 + side * 7, { pillow: 0.012, chamfer: 0.014, jag: 0.008 });
      g.rotateY(Math.PI / 2);
      B.put(KIND.stone, g, { matrix: M(x, y + sh / 2, (rO + rI) / 2, side > 0 ? Math.PI : 0), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.5, colorFn: stoneShade(n + side * 40, 1.05) });
      g.dispose();
      y += sh; n++;
    }
  }
  // the lintel: two laurel logs across the opening, through the wall
  for (const [dz, rr] of [[rO - 0.12, 0.1], [rI + 0.16, 0.09]]) {
    const g = new THREE.CylinderGeometry(rr, rr * 1.06, half * 2 + 0.75, 8, 1, false);
    g.rotateZ(Math.PI / 2);
    B.put(KIND.timber, g, { matrix: M(0, h + 0.1, dz), surf: 'bisque', tone: PAL.laurelSilver, wear: 0.7,
      colorFn: (p, n, k) => k * (0.8 + 0.35 * vnoise3(p.x * 14, p.y * 2, p.z * 2)) });
    g.dispose();
  }
  // the threshold: a long flat stone, worn
  {
    const g = stoneGeo(half * 2 + 0.3, HUT.thick + 0.3, 0.12, 77, { pillow: 0.008, chamfer: 0.02, jag: 0.01 });
    g.rotateX(-Math.PI / 2);   // its face up
    B.put(KIND.stone, g, { matrix: M(0, 0.02, (rO + rI) / 2 + 0.08), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.3, colorFn: stoneShade(9, 1.1) });
    g.dispose();
  }
  // the felt curtain, hung from the inner lintel: folds, its right third drawn back and tied
  const W = half * 2 + 0.04, H = h - 0.04, NX = 14, NY = 12, zc = rI + 0.24;
  const tris = [];
  const pt = (u, v) => {
    // u 0..1 across, v 0..1 down; the drawn-back side (u > 0.62) gathers toward the jamb and up
    const drawn = Math.max(0, (u - 0.62) / 0.38);
    const x = -W / 2 + W * (u < 0.62 ? u : 0.62 + (u - 0.62) * (0.35 + 0.65 * (1 - v * 0.9)));
    const fold = 0.035 * Math.sin(u * 22 + v * 0.8) * (0.5 + 0.5 * v) + drawn * 0.05 * Math.sin(u * 40);
    const y = h - 0.02 - H * v * (1 - drawn * 0.15);
    return [x, y, zc + fold + 0.02 * v];
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = pt(i / NX, j / NY), b = pt((i + 1) / NX, j / NY), c = pt((i + 1) / NX, (j + 1) / NY), d = pt(i / NX, (j + 1) / NY);
    tris.push(...a, ...d, ...c, ...a, ...c, ...b);
  }
  const cg = twoSided(tris);
  B.put(KIND.felt, cg, { surf: 'rubber', tone: PAL.felt, wear: 0.3, colorFn: (p, n, k) => k * (0.86 + 0.22 * vnoise3(p.x * 6, p.y * 6, p.z * 6)) * (p.y < 0.2 ? 0.8 : 1) });
  cg.dispose();
  // its hem: a gold-ochre band with dark graduated ticks (long every fifth)
  {
    const y = h - 0.04 - H + 0.06;
    const g = new THREE.BoxGeometry(W * 0.62, 0.05, 0.012);
    B.put(KIND.felt, g, { matrix: M(-W / 2 + W * 0.31, y, zc + 0.045), surf: 'rubber', tone: PAL.ochre, wear: 0.2 });
    g.dispose();
    for (let i = 0; i < 16; i++) {
      const tl = i % 5 === 0 ? 0.045 : 0.025;
      const tg = new THREE.BoxGeometry(0.008, tl, 0.006);
      B.put(KIND.ink, tg, { matrix: M(-W / 2 + 0.03 + i * (W * 0.6 / 16), y + 0.02 + tl / 2, zc + 0.052), surf: 'rubber', tone: PAL.ochre, wear: 0, colorFn: () => 0.45 });
      tg.dispose();
    }
    // the tie that holds the drawn side
    const tie = new THREE.TorusGeometry(0.05, 0.012, 4, 10);
    B.put(KIND.rope, tie, { matrix: M(W / 2 - 0.12, h * 0.48, zc + 0.04, 0, 0, 0), surf: 'rubber', tone: PAL.rope, wear: 0.2 });
    tie.dispose();
  }
}

/* ------------------------------------------------------------------ the fog-net frame */
/**
 * A fog-net frame about its own middle at the ground (local y 0), the net across x, the wind blowing to +z. `w` is
 * the span between the poles, `h` the net's height, `y0` its foot over the ground. `ground(x, z)` gives the ground's
 * height in this local frame, so the poles, the pegs and the jar stand on the real slope.
 */
// `drying`: a cloth thrown over the top bar to dry (eye round, Dec 6: "nothing is drying on it"), at x along the bar
export function netFrame(B, R, { w = 3.0, h = 1.9, y0: foot = 0.85, ground = () => 0, drying = null } = {}) {
  const N = { w, h, y0: foot };
  const m0 = new THREE.Matrix4();
  const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m0);
  const pole = (a, b, r0, r1, tone) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, 7, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const mm = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    B.put(KIND.timber, g, { matrix: mm, surf: 'bisque', tone, wear: 0.6, colorFn: (p, n, k) => k * (0.8 + 0.3 * vnoise3(p.x * 3, p.y * 18, p.z * 3)) });
    g.dispose();
  };
  const top = N.y0 + N.h + 0.25;
  // two poles set into the ground (0.6 m down into it at each foot)
  const gl = ground(-N.w / 2 - 0.1, 0), gr = ground(N.w / 2 + 0.1, 0);
  pole(at(-N.w / 2 - 0.1, gl - 0.6, 0), at(-N.w / 2 - 0.1, top + 0.3, 0), 0.075, 0.06, PAL.laurelSilver);
  pole(at(N.w / 2 + 0.1, gr - 0.6, 0), at(N.w / 2 + 0.1, top + 0.22, 0), 0.075, 0.06, PAL.laurel);
  // the top and bottom bars, lashed on
  pole(at(-N.w / 2 - 0.3, top, 0.07), at(N.w / 2 + 0.3, top - 0.04, 0.07), 0.045, 0.045, PAL.laurel);
  pole(at(-N.w / 2 - 0.2, N.y0 - 0.05, 0.07), at(N.w / 2 + 0.2, N.y0 - 0.07, 0.07), 0.04, 0.04, PAL.laurelDk);
  for (const [x, y] of [[-N.w / 2 - 0.1, top], [N.w / 2 + 0.1, top - 0.04], [-N.w / 2 - 0.1, N.y0 - 0.05], [N.w / 2 + 0.1, N.y0 - 0.07]]) {
    const g = new THREE.TorusGeometry(0.075, 0.016, 3, 8);
    g.rotateY(Math.PI / 2);
    B.put(KIND.rope, g, { matrix: m0.clone().multiply(M(x, y, 0.035)), surf: 'rubber', tone: PAL.rope, wear: 0.3 });
    g.dispose();
  }
  // the net: a cloth of fine knitted mesh, bellied unevenly downwind (local +z) by the trade wind, slack at its foot, torn
  // at one upper corner. The geometry is the cloth; the runtime shader cuts its 3.5 cm mesh (kind `net`). Over it, the
  // heavier cords a net is hung by: a selvedge along each bar and a tie down the cloth every 0.75 m. (Coarse strands as
  // geometry read as wire fencing, square or diamond.)
  const tris = [];
  const y0 = N.y0, y1 = top - 0.05, x0 = -N.w / 2, x1 = N.w / 2;
  const bow = (x, y) => {
    const u = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), v = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return (0.13 + 0.1 * vnoise3(x * 1.1, y * 1.3, 4.2)) * Math.sin(Math.PI * u) * Math.pow(Math.sin(Math.PI * v), 0.8) + 0.035 * (vnoise3(x * 3.1, y * 2.7, 9) - 0.5) * Math.sin(Math.PI * u);
  };
  const sag = (x, y) => -0.07 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)))) * Math.pow(1 - Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), 3);
  const torn = (x, y) => ((x - (x1 - 0.5)) / 0.48) ** 2 + ((y - (y1 - 0.38)) / 0.4) ** 2 < 1;
  // (R-M4-15: the town back under 60,000 triangles: the cloth on a 16 x 9 grid, not 24 x 14; the bow is smooth, so it
  // keeps its shape)
  const CX = Math.round(13.4 * N.w / 3), CY = 9;
  const cp = (i, j) => { const x = x0 + (x1 - x0) * i / CX, y = y0 + (y1 - y0) * j / CY; return at(x, y + sag(x, y), bow(x, y)); };
  for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) {
    const xm = x0 + (x1 - x0) * (i + 0.5) / CX, ym = y0 + (y1 - y0) * (j + 0.5) / CY;
    if (torn(xm, ym)) continue;
    const A = cp(i, j), Bv = cp(i + 1, j), Cv = cp(i + 1, j + 1), D = cp(i, j + 1);
    tris.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, Cv.x, Cv.y, Cv.z, A.x, A.y, A.z, Cv.x, Cv.y, Cv.z, D.x, D.y, D.z);
  }
  const cloth = twoSided(tris);
  // weathered unevenly: greyer and darker where it stays wet (the foot), paler where the sun bleaches it
  B.put(KIND.net, cloth, { surf: 'rubber', tone: PAL.net, wear: 0, colorFn: (p, n, k) => (0.8 + 0.3 * vnoise3(p.x * 1.7, p.y * 2.3, p.z * 1.7)) * (p.y < N.y0 + 0.4 ? 0.85 : 1) });
  cloth.dispose();
  // the cords: selvedges along both bars, ties down the cloth, and the torn corner's loose flap hanging
  const cords = [];
  const cord = (pts, wd) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [px, py] = pts[k], [qx, qy] = pts[k + 1];
      const L = Math.hypot(qx - px, qy - py) || 1, ox = (-(qy - py) / L) * wd, oy = ((qx - px) / L) * wd;
      const A = at(px - ox, py - oy + sag(px, py), bow(px, py) + 0.004), Bv = at(px + ox, py + oy + sag(px, py), bow(px, py) + 0.004);
      const Cv = at(qx + ox, qy + oy + sag(qx, qy), bow(qx, qy) + 0.004), D = at(qx - ox, qy - oy + sag(qx, qy), bow(qx, qy) + 0.004);
      cords.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, Cv.x, Cv.y, Cv.z, A.x, A.y, A.z, Cv.x, Cv.y, Cv.z, D.x, D.y, D.z);
    }
  };
  for (const y of [y0 + 0.02, y1 - 0.02]) {
    const pts = [];
    for (let i = 0; i <= CX; i++) { const x = x0 + (x1 - x0) * i / CX; if (!torn(x, y)) pts.push([x, y]); else if (pts.length > 1) { cord(pts.splice(0), 0.008); } }
    if (pts.length > 1) cord(pts, 0.008);
  }
  for (let x = x0 + 0.375; x < x1; x += 0.75) {
    const pts = [];
    for (let j = 0; j <= CY; j++) { const y = y0 + (y1 - y0) * j / CY; if (!torn(x, y)) pts.push([x + 0.012 * Math.sin(j * 1.7 + x * 5), y]); }
    cord(pts, 0.006);
  }
  {
    // the flap: a loose tongue of the torn cloth hanging from the tear's lower edge
    const fx = x1 - 0.5, fy = y1 - 0.78, fl = [];
    for (let k = 0; k <= 4; k++) fl.push([fx - 0.18 + 0.36 * (k / 4), fy]);
    const flap = [];
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = fl[k], [bx] = fl[k + 1];
      const A = at(ax, ay + sag(ax, ay), bow(ax, ay)), Bv = at(bx, ay + sag(bx, ay), bow(bx, ay));
      const C = at(bx + 0.02, ay - 0.22 - 0.04 * (k % 2), bow(bx, ay) + 0.06), D = at(ax + 0.02, ay - 0.24 + 0.03 * (k % 2), bow(ax, ay) + 0.06);
      flap.push(A.x, A.y, A.z, D.x, D.y, D.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, Bv.x, Bv.y, Bv.z);
    }
    const fg = twoSided(flap);
    B.put(KIND.net, fg, { surf: 'rubber', tone: PAL.net, wear: 0, colorFn: () => 0.8 });
    fg.dispose();
  }
  const ng = twoSided(cords);
  B.put(KIND.rope, ng, { surf: 'rubber', tone: PAL.rope, wear: 0, colorFn: (p, n, k) => 0.8 + 0.25 * vnoise3(p.x * 3, p.y * 3, p.z * 3) });
  ng.dispose();
  if (drying) {
    // the cloth: 0.8 m wide, hanging 0.5-0.6 m down each side of the bar, sagging between the bar and its hems
    const cw = 0.8, NXd = 4, path = [[-0.6, -0.07], [-0.3, -0.065], [-0.08, -0.055], [0.04, 0], [-0.08, 0.055], [-0.3, 0.065], [-0.52, 0.075]];
    const pts = (i, j) => {
      const x = drying.x - cw / 2 + (cw * i) / NXd, [dy, dz] = path[j];
      const sway = 0.03 * Math.sin(i * 1.9 + j * 0.7) * Math.abs(dy) * 2;
      return at(x + sway * 0.5, top + 0.045 + dy - (j === 0 || j === path.length - 1 ? 0.03 * Math.sin(i * 2.3) : 0), 0.07 + dz * 1.6 + sway);
    };
    const dt = [];
    for (let j = 0; j < path.length - 1; j++) for (let i = 0; i < NXd; i++) {
      const A = pts(i, j), Bv = pts(i + 1, j), Cv = pts(i + 1, j + 1), D = pts(i, j + 1);
      dt.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, Cv.x, Cv.y, Cv.z, A.x, A.y, A.z, Cv.x, Cv.y, Cv.z, D.x, D.y, D.z);
    }
    const dg = twoSided(dt);
    const tone = drying.tone ?? PAL.feltLt;
    B.put(KIND.felt, dg, { surf: 'rubber', tone, wear: 0, colorFn: (p) => 0.85 + 0.2 * vnoise3(p.x * 6, p.y * 6, p.z * 6) - (Math.abs(((p.x * 5) % 1 + 1) % 1 - 0.5) < 0.06 ? 0.25 : 0) });
    dg.dispose();
  }
  // two guy ropes back to pegs, downwind, each peg on the ground
  for (const sx of [-1, 1]) {
    const px = sx * (N.w / 2 + 0.6), pz = 1.9;
    const a = at(sx * (N.w / 2 + 0.1), top + 0.1, 0), b = at(px, ground(px, pz) + 0.1, pz);
    cable(B, [a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.08, 0)), b], 0.012, { segs: 8, radial: 4, surf: 'rubber', tone: PAL.rope, wear: 0.2 });
    // cable() is hs.mjs's: it adds through Bucket.add, so mark its vertices here
    while (B.labels.length < B.pos.length / 3) { const i = B.labels.length; B.labels.push(KIND.rope); B.uv[i * 2 + 1] = Math.min(1, Math.max(0, (B.pos[i * 3 + 1] + 4) / 40)); }
    const peg = new THREE.CylinderGeometry(0.03, 0.015, 0.5, 5);
    B.put(KIND.timber, peg, { matrix: M(b.x, b.y - 0.12, b.z, 0, 0.3, 0), surf: 'bisque', tone: PAL.laurelDk, wear: 0.4 });
    peg.dispose();
  }
  // the gutter: a split laurel log under the net, falling to a clay jar at its low end
  {
    const ga = at(x0 - 0.2, y0 - 0.32, 0.18), gb = at(x1 + 0.35, y0 - 0.48, 0.18);
    const d = new THREE.Vector3().subVectors(gb, ga), L = d.length();
    const g = new THREE.CylinderGeometry(0.09, 0.09, L, 10, 1, true, Math.PI / 2, Math.PI);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const mm = new THREE.Matrix4().compose(ga.clone().add(gb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    B.put(KIND.timber, g, { matrix: mm, surf: 'bisque', tone: PAL.laurel, wear: 0.5 });
    g.dispose();
    for (const s of [0.25, 0.75]) {
      const p = ga.clone().lerp(gb, s);
      pole(new THREE.Vector3(p.x, ground(p.x, p.z) - 0.4, p.z), new THREE.Vector3(p.x, p.y - 0.06, p.z), 0.03, 0.03, PAL.laurelDk);
    }
    const jx = gb.x + 0.1, jz = gb.z + 0.05;
    jar(B, jx, Math.min(gb.y - 0.62, ground(jx, jz) - 0.03), jz, 0.62);
  }
}

/** A clay water jar (a lathe), its foot at (x, y, z). */
export function jar(B, x, y, z, s = 1) {
  const prof = [[0.0, 0], [0.16, 0.02], [0.24, 0.18], [0.27, 0.36], [0.22, 0.56], [0.12, 0.66], [0.1, 0.72], [0.14, 0.76], [0.12, 0.78], [0.0, 0.76]]
    .map(([r, h]) => new THREE.Vector2(r * s, h * s));
  const g = new THREE.LatheGeometry(prof, 8);   // (fix round: 8 round, was 10: room for the fields)
  B.put(KIND.earth, g, { matrix: M(x, y, z), surf: 'bisque', tone: PAL.clay, wear: 0.5, colorFn: (p, n, k) => k * (0.85 + 0.25 * vnoise3(p.x * 8, p.y * 8, p.z * 8)) * (p.y - y < 0.12 * s ? 0.75 : 1) });
  g.dispose();
}

/* ------------------------------------------------------------------ things by the door */
/**
 * A bench by the door about its own middle at the ground (y 0), its length along x (fix round, Dec 6 check: "plain block
 * benches"): a split laurel log, its flat face up and worn pale by sitting, its round side still in grey bark, resting
 * on two rough field stones of different size, each sunk a little in the ground. The log is not a straight bar: it
 * swells and thins along its length and its ends are cut at a slant, end grain darker. About 70 triangles.
 */
export function bench(B, seed = 0) {
  const R = rng(5100 + seed * 7);
  // the two legs: rough stones, the left one a little taller, each turned its own way
  const legs = [[-0.44 + 0.05 * (R() - 0.5), 0.34 + 0.04 * R()], [0.43 + 0.05 * (R() - 0.5), 0.3 + 0.04 * R()]];
  for (const [d, h] of legs) {
    const g = stoneGeo(0.3 + 0.08 * R(), h + 0.08, 0.32 + 0.06 * R(), d * 10 + 3 + seed, { pillow: 0.03, chamfer: 0.04, jag: 0.03 });
    B.put(KIND.stone, g, { matrix: M(d, (h + 0.08) / 2 - 0.08, 0, Math.PI / 2 + (R() - 0.5) * 0.5, (R() - 0.5) * 0.08, (R() - 0.5) * 0.08), surf: 'bisque', tone: PAL.basalt[(seed + (d > 0 ? 3 : 1)) % PAL.basalt.length], wear: 0.5, colorFn: stoneShade(d * 10 + 8 + seed) });
    g.dispose();
  }
  // the split log: a half-round section swept along x, the flat face up at yTop
  const yTop = Math.max(legs[0][1], legs[1][1]) + 0.17, L = 1.3 + 0.12 * R(), rr = 0.17 + 0.02 * R();
  const NA = 7, NX = 4;
  const at = (i, j) => {
    // i round the half (0 and NA at the flat face's edges), j along the log
    const u = j / NX, x = -L / 2 + L * u + (j === 0 ? 0.04 : j === NX ? -0.04 : 0) * (i / NA - 0.5) * 2;
    const swell = 1 + 0.08 * Math.sin(u * 3.1 + seed) + 0.04 * (hash01(j * 3.1 + seed, 1) - 0.5);
    const a = Math.PI * (i / NA);
    return [x, yTop - Math.sin(a) * rr * swell, Math.cos(a) * rr * 0.85 * swell];
  };
  const pos = [], cols = [];
  // (second film: a pale top read as a sawn plank) the seat is grey weathered wood, only a shade lighter than the bark
  const bark = new THREE.Color(PAL.laurelDk), worn = new THREE.Color(0x6f675a), endC = new THREE.Color(0x4a3c2d);
  const tri = (a, b, c, col) => { pos.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) cols.push(col.r, col.g, col.b); };
  for (let j = 0; j < NX; j++) for (let i = 0; i < NA; i++) {
    const c = bark.clone().multiplyScalar(0.85 + 0.3 * hash01(i + seed, j));
    tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), c); tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), c);
  }
  // the flat face, sat smooth: one strip along the log
  for (let j = 0; j < NX; j++) { const c = worn.clone().multiplyScalar(0.92 + 0.12 * hash01(j + seed, 5)); tri(at(0, j), at(0, j + 1), at(NA, j + 1), c); tri(at(0, j), at(NA, j + 1), at(NA, j), c); }
  // the two cut ends: fans of end grain
  for (const j of [0, NX]) {
    const m = at(Math.round(NA / 2), j), mid = [m[0], (yTop + m[1]) / 2 + 0.01, 0];
    for (let i = 0; i < NA; i++) { if (j === 0) tri(mid, at(i + 1, j), at(i, j), endC); else tri(mid, at(i, j), at(i + 1, j), endC); }
    if (j === 0) tri(at(0, j), at(NA, j), mid, endC); else tri(at(NA, j), at(0, j), mid, endC);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const n0 = B.pos.length / 3;
  B.put(KIND.timber, g, { surf: 'bisque', tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = 0; i < cols.length / 3; i++) { B.col[(n0 + i) * 3] = cols[i * 3]; B.col[(n0 + i) * 3 + 1] = cols[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = cols[i * 3 + 2]; }
  g.dispose();
}

/** A stack of split laurel billets about its own middle at the ground, along x. */
export function billets(B, R) {
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const g = new THREE.CylinderGeometry(0.07, 0.075, 0.62, 6, 1, false, 0, Math.PI * (1.2 + 0.6 * R()));
    g.rotateX(Math.PI / 2);
    const off = (i - (3 - row) / 2) * 0.15;
    B.put(KIND.timber, g, { matrix: M(off, 0.05 + row * 0.13, 0, 0, 0, R() * 3), surf: 'bisque', tone: R() < 0.5 ? PAL.laurel : PAL.laurelSilver, wear: 0.6 });
    g.dispose();
  }
}

/* ------------------------------------------------------------------ the hut */
/** The body: the wall from the floor up, the door, the dark inside, the wall head's turf and the felt under the eave. */
export function buildHutBody() {
  const R = rng(4127);
  const B = new KitBucket('hut-body');
  const doorHalf = (HUT.door.half + 0.27) / HUT.r;   // the opening and its jambs, in angle
  // the wall: coursed drystone, open at the door below the lintel
  const laid = drystoneRing(B, R, {
    y0: 0, y1: HUT.wall, rAt: rWall, depth: 0.34, len: [0.3, 0.68], courseH: [0.2, 0.3], seed: 11, tone: 1.2,
    open: (y) => (y < HUT.door.h + 0.2 ? [-doorHalf, doorHalf] : null),
  });
  // the dark core behind the stones (the joints read deep and black), and the dark inside seen through the door
  band(B, KIND.dark, { r0: HUT.r - 0.15, y0: -0.05, r1: HUT.rTop - 0.15, y1: HUT.wall - 0.02, a0: doorHalf, a1: Math.PI * 2 - doorHalf, seg: 40, tone: PAL.core, surf: 'rubber' });
  band(B, KIND.dark, { r0: HUT.r - 0.15, y0: HUT.door.h + 0.2, r1: HUT.rTop - 0.15, y1: HUT.wall - 0.02, a0: -doorHalf, a1: doorHalf, seg: 6, tone: PAL.core, surf: 'rubber' });
  band(B, KIND.dark, { r0: HUT.r - HUT.thick, y0: 0, r1: HUT.rTop - HUT.thick, y1: HUT.wall + 0.6, seg: 32, tone: PAL.dark, surf: 'rubber', inward: true });
  {
    const f = new THREE.CircleGeometry(HUT.r - HUT.thick + 0.02, 24);
    f.rotateX(-Math.PI / 2);
    B.put(KIND.dark, f, { matrix: M(0, 0.01, 0), surf: 'rubber', tone: PAL.earthDk, wear: 0 });
    f.dispose();
    // the roof's underside seen from inside: a dark ceiling over the room, facing down
    const c = new THREE.CircleGeometry(HUT.rTop - HUT.thick + 0.08, 24);
    c.rotateX(Math.PI / 2);
    B.put(KIND.dark, c, { matrix: M(0, HUT.wall - 0.08, 0), surf: 'rubber', tone: PAL.dark, wear: 0 });
    c.dispose();
  }
  door(B, R);
  // the wall head: turf packed on the wall's top up to the roof's underside, so the roof sits on the wall
  band(B, KIND.sod, { r0: HUT.rTop + 0.03, y0: HUT.wall - 0.04, r1: HUT.rTop - 0.03, y1: underY(HUT.rTop - 0.03) + 0.02, seg: 40, tone: 0x3d4a2a, surf: 'rubber',
    colorFn: (p, n, k) => k * (0.7 + 0.5 * vnoise3(p.x * 7, p.y * 7, p.z * 7)) });
  // the felt underlay over the wall head, inside the turf's lip (seen only from below, in its shadow)
  band(B, KIND.felt, { r0: HUT.rTop - 0.08, y0: underY(HUT.rTop - 0.08) - 0.01, r1: HUT.eaveR - 0.16, y1: underY(HUT.eaveR - 0.16) - 0.01, seg: 40, tone: PAL.feltDk, surf: 'rubber' });
  // the damp at a wall's foot belongs where the wall meets the real ground, and at many huts that is the town piece's
  // foundation below the floor: the body's heights are written 1 m up, so its lowest course is not darkened as if it
  // stood in the earth (it would show as a dark band at the floor line on the low side)
  B.rebaseHeights(-1.0);
  if (B.labels.length !== B.pos.length / 3) throw new Error(`hut-body: ${B.labels.length} kind bytes for ${B.pos.length / 3} vertices`);
  return { bucket: B, stones: laid };
}

/**
 * THE FAR HUT's body (for 40 m and more: the judge's count at 597d8152 found twelve full huts of 25-27 k triangles
 * each drawn at any distance, about 313 k triangles in F72-look). A smooth wall of the hut's shape whose vertex colours
 * carry the drystone's grey-green tones in courses, its dark joints and its damp foot; a dark doorway with a lintel; the
 * wall head's turf. About 700 triangles.
 */
export function buildHutFarBody() {
  const B = new KitBucket('hut-far-body');
  const doorHalf = (HUT.door.half + 0.05) / HUT.r;
  const NA = 32, rows = [];
  const ys = [];
  for (let y = 0; y <= HUT.wall + 1e-6; y += HUT.wall / 10) ys.push(Math.min(HUT.wall, y));
  const pos = [], col = [], idx = [];
  const W = NA + 1;
  for (let j = 0; j < ys.length; j++) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2, y = ys[j], r = rWall(y) - 0.02;
    pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    const n = vnoise3(Math.sin(a) * 4, y * 3.5, Math.cos(a) * 4), joint = j % 2 ? 0.62 : 1;
    const c = new THREE.Color(PAL.basalt[(i + j * 3) % PAL.basalt.length]).multiplyScalar((0.85 + 0.4 * n) * joint * 1.15);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NA; i++) {
    const a0 = j * W + i, a1 = a0 + 1, b0 = a0 + W, b1 = b0 + 1;
    idx.push(a0, a1, b1, a0, b1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const gn = g.toNonIndexed(); g.dispose();
  // the colours follow the triangles: rebuild them per corner
  const cc = [];
  for (const k of idx) cc.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]);
  gn.computeVertexNormals();
  const n0 = B.pos.length / 3;
  B.put(KIND.stone, gn, { surf: 'bisque', tone: 0xffffff, wear: 0.5, colorFn: () => 1 });
  for (let i = 0; i < cc.length / 3; i++) { B.col[(n0 + i) * 3] = cc[i * 3]; B.col[(n0 + i) * 3 + 1] = cc[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = cc[i * 3 + 2]; }
  gn.dispose();
  // the doorway: dark, set just proud of the wall, a timber lintel over it
  const d = new THREE.PlaneGeometry(HUT.door.half * 2, HUT.door.h);
  B.put(KIND.dark, d, { matrix: M(0, HUT.door.h / 2, HUT.r + 0.005), surf: 'rubber', tone: PAL.dark, wear: 0 });
  d.dispose();
  const l = new THREE.BoxGeometry(HUT.door.half * 2 + 0.5, 0.18, 0.3);
  B.put(KIND.timber, l, { matrix: M(0, HUT.door.h + 0.09, HUT.r - 0.1), surf: 'bisque', tone: PAL.laurelSilver, wear: 0.5 });
  l.dispose();
  // the wall head's turf, and the felt under the eave
  band(B, KIND.sod, { r0: HUT.rTop + 0.03, y0: HUT.wall - 0.04, r1: HUT.rTop - 0.03, y1: underY(HUT.rTop - 0.03) + 0.02, seg: 24, tone: 0x3d4a2a, surf: 'rubber' });
  band(B, KIND.felt, { r0: HUT.rTop - 0.08, y0: underY(HUT.rTop - 0.08) - 0.01, r1: HUT.eaveR - 0.16, y1: underY(HUT.eaveR - 0.16) - 0.01, seg: 24, tone: PAL.feltDk, surf: 'rubber' });
  B.rebaseHeights(-1.0);
  return { bucket: B };
}

/** One of the three roofs ('a', 'b', 'c'). */
export function buildRoof(name, { far = false } = {}) {
  const V0 = ROOF_VARIANTS[name];
  if (!V0) throw new Error(`hut: no roof '${name}'`);
  const V = far ? { ...V0, far: true } : V0;
  const R = rng(V.seed);
  const B = new KitBucket(far ? `hut-far-roof-${name}` : `hut-roof-${name}`);
  const stones = sodRoof(B, R, V);
  if (B.labels.length !== B.pos.length / 3) throw new Error(`hut-roof-${name}: ${B.labels.length} kind bytes for ${B.pos.length / 3} vertices`);
  return { bucket: B, stones };
}

/* ------------------------------------------------------------------ write */
export async function build({ out = ROOT } = {}) {
  const body = buildHutBody();
  const roofs = ROOFS.map((n) => buildRoof(n));
  // the far hut (for 40 m and more): its body and its three roofs drawn coarse
  const far = [buildHutFarBody(), ...ROOFS.map((n) => buildRoof(n, { far: true }))];
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([body, ...roofs, ...far].map((p) => ({ bucket: p.bucket, material: { name: 'CAL.mistfold-kit' } })), {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'hut', stones: body.stones, roofs: ROOFS, kinds: KIND, hOffset: 4, hRange: 40, budget: HUT_BUDGET } },
  });
  const per = { body: body.bucket.triangles, roofs: roofs.map((r) => r.bucket.triangles), far: far.map((r) => r.bucket.triangles) };
  return { file, stones: body.stones, per, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`hut: ${r.tris} triangles in the file (body ${r.per.body}, roofs ${r.per.roofs.join(' / ')}; far body and roofs ${r.per.far.join(' / ')}), ${r.verts} vertices, ${r.stones} wall stones, ${r.meshes} meshes, ${r.materials} material(s), ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
}

/** The roof's turf surface over the mean dome at (t, a) for roof `name` (m): what the Node rows read (no ring bands). */
export function sodOffset(name, t, a) { return sodAt(t, a, ROOF_VARIANTS[name]).off; }
