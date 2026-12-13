#!/usr/bin/env node
/**
 * CALIMA — THE FOG HARP, finished (settlements' kit, Milestone 4 wave 2 "look"; M4-BRIEFS §5, MF2). Original work.
 *
 *   node tools/build/recipes/settlements/mistfold/harp.mjs [--out <dir>]
 *     -> public/models/settlements/mistfold/harp.glb   (then tools/build/pipeline/ktx2.mjs --only mistfold)
 *
 * The Harp is a fog collector, a built thing (BIBLE §3 "Cloudline"; the brief's design note): a bronze lattice frame
 * across the barranco carrying five tuned bronze cables that comb water out of the cloud, in the Survey's language
 * (white enamel bands with black graduations on bronze). Never a gate, a tree or a tower with a glowing core; nothing
 * on it is emissive. Its real parents are the fog-net collector and the aeolian harp.
 *
 *   - drawn as a harp (src/world/sites/fogharp-layout.js HARP_NECK, HARP_SOUNDBOARD): the west mast is the PILLAR, a tall
 *     lattice tower (four bronze legs, tapering, a ring and an X on every face every ~2.3 m) with a cast bronze scroll on
 *     top and a white staff gauge up its two faces across the barranco; the east mast is the KNEE, a short slim lattice
 *     post (about half the pillar's height) with a small scroll; the NECK, a box truss along a swan curve from the
 *     pillar's top down to the knee, a pale enamel cap along it; the SOUNDBOARD, a girder and gutter from the pillar's
 *     foot to the knee, a weathered bone-grey band down both faces broken by bronze straps; the COMB, a row of 0.06 m
 *     wires from neck to soundboard, longest at the pillar. Each mast stands on a coursed drystone plinth. The ruled
 *     60 m is the span between the masts (HARP_FRAME, MF0's default);
 *   - stays from each mast top to stone anchors in the slope;
 *   - five tuned cables hanging from bronze clamps under the neck to five winches at the frame's foot (WINCHES: place,
 *     height and heading are the data's); each a dark 0.24 m bronze wire rope with a white enamel collar every 4 m;
 *   - each winch: a dressed-stone pad, two laurel trestles, a bronze drum with ratchet wheels and pawls, two lever arms
 *     and the bar she pumps (1.6 m across her at 1.0 m, 0.7 m in front of the drum: the blockout's bar), a pitch dial;
 *     the lever (arms, bar, grips) is its own mesh, `winch-lever`, which the game turns as she works it.
 *
 * Built in the world's frame (x east, z = minus north) less an origin: the west footing at its ground (HARP_ORIGIN), so
 * the runtime places the whole Harp with one translation. Two meshes, one material: `harp-frame` (masts, beam, plinths,
 * winches) and `harp-cables` (the five cables, their collars and the stays): 2 draws (MF10: the cables in <= 2 draws).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from '../../../lib/glb.mjs';
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, stoneShade, rod, rng, vnoise3 } from './kit.mjs';
import { HARP_FRAME, WINCHES, HARP_CABLES, HARP_NECK, HARP_SOUNDBOARD, LEVER, neckAt, soundboardAt, alongSpan } from '../../../../../src/world/sites/fogharp-layout.js';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { grid } from './life.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const LANE = 'settlements';
export const RECIPE = 'tools/build/recipes/settlements/mistfold/harp.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/harp.glb'];

/** The origin the GLB is built about: the west footing at its ground (the runtime adds it back). */
export const HARP_ORIGIN = Object.freeze({ x: HARP_FRAME.west.x, y: HARP_FRAME.west.y, z: HARP_FRAME.west.z });
/** draws: the frame and the cables; `levers`: the winch lever, one mesh drawn once a winch (five draws), its triangles in `triangles` */
export const HARP_BUDGET = Object.freeze({ triangles: 40000, draws: 2, levers: 5, shippedBytes: 900000 });

const SPAN = HARP_FRAME.span;
const U = { x: (HARP_FRAME.east.x - HARP_FRAME.west.x) / SPAN, z: (HARP_FRAME.east.z - HARP_FRAME.west.z) / SPAN };
const W = { x: -U.z, z: U.x };   // across the span
const CHORD_LO = HARP_FRAME.beamY - 0.8, CHORD_HI = HARP_FRAME.beamY + 1.0, HALF_TOP = 0.6, HALF_FOOT = 1.3, PLINTH_UP = 1.0;
/** A point by (along the span, world height, across), relative to the origin. */
const P = (a, y, c) => new THREE.Vector3(U.x * a + W.x * c, y - HARP_ORIGIN.y, U.z * a + W.z * c);
// (M4 w8 fix round: "the Harp in F73-look is a thin orange truss") old weathered bronze, darker and browner than the
// town's small bronze (bright, it read orange against the grass), and its members thicker (see mast, beam)
// (film at 005bd58d: 0x76593a still read rust-red in the afternoon light) a duller, greener old bronze
const BR = { surf: 'bronze', tone: 0x625840, wear: 0.5 };
/** The comb's wire radius, m (the game's shader reads the same number: src/world/settlements/mistfold-look.js COMB_R). */
export const COMB_R = 0.03;
const BRD = { surf: 'bronze', tone: 0x4a4231, wear: 0.5 };

/** A flat box from a to b (its long axis), `w` across (along `side`), `t` thick. */
function bar(B, kind, a, b, w, t, side, opts) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  d.normalize();
  const s = side.clone().sub(d.clone().multiplyScalar(side.dot(d))).normalize();
  const n = new THREE.Vector3().crossVectors(d, s).normalize();
  const g = new THREE.BoxGeometry(w, L, t);
  const m = new THREE.Matrix4().makeBasis(s, d, n).setPosition(a.clone().add(b).multiplyScalar(0.5));
  B.put(kind, g, { ...opts, matrix: m });
  g.dispose();
}

/**
 * A DRESSED block for the water works (M4 w8 fix round: "the trough and basin read as plain grey boxes"): a box cut
 * into a grid about 0.28 m square, so its faces can carry a mason's work in the vertex colour: a smooth drafted margin
 * round each face's edge, a pecked middle a little rougher and darker, and its inner points pushed in or out 3-5 mm
 * (the pecking). Its edges stay straight (only points inside a face move), so no gaps open.
 */
function dressedGeo(L, H, D, seed) {
  const sx = Math.max(1, Math.round(L / 0.28)), sy = Math.max(1, Math.round(H / 0.28)), sz = Math.max(1, Math.round(D / 0.28));
  const g = new THREE.BoxGeometry(L, H, D, sx, sy, sz);
  const p = g.attributes.position, n = g.attributes.normal, e = 1e-4;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const inX = Math.abs(x) < L / 2 - e, inY = Math.abs(y) < H / 2 - e, inZ = Math.abs(z) < D / 2 - e;
    // a point inside its face (not on any edge of the block): two of the three inside
    if ((inX ? 1 : 0) + (inY ? 1 : 0) + (inZ ? 1 : 0) < 2) continue;
    const d = (vnoise3(x * 9 + seed, y * 9, z * 9 - seed) - 0.5) * 0.009;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  const ng = g.toNonIndexed();
  g.dispose();
  ng.computeVertexNormals();
  return ng;
}

/**
 * The shade of a dressed block of the water works, in the vertex colour (the bucket's brightness k): its tone set by
 * `base`; lighter on its drafted margin (within 6 cm of an edge of its face, in the block's own frame `half`), its
 * pecked middle mottled; damp and dark from the ground up to 0.3 m over it; dark wet streaks down its outer faces where
 * water ran over the lip; pale lime on its top where water stood. `ground(x, z)` is the ground in the Harp's frame.
 */
const dressedShade = (seed, base, inv, half, ground) => (p, n, k) => {
  const q = p.clone().applyMatrix4(inv);
  const ex = half[0] - Math.abs(q.x), ey = half[1] - Math.abs(q.y), ez = half[2] - Math.abs(q.z);
  // the nearest edge of the face this point lies on (its two in-face distances)
  const face = Math.abs(n.y) > 0.7 ? Math.min(ex, ez) : Math.min(ey, Math.abs(n.x) > Math.abs(n.z) ? ez : ex);
  // (film at 005bd58d: the faces still read smooth) stronger mottling and a clearer margin
  let c = base * (0.8 + 0.32 * vnoise3(p.x * 6 + seed, p.y * 6, p.z * 6 - seed));
  c *= face < 0.06 ? 1.12 : 0.93;                                           // drafted margin, pecked middle
  const h = p.y - ground(p.x, p.z);
  c *= 0.66 + 0.34 * Math.min(1, Math.max(0, (h - 0.02) / 0.3));            // damp from the ground up
  if (n.y < 0.5) {
    const st = vnoise3(p.x * 5.5 + seed * 0.3, 1.7, p.z * 5.5);
    c *= 1 - 0.3 * Math.min(1, Math.max(0, (st - 0.58) / 0.12));            // wet streaks where water ran over
  } else c *= 1.06 + 0.1 * vnoise3(p.x * 11, 2.2, p.z * 11 + seed);          // lime and dried silt on its top
  return k * 0.25 + c * 0.75;
};

/**
 * A built footing on the slope, as a builder sets a terrace: a square of coursed drystone, `half` from its middle to
 * each face, turned so one face looks straight DOWN the slope. That face's foot runs along the hillside's level line,
 * so it shows as a plain wall with a level top and foot, and the two side faces step down with the ground. (Seen
 * corner-on, a square's foot made a V: an upside-down wedge. A round drum spreading at its foot read as an egg.)
 * Courses run from below the lowest ground round it up to `yTop` (world height); each face leans back 8 %. Only stones
 * that stand out of the ground are laid; a dark core fills behind them. (cx, cz) is the middle in world x, z.
 */
function footing(B, R, { cx, cz, half, yTop, seed, tone = PAL.basaltDressed, len = [0.55, 0.95], courseH = [0.3, 0.42] }) {
  const gx = heightAt(cx + 1.5, cz) - heightAt(cx - 1.5, cz), gz = heightAt(cx, cz + 1.5) - heightAt(cx, cz - 1.5);
  const yaw = Math.atan2(-gx, -gz);   // the face whose outward normal (sin yaw, cos yaw) points downhill
  let lo = Infinity;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; lo = Math.min(lo, heightAt(cx + Math.cos(a) * half * 1.7, cz + Math.sin(a) * half * 1.7)); }
  const y0 = Math.min(lo - 0.45, yTop - 0.5);
  const local = (x, y, z) => new THREE.Vector3(x - HARP_ORIGIN.x, y - HARP_ORIGIN.y, z - HARP_ORIGIN.z);
  {
    const core = new THREE.BoxGeometry(half * 2 - 0.3, yTop - y0, half * 2 - 0.3);
    const c = local(cx, (yTop + y0) / 2, cz);
    B.put(KIND.dark, core, { matrix: M(c.x, c.y, c.z, yaw), surf: 'bisque', tone: PAL.core, wear: 0 });
    core.dispose();
    // (M4 w8 eye round: between the footing's top course and the slabs on it the dark core showed as a black band)
    // its top is a packed fill of rubble and earth, flush with the top course
    const fill = new THREE.BoxGeometry(half * 2 - 0.35, 0.06, half * 2 - 0.35);
    const fc = local(cx, yTop - 0.04, cz);
    // (kind flag: packed and trodden; the footing rows read stone kind as the footing's own courses)
    B.put(KIND.flag, fill, { matrix: M(fc.x, fc.y, fc.z, yaw), surf: 'bisque', tone: 0x4a463e, wear: 0.3, colorFn: stoneShade(seed + 71, 0.9) });
    fill.dispose();
  }
  let laid = 0;
  for (let side = 0; side < 4; side++) {
    const ang = yaw + side * Math.PI / 2;
    const ox = Math.sin(ang), oz = Math.cos(ang), tx = Math.cos(ang), tz = -Math.sin(ang);
    let y = y0, course = 0;
    while (y < yTop - 0.08) {
      const h = Math.min(yTop - y, courseH[0] + (courseH[1] - courseH[0]) * R());
      const fl = half + (yTop - y - h / 2) * 0.08;
      // the corners lap by turns: on even courses this face runs past the corner, on odd ones it stops short
      const L0 = 2 * fl + ((course + side) % 2 ? 0.4 : -0.4);
      let s = -L0 / 2;
      while (s < L0 / 2 - 0.12) {
        const l = Math.min(L0 / 2 - s, len[0] + (len[1] - len[0]) * R());
        const sm = s + l / 2;
        // the lowest ground along the stone's whole face (its two ends, its middle, and a little out from it): on a
        // steep side face the ground falls by up to a metre along one stone, and a test at its middle alone left the
        // low end standing on air (the east footing in F73-look, Dec 5)
        let g0 = Infinity;
        for (const f of [-0.5, 0, 0.5]) for (const out of [0.15, 0.35]) g0 = Math.min(g0, heightAt(cx + ox * (fl + out) + tx * (sm + f * l), cz + oz * (fl + out) + tz * (sm + f * l)));
        if (y + h > g0 - 0.15) {
          // the lowest stone in its column reaches down into the ground along its whole length: where the course under
          // it was not laid (that stone's own stretch of ground was higher), this one is made taller, down to 0.4 m
          // under the lowest ground along it (a corner stone's end stands out over lower ground), and set back 4 cm so a
          // laid stone below it stays in front
          const bot = Math.min(y, g0 - 0.4), hb = y + h - bot, back = bot < y ? 0.04 : 0;
          const g = stoneGeo(l - 0.03, hb - 0.03, 0.42, seed + laid * 1.37, { pillow: 0.03 + 0.03 * R(), chamfer: 0.03 + 0.03 * R(), jag: 0.03, worn: false });
          const p = local(cx + ox * (fl - 0.2 - back) + tx * sm, bot + hb / 2 + (R() - 0.5) * 0.03, cz + oz * (fl - 0.2 - back) + tz * sm);
          B.put(KIND.stone, g, { matrix: M(p.x, p.y, p.z, ang, -0.04 + (R() - 0.5) * 0.04, (R() - 0.5) * 0.05), surf: 'bisque', tone, wear: 0.5, colorFn: stoneShade(seed + laid, 0.95 + 0.15 * R()) });
          g.dispose();
          laid++;
        }
        s += l;
      }
      y += h;
      course++;
    }
  }
  return { laid, yaw };
}

/* ------------------------------------------------------------------ a mast */
function mast(B, along, groundY, R, topY = CHORD_HI, slim = 1) {
  const y0 = groundY + PLINTH_UP, y1 = topY, H = y1 - y0;
  // (fix round: the knee is a short, slimmer post under the pillar's weight: `slim` scales its lattice)
  const half = (y) => (HALF_FOOT + (HALF_TOP - HALF_FOOT) * ((y - y0) / H)) * slim;
  const corner = (y, sa, sc) => P(along + sa * half(y), y, sc * half(y));
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // the plinth: a coursed footing from below the lowest ground round it up to the plinth's top (on the steep side
  // it stands up to 3 m out of the slope, so it is built, course by course, down to the ground)
  {
    const wc = P(along, 0, 0);
    const F = footing(B, R, { cx: wc.x + HARP_ORIGIN.x, cz: wc.z + HARP_ORIGIN.z, half: 2.6, yTop: groundY + PLINTH_UP - 0.2, seed: 40 + along, len: [0.9, 1.4], courseH: [0.4, 0.55] });
    // the cap: one slab
    const cap = stoneGeo(3.6, 3.6, 0.22, 3 + along, { pillow: 0.01, chamfer: 0.04, jag: 0.01, worn: false });
    cap.rotateX(-Math.PI / 2);
    const cc = P(along, groundY + PLINTH_UP - 0.1, 0);
    // turned with the footing under it (turned with the span, its corners stuck out past the footing's corners)
    B.put(KIND.stone, cap, { matrix: M(cc.x, cc.y, cc.z, F.yaw), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.4, colorFn: stoneShade(along + 5, 1.1) });
    cap.dispose();
    // (M4 w8 eye round, film at 58745dd2: the east plinth still read as a block hanging on the slope) the builders'
    // spoil, banked against it and grown over: a skirt of earth from 0.9 m under the top course down to the slope
    // 2.4 m out, so on the downhill side the plinth stands in a bank, not on a corner of grass. ~150 triangles.
    const yTop = groundY + PLINTH_UP - 0.2, cxW = wc.x + HARP_ORIGIN.x, czW = wc.z + HARP_ORIGIN.z, hf = 2.6 + 0.04;
    // (M4 w8 fix round: "the footings sit on flat pale pads") the bank is 1.4 m out (was 2.4), dark damp soil at the
    // wall and the slope's own grass green from halfway out, so it is not a pale pad round the plinth
    const NA = 32, rows = [], OUT = 1.4;
    // (first film at 8c836d6a: darker, the east bank read as a dark bowl on the slope) the slope's own lit green
    const grassy = new THREE.Color(0x4f6038), bare = new THREE.Color(0x463d2e);
    for (let j = 0; j <= 3; j++) {
      const v = j / 3, row = [];
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const sq = hf / Math.max(Math.abs(ca), Math.abs(sa));          // the footing's square edge, in its own frame
        const lx = ca * (sq + OUT * v), lz = sa * (sq + OUT * v);
        const x = cxW + lx * Math.cos(F.yaw) + lz * Math.sin(F.yaw), z = czW - lx * Math.sin(F.yaw) + lz * Math.cos(F.yaw);
        const gy = heightAt(x, z), n = vnoise3(x * 0.9, 3.5, z * 0.9);
        const top = Math.max(gy - 0.05, yTop - 0.9 - 0.25 * n);
        // a bank's profile: full at the wall, falling fast, easing out onto the slope
        const y = j === 3 ? gy - 0.06 : gy - 0.05 + (top - gy + 0.05) * Math.pow(1 - v, 1.7);
        const c = bare.clone().lerp(grassy, Math.min(1, 0.2 + 1.6 * v + 0.3 * (n - 0.5))).multiplyScalar(0.8 + 0.25 * n);
        row.push({ x: x - HARP_ORIGIN.x, y: y - HARP_ORIGIN.y, z: z - HARP_ORIGIN.z, c });
      }
      rows.push(row);
    }
    grid(B, KIND.earth, rows);
  }
  // (M4 w8 eye round: "the right mast's stone block hangs in the air") the slope round a plinth is not clean grass:
  // stones fallen or left from the building lie round its foot, half sunk, more on its downhill side, so the plinth
  // stands IN the slope
  {
    const wc = P(along, 0, 0), cx = wc.x + HARP_ORIGIN.x, cz = wc.z + HARP_ORIGIN.z;
    // (their own random stream, so the rest of the Harp is laid as before)
    const Rr = rng(611 + Math.round(along));
    // (past 4.2 m from the mast, so the footing rows do not read them as its courses; each lies along the slope, its
    // lower third in the ground)
    for (let k = 0; k < 11; k++) {
      const a = Rr() * Math.PI * 2, d = 4.4 + 1.6 * Math.sqrt(Rr());
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, gy = heightAt(x, z);
      const gx = (heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), gz = (heightAt(x, z + 0.5) - heightAt(x, z - 0.5));
      const down = Math.atan2(-gx, -gz), pitch = Math.atan(Math.hypot(gx, gz));
      const sz = 0.35 + 0.45 * Rr();
      const g = stoneGeo(sz * 1.3, sz * 0.6, sz, 600 + along + k * 2.3, { pillow: 0.04, chamfer: 0.07, jag: 0.06 });
      const c = new THREE.Vector3(x - HARP_ORIGIN.x, gy - HARP_ORIGIN.y + sz * 0.06, z - HARP_ORIGIN.z);
      B.put(KIND.stone, g, { matrix: M(c.x, c.y, c.z, down + (Rr() - 0.5) * 0.6, pitch, (Rr() - 0.5) * 0.2), surf: 'bisque', tone: PAL.basalt[k % 6], wear: 0.6, colorFn: stoneShade(600 + k, 0.85) });
      g.dispose();
    }
  }
  // the legs, each with its bronze shoe bolted to the plinth
  for (const [sa, sc] of C) {
    rod(B, KIND.bronze, corner(y0, sa, sc), corner(y1, sa, sc), 0.21 * slim, 0.15 * slim, { ...BR, open: true, sides: 8 });
    const sh = corner(y0, sa, sc);
    const g = new THREE.BoxGeometry(0.7, 0.12, 0.7);
    B.put(KIND.bronze, g, { matrix: M(sh.x, sh.y + 0.06, sh.z, Math.atan2(U.x, U.z)), ...BRD });
    g.dispose();
    for (const [bx, bz] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) {
      const bg = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6);
      const bp = sh.clone().add(new THREE.Vector3(U.x * bx + W.x * bz, 0.1, U.z * bx + W.z * bz));
      B.put(KIND.bronze, bg, { matrix: M(bp.x, bp.y, bp.z), ...BRD });
      bg.dispose();
    }
  }
  // rings and an X on every face, every ~2.3 m
  const n = Math.max(4, Math.round(H / 2.3));
  for (let i = 0; i <= n; i++) {
    const y = y0 + (H * i) / n;
    for (let f = 0; f < 4; f++) {
      const [a0, c0] = C[f], [a1, c1] = C[(f + 1) % 4];
      rod(B, KIND.bronze, corner(y, a0, c0), corner(y, a1, c1), 0.09, 0.09, { ...BR, open: true, sides: 5 });
      if (i < n) {
        const yb = y0 + (H * (i + 1)) / n;
        rod(B, KIND.bronze, corner(y, a0, c0), corner(yb, a1, c1), 0.065, 0.065, { ...BRD, open: true, sides: 4 });
        rod(B, KIND.bronze, corner(y, a1, c1), corner(yb, a0, c0), 0.065, 0.065, { ...BRD, open: true, sides: 4 });
      }
    }
  }
  // the staff gauges: a white enamel strip up the two faces across the barranco, black ticks every 0.1 m (long at 0.5, longer at 1 m)
  for (const sc of [-1, 1]) {
    const yA = y0 + 0.6, yB = y1 - 1.6;
    const a = P(along, yA, sc * (half(yA) + 0.03)), b = P(along, yB, sc * (half(yB) + 0.03));
    const out = new THREE.Vector3(W.x * sc, 0, W.z * sc);
    const side = new THREE.Vector3(U.x, 0, U.z);
    bar(B, KIND.enamel, a, b, 0.3, 0.025, side, { surf: 'glaze', tone: PAL.enamel, wear: 0.15 });
    // its bronze flanges
    bar(B, KIND.bronze, a.clone().add(side.clone().multiplyScalar(0.17)), b.clone().add(side.clone().multiplyScalar(0.17)), 0.04, 0.05, out, BRD);
    bar(B, KIND.bronze, a.clone().add(side.clone().multiplyScalar(-0.17)), b.clone().add(side.clone().multiplyScalar(-0.17)), 0.04, 0.05, out, BRD);
    const L = yB - yA;
    // (M4 build-out: a tick every 0.2 m, long every metre; at 0.1 m the taller pillar's ticks cost 1,500 triangles)
    for (let k = 0; k * 0.2 <= L; k++) {
      const y = yA + k * 0.2, len = k % 5 === 0 ? 0.24 : 0.1;
      const p = P(along, y, sc * (half(y) + 0.045)).add(side.clone().multiplyScalar(-0.13 + len / 2));
      // (M4 w8: a painted mark is flat: one quad, not a box; the 10,000 triangles this saves pay for the water works)
      const g = new THREE.PlaneGeometry(len, k % 5 === 0 ? 0.03 : 0.02);
      const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(p);   // 2.5 mm proud of the enamel
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
  }
}

/* ------------------------------------------------------------------ the neck, the soundboard, the scrolls */
/**
 * THE HARP'S SHAPE (M4 build-out, look; fogharp-layout.js HARP_NECK): the old straight box beam read from across the
 * ravine as a gantry or a road sign. The frame is now drawn as the harp it is named for, so its outline alone says
 * what it is: the NECK, a box truss along the swan curve from the pillar's top down to the knee, deepest at the pillar;
 * the SOUNDBOARD, a straight girder and gutter from the pillar's foot up to the knee, white graduated band on both faces;
 * a cast SCROLL on the pillar's top and a small one on the knee. The ruled 60 m is still the span between the masts.
 */
const NECK_TOP_W = neckAt(0).y + neckAt(0).depth / 2, NECK_TOP_E = neckAt(SPAN).y + neckAt(SPAN).depth / 2;
export const PILLAR_TOP = NECK_TOP_W + 0.05, KNEE_TOP = NECK_TOP_E + 0.05;

function neck(B) {
  const hw = HARP_NECK.halfW, nb = 24;
  const st = [];
  for (let i = 0; i <= nb; i++) { const a = (SPAN * i) / nb, n = neckAt(a); st.push({ a, lo: n.y - n.depth / 2, hi: n.y + n.depth / 2 }); }
  for (let i = 0; i <= nb; i++) {
    const s = st[i], q = st[i + 1];
    for (const c of [-1, 1]) {
      rod(B, KIND.bronze, P(s.a, s.lo, c * hw), P(s.a, s.hi, c * hw), 0.085, 0.085, { ...BRD, open: true, sides: 5 });
      if (q) {
        rod(B, KIND.bronze, P(s.a, s.lo, c * hw), P(q.a, q.lo, c * hw), 0.17, 0.17, { ...BR, open: true, sides: 8 });
        rod(B, KIND.bronze, P(s.a, s.hi, c * hw), P(q.a, q.hi, c * hw), 0.17, 0.17, { ...BR, open: true, sides: 8 });
        rod(B, KIND.bronze, i % 2 ? P(s.a, s.lo, c * hw) : P(s.a, s.hi, c * hw), i % 2 ? P(q.a, q.hi, c * hw) : P(q.a, q.lo, c * hw), 0.07, 0.07, { ...BRD, open: true, sides: 4 });
      }
    }
    rod(B, KIND.bronze, P(s.a, s.hi, -hw), P(s.a, s.hi, hw), 0.07, 0.07, { ...BRD, open: true, sides: 4 });
    rod(B, KIND.bronze, P(s.a, s.lo, -hw), P(s.a, s.lo, hw), 0.07, 0.07, { ...BRD, open: true, sides: 4 });
    if (q && i % 2 === 0) rod(B, KIND.bronze, P(s.a, s.hi, -hw), P(q.a, q.hi, hw), 0.035, 0.035, { ...BRD, open: true, sides: 4 });
  }
  // a pale enamel cap strip along the neck's top: from below and across the ravine its curve reads against the trees
  for (let i = 0; i < nb; i++) {
    const s = st[i], q = st[i + 1];
    bar(B, KIND.enamel, P(s.a, s.hi + 0.19, 0), P(q.a, q.hi + 0.19, 0), 0.5, 0.04, new THREE.Vector3(W.x, 0, W.z), { surf: 'glaze', tone: PAL.enamel, wear: 0.25 });
  }
  // a black disc on each face of the neck at each tuned cable's station (the Survey's mark of a station)
  const side = new THREE.Vector3(U.x, 0, U.z);
  for (const c of [-1, 1]) {
    const out = new THREE.Vector3(W.x * c, 0, W.z * c);
    for (const w of WINCHES) {
      const a = alongSpan(w.x, w.z), n = neckAt(a);
      const g = new THREE.CylinderGeometry(0.22, 0.22, 0.012, 10);
      g.rotateX(Math.PI / 2);
      const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(P(a, n.y, c * (hw + 0.1)));
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
      const e = new THREE.CylinderGeometry(0.34, 0.34, 0.01, 12);
      e.rotateX(Math.PI / 2);
      const me = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(P(a, n.y, c * (hw + 0.095)));
      B.put(KIND.enamel, e, { matrix: me, surf: 'glaze', tone: PAL.enamel, wear: 0.15 });
      e.dispose();
    }
  }
}

function soundboard(B) {
  const hw = HARP_SOUNDBOARD.halfW, d = HARP_SOUNDBOARD.depth, a0 = 0.9, a1 = SPAN - 0.9;
  const top = (a) => soundboardAt(a), bot = (a) => soundboardAt(a) - d;
  for (const c of [-1, 1]) {
    rod(B, KIND.bronze, P(a0, top(a0), c * hw), P(a1, top(a1), c * hw), 0.13, 0.13, { ...BR, open: true, sides: 7 });
    rod(B, KIND.bronze, P(a0, bot(a0), c * hw), P(a1, bot(a1), c * hw), 0.13, 0.13, { ...BR, open: true, sides: 7 });
  }
  const nb = 24;
  for (let i = 0; i <= nb; i++) {
    const a = a0 + ((a1 - a0) * i) / nb, an = a0 + ((a1 - a0) * (i + 1)) / nb;
    for (const c of [-1, 1]) {
      rod(B, KIND.bronze, P(a, bot(a), c * hw), P(a, top(a), c * hw), 0.06, 0.06, { ...BRD, open: true, sides: 4 });
      if (i < nb) rod(B, KIND.bronze, i % 2 ? P(a, bot(a), c * hw) : P(a, top(a), c * hw), i % 2 ? P(an, top(an), c * hw) : P(an, bot(an), c * hw), 0.05, 0.05, { ...BRD, open: true, sides: 4 });
    }
    rod(B, KIND.bronze, P(a, bot(a), -hw), P(a, bot(a), hw), 0.05, 0.05, { ...BRD, open: true, sides: 4 });
  }
  // the gutter on its top: a bronze floor plate and two lips (the comb's water runs down it to the pillar's foot)
  const up = new THREE.Vector3(0, 1, 0);
  bar(B, KIND.bronze, P(a0, top(a0) + 0.1, 0), P(a1, top(a1) + 0.1, 0), hw * 2 + 0.1, 0.05, new THREE.Vector3(W.x, 0, W.z), BRD);
  for (const c of [-1, 1]) bar(B, KIND.bronze, P(a0, top(a0) + 0.24, c * (hw + 0.03)), P(a1, top(a1) + 0.24, c * (hw + 0.03)), 0.28, 0.04, up, BR);
  // the graduated band down both faces (the Survey's language): a tick every 0.5 m, a long one every 5 m
  const side = new THREE.Vector3(U.x, 0, U.z), ym = (a) => top(a) - d / 2;
  for (const c of [-1, 1]) {
    const out = new THREE.Vector3(W.x * c, 0, W.z * c), e = c * (hw + 0.04);
    // (fix round, the blind judge: "the white soundboard band is still the brightest line in the frame") a narrower band
    // of old, weathered enamel (bone grey, not white), broken every 2.5 m by a bronze strap round the girder, so the eye
    // goes to the neck's pale cap and the scroll, not to the soundboard
    bar(B, KIND.enamel, P(a0 + 1.2, ym(a0 + 1.2), e), P(a1 - 1.2, ym(a1 - 1.2), e), 0.22, 0.025, up, { surf: 'glaze', tone: 0x8f8a7a, wear: 0.45 });
    for (let a = a0 + 2.5; a < a1 - 1.5; a += 2.5) {
      const sv = P(a, top(a) + 0.02, c * (hw + 0.07)), sb = P(a, bot(a) - 0.02, c * (hw + 0.07));
      bar(B, KIND.bronze, sb, sv, 0.26, 0.03, side, BRD);
    }
    for (let k = 0; a0 + 1.6 + k * 0.5 <= a1 - 1.6; k++) {
      const a = a0 + 1.6 + k * 0.5, len = k % 10 === 0 ? 0.4 : k % 2 === 0 ? 0.24 : 0.13;
      const p = P(a, ym(a) - 0.15 + len / 2, c * (hw + 0.055));
      const g = new THREE.PlaneGeometry(k % 10 === 0 ? 0.06 : 0.035, len);
      const m = new THREE.Matrix4().makeBasis(side, up, out).setPosition(p);
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
  }
  // where each tuned cable passes through it: a bronze sleeve (the fairlead) top to bottom
  for (const w of WINCHES) {
    const a = alongSpan(w.x, w.z);
    rod(B, KIND.bronze, P(a, bot(a) - 0.25, 0), P(a, top(a) + 0.3, 0), 0.24, 0.24, { ...BRD, sides: 10 });
  }
  // the gutter's outfall: a downpipe from its low (west) end down the pillar's face to the plinth
  rod(B, KIND.bronze, P(a0 + 0.3, top(a0) + 0.1, 0), P(1.5, HARP_FRAME.west.y + PLINTH_UP + 0.1, 0.9), 0.09, 0.09, { ...BRD, open: true, sides: 6 });
}

/**
 * A cast bronze scroll on a mast's top, curling outward (`dir` -1 away from the span at the west, +1 at the east), in
 * the harp's own plane: a flat spiral bar, two leaves 0.5 m apart with rungs between, thick at its foot and thin at its
 * eye, a boss at the eye. `y` is the mast's top, `Rs` the spiral's first radius.
 */
function scroll(B, along, y, Rs, dir) {
  const k = 0.14, n = 28, turns = 1.45 * Math.PI * 2;
  const C = { a: along, y: y + Rs };
  const pt = (th, c) => { const r = Rs * Math.exp(-k * th), ang = -Math.PI / 2 - th; return P(C.a - dir * Math.cos(ang) * r, C.y + Math.sin(ang) * r, c); };
  const rr = (th) => 0.26 * Math.exp(-0.11 * th) * (Rs / 1.5) + 0.04;
  for (const c of [-0.25, 0.25]) {
    for (let i = 0; i < n; i++) {
      const t0 = (turns * i) / n, t1 = (turns * (i + 1)) / n;
      rod(B, KIND.bronze, pt(t0, c), pt(t1, c), rr(t0), rr(t1), { ...BR, open: true, sides: 6 });
    }
  }
  for (let i = 0; i <= n; i += 3) { const t = (turns * i) / n; rod(B, KIND.bronze, pt(t, -0.25), pt(t, 0.25), rr(t) * 0.7, rr(t) * 0.7, { ...BRD, open: true, sides: 5 }); }
  const g = new THREE.IcosahedronGeometry(rr(turns) * 2.4, 0);
  const e = pt(turns, 0);
  B.put(KIND.bronze, g, { matrix: M(e.x, e.y, e.z), ...BR });
  g.dispose();
  // the capital under it: a flared bronze block on the mast's top
  const cap = new THREE.CylinderGeometry(0.95, 0.7, 0.5, 8);
  const cp = P(along, y - 0.2, 0);
  B.put(KIND.bronze, cap, { matrix: M(cp.x, cp.y, cp.z, Math.atan2(U.x, U.z) + Math.PI / 8), ...BRD });
  cap.dispose();
}

/* ------------------------------------------------------------------ a winch */
function winch(B, w, R) {
  const h = w.heading;
  const f = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));     // she faces +f, toward the drum
  const ax = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));    // the drum's axis, across her
  const o = new THREE.Vector3(w.x - HARP_ORIGIN.x, w.y - HARP_ORIGIN.y, w.z - HARP_ORIGIN.z);
  const at = (x, y, z) => o.clone().add(ax.clone().multiplyScalar(x)).add(new THREE.Vector3(0, y, 0)).add(f.clone().multiplyScalar(z));
  const yaw = Math.atan2(f.x, f.z);
  // the pad: a dressed slab on a coursed footing built up from the slope (it stood on one rubble block, which the
  // slope cut into a tilted wedge)
  {
    footing(B, R, { cx: w.x, cz: w.z, half: 2.05, yTop: w.y - 0.3, seed: 70 + w.x, len: [0.85, 1.25], courseH: [0.36, 0.48] });
    // two dressed slabs, 2.8 m square in all, inside the footing's top at any turn
    for (const [dx, dz, L, D] of [[-0.7, 0, 1.38, 2.8], [0.7, 0, 1.38, 2.8]]) {
      const s = stoneGeo(L, D, 0.3, w.x + dx, { pillow: 0.008, chamfer: 0.03, jag: 0.01, worn: false });
      s.rotateX(-Math.PI / 2);
      const p = at(dx, -0.15, dz);
      B.put(KIND.stone, s, { matrix: M(p.x, p.y, p.z, yaw), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.4, colorFn: stoneShade(w.x + dx, 1.05) });
      s.dispose();
    }
  }
  const timber = { surf: 'bisque', tone: PAL.laurel, wear: 0.6, sides: 6 };
  // two trestles (A-frames) carrying the axle at 1.0 m
  for (const s of [-0.58, 0.58]) {
    rod(B, KIND.timber, at(s, 0, -0.55), at(s, 1.08, 0), 0.075, 0.065, timber);
    rod(B, KIND.timber, at(s, 0, 0.55), at(s, 1.08, 0), 0.075, 0.065, timber);
    rod(B, KIND.timber, at(s, 0.42, -0.36), at(s, 0.42, 0.36), 0.05, 0.05, { ...timber, tone: PAL.laurelDk });
    rod(B, KIND.timber, at(s, 0.02, -0.75), at(s, 0.02, 0.75), 0.07, 0.07, { ...timber, tone: PAL.laurelSilver });   // the sole
  }
  rod(B, KIND.timber, at(-0.62, 1.12, 0), at(0.62, 1.12, 0), 0.04, 0.04, { ...timber, tone: PAL.laurelDk });   // the cap tie
  // the drum, its flanges and its ratchet wheels
  rod(B, KIND.bronze, at(-0.5, 1.0, 0), at(0.5, 1.0, 0), 0.2, 0.2, { ...BR, sides: 14 });
  rod(B, KIND.bronze, at(-0.66, 1.0, 0), at(0.66, 1.0, 0), 0.04, 0.04, { ...BRD, sides: 8 });   // the axle
  for (const s of [-1, 1]) {
    rod(B, KIND.bronze, at(s * 0.47, 1.0, 0), at(s * 0.51, 1.0, 0), 0.29, 0.29, { ...BRD, sides: 16 });
    // the ratchet: 14 teeth
    const pts = [];
    for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, r = k % 2 ? 0.25 : 0.32; pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.04, bevelEnabled: false });
    g.translate(0, 0, -0.02);
    const c = at(s * 0.55, 1.0, 0);
    const m = new THREE.Matrix4().makeBasis(f, new THREE.Vector3(0, 1, 0), ax).setPosition(c);
    B.put(KIND.bronze, g, { matrix: m, ...BR });
    g.dispose();
    // the pawl: a bronze dog from the trestle onto the teeth
    rod(B, KIND.bronze, at(s * 0.6, 1.42, 0.28), at(s * 0.56, 1.27, 0.12), 0.025, 0.02, { ...BRD, sides: 4 });
  }
  // three turns of the cable on the drum
  for (let k = 0; k < 3; k++) {
    const g = new THREE.TorusGeometry(0.215, 0.05, 5, 16);
    const m = new THREE.Matrix4().makeBasis(f, new THREE.Vector3(0, 1, 0), ax).setPosition(at(-0.1 + k * 0.1, 1.0, 0));
    B.put(KIND.cable, g, { matrix: m, surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3 });
    g.dispose();
  }
  // (M4 build-out 4, behaviour) the lever arms and the bar she pumps MOVE: they are built once by winchLever() as their
  // own mesh, and the game turns each winch's lever about its axle as she works it (src/world/sites/fogharp-layout.js
  // LEVER, leverAngle); the frame keeps the axle and its two bronze bosses at the arms' roots
  for (const s of [-1, 1]) rod(B, KIND.bronze, at(s * 0.61, 1.0, 0), at(s * 0.68, 1.0, 0), 0.075, 0.075, { ...BRD, sides: 10 });
  // the pitch gauge on the left trestle, facing her
  // (M4 w8 eye round: a round white face with a rim and twelve ticks read as a wall clock) a Survey gauge: a bronze
  // housing with a half-round enamel window, seven ticks on its arc (the middle one long: the note), a bronze needle
  {
    const c = at(-0.58, 0.78, -0.3);
    const m = new THREE.Matrix4().makeBasis(ax, new THREE.Vector3(0, 1, 0), f.clone().negate()).setPosition(c);
    const box = new THREE.BoxGeometry(0.3, 0.2, 0.05);
    box.translate(0, 0.02, -0.01);
    B.put(KIND.bronze, box, { matrix: m, surf: 'bronze', tone: PAL.bronzeDk, wear: 0.6 });
    box.dispose();
    const face = new THREE.CircleGeometry(0.115, 10, 0, Math.PI);
    face.translate(0, -0.04, 0.016);
    B.put(KIND.enamel, face, { matrix: m, surf: 'glaze', tone: 0xd8d2c0, wear: 0.4 });
    face.dispose();
    for (let k = 0; k < 7; k++) {
      const a = (k / 6 - 0.5) * Math.PI * 0.8, tl = k === 3 ? 0.05 : 0.028;
      const g = new THREE.PlaneGeometry(0.008, tl);
      g.translate(0, 0.1 - tl / 2, 0.018); g.rotateZ(a); g.translate(0, -0.04, 0);
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
    const ptr = new THREE.PlaneGeometry(0.01, 0.095);
    ptr.translate(0, 0.045, 0.02); ptr.rotateZ(0.9 * (((w.pitch - w.target) / 600) > 1 ? 1 : ((w.pitch - w.target) / 600) < -1 ? -1 : (w.pitch - w.target) / 600)); ptr.translate(0, -0.04, 0);
    B.put(KIND.ink, ptr, { matrix: m, surf: 'glaze', tone: 0x2a2016, wear: 0 });
    ptr.dispose();
  }
  return winchLife(B, w, R, at, yaw, f, ax);
}

/**
 * THE WATER AND THE WORK AT A WINCH (M4 w8, R-M4-29: "the Fog Harp's kit, at the level of the Pan Houses"). The brief's
 * Harp combs water out of the cloud "into a trough": the water runs down each cable to a bronze drip collar 2.4 m over
 * the pad, which spouts it into a stone basin on the pad's side; from each basin a bronze pipe runs down the slope to
 * the long trough on the barranco's floor by winch 3. Before the quest the Harp is out of tune and the works are dry:
 * dark damp stains, no water (MF8: water in the troughs comes with `water-returns`).
 * And what the people who keep it leave there: a tally board with notched marks on the right trestle, a coil of spare
 * cable, a grease pot with its stick, a pair of wooden wedges, a number stone at the pad's corner (an enamel plate with
 * the winch's own count of ticks), the pad worn dark and smooth where feet stand at the bar.
 * Returns where the basin's outlet is (world) and which side of the pad it is on.
 */
function winchLife(B, w, R, at, yaw, f, ax) {
  const toWorld = (v) => new THREE.Vector3(v.x + HARP_ORIGIN.x, v.y + HARP_ORIGIN.y, v.z + HARP_ORIGIN.z);
  const w3 = WINCHES[2];
  // the basin's side: toward winch 3 along the span (winch 3 itself: the +ax side)
  const toMid = (w3.x - w.x) * ax.x + (w3.z - w.z) * ax.z;
  const sd = w.id === w3.id ? 1 : Math.sign(toMid) || 1;
  // the drip collar: a bronze cone round the cable, wide end up, 2.4 m over the pad; a spout down to the basin
  {
    const c = at(0, 2.4, 0);
    // (first film at cfd585dc: a 0.65 m white disc read as a plate stuck on the cable) a bronze cup 0.4 m across
    // (M4 w8 eye round: its thin white rim still read as a white funnel) all old bronze now, green where the water runs,
    // a rolled lip, and a clamp ring round the cable over it
    const pts = [new THREE.Vector2(0.1, -0.1), new THREE.Vector2(0.12, -0.06), new THREE.Vector2(0.18, 0.03), new THREE.Vector2(0.2, 0.07), new THREE.Vector2(0.185, 0.085)];
    const g = new THREE.LatheGeometry(pts, 12);
    B.put(KIND.bronze, g, { matrix: M(c.x, c.y, c.z), surf: 'bronze', tone: PAL.patina, wear: 0.6 });
    g.dispose();
    rod(B, KIND.bronze, at(0, 2.52, 0), at(0, 2.6, 0), 0.115, 0.115, { ...BRD, sides: 8 });
    rod(B, KIND.bronze, at(sd * 0.17, 2.4, 0), at(sd * 1.0, 0.75, 0.95), 0.035, 0.03, { ...BRD, sides: 6 });
  }
  // the basin: one dressed block hollowed out, on the pad by the drum, dark and damp inside, a damp streak down its lip
  const bc = at(sd * 1.0, 0.0, 0.95);
  {
    // (M4 w8 fix round: "plain grey boxes") a dressed block: drafted margin, pecked faces, damp at its foot, wet
    // streaks down its sides from the spout, lime on its rim (dressedGeo, dressedShade)
    const g = dressedGeo(0.75, 0.42, 0.6, w.x + 3.3);
    const m = M(bc.x, bc.y + 0.21, bc.z, yaw);
    const padY = bc.y - 0.02;
    // (kind flag: a dressed, worn block standing on the pad; the footing rows read stone kind as footing courses)
    B.put(KIND.flag, g, { matrix: m, surf: 'bisque', tone: 0x625f57, wear: 0.4, colorFn: dressedShade(w.x + 33, 1.06, m.clone().invert(), [0.375, 0.21, 0.3], () => padY) });
    g.dispose();
    const d = new THREE.PlaneGeometry(0.58, 0.44);
    d.rotateX(-Math.PI / 2);
    B.put(KIND.dark, d, { matrix: M(bc.x, bc.y + 0.425, bc.z, yaw), surf: 'rubber', tone: 0x232a26, wear: 0 });
    d.dispose();
  }
  // the outlet: a short bronze spout out of the basin's foot on the downhill side, where the pipe starts
  const out = at(sd * 1.45, 0.12, 0.95);
  rod(B, KIND.bronze, at(sd * 1.3, 0.12, 0.95), out, 0.05, 0.05, { ...BRD, sides: 6 });
  // the tally board on the right trestle: a laurel board with rows of cut notches, its cord over the cap tie
  {
    const c = at(0.62, 0.72, 0.1);
    const g = new THREE.BoxGeometry(0.04, 0.46, 0.3);
    B.put(KIND.timber, g, { matrix: M(c.x, c.y, c.z, yaw), surf: 'bisque', tone: PAL.laurelSilver, wear: 0.6 });
    g.dispose();
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3 + ((w.x * 7 + r * 3) % 5 | 0); k++) {
      const n = new THREE.PlaneGeometry(0.012, 0.05);
      n.rotateY(Math.PI / 2);
      const q = at(0.645, 0.9 - r * 0.1, -0.11 + k * 0.035);
      B.put(KIND.ink, n, { matrix: M(q.x, q.y, q.z, yaw), surf: 'rubber', tone: 0x2a2219, wear: 0 });
      n.dispose();
    }
    rod(B, KIND.rope, at(0.64, 0.95, 0.1), at(0.6, 1.12, 0.02), 0.008, 0.008, { surf: 'rubber', tone: PAL.rope, wear: 0.2, sides: 4 });
  }
  // a coil of spare cable on the pad behind the drum (three loose turns, not ruled rings)
  {
    const c = at(-sd * 0.85, 0.06, 0.9);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.TorusGeometry(0.3 - k * 0.03, 0.025, 4, 16);
      g.rotateX(Math.PI / 2);
      B.put(KIND.bronze, g, { matrix: M(c.x + (R() - 0.5) * 0.04, c.y + k * 0.045, c.z + (R() - 0.5) * 0.04, R() * 3, (R() - 0.5) * 0.12), surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3 });
      g.dispose();
    }
  }
  // the grease pot and its stick, by the left trestle's foot
  {
    const c = at(-0.85, 0.0, -0.35);
    const pts = [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.11, 0.08), new THREE.Vector2(0.09, 0.16), new THREE.Vector2(0.085, 0.16)];
    const g = new THREE.LatheGeometry(pts, 10);
    B.put(KIND.earth, g, { matrix: M(c.x, c.y, c.z), surf: 'bisque', tone: PAL.clay, wear: 0.5 });
    g.dispose();
    const top = new THREE.CircleGeometry(0.085, 10);
    top.rotateX(-Math.PI / 2);
    B.put(KIND.dark, top, { matrix: M(c.x, c.y + 0.14, c.z), surf: 'rubber', tone: 0x1f1a14, wear: 0 });
    top.dispose();
    rod(B, KIND.timber, at(-0.85, 0.1, -0.35), at(-0.78, 0.36, -0.3), 0.012, 0.01, { surf: 'bisque', tone: PAL.laurelDk, wear: 0.4, sides: 4 });
  }
  // two wedges by the right trestle's sole (to hold the drum when a cable is changed)
  for (let k = 0; k < 2; k++) {
    const c = at(0.82 + k * 0.12, 0.04, -0.55 + k * 0.1);
    const g = new THREE.CylinderGeometry(0.0, 0.07, 0.26, 3);
    g.rotateZ(Math.PI / 2);
    B.put(KIND.timber, g, { matrix: M(c.x, c.y, c.z, yaw + R() * 0.6), surf: 'bisque', tone: PAL.laurel, wear: 0.5 });
    g.dispose();
  }
  // the pad worn where she stands at the bar: a darker, smoother patch (the stone polished by feet)
  {
    const c = at(0, 0.012, -1.0);
    const g = new THREE.CircleGeometry(0.55, 14);
    g.rotateX(-Math.PI / 2);
    g.scale(1.4, 1, 0.8);
    B.put(KIND.flag, g, { matrix: M(c.x, c.y, c.z, yaw), surf: 'rubber', tone: 0x3b3a36, wear: 0.1 });
    g.dispose();
  }
  // the number stone at the pad's front corner: a small upright with an enamel plate of the winch's ticks
  {
    const n = Number(w.id.slice(6));
    const c = at(-sd * 1.6, 0.0, -1.6);
    const g = stoneGeo(0.32, 0.6, 0.22, w.x + 77, { pillow: 0.02, chamfer: 0.03, jag: 0.03 });
    B.put(KIND.flag, g, { matrix: M(c.x, c.y + 0.2, c.z, yaw), surf: 'bisque', tone: PAL.basalt[n % 4], wear: 0.5, colorFn: stoneShade(n + 450, 0.95) });
    g.dispose();
    const pl = at(-sd * 1.6, 0.36, -1.72);
    const pg = new THREE.PlaneGeometry(0.22, 0.14);
    pg.rotateY(Math.PI);
    B.put(KIND.enamel, pg, { matrix: M(pl.x, pl.y, pl.z, yaw), surf: 'glaze', tone: PAL.enamel, wear: 0.2 });
    pg.dispose();
    for (let k = 0; k < n; k++) {
      const tk = new THREE.PlaneGeometry(0.014, 0.09);
      tk.rotateY(Math.PI);
      const q = at(-sd * 1.6 + (k - (n - 1) / 2) * 0.03 * -1, 0.36, -1.723);
      B.put(KIND.ink, tk, { matrix: M(q.x, q.y, q.z, yaw), surf: 'glaze', tone: PAL.ink, wear: 0 });
      tk.dispose();
    }
  }
  return { id: w.id, out: toWorld(out), sd };
}

/* ------------------------------------------------------------------ the cables and stays */
function cables(B, R) {
  for (const cb of HARP_CABLES) {
    const w = WINCHES.find((x) => x.id === cb.winch);
    // (M4 build-out) from the neck's lower chord at its station (HARP_CABLES.y1), not a straight beam's
    const top = new THREE.Vector3(cb.x - HARP_ORIGIN.x, cb.y1 - HARP_ORIGIN.y, cb.z - HARP_ORIGIN.z);
    const foot = new THREE.Vector3(cb.x - HARP_ORIGIN.x, w.y + 1.2 - HARP_ORIGIN.y, cb.z - HARP_ORIGIN.z);
    // (M4 w8 eye round: 3.5 m segments, not 1 m: the cable is straight, its lay is drawn in the shader, and the 3,000
    // triangles this saves pay for the trough's kerb and the stones round the masts' feet)
    const L = top.y - foot.y, n = Math.max(4, Math.round(L / 3.5));
    // the wire rope (its lay is drawn in the shader from the normal's angle and the height)
    // (fix round: thicker and darker than the comb's wires, so the five are counted at F73's range)
    for (let k = 0; k < n; k++) rod(B, KIND.cable, foot.clone().lerp(top, k / n), foot.clone().lerp(top, (k + 1) / n), 0.12, 0.12, { surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3, sides: 8, open: true });
    // the clamp under the beam and the fairlead over the drum
    rod(B, KIND.bronze, top.clone().add(new THREE.Vector3(0, -0.5, 0)), top.clone().add(new THREE.Vector3(0, 0.05, 0)), 0.17, 0.2, { ...BRD, sides: 8 });
    rod(B, KIND.bronze, foot.clone().add(new THREE.Vector3(0, 0.25, 0)), foot.clone().add(new THREE.Vector3(0, 0.45, 0)), 0.15, 0.13, { ...BRD, sides: 8 });
    // a white enamel collar every 4 m, a black band round its middle
    for (let y = foot.y + 3; y < top.y - 1.5; y += 4) {
      const p = new THREE.Vector3(foot.x, y, foot.z);
      rod(B, KIND.enamel, p.clone().add(new THREE.Vector3(0, -0.16, 0)), p.clone().add(new THREE.Vector3(0, 0.16, 0)), 0.165, 0.165, { surf: 'glaze', tone: PAL.enamel, wear: 0.1, sides: 10 });
      rod(B, KIND.ink, p.clone().add(new THREE.Vector3(0, -0.035, 0)), p.clone().add(new THREE.Vector3(0, 0.035, 0)), 0.17, 0.17, { surf: 'glaze', tone: PAL.ink, wear: 0, sides: 10 });
    }
  }
  // THE COMB (M4 build-out): fine bronze wires from the neck's lower chord down to the soundboard's gutter, 0.8 m apart,
  // longest at the pillar and shortest at the knee, as a harp's strings; the fog's water runs down them into the gutter.
  // None within 0.6 m of a tuned cable, so the five stand clear of them. 3 sides, one piece each: 6 triangles a wire.
  // (fix round, the blind judge: "0.032 m wires at 58 m are half a pixel: dotted dashes that will shimmer") ONE row of
  // wires 0.06 m thick, 0.5 m apart, their own kind (comb): the game's shader keeps each wire at least 0.6 px wide on
  // screen and lets it fade by its true cover (a fixed screen dither), so far off the comb is an even, faint veil of
  // strings that never breaks into dashes, and the five tuned cables (0.24 m, dark) stand out of it to be counted
  let comb = 0;
  const stations = WINCHES.map((w) => alongSpan(w.x, w.z));
  for (let a = 1.6; a <= SPAN - 1.4; a += 0.5) {
    if (stations.some((s) => Math.abs(s - a) < 0.6)) continue;
    const n = neckAt(a), lo = soundboardAt(a) + 0.12, hi = n.y - n.depth / 2;
    if (hi - lo < 0.5) continue;
    rod(B, KIND.comb, P(a, lo, 0), P(a, hi, 0), COMB_R, COMB_R, { surf: 'bronze', tone: 0x8a7a58, wear: 0.25, sides: 3, open: true });
    comb++;
  }
  B.comb = comb;
  // the stays: from each mast top out along the span and across it, to a stone anchor in the slope
  const anchors = [];
  for (const [along, dir] of [[0, -1], [SPAN, 1]]) {
    const mastTop = along === 0 ? PILLAR_TOP : KNEE_TOP;
    for (const [da, dc] of [[dir * 17, -7], [dir * 17, 7], [dir * 2, -15], [dir * 2, 15]]) {
      const a = along + da, c = dc;
      const wx = HARP_ORIGIN.x + U.x * a + W.x * c, wz = HARP_ORIGIN.z + U.z * a + W.z * c;
      const gy = heightAt(wx, wz);
      const foot = P(a, gy + 0.3, c), top = P(along, mastTop - 0.5, Math.sign(dc) * HALF_TOP * (along === 0 ? 1 : 0.72));
      rod(B, KIND.cable, top, foot, 0.035, 0.035, { surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3, sides: 5, open: true });
      anchors.push({ at: foot, gy });
    }
  }
  return anchors;
}

function stayAnchors(B, anchors) {
  // (fix round, the blind judge: "the stay anchors look like boxes dropped on the grass") each anchor is a long dressed
  // deadman stone sunk in the slope along its fall line, only its weathered top and its downhill end showing, a bronze
  // eye leaded into it, and three packing stones half buried round it, so it reads as set into the hill, not set on it
  for (const [i, s] of anchors.entries()) {
    const wx = s.at.x + HARP_ORIGIN.x, wz = s.at.z + HARP_ORIGIN.z;
    const gx = heightAt(wx + 0.6, wz) - heightAt(wx - 0.6, wz), gz = heightAt(wx, wz + 0.6) - heightAt(wx, wz - 0.6);
    const down = Math.atan2(-gx, -gz), pitch = Math.atan(Math.hypot(gx, gz) / 1.2);
    const gy = s.gy - HARP_ORIGIN.y;
    const g = stoneGeo(0.8, 0.7, 1.5, 200 + i, { pillow: 0.05, chamfer: 0.08, jag: 0.05, worn: true });
    B.put(KIND.stone, g, { matrix: M(s.at.x, gy - 0.12, s.at.z, down, pitch * 0.85, 0), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.7, colorFn: stoneShade(i + 900, 0.9) });
    g.dispose();
    const Rr = rng(930 + i);
    for (let k = 0; k < 3; k++) {
      const a = down + (k - 1) * 1.6 + (Rr() - 0.5) * 0.5, d = 0.75 + 0.3 * Rr();
      const px = s.at.x + Math.sin(a) * d, pz = s.at.z + Math.cos(a) * d;
      const py = heightAt(px + HARP_ORIGIN.x, pz + HARP_ORIGIN.z) - HARP_ORIGIN.y;
      const sz = 0.22 + 0.18 * Rr();
      const sg = stoneGeo(sz * 1.3, sz * 0.7, sz, 940 + i * 3 + k, { pillow: 0.04, chamfer: 0.06, jag: 0.06 });
      B.put(KIND.stone, sg, { matrix: M(px, py - sz * 0.1, pz, Rr() * 6, pitch * 0.8, (Rr() - 0.5) * 0.3), surf: 'bisque', tone: PAL.basalt[(i + k + 1) % PAL.basalt.length], wear: 0.6, colorFn: stoneShade(950 + i * 3 + k, 0.85) });
      sg.dispose();
    }
    const eye = new THREE.TorusGeometry(0.09, 0.025, 4, 10);
    B.put(KIND.bronze, eye, { matrix: M(s.at.x, s.at.y + 0.02, s.at.z, i), ...BRD });
    eye.dispose();
  }
}

/* ------------------------------------------------------------------ the trough and the pipes */
/**
 * The trough on the barranco's floor, 3.4 m behind winch 3 (across the span): dressed blocks, 5 m long along the span,
 * hollow, dry before the quest (dark damp floor, pale lime on its lip where water stood). Each basin's pipe runs down the
 * slope to it, 0.3 m over the ground, on a laurel post every 2.5 m, a white enamel band at each post. Returns its place.
 */
function waterWorks(B, R, basins) {
  const w3 = WINCHES[2], h = w3.heading;
  const f = new THREE.Vector3(Math.sin(h), 0, Math.cos(h)), ax = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
  const tx = w3.x + f.x * 3.4, tz = w3.z + f.z * 3.4;
  const L = 5.0;
  const ends = [-1, 1].map((e) => ({ x: tx + ax.x * e * L / 2, z: tz + ax.z * e * L / 2 }));
  // the floor falls 0.6 m a metre down the barranco here: the trough stands level, set 0.35 m into the ground on its
  // uphill side, and its blocks go down to 0.25 m under the lowest ground on its downhill side
  const under = [];
  for (let i = 0; i <= 10; i++) for (const c of [-0.62, -0.3, 0, 0.3, 0.62]) { const a = -L / 2 - 0.15 + (L + 0.3) * i / 10; under.push(heightAt(tx + ax.x * a + f.x * c, tz + ax.z * a + f.z * c)); }
  const gHi = Math.max(...under), gLo = Math.min(...under);
  const top = gHi + 0.35, deep = top - (gLo - 0.25);
  const yaw = Math.atan2(f.x, f.z);
  const local = (x, y, z) => new THREE.Vector3(x - HARP_ORIGIN.x, y - HARP_ORIGIN.y, z - HARP_ORIGIN.z);
  // the trough: a floor slab, two long side blocks per side, two end blocks; set 0.25 m into the ground
  // one dressed block: (lx along the span, lz across), its size, its top at world height yTop (stoneGeo's x runs along ax)
  // (M4 w8 fix round: "plain grey boxes") each block is dressed (dressedGeo, dressedShade) and its own stone: four
  // tones of the island's basalt, grey-green to warm grey
  const TONES = [0x5e5d56, 0x67635a, 0x585b52, 0x6c675c];
  const gH = (x, z) => heightAt(x + HARP_ORIGIN.x, z + HARP_ORIGIN.z) - HARP_ORIGIN.y;
  let nb = 0;
  const put = (lx, lz, Lx, Ly, Lz, seed, yTop, tone = TONES[nb % 4]) => {
    nb++;
    const g = dressedGeo(Lx, Ly, Lz, seed);
    const c = local(tx + ax.x * lx + f.x * lz, yTop - Ly / 2, tz + ax.z * lx + f.z * lz);
    const m = M(c.x, c.y, c.z, yaw);
    // (kind flag: dressed, worn by water; the Node footing rows read stone kind within 4.2 m of a winch as its footing,
    // and the trough is not a footing: its blocks go 0.25 m under the lowest ground of their own footprint)
    B.put(KIND.flag, g, { matrix: m, surf: 'bisque', tone, wear: 0.4, colorFn: dressedShade(seed, 1.04, m.clone().invert(), [Lx / 2, Ly / 2, Lz / 2], gH) });
    g.dispose();
  };
  // (first film at 6676be0f: one tall block a side read as a plain grey box) the trough is three dressed blocks a side,
  // each its own length and height, 0.55 m deep; under it, on the downhill side, courses of rough field stones down to
  // the ground, laid only where a stone stands out of the slope
  const body = 0.55;
  put(0, 0, L, deep - 0.23, 0.9, 701, top - 0.23);              // the floor, 0.23 m under the lip, down into the ground
  for (const sz of [-1, 1]) {
    let x = -L / 2;
    for (const [len, dy] of [[1.55, 0.0], [1.8, 0.025], [L - 3.35, -0.015]]) {
      put(x + len / 2, sz * 0.38, len - 0.02, body, 0.17, 710 + sz * 3 + x, top + dy);
      x += len;
    }
  }
  for (const sx of [-1, 1]) put(sx * (L / 2 - 0.08), 0, 0.16, body, 0.6, 720 + sx, top);
  {
    const rough = (lx, lz, Lx, Ly, Lz, seed, yTop) => {
      const g = stoneGeo(Lx, Ly, Lz, seed, { pillow: 0.03, chamfer: 0.05, jag: 0.04 });
      const c = local(tx + ax.x * lx + f.x * lz, yTop - Ly / 2, tz + ax.z * lx + f.z * lz);
      B.put(KIND.flag, g, { matrix: M(c.x, c.y, c.z, yaw, (R() - 0.5) * 0.04, (R() - 0.5) * 0.05), surf: 'bisque', tone: PAL.basalt[Math.floor(R() * 4)], wear: 0.5, colorFn: stoneShade(seed, 0.95) });
      g.dispose();
    };
    let yT = top - body, c = 0;
    while (yT > gLo - 0.25 && c < 6) {
      const ch = 0.26 + 0.1 * R();
      for (const [lz0, along] of [[0.42, true], [-0.42, true], [0, false]]) {
        if (along) {
          let x = -L / 2 + (c % 2 ? 0.35 : 0) - 0.05;
          while (x < L / 2) {
            const len = Math.min(L / 2 + 0.05 - x, 0.55 + 0.35 * R());
            const gx = tx + ax.x * (x + len / 2) + f.x * lz0 * 1.1, gz = tz + ax.z * (x + len / 2) + f.z * lz0 * 1.1;
            if (yT > heightAt(gx, gz) - 0.1 && len > 0.2) rough(x + len / 2, lz0, len - 0.03, ch, 0.24, 760 + c * 17 + x * 3 + lz0, yT);
            x += len;
          }
        } else for (const sx of [-1, 1]) {
          const gx = tx + ax.x * sx * L / 2, gz = tz + ax.z * sx * L / 2;
          if (yT > heightAt(gx, gz) - 0.1) rough(sx * (L / 2 - 0.1), 0, 0.24, ch, 0.66, 790 + c * 5 + sx, yT);
        }
      }
      yT -= ch; c++;
    }
  }
  // (M4 w8 eye round: "set the trough into a cut ledge") on its uphill side a kerb of big rough field stones holds the
  // slope back 0.5 m behind it: each stone's top at the ground 0.3 m further up the slope, its foot 0.25 m into the
  // ground in front of it, so the trough reads as sitting on a ledge cut into the slope, not on the grass
  {
    let x = -L / 2 - 0.4, kk = 0;
    while (x < L / 2 + 0.4) {
      const len = Math.min(L / 2 + 0.45 - x, 0.6 + 0.3 * R());
      if (len < 0.25) break;
      const mx = x + len / 2, lz = -0.92 - 0.06 * R();
      const gx = tx + ax.x * mx + f.x * lz, gz = tz + ax.z * mx + f.z * lz;
      const gUp = heightAt(gx - f.x * 0.3, gz - f.z * 0.3), gHere = heightAt(gx, gz);
      // its foot under the lowest ground along its face and in front of it
      let gLow = gHere;
      for (const e of [-0.5, 0.5]) for (const o of [0, 0.25]) gLow = Math.min(gLow, heightAt(gx + ax.x * e * len + f.x * o, gz + ax.z * e * len + f.z * o));
      const yTop = Math.max(gUp + 0.05, gHere + 0.12), yBot = Math.min(gLow, top - 0.1) - 0.3, hh = yTop - yBot;
      const g = stoneGeo(len - 0.04, hh, 0.36, 830 + kk * 3.7, { pillow: 0.04, chamfer: 0.06, jag: 0.05 });
      const c = local(gx, yBot + hh / 2, gz);
      // its face toward the trough (stoneGeo's +z is its face: the trough is down the slope, +f)
      B.put(KIND.stone, g, { matrix: M(c.x, c.y, c.z, yaw, -0.08 + (R() - 0.5) * 0.06, (R() - 0.5) * 0.05), surf: 'bisque', tone: PAL.basalt[kk % 4], wear: 0.5, colorFn: stoneShade(830 + kk, 0.9) });
      g.dispose();
      x += len; kk++;
    }
  }
  // the dry, dark floor inside, and the pale lime line on the inside of the lip where the water stood
  {
    const d = new THREE.PlaneGeometry(L - 0.3, 0.58);
    d.rotateX(-Math.PI / 2);
    // (M4 w8 eye round: "a green ground triangle pokes through the trough": the floor lay 4 cm over the highest ground
    // under it, and the drawn ground, a straight line between its grid points, stands up to 4 cm over the true ground in
    // the barranco's V) the floor is 0.13 m over that ground
    const c = local(tx, top - 0.22, tz);
    B.put(KIND.dark, d, { matrix: M(c.x, c.y, c.z, yaw), surf: 'rubber', tone: 0x2c312b, wear: 0 });
    d.dispose();
    for (const sz of [-1, 1]) {
      const g = new THREE.PlaneGeometry(L - 0.34, 0.06);
      const c2 = local(tx + f.x * sz * 0.295, 0, tz + f.z * sz * 0.295);
      // (fix round, film at 8c836d6a: behind the pecked rim the pale line showed as white dashes) a dull lime grey
      B.put(KIND.enamel, g, { matrix: M(c2.x, top - HARP_ORIGIN.y - 0.08, c2.z, yaw + (sz > 0 ? Math.PI : 0)), surf: 'bisque', tone: 0x86826f, wear: 0.4 });
      g.dispose();
    }
  }
  // the pipes: each basin's outlet down to the trough's nearer end
  let pipeM = 0;
  for (const b of basins) {
    const e = ends.reduce((p, q) => (Math.hypot(q.x - b.out.x, q.z - b.out.z) < Math.hypot(p.x - b.out.x, p.z - b.out.z) ? q : p));
    const ex = e.x - ax.x * Math.sign((e.x - tx) * ax.x + (e.z - tz) * ax.z) * 0.1, ez = e.z - ax.z * Math.sign((e.x - tx) * ax.x + (e.z - tz) * ax.z) * 0.1;
    // its way: straight back from the outlet past the pad's footing (2.6 m behind the winch's line), then along the
    // slope to the trough's end; 0.3 m over the ground, never under the trough's lip (water runs down to it)
    const back = 2.6 - 0.95;
    const way = [[b.out.x, b.out.z], [b.out.x + f.x * back, b.out.z + f.z * back], [ex, ez]];
    const pts = [local(b.out.x, b.out.y, b.out.z)];
    let D = 0;
    for (let l = 0; l < 2; l++) {
      const [x0, z0] = way[l], [x1, z1] = way[l + 1], Dl = Math.hypot(x1 - x0, z1 - z0), nl = Math.max(1, Math.ceil(Dl / 1.25));
      for (let k = 1; k <= nl; k++) {
        const u = k / nl, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
        const y = l === 1 && k === nl ? top + 0.05 : Math.max(heightAt(x, z) + 0.3, top + 0.05);
        pts.push(local(x, y, z));
      }
      D += Dl;
    }
    const n = pts.length - 1;
    for (let k = 0; k < n; k++) rod(B, KIND.bronze, pts[k], pts[k + 1], 0.05, 0.05, { ...BRD, sides: 6 });
    for (let k = 2; k < n; k += 2) {
      const p = pts[k], gyk = heightAt(p.x + HARP_ORIGIN.x, p.z + HARP_ORIGIN.z) - HARP_ORIGIN.y;
      rod(B, KIND.timber, new THREE.Vector3(p.x, gyk - 0.2, p.z), new THREE.Vector3(p.x, p.y + 0.06, p.z), 0.04, 0.035, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.5, sides: 5 });
      // (M4 w8 eye round: a white band at each post read as "a pipe on a white post") a dark bronze clamp
      rod(B, KIND.bronze, p.clone().add(new THREE.Vector3(0, -0.05, 0)), p.clone().add(new THREE.Vector3(0, 0.05, 0)), 0.065, 0.065, { ...BRD, sides: 6 });
    }
    pipeM += D;
  }
  return { x: tx, z: tz, top, length: L, pipes: basins.length, pipeM: Math.round(pipeM * 10) / 10 };
}

/**
 * THE WINCH LEVER, which moves (M4 build-out 4, behaviour; MF3): two bronze lever arms from the axle's ends to the bar she
 * pumps, the laurel bar (1.6 m across her) and its two felt grips where her hands go, built ONCE in the lever's own
 * frame: the axle along +x at the origin, the bar toward her along -z (she faces +z, the drum), up +y. The game draws it
 * once a winch, turned about the axle by the winch's lever angle (src/world/sites/fogharp-layout.js LEVER).
 */
export function winchLever() {
  const B = new KitBucket('winch-lever');
  const timber = { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.6, sides: 8 };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const L = LEVER.arm, half = LEVER.halfBar, g = LEVER.grip;
  for (const s of [-1, 1]) bar(B, KIND.bronze, V(s * 0.645, 0, 0), V(s * (half - 0.06), 0, -L), 0.07, 0.035, V(0, 1, 0), BR);
  rod(B, KIND.timber, V(-half, 0, -L), V(half, 0, -L), 0.035, 0.035, timber);
  // the bar's ends bound in bronze (where the arms take it)
  for (const s of [-1, 1]) rod(B, KIND.bronze, V(s * (half - 0.1), 0, -L), V(s * (half - 0.02), 0, -L), 0.046, 0.046, { ...BRD, sides: 8 });
  // the two grips, dark felt worn by hands: centred where her palms go (LEVER.grip)
  for (const s of [-g, g]) rod(B, KIND.felt, V(s - 0.11, 0, -L), V(s + 0.11, 0, -L), 0.043, 0.043, { surf: 'rubber', tone: 0x3e3329, wear: 0.2, sides: 8 });
  if (B.labels.length !== B.pos.length / 3) throw new Error('winch-lever: kind bytes do not match vertices');
  return B;
}

/* ------------------------------------------------------------------ the Harp */
export function buildHarp() {
  const R = rng(9203);
  const frame = new KitBucket('harp-frame');
  const lines = new KitBucket('harp-cables');
  // the pillar (west, tall) and the knee (east), the neck between their tops, the soundboard below, a scroll on each
  mast(frame, 0, HARP_FRAME.west.y, R, PILLAR_TOP);
  mast(frame, SPAN, HARP_FRAME.east.y, R, KNEE_TOP, 0.72);
  neck(frame);
  soundboard(frame);
  scroll(frame, 0, PILLAR_TOP, 1.5, -1);
  scroll(frame, SPAN, KNEE_TOP, 0.6, 1);
  const basins = WINCHES.map((w) => winch(frame, w, R));
  const anchors = cables(lines, R);
  stayAnchors(frame, anchors);
  const trough = waterWorks(frame, R, basins);
  // heights over the origin's ground are carried in v (the shader's damp at the foot reads them only for stone)
  for (const B of [frame, lines]) if (B.labels.length !== B.pos.length / 3) throw new Error(`${B.name}: kind bytes do not match vertices`);
  return { frame, lines, trough };
}

export async function build({ out = ROOT } = {}) {
  const { frame, lines } = buildHarp();
  const lever = winchLever();
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([{ bucket: frame, material: { name: 'CAL.mistfold-kit' } }, { bucket: lines, material: { name: 'CAL.mistfold-kit' } }, { bucket: lever, material: { name: 'CAL.mistfold-kit' } }], {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'harp', origin: HARP_ORIGIN, span: SPAN, beamY: HARP_FRAME.beamY, neck: HARP_NECK, soundboard: HARP_SOUNDBOARD, top: { pillar: PILLAR_TOP, knee: KNEE_TOP }, kinds: KIND, budget: HARP_BUDGET,
      triangles: { frame: frame.triangles, cables: lines.triangles, lever: lever.triangles }, lever: LEVER } },
  });
  return { file, frameTris: frame.triangles, cableTris: lines.triangles, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`harp: ${r.tris} triangles (frame ${r.frameTris}, cables ${r.cableTris}), ${r.meshes} meshes, ${r.materials} material(s), ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
}
