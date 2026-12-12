/**
 * THE LAUREL FOREST'S UNDERSTORY: TREE HEATHER AND FERNS (Milestone 4 wave 2 look, R-M4-18; M4-BRIEFS §4 CL2: "laurel,
 * tree heather and fern all present in F70"). Original work, made in code from a seed. Pure: no THREE, no DOM, so Node
 * and the page build the same plants.
 *
 *   heatherGeometry({ seed, height })  a tree heather: a few thin crooked grey-brown stems from one root, carrying
 *       upright plumes of fine needle leaves (lumpy, darker inside, a ragged fringe of needle tufts round each plume).
 *       At height 2-3 m it is the shrub under the laurels; at 6-8.5 m it is the forest data's tree heather (above
 *       175 m, ./forest.js HEATHER_FROM_M). CL2: at most 6,000 triangles.
 *   fernGeometry({ seed })  a fern: a rosette of seven to nine arching fronds, each a midrib with paired leaflets that
 *       shorten toward the tip. Drawn instanced, both faces (the page's material is double-sided).
 *   herbGeometry({ seed })  a low leafy herb: a rosette of broad oval leaves on short stalks (25-40 cm), in carpets.
 *   understoryPlaces()  where the shrubs, ferns and herbs grow: seeded on the forest's ground (the Cloudline between 60
 *       and 215 m), under the canopy, never on a clearing (the town, its paths, the Harp), never within 1.5 m of a trunk;
 *       ferns in clumps and herbs in patches, each at a random point (no grid). Ferns are never cover (CL4: they are not
 *       in FOREST.trees, so nothing hides her in them).
 *
 * Every geometry: { position, normal, color, tris, height }, non-indexed triangles, counter-clockwise from outside
 * (the fern's from above), local space, root at the origin, +Y up. Colours linear.
 */
import { FOREST, FOREST_BAND, BOX, isCloudline, clearingAt, plantClearingAt, trunkNear, canopyTopAt } from './forest.js';
import { heightAt } from '../island/recipe.js';

export const HEATHER_BUDGET = Object.freeze({ triangles: 6000 });

export const UNDERSTORY_COLOURS = Object.freeze({
  // (build-out round 3: stem 0.11/0.085/0.065, needles 0.035/0.06/0.03, tips 0.07/0.1/0.04: in F71-look's low sun the
  // tree heathers read as olive-brown lumps on orange-red stems) a grey-brown stem, darker and cooler needles, fresher tips
  heatherStem: [0.042, 0.04, 0.039],    // grey-brown, shredding bark (0.072/0.062/0.052 at dabc6e9a and 0.055/0.048/0.042 at 1c9e8dad still read orange in the low sun)
  heather: [0.026, 0.054, 0.03],         // dark green needle leaves
  heatherTip: [0.062, 0.1, 0.036],       // the new shoots, lighter
  // (eye round, Dec 7) a little lighter (0.06, 0.13, 0.03): in F70's dusk fog the ferns were faint
  fern: [0.075, 0.155, 0.036],           // a fresher green than the laurel, so the floor reads apart from the crowns
  fernBase: [0.035, 0.06, 0.02],
  herb: [0.07, 0.12, 0.035],            // a soft mid green, broad leaves
  herbBase: [0.03, 0.05, 0.02],
});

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
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function icosphere1() {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  const f0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = new Map(), f = [];
  const m = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(k)) { v.push(norm(mix(v[a], v[b], 0.5))); mid.set(k, v.length - 1); } return mid.get(k); };
  for (const [a, b, c] of f0) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); f.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return [v, f];
}
const ICO1 = icosphere1();

function out(P, N, C, extra = {}) {
  const position = new Float32Array(P);
  let hi = 0;
  for (let i = 1; i < position.length; i += 3) hi = Math.max(hi, position[i]);
  return { position, normal: new Float32Array(N), color: new Float32Array(C), tris: P.length / 9, height: hi, ...extra };
}

/**
 * A tree heather.
 * @param {{ seed?: number, height?: number }} [o]
 */
export function heatherGeometry({ seed = 5, height = 2.6 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [];
  const tri = (a, b, c, na, nb, nc, ca, cb, cc) => { P.push(...a, ...b, ...c); N.push(...na, ...nb, ...nc); C.push(...ca, ...cb, ...cc); };
  const big = height > 4;
  const stems = big ? 5 + Math.floor(R() * 3) : 3 + Math.floor(R() * 3);
  const plumes = [];
  const tube = (pts, r0, r1, sides) => {
    const rings = [];
    let ref = [1, 0, 0];
    for (let i = 0; i < pts.length; i++) {
      const dir = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (Math.abs(dot(dir, ref)) > 0.9) ref = [0, 0, 1];
      const u = norm(cross(dir, ref)), w = cross(dir, u);
      const r = r0 + (r1 - r0) * (i / (pts.length - 1));
      rings.push(Array.from({ length: sides }, (_, k) => { const a = (k / sides) * Math.PI * 2; const n = add(mul(u, Math.cos(a)), mul(w, Math.sin(a))); return { p: add(pts[i], mul(n, r)), n }; }));
    }
    const col = UNDERSTORY_COLOURS.heatherStem;
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % sides], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % sides];
      tri(a.p, b.p, c.p, a.n, b.n, c.n, col, col, col);
      tri(b.p, d.p, c.p, b.n, d.n, c.n, col, col, col);
    }
  };
  // (build-out round 3 fix round, the blind judge's fix 2: at 1c9e8dad F71-look's tree heathers read as stacked cattail
  // tufts on bare orange poles, cloned in rows; fix 5: F69's shrub read as a cactus) ONE ragged, joined crown: each
  // stem leans out and bends twice, and carries foliage from a third of the way up (`from`) to its tip, the clumps
  // overlapping along it and with the next stem's (rounder lumps, widest at about two thirds of the height, narrowing to
  // a ragged top), so the stems show only low down and the crown reads as one cloud of needles, not as tufts on poles
  const from = big ? 0.36 : 0.22, per = big ? 5 : 4;
  for (let s = 0; s < stems; s++) {
    const az = (s / stems) * Math.PI * 2 + R() * 0.9;
    const lean = 0.1 + R() * 0.26;
    const len = height * (0.74 + R() * 0.22);
    const bend = [(R() - 0.5) * 0.35, (R() - 0.5) * 0.35];
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      // two bends: out low, back a little high (a gnarled, wind-worked stem)
      const kx = bend[0] * height * Math.sin(t * Math.PI) * 0.12, kz = bend[1] * height * Math.sin(t * Math.PI * 1.6) * 0.1;
      pts.push([Math.cos(az) * (0.06 + lean * len * t) + kx, -0.15 + len * t, Math.sin(az) * (0.06 + lean * len * t) + kz]);
    }
    tube(pts, 0.03 + 0.014 * height, 0.008 + 0.002 * height, 5);
    for (let k = 0; k < per; k++) {
      const t = from + (1 - from) * ((k + 0.5 + (R() - 0.5) * 0.5) / per);
      const f = t * 5, i0 = Math.min(4, Math.floor(f)), w = f - i0;
      const on = mix(pts[i0], pts[i0 + 1], w);
      // out from the stem, away from the tree's middle
      const out = norm([on[0] + (R() - 0.5) * 0.3, 0, on[2] + (R() - 0.5) * 0.3]);
      const prof = Math.sin(Math.PI * Math.min(1, 0.12 + 0.95 * (t - from) / (1 - from)));
      const r = (big ? 0.78 : 0.34) * (0.45 + 0.55 * prof) * (0.75 + 0.5 * R());
      const c = add(on, add(mul(out, r * (0.15 + 0.35 * R())), [0, (R() - 0.3) * r * 0.4, 0]));
      plumes.push({ c, r, h: r * (1.35 + 0.6 * R()), s: s * 10 + k });
    }
  }
  // the plumes: lumpy, taller than wide, darker inside and underneath
  const [IV, IF] = ICO1;
  const lumpy = (L, v) => {
    const k = 1 + (big ? 0.42 : 0.3) * (Math.sin(v[0] * 5.1 + L.s) * Math.sin(v[1] * 4.3 + L.s * 0.7) * Math.sin(v[2] * 5.7 - L.s)) + (big ? 0.2 : 0.14) * Math.sin(v[0] * 13 + v[1] * 11 - v[2] * 12 + L.s * 2.3);
    return add(L.c, [v[0] * L.r * k, v[1] * L.h * 0.5 * k, v[2] * L.r * k]);
  };
  const shade = (p, L) => {
    const low = Math.min(1, Math.max(0, (p[1] - (L.c[1] - L.h * 0.5)) / L.h));
    // the crown's inside (toward the stems' middle) in its own shade; its outer, upper skin lighter
    const outR = Math.min(1, Math.hypot(p[0], p[2]) / (big ? 1.6 : 0.6));
    return mul(UNDERSTORY_COLOURS.heather, (0.6 + 0.45 * low) * (0.7 + 0.4 * outR));
  };
  for (const L of plumes) {
    const vs = IV.map((v) => lumpy(L, v));
    const vn = vs.map(() => [0, 0, 0]);
    for (const [a, b, c] of IF) { const fn = cross(sub(vs[b], vs[a]), sub(vs[c], vs[a])); for (const i of [a, b, c]) { vn[i][0] += fn[0]; vn[i][1] += fn[1]; vn[i][2] += fn[2]; } }
    const nn = vn.map(norm);
    const cs = vs.map((p) => shade(p, L));
    for (const [a, b, c] of IF) tri(vs[a], vs[b], vs[c], nn[a], nn[b], nn[c], cs[a], cs[b], cs[c]);
  }
  // the fringe: needle tufts standing out of every plume, pointing up and out (the plume's outline reads as fine
  // needles, not as a smooth lump): each a thin blade of two triangles
  // (eye round, Dec 7) the small shrub under the laurels takes 700 tufts (2,200): eight times as many shrubs grow now, and
  // at 1.8 m tall its fringe reads the same from a few metres off
  const tufts = Math.min(big ? 2200 : 520, Math.floor((HEATHER_BUDGET.triangles - P.length / 9) / 2) - 20);
  for (let i = 0; i < tufts; i++) {
    const L = plumes[Math.floor(R() * plumes.length)];
    const d = norm([R() * 2 - 1, R() * 2 - 0.6, R() * 2 - 1]);
    const p = lumpy(L, d);
    const ax = norm(add(d, [0, big ? 0.9 : 1.4, 0]));
    const side = norm(cross(ax, Math.abs(ax[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0]));
    // (build-out round 3: the tree heather's tufts 0.18 -> 0.34 m and leaning further out: at fbf42629-dabc6e9a F71-look's
    // tree heathers read as stacked smooth lumps; a broken, needled outline now stands off every lump)
    const len = (big ? 0.34 : 0.1) * (0.6 + 0.8 * R()), wid = len * (big ? 0.1 : 0.14);
    const base0 = add(p, mul(side, -wid)), base1 = add(p, mul(side, wid)), tip = add(p, mul(ax, len));
    const n = norm(cross(side, ax));
    const col = mix(UNDERSTORY_COLOURS.heather, UNDERSTORY_COLOURS.heatherTip, R() * 0.8);
    tri(base0, base1, tip, n, n, n, col, col, mix(col, UNDERSTORY_COLOURS.heatherTip, 0.5));
    const nb = mul(n, -1);
    tri(base1, base0, tip, nb, nb, nb, col, col, col);
  }
  const g = out(P, N, C, { plumes: plumes.length });
  // the centre and radius the impostor bake frames it by
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.position.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.position[i + k]); hi[k] = Math.max(hi[k], g.position[i + k]); }
  g.centre = mix(lo, hi, 0.5);
  let r2 = 0;
  for (let i = 0; i < g.position.length; i += 3) r2 = Math.max(r2, (g.position[i] - g.centre[0]) ** 2 + (g.position[i + 1] - g.centre[1]) ** 2 + (g.position[i + 2] - g.centre[2]) ** 2);
  g.radius = Math.sqrt(r2);
  return g;
}

/**
 * A fern: a rosette of arching fronds. Each frond rises from the middle, arches over and droops at its tip; its paired
 * leaflets are narrow kites, longest a third of the way out.
 * @param {{ seed?: number }} [o]
 */
export function fernGeometry({ seed = 3 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [];
  const tri = (a, b, c, n, ca, cb, cc) => { P.push(...a, ...b, ...c); N.push(...n, ...n, ...n); C.push(...ca, ...cb, ...cc); };
  const fronds = 7 + Math.floor(R() * 3);
  // (floor dressing) 10 steps a frond (14 before): ferns grow in clumps now, about twice as many near the lens
  const SEG = 10;
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + (R() - 0.5) * 0.5;
    const len = 0.75 + R() * 0.45;
    const rise = 0.95 + R() * 0.3;                    // how steeply it leaves the middle (rad over the ground)
    const dirH = [Math.cos(az), 0, Math.sin(az)];
    const side = [-Math.sin(az), 0, Math.cos(az)];
    // the midrib: a curve that starts at `rise` and bends down by 1.6 rad over its length
    const pts = [[0, 0.02, 0]];
    for (let i = 1; i <= SEG; i++) {
      const t = (i - 0.5) / SEG, ang = rise - 1.05 * t * t - 0.35 * t;
      const step = len / SEG;
      const q = pts[i - 1];
      pts.push([q[0] + dirH[0] * Math.cos(ang) * step, q[1] + Math.sin(ang) * step, q[2] + dirH[2] * Math.cos(ang) * step]);
    }
    for (let i = 0; i < SEG; i++) {
      const a = pts[i], b = pts[i + 1];
      const along = norm(sub(b, a));
      const up = norm(cross(side, along));     // the frond's face (from above)
      const t = (i + 0.5) / SEG;
      const col = mix(UNDERSTORY_COLOURS.fernBase, UNDERSTORY_COLOURS.fern, Math.min(1, 0.3 + t * 1.2));
      // the midrib, a thin strip
      const w = 0.008;
      const a0 = add(a, mul(side, -w)), a1 = add(a, mul(side, w)), b0 = add(b, mul(side, -w)), b1 = add(b, mul(side, w));
      tri(a0, b0, a1, up, col, col, col); tri(a1, b0, b1, up, col, col, col);
      if (i === 0) continue;
      // a pair of leaflets: each a narrow kite angled toward the tip, longest a third of the way out
      const pl = 0.22 * len * Math.pow(1 - t, 0.55) * Math.min(1, (t + 0.05) / 0.25) * (0.85 + 0.3 * R());
      const mid = mix(a, b, 0.5);
      for (const s of [-1, 1]) {
        const dir = norm(add(mul(side, s * 0.85), mul(along, 0.5)));
        const droop = [0, -0.25 * pl, 0];
        const tip = add(add(mid, mul(dir, pl)), droop);
        const wv = mul(along, 0.045 * len * (1 - 0.5 * t));
        const m0 = add(add(mid, mul(dir, pl * 0.4)), wv), m1 = add(add(mid, mul(dir, pl * 0.4)), mul(wv, -1));
        const cTip = mix(col, UNDERSTORY_COLOURS.fern, 0.4);
        // counter-clockwise about `up` on each side
        if (s > 0) { tri(mid, m1, tip, up, col, col, cTip); tri(mid, tip, m0, up, col, cTip, col); }
        else { tri(mid, m0, tip, up, col, col, cTip); tri(mid, tip, m1, up, col, cTip, col); }
      }
    }
  }
  return out(P, N, C, { fronds });
}

/**
 * A low leafy herb of the forest floor: a rosette of five to eight broad oval leaves on short stalks, held out and a
 * little up, each folded along its midrib (25-40 cm tall). It grows in carpets between the ferns.
 * @param {{ seed?: number }} [o]
 */
export function herbGeometry({ seed = 4 } = {}) {
  const R = rng(seed);
  const P = [], N = [], C = [];
  const tri = (a, b, c, n, ca, cb, cc) => { P.push(...a, ...b, ...c); N.push(...n, ...n, ...n); C.push(...ca, ...cb, ...cc); };
  const leaves = 5 + Math.floor(R() * 4);
  for (let l = 0; l < leaves; l++) {
    const az = (l / leaves) * Math.PI * 2 + (R() - 0.5) * 0.6;
    const dir = [Math.cos(az), 0, Math.sin(az)], side = [-Math.sin(az), 0, Math.cos(az)];
    const stalk = 0.12 + 0.1 * R(), lift = 0.55 + 0.35 * R(), len = 0.16 + 0.1 * R(), wid = len * (0.42 + 0.12 * R());
    // the stalk's end: the leaf's base
    const b = [dir[0] * stalk * Math.cos(lift), 0.03 + stalk * Math.sin(lift), dir[2] * stalk * Math.cos(lift)];
    const tilt = -0.1 - 0.35 * R();   // the blade leans down from its base
    const SEG = 4;
    const col0 = UNDERSTORY_COLOURS.herbBase, col1 = UNDERSTORY_COLOURS.herb;
    // the stalk, a thin strip
    tri([0, 0.02, 0], add(b, mul(side, 0.006)), add(b, mul(side, -0.006)), [0, 1, 0], col0, col0, col0);
    for (let i = 0; i < SEG; i++) {
      const t0 = i / SEG, t1 = (i + 1) / SEG;
      const at = (t) => add(b, [dir[0] * len * t * Math.cos(tilt * t), len * Math.sin(tilt * t) * t, dir[2] * len * t * Math.cos(tilt * t)]);
      const w = (t) => wid * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) * 0.5;
      const m0 = at(t0), m1 = at(t1), fold = 0.35;
      const e0a = add(add(m0, mul(side, w(t0))), [0, -w(t0) * fold, 0]), e0b = add(add(m0, mul(side, -w(t0))), [0, -w(t0) * fold, 0]);
      const e1a = add(add(m1, mul(side, w(t1))), [0, -w(t1) * fold, 0]), e1b = add(add(m1, mul(side, -w(t1))), [0, -w(t1) * fold, 0]);
      const up = norm(add([0, 1, 0], mul(dir, -tilt * 0.5)));
      const c0 = mix(col0, col1, Math.min(1, 0.4 + t0)), c1 = mix(col0, col1, Math.min(1, 0.4 + t1));
      tri(m0, e0a, m1, up, c0, c0, c1); tri(e0a, e1a, m1, up, c0, c1, c1);
      tri(m0, m1, e0b, up, c0, c1, c0); tri(e0b, m1, e1b, up, c0, c1, c1);
    }
  }
  return out(P, N, C, { leaves });
}

/** How thick the understory grows (per m2 of forest floor) and where it keeps off. */
// (floor dressing, wave 2 look) FERNS GROW IN CLUMPS, NOT ONE A CELL: at 70515a8c a fern stood in 42 % of the 2.2 m grid
// cells, evenly, so the floor read as bare with a fern here and there. Now a clump starts at a random point (one try per
// `clumpTryArea` m2; fewer where a slow noise says the ground is dry) and holds 3-11 ferns within 0.6-2.4 m of its middle,
// the biggest in the middle; the herb carpets (`herbs`) the same way, smaller and denser. Ferns keep 1.5 m off a trunk (the
// laurel's own shade and roots keep its foot bare, and at 0.9 m the ferns hid the trunks' feet in F70 at 629977f6). Tree
// heather shrubs need light: they grow only in the gaps between crowns, 3 m or more from any trunk (2.2 m cells, 7 %).
// (area A fix round, judge's fix 7) clumpTryArea 7 -> 5.5, fernsPerClump [3, 11] -> [4, 12]: the ferns read thin in F70 at bd358b94
export const UNDERSTORY = Object.freeze({ seed: 6131, cell: 2.2, heatherShare: 0.2, trunkKeep: 1.7, shrubKeep: 2.6, clumpKeep: 2.4, herbKeep: 0.9,
  loneTryArea: 9, loneKeep: 1.5, edgeReach: 6.5, openReach: 14, edgeTryArea: 9,
  clumpTryArea: 5.5, fernsPerClump: [4, 12], clumpR: [0.6, 2.4], herbTryArea: 22, herbsPerPatch: [4, 14], herbR: [0.4, 1.6] });

/** smooth value noise 0-1 (the damp and dry of the floor) */
function vnoise(x, z) {
  const h = (i, j) => { let k = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263); k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

/**
 * The edge's plants in the open (see understoryPlaces): fern beds (clumps of 4-12) and single tree heather shrubs, on the Cloudline's ground in the band inside a tree clearing (./forest.js clearingAt) where no crown is
 * overhead, within `openReach` m of a laurel trunk, off the low plants' clearings (plantClearingAt). Denser near the trees (the chance falls from 1 to 0.25 over `openReach`).
 */
function edgeSpill(seed, ferns, heather, floorOk, rec) {
  const R = rng(seed);
  const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
  const open = (px, pz) => {
    const g = heightAt(px, pz);
    if (g < FOREST_BAND.min || g > FOREST_BAND.max || !isCloudline(px, pz) || plantClearingAt(px, pz)) return null;
    // only on the trees' clearings (the town's and the trails' margins); open gaps inside the forest keep the lone
    // ferns and shrubs they had
    if (!clearingAt(px, pz) || floorOk(px, pz) != null) return null;
    const t = trunkNear({ x: px, z: pz }, UNDERSTORY.openReach);
    if (!t || Math.hypot(t.x - px, t.z - pz) < UNDERSTORY.loneKeep) return null;
    return { g, near: 1 - 0.75 * (Math.hypot(t.x - px, t.z - pz) / UNDERSTORY.openReach) };
  };
  const tries = Math.round((W * D) / UNDERSTORY.edgeTryArea);
  for (let n = 0; n < tries; n++) {
    const cx = BOX.x0 + R() * W, cz = BOX.z0 + R() * D, r1 = R(), r2 = R(), r3 = R(), kind = R();
    const o = open(cx, cz);
    if (!o || r1 > o.near) continue;
    // (step 2, after the film at 3ea0ee5e: leafy herbs in the noon sun mirrored it and read as white paper scraps on
    // F72-laurel's slope) the open edge grows fern beds and shrubs only
    if (kind < 0.85) {
      // a fern bed
      const k = 4 + Math.floor(r2 * 9), rr = 0.7 + 1.6 * r3;
      for (let i = 0; i < k; i++) {
        const a = R() * Math.PI * 2, d = i === 0 ? 0 : rr * Math.sqrt(R()), yaw = R() * Math.PI * 2, rs = R();
        const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d, q = open(px, pz);
        if (!q) continue;
        ferns.push(rec(px, q.g, pz, yaw, (0.8 + 0.6 * rs) * (1 - 0.35 * (rr > 0 ? d / rr : 0)) * 1.1));
      }
    } else {
      // a tree heather shrub, 2.6 m or more off a trunk
      if (trunkNear({ x: cx, z: cz }, UNDERSTORY.shrubKeep)) continue;
      heather.push(rec(cx, o.g, cz, r2 * Math.PI * 2, 0.7 + 0.35 * r3));
    }
  }
}

let _places = null;
/**
 * Where the understory grows, seeded once: { ferns: [{ x, y, z, yaw, s }], herbs: [...], heather: [{ x, y, z, yaw, s }] }
 * (y is the recipe's ground; the page sets each on its drawn ground).
 */
export function understoryPlaces() {
  if (_places) return _places;
  const ferns = [], heather = [], herbs = [];
  const floorOk = (px, pz) => {
    const y = heightAt(px, pz);
    if (y < FOREST_BAND.min || y > FOREST_BAND.max) return null;
    if (!isCloudline(px, pz) || clearingAt(px, pz)) return null;
    if (canopyTopAt(px, pz) <= 0) return null;                           // only under the canopy
    return y;
  };
  const rec = (px, y, pz, yaw, s) => ({ x: Math.round(px * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(pz * 100) / 100, yaw, s });
  // the tree heather shrubs: in the gaps between crowns, one try a 2.2 m cell (unchanged)
  {
    const R = rng(UNDERSTORY.seed);
    const S = UNDERSTORY.cell;
    for (let z = BOX.z0; z < BOX.z1; z += S) {
      for (let x = BOX.x0; x < BOX.x1; x += S) {
        const r1 = R(), r2 = R(), r3 = R(), r4 = R(), r5 = R();
        if (r3 >= UNDERSTORY.heatherShare) continue;
        const px = x + r1 * S, pz = z + r2 * S;
        const y = floorOk(px, pz);
        if (y == null || y >= 175) continue;                               // over 175 m the data's own trees are heather
        if (trunkNear({ x: px, z: pz }, UNDERSTORY.shrubKeep)) continue;
        heather.push(rec(px, y, pz, r4 * Math.PI * 2, 0.75 + 0.25 * r5));
      }
    }
  }
  // clumps (ferns) and patches (herbs), each at a random point
  const clumps = (seed, tryArea, per, rad, sMin, sMax, wetBias, list, centreKeep, memberKeep) => {
    const R = rng(seed);
    const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
    const tries = Math.round((W * D) / tryArea);
    for (let n = 0; n < tries; n++) {
      const cx = BOX.x0 + R() * W, cz = BOX.z0 + R() * D, r1 = R(), r2 = R(), r3 = R();
      const wet = vnoise(cx * 0.05 + seed % 17, cz * 0.05 - 3);
      if (r1 > wetBias[0] + wetBias[1] * wet) continue;
      if (floorOk(cx, cz) == null) continue;
      // a clump grows in the light between trunks: its middle 2.4 m or more off any trunk
      if (centreKeep > 0 && trunkNear({ x: cx, z: cz }, centreKeep)) continue;
      const k = per[0] + Math.floor(r2 * (per[1] - per[0] + 1)), rr = rad[0] + (rad[1] - rad[0]) * r3;
      for (let i = 0; i < k; i++) {
        const a = R() * Math.PI * 2, d = i === 0 ? 0 : rr * Math.sqrt(R()), yaw = R() * Math.PI * 2, rs = R();
        const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
        const y = floorOk(px, pz);
        if (y == null || trunkNear({ x: px, z: pz }, memberKeep)) continue;
        // the biggest in the middle of the clump, smaller toward its edge
        const edge = rr > 0 ? d / rr : 0;
        list.push(rec(px, y, pz, yaw, sMin + (sMax - sMin) * (0.35 + 0.65 * rs) * (1 - 0.45 * edge)));
      }
    }
  };
  // (eye round, Dec 7) LONE FERNS BETWEEN THE CLUMPS: at 780d831c the clumps alone left the ground near every lens bare
  // (no fern within 18 m in F72-laurel's or F96's view; wave 7's one-a-cell ferns had shown there). Now single ferns,
  // and now and then a pair, stand anywhere on the floor at random points (no grid), more where it is damp, 1.5 m off a
  // trunk.
  {
    const R = rng(UNDERSTORY.seed + 3);
    const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
    const tries = Math.round((W * D) / UNDERSTORY.loneTryArea);
    for (let n = 0; n < tries; n++) {
      const px = BOX.x0 + R() * W, pz = BOX.z0 + R() * D, r1 = R(), r2 = R(), r3 = R();
      const wet = vnoise(px * 0.05 + 9, pz * 0.05 - 3);
      if (r1 > 0.3 + 0.7 * wet) continue;
      // under the canopy, or (eye round, Dec 7) in the light along the forest's edge, within `edgeReach` m of a trunk:
      // ferns crowd a forest's edge, and F72-laurel's slope below the first row of laurels read as a bare sandy dune
      let y = floorOk(px, pz), edge = false;
      if (y == null) {
        const g = heightAt(px, pz);
        if (g < FOREST_BAND.min || g > FOREST_BAND.max || !isCloudline(px, pz) || clearingAt(px, pz)) continue;
        if (!trunkNear({ x: px, z: pz }, UNDERSTORY.edgeReach)) continue;
        y = g; edge = true;
      }
      if (trunkNear({ x: px, z: pz }, UNDERSTORY.loneKeep)) continue;
      ferns.push(rec(px, y, pz, r2 * Math.PI * 2, (0.85 + 0.65 * r3) * (edge ? 1.1 : 1)));
    }
  }
  clumps(UNDERSTORY.seed + 1, UNDERSTORY.clumpTryArea, UNDERSTORY.fernsPerClump, UNDERSTORY.clumpR, 0.6, 1.45, [0.15, 0.75], ferns, UNDERSTORY.clumpKeep, UNDERSTORY.trunkKeep);
  clumps(UNDERSTORY.seed + 2, UNDERSTORY.herbTryArea, UNDERSTORY.herbsPerPatch, UNDERSTORY.herbR, 0.7, 1.3, [0.1, 0.6], herbs, 0, UNDERSTORY.herbKeep);
  // (fix round, Dec 7) THE FOREST'S EDGE IN THE OPEN. At 2861b9b0 F72-laurel's slope between hut 6 and the first row
  // of laurels was a bare tan dune: only lone ferns grew outside the canopy, and none inside the 10.6 m round a hut.
  // A forest's edge is crowded: fern beds and a few tree heather shrubs spill out of it into the light, thickest by the
  // trees and thinning out over `openReach` m. They are added last, from their own seed, so nothing
  // already placed moves or changes shape (F70's and F96's plants stay as they were).
  edgeSpill(UNDERSTORY.seed + 5, ferns, heather, floorOk, rec);
  _places = Object.freeze({ ferns: Object.freeze(ferns), herbs: Object.freeze(herbs), heather: Object.freeze(heather) });
  return _places;
}

export { FOREST };
