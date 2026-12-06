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
 *   understoryPlaces()  where the shrubs and ferns grow: seeded on the forest's ground (the Cloudline between 60 and
 *       215 m), under the canopy, never on a clearing (the town, its paths, the Harp), never within 0.9 m of a trunk.
 *       Ferns are never cover (CL4: they are not in FOREST.trees, so nothing hides her in them).
 *
 * Every geometry: { position, normal, color, tris, height }, non-indexed triangles, counter-clockwise from outside
 * (the fern's from above), local space, root at the origin, +Y up. Colours linear.
 */
import { FOREST, FOREST_BAND, BOX, isCloudline, clearingAt, trunkNear, canopyTopAt } from './forest.js';
import { heightAt } from '../island/recipe.js';

export const HEATHER_BUDGET = Object.freeze({ triangles: 6000 });

export const UNDERSTORY_COLOURS = Object.freeze({
  heatherStem: [0.11, 0.085, 0.065],    // red-brown, shredding bark
  heather: [0.035, 0.06, 0.03],          // dark olive needle leaves
  heatherTip: [0.07, 0.1, 0.04],         // the new shoots, lighter
  fern: [0.06, 0.13, 0.03],              // a fresher green than the laurel, so the floor reads apart from the crowns
  fernBase: [0.035, 0.06, 0.02],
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
  for (let s = 0; s < stems; s++) {
    const az = (s / stems) * Math.PI * 2 + R() * 0.8;
    const lean = 0.12 + R() * 0.22;
    const len = height * (0.72 + R() * 0.2);
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const kink = [(R() - 0.5) * 0.12 * height * t * 0.3, 0, (R() - 0.5) * 0.12 * height * t * 0.3];
      pts.push(add([Math.cos(az) * (0.05 + lean * len * t), -0.15 + len * t, Math.sin(az) * (0.05 + lean * len * t)], kink));
    }
    tube(pts, 0.025 + 0.012 * height, 0.008 + 0.002 * height, 5);
    // the plumes: upright lumps of needle leaves along the stem's upper part, the biggest near its top
    const n = big ? 3 : 3;
    for (let k = 0; k < n; k++) {
      const t = 0.5 + 0.5 * ((k + 1) / n);
      const i = Math.min(5, Math.round(t * 5));
      const c = add(pts[i], [(R() - 0.5) * 0.15, 0.05, (R() - 0.5) * 0.15]);
      const r = (big ? 0.5 : 0.24) * (0.8 + 0.4 * R()) * (0.7 + 0.3 * t);
      plumes.push({ c, r, h: r * (2.6 + 0.8 * R()), s: s * 10 + k });
    }
  }
  // the plumes: lumpy, taller than wide, darker inside and underneath
  const [IV, IF] = ICO1;
  const lumpy = (L, v) => {
    const k = 1 + 0.3 * (Math.sin(v[0] * 5.1 + L.s) * Math.sin(v[1] * 4.3 + L.s * 0.7) * Math.sin(v[2] * 5.7 - L.s)) + 0.14 * Math.sin(v[0] * 13 + v[1] * 11 - v[2] * 12 + L.s * 2.3);
    return add(L.c, [v[0] * L.r * k, v[1] * L.h * 0.5 * k, v[2] * L.r * k]);
  };
  const shade = (p, L) => {
    const low = Math.min(1, Math.max(0, (p[1] - (L.c[1] - L.h * 0.5)) / L.h));
    return mul(UNDERSTORY_COLOURS.heather, 0.65 + 0.45 * low);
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
  const tufts = Math.min(2200, Math.floor((HEATHER_BUDGET.triangles - P.length / 9) / 2) - 20);
  for (let i = 0; i < tufts; i++) {
    const L = plumes[Math.floor(R() * plumes.length)];
    const d = norm([R() * 2 - 1, R() * 2 - 0.6, R() * 2 - 1]);
    const p = lumpy(L, d);
    const ax = norm(add(d, [0, 1.4, 0]));
    const side = norm(cross(ax, Math.abs(ax[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0]));
    const len = (big ? 0.18 : 0.1) * (0.6 + 0.8 * R()), wid = len * 0.14;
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
  const SEG = 14;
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

/** How thick the understory grows (per m2 of forest floor) and where it keeps off. */
/** (shares are of the 2.2 m cells: a cell holds at most one plant) */
// (ferns 1.5 m off a trunk: the laurel's own shade and roots keep its foot bare, and at 0.9 m the ferns hid the trunks'
// feet in F70 at 629977f6.) Tree heather shrubs need light: they grow only in the gaps between crowns, 3 m or more from
// any trunk (2.5 m at 5f1f8996, which put 86 shrubs under the closed canopy; 25 now).
export const UNDERSTORY = Object.freeze({ seed: 6131, cell: 2.2, fernShare: 0.42, heatherShare: 0.07, trunkKeep: 1.5, shrubKeep: 3.0 });

let _places = null;
/**
 * Where the understory grows, seeded once: { ferns: [{ x, y, z, yaw, s }], heather: [{ x, y, z, yaw, s, h }] }
 * (y is the recipe's ground; the page sets each on its drawn ground).
 */
export function understoryPlaces() {
  if (_places) return _places;
  const R = rng(UNDERSTORY.seed);
  const ferns = [], heather = [];
  const S = UNDERSTORY.cell;
  for (let z = BOX.z0; z < BOX.z1; z += S) {
    for (let x = BOX.x0; x < BOX.x1; x += S) {
      const r1 = R(), r2 = R(), r3 = R(), r4 = R(), r5 = R();
      const px = x + r1 * S, pz = z + r2 * S;
      if (r3 > UNDERSTORY.fernShare + UNDERSTORY.heatherShare) continue;   // the rest is bare floor, leaf litter
      const y = heightAt(px, pz);
      if (y < FOREST_BAND.min || y > FOREST_BAND.max) continue;
      if (!isCloudline(px, pz) || clearingAt(px, pz)) continue;
      if (canopyTopAt(px, pz) <= 0) continue;                           // only under the canopy
      const isHeather = r3 < UNDERSTORY.heatherShare && y < 175;           // over 175 m the data's own trees are heather
      if (trunkNear({ x: px, z: pz }, isHeather ? UNDERSTORY.shrubKeep : UNDERSTORY.trunkKeep)) continue;
      const rec = { x: Math.round(px * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(pz * 100) / 100, yaw: r4 * Math.PI * 2, s: 0.75 + 0.6 * r5 };
      if (isHeather) heather.push({ ...rec, s: 0.75 + 0.25 * r5 });
      else ferns.push(rec);
    }
  }
  _places = Object.freeze({ ferns: Object.freeze(ferns), heather: Object.freeze(heather) });
  return _places;
}

export { FOREST };
