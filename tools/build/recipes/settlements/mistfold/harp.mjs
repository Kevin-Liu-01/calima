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
 *   - two lattice masts (four bronze legs, tapering from 2.6 m square at the foot to 1.2 m at the top, a ring and an X
 *     on every face every ~2.3 m), each on a dressed-stone plinth, with a white staff gauge up the two faces that look
 *     across the barranco;
 *   - a lattice beam (a box truss 1.8 m deep, 1.2 m wide) from mast top to mast top: the ruled 60 m is its span
 *     (fogharp-layout.js HARP_FRAME, MF0's default), with a white graduated band along both faces (a tick every 0.5 m,
 *     a long one every 5 m) and a black disc at each cable's station;
 *   - stays from each mast top to stone anchors in the slope;
 *   - five cables hanging from bronze clamps under the beam to five winches at the frame's foot (WINCHES: place, height
 *     and heading are the data's); each cable a 0.18 m bronze wire rope with a white enamel collar every 4 m;
 *   - each winch: a dressed-stone pad, two laurel trestles, a bronze drum with ratchet wheels and pawls, two lever arms
 *     and the bar she pumps (1.6 m across her at 1.0 m, 0.7 m in front of the drum: the blockout's bar), a pitch dial.
 *
 * Built in the world's frame (x east, z = minus north) less an origin: the west footing at its ground (HARP_ORIGIN), so
 * the runtime places the whole Harp with one translation. Two meshes, one material: `harp-frame` (masts, beam, plinths,
 * winches) and `harp-cables` (the five cables, their collars and the stays): 2 draws (MF10: the cables in <= 2 draws).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from '../../../lib/glb.mjs';
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, stoneShade, rod, rng, vnoise3 } from './kit.mjs';
import { HARP_FRAME, WINCHES, HARP_CABLES } from '../../../../../src/world/sites/fogharp-layout.js';
import { heightAt } from '../../../../../src/world/island/recipe.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const LANE = 'settlements';
export const RECIPE = 'tools/build/recipes/settlements/mistfold/harp.mjs';
export const OUTPUTS = ['public/models/settlements/mistfold/harp.glb'];

/** The origin the GLB is built about: the west footing at its ground (the runtime adds it back). */
export const HARP_ORIGIN = Object.freeze({ x: HARP_FRAME.west.x, y: HARP_FRAME.west.y, z: HARP_FRAME.west.z });
export const HARP_BUDGET = Object.freeze({ triangles: 40000, draws: 2, shippedBytes: 900000 });

const SPAN = HARP_FRAME.span;
const U = { x: (HARP_FRAME.east.x - HARP_FRAME.west.x) / SPAN, z: (HARP_FRAME.east.z - HARP_FRAME.west.z) / SPAN };
const W = { x: -U.z, z: U.x };   // across the span
const CHORD_LO = HARP_FRAME.beamY - 0.8, CHORD_HI = HARP_FRAME.beamY + 1.0, HALF_TOP = 0.6, HALF_FOOT = 1.3, PLINTH_UP = 1.0;
/** A point by (along the span, world height, across), relative to the origin. */
const P = (a, y, c) => new THREE.Vector3(U.x * a + W.x * c, y - HARP_ORIGIN.y, U.z * a + W.z * c);
const BR = { surf: 'bronze', tone: PAL.bronze, wear: 0.5 };
const BRD = { surf: 'bronze', tone: PAL.bronzeDk, wear: 0.5 };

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
function mast(B, along, groundY, R) {
  const y0 = groundY + PLINTH_UP, y1 = CHORD_HI, H = y1 - y0;
  const half = (y) => HALF_FOOT + (HALF_TOP - HALF_FOOT) * ((y - y0) / H);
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
  }
  // the legs, each with its bronze shoe bolted to the plinth
  for (const [sa, sc] of C) {
    rod(B, KIND.bronze, corner(y0, sa, sc), corner(y1, sa, sc), 0.12, 0.09, { ...BR, sides: 8 });
    const sh = corner(y0, sa, sc);
    const g = new THREE.BoxGeometry(0.52, 0.08, 0.52);
    B.put(KIND.bronze, g, { matrix: M(sh.x, sh.y + 0.04, sh.z, Math.atan2(U.x, U.z)), ...BRD });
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
      rod(B, KIND.bronze, corner(y, a0, c0), corner(y, a1, c1), 0.055, 0.055, { ...BR, sides: 5 });
      if (i < n) {
        const yb = y0 + (H * (i + 1)) / n;
        rod(B, KIND.bronze, corner(y, a0, c0), corner(yb, a1, c1), 0.04, 0.04, { ...BRD, sides: 4 });
        rod(B, KIND.bronze, corner(y, a1, c1), corner(yb, a0, c0), 0.04, 0.04, { ...BRD, sides: 4 });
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
    for (let k = 0; k * 0.1 <= L; k++) {
      const y = yA + k * 0.1, len = k % 10 === 0 ? 0.24 : k % 5 === 0 ? 0.16 : 0.08;
      const p = P(along, y, sc * (half(y) + 0.045)).add(side.clone().multiplyScalar(-0.13 + len / 2));
      const g = new THREE.BoxGeometry(len, k % 10 === 0 ? 0.03 : 0.018, 0.008);
      const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(p);
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
  }
}

/* ------------------------------------------------------------------ the beam */
function beam(B) {
  const a0 = 0, a1 = SPAN;
  const chord = (y, c) => [P(a0, y, c * HALF_TOP), P(a1, y, c * HALF_TOP)];
  for (const y of [CHORD_LO, CHORD_HI]) for (const c of [-1, 1]) rod(B, KIND.bronze, ...chord(y, c), 0.1, 0.1, { ...BR, sides: 8 });
  const nb = Math.round(SPAN / 2.5);
  for (let i = 0; i <= nb; i++) {
    const a = a0 + ((a1 - a0) * i) / nb, an = a0 + ((a1 - a0) * (i + 1)) / nb;
    for (const c of [-1, 1]) {
      rod(B, KIND.bronze, P(a, CHORD_LO, c * HALF_TOP), P(a, CHORD_HI, c * HALF_TOP), 0.05, 0.05, { ...BRD, sides: 5 });
      if (i < nb) rod(B, KIND.bronze, i % 2 ? P(a, CHORD_LO, c * HALF_TOP) : P(a, CHORD_HI, c * HALF_TOP), i % 2 ? P(an, CHORD_HI, c * HALF_TOP) : P(an, CHORD_LO, c * HALF_TOP), 0.045, 0.045, { ...BRD, sides: 4 });
    }
    rod(B, KIND.bronze, P(a, CHORD_HI, -HALF_TOP), P(a, CHORD_HI, HALF_TOP), 0.045, 0.045, { ...BRD, sides: 4 });
    rod(B, KIND.bronze, P(a, CHORD_LO, -HALF_TOP), P(a, CHORD_LO, HALF_TOP), 0.045, 0.045, { ...BRD, sides: 4 });
    if (i < nb && i % 2 === 0) rod(B, KIND.bronze, P(a, CHORD_HI, -HALF_TOP), P(an, CHORD_HI, HALF_TOP), 0.035, 0.035, { ...BRD, sides: 4 });
  }
  // the graduated band along both faces, between the chords
  const ym = (CHORD_LO + CHORD_HI) / 2;
  const side = new THREE.Vector3(U.x, 0, U.z);
  for (const c of [-1, 1]) {
    const out = new THREE.Vector3(W.x * c, 0, W.z * c);
    const e = c * (HALF_TOP + 0.04);
    bar(B, KIND.enamel, P(a0 + 1.6, ym, e), P(a1 - 1.6, ym, e), 0.42, 0.025, new THREE.Vector3(0, 1, 0), { surf: 'glaze', tone: PAL.enamel, wear: 0.15 });
    for (const dy of [-0.23, 0.23]) bar(B, KIND.bronze, P(a0 + 1.6, ym + dy, e), P(a1 - 1.6, ym + dy, e), 0.05, 0.05, out, BRD);
    for (let k = 0; a0 + 2 + k * 0.5 <= a1 - 2; k++) {
      const a = a0 + 2 + k * 0.5, len = k % 10 === 0 ? 0.34 : k % 2 === 0 ? 0.2 : 0.11;
      const p = P(a, ym - 0.19 + len / 2, c * (HALF_TOP + 0.055));
      const g = new THREE.BoxGeometry(k % 10 === 0 ? 0.05 : 0.03, len, 0.008);
      const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(p);
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
    // a black disc at each cable's station
    for (const w of WINCHES) {
      const a = (w.x - HARP_ORIGIN.x) * U.x + (w.z - HARP_ORIGIN.z) * U.z;
      const g = new THREE.CylinderGeometry(0.15, 0.15, 0.012, 14);
      g.rotateX(Math.PI / 2);
      const m = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), out).setPosition(P(a, ym + 0.08, c * (HALF_TOP + 0.058)));
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
  }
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
  // the lever arms, from the axle's ends to the bar, and the bar (1.6 m, at 1.0 m, 0.7 m in front: the blockout's)
  const side = new THREE.Vector3(0, 1, 0);
  for (const s of [-1, 1]) bar(B, KIND.bronze, at(s * 0.64, 1.0, 0), at(s * 0.74, 1.0, -0.7), 0.07, 0.035, side, BR);
  rod(B, KIND.timber, at(-0.8, 1.0, -0.7), at(0.8, 1.0, -0.7), 0.035, 0.035, { ...timber, tone: PAL.laurelSilver, sides: 8 });
  for (const s of [-0.36, 0.36]) rod(B, KIND.felt, at(s - 0.12, 1.0, -0.7), at(s + 0.12, 1.0, -0.7), 0.043, 0.043, { surf: 'rubber', tone: 0x3e3329, wear: 0.2, sides: 8 });
  // the pitch dial on the left trestle, facing her: a white enamel face with a bronze rim, 12 ticks and a pointer
  {
    const c = at(-0.58, 0.75, -0.3);
    const m = new THREE.Matrix4().makeBasis(ax, new THREE.Vector3(0, 1, 0), f.clone().negate()).setPosition(c);
    const face = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16);
    face.rotateX(Math.PI / 2);
    B.put(KIND.enamel, face, { matrix: m, surf: 'glaze', tone: PAL.enamel, wear: 0.1 });
    face.dispose();
    const rim = new THREE.TorusGeometry(0.155, 0.015, 4, 16);
    B.put(KIND.bronze, rim, { matrix: m, ...BRD });
    rim.dispose();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, tl = k % 3 === 0 ? 0.05 : 0.03;
      const g = new THREE.BoxGeometry(0.008, tl, 0.006);
      g.translate(0, 0.14 - tl / 2, 0.013); g.rotateZ(a);
      B.put(KIND.ink, g, { matrix: m, surf: 'glaze', tone: PAL.ink, wear: 0 });
      g.dispose();
    }
    const ptr = new THREE.BoxGeometry(0.012, 0.11, 0.008);
    ptr.translate(0, 0.05, 0.02); ptr.rotateZ(0.7 + w.x);
    B.put(KIND.bronze, ptr, { matrix: m, ...BRD });
    ptr.dispose();
  }
}

/* ------------------------------------------------------------------ the cables and stays */
function cables(B, R) {
  for (const cb of HARP_CABLES) {
    const w = WINCHES.find((x) => x.id === cb.winch);
    const top = new THREE.Vector3(cb.x - HARP_ORIGIN.x, CHORD_LO - HARP_ORIGIN.y, cb.z - HARP_ORIGIN.z);
    const foot = new THREE.Vector3(cb.x - HARP_ORIGIN.x, w.y + 1.2 - HARP_ORIGIN.y, cb.z - HARP_ORIGIN.z);
    const L = top.y - foot.y, n = Math.max(4, Math.round(L / 1.0));
    // the wire rope (its lay is drawn in the shader from the normal's angle and the height)
    for (let k = 0; k < n; k++) rod(B, KIND.cable, foot.clone().lerp(top, k / n), foot.clone().lerp(top, (k + 1) / n), 0.09, 0.09, { surf: 'bronze', tone: PAL.bronze, wear: 0.3, sides: 8 });
    // the clamp under the beam and the fairlead over the drum
    rod(B, KIND.bronze, top.clone().add(new THREE.Vector3(0, -0.5, 0)), top.clone().add(new THREE.Vector3(0, 0.05, 0)), 0.17, 0.2, { ...BRD, sides: 8 });
    rod(B, KIND.bronze, foot.clone().add(new THREE.Vector3(0, 0.25, 0)), foot.clone().add(new THREE.Vector3(0, 0.45, 0)), 0.15, 0.13, { ...BRD, sides: 8 });
    // a white enamel collar every 4 m, a black band round its middle
    for (let y = foot.y + 3; y < top.y - 1.5; y += 4) {
      const p = new THREE.Vector3(foot.x, y, foot.z);
      rod(B, KIND.enamel, p.clone().add(new THREE.Vector3(0, -0.16, 0)), p.clone().add(new THREE.Vector3(0, 0.16, 0)), 0.135, 0.135, { surf: 'glaze', tone: PAL.enamel, wear: 0.1, sides: 10 });
      rod(B, KIND.ink, p.clone().add(new THREE.Vector3(0, -0.035, 0)), p.clone().add(new THREE.Vector3(0, 0.035, 0)), 0.14, 0.14, { surf: 'glaze', tone: PAL.ink, wear: 0, sides: 10 });
    }
  }
  // the stays: from each mast top out along the span and across it, to a stone anchor in the slope
  const anchors = [];
  for (const [along, dir] of [[0, -1], [SPAN, 1]]) {
    for (const [da, dc] of [[dir * 17, -7], [dir * 17, 7], [dir * 2, -15], [dir * 2, 15]]) {
      const a = along + da, c = dc;
      const wx = HARP_ORIGIN.x + U.x * a + W.x * c, wz = HARP_ORIGIN.z + U.z * a + W.z * c;
      const gy = heightAt(wx, wz);
      const foot = P(a, gy + 0.35, c), top = P(along, CHORD_HI - 0.3, Math.sign(dc) * HALF_TOP);
      rod(B, KIND.cable, top, foot, 0.035, 0.035, { surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3, sides: 5 });
      anchors.push({ at: foot, gy });
    }
  }
  return anchors;
}

function stayAnchors(B, anchors) {
  for (const [i, s] of anchors.entries()) {
    const g = stoneGeo(0.9, 1.6, 0.9, 200 + i, { pillow: 0.02, chamfer: 0.06, jag: 0.05, worn: false });
    B.put(KIND.stone, g, { matrix: M(s.at.x, s.at.y - 0.85, s.at.z, i), surf: 'bisque', tone: PAL.basalt[i % PAL.basalt.length], wear: 0.6, colorFn: stoneShade(i + 900, 0.95) });
    g.dispose();
    const eye = new THREE.TorusGeometry(0.09, 0.025, 4, 10);
    B.put(KIND.bronze, eye, { matrix: M(s.at.x, s.at.y + 0.02, s.at.z, i), ...BRD });
    eye.dispose();
  }
}

/* ------------------------------------------------------------------ the Harp */
export function buildHarp() {
  const R = rng(9203);
  const frame = new KitBucket('harp-frame');
  const lines = new KitBucket('harp-cables');
  mast(frame, 0, HARP_FRAME.west.y, R);
  mast(frame, SPAN, HARP_FRAME.east.y, R);
  beam(frame);
  for (const w of WINCHES) winch(frame, w, R);
  const anchors = cables(lines, R);
  stayAnchors(frame, anchors);
  // heights over the origin's ground are carried in v (the shader's damp at the foot reads them only for stone)
  for (const B of [frame, lines]) if (B.labels.length !== B.pos.length / 3) throw new Error(`${B.name}: kind bytes do not match vertices`);
  return { frame, lines };
}

export async function build({ out = ROOT } = {}) {
  const { frame, lines } = buildHarp();
  const file = path.join(out, OUTPUTS[0]);
  const res = await writeGLB([{ bucket: frame, material: { name: 'CAL.mistfold-kit' } }, { bucket: lines, material: { name: 'CAL.mistfold-kit' } }], {
    file,
    provenance: { recipe: RECIPE, sources: [], licence: 'project-original' },
    extras: { r5Mistfold: { piece: 'harp', origin: HARP_ORIGIN, span: SPAN, beamY: HARP_FRAME.beamY, chord: [CHORD_LO, CHORD_HI], kinds: KIND, budget: HARP_BUDGET,
      triangles: { frame: frame.triangles, cables: lines.triangles } } },
  });
  return { file, frameTris: frame.triangles, cableTris: lines.triangles, ...res };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await build({ out: i > 0 ? path.resolve(process.argv[i + 1]) : ROOT });
  console.log(`harp: ${r.tris} triangles (frame ${r.frameTris}, cables ${r.cableTris}), ${r.meshes} meshes, ${r.materials} material(s), ${(r.bytes / 1e6).toFixed(3)} MB -> ${path.relative(ROOT, r.file)}`);
}
