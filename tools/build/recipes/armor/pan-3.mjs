/**
 * CALIMA — recipe: rung 3, RECKONER · Brine-Cured (BIBLE §8.4 the armour ladder: "cowl, slung survey satchel, celadon
 * shoulder scutes, bronze-banded shin guards, tabard with a pale lower panel"; M3 area G1). The reward of "The Wrong Tide".
 *
 * "Each rung is cut to be fitted over the one below it" (BIBLE §8.4): as rung 2 (pan-2.mjs), this file holds ONLY the
 * rung's own pieces, built over the Starter as the Starter ships, and src/hero/outfit.js binds the Starter's set first and
 * these over it (`r5Outfit.over`). All on the Starter's painted sheet (`sharedAtlas`: no texture of its own). It replaces
 * the W1 cut of this file (a whole set of its own against an older body), whose shoulder tiles it keeps.
 *
 *   jerkin    the Scout's vest, brine-cured: the same cut (pan-2.mjs vestInto) in leather, bound in violet
 *   cowl      a deep violet cowl over the scarf: a mantle lying on the shoulders to the collarbones, its edge bound, and the
 *             hood thrown back, one fat roll round the back and the sides of the neck (never over the wrap or its tail)
 *   scutes    celadon shoulder scutes off a Gauge's floats, three lapped tiles a side, rigid on the clavicle (never the
 *             upper arm: a raised bow arm shrugs under them), each rimmed in bronze
 *   satchel   the survey satchel slung on the back of her LEFT thigh, on a strap from her right shoulder to the belt and
 *             a hanger from the belt, bound round the leg; a flap, two bronze keepers, a rolled sheet under the flap.
 *             Rigid on the thigh (see SATCHEL)
 *   tabard    a front tabard from the belt to above mid-thigh over the Starter's two front panels, violet above and pale linen
 *             below: stiffened cloth slit up its middle, each half riding its thigh (nothing of it is on the cloth solver)
 *   greaves   shin guards in cured leather with three bronze bands, flared at the knee; rigid on the calves
 *
 * Her outline (the rung-2 measure, tools/gates/systems/rung3-outline.mjs): the hat is gone, the shoulders are square and
 * even, the neck is thick, the left hip has a bag, the front has a straight hanging panel and the shins stand out.
 * Budgets: the file <= 0.15 MB (A-armory-budget); with the Starter under it <= 60 k triangles, <= 6 draws.
 */
import path from 'node:path';
import { panBase, panLayout, PAN_FIT } from '../outfit-pan-1.mjs';
import { vestInto } from './pan-2.mjs';
import { outfitDoc, writeOutfit } from './lib/output.mjs';
import { drapeInto, rigid, strapAlong, limbStrap, boxInto, TAU } from './lib/garment.mjs';
import { Field, emptyPart, mix, sstep, V, recomputeNormals } from './lib/part.mjs';
import { romFit } from './lib/romfit.mjs';
import { bakeVertexAO } from './lib/vertexao.mjs';
import { rimTubes, faceOut, backFaces } from './lib/rung1.mjs';
import { softSheet, tubeInto } from './lib/smock.mjs';
import { ROOT } from '../lib/human/face.mjs';

export const LANE = 'armory';
export const OUTPUTS = ['public/models/armory/armor-pan-3.glb'];
const RECIPE = 'tools/build/recipes/armor/pan-3.mjs';

/** The scutes, inner to outer (m, bind): x0/x1 the tile's inner and outer |x|, r its arc radius, arc its half angle. */
export const SCUTES = [
  { x0: 0.118, x1: 0.188, r0: 0.08, r1: 0.1, arc: 1.06, drop: 0.008, y: 1.529, z: -0.032 },
  { x0: 0.156, x1: 0.23, r0: 0.094, r1: 0.114, arc: 1.12, drop: 0.028, y: 1.5, z: -0.034 },
  { x0: 0.204, x1: 0.256, r0: 0.096, r1: 0.114, arc: 1.06, drop: 0.056, y: 1.483, z: -0.038 },
];
/**
 * The satchel: its middle (m, bind, her left is +x), half width along her side, half height, thickness, its outward face.
 * It hangs low on the OUTSIDE of her left thigh, its middle at the knee, on a hanger from the belt: rigid on the thigh. The
 * place comes from a search round both thighs, the hips and the back over every clip of rung3-row.mjs (hands, forearms and
 * the stowed kit): at the hip and beside mid-thigh her left hand passes through any bag in a run, a crouch or a roll, and
 * behind the thigh (the cut before this one) only a 9 x 11 cm bag fits, which no lens saw past the back panel.
 * (M3 wave 6) A survey satchel's size: 14 x 21 x 6 cm (it was 12 x 15 x 4.4). It grows back and down only: its front edge
 * and its top stay where they were, because a rolling forearm passes 1 cm in front of it and a climbing one over the pad
 * behind the knee. At 1a19c6c the page read rung 3 against rung 1 at 0.041 and 0.049 in the three-quarter view (front
 * left, the bag's side) in two films, bar 0.045; the bag was the only piece of rung 3 that lens saw clear of her legs.
 * `pad`: the rest between her knee and the bag, from the knee's axis (it moved out 12 mm with the bag).
 */
export const SATCHEL = { c: [0.272, 0.437, -0.113], hw: 0.072, hh: 0.105, d: 0.06, out: [0.945, 0.06, -0.32], pad: 0.128 };
/** The thrown-back hood's roll: its half thickness out from the neck (`a`) and half height (`b`) at the sides, more of each
 *  behind (`aBack`, `bBack`), and how far its back rides up (`lift`; below 0 it sags onto the shoulder blades).
 *  (M3 wave 6) A deep hood fallen back. It grows out and DOWN behind (it was a = 0.041, aBack 0.018, b 0.054, bBack 0.024,
 *  lift +0.012). At b5ad7cd two films read rung 3 against rung 1 in the three-quarter view at 0.056 and 0.040. In Node that
 *  view dips to 0.038 between 55 and 65 deg, where the bag hides in front of her leg; a bigger hood shows above her
 *  outline from every side. Grown UP instead, it went 1.6 cm into the skull's 0.105 m sphere at idle. Grown down, it is
 *  3.0 cm clear at idle (was 2.4) and clearer in every clip of rung3-row.mjs. */
export const HOOD = { a: 0.048, aBack: 0.062, b: 0.058, bBack: 0.05, lift: -0.058 };
/** The tabard: half width at the belt and the hem, top, the pale panel's line, hem, its stand-off from the panels under it;
 *  `ride` its share of the thigh at the top, `full` where it is all the thigh's. */
export const TABARD = { halfTop: 0.078, halfHem: 0.15, yTop: 1.04, yPale: 0.76, yHem: 0.585, off: 0.015, rows: 18, cols: 6, ride: 0.6, full: 0.78, most: 0.9 };

/** One half of a two-sided sheet, its own vertices only (a rim's skin is read from the sheet's nearest points: the other side's
 *  are 6 mm off across the tabard's slit, and a rim skinned to both thighs opened 16 times in a crouch). */
function half(part, keep) {
  const o = emptyPart(part.slot, { trim: true }), map = new Map();
  for (let t = 0; t < part.idx.length; t += 3) {
    const tri = [part.idx[t], part.idx[t + 1], part.idx[t + 2]];
    if (!tri.every(keep)) continue;
    for (const i of tri) {
      if (!map.has(i)) {
        map.set(i, o.pos.length / 3);
        o.pos.push(...part.pos.slice(i * 3, i * 3 + 3)); o.nrm.push(...part.nrm.slice(i * 3, i * 3 + 3)); o.uv.push(...part.uv.slice(i * 2, i * 2 + 2));
        o.jnt.push(...part.jnt.slice(i * 4, i * 4 + 4)); o.wgt.push(...part.wgt.slice(i * 4, i * 4 + 4));
      }
      o.idx.push(map.get(i));
    }
  }
  return o;
}

/* ------------------------------------------------------------------ the cowl */

/** The mantle: a ring of cloth from round the scarf's foot down over the collarbones; and the thrown-back hood's roll. */
function cowlInto(cowl, roll, surf, J, trim) {
  const C = 44, cz = -0.035;
  const jN = J('neck_01'), jS = J('spine_03'), jL = J('clavicle_l'), jR = J('clavicle_r');
  const inner = [], outer = [];
  for (let c = 0; c <= C; c++) {
    const th = -Math.PI / 2 + TAU * (c % C) / C, s = Math.sin(th), k = Math.cos(th), f = Math.max(0, s), b = Math.max(0, -s);
    inner.push([k * 0.083, 1.505 - 0.026 * f, cz + s * (0.083 + 0.006 * f)]);
    // the lower edge: out to the point of the shoulder at the sides, a deep point on the breastbone, a shallow one behind
    // (over the shoulder blades it stops above the case's mouth and the stowed bow: y 1.44)
    const rx = 0.17, rz = 0.135 + 0.035 * f ** 3;
    const wob = 0.007 * Math.sin(th * 5 + 0.6) + 0.004 * Math.sin(th * 9 + 2.0);
    outer.push([k * rx, 1.452 - 0.098 * f ** 2.2 - 0.012 * b ** 2 + wob, cz + s * rz]);
  }
  const wv = trim.rect('wrapV');
  const skin = (p) => {
    const wn = 0.35 * sstep(1.48, 1.52, p[1]), cl = (1 - wn) * 0.75 * sstep(0.05, 0.15, Math.abs(p[0]));
    return { j: [jN, jS, p[0] >= 0 ? jL : jR, 0], w: [wn, 1 - wn - cl, cl, 0] };
  };
  drapeInto(cowl, surf, inner, outer, {
    rows: 9, margin: 0.01, marginAt: (t, u) => 0.0125 + 0.008 * Math.abs(Math.sin(t * Math.PI * 2.6 + 1.4 * Math.sin(u * TAU * 2))) * sstep(0.02, 0.3, t) * (1 - 0.6 * t),
    uvOf: (t, u) => [wv[0] + wv[2] * Math.abs(((u * 10) % 2) - 1), wv[1] + wv[3] * t],
    skinOf: skin,
  });
  // (the drape reads every ridge of what it lies on: three passes of the sheet's own smoothing, then out over the surface again)
  {
    const R = 9, cc = C + 1, at = (r, c) => (r * cc + ((c % C) + C) % C) * 3;
    for (let pass = 0; pass < 5; pass++) {
      const o = cowl.pos.slice();
      for (let r = 1; r < R; r++) for (let c = 0; c <= C; c++) for (let k = 0; k < 3; k++)
        cowl.pos[(r * cc + c) * 3 + k] = 0.4 * o[at(r, c) + k] + 0.15 * (o[at(r - 1, c) + k] + o[at(r + 1, c) + k] + o[at(r, c - 1) + k] + o[at(r, c + 1) + k]);
    }
    for (let i = cc; i < cowl.pos.length / 3; i++) {
      const p = cowl.pos.slice(i * 3, i * 3 + 3), near = surf.nearest(...p, 1)[0];
      const h = (p[0] - near.p.x) * near.p.nx + (p[1] - near.p.y) * near.p.ny + (p[2] - near.p.z) * near.p.nz;
      if (h < 0.012) { const q = V.add(p, V.mul([near.p.nx, near.p.ny, near.p.nz], 0.012 - h)); cowl.pos[i * 3] = q[0]; cowl.pos[i * 3 + 1] = q[1]; cowl.pos[i * 3 + 2] = q[2]; }
    }
    // broad folds, hanging: outward only
    for (let r = 1; r <= R; r++) for (let c = 0; c <= C; c++) {
      const i = (r * cc + c) * 3, th = -Math.PI / 2 + TAU * c / C, t = r / R;
      const f = 0.007 * Math.max(0, Math.sin(t * Math.PI * 2.3 + 1.1 * Math.sin(th * 2 + 0.5))) * (1 - 0.5 * t);
      cowl.pos[i] += Math.cos(th) * f; cowl.pos[i + 1] += 0.4 * f; cowl.pos[i + 2] += Math.sin(th) * f;
    }
    for (let k = 0; k < 3; k++) for (let r = 0; r <= R; r++) cowl.pos[(r * cc + C) * 3 + k] = cowl.pos[r * cc * 3 + k];
  }
  recomputeNormals(cowl);
  // (wound outward: away from the neck's axis or up)
  for (let t = 0; t < cowl.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const i = cowl.idx[t + q] * 3; return [cowl.pos[i], cowl.pos[i + 1], cowl.pos[i + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (V.dot(n, V.sub(g, [g[0] * 0.2, 1.4, cz])) < 0) { const q = cowl.idx[t + 1]; cowl.idx[t + 1] = cowl.idx[t + 2]; cowl.idx[t + 2] = q; }
  }
  recomputeNormals(cowl);
  // the hood, thrown back: a fat lumpy roll from over one collarbone round the nape to the other (bearing -PI/2 is behind)
  const N = 34, SD = 12, base = roll.pos.length / 3;
  for (let n = 0; n <= N; n++) {
    const u = n / N, th = -Math.PI / 2 + (u - 0.5) * 2 * 2.05, s = Math.sin(th), k = Math.cos(th);
    const back = Math.max(0, -s), end = sstep(0, 0.16, u) * sstep(1, 0.84, u);
    const a = mix(0.006, HOOD.a + HOOD.aBack * back, end) * (1 + 0.16 * Math.sin(th * 4 + 0.9)), b2 = mix(0.008, HOOD.b + HOOD.bBack * back, end) * (1 + 0.12 * Math.sin(th * 3 + 2.1));
    const y = 1.506 - 0.022 * Math.max(0, s) + HOOD.lift * back;
    const rN = (surf.radial(y, th, 0, cz, 0.02, 0.2, (q) => Math.abs(q.x) < 0.13) || 0.09);
    const rc = Math.min(rN, 0.096 + 0.04 * back) + a * 0.55;
    for (let m = 0; m <= SD; m++) {
      const ph = TAU * (m % SD) / SD, cr = 1 + 0.1 * Math.sin(ph * 3 + th * 5);
      const rr = rc + Math.cos(ph) * a * cr + 0.004 * Math.sin(th * 9 + ph * 2) * end, p = [k * rr, y + Math.sin(ph) * b2 * cr, cz + s * rr];
      roll.pos.push(...p); roll.nrm.push(k * Math.cos(ph), Math.sin(ph), s * Math.cos(ph));
      roll.uv.push(wv[0] + wv[2] * Math.abs(((u * 8) % 2) - 1), wv[1] + wv[3] * (m / SD));
      const sk = skin(p); roll.jnt.push(...sk.j); roll.wgt.push(...sk.w);
    }
  }
  const cc = SD + 1;
  for (let n = 0; n < N; n++) for (let m = 0; m < SD; m++) {
    const a = base + n * cc + m, b = a + 1, d = a + cc, e = d + 1;
    roll.idx.push(a, d, b, b, d, e);
  }
  recomputeNormals(roll);
  // (the winding is checked against the roll's own outward normals: flipped whole if it faces in)
  let dot = 0;
  for (let t = 0; t < roll.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => { const i = roll.idx[t + q] * 3; return [roll.pos[i], roll.pos[i + 1], roll.pos[i + 2]]; });
    const nn = V.cross(V.sub(b, a), V.sub(c, a)), g = V.mul(V.add(V.add(a, b), c), 1 / 3), ax = Math.atan2(g[2] - cz, g[0]);
    const ctr = [Math.cos(ax) * 0.13, 1.498, cz + Math.sin(ax) * 0.13];
    dot += Math.sign(V.dot(nn, V.sub(g, ctr)));
  }
  if (dot < 0) { for (let t = 0; t < roll.idx.length; t += 3) { const q = roll.idx[t + 1]; roll.idx[t + 1] = roll.idx[t + 2]; roll.idx[t + 2] = q; } recomputeNormals(roll); }
}

/* ------------------------------------------------------------------ the scutes */

function scutesInto(scutes, J, trim) {
  const rc = trim.rect('celadon');
  for (const side of [1, -1]) {
    const jc = J(side > 0 ? 'clavicle_l' : 'clavicle_r');
    SCUTES.forEach((T, i) => {
      // a tile is a smooth curved plate of its own (it is glazed ware, never draped cloth): arcs round the shoulder's top,
      // front to back, from its inner edge out and down to its lower one, bellied by `belly`; its corners rounded
      const COLS = 10, ROWS = 5, base = scutes.pos.length / 3;
      for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
        const t = r / ROWS, u = 2 * c / COLS - 1, round = 1 - 0.34 * Math.abs(u) ** 3.2;
        // (the front reach is two thirds of the back's: a lance thrust brings the deltoid's front up there; the outer
        //  tile's back reach short too: the heavy's swing clears the stowed bow)
        const ang = T.arc * u * (u > 0 ? (i === 2 ? 0.44 : 0.6) : i === 2 ? 0.74 : 0.95);
        const tt = t * round, rad = mix(T.r0, T.r1, tt);
        const x = side * (mix(T.x0, T.x1, tt) + 0.0);
        const y = T.y - rad * (1 - Math.cos(ang)) - T.drop * tt ** 1.6 + 0.008 * Math.sin(Math.PI * t);
        scutes.pos.push(x, y, T.z + rad * Math.sin(ang)); scutes.nrm.push(0, 1, 0);
        scutes.uv.push(rc[0] + rc[2] * (c / COLS), rc[1] + rc[3] * t);
        scutes.jnt.push(jc, 0, 0, 0); scutes.wgt.push(1, 0, 0, 0);
      }
      const cc = COLS + 1;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const a = base + r * cc + c, b = a + 1, d = a + cc, e = d + 1;
        if (side > 0) scutes.idx.push(a, b, d, b, e, d); else scutes.idx.push(a, d, b, b, d, e);
      }
    });
  }
  recomputeNormals(scutes);
  // up and out, whatever the winding came to
  for (let t = 0; t < scutes.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const i = scutes.idx[t + q] * 3; return [scutes.pos[i], scutes.pos[i + 1], scutes.pos[i + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (V.dot(n, V.sub(g, [Math.sign(g[0]) * 0.13, 1.36, -0.03])) < 0) { const q = scutes.idx[t + 1]; scutes.idx[t + 1] = scutes.idx[t + 2]; scutes.idx[t + 2] = q; }
  }
  recomputeNormals(scutes);
}

/* ------------------------------------------------------------------ the satchel */

function satchelInto(bag, flap, metal, strap, surf, legF, allF, J, trim) {
  const jB = J('pelvis'), jP = J('thigh_l'), S = SATCHEL;   // (jP: the bag's own joint)
  const leather = trim.rect('pouch'), strapR = trim.rect('strapB'), bronze = trim.rect('bronze'), brass = trim.rect('brass'), lin = trim.rect('linen');
  const Z = V.norm(S.out), Yw = [0, 1, 0];
  const X = V.norm(V.cross(Yw, Z)), Y = V.norm(V.cross(Z, X));
  const at = (a, b, c) => V.add(S.c, V.add(V.add(V.mul(X, a), V.mul(Y, b)), V.mul(Z, c)));
  // the body: a box with a soft belly (front and back sheets and a gusset round them)
  const rim = [], RN = 20;
  for (let k = 0; k < RN; k++) {
    const a = (k / RN) * TAU, u = Math.cos(a), v = Math.sin(a), m = Math.max(Math.abs(u), Math.abs(v)) ** 0.72;
    rim.push([(u / m) * S.hw * 0.98, (v / m) * S.hh * 0.98]);
  }
  for (const [sgn, belly] of [[1, 0.012], [-1, 0.0]]) {
    const b0 = bag.pos.length / 3;
    const n0 = V.mul(Z, sgn);
    bag.pos.push(...at(0, 0, sgn * S.d / 2 + sgn * belly)); bag.nrm.push(...n0); bag.uv.push(leather[0] + leather[2] / 2, leather[1] + leather[3] / 2); bag.jnt.push(jP, 0, 0, 0); bag.wgt.push(1, 0, 0, 0);
    for (const f of [0.55, 1]) for (let k = 0; k < RN; k++) {
      const [u, v] = rim[k];
      bag.pos.push(...at(u * f, v * f, sgn * (S.d / 2 + belly * (1 - f * f)))); bag.nrm.push(...n0);
      bag.uv.push(leather[0] + leather[2] * (0.5 + 0.48 * u * f / S.hw), leather[1] + leather[3] * (0.5 - 0.48 * v * f / S.hh));
      bag.jnt.push(jP, 0, 0, 0); bag.wgt.push(1, 0, 0, 0);
    }
    for (let k = 0; k < RN; k++) {
      const k2 = (k + 1) % RN, A = b0 + 1 + k, B = b0 + 1 + k2, C = b0 + 1 + RN + k, D = b0 + 1 + RN + k2;
      const tri = [[b0, A, B], [A, C, B], [B, C, D]];
      for (const [a, b, c] of tri) bag.idx.push(...(sgn > 0 ? [a, b, c] : [a, c, b]));
    }
  }
  {
    const b0 = bag.pos.length / 3;
    for (let k = 0; k <= RN; k++) for (const s of [1, -1]) {
      const [u, v] = rim[k % RN];
      bag.pos.push(...at(u * 1.015, v * 1.015, s * S.d / 2)); bag.nrm.push(...V.norm(V.add(V.mul(X, u), V.mul(Y, v))));
      bag.uv.push(leather[0] + leather[2] * Math.abs(((k / RN) * 4) % 2 - 1), leather[1] + leather[3] * (s > 0 ? 0.1 : 0.4));
      bag.jnt.push(jP, 0, 0, 0); bag.wgt.push(1, 0, 0, 0);
    }
    for (let k = 0; k < RN; k++) { const a = b0 + k * 2, b = a + 1, c = a + 2, d = a + 3; bag.idx.push(a, b, c, b, d, c); }
  }
  // the gusset's winding: out from the bag's middle
  for (let t = 0; t < bag.idx.length; t += 3) {
    const P = [0, 1, 2].map((q) => { const i = bag.idx[t + q] * 3; return [bag.pos[i], bag.pos[i + 1], bag.pos[i + 2]]; });
    const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
    if (V.dot(n, V.sub(g, S.c)) < 0) { const q = bag.idx[t + 1]; bag.idx[t + 1] = bag.idx[t + 2]; bag.idx[t + 2] = q; }
  }
  recomputeNormals(bag);
  // the rolled sheet under the flap (the survey: pale linen, its two ends showing)
  tubeInto(flap, [at(-S.hw * 1.12, S.hh * 0.8, 0.004), at(S.hw * 1.12, S.hh * 0.8, 0.004)], 0.017, { sides: 8, rect: lin, joint: jP });
  // the flap: over the top and two thirds down the front, its corners rounded
  const fZ = V.norm(V.add(Z, V.mul(Y, 0.1)));
  softSheet(flap, at(0, S.hh * 0.3, S.d / 2 + 0.02), [X, V.norm(V.cross(fZ, X)), fZ], { hw: S.hw * 1.05, hh: S.hh * 0.68, belly: 0.008, nu: 6, nv: 5, rect: leather, joint: jP, round: 0.2, bottomRound: 0.75 });
  softSheet(flap, at(0, S.hh * 0.98, 0.002), [X, Z, Y], { hw: S.hw * 1.03, hh: S.d * 0.62, belly: 0.005, nu: 5, nv: 2, rect: leather, joint: jP, round: 0.2 });
  recomputeNormals(flap);
  // two keeper straps with bronze plates, and a brass toggle on each
  for (const s of [-1, 1]) {
    boxInto(strap, at(s * S.hw * 0.52, -S.hh * 0.16, S.d / 2 + 0.0185), [0.0085, S.hh * 0.5, 0.004], [X, Y, Z], strapR, jP);
    boxInto(metal, at(s * S.hw * 0.52, -S.hh * 0.42, S.d / 2 + 0.024), [0.0115, 0.014, 0.0022], [X, Y, Z], [bronze[0], bronze[1] + bronze[3] * 0.55, bronze[2], bronze[3] * 0.4], jP);
    tubeInto(metal, [at(s * S.hw * 0.52 - 0.011, -S.hh * 0.42, S.d / 2 + 0.028), at(s * S.hw * 0.52 + 0.011, -S.hh * 0.42, S.d / 2 + 0.028)], 0.003, { sides: 6, rect: brass, joint: jP });
  }
  // the strap: over her RIGHT shoulder, front and back, down to the belt on her left
  const front = [[-0.118, 1.478, -0.02], [-0.118, 1.42, 0.05], [-0.108, 1.33, 0.11], [-0.04, 1.215, 0.14], [0.05, 1.115, 0.13], [0.15, 1.075, 0.07], [0.19, 1.06, 0.0]];
  const back = [[-0.118, 1.478, -0.02], [-0.112, 1.43, -0.1], [-0.08, 1.335, -0.13], [0.0, 1.215, -0.125], [0.1, 1.12, -0.125], [0.165, 1.075, -0.1], [0.19, 1.06, -0.04]];
  const skinS = (q) => {
    const k = sstep(1.1, 1.02, q[1]);
    const sk = surf.skin(q[0], q[1], q[2], 4);
    if (k <= 0) return sk;
    if (k >= 1) return { j: [jB, 0, 0, 0], w: [1, 0, 0, 0] };
    const acc = new Map(sk.j.map((j, m) => [j, sk.w[m] * (1 - k)]));
    acc.set(jB, (acc.get(jB) || 0) + k);
    const top = [...acc.entries()].filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((u, e) => u + e[1], 0);
    const j = [0, 0, 0, 0], w = [0, 0, 0, 0]; top.forEach((e, m) => { j[m] = e[0]; w[m] = e[1] / sum; });
    return { j, w };
  };
  for (const ctl of [front, back]) strapAlong(strap, surf, surf, ctl, { width: 0.03, margin: 0.012, segs: 30, cols: 2, rect: strapR, tile: 0.2, rigid: skinS });
  // the hanger from the belt down her thigh to the bag, and two straps round the leg that hold it
  strapAlong(strap, legF, legF, [[0.19, 1.05, -0.04], [0.21, 0.95, -0.05], [0.215, 0.8, -0.06], [0.21, 0.66, -0.075], at(0, S.hh * 0.9, -S.d * 0.3)], { width: 0.026, margin: 0.008, segs: 22, cols: 2, rect: strapR, tile: 0.2 });
  for (const y of [0.6, 0.56]) limbStrap(strap, legF, legF, { cx: 0.111, cz: -0.05, y, h: 0.02, off: 0.005, cols: 22, rect: strapR, keep: (q) => q.x > 0.005 });
  // the pad it rests on, between the side of her knee and the bag's back (a tongue from the leg straps met her hand in a climb)
  {
    const th = 114 * Math.PI / 180, o = [Math.sin(th), 0, Math.cos(th)], x = [o[2], 0, -o[0]];
    boxInto(strap, [0.111 + o[0] * S.pad, 0.46, -0.05 + o[2] * S.pad], [0.027, 0.028, 0.028], [x, [0, 1, 0], o], leather, jP);
  }
  recomputeNormals(strap);
  faceOut(strap, allF);
  return { X, Y, Z };
}

/* ------------------------------------------------------------------ the tabard */

/**
 * The front tabard: a short board of brine-stiffened cloth from the belt to above mid-thigh, its lower third pale linen, lying
 * over the tops of the Starter's two front panels, which hang on below it; slit up its middle, each half skinned to the
 * pelvis at the belt and more and more to its own thigh down to the hem (`ride`), so a raised knee lifts it. (Two cuts went before it. On the front panels' cloth chains its edges opened 2.7-5.3
 * times and its hem moved 0.25 m/s at rest, because those bones carry no sheet between them. Slit into two long tails riding
 * the thighs it clipped her in the crouch by 3 cm and stood off the front leg like a plank.)
 */
function tabardInto(violet, pale, surf, J, trim) {
  const T = TABARD, jP = J('pelvis'), jL = J('thigh_l'), jR = J('thigh_r');
  const sash = trim.rect('sash'), lin = trim.rect('linen');
  const rowPale = Math.round((T.yTop - T.yPale) / (T.yTop - T.yHem) * T.rows);
  const rAt = [];
  for (let r = 0; r <= T.rows; r++) {
    const y = mix(T.yTop, T.yHem, r / T.rows);
    let m = 0;
    for (let c = 0; c <= 8; c++) { const x = mix(-T.halfHem, T.halfHem, c / 8); for (const n of surf.nearest(x, y, 0.15, 6)) if (Math.abs(n.p.y - y) < 0.04 && n.p.z > 0) m = Math.max(m, n.p.z); }
    rAt.push(m || 0.13);
  }
  for (let r = 1; r <= T.rows; r++) rAt[r] = Math.max(rAt[r], rAt[r - 1] - 0.003);
  const pt = (r, c) => {
    // (two halves: the columns either side of the middle one are its own edges, 5 mm apart)
    const t = r / T.rows, h = c <= T.cols ? 1 : -1, k = (c <= T.cols ? c : c - T.cols - 1) / T.cols, w = mix(T.halfTop, T.halfHem, t), u = h * k;
    const y = mix(T.yTop, T.yHem, t) - (r === T.rows ? 0.03 * (1 - u * u) : 0);
    if (k === 0) { const z0 = rAt[r] + T.off + 0.005 * sstep(0.05, 0.6, t); return [h * 0.0025, y, z0]; }
    const z = rAt[r] + T.off + 0.005 * Math.cos(u * Math.PI * 1.5) * sstep(0.05, 0.6, t) - 0.034 * (u * w / 0.108) ** 2;
    return [u * w, y, z];
  };
  const skinAt = (p) => { const k = mix(T.ride, T.most, Math.min(1, Math.max(0, (T.yTop - p[1]) / (T.yTop - T.full)))), l = p[0] > 0 ? 1 : 0; return { j: [jP, jL, jR, 0], w: [1 - k, k * l, k * (1 - l), 0] }; };
  for (const [part, r0, r1] of [[violet, 0, rowPale], [pale, rowPale, T.rows]]) {
    const base = part.pos.length / 3;
    const C2 = 2 * T.cols + 1;
    for (let r = r0; r <= r1; r++) for (let c = 0; c <= C2; c++) {
      const p = pt(r, c), u = c / C2, t = (r - r0) / (r1 - r0);
      part.pos.push(...p); part.nrm.push(0, 0, 1);
      if (part === violet) part.uv.push(sash[0] + sash[2] * (0.1 + 0.8 * t), sash[1] + sash[3] * Math.min(1, Math.max(0, 0.5 + p[0] / (2.1 * T.halfHem))));
      else part.uv.push(lin[0] + lin[2] * Math.abs(((u * 1.4) % 2) - 1), lin[1] + lin[3] * t);
      const sk = skinAt(p); part.jnt.push(...sk.j); part.wgt.push(...sk.w);
    }
    const cc = C2 + 1;
    for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < C2; c++) {
      if (c === T.cols) continue;                       // the slit
      const a = base + r * cc + c, b = a + 1, d = a + cc, e = d + 1;
      if (c < T.cols) part.idx.push(a, d, b, b, d, e); else part.idx.push(a, b, d, b, e, d);
    }
    recomputeNormals(part);
  }
}

/* ------------------------------------------------------------------ the greaves */

function greavesInto(guards, bands, boots, J, trim) {
  const leather = trim.rect('pouch'), br = trim.rect('bronze'), rb = [br[0], br[1] + br[3] * 0.1, br[2], br[3] * 0.8];
  for (const side of [1, -1]) {
    const cx = side * 0.111, cz = -0.05, jc = J(side > 0 ? 'calf_l' : 'calf_r');
    const COLS = 12, ROWS = 9, half = 1.3, y0 = 0.465, y1 = 0.15;
    const keep = (q) => Math.sign(q.x) === side;
    // the leg's own radius under the plate (boots, straps and knee pad), the largest over a band each way, then smoothed:
    // a stiff plate bridges what it lies on
    const RR = [];
    for (let r = 0; r <= ROWS; r++) {
      const row = [], y = mix(y0, y1, r / ROWS);
      for (let c = 0; c <= COLS; c++) row.push(Math.min(0.092, boots.radial(Math.min(y, 0.45), Math.PI / 2 - half + 2 * half * (c / COLS), cx, cz, 0.03, 0.3, keep) || 0.07));
      RR.push(row);
    }
    for (let p = 0; p < 4; p++) {
      const o = RR.map((row) => row.slice());
      for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
        const at = (i, j) => o[Math.min(ROWS, Math.max(0, i))][Math.min(COLS, Math.max(0, j))];
        RR[r][c] = Math.max(o[r][c], 0) * 0.4 + 0.15 * (at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1));
      }
    }
    const rAt = (t, u) => {
      const a = t * ROWS, b = u * COLS, i = Math.min(ROWS - 1, Math.floor(a)), j = Math.min(COLS - 1, Math.floor(b)), f = a - i, g = b - j;
      return mix(mix(RR[i][j], RR[i][j + 1], g), mix(RR[i + 1][j], RR[i + 1][j + 1], g), f);
    };
    // (flared: proud of the knee, its outer edge standing off the calf, its inner one close to it: the other leg passes there)
    const off = (t) => (mix(0.03, 0.03, t) + 0.013 * Math.sin(Math.PI * Math.min(1, t * 1.08))) + 0.005 * sstep(0.85, 1, t);
    const wing = (t, k) => (Math.sign(Math.cos(Math.PI / 2 + k)) === side ? mix(-0.004, 0.022, sstep(0.05, 0.5, t)) : 0.004) * Math.abs(k) ** 2;
    const sheet = (part, rect, ts, hw, lift) => {
      const base = part.pos.length / 3;
      for (let r = 0; r < ts.length; r++) for (let c = 0; c <= COLS; c++) {
        const u = c / COLS, k = 2 * u - 1, th = Math.PI / 2 - k * hw * -1;
        // the plate's two ends: the top rises to a point over the kneecap, the foot comes to one over the instep
        const t = ts[r], edge = part === guards ? (r === 0 ? 0.022 * (1 - k * k) - 0.02 * k * k : r === ts.length - 1 ? -0.02 * (1 - k * k) + 0.012 * k * k : 0) : 0;
        const rr = rAt(t, Math.min(1, Math.max(0, 0.5 + k * hw / (2 * half)))) + off(t) + lift(r, ts.length) + wing(t, k);
        part.pos.push(cx + Math.cos(th) * rr, mix(y0, y1, t) + edge, cz + Math.sin(th) * rr); part.nrm.push(Math.cos(th), 0, Math.sin(th));
        part.uv.push(rect[0] + rect[2] * u, rect[1] + rect[3] * (r / (ts.length - 1)));
        part.jnt.push(jc, 0, 0, 0); part.wgt.push(1, 0, 0, 0);
      }
      const cc = COLS + 1;
      for (let r = 0; r < ts.length - 1; r++) for (let c = 0; c < COLS; c++) {
        const a = base + r * cc + c, b = a + 1, d = a + cc, e = d + 1;
        part.idx.push(a, b, d, b, e, d);
      }
    };
    sheet(guards, leather, Array.from({ length: ROWS + 1 }, (_, r) => r / ROWS), half, () => 0);
    // three bronze bands round the plate, 2 cm tall, proud of it, their edges turned in
    for (const t0 of [0.1, 0.48, 0.82]) {
      const h = 0.032;
      sheet(bands, rb, [t0 - h, t0 - h * 0.8, t0, t0 + h * 0.8, t0 + h], half * 1.02, (r, n) => (r === 0 || r === n - 1 ? 0.0005 : 0.0052));
    }
  }
  for (const part of [guards, bands]) {
    recomputeNormals(part);
    for (let t = 0; t < part.idx.length; t += 3) {
      const P = [0, 1, 2].map((q) => { const i = part.idx[t + q] * 3; return [part.pos[i], part.pos[i + 1], part.pos[i + 2]]; });
      const n = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), g = V.mul(V.add(V.add(P[0], P[1]), P[2]), 1 / 3);
      const sx = part.jnt[part.idx[t] * 4] === J('calf_l') ? 1 : -1;
      if (V.dot(n, V.sub(g, [sx * 0.111, g[1], -0.05])) < 0) { const q = part.idx[t + 1]; part.idx[t + 1] = part.idx[t + 2]; part.idx[t + 2] = q; }
    }
    recomputeNormals(part);
  }
}

/* ------------------------------------------------------------------ the build */

export async function reckonerParts() {
  const base = await panBase();
  const { trim, J } = base;
  const layout = await panLayout(base.sheetParts, trim, base.W, base.H);
  romFit(base.parts, base, PAN_FIT);
  const under = base.parts;
  const slot = (s) => under.filter((p) => p.slot === s);
  const mk = (s) => emptyPart(s, { trim: true });
  const jerkin = vestInto(mk('jerkin'), slot('smock')[0], trim, { off: 0.0036, cell: 'pouch' });
  const jerkinRim = mk('jerkinrim');
  rimTubes(jerkinRim, jerkin, { r: 0.0016, sides: 3, rect: trim.rect('bind'), tile: 0.1 });
  const torso = [...slot('smock'), ...slot('binds'), ...slot('underyoke'), ...slot('harness'), jerkin, base.fitBody];
  const cowl = mk('cowl'), roll = mk('hood'), cowlRim = mk('cowlrim');
  cowlInto(cowl, roll, new Field([...torso, ...slot('scarf')], 0.03), J, trim);
  rimTubes(cowlRim, cowl, { r: 0.0028, sides: 4, rect: trim.rect('bind'), tile: 0.1, skip: (p) => p[1] > 1.485 });
  const scutes = mk('scutes'), scuteRim = mk('scuterim');
  scutesInto(scutes, J, trim);
  rimTubes(scuteRim, scutes, { r: 0.0024, sides: 4, rect: trim.rect('bronze'), tile: 0.1 });
  const scuteBack = mk('scuteback');
  backFaces(scuteBack, scutes, { inset: 0.003 });
  const bag = mk('satchel'), flap = mk('satflap'), bagMetal = mk('satmetal'), strap = mk('satstrap');
  const torsoF = [...slot('smock'), ...slot('binds'), ...slot('harness'), ...slot('girdle'), jerkin];
  satchelInto(bag, flap, bagMetal, strap, new Field(torsoF, 0.04), new Field([...slot('trousers'), ...slot('girdle'), ...slot('belt2')], 0.03), new Field([...torsoF, ...slot('trousers')], 0.04), J, trim);
  const tabard = mk('tabard'), pale = mk('tabpale');
  tabardInto(tabard, pale, new Field([...slot('panel'), ...slot('peplum'), ...slot('girdle'), ...slot('belt2'), ...slot('buckle'), ...slot('sashband'), ...slot('trousers')], 0.04), J, trim);
  const tabBack = mk('tabback');
  backFaces(tabBack, tabard, { inset: 0.0024 }); backFaces(tabBack, pale, { inset: 0.0024 });
  const tabRim = mk('tabrim');
  for (const part of [tabard, pale]) for (const side of [1, -1]) rimTubes(tabRim, half(part, (i) => Math.sign(part.pos[i * 3]) === side), { r: 0.0026, sides: 4, rect: trim.rect('bind'), tile: 0.1, skip: (p) => p[1] > 1.07 });
  const greaves = mk('greaves'), bands = mk('bands'), greaveRim = mk('greaverim');
  greavesInto(greaves, bands, new Field([...slot('boots'), ...slot('straps'), ...slot('knee')], 0.03), J, trim);
  // (the rims leg by leg: one sheet of both legs would join the two runs across the gap)
  for (const side of [1, -1]) {
    const jc = J(side > 0 ? 'calf_l' : 'calf_r'), one = half(greaves, (i) => greaves.jnt[i * 4] === jc);
    rimTubes(greaveRim, one, { r: 0.0022, sides: 4, rect: trim.rect('strapB'), tile: 0.1 });
  }
  const greaveBack = mk('greaveback');
  backFaces(greaveBack, greaves, { inset: 0.003 });
  const added = [jerkin, jerkinRim, cowl, roll, cowlRim, scutes, scuteBack, scuteRim, bag, flap, bagMetal, strap, tabard, pale, tabBack, tabRim, greaves, greaveBack, bands, greaveRim];
  return { base, under, added, layout };
}

export async function build({ out = ROOT } = {}) {
  const { base, under, added, layout } = await reckonerParts();
  const nAdded = added.reduce((n, p) => n + p.pos.length / 3, 0);
  const ao = bakeVertexAO([...added, ...under], { body: base.bodyPart }).slice(0, nAdded);
  // (pieces: the same material program as rung 2's, so wearing it compiles nothing new; no piece of it is ever hidden)
  outfitDoc(base.doc, added, { name: 'Outfit_pan_3', matName: 'MI_pan-3', tex: null, pieces: true, extra: { _AO: ['SCALAR', ao] } });
  for (const m of base.doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) pr.getAttribute('_AO')?.setNormalized(true);
  const r = await writeOutfit(base.doc, path.join(out, OUTPUTS[0]), {
    lean: true, recipe: RECIPE, sources: ['mco-fantasy-standard', 'ubc-standard', 'brea-generated'], licence: 'CC0-1.0',
    r5Outfit: {
      set: 'pan', variant: 'pan-3', name: 'Pan Whites III — Brine-Cured', rung: 3, tier: 'reckoner',
      over: 'heroOutfitPan1', sharedAtlas: 'heroOutfitPan1',
      density: +layout.D.toFixed(1), detailRep: +((base.W / layout.D) / 0.026).toFixed(1),
      pieces: ['jerkin', 'cowl', 'scutes', 'satchel', 'tabard', 'greaves'], hasPieces: true, hasSalt: false, hasAo: true, cut: 'starter',
    },
  });
  const per = {};
  for (const p of added) per[p.slot] = (per[p.slot] || 0) + p.idx.length / 3;
  return { ...r, perSlot: per };
}
