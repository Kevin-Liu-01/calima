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
 *   - `hut-roof-a`, `-b`, `-c`: a THICK sod roof of cut turf laid in rings (courses) from the eave up, like slates:
 *     each course's lower edge is a rounded nose about 0.1 m thick lying over the course below, so the roof reads as
 *     layers with a clear step at each (four or five courses); in each course the turves are cut about 1 m long, each
 *     its own green, with a shallow joint between two. Only a gentle swell over it all (round lumps read as a
 *     cauliflower). At the eave the first course rolls over and hangs down 0.3-0.6 m as a thick lip with a clear edge
 *     (a little in and out in plan, slumped here and there, torn earth and roots under it). No grass fringe, no
 *     ropes: three or four big flat field stones bedded in the turf hold it down in the wind. A stone collar round
 *     the smoke hole. The three roofs differ in their courses, turves and stones.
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
export const HUT_BUDGET = Object.freeze({ triangles: 28000, drawsPerHut: 2, meshes: 4, shippedBytes: 1400000 });
export const ROOFS = Object.freeze(['a', 'b', 'c']);
/** Each roof's seed and noise offset. */
// (p: each roof's own profile, 1 a straight cone, 2 a round dome: a little steeper or fuller, so no two read alike)
const ROOF_VARIANTS = Object.freeze({ a: { seed: 4127, o: 0, courses: 4, stones: 3, p: 1.2 }, b: { seed: 9151, o: 17.3, courses: 5, stones: 4, p: 1.3 }, c: { seed: 2203, o: 41.9, courses: 4, stones: 4, p: 1.12 } });

export const rWall = (y) => HUT.r - (HUT.r - HUT.rTop) * Math.min(1, Math.max(0, y / HUT.wall));
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ the drystone */
/**
 * One ring of coursed drystone: courses from y0 to y1 at radius rAt(y); each course's stones run round the ring
 * from angle a0 to a1 (radians; 0 = +z, the door), with open joints. `keep(aMid, halfArc, yBottom, yTop, rOut)`, if
 * given, says whether a stone is laid (the town piece lays only the foundation stones that stand out of the ground).
 * Returns the number of stones laid.
 */
export function drystoneRing(B, R, { y0, y1, rAt, a0 = 0, a1 = Math.PI * 2, depth = 0.32, len = [0.3, 0.66], courseH = [0.2, 0.3], seed = 1, open = null, tone = 1, keep = null }) {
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
          const inset = 0.004 + 0.035 * R();
          const hh = (h - 0.02) * (0.68 + 0.32 * R());
          const rc = r - depth / 2 - inset;
          const tilt = (R() - 0.5) * 0.16, lean = (R() - 0.5) * 0.09;
          const pil = 0.035 + 0.045 * R(), cha = 0.03 + 0.035 * R(), bi = Math.floor(R() * PAL.basalt.length);
          const yy = yc - (h - 0.02 - hh) * (R() - 0.3) * 0.8;
          if (keep && !keep(a, l / 2 / r, yy - hh / 2, yy + hh / 2, r)) { laid++; continue; }
          const geo = stoneGeo(l, hh, depth, laid * 1.7 + seed, { pillow: pil, chamfer: cha, jag: 0.03 });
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
 * TURF LAID AS SODS, NOT RINGS (Dec 6 final check: "from above the turf rings read like tortoise shells"). The roof
 * is covered in cut sods of uneven size and shape (about 0.6-1.0 m across), laid by hand from the eave up, the way a
 * real turf roof is: no course runs round the roof, so no ring can read. Each sod is a cell round a seed point
 * scattered over the dome (no two seeds closer than SOD_GAP), so the seams between sods run every way. Each sod is
 * its own thickness, a little domed in its middle, and tipped a little its own way. Where a sod meets the one BELOW
 * it, its edge is a thick rounded nose lying over that one (the upper sod overlaps the lower, as laid); where it
 * meets one beside or above it, a shallow seam. Over that only a gentle swell, so the outline stays a dome.
 */
const SOD_GAP = 0.62;
/** The roof's profile: 1 a straight cone, 2 a round dome. */
const DOME_P = 1.2;

/** The dome's mean profile at t (eave 0 to collar 1): radius, height and its outward normal (nr, ny). */
function domeAt(t, P = DOME_P) {
  const r = HUT.eaveR + (ROOF.collarR - HUT.eaveR) * t;
  // (Dec 6 check w5: "the roofs read as even fuzzy green domes, like broccoli": the profile is nearer a straight cone,
  // power 1.2, not the 1.45 dome)
  const y = ROOF.y0 + ROOF.sod + (ROOF.topY - ROOF.y0) * (1 - Math.pow(1 - t, P));
  const dy = (ROOF.topY - ROOF.y0) * P * Math.pow(Math.max(1e-3, 1 - t), P - 1), dr = HUT.eaveR - ROOF.collarR;
  const nl = Math.hypot(dy, dr);
  return { r, y, nr: dy / nl, ny: dr / nl };
}
const domePoint = (t, a, P) => { const D = domeAt(t, P); return [Math.sin(a) * D.r, D.y, Math.cos(a) * D.r]; };

/** Each roof's sods: seed points on the dome, scattered evenly by area, none closer than SOD_GAP (a dart throw). */
const SODS = new Map();
function sods(V) {
  if (SODS.has(V)) return SODS.get(V);
  const R = rng(V.seed + 5);
  const out = [];
  const r0 = domeAt(0).r;
  for (let tries = 0; tries < 9000 && out.length < 120; tries++) {
    const t = R() * 0.97, a = R() * Math.PI * 2;
    if (R() > domeAt(t, V.p).r / r0) continue;           // even by area: fewer seeds where the ring is short
    const p = domePoint(t, a, V.p);
    const gap = SOD_GAP * (0.9 + 0.25 * R());
    if (out.some((s) => (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2 < gap * gap)) continue;
    // (each sod 2-3.4 cm proud: at 4.8 cm the sods' bumps read from 100 m as broccoli florets, Dec 6 check w5)
    out.push({ p, t, id: R(), A: 0.02 + 0.014 * R(), tx: (R() - 0.5) * 0.05, ty: (R() - 0.5) * 0.05 });
  }
  SODS.set(V, out);
  return out;
}

/**
 * The sod's outer surface at t (0 the eave, 1 the collar) and angle a: point (r, y), the normal, and what the colour
 * needs: which sod (`id`), how near a seam (`seam` 0-1), how near its own overlapping nose (`nose` 0-1).
 */
function sodAt(t, a, V) {
  const S = sods(V);
  const D = domeAt(t, V.p);
  const ca = Math.cos(a), sa = Math.sin(a), o = V.o;
  const p = [sa * D.r, D.y, ca * D.r];
  // the nearest seed and the distance to the nearest seam (the bisector with each of the few next-nearest seeds)
  let i1 = 0, d1 = Infinity;
  const d2s = S.map((s, i) => { const d = (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2; if (d < d1) { d1 = d; i1 = i; } return d; });
  const s1 = S[i1];
  let e = Infinity, nb = null;
  for (let i = 0; i < S.length; i++) {
    if (i === i1 || d2s[i] > d1 + 4) continue;
    const s2 = S[i], L = Math.hypot(s2.p[0] - s1.p[0], s2.p[1] - s1.p[1], s2.p[2] - s1.p[2]) || 1;
    const ei = (d2s[i] - d1) / (2 * L);
    if (ei < e) { e = ei; nb = s2; }
  }
  // the seam wanders a little, so no edge is ruler-straight (cut by hand)
  e += 0.03 * (vnoise3(p[0] * 6 + o, p[1] * 6, p[2] * 6) - 0.5);
  // (Dec 6 take 2: steps of 5-8.5 cm with a 2 cm groove read from 60 m as a quilt of pillows; grass has grown over
  // the joints of a roof some years old, so a sod stands 3-5 cm proud and its joint is a soft dip 1 cm deep)
  const w = smoothstep(0, 0.3, e);                  // 0 at the seam, 1 inside the sod
  // the neighbour across the nearest seam is BELOW this sod: this sod's edge is a nose lying over it
  const below = nb ? smoothstep(0.05, 0.25, s1.p[1] - nb.p[1]) : 0;
  const A = s1.A;
  const tilt = s1.tx * (p[0] - s1.p[0]) + s1.ty * (p[2] - s1.p[2]);
  const inner = A * (0.78 + 0.22 * smoothstep(0.1, 0.45, e)) + tilt;          // the sod's top, domed a little
  const edge = A * (0.5 + 0.5 * w) * below + (A * w * w - 0.01 * (1 - w)) * (1 - below);
  let off = e > 0.3 ? inner : edge + (inner - A) * w;
  // a gentle swell over the whole roof (not lumps), and the grass's own small roughness
  off += 0.06 * (fbm3(sa * 1.4 + 3.1 + o, t * 1.6, ca * 1.4 - 1.3, 2) - 0.5) + 0.016 * (vnoise3(sa * 23 + o, t * 30, ca * 23) - 0.5);
  const top = t > 0.9 ? 1 - smoothstep(0.9, 1, t) : 1;   // flat under the collar
  off *= top;
  return { r: D.r + off * D.nr, y: D.y + off * D.ny, nr: D.nr, ny: D.ny, t, id: s1.id, seam: 1 - w, nose: (1 - w) * below, joint: (1 - smoothstep(0.0, 0.055, e)) * top, off };
}

/** Rows of the roof grid, in t (eave 0 to collar 1). */
const ROWS_T = Array.from({ length: 41 }, (_, i) => i / 40);

/**
 * The turf's edge at the eave, at angle a: the first course rolls over the eave and hangs down as a thick lip (0.3-0.6
 * m, its own depth at every angle, a slumped tongue here and there), a little in and out in plan (a clear edge, not a
 * ragged one), grass on top, cut earth and roots under it with a torn lower edge, then tucks back in to the wall's
 * head. Points from the top of the edge (k 0) down and in (k 5); each {r, y, earth} (0 grass, 1 earth).
 */
function lipAt(a, V) {
  const E = sodAt(0, a, V);
  const ca = Math.cos(a), sa = Math.sin(a), o = V.o;
  const slump = Math.max(0, fbm3(sa * 3.1 + o, 7.3, ca * 3.1 - o, 2) - 0.5) * 2.0;
  const d = 0.3 + 0.22 * fbm3(sa * 2.4 + 9 + o, 0.5, ca * 2.4, 3) + 0.06 * (vnoise3(sa * 11 + o, 3, ca * 11) - 0.5) + slump * 0.5;
  const out = 0.18 * (fbm3(sa * 5.5 + o, 1.1, ca * 5.5, 2) - 0.5) + 0.05 * (vnoise3(sa * 19 + o, 5, ca * 19) - 0.5);
  const b = Math.max(0.04, 0.1 + 0.06 * fbm3(sa * 3.3 + o, 1.7, ca * 3.3 + 4, 2) + out + slump * 0.1);
  // its torn foot: uneven, but smooth from one vertex to the next (a random step per vertex drew a row of teeth)
  const rag = 0.08 * (vnoise3(sa * 17 + o, 9.1, ca * 17) - 0.5) + 0.03 * (vnoise3(sa * 41 + o, 2.3, ca * 41) - 0.5);
  const rIn = HUT.rTop;
  return [
    { r: E.r + 0.6 * b, y: E.y - 0.12 * d, earth: 0 },
    { r: E.r + b, y: E.y - 0.42 * d, earth: 0.1 },
    { r: E.r + 0.85 * b, y: E.y - 0.76 * d, earth: 0.55 },
    { r: E.r + 0.3 * b - 0.03, y: E.y - d + rag, earth: 1 },
    { r: HUT.eaveR - 0.14, y: E.y - d + 0.08 + rag * 0.5, earth: 1 },
    { r: rIn, y: underY(rIn), earth: 1 },
  ];
}

function sodRoof(B, R, V) {
  const NS = 168;
  const C = (h) => new THREE.Color(h);
  const lush = C(PAL.sod[0]), mid = C(PAL.sod[2]), wet = C(PAL.sod[1]), dry = C(PAL.sod[4]), moss = C(PAL.sod[3]);
  const earth = C(PAL.earth), earthDk = C(PAL.earthDk), shade = C(0x3a4527), jointC = C(0x2a2d1b);
  const straw = C(0x8d7f4d), strawPale = C(0x9e9061);
  const o = V.o;
  /**
   * Turf colour: grass first, sods second. Broad patches of greener and drier grass run across the sods (the grass
   * has grown over the seams), each sod only a shade off its neighbours, a seam a little darker and mossier, a sod's
   * nose a little drier; here and there a worn sod. (Strong colour per sod read as tiles.)
   */
  const grass = (a, s) => {
    const sa = Math.sin(a), ca = Math.cos(a);
    const n1 = fbm3(sa * 2.2 + 11 + o, s.t * 3.6, ca * 2.2, 2), n2 = vnoise3(sa * 5 + o, s.t * 8, ca * 5);
    const n3 = fbm3(sa * 0.9 - 4 + o, s.t * 1.7 + 2, ca * 0.9, 3);
    // (R-M4-18: from above the roofs read as smooth olive mounds) each sod is its own shade, a clear step from its
    // neighbours: greener, greyer or browner by its id, and lighter or darker by up to 12 %
    // (and at f61b9c9a, from 100 m, still one olive-yellow mound: the straw patches were broad; now the sods make a
    // patchwork of greens - lush, grey-green, mossy - with a dry one here and there)
    const pick = (s.id * 3.7) % 1;
    const base = (pick < 0.4 ? lush.clone() : pick < 0.7 ? mid.clone().lerp(wet, 0.5) : pick < 0.9 ? moss.clone() : dry.clone().lerp(mid, 0.4))
      .lerp(mid, Math.min(1, Math.max(0, (n3 - 0.5) * 0.8)));
    base.multiplyScalar(0.84 + 0.3 * ((s.id * 7.31) % 1));
    const c = base.lerp(dry, Math.min(1, Math.max(0, (n1 - 0.55) * 0.9 + 0.25 * s.nose)) * 0.45);
    c.lerp(moss, s.seam * (1 - s.nose) * 0.12);  // the seams hold the wet and the moss
    // the joint itself: a narrow dark line where two sods meet (the cut edges, earth and shadow), about 8 cm wide
    c.lerp(jointC, s.joint * 0.55);
    // broad patches of dead, straw-brown grass, more of them toward the top (it dries first there): a turf roof is
    // never one green, and an even green dome read as broccoli from 100 m (Dec 6 check w5)
    const n4 = fbm3(sa * 1.7 - 7 + o, s.t * 2.4 + 5, ca * 1.7 + 2, 3);
    const dead = smoothstep(0.5, 0.68, n4 + 0.12 * s.t) * (0.45 + 0.35 * s.t);
    c.lerp(straw, dead * 0.55).lerp(strawPale, dead * Math.max(0, n2 - 0.55) * 0.6);
    if (s.id > 0.985) c.lerp(earth, 0.25);   // a worn sod
    let k = 0.9 + 0.14 * n2;
    if (s.t > 0.9) k *= 0.85;                // smoke-darkened at the collar
    return c.multiplyScalar(k);
  };
  const rows = [];
  // the lip at the eave: from the inner edge at the wall head, round the lip, to the first course's nose
  const lips = [];
  for (let i = 0; i <= NS; i++) lips.push(lipAt(i === NS ? 0 : (i / NS) * Math.PI * 2, V));
  for (let k = 5; k >= 0; k--) {
    const row = [];
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2, p = lips[i][k];
      const g = grass(a, sodAt(0, i === NS ? 0 : a, V)).multiplyScalar(0.85);
      const e = earthDk.clone().lerp(earth, 0.35 + 0.65 * vnoise3(Math.sin(a) * 30, p.y * 25, Math.cos(a) * 30));
      row.push({ x: Math.sin(a) * p.r, y: p.y, z: Math.cos(a) * p.r, c: g.lerp(e, p.earth) });
    }
    rows.push(row);
  }
  // the sods, row by row from the eave (the lip's last row is the eave's own row) up to the collar
  for (const t of ROWS_T) {
    if (t === 0) continue;
    const row = [];
    for (let i = 0; i <= NS; i++) {
      const a = i === NS ? 0 : (i / NS) * Math.PI * 2, s = sodAt(t, a, V);
      row.push({ x: Math.sin((i / NS) * Math.PI * 2) * s.r, y: s.y, z: Math.cos((i / NS) * Math.PI * 2) * s.r, c: grass(a, s) });
    }
    rows.push(row);
  }
  // one shared vertex per grid point, so the normals are averaged and the turf shades smoothly (a flat normal per
  // triangle showed every facet); Bucket.add unrolls the index in order, so the colours follow the same corners
  const pos = [], idx = [], col = [], W = NS + 1;
  for (const row of rows) for (const v of row) pos.push(v.x, v.y, v.z);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < NS; i++) {
    const A = j * W + i, Bq = j * W + i + 1, Cq = (j + 1) * W + i + 1, D = (j + 1) * W + i;
    for (const k of [A, Bq, Cq, A, Cq, D]) { idx.push(k); const v = rows[Math.floor(k / W)][k % W]; col.push(v.c.r, v.c.g, v.c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam at angle 0 is two columns of the same points: give both the same (averaged) normal
  { const nA = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * W, b = j * W + NS; const nx = nA.getX(a) + nA.getX(b), ny = nA.getY(a) + nA.getY(b), nz = nA.getZ(a) + nA.getZ(b), l = Math.hypot(nx, ny, nz) || 1; nA.setXYZ(a, nx / l, ny / l, nz / l); nA.setXYZ(b, nx / l, ny / l, nz / l); } }
  // per-vertex colour: Bucket.add paints one tone x k, so add white and write the turf's colours in after
  const n0 = B.pos.length / 3;
  B.put(KIND.sod, g, { surf: 'rubber', tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = 0; i < col.length / 3; i++) { B.col[(n0 + i) * 3] = col[i * 3]; B.col[(n0 + i) * 3 + 1] = col[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = col[i * 3 + 2]; }
  g.dispose();
  // the smoke hole's collar: a ring of stones, dark inside
  {
    const top = domeAt(1);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rc = ROOF.collarR + 0.03;
      const sg = stoneGeo(0.24, 0.17 + 0.05 * R(), 0.16, i * 5.7 + 91 + o, { pillow: 0.02, chamfer: 0.02, jag: 0.015 });
      B.put(KIND.stone, sg, { matrix: M(Math.sin(a) * rc, top.y + 0.04, Math.cos(a) * rc, a, 0.15, (R() - 0.5) * 0.2), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.6, colorFn: stoneShade(i + 300, 0.78) });
      sg.dispose();
    }
    const d = new THREE.CircleGeometry(ROOF.collarR - 0.02, 12);
    d.rotateX(-Math.PI / 2);
    B.put(KIND.dark, d, { matrix: M(0, top.y + 0.06, 0), surf: 'rubber', tone: PAL.dark, wear: 0 });
    d.dispose();
  }
  // a few big flat field stones on the lower half of the slope, holding the turf down in the wind: three or four, each
  // long round the roof. Seated DOWN in the turf (half their thickness under it) and dark: wet basalt with moss on it,
  // rough, so they never catch the sun as pale patches (Dec 6 final check: "the roof stones show as pale patches");
  // none over the door
  const nst = V.stones;
  let placed = 0;
  const a0 = R() * Math.PI * 2;
  for (let i = 0; i < nst; i++) {
    const a = a0 + ((i + 0.5) / nst) * Math.PI * 2 + (R() - 0.5) * 0.4;
    const L = 0.8 + 0.22 * R(), Wd = 0.5 + 0.14 * R(), T = 0.16 + 0.04 * R(), spin = (R() - 0.5) * 0.3, ts = 0.22 + 0.3 * R();
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5) continue;
    const s = sodAt(ts, a, V);
    const slope = Math.atan2(s.nr, s.ny);
    const sg = stoneGeo(L, Wd, T, i * 7.9 + 600 + o, { pillow: 0.03, chamfer: 0.05, jag: 0.03 });
    sg.rotateX(-Math.PI / 2);     // its face up
    sg.rotateY(Math.PI / 2 + spin);   // long round the ring
    const sink = -T * 0.5;           // seated: half of it under the turf's face, only its top shows
    B.put(KIND.stone, sg, { matrix: M(Math.sin(a) * (s.r + s.nr * sink), s.y + s.ny * sink, Math.cos(a) * (s.r + s.nr * sink), a, slope), surf: 'rubber', tone: PAL.basalt[5], wear: 0.2, colorFn: stoneShade(i + 650 + o, 0.42) });
    sg.dispose();
    placed++;
  }
  return placed;
}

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
export function netFrame(B, R, { w = 3.0, h = 1.9, y0: foot = 0.85, ground = () => 0 } = {}) {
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
    const g = new THREE.TorusGeometry(0.075, 0.016, 4, 10);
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
  const g = new THREE.LatheGeometry(prof, 14);
  B.put(KIND.earth, g, { matrix: M(x, y, z), surf: 'bisque', tone: PAL.clay, wear: 0.5, colorFn: (p, n, k) => k * (0.85 + 0.25 * vnoise3(p.x * 8, p.y * 8, p.z * 8)) * (p.y - y < 0.12 * s ? 0.75 : 1) });
  g.dispose();
}

/* ------------------------------------------------------------------ things by the door */
/** A stone bench about its own middle at the ground (y 0), its length along x: a slab on two blocks set 0.1 m in. */
export function bench(B, seed = 0) {
  for (const d of [-0.42, 0.42]) {
    const g = stoneGeo(0.26, 0.48, 0.3, d * 10 + 3 + seed, { pillow: 0.02, chamfer: 0.02, jag: 0.015 });
    B.put(KIND.stone, g, { matrix: M(d, 0.14, 0, Math.PI / 2), surf: 'bisque', tone: PAL.basalt[1], wear: 0.5, colorFn: stoneShade(d * 10 + 8 + seed) });
    g.dispose();
  }
  const g = stoneGeo(1.2, 0.4, 0.1, 41 + seed, { pillow: 0.01, chamfer: 0.02, jag: 0.01 });
  g.rotateX(-Math.PI / 2);   // the slab lies with its face up
  B.put(KIND.stone, g, { matrix: M(0, 0.42, 0), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.4, colorFn: stoneShade(41 + seed, 1.05) });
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

/** One of the three roofs ('a', 'b', 'c'). */
export function buildRoof(name) {
  const V = ROOF_VARIANTS[name];
  if (!V) throw new Error(`hut: no roof '${name}'`);
  const R = rng(V.seed);
  const B = new KitBucket(`hut-roof-${name}`);
  const stones = sodRoof(B, R, V);
  if (B.labels.length !== B.pos.length / 3) throw new Error(`hut-roof-${name}: ${B.labels.length} kind bytes for ${B.pos.length / 3} vertices`);
  return { bucket: B, stones };
}

/* ------------------------------------------------------------------ write */
export async function build({ out = ROOT } = {}) {
  const body = buildHutBody();
  const roofs = ROOFS.map((n) => buildRoof(n));
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([body, ...roofs].map((p) => ({ bucket: p.bucket, material: { name: 'CAL.mistfold-kit' } })), {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'hut', stones: body.stones, roofs: ROOFS, kinds: KIND, hOffset: 4, hRange: 40, budget: HUT_BUDGET } },
  });
  const per = { body: body.bucket.triangles, roofs: roofs.map((r) => r.bucket.triangles) };
  return { file, stones: body.stones, per, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`hut: ${r.tris} triangles in the file (body ${r.per.body}, roofs ${r.per.roofs.join(' / ')}), ${r.verts} vertices, ${r.stones} wall stones, ${r.meshes} meshes, ${r.materials} material(s), ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
}

/** The roof's turf surface over the mean dome at (t, a) for roof `name` (m): what the Node rows read (no ring bands). */
export function sodOffset(name, t, a) { return sodAt(t, a, ROOF_VARIANTS[name]).off; }
